import test from 'node:test'
import assert from 'node:assert/strict'
import { announcement, funAwards, leaders, nightRows, surprise } from '../assets/night.js'
import { scoreCard, resultsText } from '../assets/results.js'

const en = english => english
const el = (_, greek) => greek

test('hidden surprises use only completed games, respect ties, and never leak a clue', () => {
  const v = {...scenario(),secret:'1111'}
  assert.equal(surprise({...v,phase:'playing'},en),undefined)
  assert.equal(surprise({...v,waiting:true},en),undefined)
  assert.equal(surprise({...v,dealerWin:true},en),undefined)
  assert.equal(surprise(v,el)[0],'🦜')
  v.secret = '5885'
  assert.equal(surprise(v,en)[0],'🪞')
  v.winners = ['a','b','c']
  assert.equal(surprise(v,en)[0],'🛸')
  v.players[0].perfectTriple = true
  assert.equal(surprise(v,en)[0],'🎩')
  assert.ok(surprise(v,en)[2].endsWith('Ήρα'))
  assert.equal(surprise(v,en,{attempts:3,score:3})[0],'⚡')
  assert.equal(surprise(v,en,{attempts:4,score:3}),undefined)
})
function scenario() {
  const players = [
    {id:'a', name:'Ήρα', avatar:22, points:3, wins:2, solveWins:2, solveTries:3, firstTryWins:1, fastestSolve:1432, dealerWins:1},
    {id:'b', name:'Sol', avatar:21, points:3, wins:1, solveWins:3, solveTries:6, firstTryWins:2, fastestSolve:1432},
    {id:'c', name:'Chris', avatar:20, points:1, wins:0, dealerWins:1, fastestSolve:null},
    {id:'s', name:'Spectator', points:99, wins:2, firstTryWins:30, fastestSolve:0, spectator:true},
  ]
  return {players, settings:{target:3, length:4}, champions:[], winners:['b'], phase:'ended'}
}

test('the night recap shares ties and ignores spectators, unsolved games and private fields', () => {
  const {players} = scenario()
  players[0].history = [{guess:'1234'}]
  players[1].token = 'private'
  const rows = nightRows(players,el)
  assert.deepEqual(rows.map(row => row.key), ['leader','brain','fast','defense','lucky'])
  assert.deepEqual(rows.map(row => row.people.map(p=>p.name)), [
    ['Ήρα','Sol'], ['Ήρα'], ['Ήρα','Sol'], ['Ήρα','Chris'], ['Sol'],
  ])
  assert.equal(rows[0].title,'Παίκτες της βραδιάς')
  assert.equal(rows[1].value,'1,5 προσπάθειες ανά λύση')
  assert.equal(rows[2].value,'00:01,432')
  assert.equal(rows[4].value,'2 νίκες με την πρώτη')
  for (const row of rows) for (const portrait of row.people) {
    assert.deepEqual(Object.keys(portrait).sort(), ['avatar','name'])
  }
  assert.doesNotMatch(JSON.stringify(rows), /private|1234|Spectator/)
})

test('no crowns at zero, no invented records in an older room, equal ratios share first', () => {
  const players = [{name:'A',points:0},{name:'B',points:0}]
  assert.deepEqual(leaders(players),[])
  assert.deepEqual(nightRows(players,en),[])
  players[0].points = 1
  assert.deepEqual(nightRows(players,en).map(r=>r.key),['leader'])
  Object.assign(players[0],{solveWins:2,solveTries:4,fastestSolve:0})
  Object.assign(players[1],{solveWins:1,solveTries:2})
  const rows = nightRows(players,en)
  assert.equal(rows[1].people.length,2)
  assert.equal(rows[2].value,'00:00.000')
})

test('share cards separate the game, series, tournament, awards and full night without private data', () => {
  const view = scenario()
  Object.assign(view, {game:5, dealer:'c', secret:'9856', url:'private'})
  const [a,b,c] = view.players
  Object.assign(a,{games:5,rank:2,attempts:2,latest:1,best:3,history:[{guess:'1198'}]})
  Object.assign(b,{games:4,rank:1,attempts:2,latest:4,best:4})
  Object.assign(c,{games:3,rank:null})
  view.players.push({name:'Waiting',id:'w',waiting:true,points:10,rank:1,wins:4})
  const game = scoreCard(view,'game',en)
  assert.deepEqual(game.rows.map(p=>p.name),['Sol','Ήρα','Chris'])
  assert.deepEqual(game.rows[1].values,[2,'1/4','3/4',3])
  const series = scoreCard(view,'series',el)
  assert.deepEqual(series.rows.map(p=>p.name),['Ήρα','Sol','Chris'])
  const table = scoreCard(view,'totals',en)
  assert.deepEqual(table.rows.map(p=>[p.rank,p.highlighted,p.values]),[
    [1,true,[5,3]], [1,true,[4,3]], [3,false,[3,1]],
  ])
  view.tournament = {roster:['a','b','c'],index:3,total:3,finished:true,scores:{a:1,b:0,c:2}}
  const tour = scoreCard(view,'tournament',el)
  assert.deepEqual(tour.rows.map(p=>p.name),['Chris','Ήρα','Sol'])
  for (const card of [game,series,table,tour,null]) {
    const text = resultsText(card,card ? null : nightRows(view.players,el))
    assert.doesNotMatch(text + JSON.stringify(card),/1198|9856|private|Waiting|Spectator/)
  }
  view.phase = 'playing'
  assert.throws(()=>scoreCard(view,'game',el), /unavailable/)
  assert.throws(()=>scoreCard(view,'tournament',en), /unavailable/)
  assert.deepEqual(scoreCard(view,'totals',en),table)
})

test('announcements use only public room totals, series or tournament state', () => {
  const view = scenario()
  view.phase = 'playing'
  assert.equal(announcement(view,en),'Ήρα is one win from the title!')
  view.players[1].wins++
  assert.match(announcement(view,el),/2 παίκτες/)
  view.settings.target = 4
  assert.match(announcement(view,en),/Tied at the top/)
  view.players[1].points++
  assert.match(announcement(view,en),/Sol leads/)
  view.tournament = { index:2,total:3,scores:{a:1,b:1,c:0} }
  assert.match(announcement(view,el),/Ισοβαθμία/)
  view.tournament.index++
  assert.match(announcement(view,en),/Last deal/)
  assert.deepEqual(funAwards(view,en),[])
})

test('fun awards are read-only and only published after a finished deal', () => {
  const view = scenario()
  Object.assign(view.players[0],{attempts:6,best:3})
  view.players[1].attempts = 1
  const before = structuredClone(view)
  assert.deepEqual(funAwards(view,el).map(a => a.title),['🐰 Τυχερό λαγουδάκι','🤏 Για ένα τσακ'])
  assert.deepEqual(view,before)
  view.winners.push('a')
  assert.match(funAwards(view,en)[0].title,/Same wavelength/)
  view.tournament = {replay:true}
  assert.deepEqual(funAwards(view,el),[])
})
