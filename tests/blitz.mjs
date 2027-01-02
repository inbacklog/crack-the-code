// Offline Blitz with real inputs. Control the browser clock, never the secret.
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { createRequire } from 'node:module'

const { chromium, devices } = createRequire(import.meta.url)('playwright')
const base = new URL(process.env.BASE_URL || 'http://localhost:8000/')
const launch = { headless: true }
if (process.env.BROWSER_PATH) launch.executablePath = process.env.BROWSER_PATH
else if (process.platform === 'win32' && !existsSync(chromium.executablePath())) launch.channel = 'msedge'
const browser = await chromium.launch(launch)

async function exercise(profile, lang) {
  const context = await browser.newContext({ ...profile, reducedMotion: 'reduce', serviceWorkers: 'allow' })
  const page = await context.newPage()
  page.setDefaultTimeout(15000)
  const errors = []
  page.on('pageerror', err => errors.push(err.message))
  page.on('websocket', () => errors.push('Blitz opened a WebSocket'))
  const find = selector => page.locator(selector)
  const press = button => profile.hasTouch ? button.tap() : button.click()
  const choose = name => press(find(`[data-act="${name}"]:visible`).first())
  const keys = find('.pad .key[data-value]')
  const score = () => find('#blitz-score').innerText()
  const clock = () => find('#blitz-clock').innerText()

  async function checkLayout(stage) {
    const overflow = await page.evaluate(async () => {
      await document.fonts.ready
      return Math.max(document.documentElement.scrollWidth - document.documentElement.clientWidth,
        ...Array.from(document.querySelectorAll('#modal[open], #blitz-result, #editor'),
          el => el.scrollWidth - el.clientWidth))
    })
    assert.ok(overflow <= 1, `${lang} ${stage} overflows by ${overflow}px`)
    if (process.env.SNAPSHOTS) await page.screenshot({
      path: `test-results/blitz-${stage}-${lang}.png`, fullPage: true, scale: 'css',
    })
  }

  await page.clock.install()
  await page.goto(base.href)
  await page.waitForFunction(() => navigator.serviceWorker.controller?.state === 'activated', null, { timeout: 60000 })
  await context.setOffline(true)
  assert.ok((await page.reload())?.fromServiceWorker())
  assert.equal(await page.evaluate(() => navigator.onLine), false)
  assert.equal(await find('html').getAttribute('lang'), lang)
  await choose('solo')
  await checkLayout('lobby')
  await choose('blitz')
  await find('[data-act=blitz-start]').waitFor()
  await checkLayout('intro')
  await choose('blitz-start')
  await find('#editor').waitFor()
  assert.equal(await find('.pad .animal-art').count(), 2)
  assert.match(await score(), /\b0\b/)
  const start = await clock()
  await page.clock.fastForward(10000)
  assert.notEqual(await clock(), start, 'The same countdown must run across vaults')
  await checkLayout('play')

  // Two distinct animals leave only two possible orders.
  for (const [first, second] of [[0, 1], [1, 0]]) {
    await press(keys.nth(first))
    assert.ok(await keys.nth(first).isDisabled())
    await press(keys.nth(second))
    await choose('guess')
    await page.clock.runFor(1000)
    if (/\b1\b/.test(await score())) break
  }
  await keys.nth(2).waitFor()
  assert.equal(await keys.count(), 3)
  assert.match(await score(), /\b1\b/)
  assert.equal(await find('#input .slot').count(), 3)
  await checkLayout('advanced')

  // A fresh minute on each solve would leave this second vault playable.
  await page.clock.fastForward(50000)
  await find('#blitz-result').waitFor({ timeout: 3000 })
  assert.equal(await find('#editor').count(), 0)
  await checkLayout('result')
  await choose('blitz-again')
  await find('#editor').waitFor()
  assert.match(await score(), /\b0\b/)
  assert.equal(await find('.pad .animal-art').count(), 2)
  await page.clock.fastForward(51000)
  await find('#blitz-clock.urgent').waitFor()
  await choose('blitz-exit')
  await find('[data-act=blitz-end]').waitFor()
  await checkLayout('confirm')
  await choose('blitz-end')
  await find('#blitz-result').waitFor()
  await choose('blitz-again')
  await choose('blitz-exit')
  await page.clock.fastForward(61000)
  await find('#blitz-result').waitFor()
  assert.equal(await find('#modal[open]').count(), 0)
  await choose('blitz-exit')
  await find('.solo-setup').waitFor()
  assert.ok((await page.reload())?.fromServiceWorker())
  await choose('solo')
  await choose('blitz')
  assert.match(await find('#blitz-best').innerText(), /\b1\b/, 'An empty replay must preserve the prior best')
  await checkLayout('saved')
  assert.deepEqual(errors, [])
  await context.close()
}

