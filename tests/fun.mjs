// Three independent online sessions, including two mobile browsers. Needs a running server.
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
const vaultCount = p => p.evaluate(() => globalThis.vaultStarts.length)

async function fit(p, name) {
  const overflow = await p.evaluate(() => Math.max(
    document.documentElement.scrollWidth - innerWidth,
    ...Array.from(document.querySelectorAll('#modal[open], .name-field, .faces, .last-score, .champion-record'),
      el => el.scrollWidth - el.clientWidth),
  ))
  assert.ok(overflow <= 1, name + ' overflow ' + overflow)
  if (process.env.SNAPSHOTS) await p.screenshot({path:'test-results/fun-' + name + '.png',fullPage:true})
}

async function seat(name, profile, room) {
  const p = await browser.newPage({ ...profile, deviceScaleFactor:1 })
  p.on('pageerror', err => errors.push(name + ': ' + err.message))
  p.setDefaultTimeout(20000)
  const url = new URL(process.env.BASE_URL || 'http://127.0.0.1:8000/')
  if (room) url.searchParams.set('room', room)
  // Observe actual Web Audio playback requests, including during page reload.
  // The vault is a short mono buffer. Button feedback uses oscillators.
  await p.addInitScript(() => {
    globalThis.vaultStarts = []
    globalThis.cartoonSounds = []
    const start = AudioBufferSourceNode.prototype.start
    AudioBufferSourceNode.prototype.start = function (...args) {
      const result = start.apply(this, args)
      const buffer = this.buffer
      if (buffer?.numberOfChannels === 1 && buffer.duration < .8) {
        globalThis.cartoonSounds.push(Math.round(buffer.duration * 100))
      }
      if (buffer?.numberOfChannels === 1 && Math.abs(buffer.duration - .84) <= 1 / buffer.sampleRate) {
        globalThis.vaultStarts.push(buffer.duration)
      }
      return result
    }
  })
  await p.goto(url.href, {timeout:95000})
  const nick = p.locator('#nick')
  await nick.waitFor()
  if (!room) await fit(p, 'home')
  const lang = profile.locale.split('-')[0]
  assert.equal(await p.locator('html').getAttribute('lang'), lang)
  // Capture short animations even if the other two pages finish their clicks later.
  await p.evaluate(() => {
    globalThis.effects = { mystery:false, party:false, near:false }
    new MutationObserver(() => {
      if (document.querySelector('.mystery-reveal')) globalThis.effects.mystery = true
      if (document.querySelector('.emoji-party')) globalThis.effects.party = true
      if (document.querySelector('.last-score.near-miss')) globalThis.effects.near = true
    }).observe(document.body, {subtree:true, childList:true, attributes:true, attributeFilter:['class']})
  })
  let previous = await nick.inputValue()
  if (!room) await click(p, 'sound')
  for (let i = 0; i < 4; i++) {
    await click(p, 'shuffle')
    const rolled = await nick.inputValue()
    assert.match(rolled, lang === 'el' ? /\p{Script=Greek}/u : /[a-z]/i)
    assert.notEqual(rolled, previous)
    previous = rolled
  }
  const avatar = p.locator('[data-act=avatar] .avatar')
  const before = await avatar.innerHTML()
  await click(p, 'avatar')
  if (room) await fit(p, 'avatars-' + lang)
  await click(p, 'mystery')
  await p.waitForFunction(() => globalThis.effects.mystery)
  await p.waitForFunction(old => document.querySelector('[data-act=avatar] .avatar')?.innerHTML !== old, before)
  assert.notEqual(await avatar.innerHTML(), before)
  if (process.env.SNAPSHOTS && room) {
    await p.waitForTimeout(620)
    await p.screenshot({path:'test-results/fun-mystery-' + lang + '.png'})
  }
  await p.locator('.mystery-reveal').first().waitFor({state:'hidden'})
  assert.deepEqual(await p.evaluate(() => globalThis.cartoonSounds), room ? [] : [33, 33, 33, 33, 47])
  if (!room) await click(p, 'sound')
  await nick.fill(name)
  await click(p, room ? 'connect' : 'create')
  await p.locator('#room-code').waitFor({timeout:95000})
  return p
}

async function submit(p, code, action = 'guess') {
  await p.locator('#editor').waitFor()
  await p.keyboard.type(code)
  await click(p, action)
}

