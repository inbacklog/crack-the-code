// Optional end-to-end check: start the game server, then run node tests/browser.mjs
// with Playwright available locally or on NODE_PATH. BASE_URL may point at Pages.
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { mkdir } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { setTimeout as sleep } from 'node:timers/promises'

const { chromium, devices } = createRequire(import.meta.url)('playwright')
const base = new URL(process.env.BASE_URL || 'http://localhost:8000/')
const launch = { headless: true }
if (process.env.BROWSER_PATH) launch.executablePath = process.env.BROWSER_PATH
else if (process.platform === 'win32' && !existsSync(chromium.executablePath())) launch.channel = 'msedge'
const browser = await chromium.launch(launch)
const errors = []

async function seat(name, profile) {
  const context = await browser.newContext({ ...profile, locale: 'en-US', reducedMotion: 'reduce' })
  const page = await context.newPage()
  page.setDefaultTimeout(15_000)
  const player = {
    name,
    page,
    views: [],
    get view() {
      return this.views.at(-1)
    },
  }
  page.on('pageerror', (e) => errors.push(name + ' · ' + e.message))
  // Inspect only the server's view packets. Never log or retain session tokens.
  page.on('websocket', (ws) =>
    ws.on('framereceived', ({ payload }) => {
      const packet = JSON.parse(payload.toString())
      if (packet.op === 'view') player.views.push(packet.view)
    }))
  player.click = async (action) => {
    const button = page.locator('[data-act="' + action + '"]:visible').first()
    if (profile.hasTouch) await button.tap()
    else await button.click()
  }
  return player
}

async function waitFor(player, condition, message) {
  const end = Date.now() + 15_000
  while (!player.view || !condition(player.view)) {
    if (Date.now() >= end) assert.fail(player.name + ' · ' + message)
    await sleep(30)
  }
}

async function fit(player, stage) {
  const [width, content] = await player.page.evaluate(async () => {
    await document.fonts.ready
    const root = document.documentElement
    return [root.clientWidth, Math.max(root.scrollWidth, document.body.scrollWidth)]
  })
  assert.ok(content <= width + 1, player.name + ' · ' + stage + ' overflows (' + content + ' > ' + width + ')')
  if (process.env.SNAPSHOTS) {
    await mkdir('test-results', { recursive: true })
    await player.page.screenshot({ path: 'test-results/' + player.name + '-' + stage + '.png', fullPage: true })
  }
}

async function contains(player, selector, text) {
  await player.page.waitForFunction(
    ([selector, text]) => document.querySelector(selector)?.textContent.replace(/\s/g, '').includes(text),
    [selector, text],
  )
}

async function join(player, code) {
  const invite = new URL(base)
  invite.searchParams.set('room', code)
  await player.page.goto(invite.href)
  await player.page.locator('#nick').fill(player.name)
  await fit(player, 'invitation')
  await player.click('connect')
  await contains(player, '#room-code', code)
  await player.click('ready')
}

async function configure(player, options) {
  await player.click('rules')
  const form = player.page.locator('form#rules')
  for (const [key, value] of Object.entries(options)) {
    const field = form.locator('[name="rule-' + key + '"]')
    if (key === 'target') await field.fill(String(value))
    else await field.selectOption(String(value))
  }
  await fit(player, 'rules')
  await form.locator('button[type="submit"]').click()
  await waitFor(
    player,
    (view) => Object.entries(options).every(([k, v]) => view.settings[k] === v),
    'the dealer’s settings did not reach the server',
  )
}

async function typeCode(player, value, action) {
  for (const key of value) await player.page.keyboard.press(key)
  await player.click(action)
}

function row(view, player) {
  return view.players.find((p) => p.name === player.name)
}

async function checkPad(player, choices, invalidKey) {
  const { page, view } = player
  await page.locator('#input').waitFor()
  assert.equal(view.choices, choices)
  assert.deepEqual(await page.locator('[data-act="key"]').allTextContents(), [...choices])
  await page.keyboard.press(invalidKey)
  assert.equal((await page.locator('#input').textContent()).trim(), '', 'foreign keyboard character accepted')
  // Exercise the paste listener without using the system clipboard.
  await page.evaluate((text) => {
    const clipboardData = new DataTransfer()
    clipboardData.setData('text/plain', text)
    document.dispatchEvent(new ClipboardEvent('paste', { clipboardData, cancelable: true }))
  }, invalidKey.repeat(view.settings.length))
  assert.equal((await page.locator('#input').textContent()).trim(), '', 'foreign paste accepted')
  assert.ok(await page.locator('[data-act="guess"]').isDisabled())
}

async function start(dealer, secret, participants) {
  await dealer.click('prepare')
  await dealer.page.locator('[data-act="start"]').waitFor()
  await fit(dealer, 'secret editor')
  await typeCode(dealer, secret, 'start')
  for (const player of participants) {
    await waitFor(player, (view) => view.phase === 'playing', 'game did not start')
    assert.equal(player.view.secret, player === dealer ? secret : null)
    await contains(player, '#board', 'Bea')
    await fit(player, 'live game')
  }
}

