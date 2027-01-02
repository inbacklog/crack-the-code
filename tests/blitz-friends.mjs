// Play in two independent profiles. Only the original player's keyboard
// and the final reveal supply answers for the invited friend.
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { createRequire } from 'node:module'

const { chromium, devices } = createRequire(import.meta.url)('playwright')
const options = { headless: true }
if (process.env.BROWSER_PATH) options.executablePath = process.env.BROWSER_PATH
else if (process.platform === 'win32' && !existsSync(chromium.executablePath())) options.channel = 'msedge'
const browser = await chromium.launch(options)
const base = new URL(process.env.BASE_URL || 'http://127.0.0.1:8073/')
const errors = []
const isChallenge = req => req.method() === 'POST' && new URL(req.url()).pathname === '/challenge'
const click = (p, action) => p.locator(`[data-act="${action}"]:visible`).first().click()
const keys = p => p.locator('.pad .key').evaluateAll(nodes => nodes.map(n => n.dataset.value))
const score = async p => Number(await p.locator('#blitz-score').innerText())

async function tab(profile) {
  const p = await browser.newPage({ ...profile, reducedMotion: 'reduce', deviceScaleFactor: 1 })
  p.setDefaultTimeout(18000)
  p.on('pageerror', err => errors.push(err.message))
  p.on('websocket', () => errors.push('Blitz opened a WebSocket'))
  p.calls = []
  p.on('response', r => {
    if (!isChallenge(r.request())) return
    const action = r.request().postDataJSON().action
    p.calls.push(r.json().then(data => ({action, data}), () => ({action, data:{error:'Invalid JSON'}})))
  })
  return p
}

async function shot(p, label) {
  const overflow = await p.evaluate(async () => {
    await document.fonts.ready
    return Math.max(document.documentElement.scrollWidth - innerWidth,
      ...Array.from(document.querySelectorAll('#modal[open], #blitz-result, #editor'), el => el.scrollWidth-el.clientWidth))
  })
  assert.ok(overflow <= 1, label + ' has horizontal overflow')
  if (process.env.SNAPSHOTS) await p.screenshot({
    path: 'test-results/blitz-friends-' + label + '.png', fullPage: true, scale: 'css',
    mask: [p.locator('.reveal .slot, #history .record, .challenge-share input')],
  })
}

async function turn(p, action, send, ready) {
  const mark = p.calls.length
  await send()
  await ready.waitFor({timeout:95000})
  const calls = await Promise.all(p.calls.slice(mark))
  const packet = calls.find(c => action ? c.action === action : c.data.view)?.data
  assert.ok(packet && !packet.error, 'Missing response for ' + (action || 'reload'))
  return packet
}

async function enter(p, order) {
  for (const key of order) await p.locator(`.pad .key[data-value="${key}"]`).click()
}

function* orders(values) {
  if (!values.length) yield []
  for (const key of values) {
    for (const rest of orders(values.filter(k => k !== key))) yield [key, ...rest]
  }
}

