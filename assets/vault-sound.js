// Short mono effects, generated on the device and reused across games.
const sounds = new WeakMap()

function makeLatch(ctx) {
  const rate = ctx.sampleRate
  const buffer = ctx.createBuffer(1, Math.ceil(rate * .84), rate)
  const samples = buffer.getChannelData(0)
  const tau = 2 * Math.PI

  // A fast contact, then two short, inharmonic resonances of the steel case.
  function knock(at, weight, hz, decay) {
    const start = Math.round(at * rate)
    for (let i = start; i < samples.length; i++) {
      const t = (i - start) / rate
      if (t > decay * 8) break
      const phase = tau * hz * t
      const contact = (Math.random() * 2 - 1) * Math.exp(-t / .003)
      const body = Math.sin(phase) * Math.exp(-t / decay)
      const shell = Math.sin(phase * 2.67) * Math.exp(-t * 2.3 / decay)
      samples[i] += weight * Math.min(1, t / .0008) * (contact + .75 * body + .4 * shell)
    }
  }

  // Ratchet teeth, the catch lifting, then the bolt sliding into its stop.
  for (const at of [0, .073, .128, .169]) knock(at, .048, 1240, .008)
  knock(.252, .09, 615, .019)
  knock(.283, .068, 385, .024)
  let friction = 0
  for (let i = Math.round(rate * .29); i < rate * .49; i++) {
    const progress = (i / rate - .29) / .2
    friction += (Math.random() * 2 - 1 - friction) * .17
    samples[i] += .045 * friction * Math.sin(Math.PI * progress)
  }
  knock(.483, .132, 118, .042)
  knock(.501, .061, 396, .021)
  knock(.544, .031, 178, .023)
  return buffer
}

function makeCartoon(ctx, effect) {
  const rate = ctx.sampleRate
  const length = { dice: .33, mystery: .47, party: .62 }[effect]
  const buffer = ctx.createBuffer(1, Math.ceil(rate * length), rate)
  const samples = buffer.getChannelData(0)
  const tau = 2 * Math.PI
  function slide(at, seconds, start, end, wobble = 0, rasp = 0) {
    let phase = 0
    for (let i = 0, offset = Math.round(at * rate); i < rate * seconds; i++) {
      const t = i / rate, f = t / seconds
      const hz = start * Math.pow(end / start, f) * (1 + wobble * Math.sin(tau * 12 * t) * (1 - f))
      phase += tau * hz / rate
      const envelope = Math.min(1, t / .006) * (1 - f) ** 1.6
      samples[offset + i] += .084 * envelope * (Math.sin(phase) + rasp * Math.sin(3 * phase))
    }
  }
  if (effect === 'dice') {
    // A spring bouncing to a stop.
    slide(0, .31, 470, 115, .45)
  } else if (effect === 'mystery') {
    // Two quick rubber-duck squeaks.
    slide(0, .15, 560, 960, .2, .38)
    slide(.15, .29, 730, 295, .13, .38)
  } else {
    // A handful of soap bubbles popping.
    for (const [at, hz] of [[0, 330], [.065, 540], [.17, 290], [.205, 710], [.32, 490], [.46, 810]]) {
      slide(at, .135, hz, hz * 2.45)
    }
  }
  return buffer
}

export function playEffect(ctx, effect) {
  if (!['vault', 'dice', 'mystery', 'party'].includes(effect)) return
  if (!sounds.has(ctx)) sounds.set(ctx, new Map())
  const cache = sounds.get(ctx)
  if (!cache.has(effect)) cache.set(effect, effect === 'vault' ? makeLatch(ctx) : makeCartoon(ctx, effect))
  const source = ctx.createBufferSource()
  source.buffer = cache.get(effect)
  source.connect(ctx.destination)
  source.onended = () => source.disconnect()
  source.start()
}

export const unlockVault = ctx => playEffect(ctx, 'vault')
