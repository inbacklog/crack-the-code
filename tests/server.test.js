// Real WebSockets, ephemeral loopback port and the same transport as the UI.
import { before, after, test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createServer } from 'node:net';
import { once } from 'node:events';
import { setTimeout as sleep } from 'node:timers/promises';
import { Connection } from '../transport.js';

let server;
let origin;
const storage = new Map();
Object.defineProperty(globalThis, 'sessionStorage', { value: {
  getItem: key => storage.get(key),
  setItem: (key, value) => storage.set(key, value),
  removeItem: key => storage.delete(key),
} });

async function launch(redis = '', port = 0, allowedOrigins = '') {
  const allowed = 'PORT,HOST,ALLOWED_ORIGINS' + (redis ? ',ROOM_REDIS_URL' : '');
  const processHandle = spawn('deno', [
    'run', '--allow-net=127.0.0.1', '--allow-env=' + allowed, '--allow-read=.', 'server.js',
  ], {
    cwd: new URL('../', import.meta.url),
    env: { ...process.env, HOST: '127.0.0.1', PORT: String(port), ALLOWED_ORIGINS: allowedOrigins, ROOM_REDIS_URL: redis },
    stdio: ['ignore', 'pipe', 'inherit'], windowsHide: true,
  });
  const url = await new Promise((resolve, reject) => {
    processHandle.once('error', reject);
    processHandle.once('exit', code => reject(Error('Deno exited with ' + code)));
    processHandle.stdout.on('data', data => {
      const url = data.toString().match(/http:\/\/127\.0\.0\.1:\d+/);
      if (url) resolve(url[0]);
    });
  });
  return { server: processHandle, origin: url };
}

before(async () => {
  ({ server, origin } = await launch());
}, { timeout: 10_000 });

after(() => server?.kill());

async function until(condition, message = 'Server update timed out') {
  const end = Date.now() + 6500;
  while (!condition()) {
    if (Date.now() > end) assert.fail(message);
    await sleep(10);
  }
}

function player(t, url = origin) {
  const errors = [], statuses = [], views = [], messages = [], chatErrors = [];
  const events = [], eventErrors = [];
  const c = new Connection(url, view => views.push(view), s => statuses.push(s), e => errors.push(e));
  c.onChat = m => messages.push(m);
  c.onChatError = e => chatErrors.push(e);
  c.onChatEvent = event => events.push(event);
  c.onChatEventError = (error, type) => eventErrors.push({ error, type });
  t.after(() => c.close());
  return Object.assign(c, { errors, statuses, views, messages, chatErrors, events, eventErrors });
}

test('only allowlisted static assets are served', async () => {
  const health = await fetch(origin + '/health');
  assert.equal(health.headers.get('x-room-store'), 'memory');
  assert.equal(await health.text(), 'ok');
  assert.match((await fetch(origin + '/transport.js')).headers.get('Content-Type'), /javascript/);
  for (const path of ['/server.js', '/room-store.js', '/recovery.js', '/challenge-server.js', '/.git/config', '/tests/server.test.js', '/assets/%2e%2e/server.js']) {
    assert.equal((await fetch(origin + path)).status, 404);
  }
});

test('invite and home links expose the same preview before JavaScript runs', async () => {
  const home = await (await fetch(origin + '/')).text();
  const invite = await (await fetch(origin + '/?room=ABC234')).text();
  assert.equal(invite, home);
  const head = invite.split('</head>')[0];
  assert.doesNotMatch(head, /property="og:url"|rel="canonical"/);
  const metadata = new Map(Array.from(head.matchAll(/<meta (?:name|property)="([^"]+)" content="([^"]+)"/g),
    ([, key, value]) => [key, value]));
  const image = new URL(metadata.get('og:image'));
  assert.equal(image.protocol, 'https:');
  assert.equal(metadata.get('twitter:image'), image.href);
  assert.equal(metadata.get('twitter:card'), 'summary_large_image');
  const file = await fetch(origin + image.pathname.slice(image.pathname.lastIndexOf('/assets/')));
  assert.equal(file.status, 200);
  assert.equal(file.headers.get('content-type'), metadata.get('og:image:type'));
  assert.deepEqual([...new Uint8Array(await file.arrayBuffer()).slice(0, 3)], [255, 216, 255]);
});

test('room codes, host permissions, lock, reconnect, removal and explicit exit', async t => {
  const host = player(t), guest = player(t), third = player(t);
  host.create('Λένα');
  await until(() => host.view);
  assert.match(host.code, /^[A-HJ-NP-Z2-9]{6}$/);
  guest.join(host.code.toLowerCase(), 'Pat');
  await until(() => guest.view && host.view.players.length === 2);
  const pat = () => host.view.players.find(p => p.name === 'Pat');
  const id = pat().id;
  guest.send({ type: 'lock', locked: true });
  await until(() => guest.errors.includes('forbidden'));
  host.send({ type: 'lock', locked: true });
  await until(() => guest.view.locked);
  third.join(host.code, 'Visitor');
  await until(() => third.errors.includes('locked'));
  guest.socket.close();
  await until(() => !pat().online);
  await until(() => guest.statuses.includes('reconnecting') && pat().online);
  assert.equal(pat().id, id);
  assert.equal(host.view.players.length, 2);
  host.send({ type: 'kick', id });
  await until(() => guest.errors.includes('kicked') && host.view.players.length === 1);
  assert.equal(guest.status, 'closed');
  host.close();
  third.join(host.code, 'Visitor');
  await until(() => third.errors.includes('roomMissing'));
});