async function champions(p, expected) {
  await p.locator('.reveal h2').filter({hasText:'Ήρα!'}).waitFor()
  await click(p, 'preferences')
  await click(p, 'champions')
  const records = p.locator('.champion-record')
  assert.equal(await records.count(), expected)
  if (expected) assert.match(await records.innerText(), /Ήρα/)
}

try {
  const host = await seat('Alex', {viewport:{width:1200,height:840}, locale:'en-GB'})
  const room = (await host.locator('#room-code').textContent()).trim()
  const [a,b] = await Promise.all([
    seat('Ήρα', {...devices['iPhone 13'], locale:'el-GR'}, room),
    seat('Sam', {...devices['Pixel 5'], viewport:{width:320,height:680}, locale:'en-GB'}, room),
  ])
  const all = [host,a,b]
  await click(a, 'sound')
  assert.equal(await a.locator('#top [data-act=sound]').getAttribute('aria-label'), 'Σίγαση')
  await click(host, 'rules')
  assert.equal(await host.locator('[name=rule-mode]').inputValue(), 'round')
  await host.locator('[name=rule-target]').fill('1')
  await host.locator('#rules [type=submit]').click()
  await host.locator('.setup dd').filter({hasText:/^1$/}).waitFor()
  await click(host, 'prepare')
  await submit(host, '5832', 'start')

  const buttons = all.map((p,i) => p.locator('[data-act=react]').nth(i))
  await Promise.all(buttons.map(button => button.waitFor()))
  const emojis = await Promise.all(buttons.map(button => button.getAttribute('data-value')))
  assert.equal(new Set(emojis).size, 3)
  await Promise.all(buttons.map(button => button.scrollIntoViewIfNeeded()))
  await Promise.all(buttons.map(button => button.click()))
  await Promise.all(all.map(p => p.waitForFunction(() => globalThis.effects.party)))
  assert.deepEqual(await a.evaluate(() => globalThis.cartoonSounds), [62])
  assert.deepEqual(await b.evaluate(() => globalThis.cartoonSounds), [])
  for (const p of all) assert.equal(await p.locator('#bursts .burst').count(), 0)
  if (process.env.SNAPSHOTS) {
    await a.waitForTimeout(680)
    await a.screenshot({path:'test-results/fun-party.png'})
    assert.ok(await a.evaluate(() => {
      const banner = document.querySelector('.emoji-party b').getBoundingClientRect()
      const keys = document.querySelector('.pad').getBoundingClientRect()
      return banner.top >= keys.bottom || banner.bottom <= keys.top
    }), 'Party banner should leave the keypad visible')
  }
  await Promise.all(all.map(p => p.locator('.emoji-party').first().waitFor({state:'hidden'})))

  await submit(a, '5838')
  await Promise.all([a,b].map(p => p.locator('.round-face.sent').waitFor()))
  for (const p of all) assert.equal(await p.evaluate(() => globalThis.effects.near), false)
  await submit(b, '8523')
  await a.locator('.last-score.near-miss').filter({hasText:'3/4'}).waitFor()
  await b.locator('.last-score').filter({hasText:'0/4'}).waitFor()
  assert.equal(await b.locator('.near-miss').count(), 0)
  await fit(a, 'near-el')
  await submit(a, '5832')
  await b.locator('.round-face.sent').waitFor()
  assert.deepEqual(await Promise.all(all.map(vaultCount)), [0,0,0], 'A sealed guess must stay silent')
  await submit(b, '2385')
  await Promise.all(all.map(p => champions(p, 1)))
  assert.deepEqual(await Promise.all(all.map(vaultCount)), [0,1,0], 'Only the sound-enabled tab should unlock')
  await fit(host, 'champions-desktop')
  await fit(b, 'champions-en')
  await a.reload()
  await champions(a, 1)
  assert.equal(await a.locator('#top [data-act=sound]').getAttribute('aria-label'), 'Σίγαση')
  assert.equal(await vaultCount(a), 0, 'Reconnecting to a reveal must not replay the vault')
  await fit(a, 'champions-el')
  await click(a, 'clear-champions')
  await click(a, 'erase-champions')
  await a.locator('.champion-record').waitFor({state:'hidden'})
  await a.reload()
  await champions(a, 0)
  assert.equal(await vaultCount(a), 0)
  assert.match(await b.locator('.champion-record').innerText(), /Ήρα/)
  assert.deepEqual(errors, [])
  console.log('Passed nickname dice, mystery avatars, three-seat emoji party, sealed near miss, optional vault sound and local champion history')
} finally {
  await browser.close()
}
