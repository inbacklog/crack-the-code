// Isolated Greek phone profile. The two codes of level 6 must both be won.
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { createRequire } from 'node:module'

const { chromium, devices } = createRequire(import.meta.url)('playwright')
const base = new URL(process.env.BASE_URL || 'http://127.0.0.1:8000/')
const launch = { headless: true }
if (process.env.BROWSER_PATH) launch.executablePath = process.env.BROWSER_PATH
else if (process.platform === 'win32' && !existsSync(chromium.executablePath())) launch.channel = 'msedge'
const browser = await chromium.launch(launch)
const context = await browser.newContext({
  ...devices['Pixel 5'], viewport: { width: 320, height: 680 }, locale: 'el-GR', reducedMotion: 'reduce',
})
const page = await context.newPage()
const errors = []
page.on('pageerror', e => errors.push(e.message))
page.setDefaultTimeout(15000)
const find = selector => page.locator(selector)
const action = name => find(`[data-act="${name}"]:visible`).first()
const tap = name => action(name).tap()
const face = id => find(`.faces [data-act="face"][data-value="${id}"]`)
const level = n => find(`[data-act="level-select"][data-value="${n}"]`)
const progress = () => page.evaluate(() => JSON.parse(localStorage.getItem('crack.levels.v1')))

async function fit(label) {
  const overflow = await page.evaluate(async () => {
    await document.fonts.ready
    return Math.max(...[document.documentElement, ...document.querySelectorAll('dialog[open],.faces,.level-map,.level-result')]
      .map(node => node.scrollWidth - node.clientWidth))
  })
  assert.ok(overflow <= 1, label + ' has horizontal overflow of ' + overflow + 'px')
  if (process.env.SNAPSHOTS) await page.screenshot({
    path: 'test-results/boss-' + label + '-el.png', fullPage: true, scale: 'css',
  })
}

async function rewards(earned) {
  await tap('avatar')
  await face(41).waitFor()
  assert.equal(await find('.faces [data-act="face"]').count(), 42)
  for (let id = 36; id < 42; id++) assert.ok(await face(id).isDisabled(), 'avatar ' + id)
  assert.ok(await face(31).isEnabled())
  for (let id = 32; id < 36; id++) assert.equal(await face(id).isEnabled(), id < 32 + earned, 'avatar ' + id)
  await face(35).scrollIntoViewIfNeeded()
  await fit('rewards-' + earned)
}

// Only in this offline page, supply exactly four small selection indices to
// the generator. Drawing index 0 from a shrinking pool gives 0123, index 1
// gives 1234, etc. All other calls and any extra draws use the native RNG.
async function startCode(button, index, step) {
  await page.evaluate(i => {
    const native = crypto.getRandomValues.bind(crypto)
    let remaining = 4
    crypto.getRandomValues = values => {
      if (!(values instanceof Uint32Array) || values.length !== 1 || !remaining) return native(values)
      values[0] = i
      if (--remaining === 0) delete crypto.getRandomValues
      return values
    }
  }, index)
  try {
    await tap(button)
    await find('#editor').waitFor()
  } finally {
    await page.evaluate(() => { delete crypto.getRandomValues })
  }
  assert.equal(await find('.pad .key').count(), 4)
  assert.equal(await find('#history .record').count(), 0)
  assert.match(await find('.level-goals .boss-step').innerText(), new RegExp(step + '/2'))
}

async function guess(value) {
  for (const digit of value) await find(`.pad [data-act="key"][data-value="${digit}"]`).tap()
  await tap('guess')
}

try {
  await page.goto(base.href, { timeout: 95000 })
  await action('solo').waitFor()
  assert.equal(await find('html').getAttribute('lang'), 'el')
  await page.waitForFunction(() => navigator.serviceWorker.controller?.state === 'activated', null, {timeout: 60000})
  await context.setOffline(true)
  await rewards(0)
  await tap('close')

  const prior = [1, 3, 3, 2, 5]
  await page.evaluate(scores => localStorage.setItem('crack.levels.v1', JSON.stringify(scores)), prior)
  assert.ok((await page.reload())?.fromServiceWorker())
  await rewards(2)
  await face(33).tap()
  await tap('avatar')
  assert.equal(await face(33).getAttribute('aria-pressed'), 'true')
  await tap('close')
  await tap('solo')
  await tap('levels')
  assert.equal(await level(6).getAttribute('aria-pressed'), 'true')
  assert.ok(await find('[data-act="level-page"][data-value="1"]').isDisabled())
  await fit('map')

  await startCode('level-start', 0, 1)
  await guess('0123')
  await action('boss-next').waitFor()
  assert.ok(await action('level-next').isHidden())
  assert.deepEqual(await progress(), prior)
  await fit('halfway')
  await startCode('boss-next', 1, 2)
  await fit('second')
  for (const value of ['1243','1324','1342','1423','1432','2134','2143','2314']) await guess(value)
  await action('level-retry').waitFor()
  assert.ok(await action('level-next').isHidden())
  assert.ok(await action('boss-next').isHidden())
  assert.deepEqual(await progress(), prior)
  await fit('loss')

  // Retrying starts both locks over. The slower solve determines the score.
  await startCode('level-retry', 2, 1)
  await guess('2354')
  await guess('2345')
  await action('boss-next').waitFor()
  assert.deepEqual(await progress(), prior)
  await startCode('boss-next', 3, 2)
  await guess('3456')
  await action('level-next').waitFor()
  assert.deepEqual(await progress(), [...prior, 2])
  assert.equal(await find('.level-prize .lit').count(), 3)
  await fit('success')
  await tap('levels')
  assert.equal(await level(7).getAttribute('aria-pressed'), 'true')
  assert.ok(await level(7).isEnabled())
  assert.ok(await level(8).isDisabled())
  await fit('chapter-two')
  assert.deepEqual(errors, [])
  console.log('Passed avatar thresholds, two-lock boss loss, retry, scoring, retained progress and chapter 2 unlock')
} finally {
  await browser.close()
}
