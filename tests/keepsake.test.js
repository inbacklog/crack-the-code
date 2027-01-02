import test from 'node:test'
import assert from 'node:assert/strict'
import { keepsakeImage, keepsakeText } from '../assets/keepsake.js'

const en = english => english
const el = (_, greek) => greek
function game() {
  const players = [
    { id: 'a', name: 'Έλλη', avatar: 37, points: 2, attempts: 2 },
    { id: 'b', name: 'Chip 🦊', avatar: 0, points: 1, attempts: 4, best: 3 },
    { id: 'c', name: 'Luna', avatar: 40, points: 2 },
    { id: 'd', name: 'Spectator', points: 99, spectator: true },
    { id: 'e', name: 'Queued', points: 99, waiting: true },
    { id: 'f', name: 'Late', points: 99, arrivedAfterGame: true }
  ]
  return { phase: 'ended', settings: {length: 4, target: 3}, players, champions: [], winners: ['a'] }
}

test('keepsakes publish only participating nicknames, shared crowns and awards', () => {
  const view = game()
  Object.assign(view, {secret:'1234', chat:['private'], room:'ABCDEF', token:'secret-token'})
  view.players[0].history = [{guess:'4321'}]
  const text = keepsakeText(view, en)
  assert.match(text, /Έλλη · Chip 🦊 · Luna/)
  assert.match(text, /Players of the night · Έλλη, Luna/)
  assert.match(text, /Two-try llama · Έλλη/)
  assert.match(text, /One tiny step away · Chip 🦊/)
  assert.doesNotMatch(text, /1234|4321|private|ABCDEF|secret-token|Spectator|Queued|Late/)
  assert.match(keepsakeText(view, el), /Λάμα με τη δεύτερη · Έλλη/)
})

test('series and tournament titles take priority over the night standings', () => {
  const view = game()
  view.champions = ['b']
  assert.match(keepsakeText(view, en), /Series champion · Chip 🦊/)
  view.tournament = {finished:true, leaders:['a','b']}
  assert.match(keepsakeText(view, en), /Tournament champions · Έλλη, Chip 🦊/)
  view.tournament.leaders = []
  assert.doesNotMatch(keepsakeText(view, en), /👑/)
})

test('no text or image before reveal, for waiting seats, or with fewer than two players', async () => {
  for (const patch of [{phase:'playing'}, {waiting:true}, {arrivedAfterGame:true},
    {players:game().players.slice(2)}]) {
    const view = {...game(), ...patch}
    assert.throws(() => keepsakeText(view, en), /unavailable/)
    await assert.rejects(keepsakeImage(view, en), /unavailable/)
  }
})
