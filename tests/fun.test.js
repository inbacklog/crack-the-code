import test from 'node:test'
import assert from 'node:assert/strict'
import { randomName, randomFace } from '../assets/fun.js'
import { avatarNames, avatarEmoji } from '../assets/avatars.js'
import { Game } from '../game.js'

test('both nickname sets fit the form, avoid repeats and fill a 32-seat room', () => {
  for (const language of [0, 1]) {
    const t = (...pair) => pair[language]
    const room = new Game()
    const used = []
    for (let i = 0; i < 36; i++) {
      const name = randomName(t, used)
      assert.ok(name && name.length <= 20)
      assert.match(name, language ? /\p{Script=Greek}/u : /[a-z]/i)
      assert.ok(!used.includes(name.toUpperCase()))
      used.push(name.toUpperCase())
      if (i < 32) room.join('seat' + i, name)
      if (!i) room.act('seat0', {type:'settings',settings:{maxPlayers:32}})
    }
    assert.equal(room.players.size, 32)
  }
})

test('mystery avatar skips the current portrait even at both ends of the picker', t => {
  const count = avatarNames.length + avatarEmoji.length
  const roll = t.mock.method(Math, 'random')
  for (let current = 0; current < count; current++) {
    const choices = new Set()
    for (let i = 0; i < count - 1; i++) {
      roll.mock.mockImplementation(() => (i + .5) / (count - 1))
      const face = randomFace(count, current)
      assert.ok(face >= 0 && face < count && face !== current)
      choices.add(face)
    }
    assert.equal(choices.size, count - 1)
  }
})