test('room chat uses the current seat, reaches only its room and replays no history', async t => {
  const host = player(t), guest = player(t), other = player(t), viewer = player(t);
  host.create('Λένα');
  other.create('Outsider');
  await until(() => host.view && other.view);
  guest.join(host.code, 'Pat');
  await until(() => guest.view);
  guest.send({ type: 'avatar', avatar: 19 });
  // The host may not have received the join snapshot when the guest does.
  await until(() => row(host, guest)?.avatar === 19);
  const text = 'Καλησπέρα 👩‍💻 <b>Hello</b>';
  guest.socket.send(JSON.stringify({
    op: 'chat', text: '  ' + text + ' ', code: other.code, id: host.view.me, mid: 'fake',
    name: 'Λένα', avatar: 0, at: 123, token: 'not a chat field',
  }));
  await until(() => guest.messages.length && host.messages.length);
  const [{ at, mid }] = guest.messages;
  assert.match(mid, /^[0-9a-f-]{36}$/);
  assert.ok(Number.isSafeInteger(at) && at > 123);
  assert.deepEqual(host.messages, [{ mid, id: guest.view.me, name: 'Pat', avatar: 19, text, at }]);
  assert.deepEqual(guest.messages, host.messages);
  viewer.join(host.code, 'Spectator', true);
  await until(() => viewer.view);
  assert.equal(viewer.chat('🎯'), true);
  await until(() => guest.messages.length === 2 && viewer.messages.length);
  assert.deepEqual(viewer.messages.map(m => m.text), ['🎯']);
  guest.socket.close();
  await until(() => !row(host, guest).online);
  await until(() => guest.status === 'connected' && row(host, guest).online);
  host.chat('Back!');
  other.chat('Outside');
  await until(() => guest.messages.at(-1)?.text === 'Back!' && other.messages.length);
  assert.deepEqual(other.messages.map(m => m.text), ['Outside']);
  assert.deepEqual(guest.messages.map(m => m.text), [text, '🎯', 'Back!']);
  assert.ok(!JSON.stringify(host.views).includes(text));
  assert.equal(guest.seq, 1);
  assert.equal(guest.pending.size, 0);
});

test('chat validates text at the server, limits bursts and leaves game actions alone', async t => {
  const host = player(t), guest = player(t);
  assert.equal(guest.chat('offline'), false);
  assert.equal(guest.chatErrors.pop(), 'network');
  host.create('One');
  await until(() => host.view);
  guest.join(host.code, 'Two');
  await until(() => guest.view);
  for (const text of ['\u200b ', 'A\u202eB', 'X\nY', 'a'.repeat(241), { bad: true }]) {
    assert.equal(guest.chat(text), false);
    assert.equal(guest.chatErrors.pop(), 'badChat');
    guest.socket.send(JSON.stringify({ op: 'chat', text }));
  }
  await until(() => guest.chatErrors.length === 5);
  assert.deepEqual(guest.chatErrors, Array(5).fill('badChat'));
  const max = '🙂'.repeat(120);
  for (let i = 0; i < 6; i++) host.chat(max);
  await until(() => host.chatErrors.includes('rateLimit'));
  host.send({ type: 'lock', locked: true });
  await until(() => guest.view.locked);
  assert.deepEqual(host.messages.map(m => m.text), Array(5).fill(max));
  assert.deepEqual(guest.messages, host.messages);
  assert.deepEqual(host.errors, []);
  assert.equal(host.seq, 1);
});

test('only the two current seats receive a whisper, even at the WebSocket level', async t => {
  const host = player(t), dealer = player(t), a = player(t), b = player(t), viewer = player(t);
  host.create('Host');
  await until(() => host.view);
  dealer.join(host.code, 'Dealer');
  a.join(host.code, 'Alex');
  b.join(host.code, 'Bea');
  viewer.join(host.code, 'Spectator', true);
  const clients = [host, dealer, a, b, viewer];
  await until(() => clients.every(c => c.view?.players.length === 5));
  assert.ok(clients.every(c => c.whisperSupported));
  assert.equal(host.view.settings.whispers, 'always');
  host.send({ type: 'dealer', id: dealer.view.me });
  a.send({ type: 'avatar', avatar: 3 });
  await until(() => dealer.view.dealer === dealer.view.me && row(dealer, a).avatar === 3);
  dealer.send({ type: 'start', secret: '5832' });
  await until(() => clients.every(c => c.view.phase === 'playing'));
  const text = 'Συμμαχία; 🤫 <hello>';
  const raw = [];
  for (const c of clients) c.socket.addEventListener('message', e => {
    if (e.data.includes(text)) raw.push([c.view.me, JSON.parse(e.data).op]);
  });
  a.socket.send(JSON.stringify({
    op: 'whisper', to: b.view.me, text: ' ' + text + ' ', id: host.view.me,
    name: 'Dealer', avatar: 10, at: 123,
  }));
  a.chat('public');
  await until(() => clients.every(c => c.messages.at(-1)?.text === 'public'));
  const { at, mid } = b.messages[0];
  assert.match(mid, /^[0-9a-f-]{36}$/);
  assert.ok(at > 123);
  assert.deepEqual(b.messages[0], { mid, id: a.view.me, name: 'Alex', avatar: 3, at, text, to: b.view.me });
  assert.deepEqual(a.messages, b.messages);
  assert.deepEqual(raw.sort(), [[a.view.me, 'whisper'], [b.view.me, 'whisper']].sort());
  for (const c of [host, dealer, viewer]) assert.deepEqual(c.messages.map(m => m.text), ['public']);
  assert.equal(viewer.whisper(b.view.me, 'Hi'), true);
  await until(() => b.messages.length === 3 && viewer.messages.length === 2);
  assert.deepEqual(viewer.messages[1], b.messages[2]);
  assert.equal(b.messages[2].id, viewer.view.me);
  assert.equal(a.pending.size, 0);
  assert.ok(clients.every(c => !JSON.stringify(c.views).includes(text)));
});

