// Isolated profiles. Never print a PIN or capture one in a screenshot.
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { createRequire } from 'node:module'

const { chromium, devices } = createRequire(import.meta.url)('playwright')
const options = { headless: true }
if (process.env.BROWSER_PATH) options.executablePath = process.env.BROWSER_PATH
else if (process.platform === 'win32' && !existsSync(chromium.executablePath())) options.channel = 'msedge'
const browser = await chromium.launch(options)
const base = process.env.BASE_URL || 'http://127.0.0.1:8000/'
const errors = []
const desktop = {viewport:{width:1160,height:840},locale:'en-GB'}
const phone = {...devices['Pixel 5'], viewport:{width:320,height:680},locale:'el-GR'}
const click = (p, action) => p.locator('[data-act="' + action + '"]:visible').first().click()
async function screen(p, label) {
  const overflow = await p.evaluate(async () => {
    await document.fonts.ready
    return Math.max(document.documentElement.scrollWidth - innerWidth,
      ...Array.from(document.querySelectorAll('#modal[open],.pin-panel,.cheers,.reveal'),
        el => el.scrollWidth - el.clientWidth))
  })
  assert.ok(overflow <= 1, label + ' has horizontal overflow')
  if (process.env.SNAPSHOTS) await p.screenshot({
    path:'test-results/transfer-' + label + '.png',
    mask:[p.locator('#pin-secret, #recover-pin')], fullPage:label === 'cheers',
  })
}
async function tab(profile, url = base) {
  const p = await browser.newPage({...profile,deviceScaleFactor:1,reducedMotion:'reduce'})
  p.setDefaultTimeout(18000)
  p.on('pageerror', err => errors.push(err.message))
  p.on('websocket', ws => ws.on('framereceived', ({payload}) => {
    const packet = JSON.parse(payload.toString())
    if (packet.op === 'view') {
      p.latest = packet.view
      if (p.latest.phase === 'playing' && p.latest.me !== p.latest.dealer && p.latest.secret !== null) {
        errors.push('Secret leaked to contestant')
      }
      if ('recovery' in p.latest || p.latest.players.some(player => 'recovery' in player)) errors.push('PIN leak')
    } else if (packet.op === 'cheer') p.cheerCount = (p.cheerCount || 0) + 1
  }))
  await p.goto(url, {timeout:95000})
  return p
}
async function play(p, guess, action = 'guess') {
  await p.locator('#editor').waitFor()
  await p.keyboard.type(guess)
  await click(p,action)
}
async function transfer(p, pin) {
  await p.locator('#nick').fill('Νίκη')
  await click(p,'use-pin')
  await p.locator('#recover-pin').fill(pin)
  await screen(p,'recover')
  await click(p,'recover')
}

try {
  const dealer = await tab(desktop)
  await dealer.locator('#nick').fill('Alex')
  await click(dealer,'create')
  await dealer.locator('#room-code').waitFor({timeout:95000})
  const url = dealer.url()
  const a = await tab(phone,url)
  const b = await tab(desktop,url)
  for (const [p,name] of [[a,'Νίκη'],[b,'Chris']]) {
    await p.locator('#nick').fill(name)
    await click(p,'connect')
    await p.locator('#room-code').waitFor()
  }
  await dealer.locator('.roster .person').nth(2).waitFor()
  await click(dealer,'lock')
  await dealer.locator('[data-act=lock][aria-pressed=true]').waitFor()
  await click(dealer,'prepare')
  await play(dealer,'5832','start')
  await play(a,'5832')
  await a.locator('.round-face.sent').waitFor()
  const id = a.latest.me
  await click(a,'preferences')
  await click(a,'pin-panel')
  await click(a,'issue-pin')
  const pin = (await a.locator('#pin-secret').innerText()).replace(/\s/g,'')
  assert.ok(/^\d{8}$/.test(pin))
  await screen(a,'pin')
  assert.equal(await a.evaluate(code => [sessionStorage,localStorage].some(storage =>
    Object.values(storage).some(value => value.includes('"pin":"' + code + '"'))),pin),false)
  assert.equal(a.url(),url)
  await click(a,'close')
  assert.equal(await a.locator('#pin-secret').count(),0)
  const moved = await tab(phone,url)
  await transfer(moved,pin)
  await moved.locator('.round-face.sent').waitFor()
  await a.locator('#toast.visible').filter({hasText:'μεταφέρθηκε'}).waitFor()
  assert.equal(await a.locator('[data-act=rejoin]').count(),0)
  assert.equal(moved.latest.me,id)
  assert.equal(moved.latest.locked,true)
  assert.equal(moved.latest.players.find(p => p.id === id).submitted,true)
  assert.equal(await moved.locator('#editor').count(),0)
  assert.equal(moved.url(),url)
  const other = await tab(desktop,url)
  await transfer(other,pin)
  await other.locator('#toast.visible').filter({hasText:'PIN'}).waitFor()
  assert.equal(other.latest,undefined)
  await play(b,'5832')
  await moved.locator('.reveal').waitFor()
  assert.equal(moved.latest.players.find(p => p.id === id).points,1)
  await screen(moved,'cheers')
  await dealer.locator('#cheer-for').selectOption({label:'Νίκη'})
  await click(dealer,'cheer')
  await moved.locator('.burst.personal').filter({hasText:'Alex'}).waitFor()
  assert.deepEqual([dealer.cheerCount,moved.cheerCount,b.cheerCount || 0],[1,1,0])
  assert.deepEqual(errors,[])
  console.log('Passed private PIN transfer, old seat revocation, locked room, sealed guess and private cheers to a joint winner')
} finally {
  await browser.close()
}
