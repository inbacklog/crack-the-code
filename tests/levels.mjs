// Real offline play, using only the visible keyboard to solve the first vault.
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
  const errors = []
  context.on('page', tab => {
    tab.on('pageerror', e => errors.push(e.message))
    tab.on('websocket', () => errors.push('Solo opened a WebSocket'))
  })
  context.setDefaultTimeout(15000)
  let page = await context.newPage()
  const find = selector => page.locator(selector)
  const action = name => find(`[data-act="${name}"]:visible`).first()
  const press = button => profile.hasTouch ? button.tap() : button.click()
  const choose = name => press(action(name))
  const level = n => find(`[data-act="level-select"][data-value="${n}"]`)
  async function checkLayout(stage) {
    const overflow = await page.evaluate(async () => {
      await document.fonts.ready
      return document.documentElement.scrollWidth - document.documentElement.clientWidth
    })
    assert.ok(overflow <= 1, `${lang} ${stage} overflows by ${overflow}px`)
    if (process.env.SNAPSHOTS) await page.screenshot({
      path: `test-results/levels-${stage}-${lang}.png`, fullPage: true, scale: 'css',
    })
  }
  async function openMap(expected) {
    await choose('solo')
    await find('.solo-setup').waitFor()
    if (expected === 1) await checkLayout('home')
    await choose('levels')
    await find('.level-map').waitFor()
    assert.equal(await level(expected).getAttribute('aria-pressed'), 'true')
    assert.ok(await level(expected).isEnabled())
    if (expected < 24) assert.ok(await level(expected + 1).isDisabled())
  }
  async function endLevel() {
    await choose('finish')
    await choose('end')
    await find('.level-result').waitFor()
  }

  await page.goto(base.href)
  await action('solo').waitFor()
  await page.waitForFunction(() => navigator.serviceWorker.controller?.state === 'activated', null, { timeout: 60000 })
  await context.setOffline(true)
  const response = await page.reload()
  assert.ok(response?.fromServiceWorker())
  assert.equal(await page.evaluate(() => navigator.onLine), false)
  assert.equal(await find('html').getAttribute('lang'), lang)
  await openMap(1)
  await checkLayout('map')
  await choose('level-start')
  await find('#editor').waitFor()
  assert.equal(await find('.pad .animal-art').count(), 2)
  assert.equal(await find('.handoff').count(), 0)
  await checkLayout('play')
  // Both animals are different, so reversing a wrong guess must solve the puzzle.
  const keys = find('.pad .key')
  for (const [first, second] of [[0, 1], [1, 0]]) {
    await press(keys.nth(first))
    assert.ok(await keys.nth(first).isDisabled())
    await press(keys.nth(second))
    await choose('guess')
    if (await find('.level-result').count()) break
  }
  await find('.level-result').waitFor()
  await action('level-next').waitFor()
  await checkLayout('win')
  await choose('results')
  await page.waitForFunction(() => document.querySelector('.results-preview img')?.naturalWidth === 1080)
  assert.equal(await find('.results-preview a').getAttribute('download'), 'crack-the-code-level-1.png')
  assert.match(await find('.results-preview img').getAttribute('alt'), /Level 1|Επίπεδο 1/)
  await choose('close')
  await choose('level-next')
  await find('#editor').waitFor()
  assert.equal(await find('.pad .color-art').count(), 3)
  assert.equal(await find('#history .record').count(), 0)
  await endLevel()
  assert.ok(await action('level-next').isHidden(), 'Ending early must not unlock a level')
  await checkLayout('loss')
  await choose('level-retry')
  await find('#editor').waitFor()
  assert.equal(await find('.pad .color-art').count(), 3)
  await endLevel()
  await choose('levels')
  await find('.level-map').waitFor()
  assert.ok(await level(3).isDisabled())
  await press(level(1))
  await choose('level-start')
  await find('#editor').waitFor()
  assert.equal(await find('.pad .animal-art').count(), 2)
  await endLevel()

  // A failed replay must neither wipe the win nor unlock a third level.
  await page.reload()
  await openMap(2)
  await checkLayout('saved')
  await page.close()
  page = await context.newPage()
  const reopened = await page.goto(base.href)
  assert.ok(reopened?.fromServiceWorker())
  await openMap(2)
  await choose('free-play')
  await find('.solo-setup').waitFor()
  await press(find('[data-act=solo-pool][data-value=greek]'))
  await choose('rules')
  assert.equal(await find('#rule-pool').inputValue(), 'greek')
  await find('#rule-length').selectOption('4')
  await press(find('#rules [type=submit]'))
  await choose('levels')
  await choose('level-start')
  await endLevel()
  await choose('levels')
  await choose('free-play')
  await choose('start')
  await find('#editor').waitFor()
  assert.match(await find('.pad').innerText(), /[Α-Ω]/)
  await choose('finish')
  await choose('end')
  await find('.reveal').waitFor()
  assert.equal(await find('.level-result').count(), 0)

  // An isolated browser profile with 23 prior wins. Verify the last vault,
  // chapter navigation and the full map without waiting for 23 random solves.
  await page.evaluate(() => localStorage.setItem('crack.levels.v1', JSON.stringify(Array(23).fill(1))))
  await page.reload()
  await openMap(24)
  await checkLayout('final')
  const pageButton = n => find(`[data-act="level-page"][data-value="${n}"]`)
  for (const chapter of [2,1,0,1,2,3]) {
    await press(pageButton(chapter))
    assert.equal(await find('.level-map').getAttribute('data-chapter'), String(chapter))
  }
  await press(level(24))
  await choose('level-start')
  await find('#editor').waitFor()
  assert.equal(await find('.pad .key').count(), 10)
  assert.equal(await find('#input .slot').count(), 6)
  await checkLayout('expert')
  await endLevel()
  assert.ok(await action('level-next').isHidden())
  assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('crack.levels.v1')).length), 23)
  assert.deepEqual(errors, [])
  await context.close()
}

try {
  await exercise({ ...devices['Pixel 5'], viewport: { width: 320, height: 680 }, locale: 'el-GR' }, 'el')
  await exercise({ viewport: { width: 1280, height: 800 }, locale: 'en-GB' }, 'en')
  console.log('Passed offline Solo levels, locks, progression, replay, persistence and Free Play on mobile and desktop')
} finally {
  await browser.close()
}