// Easy vaults contain each visible key once, with at most 24 possible orders.
function* orders(keys) {
  if (!keys.length) yield []
  for (const key of keys) {
    for (const rest of orders(keys.filter(k => k !== key))) yield [key, ...rest]
  }
}

async function rewards() {
  const page = await browser.newPage({ viewport: { width: 1200, height: 820 }, locale: 'en-GB', reducedMotion: 'reduce' })
  const errors = []
  page.on('pageerror', err => errors.push(err.message))
  page.on('websocket', () => errors.push('Blitz opened a WebSocket'))
  const click = action => page.locator(`[data-act="${action}"]:visible`).first().click()
  const face = id => page.locator(`.faces [data-act="face"][data-value="${id}"]`)
  const score = () => page.locator('#blitz-score').innerText()
  await page.clock.install()
  await page.goto(base.href)
  await click('avatar')
  assert.ok(await face(40).isDisabled() && await face(41).isDisabled())
  await click('close')
  for (const [goal, portrait] of [[3, 40], [5, 41]]) {
    await click('solo')
    await click('blitz')
    // Pause just before Start. Time spent in the driver cannot exhaust a run.
    await page.clock.pauseAt(await page.evaluate(() => Date.now() + 5000))
    await click('blitz-start')
    for (let solved = 0; solved < goal; ++solved) {
      const keys = await page.locator('.pad .key').evaluateAll(nodes => nodes.map(n => n.dataset.value))
      assert.equal(keys.length, [2,3,3,3,4][solved])
      const previous = await score()
      for (const guess of orders(keys)) {
        await page.evaluate(guess => {
          for (const key of guess) document.querySelector(`.pad .key[data-value="${key}"]`).click()
          document.querySelector('[data-act=guess]').click()
        }, guess)
        // Even trying all 2 + 6 + 6 + 6 + 24 orders uses only 44 seconds.
        await page.clock.runFor(1000)
        if (await score() !== previous) break
      }
      assert.match(await score(), new RegExp('\\b' + (solved+1) + '\\b'))
    }
    await page.clock.fastForward(60000)
    await page.clock.resume()
    await page.locator('#blitz-result').waitFor()
    if (process.env.SNAPSHOTS) await page.screenshot({path:`test-results/blitz-reward-${goal}.png`,fullPage:true})
    await click('use-reward')
    assert.equal(await page.evaluate(() => localStorage.getItem('crack.avatar')), String(portrait))
    await page.reload()
    await click('avatar')
    assert.equal(await face(portrait).getAttribute('aria-pressed'), 'true')
    assert.ok(await face(40).isEnabled())
    assert.equal(await face(41).isEnabled(), goal === 5)
    assert.ok(await face(36).isDisabled(), 'Blitz must not award a daily streak avatar')
    await click('close')
  }
  assert.deepEqual(errors, [])
  await page.close()
}

try {
  await exercise({ ...devices['Pixel 5'], viewport: { width: 320, height: 680 }, locale: 'el-GR' }, 'el')
  await exercise({ viewport: { width: 1280, height: 800 }, locale: 'en-GB' }, 'en')
  await rewards()
  console.log('Passed Blitz avatar thresholds, reward selection and saved portraits for three and five solves')
  console.log('Passed offline Blitz, shared countdown, automatic advance, replay, early exit and saved best on phone and desktop')
} finally {
  await browser.close()
}
