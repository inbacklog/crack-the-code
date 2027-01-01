// Optional end-to-end check: start the game server, then run node tests/browser.mjs
// with Playwright available locally or on NODE_PATH. BASE_URL may point at Pages.
// EXTENDED=1 adds a fourth browser and three games on the higher difficulties.
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { mkdir } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { setTimeout as sleep } from 'node:timers/promises'
import { avatarNames } from '../assets/avatars.js'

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

async function start(dealer, secret, participants, difficulty = 'easy') {
  await dealer.click('prepare')
  await dealer.page.locator('[data-act="start"]').waitFor()
  await fit(dealer, 'secret editor')
  await typeCode(dealer, secret, 'start')
  // Observe all devices together, before the three-second window closes.
  await Promise.all(participants.map(async (player) => {
    await waitFor(player, (view) => view.phase === 'playing', 'game did not start')
    assert.equal(player.view.secret, player === dealer ? secret : null)
    assert.equal(player.view.settings.difficulty, difficulty)
    assert.equal(player.view.elapsed, 0)
    assert.equal(player.view.choices, '', 'keyboard leaked before GO')
    assert.ok(player.view.startedAt > player.view.now)
    assert.equal(row(player.view, player).canGuess, false)
    await player.page.locator('.countdown').waitFor()
    assert.equal(await player.page.locator('#editor').count(), 0, 'editor open before GO')
    await fit(player, 'countdown')
  }))
  for (const player of participants) {
    await contains(player, '#board', 'Bea')
    if (player !== dealer) {
      await player.page.locator('#editor').waitFor()
      assert.ok(row(player.view, player).canGuess)
      assert.ok(player.view.now >= player.view.startedAt)
    }
    await fit(player, 'live game')
  }
}

async function reveal(players, secret, winners) {
  for (const player of players) {
    await contains(player, '.reveal', secret)
    await waitFor(player, (view) => view.phase === 'ended', 'missing reveal')
    assert.deepEqual(new Set(player.view.winners), new Set(winners.map((p) => p.view.me)))
    assert.equal(player.view.secret, secret)
    await player.page.locator('.podium').waitFor()
    await player.page.locator('.night-stats').waitFor()
    for (const id of player.view.podium) {
      const place = player.view.players.find((p) => p.id === id)
      await contains(player, '.podium', place.name)
    }
    assert.ok(
      player.views.every((v) => v.phase === 'ended' || v.dealer === v.me || v.secret === null),
      'a competitor received the secret before completion',
    )
    await fit(player, 'reveal')
  }
}

function stats(view, player, games, average, solved) {
  const record = row(view, player)
  assert.equal(record.games, games)
  assert.equal(record.averageGuesses, average)
  if (solved) assert.ok(Number.isInteger(record.fastestSolve) && record.fastestSolve >= 0)
  else assert.equal(record.fastestSolve, null)
}

