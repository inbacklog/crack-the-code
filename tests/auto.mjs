// Three independent online players. The host should guess on an equal footing.
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { createRequire } from 'node:module'

const { chromium, devices } = createRequire(import.meta.url)('playwright')
const options = { headless: true }
if (process.env.BROWSER_PATH) options.executablePath = process.env.BROWSER_PATH
else if (process.platform === 'win32' && !existsSync(chromium.executablePath())) options.channel = 'msedge'
const browser = await chromium.launch(options)
const errors = []
const click = (p, action) => p.locator('[data-act="' + action + '"]:visible').first().click()
const toggle = (p, active) => p.locator('[data-act=auto-dealer][role=switch][aria-checked="' + active + '"]')

async function fit(p, name) {
  const overflow = await p.evaluate(async () => {
    await document.fonts.ready
    return Math.max(document.documentElement.scrollWidth - innerWidth,
      ...Array.from(document.querySelectorAll('.setup, .auto-info, [data-act=auto-dealer], #editor, .reveal'),
        el => el.scrollWidth - el.clientWidth))
  })
  assert.ok(overflow <= 1, name + ' overflow ' + overflow)
  if (process.env.SNAPSHOTS) await p.screenshot({path:'test-results/auto-' + name + '.png',fullPage:true})
}

async function seat(name, profile, room) {
  const p = await browser.newPage({ ...profile, deviceScaleFactor:1, reducedMotion:'reduce' })
  p.setDefaultTimeout(20000)
  p.on('pageerror', err => errors.push(name + ': ' + err.message))
  // Inspect the published game views, never log or retain the private seat token.
  p.on('websocket', ws => ws.on('framereceived', ({payload}) => {
    const packet = JSON.parse(payload.toString())
    if (packet.op !== 'view' || packet.view.phase !== 'playing') return
    const v = packet.view
    if (!v.settings.auto || v.dealer !== null || v.secret !== null || v.settings.mode !== 'round') {
      errors.push(name + ' received an incorrect automatic-dealer view')
    }
    if (v.players.some(player => player.submitted && player.history.some(entry =>
      entry.round === v.round && (entry.score !== null || entry.winning)))) {
      errors.push(name + ' received a result before everyone submitted')
    }
  }))
  const url = new URL(process.env.BASE_URL || 'http://127.0.0.1:8000/')
  if (room) url.searchParams.set('room', room)
  await p.goto(url.href, {timeout:95000})
  await p.locator('#nick').fill(name)
  await click(p, room ? 'connect' : 'create')
  await p.locator('#room-code').waitFor({timeout:95000})
  assert.equal(await p.locator('html').getAttribute('lang'),profile.locale.split('-')[0])
  return p
}

async function submit(p, code) {
  for (const c of code) await p.locator('.pad .key[data-value="' + c + '"]').click()
  await click(p, 'guess')
}

async function play(all, game) {
  const [host,a,b] = all
  await Promise.all(all.map(p => p.locator('#editor [data-act=guess]').waitFor()))
  const keys = p => p.locator('.pad .key').evaluateAll(nodes => nodes.map(n => n.dataset.value))
  const digits = await keys(host)
  assert.equal(digits.length,2)
  assert.equal(new Set(digits).size,2)
  for (const p of all) {
    assert.deepEqual(await keys(p),digits)
    assert.equal(await p.locator('#round-progress .round-face').count(),3)
    assert.equal(await p.locator('[data-act=prepare], [data-act=mask], #invite-wait, [data-act=start]').count(),0)
  }
  if (game === 1) await fit(host,'playing-host')

  // Easy exposes exactly two distinct digits. Try both permutations as needed
  // using only the on-screen keys, even when the code begins with a zero.
  for (const [attempt,code] of [digits, [...digits].reverse()].entries()) {
    await submit(host,code)
    await a.locator('.round-face.sent').waitFor()
    await submit(a,code)
    await Promise.all(all.map(p => p.locator('.round-face.sent').nth(1).waitFor()))
    assert.equal(await b.locator('#history .record').count(),attempt)
    for (const p of all) assert.equal(await p.locator('.reveal').count(),0)
    assert.ok(await b.locator('#editor').isVisible())
    await submit(b,code)
    if (attempt === 1) break
    await Promise.all(all.map(p => p.locator('.reveal, .last-score').first().waitFor()))
    if (await host.locator('.reveal').isVisible()) break
    for (const p of all) assert.equal((await p.locator('.last-score strong').innerText()).trim(),'0/2')
  }
  for (const p of all) {
    await p.locator('.reveal h2').waitFor()
    assert.equal(await p.locator('#board .scores.winning').count(),3)
    assert.equal(await p.locator('#round-progress').count(),0)
  }
}

