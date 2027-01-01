// Exercise a single full-size room with real WebSocket connections.
import assert from 'node:assert/strict'
import { setTimeout as sleep } from 'node:timers/promises'
import { Connection } from '../transport.js'

const url = process.env.BASE_URL || 'http://localhost:8000/'
const seats = []
const faults = []
function player() {
  const seat = new Connection(url, () => {}, () => {}, (e) => faults.push(e))
  seats.push(seat)
  return seat
}
async function waitFor(test) {
  const until = Date.now() + 90_000
  while (!test()) {
    assert.deepEqual(faults, [])
    assert.ok(Date.now() < until, 'Room synchronization timed out')
    await sleep(50)
  }
}
try {
  const dealer = player()
  dealer.create('Demo dealer')
  await waitFor(() => dealer.view)
  assert.equal(dealer.view.settings.mode, 'round')
  assert.equal(dealer.view.settings.target, 3)
  dealer.send({ type: 'settings', settings: { maxPlayers: 32 } })
  await waitFor(() => dealer.view.settings.maxPlayers === 32)
  for (let i = 1; i <= 31; i++) player().join(dealer.code, 'Demo ' + i)
  await waitFor(() => seats.every((s) => s.view?.players.length === 32))
  dealer.send({ type: 'start', secret: '5832' })
  await waitFor(() => seats.every((s) => s.view.phase === 'playing'))
  const others = seats.slice(1)
  for (const s of others) {
    assert.equal(s.view.secret, null)
    assert.ok(s.view.countingDown)
    assert.equal(s.view.choices, '')
  }
  await waitFor(() => others.every((s) => s.view.players.find((p) => p.id === s.view.me)?.canGuess))
  assert.ok(others.every((s) => s.view.now >= s.view.startedAt))
  assert.ok(others.every((s) => s.view.choices === '2358'))
  for (const s of others.slice(0, -1)) s.send({ type: 'guess', guess: '5328' })
  await waitFor(() => seats.every((s) => s.view.roundProgress.filter((p) => p.submitted).length === 30))
  const last = others.at(-1)
  for (const s of seats) {
    assert.equal(s.view.roundProgress.length, 31)
    assert.equal(s.view.roundProgress.find((p) => !p.submitted).id, last.view.me)
    assert.equal(s.view.players.filter((p) => p.submitted).length, 30)
  }
  assert.ok(last.view.players.every((p) => !p.history.length))
  last.send({ type: 'guess', guess: '5832' })
  await waitFor(() => seats.every((s) => s.view.phase === 'ended'))
  for (const s of seats) {
    assert.equal(s.view.roundProgress, null)
    assert.deepEqual(s.view.winners, [last.view.me])
    assert.equal(s.view.players.filter((p) => p.latest === 1).length, 30)
    assert.equal(s.view.secret, '5832')
  }
  assert.deepEqual(faults, [])
  console.log('32/32 connections synchronized. All received one correct winner and consistent scores.')
} finally {
  for (const seat of seats.reverse()) seat.close()
}
