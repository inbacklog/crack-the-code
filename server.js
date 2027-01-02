// One Deno process owns every live room. Only game.view(id) exposes game state.
import { Game, reactions } from './game.js';
import { roomStore } from './room-store.js';
import { chatText } from './transport.js';
import { makePin, consumePin } from './recovery.js';
import { createChallenges } from './challenge-server.js';

const store = await roomStore();
const challenge = createChallenges(store);
const rooms = new Map();
const queues = new Map();
const limits = new Map();
const allowedOrigins = (Deno.env.get('ALLOWED_ORIGINS') || '').split(',').map(s => s.trim()).filter(Boolean);
const MAX_ROOMS = 512;
const EMPTY_TTL = 5 * 60_000;
const IDLE_TTL = 6 * 60 * 60_000;

function roomCode() {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code;
  do {
    code = Array.from(crypto.getRandomValues(new Uint8Array(6)), byte => alphabet[byte % 32]).join('');
  } while (rooms.has(code) || queues.has(code));
  return code;
}

// Keep receipt order across async store writes. Different rooms can make
// progress independently. No view or action acknowledgment precedes its commit.
function enqueue(code, work, failed) {
  const task = (queues.get(code) || Promise.resolve()).then(work).catch(failed);
  queues.set(code, task);
  task.finally(() => {
    if (queues.get(code) === task) queues.delete(code);
  });
}

function retry(socket) {
  if (socket?.readyState === WebSocket.OPEN) socket.close(4001, 'reconnect');
}

async function restore(code) {
  const saved = await store.load(code);
  if (!saved) return null;
  const { activeAt, emptySince, revision, seats, game } = saved;
  const now = Date.now();
  if (now - activeAt >= IDLE_TTL || (emptySince && now - emptySince >= EMPTY_TTL)) return null;
  return {
    code, revision, activeAt, emptySince, seats: new Map(seats.map(s => [s.id, s])),
    game: Object.assign(new Game(), game, { players: new Map(game.players) }),
    // Let devices reclaim their seats before treating missing players as
    // offline. Otherwise a sealed round could end as the first phone returns.
    reclaimUntil: now + 12_000,
  };
}

async function commit(room) {
  const { code, game, seats, activeAt } = room;
  const ids = [...game.players.keys()];
  const connected = ids.some(id => seats.get(id)?.socket);
  room.emptySince = connected ? null : room.emptySince ?? Date.now();
  if (store) {
    const snapshot = ids.length ? {
      activeAt, emptySince: room.emptySince,
      game: { ...game, players: [...game.players] },
      seats: ids.map(id => {
        const { token, seq, error, recovery } = seats.get(id);
        return { id, token, seq, error, recovery };
      }),
    } : null;
    const now = Date.now();
    const ttl = Math.min(activeAt + IDLE_TTL, (room.emptySince ?? now) + EMPTY_TTL) - now;
    const revision = await store.save(code, room.revision, snapshot, ttl).catch(() => null);
    if (!revision) {
      // Another process took over, or the outcome of a write is uncertain.
      // Reconnect and load the committed snapshot before accepting any retries.
      rooms.delete(code);
      for (const seat of seats.values()) retry(seat.socket);
      throw Error('reconnect');
    }
    room.revision = revision;
    room.refreshAt = now + 60_000;
    // When the last device disconnects the expiring snapshot owns the room.
    // A returning tab uses the same restore path as after a process restart.
    if (!connected) rooms.delete(code);
  }
  if (!ids.length) rooms.delete(code);
}

function throttle(budget, burst, interval) {
  const now = Date.now();
  budget.left = Math.min(burst, (budget.left ?? burst) + (now - (budget.last ?? now)) / interval);
  budget.last = now;
  if (budget.left < 1) return true;
  budget.left--;
  return false;
}

function send(socket, message) {
  if (socket?.readyState !== WebSocket.OPEN) return false;
  if (socket.bufferedAmount > 1_000_000) {
    socket.close(4001, 'slow');
    return false;
  }
  socket.send(JSON.stringify(message));
  return true;
}

function reject(socket, error) {
  if (socket?.readyState !== WebSocket.OPEN) return;
  send(socket, { op: 'closed', error });
  socket.close(4000, error);
}

function broadcast(room) {
  const { game, seats } = room;
  for (const [id, seat] of seats) {
    if (!game.players.has(id)) {
      seats.delete(id);
      reject(seat.socket, 'kicked');
    } else if (seat.socket) {
      send(seat.socket, { op: 'view', view: game.view(id) });
    }
  }
}

