// Optional mobile Pass & Play regression. The first visit installs the service
// worker. Reload and play both games without reconnecting to the network.
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { createRequire } from 'node:module'

const { chromium, devices } = createRequire(import.meta.url)('playwright')
const base = new URL(process.env.BASE_URL || 'http://localhost:8000/')
const launch = { headless: true }
if (process.env.BROWSER_PATH) launch.executablePath = process.env.BROWSER_PATH
else if (process.platform === 'win32' && !existsSync(chromium.executablePath())) launch.channel = 'msedge'
const browser = await chromium.launch(launch)

try {
  const context = await browser.newContext({
    ...devices['iPhone 13'],
    locale: 'el-GR',
    reducedMotion: 'reduce',
    serviceWorkers: 'allow',
  })
  const page = await context.newPage()
  page.setDefaultTimeout(15_000)
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('websocket', () => errors.push('Pass & Play opened a WebSocket'))
  const find = (selector) => page.locator(selector)
  const tap = (act) => find('[data-act="' + act + '"]:visible').tap()
  const compact = async (selector) => (await find(selector).textContent()).replace(/\s/g, '')
  const person = (name) => find('.roster .person').filter({ hasText: name })

  const fit = async (stage) => {
    const overflow = await page.evaluate(async () => {
      await document.fonts.ready
      return document.documentElement.scrollWidth - document.documentElement.clientWidth
    })
    assert.ok(overflow <= 1, stage + ' has horizontal overflow of ' + overflow + 'px')
  }

  const handoff = async (name) => {
    await find('.handoff').waitFor()
    assert.ok((await find('.handoff h2').innerText()).includes(name))
    assert.equal(await find('#history, #board, #input, #editor, .reveal, .record').count(), 0)
    assert.doesNotMatch(await compact('#stage'), /ΩΨΑ|ΩΑΨ|ΨΑΩ|ΘΖΗ|1\/3|0\/3/)
    await fit('Privacy screen')
    await tap('show')
  }

  const keys = async (value) => {
    for (const letter of value) {
      await find('[data-act="key"][data-value="' + letter + '"]').tap()
    }
  }

  const checkPad = async (choices) => {
    assert.deepEqual(await find('[data-act="key"]').allTextContents(), [...choices])
    assert.equal(await compact('#input'), '')
    assert.ok(await find('#submit').isDisabled())
  }

  await page.goto(base.href)
  await find('[data-act="offline"]').waitFor()
  assert.ok(await page.evaluate(() => 'serviceWorker' in navigator), 'Use HTTPS or localhost')
  await page.waitForFunction(() => navigator.serviceWorker.controller?.state === 'activated', null, {
    timeout: 45_000,
  })
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready
  })
  await context.setOffline(true)
  const response = await page.reload()
  assert.ok(response?.fromServiceWorker(), 'Offline navigation must come from the service worker')
  await find('[data-act="offline"]').waitFor()
  assert.equal(await page.evaluate(() => navigator.onLine), false)
  assert.equal(await find('html').getAttribute('lang'), 'el')
  assert.ok(await find('.hero img').evaluate((image) => image.naturalWidth > 0))
  assert.match(await find('[data-act="offline"]').innerText(), /ίδια συσκευή/i)
  await fit('Offline home')

  // Two distinct keys give two possible solutions. Use the actual controls.
  await tap('solo')
  await find('.solo-setup').waitFor()
  assert.equal(await find('[data-act=solo-pool][aria-pressed=true]').getAttribute('data-value'),'numbers')
  await find('[data-act=solo-pool][data-value=animals]').tap()
  await fit('Solo category selection')
  if (process.env.SNAPSHOTS) await page.screenshot({path:'test-results/Solo-setup.png'})
  await tap('rules')
  const soloRule = name => find(`#rules [name="rule-${name}"]`)
  assert.ok(await soloRule('dealerChallenge').isHidden())
  assert.ok(await soloRule('tournament').isHidden())
  assert.equal(await soloRule('difficulty').inputValue(), 'easy')
  await soloRule('length').selectOption('2')
  await soloRule('repeats').uncheck()
  await find('#rules [type="submit"]').tap()
  await tap('start')
  await find('#editor').waitFor()
  assert.equal(await find('.handoff').count(),0)
  const soloKeys = find('.pad .key')
  assert.equal(await soloKeys.count(),2)
  assert.equal(await find('.pad .animal-art').count(),2)
  await soloKeys.nth(1).tap()
  await soloKeys.nth(0).tap()
  await tap('guess')
  if (await find('#editor').count()) {
    assert.equal(await find('#history .animal-art').count(),2)
    await soloKeys.nth(0).tap()
    await soloKeys.nth(1).tap()
    await tap('guess')
  }
  await find('.reveal').waitFor()
  assert.equal(await find('.reveal .slots .animal-art').count(),2)
  assert.equal(await find('.handoff').count(),0)
  await tap('again')
  await find('[data-act=solo-pool][data-value=colors]').tap()
  await tap('rules')
  await soloRule('length').selectOption('10')
  await soloRule('difficulty').selectOption('expert')
  await find('#rules [type="submit"]').tap()
  await tap('start')
  assert.equal(await soloKeys.count(),12)
  for (let i=0;i<10;i++) await soloKeys.nth(i).tap()
  assert.equal(await find('#input .color-art').count(),10)
  assert.equal(await find('.pad button:disabled').count(),10)
  await fit('Solo ten colors')
  if (process.env.SNAPSHOTS) await page.screenshot({path:'test-results/Solo-expert.png',fullPage:true})
  await tap('finish')
  await tap('end')
  await tap('leave')
  await tap('exit')
  assert.equal(await find('.handoff').count(),0)
  await find('[data-act=offline]').waitFor()
  console.log('Passed solo offline with no nickname, animal puzzle, no handoffs, replay and ten-color Expert keypad')

  await tap('offline')
  await tap('add')
  const names = ['Μαρία', 'Νίκος', 'Έλλη']
  for (const [i, name] of names.entries()) await find('[data-person="' + i + '"]').fill(name)
  await tap('local')
  assert.equal(await find('.roster .person').count(), 3)
  await person('Νίκος').locator('[data-act="avatar"]').tap()
  await find('#modal [data-act="face"][aria-label="🐙"]').tap()
  assert.equal(await person('Νίκος').locator('.avatar').textContent(), '🐙')
  await fit('Three players')
  await tap('rules')
  const rule = (name) => find('#rules [name="rule-' + name + '"]')
  await rule('pool').selectOption('greek')
  await rule('length').selectOption('3')
  await rule('repeats').uncheck()
  await rule('mode').selectOption('turn')
  await rule('visibility').selectOption('private')
  await rule('rotation').selectOption('next')
  await rule('target').fill('2')
  await find('#rules button[type="submit"]').tap()
  await tap('prepare')
  await handoff('Μαρία')
  await checkPad('ΑΒΓΔΕΖΗΘΙΚΛΜΝΞΟΠΡΣΤΥΦΧΨΩ')
  assert.match(await find('.ed-info').innerText(), /Χωρίς επαναλήψεις/)
  await fit('Greek keyboard')
  const omega = find('[data-act="key"][data-value="Ω"]')
  await keys('Ω')
  assert.ok(await omega.isDisabled())
  await page.locator('body').dispatchEvent('keydown', { key: 'Ω', code: 'KeyV' })
  assert.equal(await compact('#input'), 'Ω', 'A repeated letter must be ignored')
  await tap('erase')
  assert.ok(await omega.isEnabled())
  await keys('Ω')
  assert.ok(await find('#submit').isDisabled())
  await keys('ΨΑ')
  assert.equal(await compact('#input'), 'ΩΨΑ')
  await tap('mask')
  assert.equal(await compact('#input'), '•••')
  await tap('start')
  await handoff('Νίκος')
  await checkPad('ΑΨΩ')
  const omegaNote = find('[data-note-key="Ω"]')
  await tap('notes')
  await omegaNote.tap()
  assert.equal(await omegaNote.getAttribute('aria-pressed'), 'true')
  await fit('Greek notes')
  if (process.env.SNAPSHOTS) await page.screenshot({path: 'test-results/Greek-notes.png'})
  await tap('close')
  await page.evaluate(() => {
    const clipboardData = new DataTransfer()
    clipboardData.setData('text/plain', 'ΩΒΓ')
    document.dispatchEvent(new ClipboardEvent('paste', { clipboardData, cancelable: true }))
  })
  assert.equal(await compact('#input'), '', 'Greek letters outside the secret must be rejected')
  await keys('ΩΑ')
  assert.ok(await omega.isDisabled())
  await tap('reset')
  assert.ok(await omega.isEnabled())
  await keys('ΩΑΨ')
  assert.equal(await find('.pad button:disabled').count(), 3)
  await tap('guess')
  assert.equal(await compact('.play h2'), '1/3')
  await tap('pass')
  await handoff('Έλλη')
  await checkPad('ΑΨΩ')
  await tap('notes')
  assert.equal(await omegaNote.getAttribute('aria-pressed'), 'false')
  await tap('close')
  assert.equal(await find('#history .record').count(), 0)
  assert.doesNotMatch(await compact('#stage'), /ΩΑΨ|1\/3/)
  await keys('ΨΑΩ')
  await tap('guess')
  assert.equal(await compact('.play h2'), '0/3')
  await tap('pass')
  await handoff('Νίκος')
  await checkPad('ΑΨΩ')
  await tap('notes')
  assert.equal(await omegaNote.getAttribute('aria-pressed'), 'true')
  await tap('close')
  assert.equal(await compact('#history .record b'), 'ΩΑΨ')
  assert.doesNotMatch(await compact('#stage'), /ΨΑΩ|0\/3/)
  await tap('retry')
  assert.equal(await compact('#input'), 'ΩΑΨ')
  await find('[data-act="slot"][data-value="1"]').tap()
  await find('[data-act="slot"][data-value="2"]').tap()
  assert.equal(await compact('#input'), 'ΩΨΑ')
  await tap('guess')
  assert.equal(await compact('.reveal .slots'), 'ΩΨΑ')
  assert.match(await find('.reveal h2').innerText(), /Νίκος/)
  assert.equal(await compact('#history .winning b'), 'ΩΨΑ')
  await fit('Winner')
  await tap('results')
  await find('.results-preview img').waitFor()
  await page.waitForFunction(() => document.querySelector('.results-preview img')?.naturalWidth === 1080)
  await fit('Offline results image')
  if (process.env.SNAPSHOTS) await page.screenshot({path:'test-results/Greek-share.png'})
  await tap('close')

  await tap('again')
  assert.match(await find('.setup h2').innerText(), /Παρτίδα 2/)
  assert.match(await person('Νίκος').locator('small').innerText(), /Dealer.*1 πτ/)
  assert.equal(await person('Νίκος').locator('.avatar').textContent(), '🐙')
  await tap('prepare')
  await handoff('Νίκος')
  await checkPad('ΑΒΓΔΕΖΗΘΙΚΛΜΝΞΟΠΡΣΤΥΦΧΨΩ')
  await keys('ΘΖΗ')
  await tap('start')
  await handoff('Μαρία')
  await checkPad('ΖΗΘ')
  assert.equal(await find('#history .record').count(), 0)
  await keys('ΘΖΗ')
  await tap('guess')
  assert.match(await find('.reveal h2').innerText(), /Μαρία/)
  assert.equal(await page.evaluate(() => navigator.onLine), false)
  assert.deepEqual(errors, [])
  console.log(
    'Passed offline reload, Greek mobile controls, private notes, PNG results, scores, avatar and dealer rotation',
  )
} finally {
  await browser.close()
}
