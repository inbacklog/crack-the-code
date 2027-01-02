import test from 'node:test'
import assert from 'node:assert/strict'
import { createChallenges } from '../challenge-server.js'
import { blitzDuration, blitzSettings } from '../assets/blitz.js'
import { alphabet } from '../game.js'

const codes = ['NM', 'BAF', '853', 'WZY', 'ΩΨΑΒ', '9Z2A']
const invite = {action:'blitzCreate', codes}
const start = ({id, token}) => ({action:'blitzStart', id, token})
const guess = (run, guess) => ({...start(run), action:'blitzGuess', attempt:run.attempts, guess})
const end = run => ({...start(run), action:'blitzEnd'})
const clock = t => {
  let now = Date.parse('2027-01-02T21:59:30Z')
  t.mock.method(Date, 'now', () => now)
  return ms => { now += ms }
}

test('Blitz validates each vault using the actual sequence and derives the target server-side', async () => {
  const post = createChallenges()
  for (const bad of [null, [], 'NM', new Array(202).fill('NM'), [null], ['nm'], ['NM '], ['NN'],
    ['MNO'], ['AB'], ['NM','ABC','1X2'], ['NM','ABC','147','XYZ','ΑΑΝΩ']]) {
    await assert.rejects(post({...invite, codes:bad}), /badCode|invalid/)
  }
  const max = Array.from({length:201}, (_,i) => {
    const s = blitzSettings(i)
    return alphabet(s).slice(0,s.length)
  })
  const created = await post({...invite, codes:max, target:999})
  assert.deepEqual(created, {id:created.id, target:200})
  assert.deepEqual(await post({action:'blitzInfo',id:created.id}),created)
  assert.equal((await post({...invite,codes:['NM']})).target,0)
})

test('friends play the same vaults and continuation with independent hidden solutions and scores', async t => {
  const advance = clock(t)
  const post = createChallenges()
  const link = await post(invite)
  assert.deepEqual(link,{id:link.id,target:5})
  advance(90_000)
  assert.deepEqual(await post({action:'blitzInfo',id:link.id}),link)
  let a = await post(start(link))
  advance(1000)
  let b = await post(start(link))
  assert.equal(a.remaining,blitzDuration)
  assert.notEqual(a.token,b.token)
  for (const [index,code] of codes.entries()) {
    for (const run of [a,b]) {
      assert.equal(run.kind,'blitz')
      assert.equal(run.target,5)
      assert.equal(run.score,index)
      assert.equal(run.attempts,index)
      assert.equal(run.view.players[0].attempts,0)
      assert.equal(run.view.settings.pool,blitzSettings(index).pool)
      assert.equal(run.view.choices,['MN','ABF','358','WYZ','ΑΒΨΩ','AZ29'][index])
      assert.equal(run.view.secret,null)
      assert.equal(run.view.phase,'playing')
      assert.equal(run.view.players[0].canGuess,true)
      assert.deepEqual(run.view.players[0].history,[])
      assert.ok(!JSON.stringify(run).includes('"codes"'))
      assert.ok(!JSON.stringify(run).includes('"deadline"'))
    }
    advance(500)
    ;[a,b] = await Promise.all([post(guess(a,code)),post(guess(b,code))])
  }
  assert.equal(a.score,6)
  assert.equal(a.remaining,56_000)
  assert.equal(b.remaining,57_000)
  const last = await post(end(a))
  assert.equal(last.early,true)
  assert.equal(last.remaining,0)
  assert.equal(last.view.phase,'ended')
  assert.equal(last.view.secret.length,4)
  assert.equal(last.view.secret,(await post(end(b))).view.secret)
  assert.equal(last.view.secret,(await post(start(a))).view.secret)
  assert.equal((await post(guess(a,last.view.secret))).score,6)
})