function whispersAllowed(game) {
  const policy = game.settings.whispers ?? 'always';
  return policy === 'always' || (policy === 'between' && ['lobby', 'ended'].includes(game.phase));
}

// Keep a bounded, text-free index on each seat that actually received a
// message. A reference shared by these seats tracks just that message's
// reactions and read status. Neither the index nor its session goes to Redis.
function deliver(seat, packet, entry) {
  if (!send(seat.socket, packet)) return false;
  const index = seat.chatSession?.index;
  if (index) {
    index.set(packet.message.mid, entry);
    if (index.size > 256) index.delete(index.keys().next().value);
  }
  return true;
}

// Ephemeral events use the authenticated socket's seat, never fields supplied
// by the sender. No game mutation, Redis write, replay or shared message log.
function chat(room, seat, message, at) {
  const { game, seats } = room;
  const sender = game.players.get(seat.id);
  const fail = error => send(seat.socket, { op: 'chatError', error });
  if (!sender?.online || sender.waiting) return fail('unavailable');
  if (throttle(seat.chatBudget ??= {}, 5, 1000)) return fail('rateLimit');
  const text = chatText(message.text);
  if (!text) return fail('badChat');
  const { id, name, avatar } = sender;
  const mid = crypto.randomUUID();
  if (message.op === 'whisper') {
    if (!whispersAllowed(game)) return fail('whispersOff');
    const { to } = message;
    const target = game.players.get(to);
    const recipient = seats.get(to);
    if (to === id || !target?.online || target.waiting || !recipient?.whisper) return fail('unavailable');
    const packet = { op: 'whisper', message: { mid, id, name, avatar, text, at, to } };
    const entry = { id, to };
    if (!deliver(recipient, packet, entry)) return fail('unavailable');
    return deliver(seat, packet, entry);
  }
  // Never downgrade a misrouted private message to a room broadcast.
  if (Object.hasOwn(message, 'to')) return fail('badChat');
  const packet = { op: 'chat', message: { mid, id, name, avatar, text, at } };
  const entry = { id };
  for (const recipient of seats.values()) {
    if (!game.players.get(recipient.id)?.waiting) deliver(recipient, packet, entry);
  }
}

function chatEvent({ game, seats }, seat, { type, mid, emoji }) {
  const id = seat.id;
  const read = type === 'read';
  const fail = error => send(seat.socket, { op: 'chatEventError', type: read ? 'read' : 'reaction', error });
  if (read ? throttle(seat.readBudget ??= {}, 12, 200) : throttle(seat.reactBudget ??= {}, 6, 500)) {
    return fail('rateLimit');
  }
  const entry = seat.chatSession?.index.get(mid);
  const eligible = s => s?.socket?.readyState === WebSocket.OPEN &&
    s.chatSession?.index.get(mid) === entry && game.players.get(s.id)?.online && !game.players.get(s.id).waiting;
  if (!entry || !eligible(seat)) return fail('unavailable');
  // The server determines the original audience and event author. A client
  // cannot reroute an event or turn a private reply into a public reaction.
  const other = entry.to && seats.get(entry.to === id ? entry.id : entry.to);
  if (entry.to && !eligible(other)) return fail('unavailable');
  if (entry.to && !whispersAllowed(game)) return fail('whispersOff');
  if (read) {
    if (entry.to !== id) return fail('unavailable');
    if (entry.read) return;
    if (!send(other.socket, { op: 'chatEvent', event: { type, mid, id } })) return fail('unavailable');
    // A single acknowledgment covers earlier incoming whispers in this thread.
    for (const previous of seat.chatSession.index.values()) {
      if (previous.id === entry.id && previous.to === id) previous.read = true;
      if (previous === entry) break;
    }
    return;
  }
  if (type !== 'reaction' || !reactions.includes(emoji)) return fail('badReaction');
  const votes = entry.votes ??= new Map();
  if (votes.get(id) === emoji) votes.delete(id);
  else votes.set(id, emoji);
  const packet = { op: 'chatEvent', event: { type, mid, id, emoji: votes.get(id) || '' } };
  if (entry.to) {
    send(other.socket, packet);
    send(seat.socket, packet);
  } else {
    for (const s of seats.values()) if (eligible(s)) send(s.socket, packet);
  }
}

function errorCode(error) {
  return /^[a-z][A-Za-z]{0,32}$/.test(error?.message) ? error.message : 'badRequest';
}