test('malformed, offline, old and cross-room whisper recipients never fall back to public chat', async t => {
  const host = player(t), guest = player(t), outside = player(t);
  host.create('Host');
  outside.create('Other');
  await until(() => host.view && outside.view);
  guest.join(host.code, 'Guest');
  await until(() => guest.view);
  const id = guest.view.me;
  for (const to of [undefined, null, host.view.me, outside.view.me]) {
    host.socket.send(JSON.stringify({ op: 'whisper', to, text: 'private' }));
  }
  host.socket.send(JSON.stringify({ op: 'chat', to: id, text: 'private' }));
  await until(() => host.chatErrors.length === 5);
  assert.deepEqual(host.chatErrors, [...Array(4).fill('unavailable'), 'badChat']);
  host.whisper(id, 'over the combined limit');
  await until(() => host.chatErrors.at(-1) === 'rateLimit');
  guest.whisperSupported = false;
  assert.equal(guest.whisper(host.view.me, 'old server'), false);
  assert.equal(guest.chatErrors.pop(), 'unavailable');
  guest.whisperSupported = true;
  const old = new WebSocket(host.url);
  t.after(() => old.close());
  await once(old, 'open');
  old.send(JSON.stringify({ op: 'join', name: 'Older tab', code: host.code }));
  await until(() => guest.view.players.length === 3);
  const legacy = guest.view.players.find(p => p.name === 'Older tab');
  guest.whisper(legacy.id, 'unsupported');
  await until(() => guest.chatErrors.length === 1);
  assert.equal(guest.chatErrors[0], 'unavailable');
  const target = host.view.me;
  host.stepAway();
  await until(() => !guest.view.players.find(p => p.id === target).online);
  guest.whisper(target, 'offline');
  await until(() => guest.chatErrors.length === 2);
  assert.equal(guest.chatErrors[1], 'unavailable');
  guest.socket.send(JSON.stringify({ op: 'whisper', to: legacy.id, text: 'x'.repeat(241) }));
  await until(() => guest.chatErrors.length === 3);
  assert.equal(guest.chatErrors[2], 'badChat');
  assert.deepEqual([...host.messages, ...guest.messages, ...outside.messages], []);
});

test('room whisper policies apply in the lobby, countdown, play, pause and results', async t => {
  const host = player(t), guest = player(t);
  host.create('Host');
  await until(() => host.view);
  guest.join(host.code, 'Guest');
  await until(() => guest.view);
  const to = host.view.me;
  host.send({ type: 'settings', settings: { whispers: 'off' } });
  await until(() => guest.view.settings.whispers === 'off');
  guest.whisper(to, 'disabled');
  await until(() => guest.chatErrors.length === 1);
  guest.chat('public still works');
  await until(() => host.messages.length);
  host.send({ type: 'settings', settings: { whispers: 'between' } });
  await until(() => guest.view.settings.whispers === 'between');
  guest.whisper(to, 'lobby');
  await until(() => host.messages.length === 2);
  host.send({ type: 'start' });
  await until(() => guest.view.phase === 'playing');
  guest.whisper(to, 'countdown');
  await until(() => guest.chatErrors.length === 2);
  await until(() => row(guest, guest).canGuess);
  guest.whisper(to, 'playing');
  await until(() => guest.chatErrors.length === 3);
  host.send({ type: 'pause' });
  await until(() => guest.view.phase === 'paused');
  guest.whisper(to, 'paused');
  await until(() => guest.chatErrors.length === 4);
  assert.deepEqual(guest.chatErrors, Array(4).fill('whispersOff'));
  host.send({ type: 'end' });
  await until(() => guest.view.phase === 'ended');
  guest.whisper(to, 'results');
  await until(() => host.messages.length === 3 && guest.messages.length === 3);
  assert.deepEqual(host.messages.map(m => m.text), ['public still works', 'lobby', 'results']);
  assert.deepEqual(guest.messages, host.messages);
});

test('only original recipients can react to a room message, replace or toggle their own reaction', async t => {
  const host = player(t), guest = player(t), late = player(t), outsider = player(t);
  assert.equal(guest.reactChat('x', '🔥'), false);
  assert.deepEqual(guest.eventErrors.pop(), { error: 'network', type: 'reaction' });
  host.create('Host');
  outsider.create('Outside');
  await until(() => host.view && outsider.view);
  guest.join(host.code, 'Guest');
  await until(() => guest.view);
  host.chat('First');
  host.chat('Second');
  await until(() => guest.messages.length === 2);
  const [{ mid }, { mid: other }] = guest.messages;
  assert.notEqual(mid, other);
  late.join(host.code, 'Spectator', true);
  await until(() => late.view);
  for (const c of [late, outsider]) {
    assert.ok(c.chatEventsSupported);
    c.reactChat(mid, '👏');
    await until(() => c.eventErrors.length);
    assert.deepEqual(c.eventErrors[0], { error: 'unavailable', type: 'reaction' });
  }
  guest.readChat(mid);
  guest.reactChat(mid, 'X');
  const id = guest.view.me;
  guest.socket.send(JSON.stringify({ op: 'chatEvent', type: 'reaction', id: host.view.me, mid, emoji: '🔥' }));
  guest.reactChat(other, '😄');
  guest.reactChat(mid, '👏');
  guest.reactChat(mid, '👏');
  await until(() => host.events.length === 4 && guest.events.length === 4);
  assert.deepEqual(guest.eventErrors, [
    { error: 'unavailable', type: 'read' }, { error: 'badReaction', type: 'reaction' },
  ]);
  assert.deepEqual(host.events, [
    { type: 'reaction', mid, id, emoji: '🔥' },
    { type: 'reaction', mid: other, id, emoji: '😄' },
    { type: 'reaction', mid, id, emoji: '👏' },
    { type: 'reaction', mid, id, emoji: '' },
  ]);
  assert.deepEqual(guest.events, host.events);
  assert.deepEqual(late.events, []);
  assert.deepEqual(outsider.events, []);
  assert.equal(guest.seq, 0);
  assert.deepEqual(guest.chatErrors, []);
  guest.chatEventsSupported = false;
  assert.equal(guest.readChat(mid), false);
  assert.deepEqual(guest.eventErrors.pop(), { error: 'unavailable', type: 'read' });
});

