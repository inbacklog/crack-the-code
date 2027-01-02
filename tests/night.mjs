// Online end-of-game and series regression. Needs a running game server.
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { createRequire } from 'node:module'
import { avatarCount } from '../assets/avatars.js'

const { chromium, devices } = createRequire(import.meta.url)('playwright')
const options = { headless: true }
if (process.env.BROWSER_PATH) options.executablePath = process.env.BROWSER_PATH
else if (process.platform === 'win32' && !existsSync(chromium.executablePath())) options.channel = 'msedge'
const browser = await chromium.launch(options)
const errors = []
const control = (page, act) => page.locator('[data-act="' + act + '"]:visible').first()
const click = (p, action) => control(p, action).click()
const snapshots = !!process.env.SNAPSHOTS
async function seat(name, profile, room, face, spectator = false) {
  const page = await browser.newPage({ ...profile, deviceScaleFactor:1, reducedMotion:'reduce' })
  page.on('pageerror', err => errors.push(err.message))
  page.setDefaultTimeout(15000)
  const url = new URL(process.env.BASE_URL || 'http://127.0.0.1:8000/')
  if (room) url.searchParams.set('room', room)
  await page.goto(url.href)
  await page.locator('#nick').fill(name)
  await click(page, 'avatar')
  assert.equal(await page.locator('[data-act=face]').count(), avatarCount)
  if (snapshots && !room) await page.screenshot({path:'test-results/night-faces.png'})
  await page.locator('[data-act=face][data-value="' + face + '"]').click()
  if (spectator) await page.locator('#spectate').check()
  await click(page, room ? 'connect' : 'create')
  await page.locator('#room-code').waitFor({timeout:95000})
  return page
}
async function fit(p, name) {
  const overflow = await p.evaluate(() => Math.max(
    document.documentElement.scrollWidth - innerWidth,
    ...Array.from(document.querySelectorAll('#modal[open], .poll, .night-card, .night-roll, .prizes'),
      el => el.scrollWidth - el.clientWidth)))
  assert.ok(overflow <= 1, name + ' overflow ' + overflow)
  if (snapshots) await p.screenshot({path:'test-results/night-' + name + '.png',fullPage:true})
}
async function submit(p, code, what = 'guess') {
  await p.locator('#editor').waitFor()
  await p.keyboard.type(code)
  await click(p, what)
}
async function poster(p, name) {
  await click(p, 'night-image')
  await p.waitForFunction(()=>document.querySelector('.results-preview img')?.naturalWidth === 1080)
  assert.equal(await p.locator('.results-preview a').getAttribute('download'), 'crack-the-code-night.png')
  assert.match(await p.locator('.results-preview a').getAttribute('href'), /^blob:/)
  await fit(p, name)
  if (snapshots) await p.locator('.results-preview img').screenshot({path:'test-results/night-' + name + '-image.png'})
  await click(p, 'close')
}
try {
  const host = await seat('Μαρία', {viewport:{width:1200,height:840},locale:'el-GR'}, null, 22)
  const room = (await host.locator('#room-code').textContent()).trim()
  const a = await seat('Ήρα', {...devices['iPhone 13'], locale:'el-GR'}, room, 23)
  const b = await seat('Sam', {...devices['Pixel 5'], viewport:{width:320,height:680}, locale:'en-GB'}, room, 26)
  const watcher = await seat('Theo', {viewport:{width:820,height:980}, locale:'en-GB'}, room, 25, true)
  const all = [a,b,host,watcher]
  await click(host,'rules')
  await host.locator('[name=rule-target]').fill('2')
  await host.locator('[name=rule-rotation]').selectOption('stay')
  await host.locator('#rules [type=submit]').click()
  await host.locator('.setup dd').filter({hasText:/^2$/}).waitFor()
  assert.equal(await a.locator('.gold-crown').count(),0)
  await click(host,'prepare')
  await submit(host,'5832','start')
  await submit(a,'5832')
  await b.locator('.round-face.sent').waitFor()
  assert.equal(await b.locator('.gold-crown, .prizes, .poll, .spotlight').count(),0)
  await submit(b,'5832')
  for (const p of all) {
    await p.locator('.poll b').filter({hasText:'0/3'}).waitFor()
    assert.equal(await p.locator('#board .gold-crown').count(),2)
    assert.equal(await p.locator('.prizes b').count(),1)
    assert.match(await p.locator('.spotlight').innerText(),/2 παίκτες|2 players/)
  }
  assert.equal(await watcher.locator('[data-act=vote]').count(),0)
  assert.equal(await a.locator('[data-act=rematch]').count(),0)
  await click(a,'vote')
  await b.locator('.poll b').filter({hasText:'1/3'}).waitFor()
  await click(b,'vote')
  await host.locator('.poll b').filter({hasText:'2/3'}).waitFor()
  await fit(b,'vote')
  await click(b,'vote')
  await host.locator('.poll b').filter({hasText:'1/3'}).waitFor()
  await a.reload()
  await a.locator('[data-act=vote][aria-pressed=true]').waitFor()
  await click(b,'vote')
  await click(host,'vote')
  await watcher.locator('.poll b').filter({hasText:'3/3'}).waitFor()
  await click(b,'night')
  assert.equal(await b.locator('.night-winners bdi').count(),2)
  await fit(b,'tie')
  await b.locator('#modal .group-photo').click()
  await b.locator('.results-preview a[download="crack-the-code-photo.png"]').waitFor()
  const tie = await b.locator('.results-preview img').getAttribute('alt')
  assert.ok(tie.includes('Ήρα') && tie.includes('Sam') && tie.includes('Μαρία'))
  assert.doesNotMatch(tie,/Theo|5832/)
  if (snapshots) await b.locator('.results-preview img').screenshot({path:'test-results/night-tie-photo.png'})
  await click(b,'close')
  await click(b,'night')
  await poster(b,'tie-share')
  await click(host,'rematch')
  await submit(host,'5832','start')
  await b.locator('.spotlight').filter({hasText:'2 players'}).waitFor()
  assert.equal(await a.locator('.poll').count(),0)
  await submit(b,'5838')
  assert.equal(await b.locator('.my-result').count(),0)
  await submit(a,'5832')
  for (const p of all) {
    await p.locator('#stage .night-card').waitFor()
    assert.equal(await p.locator('#board .gold-crown').count(),1)
    assert.equal(await p.locator('#stage .night-winners bdi').innerText(),'Ήρα')
    assert.match(await p.locator('#stage .starlight').innerText(), /2 πόντοι|2 points/)
    assert.equal(await p.locator('#stage .prizes div').count(),2)
    assert.match(await p.locator('#stage [data-record=lucky]').innerText(),/2 νίκες με την πρώτη|2 first-try wins/)
    assert.equal(await p.locator('#stage .poll b').innerText(),'0/3')
  }
  assert.equal(await host.locator('.my-result').count(), 0)
  assert.equal(await b.locator('#board .hot-streak.ember').count(),1)
  assert.equal(await b.locator('.night-winners .hot-flame').count(),1)
  assert.equal(await watcher.locator('.my-result').count(), 0)
  assert.equal(await a.locator('.my-result strong').textContent(), '4/4')
  assert.equal(await b.locator('.my-result strong').textContent(), '3/4')
  assert.equal(await b.locator('.my-result .slots').textContent(), '5838')
  assert.equal(await b.locator('.reveal > .slots').textContent(), '5832')
  assert.doesNotMatch(await a.locator('.reveal').textContent(), /5838/)
  await fit(b,'comparison')
  await b.evaluate(() => {
    Object.defineProperties(navigator, {
      canShare: {value: ({files}) => !!files},
      share: {value: ({files}) => { globalThis.testShare = files.map(file => file.name) }},
      clipboard: {value: {writeText: text => { globalThis.testCopy = text }}},
    })
  })
  await click(b,'results')
  for (const [kind,file] of [['game','2'],['series','series'],['night','night'],['photo','photo'],['totals','totals']]) {
    const tab = b.locator(`.share-choices [data-value="${kind}"]`)
    if (kind !== 'game') await tab.click()
    assert.equal(await tab.getAttribute('aria-pressed'),'true')
    await b.waitForFunction(()=>document.querySelector('.results-preview img')?.naturalWidth===1080)
    await b.locator('.results-preview .gold').click()
    assert.deepEqual(await b.evaluate(()=>globalThis.testShare), [`crack-the-code-${file}.png`])
    await b.locator('.copy-results').click()
    const text = await b.evaluate(()=>globalThis.testCopy)
    assert.ok(text.includes('Ήρα') && !text.includes(room))
    assert.doesNotMatch(text,/5838|5832|Theo|https?:/)
    if (kind === 'totals') assert.match(text,/2\. Sam · 2 · 1/)
    await fit(b, 'share-' + kind)
  }
  await click(b,'close')
  await fit(a,'final')
  await fit(host,'desktop')
  await host.locator('#stage .group-photo').click()
  await host.locator('.results-preview a[download="crack-the-code-photo.png"]').waitFor()
  assert.match(await host.locator('.results-preview img').getAttribute('alt'),/Πρωταθλητής σειράς · Ήρα/)
  if (snapshots) await host.locator('.results-preview img').screenshot({path:'test-results/night-photo-el.png'})
  await click(host,'close')
  await poster(a,'winner-share')
  await click(host,'again')
  await a.locator('.roster .gold-crown').waitFor()
  await click(a,'stats')
  await a.locator('#modal .share-table').click()
  await a.locator('.results-preview a[download="crack-the-code-totals.png"]').waitFor()
  assert.equal(await a.locator('.share-choices [data-value=game]').count(),0)
  await click(a,'close')
  await click(a,'stats')
  await click(a,'night')
  assert.equal(await a.locator('#modal .night-winners bdi').innerText(),'Ήρα')
  if (process.env.EXTENDED) {
    await click(a,'close')
    for (let win=3;win<=5;win++) {
      await click(host,'prepare')
      await submit(host,'5832','start')
      await submit(a,'5832')
      await submit(b,'5838')
      await b.locator('#board .hot-streak.' + (win===5 ? 'blue' : 'blaze')).waitFor()
      assert.equal(await b.locator('.hidden-prize').count(),win===3 ? 1 : 0)
      if (win===3) assert.match(await b.locator('.hidden-prize').innerText(),/Hat trick/)
      await fit(b,'hot-'+win)
      if (win!==5) await click(host,'again')
    }
    console.log('Passed first-try hat trick and blue flame after five wins')
  }
  assert.deepEqual(errors,[])
  console.log('Passed reversible rematch votes, spectator, reconnect, avatar picker, crowns, awards, announcements, tied and single night winners and PNGs')
} finally {
  await browser.close()
}