function attach(socket) {
  const budget = {}, actionBudget = {};
  let code;
  let room;
  let seat;
  const handshake = setTimeout(() => reject(socket, 'network'), 12_000);

  async function hello(message) {
    const creating = message.op === 'create';
    const resuming = message.op === 'resume';
    const recovering = message.op === 'recover';
    if (!creating && !resuming && !recovering && message.op !== 'join') return reject(socket, 'badRequest');
    if (!rooms.has(code) && rooms.size >= MAX_ROOMS) return reject(socket, 'busy');
    room = creating
      ? { code, game: new Game({ countdownMs: 3000 }), seats: new Map() }
      : rooms.get(code);
    if (!room && store) {
      try { room = await restore(code); } catch { return retry(socket); }
    }
    if (socket.readyState !== WebSocket.OPEN) return;
    if (!room) return reject(socket, 'roomMissing');
    if (room.game.tick() && rooms.has(code)) {
      await commit(room);
      broadcast(room);
    }
    if (socket.readyState !== WebSocket.OPEN) return;
    let replaced;
    if (recovering) {
      const name = typeof message.name === 'string' ? message.name.normalize().trim().replace(/\s+/gu, ' ').toUpperCase() : '';
      const player = [...room.game.players.values()].find(p => !p.spectator && p.name.toUpperCase() === name);
      const candidate = player && room.seats.get(player.id);
      if (!candidate?.recovery || !/^\d{8}$/.test(typeof message.pin === 'string' ? message.pin : '') ||
          candidate.recovery.expires <= Date.now()) return reject(socket, 'invalidPin');
      if (!await consumePin(candidate, message.pin)) {
        await commit(room);
        return reject(socket, 'invalidPin');
      }
      seat = candidate;
      replaced = seat.socket;
      // Rotate the long-lived credential so an old tab can't undo the move.
      seat.token = crypto.randomUUID();
      if (!player.online) room.game.reconnect(seat.id);
    } else if (resuming) {
      // Public player IDs are deliberately distinct from private reconnect tokens.
      seat = [...room.seats.values()].find(s => s.token === message.token);
      if (!seat) return reject(socket, 'sessionExpired');
      reject(seat.socket, 'replaced');
      if (!room.game.players.get(seat.id).online) room.game.reconnect(seat.id);
    } else {
      const id = crypto.randomUUID();
      if (typeof message.name !== 'string') return reject(socket, 'invalidName');
      room.game.join(id, message.name, !creating && message.spectator === true);
      seat = { id, token: crypto.randomUUID(), seq: 0 };
      room.seats.set(id, seat);
    }
    rooms.set(code, room);
    seat.socket = socket;
    // Recheck support on every reconnect. Older tabs only understand public chat.
    seat.whisper = message.whisper === true;
    // Socket retries in the same page keep chat. A new tab, refresh or PIN
    // transfer starts with no access to the prior tab's message events.
    if (message.chatEvents !== true) delete seat.chatSession;
    else if (!resuming || !seat.chatSession || seat.chatSession.key !== message.chatSession) {
      seat.chatSession = { key: crypto.randomUUID(), index: new Map() };
    }
    clearTimeout(handshake);
    room.activeAt = Date.now();
    try { await commit(room); } catch (error) {
      retry(replaced);
      throw error;
    }
    if (replaced) reject(replaced, 'transferred');
    send(socket, { op: 'welcome', code: room.code, token: seat.token, seq: seat.seq, error: seat.error,
      chat: true, whisper: true, chatEvents: !!seat.chatSession, chatSession: seat.chatSession?.key });
    broadcast(room);
  }

  async function handle(message, receivedAt) {
    if (seat?.socket !== socket || rooms.get(code) !== room || !room.seats.has(seat.id)) return;
    if (message.op === 'ping') return send(socket, { op: 'pong' });
    if (message.op === 'chat' || message.op === 'whisper') return chat(room, seat, message, receivedAt);
    if (message.op === 'chatEvent') return chatEvent(room, seat, message);
    if (message.op === 'issuePin' || message.op === 'revokePin') {
      const p = room.game.players.get(seat.id);
      if (!p?.online || p.spectator) return send(socket, { op: 'pin', error: 'forbidden' });
      const issuing = message.op === 'issuePin';
      if (issuing && throttle(seat.pinBudget ??= {}, 2, 15_000)) {
        return send(socket, { op: 'pin', error: 'rateLimit' });
      }
      const pin = issuing ? await makePin(seat) : null;
      if (!issuing) delete seat.recovery;
      await commit(room);
      return send(socket, { op: 'pin', pin });
    }
    if (message.op === 'leave') {
      room.game.leave(seat.id);
      room.seats.delete(seat.id);
      seat.socket = null;
      socket.close();
      await commit(room);
      return broadcast(room);
    }
    const { seq, action } = message;
    if (message.op !== 'act' || !Number.isSafeInteger(seq) || seq < 1 || seq > seat.seq + 1 ||
        typeof action?.type !== 'string') return reject(socket, 'badRequest');
    // At-most-once even when a reconnect races the acknowledgment of a guess.
    if (seq <= seat.seq) {
      return send(socket, { op: 'ack', seq, error: seq === seat.seq ? seat.error : undefined });
    }
    seat.seq = seq;
    seat.error = undefined;
    if (throttle(actionBudget, 24, 100)) {
      seat.error = 'rateLimit';
      await commit(room);
      return send(socket, { op: 'ack', seq, error: seat.error });
    }
    const { game } = room;
    const before = game.version;
    game.tick();
    let event;
    try {
      if ((action.type === 'guess' || action.type === 'nudge') && game.phase === 'playing' && receivedAt < game.startedAt) {
        throw Error('notPlaying');
      }
      if (action.type === 'guess' && (action.game !== game.game || action.round !== game.round ||
          action.step !== game.step)) throw Error('notTurn');
      event = game.act(seat.id, action);
      room.activeAt = Date.now();
    } catch (error) {
      seat.error = errorCode(error);
    }
    await commit(room);
    send(socket, { op: 'ack', seq, error: seat.error });
    if (game.version !== before) broadcast(room);
    if (event?.cheer) {
      const notice = { op: 'cheer', game: game.game, from: seat.id, to: event.cheer, emoji: event.emoji };
      send(room.seats.get(event.cheer)?.socket, notice);
      send(socket, notice);
    }
    // The threshold is committed with the votes, but the alert is ephemeral.
    // Only the intended current socket receives it, never a replay on resume.
    if (event?.nudge) {
      send(room.seats.get(event.nudge)?.socket, {
        op: 'nudge', game: game.game, round: game.round, step: game.step,
      });
    }
  }

  socket.onmessage = ({ data }) => {
    if (socket.readyState !== WebSocket.OPEN) return;
    // Occasional bursts get a normal error. Close only a sustained flood.
    if (throttle(budget, 60, 35)) return reject(socket, 'rateLimit');
    if (typeof data !== 'string' || data.length > 4096) return reject(socket, 'badRequest');
    try {
      const message = JSON.parse(data);
      const first = !code;
      if (first) {
        code = message.op === 'create' ? roomCode() : message.code;
        if (typeof code !== 'string' || !/^[A-HJ-NP-Z2-9]{6}$/.test(code)) return reject(socket, 'badRequest');
      }
      const receivedAt = Date.now();
      enqueue(code, () => first ? hello(message) : handle(message, receivedAt), e => {
        if (e.message === 'reconnect') retry(socket);
        else reject(socket, errorCode(e));
      });
    } catch (error) {
      reject(socket, errorCode(error));
    }
  };
  socket.onclose = () => {
    clearTimeout(handshake);
    if (!code) return;
    enqueue(code, async () => {
      if (seat?.socket !== socket || rooms.get(code) !== room || !room.seats.has(seat.id)) return;
      seat.socket = null;
      room.game.disconnect(seat.id);
      await commit(room);
      broadcast(room);
    }, () => {});
  };
}