test('whisper read markers only go to the sender and reactions stay between the original pair', async t => {
  const host = player(t), a = player(t), b = player(t), viewer = player(t);
  host.create('Host');
  await until(() => host.view);
  a.join(host.code, 'A');
  b.join(host.code, 'B');
  viewer.join(host.code, 'Spectator', true);
  const clients = [host, a, b, viewer];
  await until(() => clients.every(c => c.view?.players.length === 4));
  const wires = [];
  for (const c of [host, viewer]) c.socket.addEventListener('message', e => wires.push(e.data));
  const id = b.view.me;
  a.whisper(id, 'One');
  a.whisper(id, 'Two');
  await until(() => b.messages.length === 2);
  const [{ mid: first }, { mid }] = b.messages;
  // Even with the exact ID no other seat has access to this message.
  host.readChat(mid);
  viewer.reactChat(mid, '👏');
  a.readChat(mid);
  await until(() => [host, viewer, a].every(c => c.eventErrors.length));
  assert.deepEqual([host, viewer, a].map(c => c.eventErrors[0].error), Array(3).fill('unavailable'));
  b.socket.send(JSON.stringify({ op: 'chatEvent', type: 'read', mid, id: host.view.me, to: host.view.me }));
  b.readChat(mid);
  b.readChat(first);
  b.reactChat(mid, '🤝');
  await until(() => b.events.length && a.events.length >= 2);
  const reaction = { type: 'reaction', mid, id, emoji: '🤝' };
  assert.deepEqual(a.events, [{ type: 'read', mid, id }, reaction]);
  assert.deepEqual(b.events, [reaction]);
  host.send({ type: 'settings', settings: { whispers: 'off' } });
  await until(() => clients.every(c => c.view.settings.whispers === 'off'));
  b.reactChat(first, '🔥');
  b.readChat(first);
  await until(() => b.eventErrors.length === 2);
  assert.deepEqual(b.eventErrors.map(e => e.error), ['whispersOff', 'whispersOff']);
  assert.deepEqual([...host.events, ...viewer.events], []);
  assert.ok(wires.every(data => !data.includes(mid) && !data.includes(first)));
  assert.ok(clients.every(c => !JSON.stringify(c.views).includes(mid)));
});

test('same-tab reconnect retains chat event access while new tabs start with empty history', async t => {
  const a = player(t), b = player(t), fresh = player(t);
  a.create('One');
  await until(() => a.view);
  b.join(a.code, 'Two');
  await until(() => b.view);
  a.whisper(b.view.me, 'Before reconnect');
  await until(() => b.messages.length);
  const { mid } = b.messages[0];
  const session = b.hello.chatSession;
  assert.ok(session);
  assert.ok(!JSON.stringify(a.views).includes(session));
  b.socket.close();
  await until(() => b.statuses.includes('reconnecting') && b.status === 'connected' && row(a, b).online);
  assert.equal(b.hello.chatSession, session);
  b.reactChat(mid, '🎉');
  await until(() => a.events.length === 1 && b.events.length === 1);
  assert.ok(fresh.resume(a.code));
  await until(() => fresh.view && b.status === 'closed');
  assert.notEqual(fresh.hello.chatSession, session);
  fresh.readChat(mid);
  a.reactChat(mid, '👏');
  await until(() => fresh.eventErrors.length && a.eventErrors.length);
  assert.deepEqual(fresh.eventErrors[0], { type: 'read', error: 'unavailable' });
  assert.deepEqual(a.eventErrors[0], { type: 'reaction', error: 'unavailable' });
  assert.deepEqual(fresh.events, []);
  assert.deepEqual(fresh.messages, []);
  assert.equal(a.events.length, 1);
});

test('session replacement requires the private token and invalidates the old connection', async t => {
  const host = player(t), other = player(t), fresh = player(t);
  host.create('One');
  await until(() => host.view);
  const id = host.view.players[0].id;
  const sessionKey = 'ctc:' + host.url + ':' + host.code;
  const token = storage.get(sessionKey);
  assert.ok(token && token !== id);
  assert.ok(!JSON.stringify(host.view).includes(token));
  storage.set(sessionKey, id);
  assert.ok(other.resume(host.code));
  await until(() => other.errors.includes('sessionExpired'));
  assert.equal(host.status, 'connected');
  storage.set(sessionKey, token);
  assert.ok(fresh.resume(host.code));
  await until(() => fresh.view && host.errors.includes('replaced'));
  assert.equal(fresh.view.players[0].id, id);
  assert.equal(fresh.view.players.length, 1);
});

async function table(t, settings, secret = '5832', url = origin) {
  const dealer = player(t, url), a = player(t, url), b = player(t, url);
  dealer.create('Dealer');
  await until(() => dealer.view);
  a.join(dealer.code, 'Alex');
  b.join(dealer.code, 'Bea');
  await until(() => a.view && b.view && dealer.view.players.length === 3);
  dealer.send({ type: 'settings', settings });
  dealer.send({ type: 'start', secret });
  await until(() => [a, b, dealer].every(c => c.view.phase === 'playing'));
  assert.equal(a.view.elapsed, 0);
  assert.ok(a.view.startedAt > a.view.now && a.view.startedAt - a.view.now <= 3000);
  assert.equal(row(a, a).canGuess, false);
  a.send({ type: 'guess', guess: secret });
  dealer.send({ type: 'pause' });
  await until(() => a.errors.includes('notPlaying') && dealer.errors.includes('notPlaying'));
  a.errors.length = dealer.errors.length = 0;
  await until(() => [a, b].every(c => row(c, c).canGuess));
  assert.ok(a.view.now >= a.view.startedAt);
  assert.equal(row(a, a).attempts, 0);
  return { dealer, a, b };
}

function row(viewer, who) {
  return viewer.view.players.find(p => p.id === who.view.me);
}

test('one-use PIN transfers the original seat privately across devices even in a locked room', async t => {
  const { dealer, a, b } = await table(t, { visibility: 'private' });
  const id = a.view.me, old = a.hello.token, room = a.code;
  const pins = [], leaks = [];
  a.onPin = packet => pins.push(packet.pin);
  for (const c of [dealer, b]) c.onPin = () => leaks.push(c.view.me);
  a.send({type:'guess', guess:'5838'});
  dealer.send({type:'lock', locked:true});
  await until(() => row(a, a).submitted && a.view.locked);
  assert.ok(a.requestPin());
  await until(() => pins.length === 1);
  const pin = pins[0];
  assert.ok(/^\d{8}$/.test(pin));
  assert.ok(!JSON.stringify(dealer.view).includes('"recovery"'));
  const moved = player(t);
  moved.recover(room, 'Alex', pin === '00000000' ? '11111111' : '00000000');
  await until(() => moved.errors.includes('invalidPin'));
  assert.equal(a.status, 'connected');
  moved.recover(room, ' alex ', pin);
  await until(() => moved.view && a.errors.includes('transferred'));
  assert.equal(moved.view.me, id);
  assert.notEqual(moved.hello.token, old);
  assert.equal(moved.view.secret, null);
  assert.deepEqual(row(moved, moved).history.map(h => [h.guess, h.score]), [['5838',null]]);
  assert.deepEqual(leaks, []);
  const retry = player(t);
  retry.recover(room, 'Alex', pin);
  await until(() => retry.errors.includes('invalidPin'));
  retry.begin({op:'resume', code:room, token:old});
  await until(() => retry.errors.includes('sessionExpired'));
  assert.equal(moved.status, 'connected');
  b.send({type:'guess', guess:'5832'});
  await until(() => moved.view.phase === 'ended');
  assert.equal(row(moved, moved).latest, 3);
});

