import { test } from 'node:test'
import assert from 'node:assert/strict'
import { consumePin, makePin } from '../recovery.js'

test('a PIN verifier survives a JSON snapshot and is consumed once', async () => {
  const seat = {}
  const pin = await makePin(seat)
  assert.ok(/^\d{8}$/.test(pin))
  const restored = JSON.parse(JSON.stringify(seat))
  assert.equal(restored.recovery.proof.length, 32)
  assert.equal(restored.recovery.attempts, 5)
  assert.equal(await consumePin(restored, pin), true)
  assert.equal(await consumePin(restored, pin), false)
})

test('expired, replaced or spent PINs cannot move a seat', async () => {
  const seat = {}
  const old = await makePin(seat)
  const pin = await makePin(seat)
  const expired = structuredClone(seat)
  expired.recovery.expires = Date.now() - 1
  assert.equal(await consumePin(expired, pin), false)
  const wrong = pin === old ? (pin === '10000000' ? '20000000' : '10000000') : old
  for (let i = 0; i < 5; i++) assert.equal(await consumePin(seat, wrong), false)
  assert.equal(seat.recovery, undefined)
  assert.equal(await consumePin(seat, pin), false)
})
