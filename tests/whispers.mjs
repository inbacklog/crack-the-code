// Test a private conversation between two players while a third browser hosts.
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { createRequire } from 'node:module'

const { chromium, devices } = createRequire(import.meta.url)('playwright')
const options = { headless: true }
if (process.env.BROWSER_PATH) options.executablePath = process.env.BROWSER_PATH
else if (process.platform === 'win32' && !existsSync(chromium.executablePath())) options.channel = 'msedge'
const browser = await chromium.launch(options)
const errors = [], hostMessages = []
const sockets = new WeakMap()
const click = (p, action) => p.locator('[data-act="' + action + '"]:visible').first().click()
const alert = p => p.locator('#top [data-act=whisper-alert]')
const badge = p => p.locator('#top .chat-unread')
const input = p => p.locator('#chat-input')
const avatar = (p, peer) => p.locator('[data-act=whisper][data-id="' + peer + '"]:visible').first()
const thread = (p, peer) => p.locator('#modal[open] #room-chat[data-peer="' + peer + '"]')
const row = (p, text) => p.locator('#chat-log .chat-message').filter({ hasText: text })

async function seat(name, profile, room) {
  const p = await browser.newPage({ ...profile, deviceScaleFactor:1, reducedMotion:'reduce' })
  p.setDefaultTimeout(18000)
  p.on('pageerror', err => errors.push(name + ' ' + err.message))
  p.on('websocket', ws => {
    sockets.set(p, ws)
    if (!room) ws.on('framereceived', ({payload}) => {
      // Check the host's network traffic as well as what gets rendered.
      const packet = JSON.parse(payload.toString())
      if (packet.message?.text) hostMessages.push(packet.message.text)
      if (packet.message?.to || payload.toString().includes('private-test-')) errors.push('Host received a whisper')
    })
  })
  const url = new URL(process.env.BASE_URL || 'http://127.0.0.1:8000/')
  if (room) url.searchParams.set('room', room)
  await p.goto(url.href, {timeout:95000})
  await p.locator('#nick').fill(name)
  await click(p, room ? 'connect' : 'create')
  await p.locator('#room-code').waitFor({timeout:95000})
  assert.equal(await p.locator('html').getAttribute('lang'),profile.locale.split('-')[0])
  return p
}

async function fit(p, label) {
  const overflow = await p.evaluate(async () => {
    await document.fonts.ready
    return Math.max(document.documentElement.scrollWidth - innerWidth,
      ...Array.from(document.querySelectorAll('#top, #modal[open], #modal[open] #room-chat, #modal[open] #chat-log'),
        el => el.scrollWidth - el.clientWidth))
  })
  assert.ok(overflow <= 1, label + ' overflow ' + overflow)
  if (process.env.SNAPSHOTS) await p.screenshot({path:'test-results/whisper-' + label + '.png'})
}

async function configure(all, from, to) {
  const [host] = all
  await click(host, 'rules')
  const choice = host.locator('[name=rule-whispers]')
  assert.equal(await choice.inputValue(), from)
  await choice.selectOption(to)
  await host.locator('[name=rule-rotation]').selectOption('stay')
  const updates = all.map(p => sockets.get(p).waitForEvent('framereceived', ({payload}) => {
    const packet = JSON.parse(payload.toString())
    return packet.op === 'view' && packet.view.settings.whispers === to && packet.view.settings.rotation === 'stay'
  }))
  await host.locator('#rules [type=submit]').click()
  await Promise.all(updates)
}

async function privateChat(p, peer) {
  await avatar(p, peer).click()
  await thread(p, peer).waitFor()
  assert.ok(await input(p).isEnabled())
}

async function send(p, text) {
  await input(p).fill(text)
  await input(p).press('Enter')
  await row(p, text).waitFor()
  assert.equal(await input(p).inputValue(), '')
}

async function read(p, peer, text, label) {
  await alert(p).waitFor()
  assert.ok(await p.locator('#room-chat').isHidden())
  assert.ok(!(await p.locator('#top').innerText()).includes(text))
  assert.equal(await badge(p).textContent(), '')
  await p.evaluate(() => scrollTo(0, 0))
  await fit(p, 'alert-' + label)
  await alert(p).click()
  await thread(p, peer).waitFor()
  await row(p, text).waitFor()
  assert.ok(await alert(p).isHidden())
  await fit(p, 'thread-' + label)
}

async function restricted(p, peer) {
  const button = avatar(p, peer)
  if (await button.isHidden() || await button.isDisabled()) return
  await button.click()
  if (await thread(p, peer).isVisible()) {
    assert.ok(await input(p).isDisabled())
    await click(p, 'close')
  }
}

async function start(host, players) {
  await click(host, 'prepare')
  await host.keyboard.type('5832')
  await click(host, 'start')
  for (const p of players) await p.locator('#editor .pad .key').first().waitFor()
}

async function end(host, players) {
  await click(host, 'finish')
  await click(host, 'end')
  for (const p of players) await p.locator('.reveal').first().waitFor()
}