test('PINs can be revoked. Spectators cannot create them', async t => {
  const host = player(t), watcher = player(t), returning = player(t);
  host.create('Ήρα');
  await until(() => host.view);
  watcher.join(host.code, 'Watcher', true);
  await until(() => watcher.view);
  const answers = [];
  watcher.onPin = host.onPin = packet => answers.push(packet.error || packet.pin);
  watcher.requestPin();
  await until(() => answers.length === 1);
  assert.equal(answers[0], 'forbidden');
  host.requestPin();
  await until(() => answers.length === 2);
  host.requestPin(true);
  await until(() => answers.length === 3);
  assert.equal(answers[2], null);
  returning.recover(host.code, 'Ήρα', answers[1]);
  await until(() => returning.errors.includes('invalidPin'));
  assert.equal(host.status, 'connected');
});

test('winner cheers are delivered only to the selected winner and the sender', async t => {
  const { dealer, a, b } = await table(t, {});
  const cheers = [];
  for (const c of [dealer, a, b]) c.onCheer = event => cheers.push([c.view.me,event]);
  const msg = {type:'cheer', id:a.view.me, game:1, emoji:'👑'};
  dealer.send(msg);
  await until(() => dealer.errors.includes('forbidden'));
  for (const c of [a, b]) c.send({type:'guess',guess:'5832'});
  await until(() => dealer.view.phase === 'ended');
  a.send(msg);
  b.send({...msg, id:dealer.view.me});
  await until(() => a.errors.includes('forbidden') && b.errors.includes('forbidden'));
  dealer.send({...msg, emoji:'x'});
  await until(() => dealer.errors.includes('invalid'));
  assert.deepEqual(cheers, []);
  dealer.send(msg);
  await until(() => cheers.length === 2);
  assert.deepEqual(new Set(cheers.map(([id]) => id)), new Set([a.view.me, dealer.view.me]));
  for (const [,event] of cheers) {
    assert.deepEqual(event,{op:'cheer', from:dealer.view.me, to:a.view.me, game:1, emoji:'👑'});
  }
  assert.equal(a.view.reaction, null);
  dealer.send(msg);
  await until(() => dealer.errors.includes('cooldown'));
  assert.equal(cheers.length, 2);
});

test('only unique secret symbols reach guessers, invalid guesses cannot spend attempts', async t => {
  const { dealer, a, b } = await table(t, { mode: 'free', attempts: 1 }, '5115');
  for (const guest of [a, b]) {
    assert.equal(guest.view.choices, '15');
    assert.equal(guest.view.secret, null);
    assert.ok(guest.views.filter(v => v.phase === 'lobby').every(v => !v.choices));
  }
  // Bypass the UI with a syntactically valid four-digit guess containing a foreign digit.
  a.send({ type: 'guess', guess: '5110' });
  await until(() => a.errors.includes('badCode'));
  dealer.send({ type: 'pause' });
  await until(() => [a, b].every(c => c.view.phase === 'paused'));
  assert.equal(a.view.choices, '15');
  assert.equal(row(a, a).attempts, 0);
  assert.equal(row(dealer, a).history.length, 0);
  dealer.send({ type: 'resume' });
  await until(() => a.view.phase === 'playing');
  a.send({ type: 'guess', guess: '5115' });
  await until(() => [a, b].every(c => c.view.phase === 'ended'));
  assert.equal(row(a, a).attempts, 1);
  assert.deepEqual(b.view.winners, [a.view.me]);
  assert.ok(!b.view.choices);
});

test('private views, authoritative ordering, packet deduplication and same-room replay', async t => {
  const { dealer, a, b } = await table(t, { mode: 'free', visibility: 'private', target: 2 });
  const observer = player(t);
  observer.join(dealer.code, 'Observer', true);
  await until(() => observer.view);
  assert.equal(dealer.view.secret, '5832');
  observer.send({ type: 'guess', guess: '5832' });
  await until(() => observer.errors.includes('forbidden'));
  a.send({ type: 'guess', guess: '5328' });
  // Replay exactly the same request, even though repeated guesses are allowed.
  a.socket.send(a.pending.get(a.seq));
  await until(() => row(dealer, a).attempts && row(a, a).attempts);
  assert.equal(row(a, a).latest, 1);
  assert.equal(row(dealer, a).history[0].guess, '5328');
  for (const viewer of [a, b, observer]) {
    assert.equal(viewer.view.choices, '2358');
    assert.ok(!JSON.stringify(viewer.views).includes('"5832"'));
    if (viewer !== a) {
      assert.equal(row(viewer, a).attempts, null);
      assert.equal(row(viewer, a).best, null);
      assert.ok(!JSON.stringify(viewer.views).includes('"5328"'));
    }
  }
  a.send({ type: 'guess', guess: '5832' });
  b.send({ type: 'guess', guess: '5832' });
  await until(() => [a, b, dealer, observer].every(c => c.view.phase === 'ended'));
  const [winner] = a.view.winners;
  assert.equal(a.view.winners.length, 1);
  assert.deepEqual(b.view.winners, [winner]);
  assert.equal(row(dealer, a).attempts + row(dealer, b).attempts, 2);
  assert.equal(observer.view.secret, '5832');
  const loser = winner === a.view.me ? b : a;
  await until(() => loser.errors.includes('notPlaying'));
  dealer.send({ type: 'again' });
  await until(() => [a, b, dealer].every(c => c.view.phase === 'lobby'));
  assert.equal(a.view.game, 2);
  assert.notEqual(a.view.dealer, dealer.view.me);
  assert.equal(a.view.players.find(p => p.id === winner).points, 1);
  assert.equal(row(a, a).attempts, 0);
});

