// Two browser sessions using the same invitation, with different languages and devices.
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { createRequire } from 'node:module'

const { chromium, devices } = createRequire(import.meta.url)('playwright')
const options = { headless: true }
if (process.env.BROWSER_PATH) options.executablePath = process.env.BROWSER_PATH
else if (process.platform === 'win32' && !existsSync(chromium.executablePath())) options.channel = 'msedge'
const browser = await chromium.launch(options)
const errors = []
const click = (page, action) => page.locator(`[data-act="${action}"]:visible`).first().click()
const keys = page => page.locator('#editor [data-act="key"]')
const keyValues = page => keys(page).evaluateAll(nodes => nodes.map(n => n.dataset.value))

async function seat(name, profile, room) {
  const page = await browser.newPage({ ...profile, reducedMotion: 'reduce' })
  page.on('pageerror', err => errors.push(err.message))
  page.setDefaultTimeout(15000)
  const url = new URL(process.env.BASE_URL || 'http://localhost:8000/')
  if (room) url.searchParams.set('room', room)
  await page.goto(url.href)
  await page.locator('#nick').fill(name)
  await click(page, room ? 'connect' : 'create')
  await page.locator('#room-code').waitFor({ timeout: 95000 })
  return page
}

async function snap(page, name) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)
  assert.ok(overflow <= 1, `${name} overflows by ${overflow}px`)
  if (process.env.SNAPSHOTS) await page.screenshot({ path: `test-results/pictures-${name}.png`, fullPage: true })
}

async function enter(page, sequence, art, repeats) {
  const choices = await keyValues(page)
  for (const token of sequence) {
    const key = keys(page).nth(choices.indexOf(token))
    await key.click()
    assert.equal(await key.isDisabled(), !repeats)
  }
  assert.equal(await page.locator(`#input .slot ${art}`).count(), sequence.length)
}

try {
  const dealer = await seat('Alex', { locale: 'en-US', viewport: { width: 1280, height: 800 } })
  const code = (await dealer.locator('#room-code').innerText()).trim()
  const player = await seat('Ελένη', { ...devices['iPhone 13'], locale: 'el-GR' }, code)
  assert.equal(await player.locator('html').getAttribute('lang'), 'el')
  const rule = name => dealer.locator(`[name="rule-${name}"]`)

  for (const [pool, art, repeats] of [['colors', '.color-art', false], ['animals', '.animal-art', true]]) {
    await click(dealer, 'rules')
    await rule('pool').selectOption(pool)
    await rule('length').selectOption('4')
    await rule('rotation').selectOption('stay')
    await rule('repeats').setChecked(repeats)
    assert.equal(await rule('difficulty').inputValue(), 'easy')
    const label = await rule('pool').locator('option:checked').innerText()
    await dealer.locator('#rules button[type="submit"]').click()
    await dealer.locator('.setup dd').filter({ hasText: label }).first().waitFor()
    await click(dealer, 'prepare')
    await keys(dealer).first().waitFor()
    const symbols = await keyValues(dealer)
    assert.equal(symbols.length, 12)
    assert.equal(new Set(symbols).size, 12)
    assert.equal(await keys(dealer).locator(art).count(), 12)
    const secret = [symbols[9], symbols[0], symbols[5], symbols[repeats ? 9 : 11]]
    await enter(dealer, secret, art, repeats)
    await click(dealer, 'mask')
    assert.equal(await dealer.locator(`#input ${art}`).count(), 0)
    await click(dealer, 'mask')
    assert.equal(await dealer.locator(`#input ${art}`).count(), 4)
    await snap(dealer, pool + '-dealer')
    await click(dealer, 'start')
    await keys(player).first().waitFor()
    const choices = symbols.filter(s => secret.includes(s))
    assert.deepEqual(await keyValues(player), choices)
    assert.equal(await keys(player).locator(art).count(), choices.length)
    await click(player, 'notes')
    const noteKeys = player.locator('[data-note-key]')
    assert.equal(await noteKeys.locator(art).count(), choices.length)
    await noteKeys.first().click()
    assert.equal(await player.locator(`[data-note-position="1"] ${art}`).count(), 1)
    await snap(player, pool + '-notes')
    await click(player, 'close')

    await enter(player, [secret[1], secret[0], ...secret.slice(2)], art, repeats)
    await player.locator('[data-act=pin]').nth(2).tap()
    assert.equal(await player.locator('#input .pinned ' + art).count(), 1)
    await click(player, 'guess')
    for (const page of [dealer, player]) {
      const row = page.locator('#history .record').first()
      await row.waitFor()
      assert.equal(await row.locator(art).count(), 4)
      assert.equal((await row.locator('strong').innerText()).trim(), '2/4')
    }
    assert.equal(await player.locator('#input .pinned ' + art).count(), 1)
    assert.equal(await player.locator('#input ' + art).count(), 1)
    await click(player, 'retry')
    await snap(player, pool)
    await player.locator('[data-act="slot"]').nth(0).click()
    await player.locator('[data-act="slot"]').nth(1).click()
    await click(player, 'guess')
    for (const page of [dealer, player]) {
      await page.locator('.reveal').waitFor()
      assert.equal(await page.locator(`.reveal .slot ${art}`).count(), 4)
      assert.match(await page.locator('.reveal h2').innerText(), /Ελένη/)
      assert.equal(await page.locator(`#history .winning ${art}`).count(), 4)
    }
    await snap(player, pool + '-winner')
    if (pool === 'colors') await click(dealer, 'again')
  }
  assert.deepEqual(errors, [])
  console.log('Passed colors, animals, masked dealer input, repeat rules, private notes, swapping, scoring and reveal')
} finally {
  await browser.close()
}
