import test from 'node:test'
import assert from 'node:assert/strict'
import { Blitz, blitzDuration } from '../assets/blitz.js'

test('Blitz ramps from two to four symbols and resets only the current puzzle', () => {
  let ms = 0
  const run = new Blitz('Luna', 1, () => ms, () => ms)
  for (let i = 0; i < 9; i++) {
    const game = run.game
    assert.equal(run.codes.length,i+1)
    assert.equal(run.codes[i],game.secret)
    const {settings, choices, players, secret} = game.view('solo')
    assert.equal(secret, null)
    assert.equal(settings.length, i === 0 ? 2 : i < 4 ? 3 : 4)
    assert.equal(settings.pool, ['animals','colors','numbers','english','greek','mixed'][i%6])
    assert.equal(new Set(choices).size, settings.length)
    assert.equal(players[0].attempts, 0)
    assert.equal(players[0].avatar, 1)
    assert.equal(players[0].name, 'Luna')
    assert.throws(() => run.guess(choices[0].repeat(settings.length)), /badCode/)
    const wrong = game.secret.slice(1) + game.secret[0]
    assert.equal(run.guess(wrong), false)
    assert.equal(game.view('solo').players[0].latest, 0)
    assert.equal(game.view('solo').secret, null)
    assert.throws(() => run.guess(wrong), /duplicate/)
    ms += 5000
    assert.ok(run.guess(game.secret))
    assert.equal(run.score, i+1)
    assert.equal(run.attempts, 2*(i+1))
    assert.equal(run.remaining(), 60000-ms)
  }
})

test('Deadline includes sleep, never moves back and rejects even a correct late input', () => {
  let wall = 100, tick = 0
  const run = new Blitz('Εύα', 0, () => wall, () => tick)
  assert.equal(blitzDuration, 60000)
  wall += 55000
  assert.equal(run.remaining(), 5000)
  wall -= 60000
  assert.equal(run.remaining(), 5000)
  tick = 59999
  assert.ok(run.guess(run.game.secret))
  tick++
  const secret = run.game.secret
  assert.equal(run.guess(secret), false)
  assert.equal(run.game.view('solo').secret, secret)
  assert.equal(run.game.phase, 'ended')
  assert.equal(run.early, false)
  assert.equal(run.score, 1)
  assert.equal(run.attempts, 1)
})

test('Finishing early is final and idempotent', () => {
  const run = new Blitz('Alex', 2)
  run.finish()
  run.finish()
  assert.equal(run.early, true)
  assert.equal(run.guess(run.game.secret), false)
  assert.equal(run.score, 0)
  assert.equal(run.attempts, 0)
})