test('default sealed rounds reveal both winners only after the last submission', async t => {
  const { dealer, a, b } = await table(t, { visibility: 'public' });
  assert.equal(a.view.settings.mode, 'round');
  assert.equal(a.view.settings.target, 3);
  a.send({ type: 'guess', guess: '5832' });
  await until(() => [a, b, dealer].every(c => row(c, a).submitted));
  assert.equal(row(a, a).history[0].score, null);
  assert.equal(row(a, a).history[0].winning, false);
  assert.equal(row(b, a).firstTryWins, 0);
  assert.equal(row(b, a).solveTries, 0);
  assert.equal(a.view.poll, null);
  assert.equal(row(dealer, a).history[0].score, 4);
  const before = b.views.length;
  a.chat('Ready!');
  await until(() => b.messages.length);
  assert.equal(b.messages[0].text, 'Ready!');
  assert.equal(b.views.length, before);
  assert.ok(!JSON.stringify(b.messages).includes('5832'));
  assert.ok(!JSON.stringify(b.views).includes('"5832"'));
  b.send({ type: 'guess', guess: '5832' });
  await until(() => [a, b, dealer].every(c => c.view.phase === 'ended'));
  assert.deepEqual(a.view.winners, [a.view.me, b.view.me]);
  assert.equal(row(a, b).history[0].winning, true);
  assert.equal(row(a, b).firstTryWins, 1);
  assert.equal(row(b, a).solveTries, 1);
  const vote = { type: 'vote', yes: true, game: a.view.game };
  a.send({ ...vote, id: b.view.me });
  a.socket.send(a.pending.get(a.seq));
  await until(() => [a, b, dealer].every(c => c.view.poll?.yes.length === 1));
  for (const c of [a, b, dealer]) assert.deepEqual(c.view.poll, { yes: [a.view.me], total: 3 });
  a.send({ ...vote, yes: false });
  await until(() => [a, b, dealer].every(c => c.view.poll?.yes.length === 0));
  dealer.send({ type: 'again' });
  await until(() => [a, b, dealer].every(c => c.view.phase === 'lobby'));
  b.send(vote);
  await until(() => b.errors.includes('forbidden'));
  assert.equal(b.view.poll, null);
});

test('queued sockets cannot play, inspect the deal or use chat before their round starts', async t => {
  const { dealer, a, b } = await table(t, { visibility: 'public', spectators: false });
  const c = player(t);
  c.join(dealer.code, 'Chris');
  await until(() => c.view?.waiting === 'round');
  c.socket.send(JSON.stringify({ op: 'chat', text: 'Not playing yet' }));
  c.whisper(a.view.me, 'Queued sender');
  a.whisper(c.view.me, 'Queued recipient');
  await until(() => a.chatErrors.includes('unavailable') && c.chatErrors.length === 2);
  c.send({ type: 'guess', guess: '5832' });
  a.chat('For active seats only');
  a.send({ type: 'guess', guess: '2385' });
  await until(() => c.errors.includes('forbidden') && row(dealer, a).submitted && a.messages.length);
  b.send({ type: 'guess', guess: '5328' });
  await until(() => c.view.round === 2);
  for (const v of c.views.filter(v => v.waiting)) {
    assert.equal(v.choices, '');
    assert.equal(v.secret, null);
    assert.ok(v.players.every(p => !p.history.length));
  }
  assert.equal(c.view.waiting, null);
  assert.equal(row(c, c).canGuess, true);
  assert.deepEqual(c.messages, []);
  a.whisper(c.view.me, 'Welcome!');
  await until(() => c.messages[0]?.text === 'Welcome!');
  c.chat('I am in');
  c.send({ type: 'guess', guess: '5832' });
  await until(() => row(dealer, c).submitted);
  assert.deepEqual(dealer.messages.map(m => m.text), ['For active seats only', 'I am in']);
});

test('only the waiting socket gets one group nudge, without replay or public voter lists', async t => {
  const { dealer, a, b } = await table(t, { visibility: 'private', lateJoin: true });
  const c = player(t), target = player(t), other = player(t);
  const clients = [dealer, a, b, c, target, other];
  const alerts = [];
  for (const client of clients) client.onNudge = packet => alerts.push([client.view.me, packet]);
  // Keep another guesser active so a reconnect cannot close this round.
  c.join(dealer.code, 'Chris');
  target.join(dealer.code, 'Dana');
  other.join(dealer.code, 'Elli');
  await until(() => clients.every(p => p.view?.players.length === 6));
  const id = target.view.me;
  const action = { type: 'nudge', id };
  for (const client of [a, b, c]) client.send({ type: 'guess', guess: '5328' });
  await until(() => [a, b, c].every(p => p.view.nudgeTargets.includes(id)));
  a.send({ ...action, sender: c.view.me });
  a.socket.send(a.pending.get(a.seq));
  a.send(action);
  b.send(action);
  await until(() => [a, b].every(p => p.view.nudged.includes(id) && !p.pending.size));
  assert.deepEqual(alerts, []);
  c.send(action);
  c.socket.send(c.pending.get(c.seq));
  await until(() => alerts.length);
  target.socket.close();
  await until(() => !row(dealer, target).online);
  await until(() => target.status === 'connected' && row(dealer, target).online);
  c.send(action);
  await until(() => !c.pending.size);
  target.send({ type: 'guess', guess: '5832' });
  await until(() => row(dealer, target).submitted);
  assert.deepEqual(alerts, [[id, { op: 'nudge', game: 1, round: 1, step: 0 }]]);
  assert.ok(clients.every(p => !JSON.stringify(p.views).includes('nudgedBy')));
  assert.deepEqual(clients.flatMap(p => p.errors), []);
});

test('reconnect before an acknowledgment cannot double count; stale round numbers are rejected', async t => {
  const { dealer, a } = await table(t, { mode: 'free' });
  a.send({ type: 'guess', guess: '2385' });
  // Simulate losing the connection before the ack can reach the client.
  a.lost(a.socket);
  await until(() => a.status === 'connected' && !a.pending.size && row(a, a).attempts);
  assert.equal(a.view.choices, '2358');
  assert.equal(row(a, a).attempts, 1);
  a.send({ type: 'guess', guess: '5832', round: a.view.round + 1 });
  await until(() => a.errors.includes('notTurn'));
  assert.equal(row(dealer, a).attempts, 1);
  assert.equal(dealer.view.phase, 'playing');
});

