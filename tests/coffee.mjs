// Inspect destinations without following them or writing to the system clipboard.
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { createRequire } from 'node:module'

const { chromium, devices } = createRequire(import.meta.url)('playwright')
const options = { headless: true }
if (process.env.BROWSER_PATH) options.executablePath = process.env.BROWSER_PATH
else if (process.platform === 'win32' && !existsSync(chromium.executablePath())) options.channel = 'msedge'
const browser = await chromium.launch(options)
const base = process.env.BASE_URL || 'http://127.0.0.1:8000/'
const link = 'https://buymeacoffee.com/inbacklog'
const address = 'doableshrimp862@walletofsatoshi.com'
const bitcoin = 'bc1psws0u5ezpcwfr4xezjljy08nwazll0nnzkyg2u2vaqlljaul0llq2q8q5e'
const spark = 'spark1pgss8affpsp7yc5jy24cr8xwq8rv404f5l4v590423gkyrgzgae99r3u3yvvdc'
const wallets = [['coffee','supportCopyLink',link],['lightning','supportCopy',address],
  ['bitcoin','copyBitcoin',bitcoin],['spark','copySpark',spark]]
const errors = []
const click = (p, action) => p.locator('[data-act="' + action + '"]:visible').first().click()
const snapshot = async (p, name, fullPage = false) => {
  if (process.env.SNAPSHOTS) await p.screenshot({path:'test-results/coffee-' + name + '.png',fullPage})
}

async function openGame(profile) {
  const p = await browser.newPage({ ...profile, deviceScaleFactor:1, reducedMotion:'reduce' })
  p.setDefaultTimeout(20000)
  p.on('pageerror', err => errors.push(err.message))
  p.on('request', req => {
    if (/^(?:mrpharmacy\.gr|(?:buymeacoffee|walletofsatoshi)\.com)$/.test(new URL(req.url()).hostname)) errors.push(req.url())
  })
  await p.addInitScript(() => Object.defineProperty(navigator, 'clipboard', {
    value: { writeText: value => { globalThis.copied = value; return Promise.resolve() } },
  }))
  await p.goto(base, {timeout:95000})
  await p.locator('[data-act=solo]').waitFor()
  assert.equal(await p.locator('html').getAttribute('lang'),profile.locale.split('-')[0])
  return p
}

async function support(p, stage, playing = false) {
  const button = p.locator('#support-footer [data-act=coffee]')
  const card = p.locator('dialog#supportCard')
  const input = p.locator('#input')
  if (playing) await p.locator('.pad .key').first().click()
  const guess = playing ? await input.textContent() : ''
  await button.waitFor()
  const sponsor = p.locator('#support-footer .sponsor-link')
  assert.equal(await sponsor.getAttribute('href'), 'https://mrpharmacy.gr/')
  assert.equal(await sponsor.getAttribute('target'), '_blank')
  assert.ok(await sponsor.evaluate(async a => {
    await a.querySelector('img').decode()
    const r = a.getBoundingClientRect()
    const cup = a.parentElement.querySelector('.coffee-btn').getBoundingClientRect()
    return ['sponsored', 'noreferrer', 'noopener'].every(rel => a.relList.contains(rel)) &&
      r.left >= 0 && r.left < innerWidth / 2 && r.right < cup.left && Math.abs(r.bottom - cup.bottom) < 3 &&
      a.querySelector('small').textContent === (document.documentElement.lang === 'el' ? 'Χορηγός μας' : 'Our sponsor')
  }))
  const layout = await button.evaluate(async el => {
    await document.fonts.ready
    const r = el.getBoundingClientRect()
    const footer = el.closest('#support-footer')
    return {
      normal: ![el, footer].some(node => ['fixed','sticky','absolute'].includes(getComputedStyle(node).position)),
      right: r.left + r.width / 2 > innerWidth / 2 && r.right <= innerWidth + 1,
      fits: document.documentElement.scrollWidth <= innerWidth + 1,
      below: r.top + scrollY >= innerHeight,
    }
  })
  assert.ok(layout.normal && layout.right && layout.fits && (!playing || layout.below), stage + JSON.stringify(layout))
  if (playing || stage.startsWith('home')) await snapshot(p,stage,true)
  await button.click()
  await card.locator('#supportClose').waitFor()
  assert.ok(await card.evaluate(el => el.open && el.scrollWidth <= el.clientWidth + 1 &&
    el.getBoundingClientRect().right <= innerWidth && el.getBoundingClientRect().left >= 0))
  for (const name of ['buymeacoffee','wallet-of-satoshi','bitcoin-onchain','usdb-spark']) {
    await card.locator('img[src$="assets/' + name + '-qr.png"]').evaluate(img => img.decode())
  }
  const coffee = card.locator('a[href="' + link + '"]')
  assert.equal(await coffee.getAttribute('target'),'_blank')
  assert.ok(await coffee.evaluate(a => a.relList.contains('noopener') && a.relList.contains('noreferrer')))
  assert.equal(await card.locator('a[href="lightning:' + address + '"]').count(),1)
  assert.equal(await card.locator('a[href="bitcoin:' + bitcoin + '"]').count(),1)
  if (playing) {
    assert.ok(guess.trim())
    await p.keyboard.press('Backspace')
    assert.equal(await input.textContent(),guess)
    await p.keyboard.press(await p.locator('.pad .key').first().getAttribute('data-value'))
    assert.equal(await input.textContent(),guess)
    await p.keyboard.press('Escape')
  } else {
    if (stage.startsWith('home')) await snapshot(p,stage.replace('home','card'))
    for (const [id, button, value] of wallets) {
      await card.locator('[data-support=' + id + ']').click()
      if (process.env.SNAPSHOTS && stage.startsWith('home')) {
        await card.locator('.support-method:visible img').screenshot({path:'test-results/qr-' + stage + '-' + id + '.png'})
      }
      assert.equal(await card.locator('.support-method:visible').getAttribute('data-method'),id)
      await card.locator('#' + button).click()
      await p.waitForFunction(value => globalThis.copied === value,value)
    }
    await card.locator('#supportClose').click()
  }
  await card.waitFor({state:'hidden'})
  if (playing) assert.equal(await input.textContent(),guess)
}

