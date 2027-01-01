// Real WebSocket seats, a closed mobile tab and an independent guest joining
// between guesses. Run against the local server or set BASE_URL to Pages.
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
const desktop = { viewport: {width:1180, height:800}, locale:'en-GB' }
const phone = { ...devices['iPhone 13'], locale:'el-GR' }
const compact = { ...devices['Pixel 5'], viewport:{width:320,height:680}, locale:'en-GB' }
const actor = (seat, id = seat.view.me) => seat.view.players.find(p => p.id === id)
const click = (seat, action) => seat.page.locator(`[data-act="${action}"]:visible`).first().click()

async function until(seat, test, reason) {
  const end = Date.now() + 20000
  while (!seat.view || !test(seat.view)) {
    if (Date.now() > end) assert.fail(seat.name + ' · ' + reason)
    await sleep(30)
  }
}

async function fit({ page }, name) {
  const overflow = await page.evaluate(async () => {
    await document.fonts.ready
    return Math.max(document.documentElement.scrollWidth - innerWidth,
      ...Array.from(document.querySelectorAll('#waiting-room, [data-act=rejoin], #editor'),
        node => node.scrollWidth - node.clientWidth))
  })
  assert.ok(overflow <= 1, name + ' overflow ' + overflow)
  if (process.env.SNAPSHOTS) await page.screenshot({path:'test-results/reentry-' + name + '.png',fullPage:true})
}

async function enter(name, profile, invitation, previousContext) {
  // Keep the browser context alive when its only tab is closed.
  const context = previousContext || await browser.newContext({ ...profile, reducedMotion:'reduce', deviceScaleFactor:1 })
  const page = await context.newPage()
  page.setDefaultTimeout(20000)
  const seat = {name, context, page}
  page.on('pageerror', err => errors.push(name + ' · ' + err.message))
  page.on('websocket', ws => ws.on('framereceived', ({payload}) => {
    const packet = JSON.parse(payload.toString())
    // Never print or retain a welcome token, including on assertion failures.
    if (packet.op === 'closed') seat.rejected = packet.error
    if (packet.op !== 'view') return
    const v = seat.view = packet.view
    if (v.waiting && (v.secret !== null || v.choices || v.players.some(p => p.history.length || p.canGuess))) {
      errors.push(name + ' · queued seat received a secret, keyboard or guess history')
    }
    if (v.phase !== 'playing' || v.me === v.dealer) return
    if (v.secret !== null) errors.push(name + ' · received a secret before reveal')
    if (v.players.some(p => p.id !== v.me && p.history.length)) errors.push(name + ' · another player’s guess leaked')
    if (actor(seat).history.some(h => h.round === v.round && (h.score !== null || h.winning))) {
      errors.push(name + ' · pending result leaked')
    }
  }))
  await page.goto(invitation || base, {timeout:95000})
  await page.locator('#nick').fill(name)
  await click(seat, invitation ? 'connect' : 'create')
  return seat
}

async function submit(seat, code, action = 'guess') {
  await seat.page.locator(`#editor [data-act="${action}"]`).waitFor()
  await seat.page.keyboard.type(code)
  await click(seat, action)
}