test('automatic dealer hides the secret even from host and ends the game on schedule', async t => {
  const { dealer, a, b } = await table(t, { auto: true, gameTime: 1 });
  assert.equal(dealer.view.gameEnd - dealer.view.startedAt, 1000);
  assert.equal(dealer.view.dealer, null);
  assert.equal(row(dealer, dealer).canGuess, true);
  const choices = dealer.view.choices;
  for (const c of [dealer, a, b]) {
    assert.equal(c.view.secret, null);
    assert.equal(c.view.choices, choices);
  }
  await until(() => [dealer, a, b].every(c => c.view.phase === 'ended'));
  assert.match(dealer.view.secret, /^\d{4}$/);
  assert.equal(choices, [...new Set(dealer.view.secret)].sort().join(''));
  assert.equal(a.view.secret, dealer.view.secret);
  assert.deepEqual(a.view.winners, []);
});

// RESP2 loopback fixture for the exact commands used by the store. A developer
// can also pass TEST_ROOM_REDIS_URL for a disposable Redis/Valkey instance.
async function fixture(t, values) {
  const sockets = new Set();
  const bulk = str => str == null ? '$-1\r\n' : '$' + Buffer.byteLength(str) + '\r\n' + str + '\r\n';
  const db = createServer(socket => {
    sockets.add(socket);
    socket.on('close', () => sockets.delete(socket));
    socket.on('error', () => socket.destroy());
    let data = Buffer.alloc(0), watched, queued;
    function run([cmd, key, value, px, ttl, nx]) {
      if (cmd === 'PING') return '+PONG\r\n';
      if (cmd === 'GET') return bulk(values.get(key));
      if (cmd === 'GETRANGE') return bulk((values.get(key) || '').slice(+value, +px + 1));
      if (cmd === 'WATCH') {
        watched = [key, values.get(key)];
        return '+OK\r\n';
      }
      if (cmd === 'UNWATCH') {
        watched = null;
        return '+OK\r\n';
      }
      if (cmd === 'MULTI') {
        queued = [];
        return '+OK\r\n';
      }
      if (cmd === 'EXEC') {
        const [k, old] = watched;
        const command = queued;
        watched = queued = null;
        return values.get(k) === old ? '*1\r\n' + run(command) : '*-1\r\n';
      }
      if (queued) {
        queued = [cmd, key, value, px, ttl, nx];
        return '+QUEUED\r\n';
      }
      if (cmd === 'DEL') return ':' + Number(values.delete(key)) + '\r\n';
      assert.equal(cmd, 'SET');
      assert.equal(px, 'PX');
      const invitation = /:solo:board:[0-9a-f-]{36}$/.test(key);
      const maxTTL = invitation ? 30 * 86_400_000 : key.includes(':solo:') ? 7 * 86_400_000 : 300_000;
      assert.ok(+ttl > 0 && +ttl <= maxTTL);
      if (invitation) assert.ok(!value.includes('members') && !value.includes('token'));
      if (nx === 'NX' && values.has(key)) return bulk(null);
      values.set(key, value);
      return '+OK\r\n';
    }
    socket.on('data', chunk => {
      data = Buffer.concat([data, chunk]);
      while (data.length) {
        const end = data.indexOf('\r\n');
        if (end < 0) return;
        const count = +data.toString('ascii', 1, end);
        const args = [];
        let pos = end + 2;
        for (let i = 0; i < count; i++) {
          const next = data.indexOf('\r\n', pos);
          if (next < 0) return;
          const size = +data.toString('ascii', pos + 1, next);
          pos = next + 2;
          if (data.length < pos + size + 2) return;
          args.push(data.toString('utf8', pos, pos + size));
          pos += size + 2;
        }
        data = data.subarray(pos);
        socket.write(run(args));
      }
    });
  });
  db.listen(0, '127.0.0.1');
  await once(db, 'listening');
  t.after(() => {
    for (const socket of sockets) socket.destroy();
    db.close();
  });
  return 'redis://127.0.0.1:' + db.address().port;
}

test('daily and friend HTTP sessions persist across server restarts with a strict origin policy', async t => {
  const allowed = 'https://inbacklog.github.io';
  const redis = await fixture(t, new Map());
  const start = async () => {
    const app = await launch(redis, 0, allowed);
    t.after(() => app.server.kill());
    return app;
  };
  let app = await start();
  const post = (body, origin = allowed) => fetch(app.origin + '/challenge', {
    method: 'POST', headers: { origin, 'Content-Type': 'text/plain;charset=UTF-8' },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });
  const play = async body => {
    const response = await post(body);
    assert.equal(response.status, 200);
    assert.equal(response.headers.get('access-control-allow-origin'), allowed);
    assert.equal(response.headers.get('cache-control'), 'no-store');
    return response.json();
  };
  const daily = { action: 'start', kind: 'daily' };
  const denied = await post(daily, 'https://invalid.example');
  assert.equal(denied.status, 403);
  assert.equal(denied.headers.get('access-control-allow-origin'), null);
  assert.equal((await post('bad JSON')).status, 400);
  assert.equal((await post('x'.repeat(4097))).status, 413);
  const first = await play(daily);
  assert.equal(first.view.secret, null);
  const board = await play({ action: 'boardCreate', token: first.token, name: 'Alex', avatar: 0 });
  const another = await play(daily);
  const join = { action: 'boardJoin', id: board.id, token: another.token, name: 'Bea', avatar: 1 };
  const duplicate = await post({ ...join, name: 'Alex' });
  assert.equal(duplicate.status, 400);
  assert.equal((await duplicate.json()).error, 'nameTaken');
  const joined = await play(join);
  assert.equal(joined.entries.length, 2);
  const { id } = await play({
    action: 'create', target: 3, secret: '5832', choices: '2358',
    settings: { pool: 'numbers', difficulty: 'easy', length: 4, repeats: false },
  });
  const invite = { action: 'start', kind: 'friend', id };
  const friend = await play(invite);
  const attempt = { ...invite, action: 'guess', guess: '5823', attempt: 0, token: friend.token };
  const [a, b] = await Promise.all([play(attempt), play(attempt)]);
  assert.equal(a.view.players[0].attempts, 1);
  assert.equal(b.view.players[0].attempts, 1);
  assert.equal(a.view.secret, null);
  const exited = once(app.server, 'exit');
  app.server.kill();
  await exited;
  app = await start();
  const resumed = await play({ ...daily, token: first.token });
  if (resumed.id === first.id) {
    assert.equal(resumed.view.choices, first.view.choices);
    assert.equal(resumed.token, first.token);
    const restored = await play({ action: 'board', id: board.id, token: first.token });
    assert.deepEqual(restored.entries, [
      { name: 'Alex', avatar: 0, me: true, state: 'playing', attempts: null },
      { name: 'Bea', avatar: 1, me: false, state: 'playing', attempts: null },
    ]);
    assert.ok(!JSON.stringify(restored).includes(first.token));
    assert.ok(!JSON.stringify(restored).includes(another.token));
  }
  const continued = await play({ ...invite, token: friend.token });
  assert.equal(continued.view.secret, null);
  assert.equal(continued.view.players[0].latest, 2);
  const solved = await play({ ...attempt, guess: '5832', attempt: 1 });
  assert.deepEqual(solved.view.winners, ['solo']);
  assert.equal(solved.view.secret, '5832');
  const newcomer = await play(invite);
  assert.equal(newcomer.view.secret, null);
  assert.equal(newcomer.view.players[0].attempts, 0);
});

