import test from 'node:test'
import assert from 'node:assert/strict'
import { alphabet, Game } from '../game.js'
import { createProgress, isBoss, levels, levelScore, levelSettings, starsFor } from '../assets/levels.js'
import { createLevelUI } from '../assets/level-ui.js'

function store(raw = null) {
  return {
    getItem: () => raw,
    setItem: (key, value) => {
      assert.equal(key, 'crack.levels.v1')
      raw = value
    },
  }
}

function solo() {
  const game = new Game()
  game.join('solo', 'Player')
  game.act('solo', {type: 'settings', settings: {
    pool: 'custom', custom: 'XYZ', auto: true, repeats: true,
    gameTime: 20, cooldown: 30, surprise: true, attempts: 50,
  }})
  return game
}

test('all 24 levels can be completed in order through the same solo game', () => {
  const game = solo()
  const progress = createProgress(store())
  assert.equal(levels.length, 24)
  assert.equal(progress.cleared, 0)
  for (const [i, level] of levels.entries()) {
    assert.equal(level.number, i + 1)
    assert.equal(progress.unlocked, level.number)
    assert.equal(progress.best(level.number), 0)
    game.act('solo', {type: 'settings', settings: levelSettings(level)})
    game.act('solo', {type: 'start'})
    const view = game.view('solo')
    assert.equal(view.settings.pool, level.pool)
    assert.equal(view.settings.length, level.length)
    assert.equal(view.settings.difficulty, level.difficulty)
    assert.equal(view.limit, level.attempts)
    assert.equal(view.settings.auto, true)
    assert.equal(view.settings.mode, 'free')
    assert.equal(view.settings.repeats, false)
    assert.equal(view.settings.duplicates, false)
    assert.equal(view.settings.surprise, false)
    assert.equal(view.settings.cooldown, 0)
    assert.equal(view.gameEnd, 0)
    assert.equal(view.secret, null)
    assert.equal(new Set(game.secret).size, level.length)
    const keys = level.difficulty === 'expert' ? alphabet(level).length :
      level.length + {easy: 0, medium: 2, hard: 5}[level.difficulty]
    assert.equal(view.choices.length, keys)
    game.act('solo', {type: 'guess', guess: game.secret})
    const result = game.view('solo')
    assert.equal(result.phase, 'ended')
    assert.deepEqual(result.winners, ['solo'])
    const first = result.players[0].attempts
    let score = levelScore(level, first)
    if (isBoss(level)) {
      assert.equal(score, 0)
      assert.equal(progress.record(level.number, score), 0)
      assert.equal(progress.cleared, i)
      game.act('solo', {type: 'rematch', game: game.game})
      assert.equal(game.view('solo').players[0].attempts, 0)
      assert.equal(game.view('solo').limit, level.attempts)
      game.act('solo', {type: 'guess', guess: game.secret})
      score = levelScore(level, game.view('solo').players[0].attempts, first)
    }
    assert.equal(progress.record(level.number, score), 3)
    game.act('solo', {type: 'again'})
  }
  assert.equal(progress.cleared, 24)
  assert.equal(progress.unlocked, 24)
  assert.equal(progress.stars, 72)
  assert.equal(progress.record(25, 1), 0)
})

test('a boss awards the lower rating across both codes and preserves earlier bests', () => {
  const bosses = levels.filter(isBoss)
  assert.deepEqual(bosses.map(l => l.number), [6,12,18,24])
  const progress = createProgress(store(JSON.stringify(Array(24).fill(1))))
  for (const level of bosses) {
    assert.equal(levelScore(level, 1), 0)
    assert.equal(levelScore(level, 1, level.attempts+1), 0)
    assert.equal(levelScore(level, 0, 1), 0)
    assert.equal(levelScore(level, level.attempts, 1), level.attempts)
    assert.equal(levelScore(level, 1, level.silver), level.silver)
    assert.equal(progress.record(level.number, levelScore(level, 1, level.silver)), 2)
    assert.equal(progress.best(level.number), 1)
  }
  assert.equal(progress.stars, 72)
})

test('boss screens withhold completion until the second code and offer both stages on retry', () => {
  const progress = createProgress(store(JSON.stringify(Array(5).fill(1))))
  const boss = levels[5]
  for (const lang of [0,1]) {
    const t = (...labels) => labels[lang]
    const btn = (act, text) => `<button data-act="${act}">${text}</button>`
    const ui = createLevelUI({t, btn, primary:btn})
    assert.match(ui.map(boss,progress), /boss-crown/)
    assert.match(ui.mission(boss,progress), /1\/2/)
    assert.match(ui.mission(boss,progress,5), /2\/2/)
    const first = ui.result(boss,progress,true,5)
    assert.match(first, /boss-next/)
    assert.doesNotMatch(first, /level-next|level-prize/)
    const failure = ui.result(boss,progress,false,boss.attempts,5)
    assert.match(failure, /level-retry/)
    assert.doesNotMatch(failure, /level-next|boss-next/)
    const second = ui.result(boss,progress,true,3,5)
    assert.match(second, /level-next/)
    assert.match(second, /2 of 3 stars|2 από 3 αστέρια/)
    assert.doesNotMatch(second, /boss-next/)
    const last = ui.result(levels[23],progress,true,2,1)
    assert.doesNotMatch(last, /level-next|boss-next/)
    assert.match(last, /All 24|και τα 24/)
  }
})

