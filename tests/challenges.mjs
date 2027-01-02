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
