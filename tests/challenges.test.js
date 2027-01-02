import test from 'node:test'
import assert from 'node:assert/strict'
import { athensDay, challengeBook, streakInfo, linkFor, invitePayload } from '../assets/challenges.js'
import { rankedFriends } from '../assets/daily-board.js'

const date = '2027-01-01'
const token = crypto.randomUUID()
const packet = (id, phase='ended', winners=['solo']) => ({
  kind:'daily', id, token, view:{phase, winners, me:'solo', secret:'hidden', history:['private']},
})

test('Athens midnight and civil-day streaks work across DST and year boundaries', () => {
  assert.equal(athensDay(Date.parse('2026-12-31T22:00:00Z')), date)
  assert.equal(athensDay(Date.parse('2027-06-30T21:00:00Z')), '2027-07-01')
  const wins = ['2026-12-30','2026-12-31', date, date,'invalid','2027-02-31']
  assert.equal(streakInfo(wins,date).current, 3)
  assert.equal(streakInfo(wins,'2027-01-02').current, 3)
  assert.equal(streakInfo(wins,'2027-01-02',true).current, 0)
  assert.equal(streakInfo(wins,'2027-01-03').current, 0)
  assert.equal(streakInfo(wins,'2027-01-03').best, 3)
  const dst = streakInfo(['2027-03-27','2027-03-28','2027-03-29'], '2027-03-29')
  assert.equal(dst.current,3)
  assert.equal(dst.week.filter(day=>day.won).length,3)
  assert.equal(dst.week.length,7)
})

test('streaks count finished days once, never friend games or losses', () => {
  let value
  const store = {getItem:()=>value,setItem:(_,s)=>value=s}
  const book = challengeBook(store)
  book.remember(packet(date,'playing',[]))
  assert.equal(book.stats(date).current,0)
  book.remember(packet(date))
  book.remember(packet(date))
  book.remember({...packet(crypto.randomUUID()),kind:'friend'})
  const restored = challengeBook(store)
  assert.equal(restored.session(date).token,token)
  assert.equal(restored.stats(date).current,1)
  restored.remember(packet('2027-01-02','ended',[]))
  assert.equal(restored.stats('2027-01-02').current,0)
  assert.equal(restored.stats('2027-01-02').best,1)
  assert.doesNotMatch(value,/hidden|private|secret|history/)
})

test('a previously opened tab can resume a daily game started in another tab', () => {
  let value
  const store = {getItem:()=>value,setItem:(_,s)=>value=s}
  const first = challengeBook(store)
  const second = challengeBook(store)
  first.remember(packet(date,'playing',[]))
  assert.equal(second.session(date).token,token)
  second.remember(packet(date))
  assert.equal(first.session(date).state,'won')
  assert.equal(first.stats(date).current,1)
})

test('unavailable storage keeps a daily game in memory', () => {
  const b = challengeBook({getItem(){throw Error()},setItem(){throw Error()}})
  b.remember(packet(date))
  assert.equal(b.saved,false)
  assert.equal(b.stats(date).current,1)
  assert.equal(b.session(date).token,token)
})

test('public URLs omit original room, tokens, guesses and hashes', () => {
  const base = 'https://example.test/g/?room=ABC234&token='+token+'#private'
  const id = crypto.randomUUID()
  assert.equal(linkFor(base,'friend',id),'https://example.test/g/?challenge='+id)
  assert.equal(linkFor(base,'blitz',id),'https://example.test/g/?blitz='+id)
  assert.throws(()=>linkFor(base,'blitz','invalid'))
  assert.equal(linkFor(base,'daily'),'https://example.test/g/?daily=1')
  assert.equal(linkFor(base,'board',id),'https://example.test/g/?board='+id)
  assert.throws(()=>linkFor(base,'board','not-a-link'))
  assert.throws(()=>linkFor(base,'friend','not-a-link'))
  const rules = {pool:'numbers',difficulty:'easy',length:4,repeats:false}
  const invite = invitePayload({...rules,custom:'unrelated',nickname:'private'},'5832','2358',4)
  assert.deepEqual(invite.settings,rules)
})

test('a shared daily win rewards ties equally and unfinished players have no rank', () => {
  const entries = [{state:'lost',attempts:0},{state:'playing',attempts:null},
    ...[4,1,1,4,5].map(attempts=>({state:'won',attempts}))]
  const friends = rankedFriends(entries)
  assert.deepEqual(friends.map(e=>e.rank),[1,1,3,3,5,null,null])
  assert.deepEqual(friends.map(e=>e.attempts),[1,1,4,4,5,null,0])
  assert.equal(entries[0].state,'lost')
})
