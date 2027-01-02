// Two independent phones compete in a private round under a human dealer.
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { createRequire } from 'node:module'

const { chromium, devices } = createRequire(import.meta.url)('playwright')
const options = { headless: true }
if (process.env.BROWSER_PATH) options.executablePath = process.env.BROWSER_PATH
else if (process.platform === 'win32' && !existsSync(chromium.executablePath())) options.channel = 'msedge'
const browser = await chromium.launch(options)
const errors = []
const click = (p, act) => p.locator(`[data-act="${act}"]:visible`).first().click()

async function seat(name, profile, room) {
  const page = await browser.newPage({ ...profile, reducedMotion:'reduce', deviceScaleFactor:1 })
  page.on('pageerror', err => errors.push(err.message))
  page.setDefaultTimeout(20000)
  const link = new URL(process.env.BASE_URL || 'http://127.0.0.1:8000/')
  if (room) link.searchParams.set('room',room)
  await page.goto(link.href,{timeout:95000})
  await page.locator('#nick').fill(name)
  await click(page,room ? 'connect' : 'create')
  await page.locator('#room-code').waitFor({timeout:95000})
  return page
}

async function submit(p,code,action='guess') {
  await p.locator(`#editor [data-act="${action}"]`).waitFor()
  await p.keyboard.type(code)
  await click(p,action)
}

async function profile(p, opponent, score, label) {
  await click(p,'records')
  const panel = p.locator('.record-panel')
  await panel.waitFor()
  assert.equal(await panel.locator('.duels tbody bdi').textContent(),opponent)
  assert.deepEqual(await panel.locator('.duels tbody td').allTextContents(),score)
  assert.doesNotMatch(await panel.innerText(),/5832|5823|8532|2358/)
  const overflow = await p.evaluate(async () => {
    await document.fonts.ready
    return Math.max(...Array.from(document.querySelectorAll('#modal[open], .record-panel, .duels, .night-bests'),
      el => el.scrollWidth - el.clientWidth))
  })
  assert.ok(overflow <= 1, label + ' overflow ' + overflow)
  if (process.env.SNAPSHOTS) await p.screenshot({path:'test-results/rivalry-' + label + '.png'})
}

try {
  const host = await seat('Alex',{viewport:{width:1100,height:800},locale:'en-GB'})
  const room = (await host.locator('#room-code').innerText()).trim()
  const a = await seat('Άννα',{...devices['iPhone 13'], locale:'el-GR', viewport:{width:320,height:680}},room)
  const b = await seat('Sam',{...devices['Pixel 5'],locale:'en-GB'},room)
  await click(host,'rules')
  await host.locator('[name=rule-rotation]').selectOption('stay')
  await host.locator('[name=rule-visibility]').selectOption('private')
  await host.locator('#rules [type=submit]').click()
  await click(host,'prepare')
  await submit(host,'5832','start')
  await submit(a,'5823')
  await submit(b,'8532')
  await a.locator('.last-score').waitFor()
  await submit(a,'5832')
  assert.equal(await a.locator('.record-flash,.duels').count(),0)
  await submit(b,'2358')
  await a.locator('.prizes').filter({hasText:'Λάμα'}).waitFor()
  await host.locator('.reveal').waitFor()
  assert.equal(await host.locator('[data-act=records]').count(),0)
  await profile(a,'Sam',['1','0','0'],'first-el')
  assert.match(await a.locator('.night-bests').innerText(),/2 προσπάθειες/)
  await click(a,'close')
  await click(host,'rematch')
  await submit(host,'5832','start')
  await submit(a,'5832')
  await b.locator('.round-face.sent').waitFor()
  assert.equal(await a.locator('.record-flash').count(),0)
  await submit(b,'5832')
  await a.locator('.record-flash').filter({hasText:'1 προσπάθεια'}).waitFor()
  assert.equal(await b.locator('.record-flash').count(),0)
  await profile(a,'Sam',['1','1','0'],'best-el')
  assert.match(await a.locator('.record-panel .top-rival').innerText(),/Μία νίκη διαφορά/)
  await profile(b,'Άννα',['0','1','1'],'best-en')
  assert.match(await b.locator('.record-panel .top-rival').innerText(),/0–1/)
  assert.match(await b.locator('.night-bests').innerText(),/1 try/)
  assert.deepEqual(errors,[])
  console.log('Passed personal records, joint winner, private head-to-head scores, bilingual titles and mobile layout')
} finally {
  await browser.close()
}
