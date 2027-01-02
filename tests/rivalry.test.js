import test from 'node:test'
import assert from 'node:assert/strict'
import { Game } from '../game.js'
import { bests, rivals, funAwards } from '../assets/night.js'

const en = english => english
const el = (_, greek) => greek
const row = (g, id, rival = id) => g.view(id).players.find(p => p.id === rival)
const guess = (g, id, code) => g.act(id, {type:'guess', guess:code})
function game(settings = {}, ids = ['D','A','B']) {
  const g = new Game()
  for (const id of ids) g.join(id,id)
  g.act('D', {type:'settings', settings:{rotation:'stay',visibility:'private',...settings}})
  g.act('D', {type:'start', secret:'5832'})
  return g
}
function again(g) {
  g.act('D',{type:'again'})
  g.act(g.dealer,{type:'start', secret:'5832'})
}
function restore(g) {
  const data = JSON.parse(JSON.stringify({...g, players:[...g.players]}))
  return Object.assign(new Game(), data, {players:new Map(data.players)})
}
const win = {wins:1,draws:0,losses:0}
const draw = {wins:0,draws:1,losses:0}
const loss = {wins:0,draws:0,losses:1}

test('only completed games count, with both shared wins and lower tied ranks', () => {
  const g = game({},['D','A','B','C','E'])
  g.join('S','Watcher',true)
  g.join('Q','Queue')
  guess(g,'A','5832')
  guess(g,'C','5838')
  guess(g,'E','5838')
  for (const id of ['D','A','B','C','E','Q','S']) {
    assert.equal(rivals(g.view(id).players).length,0)
    assert.equal(row(g,id).fewestTries,undefined)
  }
  guess(g,'B','5832')
  assert.deepEqual(row(g,'A','B').duel, draw)
  assert.deepEqual(row(g,'C','E').duel, draw)
  assert.deepEqual(row(g,'A','C').duel, win)
  assert.deepEqual(row(g,'C','A').duel, loss)
  assert.equal(row(g,'A','C').history.length,0)
  assert.equal(row(g,'A','B').fewestTries,undefined)
  assert.equal(rivals(g.view('A').players).length,3)
  for (const id of ['D','Q','S']) assert.equal(rivals(g.view(id).players).length,0)
  const copy = row(g,'A','B').duel
  copy.wins = 88
  assert.deepEqual(row(g,'A','B').duel,draw)
  assert.deepEqual(row(restore(g),'A','C').duel,win)
})

test('personal records use sealed time, notify only on improvement and survive reconnections', t => {
  let now = 1_000_000
  t.mock.method(Date,'now',()=>now)
  let g = game()
  guess(g,'A','5838')
  guess(g,'B','2358')
  now += 61234
  guess(g,'A','5832')
  now += 10000
  guess(g,'B','8532')
  assert.equal(row(g,'A').improved,undefined)
  assert.deepEqual(bests(row(g,'A'),el).map(r=>r.value),['01:01,234','2 προσπάθειες'])
  assert.match(funAwards(g.view('A'),el)[0].title,/Λάμα/)
  again(g)
  now += 785
  guess(g,'A','5832')
  assert.equal(row(g,'A').fewestTries,2)
  assert.equal(row(g,'A').improved,undefined)
  assert.deepEqual(row(g,'B','A').duel,loss)
  assert.equal(row(g,'B','A').latest,null)
  guess(g,'B','5832')
  g = restore(g)
  assert.deepEqual(row(g,'A').improved,['speed','tries'])
  assert.equal(row(g,'B','A').improved,undefined)
  assert.deepEqual(bests(row(g,'A'),en).map(r=>r.value),['00:00.785','1 try'])
  assert.deepEqual(row(g,'A','B').duel,{wins:1,draws:1,losses:0})
  again(g)
  assert.equal(row(g,'A').improved,undefined)
  now += 785
  guess(g,'A','5832')
  guess(g,'B','5838')
  assert.equal(row(g,'A').improved,undefined)
})

test('manual stop, abandoned tournament deals, nonplayers and old snapshots', () => {
  for (const tournament of [false,true]) {
    const g = game({tournament})
    guess(g,'A','5823')
    guess(g,'B','2358')
    g.act('D',{type:'end'})
    assert.equal(rivals(g.view('A').players).length,0)
  }
  const g = game({mode:'free'},['D','A','B','C'])
  guess(g,'A','5823')
  guess(g,'B','5832')
  assert.equal(row(g,'A','C').duel,undefined)
  assert.deepEqual(row(g,'A','B').duel,loss)
  for (const p of g.players.values()) {
    delete p.duels
    delete p.fewestTries
    delete p.improved
  }
  const replay = restore(g)
  again(replay)
  guess(replay,'B','5838')
  guess(replay,'A','5832')
  assert.deepEqual(row(replay,'A','B').duel,win)
  assert.equal(row(replay,'A').fewestTries,1)
  assert.equal(row(replay,'A').improved,undefined)
})

test('dealer rotation preserves earlier meetings, permanent exits cannot inherit a rivalry', () => {
  const g = game({rotation:'next'})
  guess(g,'A','5832')
  guess(g,'B','8532')
  again(g)
  assert.equal(g.dealer,'A')
  guess(g,'D','5838')
  guess(g,'B','5832')
  assert.deepEqual(row(g,'A','B').duel,win)
  assert.deepEqual(row(g,'B','D').duel,win)
  assert.equal(row(g,'A','D').duel,undefined)
  g.leave('B')
  g.join('N','B')
  assert.equal(row(g,'A','N').duel,undefined)
  assert.equal(rivals(g.view('N').players).length,0)
})

test('late arrivals do not face a rival who stopped playing before they arrived', () => {
  const g = game()
  g.join('C','C')
  guess(g,'B','5838')
  guess(g,'A','8532')
  assert.equal(row(g,'C').entryRound,2)
  g.disconnect('B')
  guess(g,'C','5832')
  guess(g,'A','8352')
  assert.equal(row(g,'C','B').duel,undefined)
  assert.deepEqual(row(g,'C','A').duel,win)
  assert.deepEqual(row(g,'B','A').duel,win)
})

test('the duel uses the final places including missed opportunities, without counting skips as guesses', t => {
  let now = 1_000_000
  t.mock.method(Date,'now',()=>now)
  const g = game({attempts:2})
  guess(g,'A','5838')
  now += 45001
  g.act('D',{type:'skip',id:'B',game:g.game,round:g.round,step:g.step})
  guess(g,'A','2358')
  guess(g,'B','5838')
  assert.equal(row(g,'B').attempts,1)
  assert.equal(row(g,'A').rank,row(g,'B').rank)
  assert.deepEqual(row(g,'A','B').duel,draw)
})

test('most frequent rivals sort first and ties prefer closest records', () => {
  const players = [{name:'A',duel:loss},{name:'B',duel:{wins:3,draws:0,losses:0}},
    {name:'C',duel:draw},{name:'D',waiting:true,duel:win},{name:'S',spectator:true,duel:win}]
  assert.deepEqual(rivals(players).map(p=>p.name),['B','C','A'])
  assert.equal(players[0].name,'A')
})
