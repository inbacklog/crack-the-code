// Chat settings and reactions across three real, isolated browser profiles.
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { createRequire } from 'node:module'

const { chromium, devices } = createRequire(import.meta.url)('playwright')
const options = { headless:true }
if (process.env.BROWSER_PATH) options.executablePath = process.env.BROWSER_PATH
else if (process.platform === 'win32' && !existsSync(chromium.executablePath())) options.channel = 'msedge'
const browser = await chromium.launch(options)
const errors = []
const events = new Map()
const click = (p, action) => p.locator('[data-act="'+action+'"]:visible').first().click()
const alert = p => p.locator('#top [data-act=whisper-alert]')
const badge = p => p.locator('#top .chat-unread')
const opts = p => p.locator('#modal[open] [data-chat-settings]').click()
const done = p => p.locator('[data-chat-done]').click()
const quiet = p => p.locator('[data-chat-dnd]')
const receipts = p => p.locator('[data-chat-receipts]')
const row = (p,text) => p.locator('#chat-log .chat-message').filter({hasText:text})
const send = async (p,text) => {
  await p.locator('#chat-input').fill(text)
  await p.locator('#chat-input').press('Enter')
  await row(p,text).waitFor()
}
async function seat(name, profile, room) {
  const p = await browser.newPage({ ...profile, deviceScaleFactor:1, reducedMotion:'reduce' })
  p.setDefaultTimeout(18000)
  events.set(p,[])
  p.on('pageerror', err => errors.push(name+' '+err.message))
  p.on('websocket', ws => ws.on('framereceived', ({payload}) => {
    const packet = JSON.parse(payload.toString())
    if (packet.op === 'chatEvent') events.get(p).push(packet.event)
  }))
  const url = new URL(process.env.BASE_URL || 'http://127.0.0.1:8000/')
  if (room) url.searchParams.set('room',room)
  await p.goto(url.href,{timeout:95000})
  await p.locator('#nick').fill(name)
  await click(p,room ? 'connect' : 'create')
  await p.locator('#room-code').waitFor({timeout:95000})
  return p
}
async function fit(p,label) {
  const overflow = await p.evaluate(async () => {
    await document.fonts.ready
    return Math.max(document.documentElement.scrollWidth - innerWidth,
      ...Array.from(document.querySelectorAll('#top,#modal[open],#room-chat,#chat-log,.chat-message,.chat-reactions'),
        el => el.scrollWidth-el.clientWidth))
  })
  assert.ok(overflow <= 1, label+' overflow '+overflow)
  if (process.env.SNAPSHOTS) await p.screenshot({path:'test-results/chat-extras-'+label+'.png'})
}
async function react(p,text,emoji,shot) {
  const message = row(p,text)
  await message.locator('[data-chat-react]').click()
  const picker = message.locator('.chat-reactions')
  assert.equal(await picker.locator('button').count(),6)
  if (shot) await fit(p,shot)
  await picker.locator('[data-chat-emoji="'+emoji+'"]').click()
  await message.locator('.chat-counts [aria-pressed=true]').filter({hasText:emoji}).waitFor()
}

try {
  const desktop = {viewport:{width:1180,height:840},locale:'en-GB'}
  const host = await seat('Alex',desktop)
  const code = (await host.locator('#room-code').innerText()).trim()
  const a = await seat('Πηνελόπη', {...devices['Pixel 5'], viewport:{width:320,height:680}, locale:'el-GR'},code)
  const b = await seat('Sky',desktop,code)
  const aId = await a.locator('.roster [data-act=avatar]').getAttribute('data-value')
  await click(a,'chat')
  await opts(a)
  assert.ok(!await receipts(a).isChecked())
  await quiet(a).selectOption('15')
  await fit(a,'quiet-el')
  await done(a)
  await click(a,'close')
  assert.ok(await a.locator('.quiet-moon').isVisible())
  await b.locator('[data-act=whisper][data-id="'+aId+'"]').click()
  await send(b,'Good luck!')
  await click(b,'chat')
  await send(b,'Hello everyone!')
  await badge(a).filter({hasText:'1'}).waitFor()
  assert.ok(await alert(a).isHidden())

  // Expiry after a background tab wakes up from sleep.
  await a.evaluate(() => {
    const now = Date.now
    try {
      Date.now = () => now() + 16 * 60_000
      document.dispatchEvent(new Event('visibilitychange'))
    } finally { Date.now = now }
  })
  await alert(a).waitFor()
  await alert(a).click()
  await row(a,'Good luck!').waitFor()
  await react(a,'Good luck!','🎉','picker-el')
  await click(b,'close')
  await b.locator('[data-act=whisper][data-id="'+aId+'"]').click()
  await row(b,'Good luck!').locator('.chat-counts').filter({hasText:'🎉 1'}).waitFor()
  assert.deepEqual(events.get(b).map(e => e.type),['reaction'])
  assert.deepEqual(events.get(host),[])
  await opts(a)
  await receipts(a).check()
  await quiet(a).selectOption('30')
  await a.locator('[data-chat-resume]').click()
  assert.equal(await quiet(a).inputValue(),'off')
  await done(a)
  await send(b,'Team up?')
  await row(b,'Team up?').locator('.chat-read').filter({hasText:'Read'}).waitFor()
  await react(a,'Team up?','🔥')
  await react(a,'Team up?','🤝')
  await row(b,'Team up?').locator('.chat-counts').filter({hasText:'🤝 1'}).waitFor()
  await fit(b,'receipts-en')
  await fit(a,'reaction-el')
  await row(a,'Team up?').locator('.chat-counts [aria-pressed=true]').click()
  await row(b,'Team up?').locator('.chat-counts button').waitFor({state:'detached'})
  assert.deepEqual(events.get(host),[])

  await click(a,'chat')
  await click(b,'chat')
  await click(host,'chat')
  await react(a,'Hello everyone!','👏')
  await react(b,'Hello everyone!','👏')
  await row(host,'Hello everyone!').locator('.chat-counts').filter({hasText:'👏 2'}).waitFor()
  assert.deepEqual(events.get(host).map(e => e.type),['reaction','reaction'])
  await fit(host,'room-en')
  await opts(a)
  await quiet(a).selectOption('leave')
  await done(a)
  await click(a,'close')
  await a.reload({timeout:95000})
  await a.locator('#room-code').waitFor({timeout:95000})
  await click(a,'chat')
  await opts(a)
  assert.ok(await receipts(a).isChecked())
  assert.equal(await quiet(a).inputValue(),'leave')
  await receipts(a).uncheck()
  await done(a)
  await click(a,'close')
  await click(a,'leave')
  await click(a,'exit')
  await click(a,'create')
  await a.locator('#room-code').waitFor({timeout:95000})
  await click(a,'chat')
  await opts(a)
  assert.ok(!await receipts(a).isChecked())
  assert.equal(await quiet(a).inputValue(),'off')
  assert.deepEqual(errors,[])
  console.log('Passed opt-in read receipts, quiet times and expiry, private/public reactions, mobile and desktop')
} finally {
  await browser.close()
}
