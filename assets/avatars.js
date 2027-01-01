// All geometry and colors are local constants. No SVG IDs, so a face can be
// shown in the player list, history and avatar picker at the same time.
export const avatarEmoji = ['🦊', '🐼', '🐯', '🐸', '🦝', '🐙', '🐵', '🦁', '🐨', '🐧', '🐺', '🐱']
export const avatarNames = [
  ['Bandit bunny', 'Λαγός ληστής'],
  ['Pirate shark', 'Καρχαρίας πειρατής'],
  ['Starlight bat', 'Νυχτερίδα των άστρων'],
  ['Royal axolotl', 'Βασιλικό αξολότλ'],
  ['Wizard owl', 'Κουκουβάγια μάγος'],
  ['Space bear', 'Αρκούδα αστροναύτης'],
  ['Jade dragon', 'Σμαραγδένιος δράκος'],
  ['Robot pup', 'Σκυλάκι ρομπότ']
]

const ink = '#181439'
const snow = '#fff8ee'
const gold = '#ffcd37'
const rose = '#ff6699'
const aqua = '#70fff3'
const path = (fill, d, width = 0, stroke = ink) =>
  `<path fill="${fill}" d="${d}" stroke="${stroke}" stroke-width="${width}"/>`
const dot = (fill, x, y, r, width = 0) =>
  `<circle fill="${fill}" cx="${x}" cy="${y}" r="${r}" stroke="${ink}" stroke-width="${width}"/>`
const pair = shape => shape + `<g transform="translate(64 0) scale(-1 1)">${shape}</g>`
const eye = (x, y, r = 4) => dot(ink, x, y, r) + dot('white', x - 1, y - 1, 1.3)
const star = (x, y, color = gold) =>
  `<path fill="${color}" transform="translate(${x} ${y})" d="M0-6 2-2 6 0 2 2 0 6-2 2-6 0-2-2Z"/>`