setInterval(() => {
  const now = Date.now();
  for (const room of rooms.values()) {
    if (queues.has(room.code)) continue;
    if ((room.emptySince && now - room.emptySince >= EMPTY_TTL) || now - room.activeAt >= IDLE_TTL) {
      rooms.delete(room.code);
      for (const seat of room.seats.values()) reject(seat.socket, 'roomExpired');
      continue;
    }
    const before = room.game.version;
    if (room.reclaimUntil && now >= room.reclaimUntil) {
      room.reclaimUntil = 0;
      for (const seat of room.seats.values()) if (!seat.socket) room.game.disconnect(seat.id);
    }
    room.game.tick();
    const changed = room.game.version !== before;
    if (changed || (store && !room.emptySince && now >= room.refreshAt)) {
      enqueue(room.code, async () => {
        await commit(room);
        if (changed) broadcast(room);
      }, () => {});
    }
  }
  for (const [key, budget] of limits) if (now - budget.last > 120_000) limits.delete(key);
}, 250);

// Keep repository metadata, test fixtures and server code out of the web root.
const files = new Set([
  'index.html', 'style.css', 'rules.css', 'app.js', 'game.js', 'transport.js', 'settings.js',
  'icons.js', 'config.js', 'sw.js', 'manifest.webmanifest',
]);
const mime = {
  html: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8',
  css: 'text/css; charset=utf-8', webmanifest: 'application/manifest+json',
  webp: 'image/webp', png: 'image/png', jpg: 'image/jpeg', woff2: 'font/woff2', svg: 'image/svg+xml',
};

