import test from 'node:test'
import assert from 'node:assert/strict'
import { Game, alphabet, defaults, generate, normalize, valid } from '../game.js'

const create = (settings = {}, names = ['D', 'A', 'B']) => {
  const game = new Game()
  for (const id of names) game.join(id, id)
  game.act('D', { type: 'settings', settings })
  return game
}
const go = (settings, names) => {
  const game = create(settings, names)
  game.act('D', { type: 'start', secret: '5832' })
  return game
}
const row = (game, viewer, player = viewer) => game.view(viewer).players.find(p => p.id === player)
const guess = (game, player, guess, fields) => game.act(player, { type: 'guess', guess, ...fields })
const rejects = (fn, error) => assert.throws(fn, { message: error })
const fakeClock = t => {
  let time = 1_000_000
  t.mock.method(Date, 'now', () => time)
  return ms => { time += ms }
}

test('exact positions only, even when every digit is present elsewhere', () => {
  const g = go()
  for (const [value, score] of [['5328',1], ['5833',3], ['2385',0], ['5555',1]]) {
    guess(g, 'A', value)
    const h = row(g, 'A').history.at(-1)
    assert.deepEqual(h, { guess: value, score, round: 1, at: h.at, winning: false })
    assert.equal(row(g, 'A').latest, score)
    assert.equal(g.view('A').secret, null)
  }
  assert.equal(row(g, 'A').best, 3)
  assert.equal(row(g, 'A').attempts, 4)
  guess(g, 'B', '5832')
  rejects(() => guess(g, 'A', '5832'), 'notPlaying')
  const view = g.view('A')
  assert.equal(view.phase, 'ended')
  assert.equal(view.secret, '5832')
  assert.deepEqual(view.winners, ['B'])
  assert.equal(row(g, 'A', 'B').rank, 1)
  assert.equal(row(g, 'A', 'B').history[0].winning, true)
})

test('active choices expose only distinct symbols in alphabet order across roles and games', () => {
  const g = create({ rotation: 'stay', visibility: 'private' })
  g.join('S', 'Watcher', true)
  for (const [secret, choices] of [
    ['5832', '2358'], ['8253', '2358'], ['2358', '2358'],
    ['5115', '15'], ['1555', '15'], ['1115', '15'], ['0000', '0']
  ]) {
    assert.equal(g.view('A').choices, '')
    g.act('D', { type: 'start', secret })
    for (const id of g.players.keys()) {
      assert.equal(g.view(id).choices, choices)
      assert.equal(g.view(id).secret, id === 'D' ? secret : null)
    }
    g.act('D', { type: 'pause' })
    assert.equal(g.view('B').choices, choices)
    g.act('D', { type: 'resume' })
    guess(g, 'A', secret)
    assert.equal(g.view('A').choices, '')
    g.act('D', { type: 'again' })
  }
})

test('the server rejects symbols outside the choices without consuming an attempt', () => {
  for (const mode of ['free', 'survival', 'round', 'turn']) {
    const g = go({ mode, attempts: 1 })
    assert.ok(valid('5124', g.settings))
    assert.equal(valid('5124', g.settings, g.view('A').choices), false)
    rejects(() => guess(g, 'A', '5124', { choices: '0123456789' }), 'badCode')
    assert.equal(row(g, 'A').attempts, 0)
    assert.equal(row(g, 'A').canGuess, true)
    guess(g, 'A', '5832')
    if (mode === 'round') guess(g, 'B', '5832')
    assert.ok(g.winners.includes('A'))
  }
})

test('custom pools keep their configured order and permit different character counts', () => {
  const g = create({ pool: 'custom', custom: 'z3+b0ZB' })
  g.act('D', { type: 'start', secret: 'b0B3' })
  assert.equal(g.view('A').choices, '3B0')
  rejects(() => guess(g, 'A', 'Z0B3'), 'badCode')
  guess(g, 'A', 'bbbb')
  assert.equal(row(g, 'A').latest, 2)
  guess(g, 'A', 'b0b3')
  assert.deepEqual(g.winners, ['A'])
})

