// Exercise a complete tournament with independent Greek browser sessions.
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { createRequire } from 'node:module'
const {chromium, devices} = createRequire(import.meta.url)('playwright')
const url = new URL(process.env.BASE_URL || 'http://localhost:8000/')
const options = {headless: true}
if (process.env.BROWSER_PATH) options.executablePath = process.env.BROWSER_PATH
else if (process.platform === 'win32' && !existsSync(chromium.executablePath())) options.channel = 'msedge'
const browser = await chromium.launch(options)
const errors = []
const control = (page, act) => page.locator(`[data-act="${act}"]:visible`).first()
const click = (page, act) => control(page, act).click()
const rule = (page, name) => page.locator(`[name="rule-${name}"]`)
async function snap(page, name) {
  const width = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)
  assert.ok(width <= 1, `${name} overflow`)
  if (process.env.SNAPSHOTS) await page.screenshot({path:`test-results/${name}.png`,fullPage:true})
}
async function seat(name, profile, room) {
  const page = await browser.newPage({...profile, locale: 'el-GR', reducedMotion:'reduce'})
  page.setDefaultTimeout(15000)
  page.on('pageerror', err => errors.push(err.message))
  const link = new URL(url)
  if (room) link.searchParams.set('room',room)
  await page.goto(link.href)
  await page.locator('#nick').fill(name)
  await click(page,room ? 'connect' : 'create')
  await page.locator('#room-code').waitFor({timeout:95000})
  return page
}
async function submit(page, code, act = 'guess') {
  await page.locator('#editor').waitFor()
  for (const c of code) await page.locator(`[data-act="key"][data-value="${c}"]`).click()
  await click(page,act)
}
try {
  const a = await seat('Ήρα',devices['iPhone 13'])
  const code = (await a.locator('#room-code').innerText()).trim()
  const b = await seat('Μάνος',devices['Pixel 5'],code)
  const c = await seat('Ada',{viewport:{width:1024,height:768}},code)
  const all = [a,b,c]
  await click(a,'rules')
  const preset = name => a.locator(`[data-preset="${name}"]`).click()
  await preset('speed')
  assert.equal(await rule(a,'gameTime').inputValue(),'60')
  assert.equal(await rule(a,'auto').inputValue(),'true')
  await preset('party')
  assert.equal(await rule(a,'gameTime').inputValue(),'0')
  await preset('tournament')
  await rule(a,'mode').selectOption('free')
  for (const key of ['achievements','streaks','dealerChallenge']) await rule(a,key).check()
  assert.equal(await rule(a,'gameTime').inputValue(),'120')
  await rule(a,'attempts').fill('1')
  await snap(a,'challenge-settings')
  await a.locator('#rules [type="submit"]').click()
  await b.locator('.room-extras').waitFor()
  for (const [i, dealer] of all.entries()) {
    await click(dealer,'prepare')
    await submit(dealer,'5832','start')
    await Promise.all(all.map(p=>p.locator('#board').waitFor()))
    if (i===0) {
      const key = '[data-note-key="5"]'
      await click(b,'notes')
      await b.locator(key).click()
      await click(b,'close')
      await click(c,'notes')
      assert.equal(await c.locator(key).getAttribute('aria-pressed'),'false')
      await click(c,'close')
      await click(b,'notes')
      assert.equal(await b.locator(key).getAttribute('aria-pressed'),'true')
      await click(b,'close')
      await submit(b,'2385')
      await submit(c,'5328')
    } else await submit(a,'5832')
    await Promise.all(all.map(p=>p.locator('.reveal .award').first().waitFor()))
    assert.equal(await b.locator('.poll').count(), i < 2 ? 0 : 1)
    assert.match(await b.locator('.reveal h2').innerText(),/Ήρα/)
    assert.equal(await a.locator('.tournament .tour-list b').first().innerText(), String(i+1))
    if (i===0) assert.match(await b.locator('.award').first().innerText(),/Φύλακας/)
    if (i<2) {
      await click(a,'again')
      await Promise.all(all.map(p=>p.locator('.setup').waitFor()))
      await click(a,'rules')
      assert.ok(await rule(a,'tournament').isDisabled())
      await click(a,'close')
    }
  }
  await b.locator('.tournament .leaders').waitFor()
  await b.locator('.night-card [data-record=defense]').filter({hasText:'Ήρα'}).waitFor()
  assert.match(await b.locator('.leaders').innerText(),/Ήρα/)
  assert.match(await b.locator('#board .streak').first().innerText(),/3/)
  assert.equal(await b.locator('#board .hot-streak.blaze').count(), 1)
  await snap(b,'party-final')
  await click(b,'results')
  await b.waitForFunction(()=>document.querySelector('.results-preview img')?.naturalWidth===1080)
  assert.equal(await b.locator('.share-choices [aria-pressed=true]').getAttribute('data-value'),'tournament')
  assert.equal(await b.locator('a[download]').getAttribute('download'),'crack-the-code-tournament.png')
  assert.match(await b.locator('a[download]').getAttribute('href'),/^blob:/)
  await snap(b,'party-png')
  await click(b,'close')
  await click(a,'again')
  await click(a,'rules')
  await preset('party')
  await rule(a,'surprise').check()
  await a.locator('#rules [type=submit]').click()
  await a.locator('.room-extras').filter({hasText:'Έκπληξη'}).waitFor()
  await click(a,'prepare')
  await click(a,'random')
  const tiles = await a.locator('#input .slot').count()
  assert.ok(tiles>=3 && tiles<=6)
  await click(a,'start')
  await b.locator('#editor').waitFor()
  assert.equal(await b.locator('#input .slot').count(),tiles)
  await click(a,'finish')
  await click(a,'end')
  await b.locator('.reveal').waitFor()
  assert.deepEqual(errors,[])
  console.log('Passed presets, dealer victory, locked tournament, streak, achievements, private notes, PNG and surprise')
} finally {
  await browser.close()
}
