import test from 'node:test'
import assert from 'node:assert/strict'
import { createChallenges } from '../challenge-server.js'

const daily = { kind: 'daily', action: 'start' }
const invitation = {
  action: 'create', choices: '123589', secret: '5832', target: 3,
  settings: { pool: 'numbers', difficulty: 'medium', length: 4, repeats: false },
}
const seat = ({ kind, id, token }) => ({ kind, id, token })
const guess = (run, value, attempt = 0) => ({ ...seat(run), action: 'guess', guess: value, attempt })

test('daily games share one puzzle but keep histories and results separate', async () => {
  const post = createChallenges()
  const [a, b] = await Promise.all([post(daily), post(daily)])
  assert.notEqual(a.token, b.token)
  assert.equal(a.id, b.id)
  assert.equal(a.view.settings.pool, b.view.settings.pool)
  assert.equal(a.view.choices, b.view.choices)
  assert.equal(new Set(a.view.choices).size, 4)
  assert.equal(a.view.limit, 10)
  assert.equal(a.target, null)
  assert.equal(a.view.players[0].canGuess, true)
  assert.equal(a.view.secret, null)
  const ended = await post({ ...seat(a), action: 'end' })
  const secret = ended.view.secret
  assert.ok(secret && secret.length === 4)
  const tried = await post(guess(b, secret.slice(1) + secret[0]))
  assert.equal(tried.view.secret, null)
  assert.equal(tried.view.players[0].latest, 0)
  assert.equal((await post({ ...daily, token: b.token })).view.players[0].attempts, 1)
  const won = await post(guess(b, secret, 1))
  assert.deepEqual(won.view.winners, ['solo'])
  assert.equal(won.view.secret, secret)
  const resumed = await post({ ...daily, token: a.token })
  assert.equal(resumed.view.phase, 'ended')
  assert.deepEqual(resumed.view.winners, [])
  assert.equal(resumed.view.players[0].attempts, 0)
})

test('Athens midnight starts a new daily game and grants time to finish the previous one', async t => {
  let now
  t.mock.method(Date, 'now', () => now)
  for (const [before, after] of [
    ['2027-01-02T21:59:59Z', '2027-01-02T22:00:00Z'],
    ['2027-07-02T20:59:59Z', '2027-07-02T21:00:00Z'],
  ]) {
    const post = createChallenges()
    now = Date.parse(before)
    const previous = await post(daily)
    assert.equal(previous.id, before.slice(0,10))
    now = Date.parse(after)
    const next = await post({ ...daily, token: previous.token })
    assert.notEqual(previous.token, next.token)
    assert.equal(next.id, after.slice(0,8) + '03')
    const result = await post({ ...seat(previous), action: 'end' })
    assert.equal(result.id, previous.id)
    assert.equal(result.view.phase, 'ended')
    now = Date.parse(next.id)
    await assert.rejects(post({ ...seat(previous), action: 'end' }), /expired/)
  }
})

test('a friend link preserves the exact keyboard, limit and code, never the sender’s state', async t => {
  let now = Date.now()
  t.mock.method(Date, 'now', () => now)
  const post = createChallenges()
  const puzzle = await post({
    ...invitation,
    settings: { ...invitation.settings, custom: 'UNRELATED', gameTime: 40, visibility: 'public' },
  })
  assert.deepEqual(Object.keys(puzzle), ['id'])
  const start = { ...puzzle, action: 'start', kind: 'friend' }
  const a = await post(start)
  const b = await post(start)
  assert.notEqual(a.token, b.token)
  assert.equal(a.target, 3)
  assert.equal(a.view.limit, 3)
  assert.equal(a.view.choices, invitation.choices)
  assert.equal(a.view.settings.difficulty, 'medium')
  assert.equal(a.view.settings.visibility, 'private')
  assert.equal(a.view.gameEnd, 0)
  assert.ok(!JSON.stringify(a).includes('UNRELATED'))
  assert.ok(!JSON.stringify(a).includes(invitation.secret))
  await assert.rejects(post(guess(a, '5834')), /badCode/)
  await assert.rejects(post(guess(a, '5833')), /badCode/)
  await assert.rejects(post(guess(a, '1235', 1)), /invalid/)
  const results = await Promise.all([post(guess(a, '5831')), post(guess(a, '5839'))])
  for (const {view} of results) {
    assert.equal(view.secret, null)
    assert.equal(view.players[0].latest, 3)
    assert.equal(view.players[0].attempts, 1)
    assert.equal(view.players[0].history[0].guess, results[0].view.players[0].history[0].guess)
  }
  await assert.rejects(post(guess(a, results[0].view.players[0].history[0].guess, 1)), /duplicate/)
  const win = await post(guess(a, '5832', 1))
  assert.equal(win.view.secret, '5832')
  assert.equal(win.view.players[0].attempts, 2)
  assert.equal((await post(guess(a, '5832', 1))).view.players[0].attempts, 2)
  for (const [index, code] of ['5831','5839','5893'].entries()) {
    const state = await post(guess(b, code, index))
    assert.equal(state.view.secret, index === 2 ? '5832' : null)
    assert.deepEqual(state.view.winners, [])
  }
  const c = await post(invitation)
  await assert.rejects(post({ ...start, id: c.id, token: a.token }), /expired/)
  await assert.rejects(post({ ...start, token: crypto.randomUUID() }), /expired/)
  now += 7 * 86400_000
  await assert.rejects(post(start), /expired/)
  await assert.rejects(post({ ...start, token: a.token }), /expired/)
})

test('friend links validate symbols and choices for custom and picture keyboards', async () => {
  const post = createChallenges()
  for (const invalid of [{ target: 0 }, { target: 1000 }, { choices: '583219' }, { choices: '2358' },
    { choices: '1234558' }, { choices: '123459' }, { secret: '5852' }]) {
    await assert.rejects(post({ ...invitation, ...invalid }))
  }
  const settings = { pool: 'custom', custom: 'ΩΒΑΔ', difficulty: 'expert', repeats: true, length: 3 }
  for (const [pool, secret, choices] of [
    ['custom', 'ΔΑΔ', 'ΩΒΑΔ'], ['animals', 'OMM', 'MNOPQRSTUVWX'], ['colors', 'FAL', 'ABCDEFGHIJKL'],
  ]) {
    const { id } = await post({ ...invitation, secret, choices, settings: { ...settings, pool } })
    const run = await post({ action: 'start', kind: 'friend', id })
    assert.equal(run.view.choices, choices)
    assert.equal((await post(guess(run, secret))).view.secret, secret)
  }
})