test('the repeat switch applies to both dealer and guessers without spending invalid attempts', () => {
  const game = create({ repeats: false })
  rejects(() => game.act('D', { type: 'start', secret: '5115' }), 'badCode')
  game.act('D', { type: 'start', secret: '5832' })
  rejects(() => guess(game, 'A', '5838'), 'badCode')
  assert.equal(row(game, 'A').attempts, 0)
  guess(game, 'A', '5823')
  assert.equal(row(game, 'A').latest, 2)
  const open = create({ repeats: true })
  open.act('D', { type: 'start', secret: '5115' })
  guess(open, 'A', '5511')
  assert.equal(row(open, 'A').latest, 2)
})

test('Greek input, uniform character pools, no repeats, leading zeroes', () => {
  assert.equal(normalize(' σ ς ά Ώ '), 'ΣΣΑΩ')
  assert.equal(alphabet({ pool: 'greek' }).length, 24)
  for (const pool of ['numbers', 'english', 'mixed', 'greek', 'custom']) {
    const s = { ...defaults, pool, custom: 'aA β Γ 1 + . @ ! ? =', length: 10, repeats: false }
    for (let i = 0; i < 10; i++) {
      const code = generate(s)
      assert.equal(new Set(code).size, 10)
      assert.ok(valid(code, s))
    }
  }
  const greek = create({ pool: 'greek', repeats: false })
  greek.act('D', { type: 'start', secret: 'γέτα' })
  assert.equal(greek.view('D').secret, 'ΓΕΤΑ')
  assert.equal(greek.view('A').choices, 'ΑΓΕΤ')
  rejects(() => guess(greek, 'A', 'ΓΕΤΩ'), 'badCode')
  rejects(() => guess(greek, 'A', 'γάτα'), 'badCode')
  rejects(() => guess(greek, 'A', 'AΓΔΕ'), 'badCode')
  guess(greek, 'A', 'γΕτα')
  assert.deepEqual(greek.winners, ['A'])
  const zero = create({ length: 2 })
  zero.act('D', { type: 'start', secret: '00' })
  guess(zero, 'B', '00')
  assert.equal(zero.view('A').secret, '00')
})

test('reject invalid settings atomically and invalid attempts never count', () => {
  const g = create()
  for (const settings of [
    { length: 11 }, { length: 1 }, { length: 3.5 }, { pool: 'constructor' },
    { pool: 'custom', custom: 'αάβ', repeats: false }, { custom: '🔐🔑' },
    { custom: 'A'.repeat(257) }, { target: 0 }, { attempts: -1 }, { mode: 'abc' },
    { roundTime: -1 }, { cooldown: '5' }, { maxPlayers: 2 }, { maxPlayers: 33 },
    { visibility: 'any' }, { revealHistory: 'true' }, { unknown: true }, { auto: 1 }, null, [],
    JSON.parse('{"__proto__":{}}')
  ]) {
    rejects(() => g.act('D', { type: 'settings', settings }), 'badSettings')
    assert.deepEqual(g.settings, defaults)
  }
  rejects(() => g.act('D', { type: 'start', secret: '12' }), 'badCode')
  assert.equal(g.phase, 'lobby')
  g.act('D', { type: 'start', secret: '1234' })
  for (const value of ['123', '12345', 'ABCD', null, 1234, {}, []]) {
    rejects(() => guess(g, 'A', value), 'badCode')
  }
  assert.equal(row(g, 'A').attempts, 0)
})

