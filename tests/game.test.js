import test from 'node:test'
import assert from 'node:assert/strict'
import { Game, alphabet, defaults, generate, normalize, reactions, valid } from '../game.js'
import { avatarCount } from '../assets/avatars.js'

const create = (settings = {}, names = ['D', 'A', 'B'], options) => {
  const game = new Game(options)
  for (const id of names) game.join(id, id)
  game.act('D', { type: 'settings', settings })
  return game
}
const go = (settings, names, options) => {
  const game = create(settings, names, options)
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

test('only the host can change private messaging and older rooms accept normal settings', () => {
  const g = create()
  assert.equal(g.view('B').settings.whispers, 'always')
  const set = (id, whispers) => g.act(id, {type:'settings', settings:{whispers}})
  rejects(() => set('D','public'), 'badSettings')
  g.act('D', {type:'dealer', id:'A'})
  rejects(() => set('A','off'), 'forbidden')
  set('D','between')
  assert.equal(g.view('A').settings.whispers, 'between')
  set('D','off')
  g.act('A', {type:'settings', settings:{length:5}})
  assert.equal(g.settings.whispers, 'off')
  delete g.settings.whispers
  g.act('A', {type:'settings', settings:{length:4}})
  assert.equal(g.settings.whispers, 'always')
})

test('new rooms wait for every connected competitor, share each round and race to three wins', t => {
  const advance = fakeClock(t)
  const g = create()
  const v = g.view('D')
  assert.equal(v.roundProgress, null)
  assert.equal(v.settings.mode, 'round')
  assert.equal(v.settings.target, 3)
  assert.equal(v.settings.rotation, 'next')
  assert.equal(v.settings.visibility, 'semi')
  assert.equal(v.settings.difficulty, 'easy')
  assert.equal(v.settings.roundTime, 0)
  assert.equal(v.settings.gameTime, 0)
  g.act('D', { type: 'start', secret: '5832' })
  guess(g, 'A', '5328')
  advance(120_000)
  assert.equal(g.tick(), false)
  assert.equal(g.round, 1)
  assert.deepEqual(g.view('B').roundProgress, [{ id: 'A', submitted: true }, { id: 'B', submitted: false }])
  rejects(() => guess(g, 'A', '5832'), 'submitted')
  assert.equal(row(g, 'A').latest, null)
  guess(g, 'B', '2385')
  assert.equal(g.round, 2)
  assert.deepEqual(g.view('A').roundProgress, [{ id: 'A', submitted: false }, { id: 'B', submitted: false }])
  assert.equal(row(g, 'B', 'A').latest, 1)
  assert.deepEqual(row(g, 'B', 'A').history, [])
  guess(g, 'A', '5832')
  assert.equal(g.phase, 'playing')
  guess(g, 'B', '5832')
  assert.deepEqual(g.winners, ['A', 'B'])
  assert.deepEqual(g.champions, [])
  for (const id of g.winners) {
    assert.equal(row(g, id).points, 1)
    assert.equal(row(g, id).attempts, 2)
    assert.equal(g.view(id).roundProgress, null)
  }
  for (const dealer of ['A', 'B', 'D']) {
    g.act('D', { type: 'again' })
    assert.equal(g.dealer, dealer)
    g.act(dealer, { type: 'start', secret: '5832' })
    const winner = dealer === 'B' ? 'D' : 'B'
    for (const p of g.competitors) guess(g, p.id, p.id === winner ? '5832' : '5328')
    assert.deepEqual(g.champions, dealer === 'D' ? ['B'] : [])
  }
})

test('private progress shows only participating seats and submission flags, even during pause', () => {
  const g = go({ visibility: 'private' }, ['D', 'A', 'B', 'C'])
  g.join('S', 'Watcher', true)
  guess(g, 'A', '5832')
  g.disconnect('A')
  g.disconnect('B')
  g.act('D', { type: 'pause' })
  const progress = [{ id: 'A', submitted: true }, { id: 'C', submitted: false }]
  for (const id of ['D', 'A', 'C', 'S']) assert.deepEqual(g.view(id).roundProgress, progress)
  for (const id of ['C', 'S']) {
    assert.equal(row(g, id, 'A').attempts, null)
    assert.deepEqual(row(g, id, 'A').history, [])
    assert.ok(!JSON.stringify(g.view(id)).includes('"5832"'))
  }
  g.reconnect('B')
  g.act('D', { type: 'resume' })
  assert.deepEqual(g.view('C').roundProgress.map(p => p.id), ['A', 'B', 'C'])
  guess(g, 'C', '2385')
  g.disconnect('B')
  assert.deepEqual(g.winners, ['A'])
  assert.equal(g.view('S').roundProgress, null)
})

test('only three distinct waiting competitors can trigger one private nudge per target and round', () => {
  const g = go({ visibility: 'private' }, ['D', 'A', 'B', 'C', 'X', 'Y'])
  g.join('S', 'Watcher', true)
  const action = { type: 'nudge', id: 'X', game: 1, round: 1, step: 0 }
  for (const id of ['D', 'S', 'A', 'X']) {
    assert.deepEqual(g.view(id).nudgeTargets, [])
    rejects(() => g.act(id, action), 'forbidden')
  }
  for (const id of ['A', 'B', 'C']) guess(g, id, '5328')
  assert.deepEqual(g.view('A').nudgeTargets, ['X', 'Y'])
  for (const id of ['D', 'S', 'A', 'B', 'absent']) rejects(() => g.act('A', { ...action, id }), 'forbidden')
  for (const field of ['game', 'round', 'step']) rejects(() => g.act('B', { ...action, [field]: 7 }), 'notTurn')
  assert.equal(g.act('A', action), undefined)
  const version = g.version
  assert.equal(g.act('A', action), undefined)
  assert.equal(g.version, version)
  assert.deepEqual(g.view('A').nudged, ['X'])
  assert.deepEqual(g.view('A').nudgeTargets, ['Y'])
  for (const id of ['B', 'C', 'D', 'X', 'S']) {
    assert.deepEqual(g.view(id).nudged, [])
    assert.ok(!JSON.stringify(g.view(id)).includes('nudgedBy'))
  }
  assert.equal(g.act('B', action), undefined)
  g.disconnect('A')
  assert.equal(g.act('C', action), undefined)
  g.reconnect('A')
  g.act('D', { type: 'pause' })
  assert.deepEqual(g.view('A').nudgeTargets, [])
  rejects(() => g.act('A', action), 'notPlaying')
  g.act('D', { type: 'resume' })
  assert.deepEqual(g.act('A', action), { nudge: 'X' })
  g.disconnect('A')
  g.reconnect('A')
  assert.equal(g.act('A', action), undefined)
  assert.equal(g.act('A', { ...action, id: 'Y' }), undefined)
  assert.equal(g.act('B', { ...action, id: 'Y' }), undefined)
  assert.deepEqual(g.act('C', { ...action, id: 'Y' }), { nudge: 'Y' })
  assert.equal(row(g, 'X', 'A').attempts, null)
  assert.equal(row(g, 'X').attempts, 0)
  assert.ok(!JSON.stringify(g.view('X')).includes('"5328"'))
  guess(g, 'X', '2385')
  guess(g, 'Y', '2385')
  rejects(() => g.act('A', action), 'notTurn')
  guess(g, 'A', '2385')
  assert.deepEqual(g.view('A').nudged, [])
  assert.deepEqual(g.view('A').nudgeTargets, ['B', 'C', 'X', 'Y'])
})

test('nudges follow the current turn, skip small tables and stay out of free play', t => {
  const advance = fakeClock(t)
  const action = { type: 'nudge', id: 'D', game: 1, round: 1, step: 1 }
  const g = go({ mode: 'turn', auto: true, roundTime: 5 }, ['D', 'A', 'B', 'C'], { countdownMs: 3000 })
  rejects(() => g.act('A', action), 'notPlaying')
  advance(3000)
  g.tick()
  assert.deepEqual(g.view('D').nudgeTargets, [])
  assert.deepEqual(g.view('B').nudgeTargets, ['D'])
  rejects(() => g.act('A', { ...action, id: 'B' }), 'forbidden')
  g.disconnect('C')
  assert.deepEqual(g.view('A').nudgeTargets, [])
  rejects(() => g.act('A', action), 'forbidden')
  g.reconnect('C')
  assert.equal(g.act('A', action), undefined)
  assert.equal(g.act('B', action), undefined)
  assert.deepEqual(g.act('C', action), { nudge: 'D' })
  advance(5000)
  rejects(() => g.act('C', { ...action, id: 'A' }), 'notTurn')
  assert.deepEqual(g.view('B').nudgeTargets, ['A'])
  assert.deepEqual(g.view('B').nudged, [])
  const free = go({ mode: 'free', auto: true }, ['D', 'A', 'B', 'C'])
  assert.deepEqual(free.view('A').nudgeTargets, [])
  rejects(() => free.act('A', { ...action, step: 0 }), 'forbidden')
})

test('timed rounds skip exhausted competitors and auto dealer includes the host', t => {
  const advance = fakeClock(t)
  const g = go({ auto: true, repeats: false, attempts: 1, roundTime: 5 })
  assert.deepEqual(g.view('D').roundProgress.map(p => p.id), ['D', 'A', 'B'])
  guess(g, 'A', g.secret.slice(1) + g.secret[0])
  advance(5000)
  g.tick()
  assert.deepEqual(g.view('D').roundProgress, [{ id: 'D', submitted: false }, { id: 'B', submitted: false }])
  guess(g, 'D', g.secret)
  guess(g, 'B', g.secret)
  assert.deepEqual(g.winners, ['D', 'B'])
  assert.equal(g.view('A').roundProgress, null)
})

test('exact positions only, even when every digit is present elsewhere', () => {
  const g = go({ mode: 'free' })
  assert.equal(g.view('A').roundProgress, null)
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
  const g = create({ mode: 'free', rotation: 'stay', visibility: 'private' })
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

test('difficulty adds a fixed, ordered set of extra choices and never labels them', () => {
  assert.equal(defaults.difficulty, 'easy')
  for (const [difficulty, count] of [['easy', 2], ['medium', 4], ['hard', 7], ['expert', 10]]) {
    const g = create({ mode: 'free', difficulty, lateJoin: true })
    g.act('D', { type: 'start', secret: '5115' })
    const { choices } = g.view('A')
    assert.equal(choices.length, count)
    assert.equal([...new Set(choices)].sort().join(''), choices)
    assert.ok(choices.includes('1') && choices.includes('5'))
    g.join('C', 'Late')
    g.disconnect('A')
    g.act('D', { type: 'pause' })
    g.reconnect('A')
    g.act('D', { type: 'resume' })
    for (const id of ['A', 'B', 'C']) {
      const view = g.view(id)
      assert.equal(view.choices, choices)
      assert.equal(view.secret, null)
      assert.doesNotMatch(JSON.stringify(view), /decoy|extrakey|"5115"/i)
    }
    const blocked = [...alphabet(g.settings)].find(c => !choices.includes(c))
    if (blocked) rejects(() => guess(g, 'C', blocked.repeat(4)), 'badCode')
    for (const c of choices) guess(g, 'A', c.repeat(4))
    assert.equal(row(g, 'A').attempts, count)
    assert.equal(g.view('A').choices, choices)
  }
})

test('small pools clamp difficulty, preserve pool order and support auto-generated codes', () => {
  for (const difficulty of ['medium', 'hard', 'expert']) {
    for (const custom of ['ZB', 'ZB9A']) {
      const g = create({ mode: 'free', difficulty, custom, length: 2, pool: 'custom', repeats: false, auto: true })
      g.act('D', { type: 'start' })
      assert.equal(g.view('A').choices, custom)
      rejects(() => guess(g, 'B', 'ZZ'), 'badCode')
      guess(g, 'D', g.secret)
      assert.equal(row(g, 'D').games, 1)
    }
  }
})

test('custom pools keep their configured order and permit different character counts', () => {
  const g = create({ mode: 'free', pool: 'custom', custom: 'z3+b0ZB' })
  g.act('D', { type: 'start', secret: 'b0B3' })
  assert.equal(g.view('A').choices, '3B0')
  rejects(() => guess(g, 'A', 'Z0B3'), 'badCode')
  guess(g, 'A', 'bbbb')
  assert.equal(row(g, 'A').latest, 2)
  guess(g, 'A', 'b0b3')
  assert.deepEqual(g.winners, ['A'])
})

test('the repeat switch applies to both dealer and guessers without spending invalid attempts', () => {
  const game = create({ mode: 'free', repeats: false })
  rejects(() => game.act('D', { type: 'start', secret: '5115' }), 'badCode')
  game.act('D', { type: 'start', secret: '5832' })
  rejects(() => guess(game, 'A', '5838'), 'badCode')
  assert.equal(row(game, 'A').attempts, 0)
  guess(game, 'A', '5823')
  assert.equal(row(game, 'A').latest, 2)
  const open = create({ mode: 'free', repeats: true })
  open.act('D', { type: 'start', secret: '5115' })
  guess(open, 'A', '5511')
  assert.equal(row(open, 'A').latest, 2)
})

test('Greek input, uniform character pools, no repeats, leading zeroes', () => {
  assert.equal(normalize(' σ ς ά Ώ '), 'ΣΣΑΩ')
  assert.equal(alphabet({ pool: 'greek' }).length, 24)
  for (const pool of ['numbers', 'english', 'mixed', 'greek', 'custom', 'colors', 'animals']) {
    const s = { ...defaults, pool, custom: 'aA β Γ 1 + . @ ! ? =', length: 10, repeats: false }
    for (let i = 0; i < 10; i++) {
      const code = generate(s)
      assert.equal(new Set(code).size, 10)
      assert.ok(valid(code, s))
    }
  }
  const greek = create({ mode: 'free', pool: 'greek', repeats: false })
  greek.act('D', { type: 'start', secret: 'γέτα' })
  assert.equal(greek.view('D').secret, 'ΓΕΤΑ')
  assert.equal(greek.view('A').choices, 'ΑΓΕΤ')
  rejects(() => guess(greek, 'A', 'ΓΕΤΩ'), 'badCode')
  rejects(() => guess(greek, 'A', 'γάτα'), 'badCode')
  rejects(() => guess(greek, 'A', 'AΓΔΕ'), 'badCode')
  guess(greek, 'A', 'γΕτα')
  assert.deepEqual(greek.winners, ['A'])
  const zero = create({ mode: 'free', length: 2 })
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
    { visibility: 'any' }, { revealHistory: 'true' }, { difficulty: 'other' },
    { unknown: true }, { auto: 1 }, null, [],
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
  rejects(() => g.join('C', 'C'), 'roomFull')
  g.act('D', { type: 'kick', id: 'A' })
  rejects(() => g.reconnect('A'), 'notFound')
  g.act('D', { type: 'kick', id: 'B' })
  assert.equal(g.view('D').secret, null)
  assert.equal(g.view('D').dealer, null)
  guess(g, 'D', '1984')
  assert.equal(g.view('S').secret, '1984')
})

test('a queued seat reserves capacity, survives reconnect and joins the next sealed round', () => {
  let g = go({ maxPlayers: 4, visibility: 'public', spectators: false })
  for (const p of g.players.values()) delete p.waiting // existing saved rooms
  guess(g, 'A', '5328')
  g.act('D', { type: 'pause' })
  g.join('C', 'Chris')
  assert.equal(g.view('C').waiting, 'round')
  assert.equal(row(g, 'A', 'C').waiting, true)
  assert.equal(row(g, 'D', 'C').rank, null)
  assert.equal(g.view('C').choices, '')
  assert.equal(g.view('C').roundProgress, null)
  assert.deepEqual(g.view('A').roundProgress.map(p => p.id), ['A', 'B'])
  rejects(() => g.join('E', 'E'), 'roomFull')
  rejects(() => g.join('S', 'S', true), 'spectatorsOff')
  g.act('C', { type: 'avatar', avatar: 1 })
  g.disconnect('C')
  g = restore(g)
  g.reconnect('C')
  g.act('D', { type: 'resume' })
  for (const type of ['guess', 'nudge', 'ready', 'vote', 'react', 'pause', 'end', 'dealer']) {
    rejects(() => g.act('C', { type, guess: '5832' }), 'forbidden')
  }
  assert.equal(row(g, 'C').canGuess, false)
  assert.deepEqual(g.view('C').nudgeTargets, [])
  guess(g, 'B', '2385')
  assert.equal(g.view('C').waiting, null)
  assert.equal(g.view('C').choices, '2358')
  assert.equal(row(g, 'C').avatar, 1)
  assert.equal(row(g, 'C').canGuess, true)
  assert.deepEqual(g.view('A').roundProgress.map(p => p.id), ['A', 'B', 'C'])
  guess(g, 'A', '2385')
  guess(g, 'B', '5328')
  assert.equal(g.round, 2)
  guess(g, 'C', '5832')
  assert.deepEqual(g.winners, ['C'])
  assert.equal(row(g, 'C').games, 1)
})

test('queue admission follows timers, complete turn cycles and the immediate join setting', t => {
  const advance = fakeClock(t)
  const timed = go({ roundTime: 3 })
  timed.join('C', 'Chris')
  advance(3000)
  timed.tick()
  assert.equal(timed.round, 2)
  assert.equal(row(timed, 'C').canGuess, true)
  const turns = go({ mode: 'turn', roundTime: 2 })
  turns.join('C', 'Chris')
  turns.join('S', 'Viewer', true)
  assert.equal(turns.view('S').waiting, null)
  guess(turns, 'A', '5328')
  assert.equal(turns.turn, 'B')
  assert.equal(turns.view('C').waiting, 'round')
  advance(2000)
  turns.tick()
  assert.equal(turns.round, 2)
  assert.equal(turns.turn, 'A')
  assert.equal(turns.view('C').waiting, null)
  guess(turns, 'A', '2385')
  guess(turns, 'B', '2385')
  assert.equal(turns.turn, 'C')
  guess(turns, 'C', '5832')
  assert.equal(row(turns, 'C').rank, 1)
  const immediate = go({ lateJoin: true })
  immediate.join('C', 'Chris')
  assert.equal(immediate.view('C').waiting, null)
  assert.equal(row(immediate, 'C').canGuess, true)
})

test('a game ending before admission grants no results or access to the prior deal', () => {
  for (const mode of ['round', 'turn', 'survival', 'free']) {
    const g = go({ mode, revealHistory: true, visibility: 'public', target: 1 })
    g.join('C', 'Chris')
    assert.equal(g.view('C').waiting, ['turn', 'round'].includes(mode) ? 'round' : 'game')
    guess(g, 'A', '5832')
    if (mode === 'round') guess(g, 'B', '2385')
    const queued = g.view('C')
    assert.equal(queued.phase, 'ended')
    assert.equal(queued.waiting, null)
    assert.equal(queued.arrivedAfterGame, true)
    assert.equal(queued.secret, null)
    assert.ok(queued.players.every(p => !p.history.length))
    g.act('C', {type: 'vote', game: g.game, yes: true})
    assert.deepEqual(g.view('A').poll, { yes: ['C'], total: 4 })
    const c = row(g, 'A', 'C')
    assert.deepEqual([c.rank, c.games, c.points, c.wins], [null, 0, 0, 0])
    assert.deepEqual(g.champions, ['A'])
    g.act('D', { type: 'again' })
    assert.equal(g.view('C').waiting, null)
    assert.equal(g.view('C').phase, 'lobby')
    assert.equal(g.members.length, 4)
  }
})

test('no queue is stranded if everyone leaves or the whole table exceeds the reconnect grace', t => {
  const advance = fakeClock(t)
  for (const action of ['leave', 'disconnect']) {
    const g = go({ mode: 'free' })
    g.join('C', 'Chris')
    for (const id of ['D', 'A', 'B']) g[action](id)
    if (action === 'disconnect') {
      advance(44999)
      g.tick()
      assert.equal(g.view('C').waiting, 'game')
      advance(1)
      g.tick()
    }
    assert.equal(g.phase, 'lobby')
    assert.equal(g.host, 'C')
    assert.equal(g.dealer, 'C')
    assert.equal(g.view('C').waiting, null)
    assert.equal(g.view('C').secret, null)
    g.act('C', { type: 'settings', settings: { auto: true } })
    g.act('C', { type: 'start' })
    assert.equal(row(g, 'C').canGuess, true)
  }
})

test('players and spectators can choose only their own avatar throughout the session', () => {
  const g = create({ visibility: 'private' })
  g.join('S', 'Watcher', true)
  assert.equal(row(g, 'D', 'A').avatar, null)
  g.act('A', { type: 'avatar', avatar: 0, id: 'B' })
  assert.equal(row(g, 'B', 'A').avatar, 0)
  assert.equal(row(g, 'A', 'B').avatar, null)
  for (let avatar = 20; avatar < avatarCount; avatar++) {
    g.act('B', { type: 'avatar', avatar })
    assert.equal(row(g, 'D', 'B').avatar, avatar)
  }
  for (const avatar of [-1, avatarCount, 0.5, '2', null, {}, undefined]) {
    rejects(() => g.act('A', { type: 'avatar', avatar }), 'invalid')
  }
  g.act('D', { type: 'start', secret: '5832' })
  g.act('S', { type: 'avatar', avatar: 19 })
  assert.equal(row(g, 'A', 'S').avatar, 19)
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
  assert.deepEqual(g.view('S').players.map(p => p.avatar), [7, 0, 5, 19])
})

test('reactions are allowlisted, per-seat throttled, temporary and open to spectators', t => {
  const advance = fakeClock(t)
  const g = go({ visibility: 'private' })
  g.join('S', 'Watcher', true)
  assert.equal(new Set(reactions).size, 6)
  assert.equal(g.view('A').reaction, null)
  for (const emoji of ['<script>', '👎', null, {}, 1, '']) {
    rejects(() => g.act('S', { type: 'react', emoji }), 'invalid')
  }
  for (const emoji of reactions) {
    g.act('S', { type: 'react', emoji, id: 'B', at: 1 })
    assert.deepEqual(g.view('A').reaction, { id: 'S', emoji, at: Date.now() })
    g.view('A').reaction.emoji = 'test'
    assert.equal(g.view('D').reaction.emoji, emoji)
    advance(1999)
    rejects(() => g.act('S', { type: 'react', emoji }), 'cooldown')
    advance(1)
  }
  g.act('A', { type: 'react', emoji: reactions[1] })
  g.act('B', { type: 'react', emoji: reactions[2] })
  assert.equal(g.view('S').reaction.id, 'B')
  assert.equal(row(g, 'A').attempts, 0)
  advance(2499)
  assert.equal(g.tick(), false)
  advance(1)
  assert.equal(g.view('A').reaction, null)
  assert.equal(g.tick(), true)
  assert.equal(g.tick(), false)
  g.act('S', { type: 'react', emoji: reactions[0] })
  g.leave('S')
  assert.equal(g.view('D').reaction, null)
})

test('Emoji Party uses distinct seats in receipt order and sends only the three emoji', t => {
  const advance = fakeClock(t)
  const g = go({visibility:'private'})
  g.join('S', 'Watcher', true)
  const react = (id, emoji) => g.act(id, {type:'react', emoji, party:['spoofed']})
  react('B', '🔥')
  advance(2000)
  react('S', '🎉')
  react('B', '👏')
  assert.deepEqual(g.view('D').reaction, {id:'B', emoji:'👏', at:Date.now()})
  rejects(() => react('B','😄'), 'cooldown')
  react('A', '🤝')
  const party = {id:'A', emoji:'🤝', at:Date.now(), party:['🎉', '👏', '🤝']}
  for (const id of ['A','B','D','S']) {
    const v = g.view(id)
    assert.deepEqual(v.reaction, party)
    assert.ok(v.players.every(p => !('partyReaction' in p)))
    assert.ok(!('nextPartyAt' in v))
    v.reaction.party[0] = 'changed'
  }
  assert.equal(g.view('S').secret,null)
  assert.deepEqual(restore(g).view('B').reaction, party)
  react('D', '🤯')
  assert.deepEqual(g.view('S').reaction, {id:'D', emoji:'🤯', at:Date.now()})
})

test('Emoji Party survives snapshots, limits bursts, and resets on the next game', t => {
  const advance = fakeClock(t)
  let g = go()
  const react = id => g.act(id, {type:'react', emoji:'👏'})
  const group = () => {
    for (const id of ['D','B','A']) react(id)
    return g.view('A').reaction.party
  }
  const emojis = ['👏','👏','👏']
  assert.deepEqual(group(), emojis)
  g = restore(g)
  advance(5500)
  assert.equal(group(), undefined)
  advance(2499)
  react('D')
  assert.equal(g.view('A').reaction.party, undefined)
  advance(1)
  react('B')
  assert.deepEqual(g.view('A').reaction.party, emojis)
  g.act('D', {type:'end'})
  g.act('D', {type:'again'})
  assert.equal(g.view('D').reaction, null)
  g.act(g.dealer, {type:'start', secret:'5832'})
  react('A')
  assert.equal(g.view('A').reaction.party, undefined)
  advance(2501)
  assert.deepEqual(group(), emojis)
})

test('Emoji Party ignores stale, offline and removed seats in a legacy room', t => {
  const advance = fakeClock(t)
  const old = go()
  delete old.nextPartyAt
  for (const player of old.players.values()) delete player.partyReaction
  let g = restore(old)
  g.join('S', 'Watcher', true)
  const react = id => g.act(id, {type:'react', emoji:'🔥'})
  react('A')
  advance(2501)
  react('B')
  react('D')
  assert.equal(g.view('S').reaction.party, undefined)
  g.disconnect('B')
  react('S')
  assert.equal(g.view('A').reaction.party, undefined)
  g.leave('S')
  g.reconnect('B')
  react('A')
  assert.equal(g.view('D').reaction.party, undefined)
  advance(2000)
  g = restore(g)
  react('B')
  assert.deepEqual(g.view('A').reaction.party, ['🔥','🔥','🔥'])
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
  const g = create({ mode: 'free', auto: true, lateJoin: true })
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

test('automatic round games wait for the host and all players through a rematch, never spectators', () => {
  const players = ['D', 'A', 'B']
  const g = create({ auto: true, mode: 'round', repeats: false, target: 2 }, players)
  g.join('S', 'Watcher', true)
  rejects(() => g.act('A', { type: 'start' }), 'forbidden')
  g.act('D', { type: 'start' })
  for (const game of [1, 2]) {
    const secret = g.secret
    // Non-repeating codes make every shifted guess a legal, certain miss.
    const miss = secret.slice(1) + secret[0]
    for (const round of [1, 2]) {
      for (const id of [...players, 'S']) {
        const view = g.view(id)
        assert.equal(view.game, game)
        assert.equal(view.round, round)
        assert.equal(view.host, 'D')
        assert.equal(view.dealer, null)
        assert.equal(view.settings.auto, true)
        assert.equal(view.secret, null)
        assert.deepEqual(view.roundProgress, players.map(id => ({ id, submitted: false })))
        assert.equal(row(g, id).canGuess, id !== 'S')
      }
      rejects(() => guess(g, 'S', miss), 'forbidden')
      if (round === 1) {
        guess(g, 'A', miss)
        guess(g, 'B', miss)
        assert.equal(g.round, 1)
        assert.equal(row(g, 'D').canGuess, true)
        assert.deepEqual(row(g, 'D', 'A').history, [])
        guess(g, 'D', miss)
        for (const id of players) assert.equal(row(g, id).latest, 0)
      } else {
        guess(g, 'D', secret)
        rejects(() => guess(g, 'D', miss), 'submitted')
        guess(g, 'A', miss)
        assert.equal(g.phase, 'playing')
        assert.equal(row(g, 'D').history.at(-1).score, null)
        for (const id of [...players, 'S']) {
          assert.equal(g.view(id).secret, null)
          assert.deepEqual(g.view(id).winners, [])
          if (id !== 'D') assert.deepEqual(row(g, id, 'D').history, [])
        }
        guess(g, 'B', miss)
      }
    }
    assert.equal(g.phase, 'ended')
    assert.deepEqual(g.winners, ['D'])
    assert.deepEqual(g.champions, game === 2 ? ['D'] : [])
    for (const id of [...players, 'S']) {
      assert.equal(g.view(id).secret, secret)
      assert.equal(row(g, id).attempts, id === 'S' ? 0 : 2)
      assert.equal(row(g, id).games, id === 'S' ? 0 : game)
    }
    if (game === 1) {
      rejects(() => g.act('A', { type: 'rematch', game }), 'forbidden')
      g.act('D', { type: 'rematch', game })
    }
  }
  g.act('D', { type: 'again' })
  assert.equal(g.phase, 'lobby')
  assert.equal(g.view('D').settings.auto, true)
  assert.equal(g.view('D').secret, null)
  assert.equal(row(g, 'D').points, 2)
  assert.equal(row(g, 'D').wins, 0)
})

test('switching between a named dealer and the computer changes start and secret access only in the lobby', () => {
  const g = create()
  g.act('D', { type: 'dealer', id: 'B' })
  g.act('D', { type: 'settings', settings: { auto: true } })
  rejects(() => g.act('B', { type: 'start' }), 'forbidden')
  g.act('D', { type: 'start' })
  assert.equal(row(g, 'B').canGuess, true)
  g.act('D', { type: 'pause' })
  rejects(() => g.act('D', { type: 'settings', settings: { auto: false } }), 'forbidden')
  rejects(() => g.act('D', { type: 'dealer', id: 'D' }), 'forbidden')
  for (const id of ['D', 'A', 'B']) assert.equal(g.view(id).secret, null)
  g.act('D', { type: 'resume' })
  for (const id of ['D', 'A', 'B']) guess(g, id, g.secret)
  assert.deepEqual(g.winners, ['D', 'A', 'B'])
  g.act('D', { type: 'again' })
  g.act('D', { type: 'settings', settings: { auto: false } })
  assert.equal(g.dealer, 'B')
  rejects(() => g.act('D', { type: 'start' }), 'forbidden')
  g.act('B', { type: 'start', secret: '5832' })
  assert.equal(g.view('B').secret, '5832')
  assert.equal(row(g, 'B').canGuess, false)
  for (const id of ['D', 'A']) {
    assert.equal(g.view(id).secret, null)
    assert.equal(row(g, id).canGuess, true)
  }
})

for (const visibility of ['private', 'semi', 'public']) {
  test(visibility + ' filters views at source and reveals rankings on completion', () => {
    const g = go({ mode: 'free', visibility })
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
  const g = go({ mode: 'round', target: 1, visibility: 'public' })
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
  const g = go({ mode: 'free', target: 2, rotation: 'next' })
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
    const other = go({ mode: 'free', rotation })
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
  const g = go({ mode: 'free', target: 3, rotation: 'stay' })
  guess(g, 'B', '5832')
  g.act('D', { type: 'again' })
  g.act('D', { type: 'settings', settings: { target: 1 } })
  assert.equal(row(g, 'B').points, 1)
  assert.equal(row(g, 'B').wins, 0)
})

test('countdown locks guesses and pausing, starting all clocks at GO across game modes', t => {
  const advance = fakeClock(t)
  for (const mode of ['free', 'survival', 'round', 'turn']) {
    const g = go({ mode, gameTime: 9, roundTime: 2 }, undefined, { countdownMs: 3000 })
    const start = Date.now()
    const before = g.view('A')
    assert.equal(before.phase, 'playing')
    assert.equal(before.startedAt, start + 3000)
    assert.equal(before.choices, '')
    assert.equal(before.countingDown, true)
    assert.equal(before.gameEnd, start + 12000)
    assert.equal(before.roundEnd, ['round', 'turn'].includes(mode) ? start + 5000 : 0)
    advance(2999)
    assert.equal(g.tick(), false)
    assert.equal(row(g, 'A').canGuess, false)
    assert.equal(g.view('A').elapsed, 0)
    rejects(() => guess(g, 'A', '5832'), 'notPlaying')
    rejects(() => g.act('D', { type: 'pause' }), 'notPlaying')
    assert.equal(row(g, 'A').attempts, 0)
    advance(1)
    assert.equal(g.tick(), true)
    assert.equal(g.tick(), false)
    assert.equal(row(g, 'A').canGuess, true)
    assert.equal(g.view('A').countingDown, false)
    assert.equal(g.view('A').choices, '2358')
    advance(41)
    guess(g, 'A', '5832')
    if (mode === 'round') guess(g, 'B', '5555')
    assert.equal(g.view('A').elapsed, 41)
    assert.equal(row(g, 'A').fastestSolve, 41)
  }
})

test('turn changes during countdown retain the GO deadline, premature end has no stats', t => {
  const advance = fakeClock(t)
  const g = go({ mode: 'turn', roundTime: 4 }, undefined, { countdownMs: 3000 })
  const deadline = g.roundEnd
  advance(1000)
  g.disconnect('A')
  assert.equal(g.turn, 'B')
  assert.equal(g.roundEnd, deadline)
  g.act('D', { type: 'end' })
  assert.equal(g.view('A').elapsed, 0)
  assert.deepEqual(g.view('B').podium, [])
  assert.equal(row(g, 'B').games, 0)
  assert.equal(row(g, 'B').averageGuesses, null)
})

test('statistics are updated on completion only and exclude dealer, spectator and absent seats', t => {
  const advance = fakeClock(t)
  const g = create({ mode: 'free', visibility: 'private', target: 2, rotation: 'next' }, ['D', 'A', 'B', 'C'])
  g.join('S', 'Watcher', true)
  g.disconnect('C')
  g.act('D', { type: 'start', secret: '5832' })
  guess(g, 'B', '2222')
  assert.equal(row(g, 'S', 'B').games, 0)
  assert.equal(row(g, 'S', 'B').averageGuesses, null)
  assert.deepEqual(g.view('A').podium, [])
  advance(20)
  g.act('D', { type: 'pause' })
  advance(5000)
  g.act('D', { type: 'resume' })
  advance(30)
  guess(g, 'B', '5832')
  for (const id of ['D', 'S', 'C']) assert.equal(row(g, 'S', id).games, 0)
  assert.equal(row(g, 'A').averageGuesses, 0)
  assert.equal(row(g, 'B').averageGuesses, 2)
  assert.equal(row(g, 'B').fastestSolve, 50)
  assert.deepEqual(g.view('A').podium, ['B'])
  g.act('D', { type: 'again' })
  assert.equal(g.dealer, 'A')
  g.act('A', { type: 'start', secret: '5832' })
  g.reconnect('C')
  assert.deepEqual(g.view('B').podium, [])
  advance(80)
  guess(g, 'B', '5832')
  assert.equal(row(g, 'A').games, 1)
  assert.equal(row(g, 'B').games, 2)
  assert.equal(row(g, 'B').averageGuesses, 1.5)
  assert.equal(row(g, 'B').fastestSolve, 50)
  assert.equal(row(g, 'C').games, 1)
  assert.equal(row(g, 'D').games, 1)
  assert.equal(row(g, 'S').games, 0)
})

test('rank ties share places and all round winners rank first even with different attempts', t => {
  const advance = fakeClock(t)
  const g = go({ mode: 'round', roundTime: 1 }, ['D', 'A', 'B', 'C', 'E', 'F'])
  guess(g, 'A', '5555')
  advance(1000)
  g.tick()
  guess(g, 'A', '5832')
  assert.equal(row(g, 'B', 'A').fastestSolve, null)
  assert.equal(row(g, 'A').games, 0)
  assert.deepEqual(g.view('B').podium, [])
  advance(30)
  guess(g, 'B', '5832')
  advance(120)
  guess(g, 'E', '5823')
  guess(g, 'C', '5823')
  guess(g, 'F', '5555')
  assert.deepEqual(g.view('B').podium, ['A', 'B', 'E', 'C'])
  assert.deepEqual(g.view('A').players.map(p => p.rank), [null, 1, 1, 3, 3, 5])
  assert.equal(row(g, 'A').attempts, 2)
  assert.equal(row(g, 'B').attempts, 1)
  assert.equal(row(g, 'A').fastestSolve, 1000)
  assert.equal(row(g, 'B').fastestSolve, 1030)
})

function restore(game) {
  const saved = JSON.parse(JSON.stringify({ ...game, players: [...game.players] }))
  return Object.assign(new Game(), saved, { players: new Map(saved.players) })
}

test('room JSON recovery preserves choices, clocks, reactions and pending solves', t => {
  const advance = fakeClock(t)
  const original = go({ mode: 'round', difficulty: 'hard' }, undefined, { countdownMs: 3000 })
  original.act('A', { type: 'react', emoji: reactions[0] })
  const replay = restore(original)
  assert.deepEqual(replay.view('A'), original.view('A'))
  advance(3100)
  guess(replay, 'A', '5832')
  const resumed = restore(replay)
  assert.deepEqual(resumed.view('A'), replay.view('A'))
  assert.equal(resumed.view('B').secret, null)
  assert.equal(resumed.view('B').reaction, null)
  advance(200)
  guess(resumed, 'B', '2222')
  assert.equal(row(resumed, 'A').fastestSolve, 100)
  assert.equal(row(resumed, 'A').games, 1)
  assert.deepEqual(restore(resumed).view('B'), resumed.view('B'))
})

test('picture categories keep position-only scores and respect the full difficulty range', () => {
  for (const pool of ['animals', 'colors']) {
    const all = alphabet({pool})
    assert.equal(new Set(all).size,12)
    const secret = all[3] + all[0] + all[2] + all[3]
    for (const [difficulty, count] of [['easy',3], ['medium',5], ['hard',8], ['expert',12]]) {
      const g = create({mode:'free', pool, difficulty})
      g.act('D', {type:'start', secret})
      assert.equal(g.view('A').secret, null)
      assert.equal(g.view('A').choices.length, count)
      assert.equal(g.view('A').choices, g.view('B').choices)
      guess(g,'A', all[0] + all[3] + secret.slice(2))
      assert.equal(row(g,'A').latest,2)
      assert.deepEqual(row(g,'B','A').history,[])
      guess(g,'B',secret)
      assert.deepEqual(g.winners,['B'])
      assert.equal(g.view('A').secret,secret)
    }
  }
})

test('a solo player can solve pictures, replay, and never receives the answer in the active view', () => {
  const g = create({auto:true, pool:'animals', repeats:false, length:10},['D'])
  for (let i=1;i<=2;i++) {
    g.act('D',{type:'start'})
    assert.equal(g.view('D').dealer,null)
    assert.equal(g.view('D').secret,null)
    assert.equal(row(g,'D').canGuess,true)
    assert.equal(new Set(g.secret).size,10)
    guess(g,'D',g.secret)
    assert.equal(row(g,'D').points,i)
    g.act('D',{type:'again'})
  }
})

test('rematch votes are per seat, reversible, game-bound and never start a game', () => {
  const g = go({visibility:'private'})
  g.join('S', 'Observer', true)
  const vote = {type:'vote', game:1, yes:true}
  assert.equal(g.view('A').poll, null)
  rejects(() => g.act('D', vote), 'forbidden')
  guess(g, 'A', '5832')
  guess(g, 'B', '5832')
  assert.deepEqual(g.view('S').poll, {yes:[], total:3})
  rejects(() => g.act('S', vote), 'forbidden')
  rejects(() => g.act('B', {...vote, yes:1}), 'invalid')
  rejects(() => g.act('B', {...vote, game:undefined}), 'forbidden')
  g.act('A', {...vote, id:'B'})
  const version = g.version
  g.act('A', vote)
  assert.equal(g.version, version)
  assert.deepEqual(g.view('B').poll, {yes:['A'], total:3})
  g.act('A', {...vote, yes:false})
  assert.deepEqual(g.view('A').poll, {yes:[], total:3})
  for (const id of ['A','B','D']) g.act(id, vote)
  assert.deepEqual(g.view('S').poll, {yes:['D','A','B'], total:3})
  assert.equal(g.phase, 'ended')
  rejects(() => g.act('B', {type:'rematch', game:1}), 'forbidden')
  g.act('D', {type:'rematch', game:1})
  assert.equal(g.view('A').poll, null)
  g.act('A', {type:'start', secret:'2345'})
  g.act('A', {type:'end'})
  rejects(() => g.act('D', vote), 'forbidden')
  assert.deepEqual(g.view('B').poll, {yes:[], total:3})
})

test('votes count online members and survive reconnection and room recovery', () => {
  const g = go()
  g.act('D', {type:'end'})
  const vote = {type:'vote', game:1, yes:true}
  g.act('A', vote)
  g.disconnect('A')
  rejects(() => g.act('A', vote), 'forbidden')
  assert.deepEqual(g.view('D').poll, {yes:[], total:2})
  const recovered = restore(g)
  recovered.reconnect('A')
  assert.deepEqual(recovered.view('D').poll, {yes:['A'], total:3})
  recovered.leave('A')
  recovered.join('C', 'Newcomer')
  assert.deepEqual(recovered.view('C').poll, {yes:[], total:3})
})

test('night totals cover shared solves and dealer wins, preserving privacy and counting only winning attempts', () => {
  const g = go({rotation:'stay', visibility:'private', dealerChallenge:true, attempts:2, target:1})
  g.join('S', 'Spectator', true)
  const stats = id => {
    const p = row(g,'S',id)
    return [p.solveWins, p.solveTries, p.firstTryWins, p.dealerWins, p.points]
  }
  guess(g,'A','5832')
  assert.deepEqual(stats('A'), [0,0,0,0,0])
  assert.equal(row(g,'S','A').fastestSolve, null)
  assert.equal(row(g,'S','A').attempts, null)
  guess(g,'B','5832')
  for (const id of ['A','B']) assert.deepEqual(stats(id), [1,1,1,0,1])
  for (const solves of [true,false]) {
    g.act('D', {type:'again'})
    g.act('D', {type:'start', secret:'5832'})
    guess(g,'A','2385')
    guess(g,'B','2385')
    guess(g,'A',solves ? '5832' : '2358')
    guess(g,'B','2358')
  }
  assert.deepEqual(stats('A'), [2,3,1,0,2])
  assert.deepEqual(stats('B'), [1,1,1,0,1])
  assert.deepEqual(stats('D'), [0,0,0,1,1])
  assert.deepEqual(stats('S'), [0,0,0,0,0])
  assert.deepEqual(restore(g).view('S').players, g.view('S').players)
})

test('older room snapshots initialize missing night stats without fabricating past wins', () => {
  const g = go({dealerChallenge:true, attempts:1, rotation:'stay'})
  for (const p of g.players.values()) {
    for (const key of ['solveTries','solveWins','firstTryWins','dealerWins','rematchVote']) delete p[key]
    p.points = 3
  }
  const old = restore(g)
  for (const p of old.view('A').players) {
    assert.deepEqual([p.firstTryWins,p.dealerWins,p.solveWins,p.solveTries], [0,0,0,0])
  }
  guess(old,'A','5832')
  guess(old,'B','2385')
  const a = row(old,'B','A')
  assert.deepEqual([a.firstTryWins,a.solveWins,a.solveTries,a.points], [1,1,1,4])
  assert.deepEqual(old.view('B').poll, {yes:[], total:3})
  old.act('D',{type:'again'})
  old.act('D',{type:'start',secret:'5832'})
  guess(old,'A','2385')
  guess(old,'B','2385')
  assert.equal(row(old,'A','D').dealerWins,1)
})

test('a rematch keeps rules and points and only invites the rotated dealer to enter a fresh secret', () => {
  const g = go({mode:'free', rotation:'next', target:3, attempts:4, achievements:true})
  const settings = {...g.settings}
  guess(g,'B','5832')
  rejects(() => g.act('B',{type:'rematch',game:1}), 'forbidden')
  rejects(() => g.act('D',{type:'rematch',game:0}), 'forbidden')
  g.act('D',{type:'rematch',game:1})
  assert.equal(g.dealer,'A')
  assert.equal(g.game,2)
  assert.equal(g.phase,'lobby')
  assert.deepEqual(g.settings,settings)
  assert.equal(row(g,'B').wins,1)
  assert.equal(row(g,'B').points,1)
  assert.equal(row(g,'B').attempts,0)
  for (const id of ['A','B','D']) {
    assert.equal(g.view(id).secret,null)
    assert.equal(g.view(id).rematch,id==='A')
  }
  rejects(() => g.act('D',{type:'start',secret:'9876'}),'forbidden')
  g.act('A',{type:'start',secret:'9876'})
  assert.equal(g.view('A').rematch,false)
  assert.equal(g.view('B').secret,null)
  assert.equal(g.view('A').secret,'9876')
})

test('a computer rematch starts immediately and uses the regular countdown and permissions', t => {
  const advance = fakeClock(t)
  const g = create({mode:'free', target:1, auto:true, pool:'animals',length:3,achievements:true},['D','A'],{countdownMs:3000})
  g.act('D',{type:'start'})
  advance(3000)
  guess(g,'A',g.secret)
  const badges = row(g,'A').badges
  g.act('D',{type:'rematch',game:1})
  assert.equal(g.phase,'playing')
  assert.equal(g.game,2)
  assert.equal(g.view('A').countingDown,true)
  assert.equal(g.view('A').choices,'')
  assert.equal(row(g,'A').points,1)
  assert.equal(row(g,'A').wins,0)
  assert.deepEqual(row(g,'A').badges,badges)
  rejects(() => guess(g,'A',g.secret),'notPlaying')
  advance(3000)
  guess(g,'D',g.secret)
  assert.deepEqual(g.winners,['D'])
})

test('a rematch cannot bypass a tournament schedule or discard a result with an empty room', () => {
  const tour = go({tournament:true})
  guess(tour,'A','5832')
  rejects(() => tour.act('D',{type:'rematch',game:1}),'forbidden')
  assert.equal(tour.tournament.index,1)
  const g = go({},['D','A'])
  guess(g,'A','5832')
  g.disconnect('A')
  rejects(() => g.act('D',{type:'rematch',game:1}),'notEnough')
  assert.equal(g.phase,'ended')
  assert.equal(g.game,1)
})

test('new rooms show hot streaks and incompatible settings fail before play', () => {
  const g = create()
  for (const key of ['surprise', 'streaks', 'achievements', 'tournament', 'dealerChallenge']) {
    assert.equal(g.settings[key], key === 'streaks')
    rejects(() => g.act('D', { type: 'settings', settings: { [key]: 'yes' } }), 'badSettings')
  }
  assert.equal(g.settings.difficulty, 'easy')
  rejects(() => g.act('D', { type: 'settings', settings: { dealerChallenge: true } }), 'needLimit')
  for (const key of ['dealerChallenge', 'tournament']) {
    rejects(() => g.act('D', { type: 'settings', settings: { auto: true, [key]: true } }), 'badSettings')
  }
})

test('one tournament cycle with non-host dealer, locked rules, tied leaders and fresh replay', () => {
  const g = create({tournament: true, target: 1, rotation: 'stay', lateJoin: true, mode: 'round'})
  g.join('S', 'Watcher', true)
  g.act('D', {type: 'dealer', id: 'B'})
  for (const [index, id] of ['B', 'D', 'A'].entries()) {
    assert.equal(g.dealer, id)
    g.act(id, {type: 'start', secret: '5832'})
    assert.equal(g.view('S').tournament.index, index + 1)
    assert.equal(g.view('S').tournament.total, 3)
    const [a, b] = g.competitors
    guess(g, a.id, '5832')
    assert.deepEqual(g.view(b.id).awards, [])
    assert.deepEqual(g.view(b.id).tournament.leaders, [])
    guess(g, b.id, '5832')
    assert.deepEqual(g.champions, [])
    assert.equal(g.phase, 'ended')
    if (index === 2) break
    assert.equal(g.view('A').poll, null)
    rejects(() => g.act('A', {type:'vote', game:g.game, yes:true}), 'forbidden')
    g.act('D', {type: 'again'})
    if (!index) g.join('C', 'Chris')
    assert.equal(g.view('C').waiting, 'tournament')
    assert.equal(g.members.length, 3)
    rejects(() => g.act('D', {type: 'dealer', id: 'B'}), 'forbidden')
    rejects(() => g.act('D', {type: 'settings', settings: {tournament: false}}), 'forbidden')
  }
  assert.deepEqual(g.tournament.leaders, ['B','D','A'])
  assert.deepEqual(g.tournament.scores, {B:2, D:2, A:2})
  assert.equal(g.tournament.finished, true)
  assert.equal(g.view('C').waiting, null)
  assert.equal(g.view('C').arrivedAfterGame, true)
  assert.equal(row(g, 'C').games, 0)
  g.act('A', {type:'vote', game:g.game, yes:true})
  assert.deepEqual(g.view('D').poll, {yes:['A'], total:4})
  g.act('D', {type: 'again'})
  assert.equal(g.tournament, null)
  assert.equal(g.dealer, 'B')
  assert.equal(g.view('C').waiting, null)
  g.act('B', {type: 'start', secret: '5832'})
  assert.equal(g.tournament.total, 4)
  assert.equal(g.tournament.index, 1)
  assert.equal(g.tournament.scores.D, 0)
  assert.equal(row(g,'D').points, 2)
})

test('offline dealer keeps the scheduled seat and host can stop a tournament between games', t => {
  const advance = fakeClock(t)
  const g = go({tournament: true})
  guess(g, 'B', '5832')
  g.disconnect('A')
  g.act('D', {type:'again'})
  advance(46000)
  g.tick()
  assert.equal(g.dealer, 'A')
  g.reconnect('A')
  g.disconnect('B')
  rejects(() => g.act('A', {type:'start'}), 'tournamentOffline')
  rejects(() => g.act('A', {type:'cancelTournament'}), 'forbidden')
  g.join('C', 'Chris')
  assert.equal(g.view('C').waiting, 'tournament')
  g.act('D', {type:'cancelTournament'})
  assert.equal(g.view('C').waiting, null)
  assert.equal(g.settings.tournament, false)
  assert.equal(row(g,'B').points, 1)
})

test('quitting cancels the tournament and cannot give a dealer a free point', () => {
  const g = go({tournament: true, dealerChallenge:true, attempts:1})
  guess(g,'A','2385')
  g.leave('B')
  assert.equal(g.phase, 'ended')
  assert.equal(g.tournament.cancelled, true)
  assert.deepEqual(g.view('D').poll, {yes:[], total:2})
  assert.deepEqual(g.winners, [])
  g.act('D',{type:'again'})
  assert.equal(g.settings.tournament, false)
})

test('dealer wins on the last miss, while premature end requires a new deal', () => {
  const g = go({dealerChallenge:true, tournament:true, attempts:1, achievements:true})
  g.act('D', {type:'end'})
  assert.deepEqual(g.winners, [])
  g.act('D', {type:'again'})
  assert.equal(g.dealer,'D')
  assert.equal(g.tournament.index,1)
  g.act('D', {type:'start', secret:'5832'})
  guess(g,'A','5328')
  guess(g,'B','2385')
  const v = g.view('A')
  assert.equal(v.dealerWin,true)
  assert.deepEqual(v.podium,['D','A','B'])
  assert.equal(row(g,'D').rank,1)
  assert.equal(row(g,'D').points,1)
  assert.equal(v.tournament.scores.D,1)
  assert.equal(row(g,'B').games,1)
  assert.equal(row(g,'D').games,1)
  assert.equal(row(g,'D').averageGuesses,null)
  assert.deepEqual(row(g,'D').badges,['vault'])
  assert.equal(row(g,'D').fastestSolve,null)
})

test('dealer timer honors sealed winners and never discloses a pending achievement', t => {
  const advance = fakeClock(t)
  for (const solved of [true,false]) {
    const g = go({mode:'round',dealerChallenge:true,gameTime:8,achievements:true,streaks:true})
    guess(g,'A',solved?'5832':'5328')
    assert.deepEqual(row(g,'B','A').badges,[])
    assert.equal(row(g,'B','A').streak,0)
    advance(8000)
    g.tick()
    assert.deepEqual(g.winners,[solved?'A':'D'])
    assert.equal(g.dealerWin,!solved)
    assert.equal(row(g,g.winners[0]).streak,1)
  }
})

test('awards, best streak and consecutive wins persist across deals and reset fairly', t => {
  const advance = fakeClock(t)
  const g = go({mode:'free', streaks:true,achievements:true,attempts:2})
  guess(g,'B','5832')
  assert.deepEqual(row(g,'B').badges,['lucky','speed'])
  g.act('D',{type:'again'})
  g.act('A',{type:'start',secret:'5832'})
  advance(12000)
  guess(g,'B','2385')
  guess(g,'B','5832')
  assert.deepEqual(g.view('D').awards,[{id:'B',badge:'comeback'}])
  assert.equal(row(g,'B').streak,2)
  g.act('D',{type:'again'})
  g.act('B',{type:'start',secret:'5832'})
  guess(g,'D','5832')
  assert.equal(row(g,'B').streak,2)
  g.act('D',{type:'again'})
  g.act('D',{type:'start',secret:'5832'})
  guess(g,'A','5832')
  assert.equal(row(g,'B').streak,0)
  assert.equal(row(g,'B').bestStreak,2)
})

test('perfect triples appear on the third first-try win only, including ties and sealed rounds', () => {
  const g = create({mode:'round', rotation:'stay',visibility:'private'})
  for (let i=1;i<=5;i++) {
    g.act('D',{type:'start',secret:'5832'})
    guess(g,'B','5832')
    assert.equal(row(g,'A','B').perfectTriple,undefined)
    guess(g,'A',i===2?'5823':'5832')
    assert.equal(row(g,'A','B').streak,i)
    assert.equal(row(g,'A','B').perfectTriple,i===3 ? true : undefined)
    assert.equal(row(g,'B','A').perfectTriple,i===5 ? true : undefined)
    g.act('D',{type:'again'})
  }
  g.act('D',{type:'settings',settings:{streaks:false}})
  assert.equal(row(g,'A','B').streak,0)
  g.act('D',{type:'settings',settings:{streaks:true}})
  assert.equal(row(g,'A','B').streak,0)
})

test('surprise draws one shared keyboard per game, supports restore and remembers manual rules', () => {
  const settings = {mode:'free', pool:'custom',custom:'ZX',length:2,difficulty:'medium',surprise:true,rotation:'stay'}
  let g = create(settings)
  for (let i=0;i<5;i++) {
    const {length,pool,difficulty} = g.settings
    assert.ok(length>=3 && length<=6)
    assert.ok(['numbers','english','greek','mixed','colors','animals'].includes(pool))
    assert.ok(['easy','medium','hard','expert'].includes(difficulty))
    g.act('D',{type:'settings',settings:{visibility:'private'}})
    assert.equal(g.settings.length,length)
    assert.equal(g.settings.pool,pool)
    const secret = generate(g.settings)
    g.act('D',{type:'start',secret})
    const data = JSON.parse(JSON.stringify({...g,players:[...g.players]}))
    g = Object.assign(new Game(),data,{players:new Map(data.players)})
    assert.equal(g.view('A').secret,null)
    assert.equal(g.view('B').choices,g.view('A').choices)
    guess(g,'A',secret)
    g.act('D',{type:'again'})
  }
  g.act('D',{type:'settings',settings:{surprise:false}})
  assert.equal(g.settings.pool,'custom')
  assert.equal(g.settings.length,2)
  assert.equal(g.settings.difficulty,'medium')
})