test('invalid submissions cost no move, and a loss can be retried', () => {
  const game = solo()
  const level = levels[1]
  game.act('solo', {type: 'settings', settings: levelSettings(level)})
  game.act('solo', {type: 'start'})
  const [a, b, c] = game.secret
  const wrong = a + c + b
  assert.throws(() => game.act('solo', {type: 'guess', guess: a+a+b}), /badCode/)
  game.act('solo', {type: 'guess', guess: wrong})
  assert.throws(() => game.act('solo', {type: 'guess', guess: wrong}), /duplicate/)
  assert.equal(game.view('solo').players[0].attempts, 1)
  game.act('solo', {type: 'end'})
  assert.deepEqual(game.winners, [])
  game.act('solo', {type: 'again'})
  game.act('solo', {type: 'settings', settings: levelSettings(levels[2])})
  game.act('solo', {type: 'start'})
  const [x, y, z] = game.secret
  for (const guess of [x+z+y, y+x+z, y+z+x, z+x+y, z+y+x]) game.act('solo', {type: 'guess', guess})
  assert.equal(game.phase, 'ended')
  assert.deepEqual(game.winners, [])
  game.act('solo', {type: 'rematch', game: game.game})
  assert.equal(game.phase, 'playing')
  assert.equal(game.view('solo').players[0].attempts, 0)
  assert.equal(game.settings.pool, 'numbers')
})

test('star cutoffs are inclusive and any successful level unlocks its successor', () => {
  const progress = createProgress(store())
  for (const level of levels) {
    const { number, gold, silver, attempts } = level
    assert.ok(0 < gold && gold < silver && silver <= attempts)
    assert.equal(starsFor(level, gold), 3)
    assert.equal(starsFor(level, gold + 1), 2)
    assert.equal(starsFor(level, silver), 2)
    assert.equal(starsFor(level, attempts + 1), 0)
    assert.equal(progress.record(number, attempts), number === 1 ? 2 : 1)
    assert.equal(progress.cleared, number)
    assert.equal(progress.unlocked, Math.min(number + 1, levels.length))
  }
})

test('locked levels, invalid results and malformed storage cannot grant progress', () => {
  for (const raw of ['bad JSON', '{"unlocked":24}', '[]', '[null,1]', '[3]', '["1"]']) {
    const progress = createProgress(store(raw))
    for (const number of [0, -1, 0.5, '1', 2, 24, 25, undefined]) {
      assert.equal(progress.record(number, 1), 0)
      assert.equal(progress.best(number), 0)
    }
    for (const attempts of [null, 0, '1', 1.5, 3, Infinity, NaN, -1, undefined]) {
      assert.equal(progress.record(1, attempts), 0)
    }
    assert.equal(progress.unlocked, 1)
    assert.equal(progress.cleared, 0)
    assert.equal(progress.stars, 0)
  }
  const recovered = createProgress(store('[2, 3, 99, 1]'))
  assert.equal(recovered.cleared, 2)
  assert.equal(recovered.best(4), 0)
  assert.equal(createProgress(store(JSON.stringify(Array(50).fill(1)))).cleared, 24)
})

test('only personal bests persist across reloads, replays and overlapping sessions', () => {
  const storage = store()
  const a = createProgress(storage)
  a.record(1, 2)
  const b = createProgress(storage)
  assert.equal(b.unlocked, 2)
  assert.equal(b.stars, 2)
  b.record(2, 5)
  a.record(1, 1)
  assert.equal(b.record(1, 2), 2)
  assert.equal(b.best(1), 1)
  assert.equal(b.record(2, 6), 1)
  assert.equal(b.best(2), 5)
  assert.equal(storage.getItem(), '[1,5]')
  const refreshed = createProgress(storage)
  assert.equal(refreshed.saved, true)
  assert.equal(refreshed.unlocked, 3)
  assert.equal(refreshed.stars, 5)
})

test('blocked storage and quota failures keep scores in memory', () => {
  const deny = () => { throw Error('unavailable') }
  const blocked = createProgress({getItem: deny, setItem: deny})
  assert.equal(blocked.saved, false)
  assert.equal(blocked.record(1, 1), 3)
  assert.equal(blocked.unlocked, 2)
  const storage = store('[2]')
  const quota = createProgress(storage)
  const write = storage.setItem
  storage.setItem = deny
  assert.equal(quota.record(2, 4), 2)
  assert.equal(quota.saved, false)
  assert.equal(quota.best(2), 4)
  storage.setItem = write
  quota.record(3, 1)
  assert.equal(quota.saved, true)
  assert.equal(storage.getItem(), '[2,4,1]')
})