try {
  const host = await seat('Alex', {viewport:{width:1200,height:840}, locale:'en-GB'})
  const room = (await host.locator('#room-code').textContent()).trim()
  const a = await seat('Ήρα', {...devices['iPhone 13'], locale:'el-GR'}, room)
  const b = await seat('Sam', {...devices['Pixel 5'], viewport:{width:320,height:680}, locale:'en-GB'}, room)
  const all = [host,a,b]
  await host.locator('.roster .person').nth(2).waitFor()
  await toggle(host,false).waitFor()
  await fit(host,'human-host')
  // An existing tournament or dealer challenge needs a human. Confirm the
  // change explicitly, and make sure cancelling preserves the original rules.
  await click(host,'rules')
  await host.locator('[data-preset=tournament]').click()
  await host.locator('#rules [type=submit]').click()
  await host.locator('.room-extras').filter({hasText:'Tournament'}).waitFor()
  await toggle(host,false).click()
  await host.locator('[data-act=enable-auto]').waitFor()
  await click(host,'close')
  assert.ok(await toggle(host,false).isVisible())
  await toggle(host,false).click()
  await click(host,'enable-auto')
  await toggle(host,true).waitFor()
  assert.equal(await host.locator('.room-extras').count(),0)
  assert.equal(await host.locator('[data-act=dealer]').count(),0)
  await click(host,'rules')
  await host.locator('[data-preset=party]').click()
  assert.equal(await host.locator('[name=rule-auto]').inputValue(),'true')
  await host.locator('[name=rule-auto]').selectOption('false')
  await host.locator('#rules [type=submit]').click()
  await toggle(host,false).waitFor()
  await click(host,'rules')
  assert.equal(await host.locator('[name=rule-mode]').inputValue(),'round')
  await host.locator('[name=rule-length]').selectOption('2')
  await host.locator('[name=rule-repeats]').uncheck()
  await host.locator('#rules [type=submit]').click()
  await host.locator('.setup dd').filter({hasText:/^2 ×/}).waitFor()
  await toggle(host,false).click()
  await toggle(host,true).waitFor()
  await host.locator('.setup [data-act=start]').waitFor()
  assert.equal(await host.locator('[data-act=prepare]').count(),0)
  for (const p of [a,b]) {
    await p.locator('.setup .auto-info').waitFor()
    assert.equal(await p.locator('[data-act=auto-dealer], [data-act=start], [data-act=prepare]').count(),0)
  }
  await fit(host,'computer-host')
  await fit(a,'guest-el')
  await fit(b,'guest-en')
  await host.setViewportSize({width:320,height:680})
  await click(host,'language')
  assert.equal(await toggle(host,true).getAttribute('aria-label'),'Αυτόματος dealer')
  assert.match(await host.locator('.setup [data-act=start]').innerText(),/Έναρξη παρτίδας/)
  await fit(host,'host-el')
  await click(host,'language')
  await host.setViewportSize({width:1200,height:840})
  await click(host,'start')
  await play(all,1)
  await fit(b,'tie-en')
  await click(host,'rematch')
  await play(all,2)
  await click(host,'again')
  for (const p of [a,b]) await p.locator('.setup .auto-info').waitFor()
  await toggle(host,true).click()
  await toggle(host,false).waitFor()
  await host.locator('.setup [data-act=prepare]').waitFor()
  for (const p of [a,b]) await p.locator('.setup .auto-info').waitFor({state:'hidden'})
  await click(host,'prepare')
  await host.locator('#editor [data-act=start]').waitFor()
  await host.locator('[data-act=mask]').waitFor()
  assert.deepEqual(errors,[])
  console.log('Passed automatic dealer for three players, sealed guesses, rematch, hidden secret and return to human dealer')
} finally {
  await browser.close()
}
