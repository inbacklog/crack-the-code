// A real 45-second wait on the room server. No accelerated clock or mocked frames.
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { createRequire } from 'node:module'
import { setTimeout as sleep } from 'node:timers/promises'

const { chromium, devices } = createRequire(import.meta.url)('playwright')
const options = { headless: true }
if (process.env.BROWSER_PATH) options.executablePath = process.env.BROWSER_PATH
else if (process.platform === 'win32' && !existsSync(chromium.executablePath())) options.channel = 'msedge'
const browser = await chromium.launch(options)
const base = process.env.BASE_URL || 'http://127.0.0.1:8000/'
const errors = []
const desktop = { viewport: { width: 1180, height: 800 }, locale: 'en-GB' }
const phone = { ...devices['Pixel 5'], viewport: { width: 320, height: 680 }, locale: 'el-GR' }
const click = (seat, action) => seat.page.locator(`[data-act="${action}"]:visible`).first().click()
const row = (seat, who = seat) => seat.view.players.find(p => p.id === who.view.me)

async function until(seat, test, reason) {
  const end = Date.now() + 20000
  while (!seat.view || !test(seat.view)) {
    if (Date.now() > end) assert.fail(seat.name + ' · ' + reason)
    await sleep(30)
  }
}

async function join(name, profile, invitation) {
  const page = await browser.newPage({ ...profile, reducedMotion: 'reduce', deviceScaleFactor: 1 })
  page.setDefaultTimeout(20000)
  const seat = { name, page }
  page.on('pageerror', err => errors.push(name + ' · ' + err.message))
  page.on('websocket', ws => ws.on('framereceived', ({ payload }) => {
    const packet = JSON.parse(payload.toString())
    if (packet.op !== 'view') return
    const v = seat.view = packet.view
    if (v.host !== v.me && v.skip) errors.push('Skip offered to non-host')
    if (v.phase !== 'playing' || v.dealer === v.me) return
    if (v.secret !== null || v.players.some(p => p.id !== v.me && p.history.length)) errors.push('Private guess leaked')
    if (row(seat).history.some(h => h.round === v.round && h.score !== null)) errors.push('Score leaked')
  }))
  await page.goto(invitation || base, { timeout: 95000 })
  await page.locator('#nick').fill(name)
  await click(seat, invitation ? 'connect' : 'create')
  if (!invitation) await page.locator('#room-code').waitFor({ timeout: 95000 })
  await until(seat, () => true, 'joined')
  return seat
}

async function submit(seat, code, action = 'guess') {
  await seat.page.locator(`#editor [data-act="${action}"]`).waitFor()
  await seat.page.keyboard.type(code)
  await click(seat, action)
}

async function checkFit(seat, name) {
  const overflow = await seat.page.evaluate(() => document.documentElement.scrollWidth - innerWidth)
  assert.ok(overflow <= 1, name + ' overflow ' + overflow)
  if (process.env.SNAPSHOTS) await seat.page.screenshot({path: 'test-results/attendance-' + name + '.png',fullPage:true})
}

try {
  const host = await join('Έλενα', phone)
  const invitation = host.page.url()
  const [a, b] = await Promise.all([join('Alex', desktop, invitation), join('Captain Llama', desktop, invitation)])
  await until(host, v => v.players.length === 3, 'three seats')
  await click(host, 'rules')
  await host.page.locator('#rule-visibility').selectOption('private')
  await host.page.locator('.rule-limits summary').click()
  await host.page.locator('#rule-attempts').fill('2')
  await host.page.locator('#rules [type=submit]').click()
  await until(host, v => v.settings.attempts === 2, 'two attempts')
  await click(host, 'prepare')
  await submit(host, '5832', 'start')
  await until(a, () => row(a).canGuess, 'ready to play')
  assert.equal(host.view.skip, null)
  const started = Date.now()
  await submit(a, '5838')
  await until(host, v => v.skip?.id === b.view.me, 'last missing player')
  const deadline = host.view.skip.at
  assert.ok(deadline - host.view.now > 43000)
  const button = host.page.locator('[data-act=skip]')
  assert.equal(await button.isVisible(), false)
  const late = await join('Ήρα', { ...devices['iPhone 13'], locale:'en-GB' }, invitation)
  await late.page.locator('#waiting-room').waitFor()
  await until(host, v => v.players.length === 4, 'fourth seat queued')
  assert.equal(host.view.skip.at, deadline)
  await host.page.bringToFront()
  await button.waitFor({ timeout: 65000 })
  assert.ok(Date.now() - started >= 44900, 'button appeared too early')
  assert.match(await button.textContent(), /Captain Llama/)
  for (const seat of [a, b, late]) assert.equal(await seat.page.locator('[data-act=skip]').count(), 0)
  assert.equal(row(a).history[0].score, null)
  await checkFit(host, 'host-el')
  await click(host, 'skip')
  await host.page.locator('#modalTitle').filter({ hasText: 'Θα χαθεί μία προσπάθεια' }).waitFor()
  await click(host, 'confirm-skip')
  await until(b, v => v.round === 2 && row(b).canGuess, 'skipped player can play again')
  assert.equal(row(b).skipped, 1)
  assert.equal(row(b).attempts, 0)
  assert.equal(row(b).online, true)
  await b.page.locator('.play small').filter({hasText:'Try 2 / 2'}).first().waitFor()
  await until(late, v => v.round === 2 && row(late).entryRound === 2, 'late admission')
  await late.page.locator('#board .entry-round').filter({ hasText: 'From round 2' }).waitFor()
  await b.page.locator('#board .skip-count').filter({hasText:'1 skipped move'}).waitFor()
  await host.page.locator('#board .skip-count').filter({hasText:'1 παράλειψη σειράς'}).waitFor()
  assert.equal(row(late, b).skipped, null)
  assert.equal(await late.page.locator('#board .skip-count').count(), 0)
  await submit(a, '2385')
  await submit(b, '5838')
  await submit(late, '5832')
  for (const seat of [host, a, b, late]) {
    await until(seat, v => v.phase === 'ended', 'results')
    assert.deepEqual(seat.view.winners, [late.view.me])
    assert.equal(row(seat, b).attempts, 1)
    assert.equal(row(seat, a).rank, row(seat, b).rank)
    const skips = seat.page.locator('#board .skip-count')
    assert.equal(await skips.textContent(), seat === host ? '1 παράλειψη σειράς' : '1 skipped move')
    for (const selector of ['#board', '.session']) {
      const badge = seat.page.locator(selector + ' .entry-round')
      await badge.waitFor()
      assert.equal(await badge.textContent(), seat === host ? 'Από γύρο 2' : 'From round 2')
    }
  }
  assert.deepEqual(row(a, b).duel, { wins: 0, draws: 1, losses: 0 })
  await checkFit(host, 'results-el')
  await checkFit(a, 'results-en')
  assert.deepEqual(errors, [])
  console.log('Passed real 45s host-only skip, sealed privacy, limited attempts, late entry labels and tied rivals')
} finally {
  await browser.close()
}
