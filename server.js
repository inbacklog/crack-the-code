// One Deno process owns every live room. Only game.view(id) leaves this process.
import { Game } from './game.js';

const rooms = new Map();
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
  } while (rooms.has(code));
  return code;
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
  if (socket?.readyState !== WebSocket.OPEN) return;
  if (socket.bufferedAmount > 1_000_000) {
    socket.close(4001, 'slow');
    return;
  }
  socket.send(JSON.stringify(message));
}

function reject(socket, error) {
  if (socket?.readyState !== WebSocket.OPEN) return;
  send(socket, { op: 'closed', error });
  socket.close(4000, error);
}

function broadcast(room) {
  const { game, seats } = room;
  let connected = false;
  for (const [id, seat] of seats) {
    if (!game.players.has(id)) {
      seats.delete(id);
      reject(seat.socket, 'kicked');
    } else if (seat.socket) {
      connected = true;
      send(seat.socket, { op: 'view', view: game.view(id) });
    }
  }
  room.emptySince = connected ? null : room.emptySince ?? Date.now();
  if (!seats.size) rooms.delete(room.code);
}

function errorCode(error) {
  return /^[a-z][A-Za-z]{0,32}$/.test(error?.message) ? error.message : 'badRequest';
}

function attach(socket) {
  const budget = {}, actionBudget = {};
  let room;
  let seat;
  const handshake = setTimeout(() => reject(socket, 'network'), 12_000);

  function hello(message) {
    const creating = message.op === 'create';
    const resuming = message.op === 'resume';
    if (!creating && !resuming && message.op !== 'join') return reject(socket, 'badRequest');
    if (creating && rooms.size >= MAX_ROOMS) return reject(socket, 'busy');
    room = creating
      ? { code: roomCode(), game: new Game(), seats: new Map() }
      : rooms.get(message.code);
    if (!room) return reject(socket, 'roomMissing');
    if (room.game.tick()) broadcast(room);
    if (resuming) {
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
      if (creating) rooms.set(room.code, room);
    }
    seat.socket = socket;
    clearTimeout(handshake);
    room.activeAt = Date.now();
    send(socket, { op: 'welcome', code: room.code, token: seat.token, seq: seat.seq, error: seat.error });
    broadcast(room);
  }

  function handle(message) {
    if (seat.socket !== socket) return;
    if (message.op === 'ping') return send(socket, { op: 'pong' });
    if (message.op === 'leave') {
      room.game.leave(seat.id);
      room.seats.delete(seat.id);
      seat.socket = null;
      socket.close();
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
      return send(socket, { op: 'ack', seq, error: seat.error });
    }
    const { game } = room;
    const before = game.version;
    game.tick();
    try {
      if (action.type === 'guess' && (action.game !== game.game || action.round !== game.round ||
          action.step !== game.step)) throw Error('notTurn');
      game.act(seat.id, action);
      room.activeAt = Date.now();
    } catch (error) {
      seat.error = errorCode(error);
    }
    send(socket, { op: 'ack', seq, error: seat.error });
    if (game.version !== before) broadcast(room);
  }

  socket.onmessage = ({ data }) => {
    if (socket.readyState !== WebSocket.OPEN) return;
    // Occasional bursts get a normal error. Close only a sustained flood.
    if (throttle(budget, 60, 35)) return reject(socket, 'rateLimit');
    if (typeof data !== 'string' || data.length > 4096) return reject(socket, 'badRequest');
    try {
      const message = JSON.parse(data);
      if (seat) handle(message);
      else hello(message);
    } catch (error) {
      reject(socket, errorCode(error));
    }
  };
  socket.onclose = () => {
    clearTimeout(handshake);
    if (seat?.socket !== socket || rooms.get(room.code) !== room) return;
    seat.socket = null;
    room.game.disconnect(seat.id);
    broadcast(room);
  };
}

setInterval(() => {
  const now = Date.now();
  for (const room of rooms.values()) {
    if ((room.emptySince && now - room.emptySince >= EMPTY_TTL) || now - room.activeAt >= IDLE_TTL) {
      rooms.delete(room.code);
      for (const seat of room.seats.values()) reject(seat.socket, 'roomExpired');
    } else if (room.game.tick()) broadcast(room);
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
  webp: 'image/webp', png: 'image/png', woff2: 'font/woff2', svg: 'image/svg+xml',
};

async function serve(request, info) {
  const url = new URL(request.url);
  if (request.method !== 'GET' && request.method !== 'HEAD') return new Response(null, { status: 405 });
  if (url.pathname === '/health') return new Response('ok');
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
  if (files.has(file) || /^assets\/[\w.-]+\.(?:webp|png|woff2|svg|js)$/.test(file)) {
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