const portraits = [
  ['#8d5be5', '#6739bd',
    pair(path(snow, 'M19 30C4 8 20-7 28 24Z', 2) + path(rose, 'M22 24Q14 5 19 13Q23 18 24 24Z')) +
    path(snow, 'M10 40C10 12 54 12 54 40C54 61 10 61 10 40Z', 2.4) +
    path('#dcd8ff', 'M12 43Q32 59 52 43C47 58 17 58 12 43') +
    path(ink, 'M9 29Q32 34 55 29C54 46 45 47 32 41C19 47 10 46 9 29Z') +
    pair(dot('white', 21, 36, 4.7) + eye(22, 36, 3.2)) +
    path(rose, 'M28 43Q32 41 36 43L32 47Z', 1.4) +
    path('none', 'M27 48Q30 50 32 47Q34 50 37 48', 2)],

  ['#ff9142', '#e66139',
    path('#709cf1', 'M22 19Q25 12 38 6L37 19Q50 22 51 35L59 42L50 44C44 61 20 61 14 44L5 42L13 34Q14 24 22 19Z', 2.4) +
    path(snow, 'M14 39Q32 29 50 39C45 61 19 61 14 39') +
    path(ink, 'M18 39Q32 42 46 39Q32 62 18 39Z') +
    path('white', 'M22 40L26 45L28 41L32 46L36 41L38 45L42 40Z') +
    path('#ef3463', 'M13 25Q31 5 51 23L57 18L56 28L50 25Q32 20 13 29Z', 2) +
    path('none', 'M15 26L45 31L51 25', 2.5) + dot(ink, 42, 30, 7) +
    dot('white', 22, 30, 5.4) + eye(23, 30)],

  ['#44dcd8', '#199abf',
    pair(path('#7045ba', 'M15 34L8 13Q22 13 27 26Z', 2.4) +
      path(rose, 'M17 29L12 17L22 24Z')) +
    path('#593493', 'M9 37Q8 19 32 21Q56 19 55 37C55 59 9 59 9 37Z', 2.4) +
    path('#b691ed', 'M13 39Q12 21 32 31Q52 21 51 39C49 54 15 54 13 39') +
    pair(eye(21, 36, 5)) +
    path(ink, 'M24 41Q32 44 40 41Q32 54 24 41') +
    pair(path('white', 'M24 42L27 48L29 43Z')) + star(32, 18)],

  ['#4178db', '#3b54b1',
    pair(path('#ff447b', 'M19 27C5 6 3 27 13 31C-2 26 1 43 14 39C5 47 13 55 22 42Z', 2)) +
    path('#ffbbcf', 'M12 37C12 11 52 11 52 37C52 59 12 59 12 37Z', 2.4) +
    path('#ff89ad', 'M14 42Q32 53 50 42C43 56 21 56 14 42') +
    pair(eye(21, 34) + dot(rose, 18, 41, 3)) +
    path('none', 'M26 39Q32 46 38 39', 2.6) +
    path(gold, 'M21 21L18 9L27 14L32 5L37 14L46 9L43 21Z', 2) + dot('#fa357d', 32, 16, 2.5)],

  ['#ee6484', '#b53866',
    path('#fc8832', 'M10 37C10 14 54 14 54 37C54 62 10 62 10 37Z', 2.4) +
    pair(dot(snow, 21, 37, 10.7, 2.2) + dot(gold, 21, 37, 7.6) + eye(22, 37, 5.5)) +
    path(gold, 'M27 45L32 41L37 45L32 51Z', 1.8) +
    path('#5544cb', 'M8 28Q10 22 17 22L24 6Q40 7 42 21Q53 19 56 25Q34 32 8 28Z', 2.4) +
    path('#987bf7', 'M19 20L25 8L31 10Z') + star(32, 17)],

  ['#392976', '#6451ab',
    dot('#b9e8ff', 32, 32, 26, 2.4) + dot('#24458d', 32, 32, 21, 2) +
    pair(dot('#b6653d', 20, 23, 7, 2) + dot('#733945', 20, 23, 3.5)) +
    path('#e79342', 'M14 37C14 14 50 14 50 37C50 57 14 57 14 37Z', 2.1) +
    pair(eye(23, 33, 3.4)) + dot('#ffe3a2', 32, 41, 8) +
    path(ink, 'M27 38Q32 35 37 38Q32 48 27 38Z') +
    pair(path(snow, 'M4 27H9V40H4Q1 33 4 27Z', 2)) +
    path('none', 'M16 15Q24 8 34 9', 3.4, 'white') + star(48, 17, aqua)],

  ['#ffca37', '#ee8736',
    pair(path('#00877f', 'M18 29L5 22L10 34L4 36L18 43Z', 2) +
      path(snow, 'M18 26Q11 19 16 9L27 23Z', 2)) +
    path('#f04c50', 'M25 22L33 6L39 23Z', 2.4) +
    path('#24ceb0', 'M12 38C11 9 53 9 52 38C51 60 13 60 12 38Z', 2.4) +
    pair(path(snow, 'M16 26L29 32Q19 43 16 26Z') + eye(23, 32, 3.4) +
      path('none', 'M16 26L28 31', 2.8)) +
    path('#a6f1a4', 'M17 44C16 33 48 33 47 44C45 56 19 56 17 44Z', 1.8) +
    pair(dot(ink, 26, 42, 2.1) + path(snow, 'M19 46L22 53L25 47Z', 1.4))],

  ['#f177bf', '#c345a0',
    path('none', 'M32 10V20', 3) + dot(aqua, 32, 9, 4.2, 2) +
    pair(path('#7675cf', 'M18 19Q5 16 5 37Q9 45 17 40Z', 2.4)) +
    path('#dbe3ff', 'M13 29Q13 17 24 17H40Q51 17 51 29V40Q51 52 39 52H25Q13 52 13 40Z', 2.4) +
    path(ink, 'M16 31Q16 25 22 25H42Q48 25 48 31V35Q48 40 42 40H22Q16 40 16 35Z') +
    pair(path('none', 'M21 34Q24 26 27 34', 3, aqua)) +
    path(rose, 'M28 44H36V49C36 56 28 56 28 49Z', 1.8) +
    path(ink, 'M26 42Q32 39 38 42Q32 50 26 42Z')]
]

const faces = portraits.map(([base, shade, art]) =>
  `<svg class="avatar-art" xmlns="http://www.w3.org/2000/svg" width="100%" height="100%"
    viewBox="0 0 64 64" aria-hidden="true" focusable="false" stroke-linejoin="round" stroke-linecap="round">
    ${dot(base, 32, 32, 32)}
    ${path(shade, 'M0 32Q32 56 64 32A32 32 0 0 1 0 32')}
    ${art}
    <circle cx="32" cy="32" r="31" fill="none" stroke="white" stroke-opacity=".4" stroke-width="2"/>
  </svg>`)

export function avatarArt(index) {
  return Number.isInteger(index) ? faces[index - avatarEmoji.length] ?? '' : ''
}

export function avatarIndex(name, choice) {
  const count = avatarEmoji.length + faces.length
  if (Number.isInteger(choice) && choice >= 0 && choice < count) return choice
  return Array.from(name).reduce((a, c) => a * 17 % 997 + c.codePointAt(0), 0) % count
}
