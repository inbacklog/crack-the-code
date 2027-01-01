import test from 'node:test'
import assert from 'node:assert/strict'
import { playEffect, unlockVault } from '../assets/vault-sound.js'

test('cartoon sounds are short, distinct and reused, with quiet edges', () => {
  for (const sampleRate of [32000, 44100, 48000]) {
    let playing
    const ctx = {
      sampleRate,
      createBuffer(_, length) {
        const samples = new Float32Array(length)
        return { getChannelData: () => samples }
      },
      createBufferSource() { return { connect() {}, start() { playing = this.buffer } } },
    }
    const durations = new Set()
    for (const effect of ['dice', 'mystery', 'party']) {
      playEffect(ctx, effect)
      const first = playing
      const samples = first.getChannelData(0)
      assert.ok(samples.every(x => Math.abs(x) < .24))
      assert.ok(samples.some(x => Math.abs(x) > .05))
      assert.equal(samples[0], 0)
      assert.equal(samples.at(-1), 0)
      assert.ok(samples.length < sampleRate * .7)
      durations.add(samples.length)
      playEffect(ctx, effect)
      assert.equal(first, playing)
    }
    assert.equal(durations.size, 3)
  }
})

test('vault opens with a short, bounded dial, slide and thud on phone and desktop sample rates', () => {
  for (const sampleRate of [32000, 44100, 48000, 96000]) {
    const destination = {}
    let active = 0, created = 0, source
    const ctx = {
      sampleRate, destination,
      createBuffer(channels, length, rate) {
        created++
        assert.equal(channels, 1)
        assert.equal(rate, sampleRate)
        const samples = new Float32Array(length)
        return {getChannelData: () => samples}
      },
      createBufferSource() {
        source = {
          connect(output) { assert.equal(output, destination) },
          start() { active++ },
          disconnect() { active-- },
        }
        return source
      },
    }
    unlockVault(ctx)
    assert.equal(active, 1)
    const samples = source.buffer.getChannelData(0)
    assert.ok(samples.length < sampleRate)
    assert.equal(samples[0], 0)
    assert.equal(samples.at(-1), 0)
    assert.ok(samples.every(x => Math.abs(x) < .35))
    for (const [from,to] of [[0,.18],[.24,.3],[.34,.46],[.48,.57]]) {
      const segment = samples.subarray(sampleRate * from, sampleRate * to)
      assert.ok(segment.some(x => Math.abs(x) > .005))
    }
    source.onended()
    unlockVault(ctx)
    assert.equal(created, 1)
    source.onended()
    assert.equal(active, 0)
  }
})