test('restricted room, spectator, host and dealer capabilities', () => {
  const g = create({ maxPlayers: 3, spectators: false })
  rejects(() => g.join('C', ' C '), 'roomFull')
  rejects(() => g.join('S', 'S', true), 'spectatorsOff')
  rejects(() => g.join('X', ' a '), 'nameTaken')
  rejects(() => g.join('X', '  '), 'invalidName')
  rejects(() => g.join('X', 'a'.repeat(21)), 'invalidName')
  g.act('A', { type: 'ready', ready: true })
  assert.equal(row(g, 'D', 'A').ready, true)
  g.act('D', { type: 'lock', locked: true })
  rejects(() => g.join('C', 'C'), 'locked')
  g.disconnect('A')
  g.reconnect('A')
  assert.equal(row(g, 'D', 'A').ready, false)
  g.act('D', { type: 'lock', locked: false })
  g.act('D', { type: 'dealer', id: 'B' })
  g.act('B', { type: 'settings', settings: { spectators: true } })
  g.join('S', 'S', true)
  rejects(() => g.act('D', { type: 'dealer', id: 'S' }), 'notFound')
  rejects(() => g.act('A', { type: 'settings', settings: { length: 6 } }), 'forbidden')
  rejects(() => g.act('B', { type: 'kick', id: 'A' }), 'forbidden')
  rejects(() => g.act('D', { type: 'start', secret: '0000' }), 'forbidden')
  g.act('B', { type: 'start', secret: '1984' })
  for (const id of ['B', 'S']) rejects(() => guess(g, id, '1984'), 'forbidden')
  for (const action of [{ type: 'start', secret: '0000' }, { type: 'settings', settings: { auto: true } }, { type: 'dealer', id: 'D' }]) {
    rejects(() => g.act('B', action), 'forbidden')
  }
  assert.equal(g.view('B').secret, '1984')
  assert.equal(g.view('D').secret, null)
  rejects(() => g.join('C', 'C'), 'inProgress')
  g.act('D', { type: 'kick', id: 'A' })
  rejects(() => g.reconnect('A'), 'notFound')
  g.act('D', { type: 'kick', id: 'B' })
  assert.equal(g.view('D').secret, null)
  assert.equal(g.view('D').dealer, null)
  guess(g, 'D', '1984')
  assert.equal(g.view('S').secret, '1984')
})

test('players and spectators can choose only their own avatar throughout the session', () => {
  const g = create({ visibility: 'private' })
  g.join('S', 'Watcher', true)
  assert.equal(row(g, 'D', 'A').avatar, null)
  g.act('A', { type: 'avatar', avatar: 0, id: 'B' })
  assert.equal(row(g, 'B', 'A').avatar, 0)
  assert.equal(row(g, 'A', 'B').avatar, null)
  for (const avatar of [-1, 12, 0.5, '2', null, {}, undefined]) {
    rejects(() => g.act('A', { type: 'avatar', avatar }), 'invalid')
  }
  g.act('D', { type: 'start', secret: '5832' })
  g.act('S', { type: 'avatar', avatar: 11 })
  assert.equal(row(g, 'A', 'S').avatar, 11)
  rejects(() => guess(g, 'S', '5832'), 'forbidden')
  g.act('D', { type: 'pause' })
  g.act('D', { type: 'avatar', avatar: 7 })
  g.disconnect('A')
  rejects(() => g.act('A', { type: 'avatar', avatar: 1 }), 'forbidden')
  g.reconnect('A')
  assert.equal(row(g, 'A').avatar, 0)
  g.act('D', { type: 'end' })
  g.act('B', { type: 'avatar', avatar: 5 })
  g.act('D', { type: 'again' })
  assert.deepEqual(g.view('S').players.map(p => p.avatar), [7, 0, 5, 11])
})

test('a human dealer needs someone online to play', () => {
  const g = create({}, ['D'])
  rejects(() => g.act('D', { type: 'start' }), 'notEnough')
  g.join('P', 'Player')
  g.disconnect('P')
  rejects(() => g.act('D', { type: 'start' }), 'notEnough')
  g.reconnect('P')
  g.act('D', { type: 'start' })
  assert.ok(valid(g.view('D').secret, g.settings))
})