test('Blitz counts every accepted attempt once across retries, simultaneous requests and different vaults', async t => {
  const advance = clock(t)
  const post = createChallenges()
  const run = await post(start(await post(invite)))
  await assert.rejects(post(guess(run,'XX')), /badCode/)
  await assert.rejects(post({...guess(run,'NM'),attempt:1}), /invalid/)
  const wrong = await post(guess(run,'MN'))
  assert.equal(wrong.view.players[0].latest,0)
  assert.equal(wrong.attempts,1)
  await assert.rejects(post(guess(wrong,'MN')), /duplicate/)
  const solved = guess(wrong,'NM')
  const [a,b] = await Promise.all([post(solved),post(solved)])
  assert.equal(a.score,1)
  assert.equal(a.attempts,2)
  assert.deepEqual(a,b)
  advance(21_000)
  const resumed = await post({...start(a), score:100, attempts:0, remaining:60_000})
  assert.equal(resumed.score,1)
  assert.equal(resumed.attempts,2)
  assert.equal(resumed.remaining,39_000)
  assert.deepEqual(await post(solved),resumed)
  const next = await post(guess(resumed,codes[1]))
  assert.equal(next.score,2)
  assert.equal(next.attempts,3)
})

test('the 60-second deadline survives reloads, crosses Athens midnight and rejects guesses at the buzzer', async t => {
  const advance = clock(t)
  const post = createChallenges()
  const link = await post(invite)
  const a = await post(start(link))
  const b = await post(start(link))
  advance(blitzDuration - 1)
  const timely = await post(guess(a,codes[0]))
  assert.equal(timely.remaining,1)
  assert.equal(timely.score,1)
  advance(1)
  const late = await post(guess(timely,codes[1]))
  assert.equal(late.remaining,0)
  assert.equal(late.early,false)
  assert.equal(late.score,1)
  assert.equal(late.attempts,1)
  assert.equal(late.view.phase,'ended')
  assert.equal(late.view.secret,codes[1])
  assert.equal((await post(start(b))).view.secret,codes[0])
  advance(500)
  assert.equal((await post(end(a))).early,false)
  assert.equal((await post(guess(a,codes[0]))).score,1)
  advance(7 * 86400_000)
  for (const op of [start(link), start(a), end(a), {action:'blitzInfo',id:link.id}]) {
    await assert.rejects(post(op), /expired/)
  }
})

test('Blitz runs and invitations cannot be interchanged with other private or public identifiers', async () => {
  const post = createChallenges()
  const link = await post(invite)
  const other = await post(invite)
  const run = await post(start(link))
  const daily = await post({action:'start', kind:'daily'})
  const board = await post({action:'boardCreate', token:daily.token, name:'Test', avatar:1})
  await assert.rejects(post({...start(other), token:run.token}), /expired/)
  for (const token of [null, 'bad', link.id, other.id, board.id, daily.token, crypto.randomUUID()]) {
    await assert.rejects(post({...start(link), token}), /invalid|expired/)
    await assert.rejects(post({...guess(run,'NM'), token}), /invalid|expired/)
  }
  await assert.rejects(post({...start(link),id:board.id}), /expired/)
  await assert.rejects(post({action:'board', id:board.id, token:run.token}), /newDay/)
  await assert.rejects(post({action:'start', kind:'friend', id:link.id, token:run.token}), /expired/)
  assert.equal((await post(start(run))).attempts,0)
})

test('JSON storage restores Blitz across restarts without carrying a stale CAS revision into the next snapshot', async t => {
  clock(t)
  const rows = new Map()
  const store = {
    load(key) {
      const row = rows.get(key)
      return row && {revision:row.revision, ...JSON.parse(row.data)}
    },
    save(key,revision,value,ttl) {
      assert.ok(ttl > 0 && ttl <= 7 * 86400_000)
      assert.ok(!Object.hasOwn(value,'revision'))
      if (rows.get(key)?.revision !== revision) return null
      const next = crypto.randomUUID()
      rows.set(key,{revision:next,data:JSON.stringify(value)})
      return next
    },
  }
  const post = createChallenges(store)
  const sequence = Array.from({length:35}, (_,i) => {
    const s = blitzSettings(i)
    return alphabet(s).slice(0,s.length)
  })
  let run = await post(start(await post({...invite,codes:sequence})))
  for (const code of sequence) run = await createChallenges(store)(guess(run,code))
  const resumed = await createChallenges(store)(start(run))
  assert.equal(resumed.score,sequence.length)
  assert.equal(resumed.attempts,sequence.length)
  assert.equal(resumed.view.secret,null)
  assert.deepEqual(resumed,run)
})
