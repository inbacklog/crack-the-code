import test from 'node:test'
import assert from 'node:assert/strict'
import { Game } from '../game.js'
import { clearChampions, readChampions, rememberChampions } from '../assets/champions.js'

function storage(t, data = null) {
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
  const stub = {
    getItem: () => data,
    setItem: (_key, value) => { data = value },
  }
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: stub })
  t.after(() => {
    if (descriptor) Object.defineProperty(globalThis, 'localStorage', descriptor)
    else delete globalThis.localStorage
  })
  return stub
}

function match(tournament = false) {
  const game = new Game()
  game.join('seatD', 'Dealer')
  game.join('seatA', 'Άννα')
  game.join('seatB', 'Ben')
  game.join('seatS', 'Watcher', true)
  game.act('seatD', { type:'settings', settings:{ target:1, tournament } })
  game.act('seatA', { type:'avatar', avatar:24 })
  game.act('seatB', { type:'avatar', avatar:0 })
  game.act('seatD', { type:'start', secret:'5832' })
  game.act('seatA', { type:'guess', guess:'5832' })
  game.act('seatB', { type:'guess', guess:'5832' })
  return game
}

test('series ties persist once, without private fields, on a non-winning host display', async t => {
  const store = storage(t)
  const game = match()
  const view = game.view('seatD')
  assert.equal(rememberChampions(view), true)
  const expected = [{
    type:'series', date:view.startedAt + view.elapsed, score:1,
    winners:[{name:'Άννα',avatar:24},{name:'Ben',avatar:0}],
  }]
  assert.deepEqual(readChampions(), expected)
  assert.deepEqual(JSON.parse(store.getItem()), { entries: expected, clearedThrough: 0 })
  game.act('seatA', { type:'vote', game:view.game, yes:true })
  game.disconnect('seatB')
  game.reconnect('seatB')
  game.act('seatB', {type:'avatar',avatar:7})
  const reload = await import('../assets/champions.js?refreshed')
  assert.equal(reload.rememberChampions(game.view('seatD')), false)
  assert.deepEqual(reload.readChampions(), expected)
  assert.ok(clearChampions())
  assert.doesNotMatch(store.getItem(), /Άννα|Ben/)
  assert.equal(reload.rememberChampions(view), false)
  assert.deepEqual(readChampions(), [])
  assert.equal(rememberChampions({...view,startedAt:view.startedAt+1}),true)
})

test('only completed awards persist and tournament ties use tournament points', t => {
  storage(t)
  const game = match(true)
  assert.equal(rememberChampions(game.view('seatD')), false)
  for (const dealer of ['seatA','seatB']) {
    game.act('seatD',{type:'again'})
    game.act(dealer,{type:'start',secret:'5832'})
    for (const p of game.competitors) game.act(p.id,{type:'guess',guess:'5832'})
  }
  const view = game.view('seatD')
  assert.equal(rememberChampions({...view, phase:'playing'}),false)
  assert.equal(rememberChampions({...view,tournament:{...view.tournament,cancelled:true}}),false)
  assert.equal(rememberChampions({...view,tournament:{...view.tournament,leaders:[]}}),false)
  assert.equal(rememberChampions(game.view('seatS')),false)
  assert.equal(rememberChampions(view),true)
  const [record] = readChampions()
  assert.equal(record.type,'tournament')
  assert.equal(record.score,2)
  assert.deepEqual(record.winners.map(p=>p.name),['Dealer','Άννα','Ben'])
})

test('newest twenty titles survive old reconnects, incomplete series and fake spectators', t => {
  storage(t)
  const view = match().view('seatB')
  assert.equal(rememberChampions({...view, champions:[]}),false)
  assert.equal(rememberChampions({...view, champions:['seatS']}),false)
  for (let i=0; i<28; i++) rememberChampions({...view,startedAt:view.startedAt+i})
  rememberChampions(view)
  assert.deepEqual(readChampions().map(r=>r.date),
    Array.from({length:20},(_,i)=>view.startedAt + view.elapsed + 27 - i))
})

test('damaged data and denied browser storage cannot interrupt gameplay', t => {
  const store = storage(t, 'bad JSON')
  assert.deepEqual(readChampions(),[])
  const good = {type:'series',date:123,score:1,winners:[{name:'Jane',avatar:2}]}
  store.setItem('',JSON.stringify({entries:[null,[],{...good,score:-1},{...good,winners:[null]},
    {...good,winners:[{name:' '}]},{...good,room:'private'},good]}))
  assert.deepEqual(readChampions(),[good])
  store.getItem = store.setItem = () => { throw Error('Storage disabled') }
  assert.deepEqual(readChampions(),[])
  assert.equal(rememberChampions(match().view('seatA')),false)
  assert.equal(clearChampions(),false)
})