async function reveal(players, secret, winners) {
  for (const player of players) {
    await contains(player, '.reveal', secret)
    await waitFor(player, (view) => view.phase === 'ended', 'missing reveal')
    assert.deepEqual(new Set(player.view.winners), new Set(winners.map((p) => p.view.me)))
    assert.equal(player.view.secret, secret)
    assert.ok(
      player.views.every((v) => v.phase === 'ended' || v.dealer === v.me || v.secret === null),
      'a competitor received the secret before completion',
    )
    await fit(player, 'reveal')
  }
}

try {
  const host = await seat('Morgan', { viewport: { width: 1366, height: 768 } })
  const alex = await seat('Alex', devices['iPhone 13'])
  const bea = await seat('Bea', devices['Pixel 5'])
  const players = [host, alex, bea]
  if (process.env.SNAPSHOTS) {
    await alex.page.goto(base.href)
    await alex.click('language')
    await fit(alex, 'home')
    await alex.click('language')
  }
  await host.page.goto(base.href)
  await host.page.locator('#nick').fill(host.name)
  await fit(host, 'start screen')
  await host.click('create')
  const room = host.page.locator('#room-code')
  await room.waitFor({ timeout: 95_000 }) // Allow a free Render instance to wake.
  const code = (await room.textContent()).replace(/\s/g, '')
  assert.match(code, /^[A-HJ-NP-Z2-9]{6}$/)
  await host.click('qr')
  await host.page.locator('.qr svg').waitFor()
  assert.equal(new URL(await host.page.locator('#link').inputValue()).searchParams.get('room'), code)
  await host.click('close')
  await host.click('prepare')
  await host.page.locator('#invite-wait [data-act="copy"]').waitFor()
  await host.page.keyboard.press('5')
  await join(alex, code)
  await host.page.locator('#invite-wait [data-act="copy"]').waitFor({ state: 'hidden' })
  assert.equal((await host.page.locator('#input').textContent()).trim(), '5')
  await host.click('lobby')
  await join(bea, code)
  await waitFor(host, (v) => row(v, alex)?.ready && row(v, bea)?.ready, 'ready status did not sync')
  for (const p of players) await fit(p, 'lobby')
  await configure(host, { target: 2, visibility: 'semi', rotation: 'next' })
  await start(host, '5832', players)
  await checkPad(alex, '2358', '9')
  await checkPad(bea, '2358', '1')
  await typeCode(alex, '5328', 'guess')
  await contains(alex, '#history', '5328')
  await waitFor(bea, (v) => row(v, alex).latest === 1, 'score did not sync')
  assert.equal(row(bea.view, alex).attempts, 1)
  assert.deepEqual(row(bea.view, alex).history, [])
  assert.doesNotMatch((await bea.page.locator('body').innerText()).replace(/\s/g, ''), /5328/)
  await waitFor(host, (v) => row(v, alex).history[0]?.guess === '5328', 'missing dealer history')
  const seatId = alex.view.me
  await alex.page.reload()
  await contains(alex, '#history', '5328')
  assert.equal(alex.view.me, seatId)
  assert.equal(row(alex.view, alex).attempts, 1)
  await checkPad(alex, '2358', '4')
  await host.click('pause')
  await waitFor(bea, (v) => v.phase === 'paused', 'missing pause')
  assert.equal(bea.view.choices, '2358')
  await host.click('resume')
  await waitFor(bea, (v) => v.phase === 'playing', 'missing resume')
  await typeCode(bea, '5838', 'guess')
  await contains(bea, '#history', '5838')
  await waitFor(alex, (v) => row(v, bea).latest === 3, 'missing second score')
  assert.deepEqual(row(alex.view, bea).history, [])
  await typeCode(bea, '5832', 'guess')
  await reveal(players, '5832', [bea])
  assert.deepEqual(row(bea.view, alex).history, [])
  assert.deepEqual(row(alex.view, bea).history.map((h) => h.guess), ['5832'])
  await contains(alex, '#history .winning', '5832')
  console.log(
    'Passed three-session room, QR, visibility, reconnection, pause, live scores, mobile layouts and single winner',
  )

  await host.click('again')
  for (const p of players) {
    await waitFor(p, (v) => v.game === 2 && v.phase === 'lobby', 'replay did not sync')
    assert.equal(p.view.dealer, alex.view.me)
    assert.equal(row(p.view, bea).points, 1)
  }
  await configure(alex, { mode: 'round', pool: 'english', length: 3, visibility: 'public' })
  await start(alex, 'BAB', players)
  await checkPad(host, 'AB', 'X')
  await checkPad(bea, 'AB', 'Z')
  await typeCode(host, 'BAB', 'guess')
  await waitFor(bea, (v) => row(v, host).submitted, 'pending submission did not sync')
  assert.equal(bea.view.phase, 'playing')
  assert.deepEqual(row(bea.view, host).history, [])
  for (const letter of 'BAB') {
    await bea.page.locator('[data-act="key"][data-value="' + letter + '"]').tap()
  }
  await bea.click('guess')
  await reveal(players, 'BAB', [host, bea])
  assert.deepEqual(host.view.champions, [bea.view.me])
  assert.deepEqual(errors, [])
  console.log('Passed restricted keypads, dealer rotation, sealed round, joint winners and series target')
} finally {
  await browser.close()
}
