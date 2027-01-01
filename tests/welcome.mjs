// UI regression for onboarding, optional local features and online turns.
import { createRequire } from 'node:module'
import { existsSync } from 'node:fs'
import assert from 'node:assert/strict'
const {chromium, devices} = createRequire(import.meta.url)('playwright')
const options = {headless:true}
if (process.env.BROWSER_PATH) options.executablePath = process.env.BROWSER_PATH
else if (process.platform === 'win32' && !existsSync(chromium.executablePath())) options.channel = 'msedge'
const browser = await chromium.launch(options)
const base = new URL(process.env.BASE_URL || 'http://localhost:8000/')
const errors = []
const control = (page, act) => page.locator(`[data-act="${act}"]:visible`).first()
const click = (p,act) => control(p,act).click()
const rule = (page,name) => page.locator(`[name="rule-${name}"]`)
const favorite = (page,action) => page.locator(`[data-favorite="${action}"]`).click()
async function snap(page, name) {
  const size = await page.evaluate(() => {
    const modal = document.querySelector('#modal[open]')
    return Math.max(document.documentElement.scrollWidth - innerWidth,modal ? modal.scrollWidth - modal.clientWidth : 0)
  })
  assert.ok(size <= 1, `${name} overflows by ${size}px`)
  if (process.env.SNAPSHOTS) await page.screenshot({path:`test-results/welcome-${name}.png`})
}
async function tab(profile, locale) {
  const page = await browser.newPage({...profile, locale, reducedMotion:'reduce'})
  page.setDefaultTimeout(15000)
  page.on('pageerror', e => errors.push(e.message))
  return page
}
async function submit(p,code,action='guess') {
  await p.locator('#editor').waitFor()
  for (const c of code) await p.locator(`[data-act=key][data-value="${c}"]`).click()
  await click(p,action)
}
async function ready(page) {
  await page.waitForFunction(()=>navigator.serviceWorker.controller?.state==='activated',null,{timeout:45000})
}
try {
  const demo = await tab(devices['iPhone 13'],'el-GR')
  await demo.goto(base.href)
  await ready(demo)
  const manifest = await demo.evaluate(async()=> {
    const uri = document.querySelector('link[rel=manifest]').href
    const data = await (await fetch(uri)).json()
    const files = await Promise.all(data.icons.map(async icon => {
      const img = new Image()
      img.src = new URL(icon.src,uri)
      await img.decode()
      return img.naturalWidth+'x'+img.naturalHeight === icon.sizes
    }))
    return {start:new URL(data.start_url,uri).href,files,display:data.display}
  })
  assert.equal(manifest.start,base.href)
  assert.ok(manifest.files.length >= 3 && manifest.files.every(Boolean))
  assert.equal(manifest.display,'standalone')
  await demo.context().setOffline(true)
  await demo.reload()
  await click(demo,'help')
  assert.ok(await demo.locator('#guide details').count() >= 8)
  await demo.locator('#guide summary').first().click()
  await snap(demo,'help')
  await demo.locator('[data-guide=practice]').click()
  const practice = async keys => {
    for (const id of keys) await demo.locator(`[data-animal="${id}"]`).click()
    await demo.locator('[data-guide=submit]').click()
  }
  await practice([0,1,5])
  assert.match(await demo.locator('.guide-history').innerText(),/0\/3/)
  await snap(demo,'practice')
  await practice([5,0,1])
  await demo.locator('.guide-success').waitFor()
  await demo.locator('[data-guide=replay]').click()
  assert.equal(await demo.locator('.guide-history').innerText(),'')
  await click(demo,'close')
  await click(demo,'practice')
  await demo.locator('[data-guide=key]').first().waitFor()
  await click(demo,'close')
  await click(demo,'collection')
  assert.equal(await demo.locator('.badge-card').count(),4)
  assert.equal(await demo.locator('.earned').count(),0)
  await snap(demo,'locked')
  await click(demo,'close')
  await click(demo,'preferences')
  await click(demo,'install')
  await demo.locator('#install details[data-platform=ios][open]').waitFor()
  await snap(demo,'install')
  await click(demo,'close')
  // Simulate the browser's one-use install offer. No native installation.
  await demo.evaluate(() => {
    globalThis.installCalls = 0
    const offer = new Event('beforeinstallprompt',{ cancelable:true })
    offer.prompt = () => { globalThis.installCalls++; return Promise.resolve({outcome:'dismissed'}) }
    globalThis.dispatchEvent(offer)
  })
  await click(demo,'preferences')
  await click(demo,'install')
  assert.equal(await demo.evaluate(() => globalThis.installCalls),0)
  await demo.locator('[data-install-prompt]').click()
  assert.equal(await demo.evaluate(() => globalThis.installCalls),1)
  await click(demo,'close')
  await click(demo,'solo')
  await click(demo,'rules')
  await rule(demo,'pool').selectOption('animals')
  await rule(demo,'length').selectOption('2')
  await rule(demo,'repeats').uncheck()
  await rule(demo,'achievements').check()
  await favorite(demo,'save')
  await demo.reload()
  await click(demo,'solo')
  await click(demo,'rules')
  assert.equal(await rule(demo,'pool').inputValue(),'numbers')
  await favorite(demo,'load')
  assert.equal(await rule(demo,'pool').inputValue(),'animals')
  assert.equal(await rule(demo,'length').inputValue(),'2')
  await favorite(demo,'save')
  await favorite(demo,'cancel')
  await favorite(demo,'delete')
  await favorite(demo,'confirm')
  assert.ok(await demo.locator('[data-favorite=load]').isHidden())
  await demo.locator('#rules [type=submit]').click()
  await click(demo,'start')
  const keys = demo.locator('.pad .key')
  for (const order of [[0,1],[1,0]]) {
    for (const i of order) await keys.nth(i).click()
    await click(demo,'guess')
    if (await demo.locator('.reveal').count()) break
  }
  await demo.locator('.reveal').waitFor()
  await snap(demo,'rematch')
  await click(demo,'rematch')
  await demo.locator('#editor').waitFor()
  assert.equal(await demo.locator('.pad .animal-art').count(),2)
  assert.equal(await demo.locator('#history .record').count(),0)
  await demo.reload()
  await click(demo,'collection')
  assert.ok(await demo.locator('.badge-card.earned').count() >= 1)
  await snap(demo,'earned')
  console.log('Passed offline guide, practice, manifest and icons, installation help, local favorites, solo rematch and badge collection')

  const host = await tab({viewport:{width:1280,height:800}},'en-US')
  await host.goto(base.href)
  await host.locator('#nick').fill('Teacher')
  await click(host,'create')
  await host.locator('#room-code').waitFor({timeout:95000})
  const url = new URL(base)
  url.searchParams.set('room',(await host.locator('#room-code').innerText()).trim())
  const one = await tab(devices['Pixel 5'],'el-GR')
  const two = await tab({viewport:{width:980,height:700}},'en-US')
  // Test opt-in and hidden-tab signaling without requesting real OS permissions.
  await two.addInitScript(() => {
    globalThis.mockAlerts = []
    globalThis.mockRequests = 0
    globalThis.mockHidden = false
    Object.defineProperty(document,'hidden',{get:()=>globalThis.mockHidden})
    Object.defineProperty(window,'Notification',{value:{
      permission:'default',
      requestPermission() {
        globalThis.mockRequests++
        this.permission = 'granted'
        return Promise.resolve(this.permission)
      },
    }})
    const post = ServiceWorker.prototype.postMessage
    ServiceWorker.prototype.postMessage = function (packet, ...args) {
      if (packet?.type==='turn') return globalThis.mockAlerts.push(packet)
      return post.call(this,packet,...args)
    }
  })
  for (const [page,name] of [[one,'Ιώ'],[two,'Ray']]) {
    await page.goto(url.href)
    await page.locator('#nick').fill(name)
    await click(page,'connect')
    await page.locator('#room-code').waitFor()
  }
  await ready(two)
  await click(two,'preferences')
  assert.equal(await two.evaluate(()=>globalThis.mockRequests),0)
  await click(two,'turn-alerts')
  assert.equal(await two.evaluate(()=>globalThis.mockRequests),1)
  await click(two,'close')
  await two.evaluate(()=> {globalThis.mockHidden = true})
  await click(host,'rules')
  await rule(host,'mode').selectOption('turn')
  await rule(host,'rotation').selectOption('next')
  await favorite(host,'save')
  await rule(host,'mode').selectOption('free')
  await favorite(host,'load')
  assert.equal(await rule(host,'mode').inputValue(),'turn')
  assert.ok(await host.locator('[data-rule-help]').count()>=20)
  await host.locator('#rules [type=submit]').click()
  await one.locator('.setup dd').filter({hasText:'Με σειρά'}).waitFor()
  await click(one,'rules')
  assert.ok(await rule(one,'pool').isDisabled())
  await one.locator('[data-rule-help=pool]').click()
  await one.locator('#rule-tip:visible').waitFor()
  assert.ok(await one.locator('#rule-tip').evaluate(tip => {
    const r = tip.getBoundingClientRect()
    return tip.contains(document.elementFromPoint(r.x + 20, r.y + 20)) && r.bottom <= innerHeight
  }), 'help should be visible without scrolling')
  await snap(one,'tip')
  await click(one,'close')
  await click(host,'prepare')
  await submit(host,'5832','start')
  await one.locator('.turn-cue').waitFor()
  assert.match(await one.title(),/σειρά/)
  await snap(one,'turn')
  assert.equal(await two.locator('.turn-cue').count(),0)
  await submit(one,'2385')
  await two.locator('.turn-cue').waitFor()
  assert.deepEqual(await two.evaluate(()=>globalThis.mockAlerts),[{type:'turn',show:true,greek:false}])
  await two.evaluate(()=>{
    globalThis.mockHidden = false
    document.dispatchEvent(new Event('visibilitychange'))
  })
  assert.equal(await two.evaluate(()=>globalThis.mockAlerts.at(-1).show),false)
  assert.match(await two.title(),/turn/)
  assert.equal(await one.locator('.turn-cue').count(),0)
  await submit(two,'5832')
  await host.locator('.reveal').waitFor()
  assert.equal(await two.title(),'Crack the Code')
  await click(host,'rematch')
  await one.locator('#editor').waitFor()
  assert.equal(await one.locator('#input').innerText(),'')
  assert.equal(await host.locator('#editor').count(),0)
  await submit(one,'1289','start')
  await host.locator('.turn-cue').waitFor()
  await submit(host,'1289')
  await two.locator('.reveal').waitFor()
  assert.deepEqual(errors,[])
  console.log('Passed read-only help, rules, turn alerts and dealer rotation on rematch in 3 live sessions')
} finally {
  await browser.close()
}