test('auto dealer ignores submitted secret and can include every human', () => {
  const g = create({ auto: true, lateJoin: true })
  g.act('D', { type: 'start', secret: 'INVALID' })
  g.join('P', 'Player')
  assert.ok(valid(g.secret, g.settings))
  const expected = [...new Set(g.secret)].sort().join('')
  for (const id of g.players.keys()) {
    assert.equal(g.view(id).dealer, null)
    assert.equal(g.view(id).secret, null)
    assert.equal(g.view(id).choices, expected)
    assert.equal(row(g, id).canGuess, true)
  }
  const absent = [...alphabet(g.settings)].find(c => !expected.includes(c))
  rejects(() => guess(g, 'D', absent.repeat(g.settings.length)), 'badCode')
  guess(g, 'D', g.secret)
  assert.deepEqual(g.winners, ['D'])
})

for (const visibility of ['private', 'semi', 'public']) {
  test(visibility + ' filters views at source and reveals rankings on completion', () => {
    const g = go({ visibility })
    g.join('S', 'Watcher', true)
    guess(g, 'A', '5328')
    for (const viewer of ['B', 'S']) {
      const serialized = JSON.stringify(g.view(viewer))
      assert.ok(!serialized.includes('"5832"'))
      assert.equal(serialized.includes('"5328"'), visibility === 'public')
      const entry = row(g, viewer, 'A')
      assert.equal(entry.best, visibility === 'private' ? null : 1)
      assert.equal(entry.rank, visibility === 'private' ? null : 1)
      assert.equal(entry.attempts, visibility === 'private' ? null : 1)
    }
    assert.equal(row(g, 'D', 'A').history[0].guess, '5328')
    assert.equal(row(g, 'A').history[0].guess, '5328')
    const copy = g.view('A')
    copy.settings.length = 99
    copy.winners.push('A')
    copy.players.find(p => p.id === 'A').history[0].score = 4
    assert.equal(g.settings.length, 4)
    assert.equal(row(g, 'A').history[0].score, 1)
    assert.deepEqual(g.winners, [])
    guess(g, 'B', '2583')
    guess(g, 'B', '5832')
    assert.equal(g.settings.revealHistory, false)
    for (const viewer of ['A', 'B', 'D', 'S']) {
      const all = viewer === 'D' || visibility === 'public'
      const a = row(g, viewer, 'A'), b = row(g, viewer, 'B')
      assert.deepEqual(a.history.map(h => h.guess), all || viewer === 'A' ? ['5328'] : [])
      assert.deepEqual(b.history.map(h => h.guess), all || viewer === 'B' ? ['2583', '5832'] : ['5832'])
      assert.equal(b.history.at(-1).winning, true)
      assert.equal(b.attempts, 2)
      assert.equal(a.best, 1)
      assert.equal(a.rank, 2)
    }
    assert.equal(row(g, 'S', 'B').rank, 1)
  })
}

for (const visibility of ['private', 'semi']) {
  test(visibility + ' shares full history only after an opted-in reveal', () => {
    const g = go({ visibility, revealHistory: true })
    g.join('S', 'Watcher', true)
    guess(g, 'A', '2222')
    assert.deepEqual(row(g, 'B', 'A').history, [])
    assert.deepEqual(row(g, 'S', 'A').history, [])
    g.act('D', { type: 'end' })
    assert.equal(row(g, 'B', 'A').history[0].guess, '2222')
    assert.equal(row(g, 'S', 'A').history[0].guess, '2222')
  })
}

