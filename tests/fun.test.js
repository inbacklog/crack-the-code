import test from 'node:test'
import assert from 'node:assert/strict'
import { randomName, randomFace } from '../assets/fun.js'
import {
  avatarNames, avatarEmoji, avatarCount, avatarArt, avatarIndex, avatarUnlocked, baseAvatarCount,
  rewardStars, rewardDays, rewardBlitz,
} from '../assets/avatars.js'
import { Game } from '../game.js'

test('both nickname sets fit the form, avoid repeats and fill a 32-seat room', () => {
  for (const language of [0, 1]) {
    const t = (...pair) => pair[language]
    const room = new Game()
    const used = []
    for (let i = 0; i < 52; i++) {
      const name = randomName(t, used)
      assert.ok(name && name.length <= 20)
      assert.match(name, language ? /\p{Script=Greek}/u : /[a-z]/i)
      assert.ok(!used.includes(name.toUpperCase()))
      used.push(name.toUpperCase())
      if (i < 32) room.join('seat' + i, name)
      if (!i) room.act('seat0', {type:'settings',settings:{maxPlayers:32}})
    }
    assert.ok(used.includes(t('Pharma Llama', 'Λάμα Φαρμακοποιός').toUpperCase()))
    assert.equal(room.players.size, 32)
  }
})

test('the llama and every other named portrait render as distinct, self-contained art', () => {
  const art = new Set()
  for (let i = avatarEmoji.length; i < avatarCount; i++) {
    assert.equal(avatarIndex('Guest', i), i)
    assert.match(avatarArt(i), /^<svg /)
    assert.doesNotMatch(avatarArt(i), /href=|<image|<script/)
    art.add(avatarArt(i))
  }
  assert.equal(art.size, avatarNames.length)
  assert.deepEqual(avatarNames[28 - avatarEmoji.length], ['Pharma Llama', 'Λάμα φαρμακοποιός'])
  assert.equal(avatarArt(avatarCount), '')
})

test('only earned portraits unlock and defaults retain their original indices', () => {
  assert.equal(baseAvatarCount, 32)
  assert.equal(avatarCount, 42)
  assert.deepEqual(avatarNames.slice(-6).map(([name]) => name), [
    'Fire Fox', 'Golden Llama', 'Celestial Dragon', 'Diamond Llama', 'Cyber Cat', 'Cosmic Octopus',
  ])
  assert.deepEqual(rewardDays, [3, 7, 14, 30])
  for (const [i, days] of rewardDays.entries()) {
    const face = baseAvatarCount + rewardStars.length + i
    assert.ok(!avatarUnlocked(face, 72, days - 1, 5))
    assert.ok(avatarUnlocked(face, 0, days))
    assert.equal(avatarIndex('Guest', face), face)
  }
  assert.deepEqual(rewardBlitz, [3, 5])
  for (const [i, codes] of rewardBlitz.entries()) {
    const face = baseAvatarCount + rewardStars.length + rewardDays.length + i
    assert.ok(!avatarUnlocked(face, 72, 30, codes - 1))
    assert.ok(avatarUnlocked(face, 0, 0, codes))
    assert.equal(avatarIndex('Guest', face), face)
  }
  assert.deepEqual(rewardStars, [3, 12, 30, 54])
  for (let i = 0; i < baseAvatarCount; i++) {
    assert.ok(avatarUnlocked(i))
    assert.equal(avatarIndex('Guest', i), i)
  }
  for (const [i, stars] of rewardStars.entries()) {
    const face = baseAvatarCount + i
    assert.ok(!avatarUnlocked(face))
    assert.ok(!avatarUnlocked(face, stars - 1, 30, 5))
    assert.ok(avatarUnlocked(face, stars))
    assert.ok(avatarUnlocked(face, 72))
    // Earned portraits still render on screens of players without those rewards.
    assert.equal(avatarIndex('Guest', face), face)
  }
  for (const invalid of [-1, 0.5, '2', avatarCount, null]) assert.ok(!avatarUnlocked(invalid, 72, 30, 5))
  for (let i = 0; i < 128; i++) {
    assert.equal(avatarIndex(String.fromCodePoint(128 + i)), i % baseAvatarCount)
  }
})

test('mystery avatar offers exactly the earned portraits, even when unlocks skip indices', t => {
  const roll = t.mock.method(Math, 'random')
  const base = Array.from({length: baseAvatarCount}, (_, i) => i)
  const cases = [
    ...[undefined, 2, 3, 11, 12, 29, 30, 53, 54, 72].map(stars =>
      [stars, 0, 0, rewardStars.filter(min => stars >= min).map((_, i) => 32 + i)]),
    [0, 2, 2, []],
    [0, 3, 0, [36]],
    [0, 7, 0, [36, 37]],
    [0, 14, 0, [36, 37, 38]],
    [0, 30, 0, [36, 37, 38, 39]],
    [0, 0, 3, [40]],
    [0, 0, 5, [40, 41]],
    [12, 7, 4, [32, 33, 36, 37, 40]],
    [72, 30, 5, [32, 33, 34, 35, 36, 37, 38, 39, 40, 41]],
  ]
  for (const [stars, days, blitz, earned] of cases) {
    for (let current = 0; current < avatarCount; current++) {
      const expected = new Set([...base, ...earned])
      expected.delete(current)
      const choices = new Set()
      for (let i = 0; i < expected.size; i++) {
        roll.mock.mockImplementation(() => (i + .5) / expected.size)
        choices.add(randomFace(avatarCount, current, stars, days, blitz))
      }
      assert.deepEqual(choices, expected)
    }
  }
})
