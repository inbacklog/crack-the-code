// Independent browser profiles. Only end screens may receive a solved code.
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { createRequire } from 'node:module'
const { chromium, devices } = createRequire(import.meta.url)('playwright')
const options = {headless:true}
if (process.env.BROWSER_PATH) options.executablePath = process.env.BROWSER_PATH
else if (process.platform === 'win32' && !existsSync(chromium.executablePath())) options.channel = 'msedge'
const browser = await chromium.launch(options)
const base = process.env.BASE_URL || 'http://127.0.0.1:8073/'
const errors = []
const control = (page,act) => page.locator('[data-act="'+act+'"]:visible').first()
const click = (p,act) => control(p,act).click()
const response = p => p.waitForResponse(r=>r.url().endsWith('/challenge') && r.request().method()==='POST',{timeout:95000})
async function tab(mobile) {
  const page = await browser.newPage(mobile
    ? {...devices['Pixel 5'], viewport:{width:320,height:680},deviceScaleFactor:1,locale:'el-GR',reducedMotion:'reduce'}
    : {viewport:{width:1200,height:840},locale:'en-GB',reducedMotion:'reduce'})
  page.setDefaultTimeout(18000)
  page.on('pageerror', e=>errors.push(e.message))
  page.on('response', async res=>{
    if (!res.url().endsWith('/challenge') || res.request().method()!=='POST' || !res.ok()) return
    const data = await res.json().catch(()=>null)
    if (data?.view?.phase === 'playing' && data.view.secret !== null) errors.push('secret in live challenge')
    if (data?.entries && /"(secret|token|guess|history|choices)"/.test(JSON.stringify(data))) errors.push('private data on board')
  })
  return page
}
async function shot(p,label) {
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth <= innerWidth+1), 'Overflow at '+label)
  if (process.env.SNAPSHOTS) await p.screenshot({
    path:'test-results/challenge-'+label+'.png',fullPage:true,scale:'css',
    mask:[p.locator('.reveal .slot, #history .record, .challenge-share input')],
  })
}
async function send(p,code,online=true) {
  for (const c of code) await p.locator('.pad .key[data-value="'+c+'"]').click()
  if (!online) return click(p,'guess')
  const received = response(p)
  await click(p,'guess')
  const packet = await (await received).json()
  assert.ok(!packet.error, packet.error)
  if (packet.view.phase==='playing') await p.locator('#history .record').nth(packet.view.players[0].attempts-1).waitFor()
  else await p.locator('.challenge-result').waitFor()
  return packet
}
async function follow(p,url) {
  const received = response(p)
  await p.goto(url,{timeout:95000})
  const data = await (await received).json()
  if (data.error) throw Error(data.error)
  await p.locator(data.view.phase === 'playing' ? '#editor' : '.challenge-result').waitFor()
  return data
}
// [daily wins in a row, avatar ID, use narrow Greek profile]
const streakRewards = [[3,36,false], [7,37,true], [14,38,true], [30,39,false]]
async function rareAvatar(url, day, answer, days, index, mobile) {
  const p = await tab(mobile)
  const label = 'reward-' + days + (mobile ? '-el' : '-en')
  const face = id => p.locator('.faces [data-act=face][data-value="'+id+'"]')
  async function checkPicker(streak) {
    for (const [threshold,id] of streakRewards) {
      assert.equal(await face(id).isEnabled(), streak >= threshold, 'Avatar '+id+' at '+streak+' days')
    }
    for (const id of [32,33,34,35,40,41]) {
      assert.ok(await face(id).isDisabled(), 'Daily wins must not unlock Solo star or Blitz reward '+id)
    }
  }
  // Only past wins are fixtures. Today is the real puzzle in a fresh profile.
  const end = Date.parse(day + 'T00:00:00Z')
  const wins = Array.from({length:days-1}, (_,i) =>
    new Date(end - (days-1-i)*86400000).toISOString().slice(0,10))
  await p.goto(base,{timeout:95000})
  await p.evaluate(wins => localStorage.setItem('crack.challenges.v1', JSON.stringify({wins})), wins)
  await p.reload()
  await click(p,'avatar')
  await checkPicker(days-1)
  await click(p,'close')
  const opened = await follow(p,url)
  assert.equal(opened.id,day)
  assert.equal(opened.view.secret,null)
  const solved = await send(p,answer)
  assert.equal(solved.view.winners.length,1)
  await control(p,'use-reward').waitFor()
  assert.equal(await p.locator('.daily-week .hit').count(),Math.min(days,7))
  assert.deepEqual(await p.evaluate(() => JSON.parse(localStorage.getItem('crack.challenges.v1')).wins), [...wins,day])
  await shot(p,label)
  await click(p,'use-reward')
  assert.equal(await p.evaluate(() => localStorage.getItem('crack.avatar')),String(index))
  await control(p,'use-reward').waitFor({state:'hidden'})
  await p.goto(base)
  await click(p,'avatar')
  await checkPicker(days)
  assert.equal(await face(index).getAttribute('aria-pressed'),'true')
  await face(index).evaluate(node => node.scrollIntoView({block:'center',behavior:'instant'}))
  assert.ok(await p.locator('.avatar-cost').evaluateAll(nodes => nodes.every(n => n.clientHeight < 24)))
  await shot(p,label+'-chooser')
  await face(0).click()
  await click(p,'avatar')
  await face(index).click()
  assert.equal(await p.evaluate(() => localStorage.getItem('crack.avatar')),String(index))
  await p.context().close()
}
const boardAction = (p,name) => p.locator('#modal[open] [data-board="'+name+'"]').click()
async function boardShot(p,label) {
  const board = p.locator('#modal[open] .friend-board')
  assert.ok(await board.evaluate(el=>el.scrollWidth <= el.clientWidth + 1 &&
    el.parentElement.scrollWidth <= el.parentElement.clientWidth + 1))
  if (process.env.SNAPSHOTS) await p.locator('#modal').screenshot({path:'test-results/board-'+label+'.png',scale:'css'})
}
async function friends(a,b,answer) {
  // Both of the first two players already finished today's puzzle.
  await click(a,'daily-board')
  await a.locator('#friend-name').fill('Λάμα')
  await boardShot(a,'create-el')
  await boardAction(a,'join')
  await a.locator('.friend-score.is-me.leading').waitFor()
  await boardAction(a,'invite')
  const url = await a.locator('.challenge-share input').inputValue()
  assert.match(new URL(url).search,/^\?board=[0-9a-f-]{36}$/)
  await click(a,'close')
  await click(a,'daily-board')
  await a.locator('.friend-score').first().waitFor()
  await b.goto(url,{timeout:95000})
  const name = b.locator('#friend-name')
  await name.fill('Λάμα')
  await boardAction(b,'join')
  await b.getByText('That nickname is taken. Try another.').waitFor()
  await name.fill('Sky <b>Cat</b>')
  await boardAction(b,'join')
  await b.locator('.friend-score.is-me').filter({hasText:'Unsolved'}).waitFor()
  assert.equal(await b.locator('.friend-score bdi b').count(),0)
  const c = await tab(false)
  await c.goto(url,{timeout:95000})
  await c.locator('#friend-name').waitFor()
  await click(c,'close')
  await click(c,'daily-board')
  await c.locator('#friend-name').fill('Blue Penguin')
  await boardAction(c,'join')
  await c.locator('.friend-score.is-me').filter({hasText:'Playing'}).waitFor()
  await boardShot(c,'join-en')
  await click(c,'close')
  await send(c,answer)
  await click(c,'daily-board')
  await c.locator('.friend-score.is-me.leading').waitFor()
  await boardAction(b,'refresh')
  await b.locator('.friend-score.leading').filter({hasText:'Blue Penguin'}).waitFor()
  await a.locator('.friend-score.leading').filter({hasText:'Blue Penguin'}).waitFor({timeout:35000})
  await boardShot(a,'scores-el')
  assert.equal(await a.locator('.friend-score.is-me .friend-rank').innerText(),'2')
  await b.locator('.friend-panel summary').click()
  await boardAction(b,'leave')
  await b.locator('#modal').waitFor({state:'hidden'})
  assert.equal(new URL(b.url()).search,'?daily=1')
  await a.reload({timeout:95000})
  await a.locator('.friend-score.is-me').waitFor()
  assert.equal(await a.locator('.friend-score').count(),2)
  await click(a,'close')
  await click(a,'share-challenge')
  assert.equal(new URL(await a.locator('.challenge-share input').inputValue()).search,'?daily=1')
  await click(a,'close')
  console.log('Passed group invitations, opting in after a solve, live rankings, privacy, reload and withdrawal.')
}
try {
  const a = await tab(true), b = await tab(false)
  await a.goto(base,{timeout:95000})
  await click(a,'solo')
  await shot(a,'solo-el')
  const opened = response(a)
  await click(a,'daily')
  const first = await (await opened).json()
  assert.equal(first.kind,'daily',first.error)
  assert.equal(first.view.secret,null)
  await a.locator('#editor').waitFor()
  assert.equal(new URL(a.url()).search,'?daily=1')
  await shot(a,'daily-el')
  const dailyURL = a.url()
  const other = await follow(b,dailyURL)
  assert.equal(first.view.choices,other.view.choices)
  assert.notEqual(first.token,other.token)
  await shot(b,'daily-en')
  // Finish one independent game, then confirm the other sees the same solution.
  await click(b,'finish')
  const result = response(b)
  await click(b,'end')
  const answer = (await (await result).json()).view.secret
  assert.equal(answer.length,4)
  const wrong = answer.slice(1)+answer[0]
  const attempt = await send(a,wrong)
  assert.equal(attempt.view.players[0].latest,0)
  const resumed = await follow(a,dailyURL)
  assert.equal(resumed.view.players[0].attempts,1)
  assert.equal(resumed.token,first.token)
  assert.equal(resumed.view.secret,null)
  const finished = await send(a,answer)
  assert.equal(finished.view.winners.length,1)
  assert.equal(await a.locator('.daily-week .hit').count(),1)
  await shot(a,'solved-el')
  for (const reward of streakRewards) await rareAvatar(dailyURL,first.id,answer,...reward)
  console.log('Passed 3/7/14/30-day streak rewards, saved portraits, picker and independent Blitz and level locks.')
  await click(a,'share-challenge')
  assert.equal(await a.locator('.challenge-share input').inputValue(),dailyURL)
  const text = await a.locator('.challenge-share p').innerText()
  assert.ok(!text.includes(answer) && !text.includes(wrong) && !text.includes(first.token))
  assert.match(text,/2\/10/)
  await click(a,'close')
  await click(a,'solo-return')
  await click(a,'daily')
  await a.locator('.challenge-result').waitFor()
  assert.equal(await a.locator('.daily-week .hit').count(),1)
  await friends(a,b,answer)
  await click(a,'solo-return')
  await click(a,'levels')
  await click(a,'level-start')
  const keys = await a.locator('.pad .key').evaluateAll(nodes=>nodes.map(node=>node.dataset.value))
  let solution = keys.join('')
  await send(a,solution,false)
  if (!await a.locator('.level-result').count()) {
    solution = keys.reverse().join('')
    await send(a,solution,false)
  }
  await click(a,'invite-friend')
  const link = a.locator('.challenge-share input')
  await link.waitFor()
  const url = await link.inputValue()
  assert.match(new URL(url).search,/^\?challenge=[0-9a-f-]{36}$/)
  assert.ok(!url.includes(first.token))
  await shot(a,'invite-el')
  const friend = await follow(b,url)
  assert.equal(friend.kind,'friend')
  assert.equal(friend.view.secret,null)
  assert.equal(friend.view.choices,keys.sort().join(''))
  assert.ok(!url.includes(friend.token))
  await shot(b,'friend-en')
  const won = await send(b,solution)
  assert.equal(won.view.winners.length,1)
  assert.match(await b.locator('.challenge-result h2').innerText(), friend.target === 1 ? /tie/ : /beat/)
  const again = await follow(b,url)
  assert.equal(again.token,friend.token)
  assert.equal(again.view.phase,'ended')
  await shot(b,'win-en')
  assert.deepEqual(errors,[])
  console.log('Passed two-player daily, reload, streak, spoiler-free share, friend invite, matching keys and comparison.')
} finally {
  await browser.close()
}