try {
  const desktop = {viewport:{width:1200,height:840}, locale:'en-GB'}
  const host = await seat('Alex', desktop)
  const room = (await host.locator('#room-code').textContent()).trim()
  const a = await seat('Ελένη', {...devices['Pixel 5'], viewport:{width:320,height:680}, locale:'el-GR'}, room)
  const b = await seat('Sky', desktop, room)
  const c = await seat('Pip', {viewport:{width:375,height:720}, locale:'en-GB'}, room)
  const all = [host,a,b,c]
  const id = p => p.locator('.roster [data-act=avatar]').getAttribute('data-value')
  const [aId, bId] = await Promise.all([id(a),id(b)])
  const cId = await id(c)
  assert.ok(aId && bId && aId !== bId)
  for (const p of all) assert.ok(await alert(p).isHidden())

  await configure(all, 'always', 'off')
  await restricted(a, bId)
  await configure(all, 'off', 'always')
  await click(a, 'chat')
  await input(a).fill('Δημόσιο προσχέδιο')
  await click(a, 'close')
  await privateChat(a, bId)
  assert.equal(await input(a).inputValue(), '')
  await input(a).fill('Ιδιωτικό προσχέδιο')
  await click(a, 'chat')
  assert.equal(await input(a).inputValue(), 'Δημόσιο προσχέδιο')
  await click(a, 'close')
  await privateChat(a, bId)
  assert.equal(await input(a).inputValue(), 'Ιδιωτικό προσχέδιο')
  const hello = 'private-test-1 <em>Συμμαχία;</em> 🤫'
  await send(a, hello)
  await click(a, 'close')
  await read(b, aId, hello, 'desktop-en')
  assert.equal(await row(b,hello).locator('em').count(),0)

  const quick = b.locator('[data-whisper-quick]')
  assert.ok(await quick.count() >= 3)
  await quick.first().click()
  const reply = await input(b).inputValue()
  assert.ok(reply.trim())
  await b.locator('#chat-send').click()
  await row(b, reply).waitFor()
  await read(a, bId, reply, 'phone-el')
  await a.locator('[data-whisper-mute]').click()
  await click(a, 'close')
  const muted = 'private-test-muted'
  await send(b, muted)
  await click(b, 'chat')
  const publicText = 'Good luck, everyone!'
  // The next public delivery also proves the muted message has been processed.
  await send(b, publicText)
  await click(b, 'close')
  for (const p of [host, a]) {
    await badge(p).filter({hasText:/^1$/}).waitFor()
    assert.ok(await alert(p).isHidden())
    await click(p, 'chat')
    assert.equal(await p.locator('#chat-log .chat-message').count(), 1)
    await row(p, publicText).waitFor()
    await click(p, 'close')
  }
  await privateChat(a, bId)
  await a.locator('[data-whisper-mute]').click()
  assert.equal(await row(a, muted).count(),0)
  assert.equal(await row(a, publicText).count(),0)
  await click(a, 'close')

  await start(host, [a,b])
  await a.locator('.pad .key[data-value="5"]').click()
  await privateChat(b, aId)
  const live = 'private-test-game'
  await send(b, live)
  await click(b, 'close')
  await read(a, bId, live, 'playing-el')
  await input(a).pressSequentially('832')
  await click(a, 'close')
  assert.equal((await a.locator('#input [data-act=slot]').allTextContents()).join(''), '5')
  await end(host, [a,b])
  await click(host, 'again')
  await host.locator('#room-code').waitFor()
  await configure(all, 'always', 'between')
  await start(host, [a,b])
  await restricted(a, bId)
  await end(host, [a,b])
  await privateChat(b, aId)
  const after = 'private-test-after'
  await send(b, after)
  await read(a, bId, after, 'ended-el')
  // Reload preserves the game seat, never private content, drafts or unread alerts.
  for (const p of [a,b]) assert.ok(await p.evaluate(() =>
    !JSON.stringify([localStorage,sessionStorage]).includes('private-test-')))
  await a.reload({timeout:95000})
  await a.locator('.reveal').first().waitFor()
  assert.ok(await alert(a).isHidden())
  await privateChat(a, bId)
  assert.equal(await a.locator('#chat-log .chat-message').count(),0)
  assert.equal(await input(a).inputValue(),'')
  await click(a,'close')
  // Two private senders and room chat all have unread messages at once.
  await click(c,'chat')
  await c.locator('[data-whisper-picker]').selectOption(aId)
  await thread(c,aId).waitFor()
  await send(c,'private-test-from-Pip')
  await send(b,'private-test-from-Sky')
  await click(host,'chat')
  await send(host,'Everyone gets this')
  await badge(a).filter({hasText:/^1$/}).waitFor()
  await alert(a).waitFor()
  await fit(a,'both-el')
  const seen = new Set()
  for (let i=0; i<2; i++) {
    await alert(a).click()
    const active = await a.locator('#modal[open] #room-chat').getAttribute('data-peer')
    seen.add(active)
    assert.equal(await a.locator('#chat-log .chat-message').count(),1)
    await row(a,active===cId ? 'private-test-from-Pip' : 'private-test-from-Sky').waitFor()
    assert.equal(await badge(a).textContent(),'1')
  }
  assert.deepEqual(seen,new Set([bId,cId]))
  assert.ok(await alert(a).isHidden())
  await click(a,'chat')
  assert.equal(await a.locator('#chat-log .chat-message').count(),1)
  assert.equal(await badge(a).textContent(),'')
  assert.deepEqual(hostMessages, [publicText,'Everyone gets this'])
  assert.deepEqual(errors, [])
  console.log('Passed private chat, host exclusion, drafts, quick replies, mute, alerts, room rules and both layouts')
} finally {
  await browser.close()
}