test('round results remain sealed, including perfect guesses, ties resolve together', () => {
  const g = go({ mode: 'round', visibility: 'public' })
  guess(g, 'B', '5832')
  rejects(() => guess(g, 'B', '8888'), 'submitted')
  const mine = row(g, 'B')
  assert.equal(mine.history[0].score, null)
  assert.equal(mine.history[0].winning, false)
  assert.equal(mine.best, null)
  assert.equal(mine.submitted, true)
  assert.equal(mine.canGuess, false)
  assert.deepEqual(row(g, 'A', 'B').history, [])
  assert.equal(row(g, 'D', 'B').history[0].score, 4)
  assert.deepEqual(g.winners, [])
  guess(g, 'A', '5832')
  assert.deepEqual(g.winners, ['B', 'A'])
  assert.deepEqual(g.champions, ['B', 'A'])
  for (const id of g.winners) {
    assert.equal(row(g, id).points, 1)
    assert.equal(row(g, id).history[0].winning, true)
  }
})

test('round timer advances once, timed-out winners are included at game deadline', t => {
  const advance = fakeClock(t)
  const g = go({ mode: 'round', roundTime: 10, gameTime: 15 })
  guess(g, 'A', '8832')
  advance(10_000)
  assert.equal(g.tick(), true)
  assert.equal(g.tick(), false)
  assert.equal(g.round, 2)
  assert.equal(row(g, 'A').best, 3)
  rejects(() => guess(g, 'B', '5832', { round: 1 }), 'notTurn')
  guess(g, 'A', '5832')
  advance(5_001)
  rejects(() => guess(g, 'B', '5832'), 'notPlaying')
  assert.deepEqual(g.winners, ['A'])
  assert.equal(g.view('A').elapsed, 15_000)
})

test('turn order, elapsed turns, stale submissions, offline skip, and limits', t => {
  const advance = fakeClock(t)
  const g = go({ mode: 'turn', attempts: 2, roundTime: 5 })
  assert.equal(g.turn, 'A')
  rejects(() => guess(g, 'B', '5832'), 'notTurn')
  const firstStep = g.step
  advance(5_000)
  rejects(() => guess(g, 'A', '5832'), 'notTurn')
  assert.equal(g.turn, 'B')
  guess(g, 'B', '3333')
  assert.equal(g.round, 2)
  rejects(() => guess(g, 'A', '5832', { step: firstStep }), 'notTurn')
  g.disconnect('A')
  assert.equal(g.turn, 'B')
  g.reconnect('A')
  guess(g, 'B', '3333')
  assert.equal(row(g, 'B').eliminated, true)
  assert.equal(g.turn, 'A')
  guess(g, 'A', '5555')
  assert.equal(g.turn, 'A')
  guess(g, 'A', '8888')
  assert.equal(g.phase, 'ended')
  assert.deepEqual(g.winners, [])
})

test('survival uses a finite default, eliminates exhausted players, allows a final win', () => {
  const g = go({ mode: 'survival' })
  assert.equal(g.view('A').limit, 6)
  for (let i = 0; i < 6; i++) guess(g, 'A', '2222')
  rejects(() => guess(g, 'A', '5832'), 'eliminated')
  for (let i = 0; i < 5; i++) guess(g, 'B', '3333')
  guess(g, 'B', '5832')
  assert.equal(row(g, 'B').eliminated, false)
  assert.deepEqual(g.winners, ['B'])
})

test('cooldown, duplicate policy and clocks correctly survive a pause', t => {
  const advance = fakeClock(t)
  const g = go({ gameTime: 30, cooldown: 5, duplicates: false })
  guess(g, 'A', '2222')
  guess(g, 'B', '2222')
  rejects(() => guess(g, 'A', '5555'), 'cooldown')
  advance(3_000)
  g.act('D', { type: 'pause' })
  advance(60_000)
  assert.equal(g.tick(), false)
  assert.equal(g.view('A').elapsed, 3_000)
  assert.equal(g.view('A').gameEnd - Date.now(), 27_000)
  rejects(() => guess(g, 'A', '5832'), 'notPlaying')
  g.act('D', { type: 'resume' })
  rejects(() => guess(g, 'A', '5832'), 'cooldown')
  advance(2_000)
  rejects(() => guess(g, 'A', '2222'), 'duplicate')
  guess(g, 'A', '5555')
  advance(25_000)
  g.tick()
  assert.equal(g.phase, 'ended')
  assert.equal(g.view('B').elapsed, 30_000)
  assert.deepEqual(g.winners, [])
})