test('a PIN works from a saved room after closing the original tab and restarting the server', async t => {
  const values = new Map();
  const redis = process.env.TEST_ROOM_REDIS_URL || await fixture(t, values);
  const before = await launch(redis);
  t.after(() => before.server.kill());
  const playerA = player(t, before.origin);
  playerA.create('Ariadne');
  await until(() => playerA.view);
  const id = playerA.view.me, code = playerA.code;
  let secret;
  playerA.onPin = response => { secret = response.pin; };
  playerA.requestPin();
  await until(() => secret);
  const issued = [...values.values()][0];
  if (issued) assert.ok(!issued.includes(JSON.stringify(secret)));
  playerA.stepAway();
  if (issued) await until(() => [...values.values()][0] !== issued);
  const after = await launch(redis);
  t.after(() => after.server.kill());
  const playerB = player(t, after.origin);
  playerB.recover(code, 'Ariadne', secret);
  await until(() => playerB.view);
  assert.equal(playerB.view.me, id);
  assert.equal(playerB.view.host, id);
  assert.equal(playerB.view.players.length, 1);
  assert.equal(playerB.view.players[0].online, true);
  const duplicate = player(t, after.origin);
  duplicate.recover(code, 'Ariadne', secret);
  await until(() => duplicate.errors.includes('invalidPin'));
});

test('a process restart retains private seats, a sealed round and the latest deployment’s state', async t => {
  const values = new Map();
  const redis = process.env.TEST_ROOM_REDIS_URL || await fixture(t, values);
  const start = async port => {
    const app = await launch(redis, port);
    t.after(() => app.server.kill());
    const health = await fetch(app.origin + '/health');
    assert.equal(health.headers.get('x-room-store'), 'redis');
    return app;
  };
  const stop = async app => {
    const exited = once(app.server, 'exit');
    app.server.kill();
    await exited;
  };
  const original = await start();
  const { dealer, a, b } = await table(t, { mode: 'round', pool: 'greek' }, 'ΩΨΑΒ', original.origin);
  const clients = [dealer, a, b];
  const ids = clients.map(c => c.view.me);
  const snapshot = [...values.values()][0];
  const chat = 'This stays out of Redis';
  a.chat(chat);
  await until(() => clients.every(c => c.messages.length));
  const whisper = 'No private messages in Redis';
  a.whisper(b.view.me, whisper);
  await until(() => a.messages.length === 2 && b.messages.length === 2);
  const { mid } = b.messages[1];
  const chatSession = a.hello.chatSession;
  b.readChat(mid);
  b.reactChat(mid, '🤯');
  await until(() => a.events.length === 2 && b.events.length === 1);
  assert.ok([...values.values()][0] === snapshot);
  a.send({ type: 'guess', guess: 'ΩΨΒΑ' });
  await until(() => row(dealer, a).submitted && !a.pending.size);
  assert.ok([...values.values()].every(value =>
    ![chat, whisper, mid, chatSession, '🤯'].some(item => value.includes(item))));
  await stop(original);
  await start(new URL(original.origin).port);
  await until(() => clients.every(c => c.statuses.includes('reconnecting') && c.status === 'connected'));
  assert.deepEqual(clients.map(c => c.view.me), ids);
  b.reactChat(mid, '👏');
  await until(() => b.eventErrors.length);
  assert.equal(b.eventErrors[0].error, 'unavailable');
  assert.equal(a.events.length, 2);
  assert.equal(b.events.length, 1);
  b.whisper(a.view.me, 'After restart');
  await until(() => a.messages.length >= 3 && b.messages.length >= 3);
  for (const c of [a, b]) assert.deepEqual(c.messages.map(m => m.text), [chat, whisper, 'After restart']);
  assert.deepEqual(dealer.messages.map(m => m.text), [chat]);
  assert.equal(dealer.view.secret, 'ΩΨΑΒ');
  assert.equal(b.view.secret, null);
  assert.equal(row(b, a).history.length, 0);
  assert.equal(row(a, a).history[0].score, null);
  assert.equal(row(dealer, a).history[0].score, 2);

  // Another server claims the same room while the previous deploy drains.
  const replacement = await start();
  const next = player(t, replacement.origin);
  storage.set('ctc:' + next.url + ':' + dealer.code, dealer.hello.token);
  assert.ok(next.resume(dealer.code));
  await until(() => next.view);
  next.send({ type: 'lock', locked: true });
  await until(() => next.view.locked);
  dealer.send({ type: 'end' }); // stale owner, conflicting sequence
  await until(() => dealer.statuses.filter(s => s === 'reconnecting').length >= 2);
  await stop(replacement);
  next.close();
  await until(() => clients.every(c => c.status === 'connected' && c.view.locked));
  assert.equal(dealer.view.phase, 'playing');
  assert.equal(row(a, a).attempts, 1);
  b.send({ type: 'guess', guess: 'ΩΨΑΒ' });
  await until(() => clients.every(c => c.view.phase === 'ended'));
  assert.deepEqual(a.view.winners, [b.view.me]);
  assert.deepEqual(clients.flatMap(c => c.errors), []);
});