try {
  const host = await openGame({viewport:{width:1200,height:840},locale:'en-US'})
  await support(host,'home-en')
  // The actual published images must match the verified Inbacklog originals.
  for (const [file, hash] of [
    ['buymeacoffee-qr.png','8b07e2b1470b5426e50ddac4f7497591bcaf74ec728231f0b5b2c6aef316e58c'],
    ['wallet-of-satoshi-qr.png','05552b6a33f4978e659a695cad12c104cb313055ff2370fc35b975263469d060'],
    ['bitcoin-onchain-qr.png','136d93678953545a1dd460eb9f9746419ab85349ad11a0120033cd4bad9b88f0'],
    ['usdb-spark-qr.png','d816f56e8c79d7d823041f4d2d3a0d40065729e941a1d9b28393c9b71dbb3f2d'],
  ]) {
    const bytes = await (await host.request.get(new URL('assets/' + file, base).href)).body()
    assert.equal(createHash('sha256').update(bytes).digest('hex'),hash)
  }
  await click(host,'join')
  await host.locator('[data-act=connect]').waitFor()
  await support(host,'join')
  await click(host,'back')
  await host.locator('#nick').fill('Alex')
  await click(host,'create')
  await host.locator('#room-code').waitFor({timeout:95000})
  await support(host,'lobby')
  // Opening the support dialog on top of settings preserves unsaved selections.
  await click(host,'rules')
  await host.locator('[name=rule-length]').selectOption('7')
  await host.locator('#modal [data-act=coffee]').click()
  await host.locator('#supportCard[open]').waitFor()
  await host.keyboard.press('Escape')
  assert.equal(await host.locator('#modal[open] [name=rule-length]').inputValue(),'7')
  await click(host,'close')
  await click(host,'auto-dealer')
  await host.locator('[data-act=auto-dealer][aria-checked=true]').waitFor()
  await click(host,'start')
  await host.setViewportSize({width:1366,height:1400})
  await support(host,'playing-en',true)
  await click(host,'finish')
  await click(host,'end')
  await host.locator('.reveal h2').waitFor()
  await support(host,'results')

  const phone = await openGame({...devices['Pixel 5'],viewport:{width:320,height:680},locale:'el-GR'})
  await phone.waitForFunction(() => navigator.serviceWorker.controller?.state === 'activated', null, {timeout:45000})
  await phone.context().setOffline(true)
  assert.ok((await phone.reload())?.fromServiceWorker())
  await support(phone,'home-el')
  await phone.setViewportSize({width:390,height:740})
  await phone.locator('#support-footer [data-act=coffee]').click()
  await phone.locator('#supportCard[open] img').last().evaluate(img => img.decode())
  await snapshot(phone,'card-phone')
  await phone.evaluate(() => { navigator.clipboard.writeText = () => Promise.reject(new Error('blocked')) })
  for (const [id, button, value] of wallets) {
    await phone.locator('[data-support=' + id + ']').click()
    await phone.locator('#' + button).click()
    await phone.waitForFunction(text => getSelection().toString() === text,value)
  }
  await phone.mouse.click(4,4)
  await phone.locator('#supportCard').waitFor({state:'hidden'})
  await phone.setViewportSize({width:320,height:680})
  await click(phone,'solo')
  await click(phone,'start')
  await support(phone,'solo-el',true)
  assert.deepEqual(errors,[])
  console.log('Passed bilingual sponsor, support footer, local QR images, copy, protected input and offline Solo')
} finally {
  await browser.close()
}
