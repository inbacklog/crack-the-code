// Three independent online sessions, two phone sizes and both languages.
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { createRequire } from 'node:module'

const { chromium, devices } = createRequire(import.meta.url)('playwright')
const options = { headless: true }
if (process.env.BROWSER_PATH) options.executablePath = process.env.BROWSER_PATH
else if (process.platform === 'win32' && !existsSync(chromium.executablePath())) options.channel = 'msedge'
const browser = await chromium.launch(options)
const errors = []
const click = (p, action, value) => {
  const match = value == null ? '' : '[data-value="' + value + '"]'
  return p.locator('[data-act="' + action + '"]' + match + ':visible').first().click()
}
async function keys(p, code) {
  for (const c of code) await click(p, 'key', c)
}
async function cells(p, expected) {
  const values = await p.locator('#input [data-act="slot"]').allTextContents()
  assert.deepEqual(values, expected.split('').map(c => c === '_' ? '' : c))
}
async function seat(name, profile, room) {
  const page = await browser.newPage({ ...profile, deviceScaleFactor: 1, reducedMotion: 'reduce' })
  page.on('pageerror', err => errors.push(name + ': ' + err.message))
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
  const overflow = await page.evaluate(() => Math.max(
    document.documentElement.scrollWidth - innerWidth,
    ...Array.from(document.querySelectorAll('#modal[open], #chat-log, #round-progress, #input'),
      el => el.scrollWidth - el.clientWidth),
  ))
  assert.ok(overflow <= 1, name + ' overflows by ' + overflow + 'px')
  if (process.env.SNAPSHOTS === '1') await page.screenshot({ path: 'test-results/rounds-' + name + '.png', fullPage: true })
}
async function waiting(p, text) {
  const panel = p.locator('#round-progress').filter({ hasText: text })
  await panel.waitFor()
  assert.equal(await panel.locator('.round-face').count(), 2)
  assert.equal(await panel.locator('.round-face.sent').count(), 1)
  assert.equal(await panel.locator('.round-face.sent bdi').textContent(), 'Ελένη')
  assert.equal(await panel.locator('.round-face:not(.sent) bdi').textContent(), 'Ray')
  assert.equal(await p.locator('.reveal').count(), 0)
}
async function read(p, sender, text) {
  await p.locator('.chat-unread').filter({ hasText: /^1$/ }).waitFor()
  assert.equal(await p.locator('#room-chat').isVisible(), false)
  assert.equal(await p.locator('.chat-unread').evaluate(el => getComputedStyle(el).backgroundColor), 'rgb(207, 22, 58)')
  await click(p, 'chat')
  assert.equal(await p.locator('.chat-trigger').getAttribute('aria-expanded'), 'true')
  const row = p.locator('#chat-log .chat-message').filter({ hasText: text })
  await row.waitFor()
  assert.equal(await row.locator('bdi').innerText(), sender)
  assert.equal(await row.locator('.chat-bubble > span').textContent(), text)
  assert.equal(await p.locator('.chat-unread').textContent(), '')
}

