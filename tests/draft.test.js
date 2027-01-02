import assert from 'node:assert/strict'
import test from 'node:test'
import { Draft, saveEntry, restoreEntry, clearEntry } from '../assets/draft.js'
import { restoreNotes, snapshotNotes, clearNotes } from '../assets/notes.js'
import { Game } from '../game.js'

test('place, erase, replace and swap without shifting other cells', () => {
  const d = new Draft(4, true)
  d.select(3)
  d.put('0')
  d.select(1)
  d.put('8')
  assert.deepEqual(d.cells, ['', '8', '', '0'])
  d.put('5')
  d.put('3')
  assert.equal(d.code, '5830')
  d.select(1)
  d.erase()
  assert.deepEqual(d.cells, ['5', '', '3', '0'])
  assert.equal(d.cursor, 1)
  d.put('0')
  assert.equal(d.code, '5030')
  d.select(3)
  d.select(0)
  assert.equal(d.code, '0035')
  d.select(1)
  d.put('1')
  assert.equal(d.code, '0135')
})

test('personal locks persist across attempts and cannot be overwritten by swap, clear or backspace', () => {
  const d = new Draft(4, true)
  d.fill('5823')
  d.toggle(1)
  d.toggle(3)
  d.select(2)
  assert.equal(d.select(1), false)
  d.erase()
  d.put('2')
  assert.equal(d.code, '5823')
  d.select(2)
  d.put('7')
  assert.equal(d.code, '5873')
  d.clear()
  d.erase()
  assert.deepEqual(d.cells, ['', '8', '', '3'])
  d.fill('2678')
  assert.equal(d.code, '2873')
  d.erase()
  d.erase()
  assert.deepEqual(d.cells, ['', '8', '', '3'])
  d.toggle(1)
  d.erase()
  assert.deepEqual(d.cells, ['', '', '', '3'])
})

test('reusing a previous guess honors new locks and the no-repeat rule', () => {
  const d = new Draft(4, false)
  d.select(2)
  d.put('Ω')
  d.toggle(2)
  d.fill('ΑΩΓΔ')
  assert.deepEqual(d.cells, ['Α', '', 'Ω', 'Δ'])
  assert.equal(d.put('Ω'), false)
  assert.equal(d.put('Γ'), true)
  assert.equal(d.code, 'ΑΓΩΔ')
  d.select(3)
  d.erase()
  d.put('Δ')
  assert.equal(d.code, 'ΑΓΩΔ')
})

test('even a fully pinned 10-position draft is editable after unlocking', () => {
  const d = new Draft(10, false)
  d.fill('0123456789')
  d.cells.forEach((_, i) => d.toggle(i))
  d.clear()
  assert.equal(d.cursor, -1)
  d.put('Z')
  assert.equal(d.code, '0123456789')
  d.toggle(6)
  d.erase()
  assert.equal(d.cursor, 6)
  d.put('Z')
  assert.equal(d.code, '012345Z789')
})

function session(t) {
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, 'sessionStorage')
  const store = {
    value: null,
    setItem(_key, value) { this.value = value },
    getItem() { return this.value },
    removeItem() { this.value = null },
  }
  Object.defineProperty(globalThis, 'sessionStorage', { configurable: true, value: store })
  t.after(() => {
    clearNotes()
    if (descriptor) Object.defineProperty(globalThis, 'sessionStorage', descriptor)
    else delete globalThis.sessionStorage
  })
  const game = new Game()
  for (const id of ['D','A','B','S']) game.join(id, 'Guest ' + id, id === 'S')
  game.act('D', { type:'settings', settings:{repeats:false} })
  game.act('D', { type:'start', secret:'5832' })
  const draft = new Draft(4, false)
  draft.select(1)
  draft.put('8')
  draft.toggle(1)
  draft.put('5')
  draft.select(3)
  const notes = {active:2, marks:['','','25','8']}
  return {game, store, draft, notes}
}

test('refresh resumes editing even while paused and drops only unlocked edits on a new attempt', t => {
  const {game, draft, notes, store} = session(t)
  const view = game.view('A')
  saveEntry(view, draft, notes)
  assert.doesNotMatch(store.value, /Guest|5832|choices|secret|token/)
  game.act('D', {type:'pause'})
  const paused = game.view('A')
  const current = new Draft(4, false)
  restoreNotes(paused, restoreEntry(paused, current))
  assert.deepEqual(current, draft)
  assert.deepEqual(snapshotNotes(paused), notes)
  assert.equal(snapshotNotes(game.view('B')), undefined)
  game.act('D', {type:'resume'})
  game.act('A', {type:'guess', guess:'5823'})
  const submitted = game.view('A')
  game.act('B', {type:'guess', guess:'5283'})
  for (const next of [submitted, game.view('A'), {...view, round:2}, {...view, step:1},
    {...view, players:view.players.map(p => ({...p,attempts:1}))}]) {
    const restored = new Draft(4, false)
    assert.deepEqual(restoreEntry(next, restored), notes)
    assert.deepEqual(restored.cells, ['', '8', '', ''])
    assert.ok(restored.locked.has(1))
    assert.equal(restored.cursor, 0)
  }
  saveEntry(submitted, draft, notes)
  assert.deepEqual(JSON.parse(store.value).cells, ['', '8', '', ''])
  clearEntry()
  assert.equal(store.value, null)
})

test('draft storage rejects another seat or game and skips dealers, spectators and finished games', t => {
  const {game, draft, notes, store} = session(t)
  const view = game.view('A')
  saveEntry(view, draft, notes)
  game.act('D', {type:'end'})
  const invalid = [game.view('A'), game.view('D'), game.view('S'), {...view, game:2},
    {...view, me:'B'}, {...view, me:'D'}, {...view, me:'S'}, {...view, waiting:'round'}]
  for (const next of invalid) {
    const fresh = new Draft(4, false)
    assert.equal(restoreEntry(next, fresh), undefined)
    assert.equal(fresh.code, '')
  }
  for (const ineligible of [game.view('A'), {...view, me:'D'}, {...view, me:'S'}, {...view, waiting:'round'}]) {
    saveEntry(ineligible, draft, notes)
    assert.equal(store.value, null)
  }
})

test('invalid saved symbols and blocked tab storage cannot break play', t => {
  const {game, draft, notes, store} = session(t)
  const view = game.view('A')
  saveEntry(view, draft, notes)
  const record = JSON.parse(store.value)
  for (const data of [{cells:['8','8','','']}, {cells:['X','8','','']}, {locked:[8]}, {cells:[]}]) {
    store.value = JSON.stringify({...record, ...data})
    const fresh = new Draft(4, false)
    assert.equal(restoreEntry(view, fresh), undefined)
    assert.equal(fresh.code, '')
  }
  restoreNotes(view, {active:1, marks:['X','','','']})
  assert.equal(snapshotNotes(view), undefined)
  store.value = 'bad json'
  assert.equal(restoreEntry(view, draft), undefined)
  store.setItem = store.getItem = store.removeItem = () => { throw Error('no storage') }
  saveEntry(view, draft, notes)
  assert.equal(restoreEntry(view, draft), undefined)
  assert.equal(draft.code, '58')
})