try {
  const host = await enter('Alex', desktop)
  await host.page.locator('#room-code').waitFor({timeout:95000})
  const invitation = host.page.url()
  assert.deepEqual([...new URL(invitation).searchParams.keys()], ['room'])
  let guest = await enter('Ελένη', phone, invitation)
  const peer = await enter('Ray', desktop, invitation)
  await until(host, v => v.players.length === 3, 'three players in the lobby')
  await until(guest, v => v.phase === 'lobby', 'guest joined the room')
  const id = guest.view.me
  await click(host,'rules')
  await host.page.locator('[name=rule-rotation]').selectOption('stay')
  await host.page.locator('#rules [type=submit]').click()
  await until(host, v => v.settings.rotation === 'stay', 'fixed human dealer')
  assert.equal(host.view.settings.mode,'round')
  assert.equal(host.view.settings.lateJoin,false)
  await click(host,'prepare')
  await submit(host,'5832','start')
  await submit(guest,'5832')
  await submit(peer,'5823')
  await until(guest, v => v.phase === 'ended', 'guest won the first game')
  assert.equal(actor(guest).points,1)
  await click(host,'rematch')
  await submit(host,'2594','start')
  await submit(guest,'2549')
  await submit(peer,'9425')
  await until(guest, v => v.game === 2 && v.round === 2, 'round two')
  assert.equal(actor(guest).latest,2)

  // The home-screen shortcut must restore the original seat and its history.
  await click(guest,'leave')
  await click(guest,'exit')
  await guest.page.locator('[data-act=rejoin]').first().waitFor()
  await until(host, () => actor(host,id)?.online === false, 'seat still present but offline')
  await fit(guest,'home-el')
  guest.view = null
  await click(guest,'rejoin')
  await until(guest, v => v.phase === 'playing', 'return from home')
  assert.equal(guest.view.me,id)
  assert.equal(actor(guest).points,1)
  assert.equal(actor(guest).games,1)
  assert.equal(actor(guest).history[0].guess,'2549')
  await guest.page.locator('#history .record b').filter({hasText:'2549'}).waitFor()
  await submit(guest,'2544')
  await until(guest, () => actor(guest).submitted, 'sealed guess before closing tab')
  await guest.page.close()
  await until(host, () => actor(host,id)?.online === false, 'closed tab disconnected')

  // The same nickname in a different browser is not a seat credential.
  const other = await enter(guest.name, desktop, invitation)
  await other.page.locator('#toast.visible').waitFor()
  assert.equal(other.rejected,'nameTaken')
  assert.equal(other.view,undefined)
  assert.equal(actor(host,id).online,false)
  await other.context.close()

  // In the original browser, only persistent storage survives a fresh tab.
  guest = await enter(guest.name, phone, invitation, guest.context)
  await until(guest, v => v.phase === 'playing', 'return through invitation after closing tab')
  assert.equal(guest.view.me,id)
  assert.equal(guest.view.round,2)
  assert.equal(actor(guest).points,1)
  assert.equal(actor(guest).attempts,2)
  assert.deepEqual(actor(guest).history.map(h => [h.guess,h.score]), [['2549',2],['2544',null]])
  assert.equal(actor(guest).canGuess,false)
  await guest.page.locator('#round-progress').waitFor()
  assert.equal(await guest.page.locator('#editor').count(),0)
  await fit(guest,'sealed-el')

  const newcomer = await enter('Sam',compact,invitation)
  await newcomer.page.locator('#waiting-room').waitFor()
  assert.equal(newcomer.view.waiting,'round')
  assert.equal(actor(newcomer).waiting,true)
  assert.equal(await newcomer.page.locator('#editor, .pad .key, #history, .reveal').count(),0)
  await until(host, v => v.players.length === 4, 'fourth player waiting')
  assert.equal(host.view.roundProgress.length,2)
  await fit(newcomer,'waiting-en')
  await submit(peer,'4952')
  for (const seat of [newcomer,guest,peer]) {
    await seat.page.locator('#editor').waitFor()
    await until(seat, v => v.round === 3 && actor(seat).canGuess, 'automatic admission on the next round')
    assert.equal(seat.view.roundProgress.length,3)
  }
  assert.equal(await newcomer.page.locator('#waiting-room').count(),0)
  assert.equal(actor(newcomer).waiting,false)
  assert.equal(actor(newcomer).attempts,0)
  assert.equal(actor(guest).points,1)
  assert.equal(actor(guest).latest,3)
  await fit(newcomer,'playing-en')
  // If the round wins the game, waiting guests get chat and a vote right
  // away, without points or access to a deal they didn't play.
  const late = await enter('Dana',phone,invitation)
  await late.page.locator('#waiting-room').waitFor()
  assert.equal(await late.page.locator('[data-act=chat]').count(),0)
  await submit(newcomer,'2594')
  await submit(guest,'2599')
  await submit(peer,'9254')
  await until(host, v => v.phase === 'ended', 'newcomer played and won')
  assert.deepEqual(host.view.winners,[newcomer.view.me])
  assert.equal(actor(host,id).points,1)
  assert.equal(actor(host,id).games,2)
  await late.page.locator('#next-game').waitFor()
  assert.equal(late.view.waiting,null)
  assert.equal(late.view.secret,null)
  assert.equal(actor(late).games,0)
  assert.equal(actor(late).rank,null)
  assert.ok(await late.page.locator('[data-act=chat]').isVisible())
  await click(late,'vote')
  await until(host, v => v.poll.yes.includes(late.view.me), 'rematch vote after admission')
  await fit(late,'admitted-el')
  await guest.page.locator('.reveal').waitFor()
  await click(guest,'leave')
  await click(guest,'confirm-forget')
  await click(guest,'forget-seat')
  await until(host, () => !actor(host,id), 'permanent exit removed the seat')
  await guest.page.locator('#nick').waitFor()
  assert.equal(await guest.page.locator('[data-act=rejoin]').count(),0)
  await click(host,'rematch')
  await submit(host,'5832','start')
  await late.page.locator('#editor').waitFor()
  assert.equal(actor(late).canGuess,true)
  assert.equal(actor(late).attempts,0)
  assert.deepEqual(errors,[])
  console.log('Passed home rejoin, closed tab, nickname protection, sealed history, waiting room, automatic admission and permanent exit')
} finally {
  await browser.close()
}