test('first to two wins, dealer rotation, fresh games and lifetime points', () => {
  const g = go({ target: 2, rotation: 'next' })
  guess(g, 'B', '5832')
  assert.deepEqual(g.champions, [])
  g.act('D', { type: 'again' })
  assert.equal(g.dealer, 'A')
  assert.equal(row(g, 'B').wins, 1)
  assert.equal(row(g, 'B').attempts, 0)
  assert.equal(g.view('A').secret, null)
  g.act('A', { type: 'start', secret: '6789' })
  rejects(() => guess(g, 'B', '6789', { game: 1 }), 'notTurn')
  guess(g, 'B', '6789')
  assert.deepEqual(g.champions, ['B'])
  g.act('A', { type: 'again' })
  assert.equal(g.dealer, 'B')
  assert.equal(g.game, 3)
  assert.equal(row(g, 'B').wins, 0)
  assert.equal(row(g, 'B').points, 2)
  for (const rotation of ['winner', 'random', 'stay']) {
    const other = go({ rotation })
    guess(other, 'B', '5832')
    other.act('D', { type: 'again' })
    if (rotation === 'random') assert.ok(['A', 'B'].includes(other.dealer))
    else assert.equal(other.dealer, rotation === 'winner' ? 'B' : 'D')
  }
})

test('disconnections cannot freeze pending rounds or leak the secret to a new host', t => {
  const advance = fakeClock(t)
  const g = go({ mode: 'round' })
  guess(g, 'A', '5328')
  g.disconnect('B')
  assert.equal(g.round, 2)
  g.reconnect('B')
  g.disconnect('D')
  advance(44_999)
  assert.equal(g.tick(), false)
  advance(1)
  assert.equal(g.tick(), true)
  assert.equal(g.host, 'A')
  assert.equal(g.dealer, 'D')
  assert.equal(g.view('A').secret, null)
  g.act('A', { type: 'end' })
  g.act('A', { type: 'again' })
  assert.equal(g.dealer, 'A')
})

test('a disconnected lobby dealer can be replaced without losing the room', t => {
  const advance = fakeClock(t)
  const g = create()
  rejects(() => g.act('D', { type: 'replaceSecret' }), 'invalid')
  g.disconnect('D')
  advance(45_000)
  assert.equal(g.tick(), true)
  assert.equal(g.host, 'A')
  assert.equal(g.dealer, 'A')
  g.reconnect('D')
  g.act('A', { type: 'start', secret: '1776' })
  assert.equal(g.view('D').secret, null)
})

test('turn clock stops when all competitors disconnect and restarts on reconnect', t => {
  const advance = fakeClock(t)
  const g = go({ mode: 'turn', roundTime: 10 })
  g.disconnect('A')
  g.disconnect('B')
  advance(20_000)
  assert.equal(g.tick(), false)
  assert.equal(g.turn, null)
  assert.equal(g.view('D').roundEnd, 0)
  g.reconnect('A')
  assert.equal(g.turn, 'A')
  assert.equal(g.view('A').roundEnd - Date.now(), 10_000)
  guess(g, 'A', '5832')
  assert.deepEqual(g.winners, ['A'])
})

test('reducing the title target to a score already reached starts a new series', () => {
  const g = go({ target: 3, rotation: 'stay' })
  guess(g, 'B', '5832')
  g.act('D', { type: 'again' })
  g.act('D', { type: 'settings', settings: { target: 1 } })
  assert.equal(row(g, 'B').points, 1)
  assert.equal(row(g, 'B').wins, 0)
})