async function extraGames(host, players, code) {
  const guest = await seat('Sam', { viewport: { width: 834, height: 1194 }, hasTouch: true, isMobile: true })
  const all = [...players, guest]
  for (const [difficulty, size] of [['medium', 6], ['hard', 9], ['expert', 10]]) {
    const game = host.view.game + 1
    await host.click('again')
    for (const p of players) {
      await waitFor(p, (v) => v.game === game && v.phase === 'lobby', 'missing replay')
    }
    if (difficulty === 'medium') await join(guest, code)
    await waitFor(guest, (v) => v.game === game && v.phase === 'lobby', 'tablet did not join lobby')
    const dealer = all.find((p) => p.view.me === host.view.dealer)
    const contestants = all.filter((p) => p !== dealer)
    await configure(dealer, { difficulty, pool: 'numbers', length: 4, mode: 'free', rotation: 'stay' })
    const secret = '5832'
    await start(dealer, secret, all, difficulty)
    const keys = dealer.view.choices
    assert.equal(keys.length, size)
    assert.equal(new Set(keys).size, size)
    assert.match(keys, /^\d+$/)
    assert.ok([...secret].every((key) => keys.includes(key)))
    for (const p of contestants) await checkPad(p, keys, 'X')
    // Let two different guesses land before the winning one, so the podium
    // has three distinct places regardless of network latency.
    for (const [i, guess] of ['2385', '5823', secret].entries()) {
      const contestant = contestants[i]
      await typeCode(contestant, guess, 'guess')
      await waitFor(dealer, (v) => row(v, contestant).attempts === 1, 'guess did not arrive')
    }
    await reveal(all, secret, [contestants[2]])
    for (const p of all) {
      assert.deepEqual(p.view.podium, contestants.map((q) => q.view.me).reverse())
      assert.deepEqual(contestants.map((q) => row(p.view, q).rank), [3, 2, 1])
    }
  }
  console.log('Passed medium, hard and expert keyboards and full podium on desktop, phones and tablet')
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
  await host.click('avatar')
  assert.equal(await host.page.locator('.faces .avatar-art').count(), avatarNames.length)
  await fit(host, 'avatars')
  await host.page.locator('[data-act="face"][data-value="28"]').click()
  await host.page.locator('.name-field .avatar-art').waitFor()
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
  for (const p of players) {
    await waitFor(p, (v) => row(v, host)?.avatar === 28, 'llama avatar did not sync')
    await p.page.locator('.person').filter({ hasText: host.name }).locator('.avatar-art').waitFor()
    await fit(p, 'lobby')
  }
  await configure(host, { mode: 'free', target: 2, visibility: 'semi', rotation: 'next' })
  await start(host, '5832', players)
  await checkPad(alex, '2358', '9')
  await checkPad(bea, '2358', '1')
  await alex.page.keyboard.press('5')
  await alex.page.keyboard.press('3')
  await bea.click('react')
  await Promise.all([alex, host].map((p) =>
    p.page.locator('.burst').filter({ hasText: bea.name }).first().waitFor()
  ))
  assert.equal((await alex.page.locator('#input').textContent()).trim(), '53', 'reaction erased a draft')
  await typeCode(alex, '28', 'guess')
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
  if (process.env.EXTENDED === '1') {
    // Drop every connection. A server with storage unloads the room, forcing
    // the next visitor to restore it. Keep each tab's private sessionStorage.
    const seats = players.map(p => ({ p, url: p.page.url(), id: p.view.me }))
    await Promise.all(players.map(p => p.page.goto('about:blank')))
    await sleep(2000)
    await Promise.all(seats.map(async ({ p, url, id }) => {
      await p.page.goto(url)
      await p.page.locator('#board').waitFor()
      assert.equal(p.view.phase, 'paused')
      assert.equal(p.view.me, id)
      await waitFor(p, v => v.players.every(s => s.online), 'unrecovered seat')
      assert.equal(row(p.view, alex).latest, 1)
      assert.equal(p.view.secret, p === host ? '5832' : null)
    }))
    await contains(alex, '#history', '5328')
    assert.deepEqual(row(bea.view, alex).history, [])
    console.log('Recovered paused game and private guesses after all devices disconnected')
  }
  await host.click('resume')
  await waitFor(bea, (v) => v.phase === 'playing', 'missing resume')
  await typeCode(bea, '5838', 'guess')
  await contains(bea, '#history', '5838')
  await waitFor(alex, (v) => row(v, bea).latest === 3, 'missing second score')
  assert.deepEqual(row(alex.view, bea).history, [])
  await typeCode(bea, '5832', 'guess')
  await reveal(players, '5832', [bea])
  const firstSolve = row(bea.view, bea).fastestSolve
  for (const p of players) {
    assert.deepEqual(p.view.podium, [bea.view.me, alex.view.me])
    stats(p.view, host, 0, null, false)
    stats(p.view, alex, 1, 1, false)
    stats(p.view, bea, 1, 2, true)
    assert.equal(row(p.view, bea).fastestSolve, firstSolve)
  }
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
  await alex.click('stats')
  await contains(alex, '.session', 'Bea')
  await alex.click('close')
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
  for (const p of players) {
    assert.deepEqual(new Set(p.view.podium), new Set([host.view.me, bea.view.me]))
    assert.equal(row(p.view, host).rank, 1)
    assert.equal(row(p.view, bea).rank, 1)
    stats(p.view, host, 1, 1, true)
    stats(p.view, alex, 1, 1, false)
    stats(p.view, bea, 2, 1.5, true)
    assert.ok(row(p.view, bea).fastestSolve <= firstSolve)
  }
  if (process.env.EXTENDED === '1') await extraGames(host, players, code)
  await alex.click('language')
  await contains(alex, '.night-stats', 'Στατιστικάπαρέας')
  await fit(alex, 'Greek results')
  assert.deepEqual(errors, [])
  console.log(
    'Passed avatars, countdown, reactions, easy keypads, dealer rotation, sealed round, joint winners, series target and session stats',
  )
} finally {
  await browser.close()
}
