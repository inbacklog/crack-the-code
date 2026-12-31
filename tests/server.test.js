// Real WebSockets, ephemeral loopback port and the same transport as the UI.
import { before, after, test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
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

before(async () => {
  server = spawn('deno', [
    'run', '--allow-net=127.0.0.1', '--allow-env=PORT,HOST,ALLOWED_ORIGINS', '--allow-read=.', 'server.js',
  ], {
    cwd: new URL('../', import.meta.url),
    env: { ...process.env, HOST: '127.0.0.1', PORT: '0', ALLOWED_ORIGINS: '' },
    stdio: ['ignore', 'pipe', 'inherit'], windowsHide: true,
  });
  origin = await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.once('exit', code => reject(Error('Deno exited with ' + code)));
    server.stdout.on('data', data => {
      const url = data.toString().match(/http:\/\/127\.0\.0\.1:\d+/);
      if (url) resolve(url[0]);
    });
  });
}, { timeout: 10_000 });

after(() => server?.kill());

async function until(condition, message = 'Server update timed out') {
  const end = Date.now() + 4000;
  while (!condition()) {
    if (Date.now() > end) assert.fail(message);
    await sleep(10);
  }
}

function player(t) {
  const errors = [], statuses = [], views = [];
  const c = new Connection(origin, view => views.push(view), s => statuses.push(s), e => errors.push(e));
  t.after(() => c.close());
  return Object.assign(c, { errors, statuses, views });
}

test('only allowlisted static assets are served', async () => {
  assert.equal(await (await fetch(origin + '/health')).text(), 'ok');
  assert.match((await fetch(origin + '/transport.js')).headers.get('Content-Type'), /javascript/);
  for (const path of ['/server.js', '/.git/config', '/tests/server.test.js', '/assets/%2e%2e/server.js']) {
    assert.equal((await fetch(origin + path)).status, 404);
  }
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

async function table(t, settings, secret = '5832') {
  const dealer = player(t), a = player(t), b = player(t);
  dealer.create('Dealer');
  await until(() => dealer.view);
  a.join(dealer.code, 'Alex');
  b.join(dealer.code, 'Bea');
  await until(() => a.view && b.view && dealer.view.players.length === 3);
  dealer.send({ type: 'settings', settings });
  dealer.send({ type: 'start', secret });
  await until(() => [a, b, dealer].every(c => c.view.phase === 'playing'));
  return { dealer, a, b };
}

function row(viewer, who) {
  return viewer.view.players.find(p => p.id === who.view.me);
}

test('only unique secret symbols reach guessers, invalid guesses cannot spend attempts', async t => {
  const { dealer, a, b } = await table(t, { attempts: 1 }, '5115');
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
  const { dealer, a, b } = await table(t, { visibility: 'private', target: 2 });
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

test('sealed simultaneous rounds reveal both winners only after the last submission', async t => {
  const { dealer, a, b } = await table(t, { mode: 'round', visibility: 'public' });
  a.send({ type: 'guess', guess: '5832' });
  await until(() => [a, b, dealer].every(c => row(c, a).submitted));
  assert.equal(row(a, a).history[0].score, null);
  assert.equal(row(a, a).history[0].winning, false);
  assert.equal(row(dealer, a).history[0].score, 4);
  assert.ok(!JSON.stringify(b.views).includes('"5832"'));
  b.send({ type: 'guess', guess: '5832' });
  await until(() => [a, b, dealer].every(c => c.view.phase === 'ended'));
  assert.deepEqual(a.view.winners, [a.view.me, b.view.me]);
  assert.equal(row(a, b).history[0].winning, true);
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
