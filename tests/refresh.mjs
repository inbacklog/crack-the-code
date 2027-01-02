// A human dealer and two independent players keep the same round open on reload.
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { createRequire } from 'node:module'

const { chromium, devices } = createRequire(import.meta.url)('playwright')
const options = { headless:true }
if (process.env.BROWSER_PATH) options.executablePath = process.env.BROWSER_PATH
else if (process.platform === 'win32' && !existsSync(chromium.executablePath())) options.channel = 'msedge'
const browser = await chromium.launch(options)
const base = process.env.BASE_URL || 'http://127.0.0.1:8000/'
const errors = []
const click = (p, action, value) => p.locator('[data-act="' + action + '"]' +
  (value == null ? '' : '[data-value="' + value + '"]') + ':visible').first().click()
const entry = p => p.evaluate(() => JSON.parse(sessionStorage.getItem('crack.entry')))
const editor = p => p.locator('#editor [data-act=guess]').waitFor()
async function cells(p, code) {
  await editor(p)
  assert.deepEqual(await p.locator('#input [data-act=slot]').allTextContents(),
    [...code].map(c => c === '_' ? '' : c))
  assert.equal(await p.locator('#input .pinned').count(), code.includes('8') ? 1 : 0)
}
async function seat(name, profile, url) {
  const p = await browser.newPage({ ...profile, deviceScaleFactor:1, reducedMotion:'reduce' })
  p.setDefaultTimeout(20000)
  p.on('pageerror', err => errors.push(name + ' · ' + err.message))
  await p.goto(url || base, {timeout:95000})
  await p.locator('#nick').fill(name)
  await click(p, url ? 'connect' : 'create')
  await p.locator('#room-code').waitFor({timeout:95000})
  return p
}
async function checkNotes(p) {
  await click(p, 'notes')
  await p.locator('[data-note-position="3"][aria-pressed=true]').waitFor()
  for (const key of ['2','8']) {
    assert.equal(await p.locator('[data-note-key="' + key + '"]').getAttribute('aria-pressed'), 'true')
  }
  await click(p, 'close')
}

try {
  const host = await seat('Alex', {viewport:{width:1180,height:840}, locale:'en-GB'})
  const a = await seat('Ελένη', {...devices['iPhone 13'], locale:'el-GR'}, host.url())
  const b = await seat('Sam', {...devices['Pixel 5'], locale:'en-GB'}, host.url())
  await host.locator('.roster .person').nth(2).waitFor()
  await click(host, 'prepare')
  await host.locator('#editor').waitFor()
  await host.keyboard.type('5832')
  assert.equal(await entry(host), null, 'A secret must never enter draft storage')
  await click(host, 'start')
  await Promise.all([a,b].map(editor))
  await click(a, 'slot', 2)
  await click(a, 'key', 8)
  await click(a, 'pin', 2)
  await click(a, 'key', 5)
  await click(a, 'notes')
  await a.locator('[data-note-position="3"]').click()
  for (const key of ['2','8']) await a.locator('[data-note-key="' + key + '"]').click()
  await a.reload()
  await cells(a, '5_8_')
  await checkNotes(a)
  assert.equal(await entry(b), null)
  assert.equal(await entry(host), null)
  assert.equal(await a.evaluate(() => localStorage.getItem('crack.entry')), null)

  await click(host, 'pause')
  const paused = a.locator('.play h2').filter({hasText:'Η παρτίδα είναι σε παύση'})
  await paused.waitFor()
  await a.reload()
  await paused.waitFor()
  await click(host, 'resume')
  await cells(a, '5_8_')
  await click(a, 'key', 3)
  await click(a, 'key', 2)
  await click(a, 'guess')
  await a.locator('.round-face.sent').waitFor()
  assert.deepEqual((await entry(a)).cells, ['','','8',''])
  await a.reload()
  await a.locator('.round-face.sent').waitFor()
  assert.equal(await a.locator('#editor').count(), 0)
  await checkNotes(a)
  await b.keyboard.type('2583')
  await click(b, 'guess')
  await cells(a, '__8_')
  await checkNotes(a)

  // An intentional exit keeps the seat but clears this tab's private edits.
  await cells(b, '____')
  await click(b, 'key', 5)
  await click(b, 'pin', 0)
  await click(b, 'notes')
  await b.locator('[data-note-key="5"]').click()
  await click(b, 'close')
  assert.ok(await entry(b))
  await click(b, 'leave')
  await click(b, 'exit')
  await b.locator('[data-act=rejoin]').first().waitFor()
  assert.equal(await entry(b), null)
  await click(b, 'rejoin')
  await cells(b, '____')
  await click(b, 'notes')
  assert.equal(await b.locator('[data-note-key="5"]').getAttribute('aria-pressed'), 'false')
  await click(b, 'close')

  await click(a, 'pin', 2)
  await click(a, 'reset')
  await a.keyboard.type('5832')
  await click(a, 'guess')
  await b.keyboard.type('8523')
  await click(b, 'guess')
  for (const p of [host,a,b]) {
    await p.locator('.reveal').waitFor()
    assert.equal(await entry(p), null)
  }
  assert.deepEqual(errors, [])
  console.log('Passed refresh, pause, submitted draft, notes, per-game locks, step away, rejoin and cleanup')
} finally {
  await browser.close()
}
