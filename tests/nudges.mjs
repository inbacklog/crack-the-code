// Four independent devices, one recipient. Run against a live game server.
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { createRequire } from 'node:module'

const { chromium, devices } = createRequire(import.meta.url)('playwright')
const options = { headless: true }
if (process.env.BROWSER_PATH) options.executablePath = process.env.BROWSER_PATH
else if (process.platform === 'win32' && !existsSync(chromium.executablePath())) options.channel = 'msedge'
const browser = await chromium.launch(options)
const errors = []
const alerts = new Map()
const click = (p, action) => p.locator('[data-act="' + action + '"]:visible').first().click()
const nudges = p => p.locator('.round-face[data-act=nudge]')
const vibrations = p => p.evaluate(() => globalThis.vibrations)
const preference = p => p.evaluate(() => localStorage.getItem('crack.nudges'))
const digit = (p, value) => p.locator('.pad .key[data-value="' + value + '"]').click()

async function seat(name, profile, room, optIn = false) {
  const p = await browser.newPage({ ...profile, deviceScaleFactor:1, reducedMotion:'reduce' })
  p.setDefaultTimeout(20000)
  p.on('pageerror', err => errors.push(name + ': ' + err.message))
  alerts.set(p, 0)
  p.on('websocket', ws => ws.on('framereceived', ({payload}) => {
    if (JSON.parse(payload.toString()).op === 'nudge') alerts.set(p, alerts.get(p) + 1)
  }))
  await p.addInitScript(enabled => {
    if (enabled && !localStorage.getItem('crack.nudges')) localStorage.setItem('crack.nudges', 'vibrate')
    globalThis.vibrations = []
    Object.defineProperty(navigator, 'vibrate', {
      value: pattern => { globalThis.vibrations.push(pattern); return true },
    })
  }, optIn)
  const url = new URL(process.env.BASE_URL || 'http://127.0.0.1:8000/')
  if (room) url.searchParams.set('room', room)
  await p.goto(url.href, {timeout:95000})
  await p.locator('#nick').fill(name)
  await click(p, room ? 'connect' : 'create')
  await p.locator('#room-code').waitFor({timeout:95000})
  if (optIn) await p.evaluate(() => {
    const toast = document.querySelector('#toast')
    globalThis.waves = 0
    new MutationObserver(() => {
      if (toast.textContent.includes('👋')) globalThis.waves++
    }).observe(toast, {childList:true})
  })
  return p
}

async function nudgeRound(senders, target, muted) {
  const all = [...senders, target]
  await Promise.all(all.map(p => p.locator('#editor [data-act=guess]').waitFor()))
  const digits = await target.locator('.pad .key').evaluateAll(nodes => nodes.map(n => n.dataset.value))
  assert.equal(new Set(digits).size, 2)
  // With two distinct digits the only other valid attempt is the reverse.
  if (muted) digits.reverse()
  await digit(target, digits[0])
  await Promise.all(senders.map(async p => {
    for (const d of digits) await digit(p, d)
    await click(p, 'guess')
  }))
  await Promise.all(all.map(p => p.locator('.round-face.sent').nth(2).waitFor()))
  assert.equal(await nudges(target).count(), 0)
  if (!muted && process.env.SNAPSHOTS) await senders[2].screenshot({path:'test-results/nudge-buttons.png'})
  for (const p of senders) {
    assert.deepEqual(await vibrations(target), muted ? [90] : [])
    assert.equal(alerts.get(target), muted ? 1 : 0)
    const button = nudges(p)
    assert.equal(await button.count(), 1)
    assert.equal(await button.locator('bdi').textContent(), 'Ελένη')
    await button.click()
    await button.waitFor({state:'detached'})
    assert.equal(await p.locator('span.round-face:not(.sent)').count(), 1)
  }
  if (!muted) await target.locator('#toast.visible').filter({hasText:'👋'}).waitFor()
  if (!muted && process.env.SNAPSHOTS) await target.screenshot({path:'test-results/nudge-notice.png'})
  assert.deepEqual(await target.locator('#input [data-act=slot]').allTextContents(), [digits[0], ''])
  await digit(target, digits[1])
  await click(target, 'guess')
  // The target's own next view arrives after the nudge frame on the same socket.
  await Promise.all(all.map(p => p.locator('.round-face.sent').first().waitFor({state:'detached'})))
  await Promise.all(all.map(p => p.locator('.reveal, .last-score').first().waitFor()))
  assert.deepEqual(all.map(p => alerts.get(p)), [0,0,0, muted ? 2 : 1])
  assert.equal(await target.evaluate(() => globalThis.waves), 1)
  assert.deepEqual(await Promise.all(all.map(vibrations)), [[],[],[],[90]])
}

try {
  const host = await seat('Alex', {viewport:{width:1200,height:840}, locale:'en-GB'})
  const room = (await host.locator('#room-code').textContent()).trim()
  const [a,b,target] = await Promise.all([
    seat('Sam', {...devices['iPhone 13'], locale:'en-GB'}, room),
    seat('Ήρα', {...devices['Pixel 5'], viewport:{width:320,height:680}, locale:'el-GR'}, room),
    seat('Ελένη', {...devices['Pixel 5'], locale:'el-GR'}, room, true),
  ])
  await host.locator('.roster .person').nth(3).waitFor()
  await click(b, 'preferences')
  if (process.env.SNAPSHOTS) await b.screenshot({path:'test-results/nudge-preferences.png'})
  for (const expected of ['vibrate', 'off', 'visual']) {
    await click(b, 'nudges')
    assert.equal(await preference(b), expected)
  }
  await click(b, 'close')
  await click(host, 'rules')
  await host.locator('[name=rule-length]').selectOption('2')
  await host.locator('[name=rule-repeats]').uncheck()
  await host.locator('#rules [type=submit]').click()
  await host.locator('.setup dd').filter({hasText:/^2 ×/}).waitFor()
  await click(host, 'auto-dealer')
  await host.locator('[data-act=auto-dealer][aria-checked=true]').waitFor()
  await click(host, 'start')
  await nudgeRound([host,a,b], target, false)

  // The next wait starts in the same game, or in a rematch if we solved on guess one.
  await click(target, 'preferences')
  await click(target, 'nudges')
  assert.equal(await preference(target), 'off')
  await click(target, 'close')
  if (await host.locator('.reveal').isVisible()) await click(host, 'rematch')
  await nudgeRound([host,a,b], target, true)
  assert.deepEqual(errors, [])
  console.log('Passed four-player nudges, private three-person threshold, intact draft, vibration and opt-out')
} finally {
  await browser.close()
}