async function invite(p, label) {
  const box = p.locator('.challenge-share input')
  await click(p, 'blitz-invite')
  await box.waitFor({timeout:95000})
  const url = new URL(await box.inputValue())
  assert.equal(url.origin + url.pathname, base.origin + base.pathname)
  assert.match(url.search, /^\?blitz=[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/)
  assert.equal(url.hash, '')
  await shot(p, label)
  await click(p, 'close')
  return url
}

try {
  const host = await tab({ viewport: {width:1200,height:840}, locale:'en-GB' })
  const guest = await tab({ ...devices['Pixel 5'], viewport:{width:320,height:680}, locale:'el-GR' })
  await host.goto(base.href)
  await click(host, 'solo')
  await click(host, 'blitz')
  await click(host, 'blitz-start')
  const puzzles = []
  for (let n = 0; n < 2; n++) {
    const set = await keys(host)
    assert.equal(set.length, n + 2)
    for (const answer of orders(set)) {
      await enter(host, answer)
      await click(host, 'guess')
      if (await score(host) === n + 1) {
        puzzles.push({set,answer})
        break
      }
    }
    assert.equal(puzzles.length, n + 1)
  }
  const set = await keys(host)
  await click(host, 'blitz-exit')
  await click(host, 'blitz-end')
  await host.locator('#blitz-result').waitFor()
  const answer = await host.locator('.reveal .slot').allTextContents()
  assert.equal(answer.length, 3)
  puzzles.push({set,answer})
  assert.equal(host.calls.length, 0, 'Initial Blitz must work locally')
  const url = await invite(host, 'invite-en')
  const id = url.searchParams.get('blitz')
  // An independent participant lets the full server minute expire, including
  // a brief offline period. Keep the fast path for routine development.
  let timed
  if (process.env.EXTENDED) {
    timed = await tab({viewport:{width:1024,height:768},locale:'en-GB'})
    await timed.goto(url.href)
    await click(timed,'blitz-start')
    await timed.locator('#blitz-clock').waitFor()
    await timed.context().setOffline(true)
    await timed.locator('#duel-offline').waitFor()
    await timed.context().setOffline(false)
    await timed.locator('#duel-offline').waitFor({state:'hidden'})
  }
  const [created] = await Promise.all(host.calls)
  assert.equal(created.action, 'blitzCreate')
  assert.equal(created.data.id, id)

  const info = await turn(guest, 'blitzInfo', () => guest.goto(url.href), guest.locator('#blitz-target'))
  assert.equal(info.target, 2)
  assert.ok(!info.view && !info.token && !info.secret, 'Invitation preview must not start or expose a play session')
  assert.match(await guest.locator('#blitz-target').innerText(), /\b2\b/)
  assert.equal(await guest.locator('#editor, #blitz-clock').count(), 0)
  assert.equal(guest.calls.length, 1, 'Visiting the invitation must not start a timed run')
  await shot(guest, 'intro-el')
  const opening = await turn(guest, 'blitzStart', () => click(guest,'blitz-start'), guest.locator('#editor'))
  assert.ok(opening.token && opening.id === id && opening.target === 2)
  assert.equal(opening.score, 0)
  assert.ok(opening.remaining > 0 && opening.remaining <= 60000)

  for (const [n, puzzle] of puzzles.entries()) {
    assert.deepEqual(await keys(guest), puzzle.set)
    await enter(guest, puzzle.answer)
    const solved = await turn(guest, 'blitzGuess', () => click(guest,'guess'),
      guest.locator('#blitz-score').filter({hasText:String(n+1)}))
    assert.equal(solved.score, n+1)
    assert.equal(solved.attempts, n+1)
    assert.equal(await score(guest), n+1)
    if (n === 0) {
      await guest.waitForFunction(() => document.querySelector('#blitz-clock')?.innerText.startsWith('00:'))
      const resumed = await turn(guest, null, () => guest.reload(), guest.locator('#editor'))
      assert.ok(resumed.token === opening.token, 'Reload replaced the active play token')
      assert.ok(resumed.remaining > 0 && resumed.remaining < solved.remaining, 'Reload reset the clock')
      assert.equal(resumed.score, 1)
      assert.equal(await score(guest), 1)
      await shot(guest, 'resumed-el')
    }
  }
  await click(guest,'blitz-exit')
  const verdict = guest.locator('#blitz-verdict')
  const ended = await turn(guest, 'blitzEnd', () => click(guest,'blitz-end'), verdict)
  assert.ok(ended.early && ended.score === 3 && ended.target === 2)
  assert.ok(await guest.locator('.hidden-prize').isVisible())
  const message = await verdict.innerText()
  assert.match(message, /[Α-Ωα-ω]/)
  await shot(guest, 'verdict-el')
  const final = await turn(guest, null, () => guest.reload(), verdict)
  assert.ok(final.token === opening.token && final.score === 3 && final.view.phase === 'ended')
  assert.equal(await verdict.innerText(), message)
  assert.equal(await guest.locator('#editor').count(), 0)
  await invite(guest, 'reshare-el')
  if (timed) {
    await timed.locator('#blitz-verdict').waitFor({timeout:75000})
    assert.match(await timed.locator('#blitz-verdict').innerText(),/friend won/)
    const finished = (await Promise.all(timed.calls)).at(-1).data
    assert.equal(finished.score,0)
    assert.equal(finished.early,false)
    assert.equal(finished.remaining,0)
    assert.equal(finished.view.phase,'ended')
    console.log('Passed real server deadline, independent friend attempt and connectivity notice')
  }
  for (const {data} of await Promise.all([...host.calls, ...guest.calls])) {
    assert.ok(!data.error)
    if (data.view?.phase === 'playing') {
      assert.ok(data.view.secret === null && !data.secret && !data.secrets, 'Secret was included during active Blitz')
    }
  }
  assert.deepEqual(errors, [])
  console.log('Passed Blitz invitation, identical puzzles, timed resume, win, final reload and guest sharing')
} finally {
  await browser.close()
}