async function serveChallenge(request, info, url) {
  const origin = request.headers.get('origin');
  const headers = { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', Vary: 'Origin' };
  const fail = (status, error) => Response.json({ error }, { status, headers });
  if (allowedOrigins.length && origin !== url.origin && !allowedOrigins.includes(origin)) {
    return fail(403, 'forbidden');
  }
  headers['Access-Control-Allow-Origin'] = origin || '*';
  if (request.method === 'OPTIONS') {
    headers['Access-Control-Allow-Methods'] = 'POST';
    headers['Access-Control-Allow-Headers'] = 'Content-Type';
    return new Response(null, { status: 204, headers });
  }
  if (request.method !== 'POST') return fail(405, 'invalid');
  const ip = 'solo:' + info.remoteAddr.hostname;
  const budget = limits.get(ip) || {};
  limits.set(ip, budget);
  if (throttle(budget, 120, 500)) return fail(429, 'rateLimit');
  if (!request.body || !/^(?:text\/plain|application\/json)(?:;|$)/i.test(request.headers.get('content-type'))) {
    return fail(415, 'invalid');
  }
  let message;
  try {
    // Bound the actual body, including requests sent without Content-Length.
    const bytes = new Uint8Array(4096);
    let length = 0;
    for await (const chunk of request.body) {
      if (length + chunk.length > bytes.length) return fail(413, 'invalid');
      bytes.set(chunk, length);
      length += chunk.length;
    }
    message = JSON.parse(new TextDecoder().decode(bytes.subarray(0, length)));
  } catch { return fail(400, 'invalid'); }
  if (['create', 'boardCreate', 'blitzCreate'].includes(message?.action) && throttle(budget.links ??= {}, 20, 5000)) {
    return fail(429, 'rateLimit');
  }
  try {
    return Response.json(await challenge(message), { headers });
  } catch (error) {
    const code = errorCode(error);
    if (code === 'expired') return fail(410, code);
    if (['invalid', 'badCode', 'badSettings', 'duplicate', 'nameTaken', 'full', 'newDay'].includes(code)) {
      return fail(400, code);
    }
    return fail(503, 'busy');
  }
}

async function serve(request, info) {
  const url = new URL(request.url);
  if (url.pathname === '/challenge') return serveChallenge(request, info, url);
  if (request.method !== 'GET' && request.method !== 'HEAD') return new Response(null, { status: 405 });
  if (url.pathname === '/health') {
    const backend = !store ? 'memory' : await store.healthy() ? 'redis' : 'unavailable';
    const ok = backend !== 'unavailable';
    return new Response(ok ? 'ok' : 'unavailable', {
      status: ok ? 200 : 503, headers: { 'X-Room-Store': backend, 'Cache-Control': 'no-store' },
    });
  }
  if (url.pathname === '/ws') {
    if (request.headers.get('upgrade')?.toLowerCase() !== 'websocket') return new Response(null, { status: 426 });
    const origin = request.headers.get('origin');
    if (allowedOrigins.length && origin !== url.origin && !allowedOrigins.includes(origin)) {
      return new Response(null, { status: 403 });
    }
    const ip = info.remoteAddr.hostname;
    const budget = limits.get(ip) || {};
    if (throttle(budget, 120, 500)) return new Response(null, { status: 429 });
    limits.set(ip, budget);
    const { socket, response } = Deno.upgradeWebSocket(request, { idleTimeout: 45 });
    attach(socket);
    return response;
  }
  const file = url.pathname.slice(1) || 'index.html';
  if (files.has(file) || /^assets\/[\w.-]+\.(?:webp|png|jpg|woff2|svg|js|css)$/.test(file)) {
    try {
      const data = await Deno.readFile(new URL(file, import.meta.url));
      return new Response(data, { headers: {
        'Content-Type': mime[file.split('.').pop()], 'Cache-Control': 'no-cache',
        'X-Content-Type-Options': 'nosniff',
      } });
    } catch (error) {
      if (!(error instanceof Deno.errors.NotFound)) throw error;
    }
  }
  return new Response('Not found', { status: 404 });
}

Deno.serve({
  port: Number(Deno.env.get('PORT') || 8000),
  hostname: Deno.env.get('HOST') || '0.0.0.0',
  onListen({ hostname, port }) { console.log(`Listening on http://${hostname}:${port}`); },
}, serve);
