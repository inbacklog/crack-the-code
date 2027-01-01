const paths = {
  coffee: 'M5 9h12v6a5 5 0 0 1-5 5h-2a5 5 0 0 1-5-5V9Zm12 0h2a3 3 0 0 1 0 6h-2M3 22h17M8 2v3m4-4v4m4-3v3',
  external: 'M10 5H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-5M14 3h7v7m0-7L10 14',
  robot: 'M12 7V4m-1-2h2M4 13H2v3h2m16-3h2v3h-2M8 7h8a4 4 0 0 1 4 4v6a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4v-6a4 4 0 0 1 4-4ZM9 12v1m6-1v1m-5 4q2 1.4 4 0',
  replay: 'M3 11a9 9 0 1 1 2.5 7M3 4v7h7',
  bell: 'M5 10a7 7 0 0 1 14 0v3l2 4H3l2-4zM10 20q2 3 4 0M12 2V1',
  install: 'M12 2v13m-5-5 5 5 5-5M4 16v5h16v-5',
  medal: 'M5 3h5l4 7m5-7h-5l-4 7M6 16a6 6 0 1 0 12 0 6 6 0 1 0-12 0M12 14v4m-2-2h4',
  notes: 'M6 3H4v18h16v-8M8 3h3M8 8H2m6 5H2m6 5H2m8-5 1-4 8-8 3 3-8 8-4 1Zm7-10 3 3',
  plus: 'M12 5v14M5 12h14',
  create:
    'M12 4H5a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h13a2 2 0 0 0 2-2v-7M18 2v8m-4-4h8M7 12a3 3 0 1 0 6 0 3 3 0 1 0-6 0M10 9v2',
  enter: 'M14 3h4q3 0 3 3v12q0 3-3 3h-4M3 12h12m-5-5 5 5-5 5',
  exit: 'M10 3H6Q3 3 3 6v12q0 3 3 3h4m-1-9h12m-5-5 5 5-5 5',
  phone: 'M9 2h6q2 0 2 2v16q0 2-2 2H9q-2 0-2-2V4q0-2 2-2M11 18h2M4 8l-3 3 3 3m16-4 3 3-3 3',
  users:
    'M5 8a4 4 0 1 0 8 0 4 4 0 0 0-8 0M2 21v-2a5 5 0 0 1 5-5h4a5 5 0 0 1 5 5v2m1-17a4 4 0 0 1 0 8m2 3q3 1 3 5',
  user: 'M7.5 8a4.5 4.5 0 1 0 9 0 4.5 4.5 0 1 0-9 0M4 21a8 7 0 0 1 16 0',
  help: 'M2 12a10 10 0 1 0 20 0 10 10 0 1 0-20 0M9 9a3 3 0 1 1 4 3q-1 .4-1 2M12 17v.2',
  globe: 'M2 12a10 10 0 1 0 20 0 10 10 0 1 0-20 0M2 12h20M12 2c-6 6-6 14 0 20 6-6 6-14 0-20',
  sound: 'M3 9h4l5-5v16l-5-5H3zM16 8a6 6 0 0 1 0 8M19 5a10 10 0 0 1 0 14',
  muted: 'M3 9h4l5-5v16l-5-5H3zM17 10l5 5m0-5-5 5',
  dice: 'M2 8q-1-3 2-4l11-3q3-.7 4 2.5l3 11q1 3-2 4l-11 3q-3 .8-4-2zM7 8v.4m9-2.8V6m1 9v.4M9 17v.4m3-6v.4',
  lock: 'M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3M12 15v2',
  unlock: 'M5 10h14v11H5zM8 10V7a4 4 0 0 1 8-2M12 15v2',
  back: 'M19 12H5m7-7-7 7 7 7',
  right: 'm9 6 6 6-6 6',
  close: 'm6 6 12 12M6 18 18 6',
  check: 'm4 12 5 5L20 6',
  copy: 'M9 9h12v12H9zM15 5V3H3v12h2',
  qr: 'M3 3h6v6H3zM15 3h6v6h-6zM3 15h6v6H3zM15 15h2v2h-2zM21 15v6h-6',
  sliders: 'M3 7h3m4 0h11M3 17h11m4 0h3M6 7a2 2 0 1 0 4 0 2 2 0 1 0-4 0M14 17a2 2 0 1 0 4 0 2 2 0 1 0-4 0',
  clear: 'M9 5h12v14H9l-7-7zM11 9l6 6m0-6-6 6',
  cup: 'M7 3h10v6a5 6 0 0 1-10 0zM7 5H3q0 7 5 7m9-7h4q0 7-5 7m-4 3v6m-4 0h8',
  play: 'M6 4v16l14-8z',
  pause: 'M8 5v14M16 5v14',
  stop: 'M5 5h14v14H5z',
  clock: 'M2 12a10 10 0 1 0 20 0 10 10 0 1 0-20 0M12 6v6l4 2',
  eye: 'M2 12q10-14 20 0-10 14-20 0M9 12a3 3 0 1 0 6 0 3 3 0 1 0-6 0',
  crown: 'M3 6l5 5 4-7 4 7 5-5-2 11H5zM6 21h12',
  house: 'M3 11 12 3l9 8M5 10v11h5v-6h4v6h5V10',
  spark: 'M10 3Q10 12 2 13q8 1 8 9 1-8 9-9-8-1-9-10M19 2v6m-3-3h6',
  share: 'M12 15V2m-5 5 5-5 5 5M5 11H3v10h18V11h-2',
}
export function icon(name, size = 21) {
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.25" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${
    paths[name]
  }"/></svg>`
}

// Fixed seed keeps the rooftop silhouettes still when the screen changes.
export function city() {
  let seed = 41
  const rand = (n) => Math.floor((seed = seed * 16807 % 2147483647) / 2147483647 * n)
  let shapes = ''
  for (let i = 0; i < 128; i++) {
    const x = rand(1600), y = rand(720)
    shapes += i % 12
      ? `<circle cx="${x}" cy="${y}" r="${0.5 + rand(14) / 10}" fill="#b9c9ff" opacity=".${rand(7) + 2}"/>`
      : `<path transform="translate(${x} ${y})" d="M0 -7Q0 0 5 0Q0 0 0 7Q0 0 -5 0Q0 0 0 -7" fill="#a8bdff"/>`
  }
  for (const [i, color] of ['#373277', '#23235c', '#111436', '#0b0d27'].entries()) {
    for (let x = -15; x < 1600;) {
      const w = 33 + rand(64) + i * 13
      const y = 610 + i * 74 + rand(126) - Math.max(0, 320 - Math.min(x, 1600 - x)) * .48
      shapes += `<g transform="translate(${x} ${y})" fill="${color}"><rect width="${
        w + 1
      }" height="500"/><rect x="8" y="-10" width="${w - 24}" height="15"/>`
      if (rand(4) === 1) {
        shapes += `<rect x="22" y="-52" width="3" height="48"/><circle cx="23" cy="-53" r="2" fill="#ed849d"/>`
      }
      for (let j = 12; j < w - 10; j += 17) {
        for (let k = 17; k < 900 - y; k += 22) {
          if (rand(4) === 0) {
            shapes += `<rect x="${j}" y="${k}" width="7" height="11" fill="${
              rand(3) ? '#9da2fa' : '#ffb769'
            }" opacity=".${1 + rand(4)}"/>`
          }
        }
      }
      shapes += '</g>'
      x += w
    }
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900" preserveAspectRatio="none">${shapes}</svg>`
}