try {
  const host = await seat('Alex', { locale: 'en-US', viewport: { width: 1280, height: 800 } })
  const code = (await host.locator('#room-code').innerText()).trim()
  const a = await seat('Ελένη', { ...devices['iPhone 13'], locale: 'el-GR' }, code)
  const b = await seat('Ray', { ...devices['Pixel 5'], viewport: { width: 360, height: 740 }, locale: 'en-US' }, code)
  await click(host, 'rules')
  for (const [key, value] of Object.entries({
    mode: 'round', target: '3', difficulty: 'easy', visibility: 'semi', rotation: 'next', gameTime: '0', roundTime: '0',
  })) assert.equal(await host.locator('[name="rule-' + key + '"]').inputValue(), value, key)
  await click(host, 'close')

  const greeting = 'Καλή τύχη <b>team</b> 🦊'
  await click(host, 'chat')
  assert.ok(await host.locator('#chat-send').isDisabled())
  await host.locator('#chat-input').fill(greeting)
  await host.locator('#chat-send').click()
  await host.locator('#chat-log .chat-message.mine').waitFor()
  assert.equal(await host.locator('#chat-input').inputValue(), '')
  await click(host, 'close')
  for (const p of [a, b]) {
    await read(p, 'Alex', greeting)
    assert.equal(await p.locator('#chat-log b').count(), 0)
    await click(p, 'chat')
    assert.equal(await p.locator('.chat-trigger').getAttribute('aria-expanded'), 'false')
    assert.ok(await p.locator('#room-chat').isHidden())
  }

  await click(host, 'prepare')
  await click(host, 'slot', 3)
  await keys(host, '2')
  await cells(host, '___2')
  await keys(host, '583')
  await cells(host, '5832')
  await click(host, 'start')
  for (const p of [a, b]) {
    await p.locator('#editor').waitFor()
    assert.equal(await p.locator('#round-progress .round-face.sent').count(), 0)
  }
  await click(a, 'slot', 1)
  await keys(a, '8')
  await click(a, 'pin', 1)
  await cells(a, '_8__')
  await click(a, 'slot', 3)
  await keys(a, '3')
  await keys(a, '25')
  await cells(a, '2853')
  await click(a, 'slot', 2)
  await click(a, 'erase')
  await cells(a, '28_3')
  assert.ok(await a.locator('#submit').isDisabled())
  await click(a, 'slot', 0)
  await keys(a, '52')
  await cells(a, '5823')
  await snap(a, 'positions-el')
  await click(b, 'slot', 3)
  await keys(b, '5')
  await click(a, 'guess')
  await waiting(a, 'Αναμονή για 1 από 2')
  await waiting(b, 'Waiting for 1 of 2')
  await waiting(host, 'Waiting for 1 of 2')
  await cells(b, '___5')
  assert.equal(await a.locator('#editor').count(), 0)
  assert.equal(await b.locator('#history .record').count(), 0)
  await snap(a, 'waiting-el')
  await snap(b, 'pending-en')

  const reply = 'Έτοιμη! ' + '🎉'.repeat(12)
  await click(a, 'chat')
  await a.locator('#chat-input').fill(reply)
  await a.locator('#chat-input').press('Enter')
  await a.locator('#chat-log .chat-message.mine').waitFor()
  await click(a, 'close')
  await read(b, 'Ελένη', reply)
  assert.equal(await b.locator('#chat-log .chat-message').count(), 2)
  await b.locator('#chat-input').pressSequentially('2385')
  await b.locator('#chat-input').press('Backspace')
  assert.equal(await b.locator('#chat-input').inputValue(), '238')
  await snap(b, 'chat-en')
  await click(b, 'chat')
  assert.ok(await b.locator('#room-chat').isHidden())
  await click(a, 'chat')
  for (const msg of ['Καλή τύχη!', 'Πάμε!']) {
    await a.locator('#chat-input').fill(msg)
    await a.locator('#chat-send').click()
    await a.locator('.chat-message.mine').filter({ hasText: msg }).waitFor()
  }
  await click(a, 'chat')
  await b.locator('.chat-unread').filter({ hasText: /^2$/ }).waitFor()
  assert.equal(await b.locator('#room-chat').isVisible(), false)
  await snap(b, 'unread-en')
  await click(b, 'chat')
  assert.equal(await b.locator('.chat-unread').textContent(), '')
  assert.equal(await b.locator('#chat-input').inputValue(), '238')
  await b.keyboard.press('Escape')
  assert.equal(await b.locator('#room-chat').isVisible(), false)
  await cells(b, '___5')
  await keys(b, '238')
  await click(b, 'guess')
  for (const [p, result] of [[a, '2/4'], [b, '0/4']]) {
    await p.locator('.last-score strong').filter({ hasText: result }).waitFor()
    assert.equal(await p.locator('#round-progress .round-face.sent').count(), 0)
  }
  await cells(a, '_8__')
  assert.equal(await a.locator('#input .tile.pinned [data-act=slot]').innerText(), '8')
  await click(a, 'retry')
  await cells(a, '5823')
  await click(a, 'reset')
  await cells(a, '_8__')
  await a.evaluate(() => {
    const clipboardData = new DataTransfer()
    clipboardData.setData('text/plain', '2385')
    document.dispatchEvent(new ClipboardEvent('paste', { clipboardData, cancelable: true }))
  })
  await cells(a, '_8__')
  await click(a, 'pin', 1)
  await click(a, 'slot', 1)
  await click(a, 'erase')
  await cells(a, '____')
  // Erasing an individual box keeps the cursor there for a replacement.
  assert.equal(await a.locator('#input .cursor').getAttribute('data-value'), '1')
  await click(a, 'slot', 0)
  await keys(a, '5832')
  await cells(a, '5832')
  await click(a, 'guess')
  await waiting(b, 'Waiting for 1 of 2')
  await keys(b, '5832')
  await click(b, 'guess')
  for (const p of [host, a, b]) {
    const title = p.locator('.reveal h2').first()
    await title.waitFor()
    assert.match(await title.innerText(), /Ελένη, Ray!/)
    assert.equal(await p.locator('#round-progress').count(), 0)
  }
  await snap(a, 'tie-el')
  await click(host, 'rematch')
  await a.locator('#editor').waitFor()
  await cells(a, '____')
  assert.equal(await a.locator('#input .pinned').count(), 0)
  await click(a, 'chat')
  assert.equal(await a.locator('#chat-log .chat-message').count(), 4)
  await click(a, 'close')
  await click(a, 'leave')
  await click(a, 'exit')
  await click(a, 'create')
  await a.locator('#room-code').waitFor()
  await click(a, 'chat')
  assert.equal(await a.locator('#chat-log .chat-message').count(), 0)
  assert.deepEqual(errors, [])
  console.log('Passed default rounds, waiting avatars, private edits, persistent locks, chat, mobile layouts and a shared win')
} finally {
  await browser.close()
}
