// Inline illustrations with fixed geometry, ready to repeat across the board.
export const animalNames = [
  ['Fox', 'Αλεπού'], ['Panda', 'Πάντα'], ['Cat', 'Γάτα'], ['Frog', 'Βάτραχος'],
  ['Octopus', 'Χταπόδι'], ['Lion', 'Λιοντάρι'], ['Bunny', 'Κουνέλι'], ['Owl', 'Κουκουβάγια'],
  ['Shark', 'Καρχαρίας'], ['Dog', 'Σκύλος'], ['Pig', 'Γουρουνάκι'], ['Koala', 'Κοάλα'],
]

const ink = '#20173e', snow = '#fff9ed', blush = '#ff789a', gold = '#ffce47'
const path = (d, color, w = 0) => `<path d="${d}" fill="${color}" stroke-width="${w}"/>`
const oval = (x, y, rx, ry, color, w = 0) =>
  `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${color}" stroke-width="${w}"/>`
const mirror = shape => shape + `<g transform="translate(64 0) scale(-1 1)">${shape}</g>`
const eyes = (x, y, r = 4) => mirror(oval(x, y, r, r + .7, ink) + oval(x - 1, y - 1.5, 1.6, 1.6, 'white'))
const smile = y => path(`M26 ${y}q6 7 12 0`, 'none', 2.8)
const nose = y => path(`M27 ${y}q5 -3 10 0q1 3 -5 7q-6 -4 -5 -7`, ink)
const cheeks = (x, y) => mirror(oval(x, y, 4, 2.6, blush))

const faces = [
  // Fox
  path('M7 29Q3 16 6 4Q19 6 25 15Q32 13 39 15Q45 6 58 4Q61 16 57 29L62 40Q54 51 39 55Q32 62 25 55Q10 51 2 40Z', '#ff8337', 3) +
    mirror(path('M10 10Q18 13 20 18L11 25Z', '#9c3e49')) +
    path('M5 40Q20 36 32 46Q44 36 59 40Q51 49 38 53Q32 60 26 53Q13 49 5 40', snow) +
    eyes(19, 34) + nose(44),

  // Panda
  mirror(oval(12, 14, 10, 10, '#514574', 3)) +
    oval(32, 35, 28, 25, snow, 3) +
    mirror(path('M11 37Q12 23 23 24Q31 26 25 37Q16 49 11 37', ink) +
      oval(20, 32, 3.2, 3.2, 'white')) +
    cheeks(14, 45) + nose(40) + smile(48),

  // Tabby
  path('M5 36L6 6Q16 7 23 15Q32 12 41 15Q48 7 58 6L59 36C62 66 2 66 5 36Z', gold, 3) +
    mirror(path('M10 13L18 19L10 25Z', blush) + path('M19 18L25 16L25 25Z', '#e48024')) +
    path('M28 15H36L32 27Z', '#e48024') + eyes(19, 34) +
    mirror(path('M14 41L2 39M14 45L3 48M32 44Q28 51 23 46', 'none', 2.7)) +
    path('M27 39Q32 36 37 39L32 44Z', blush, 2),

  // Frog
  oval(32, 37, 29, 21, '#64e36b', 3) +
    mirror(oval(17, 21, 13, 14, '#64e36b', 3) + oval(17, 21, 9.5, 10, snow)) +
    eyes(18, 22, 5) + cheeks(12, 39) +
    path('M18 40Q32 46 46 40Q33 60 18 40Z', ink) + oval(32, 48, 6, 2.3, blush),

  // Octopus
  path('M11 39C-5 -3 69 -3 53 39Q58 46 61 39Q64 56 48 52Q49 63 39 56L32 49L25 56Q15 63 16 52Q0 56 3 39Q6 46 11 39Z', '#ff6289', 3) +
    mirror(oval(21, 44, 5, 10, '#ff85ab', 2.3)) +
    oval(21, 16, 5, 3, '#ffb9cf') + eyes(18, 29, 4.5) +
    oval(32, 36, 7, 7, '#ffb4bc', 2.5) + oval(32, 36, 3, 3, ink),

  // Lion
  path('M23 7Q32 -2 41 7Q56 5 56 20Q66 27 59 39Q61 51 47 54Q40 65 32 59Q24 65 17 54Q3 51 5 39Q-2 27 8 20Q8 5 23 7Z', '#d66926', 3) +
    mirror(oval(15, 20, 7, 7, gold, 2)) + oval(32, 33, 20, 19, gold, 2.5) +
    eyes(21, 31, 3.6) + mirror(oval(27, 43, 7.5, 7, snow)) + nose(38),

  // Bunny
  path('M16 26C-3 -1 23 -11 27 22L37 22C41 -11 67 -1 48 26C66 39 54 61 32 61C10 61 -2 39 16 26Z', snow, 3) +
    mirror(path('M19 24Q9 5 15 8Q20 8 23 22Z', blush)) +
    eyes(20, 38) + cheeks(16, 46) + smile(48) +
    path('M28 44Q32 42 36 44L32 49Z', blush, 1.6),

  // Owl
  path('M9 22L6 5L25 13Q32 11 39 13L58 5L55 22C72 73 -8 73 9 22Z', '#b08bff', 3) +
    mirror(oval(19, 31, 13.5, 14, snow, 2.5)) + eyes(20, 31, 7.2) +
    path('M25 40L32 35L39 40L32 49Z', gold, 2.3) +
    path('M22 50L26 53L29 50M35 50L38 53L42 50', 'none', 2),

  // Shark
  path('M22 16L38 3L39 15Q53 19 54 33L62 43L52 44C45 63 19 63 12 44L2 43L10 33Q11 20 22 16Z', '#45bfff', 3) +
    path('M13 40Q32 30 51 40C43 62 21 62 13 40', snow) + eyes(20, 28) +
    path('M19 39Q32 42 45 39Q32 60 19 39Z', ink) +
    path('M23 40L26 44L29 40L32 46L35 40L38 44L41 40Z', snow),

  // Puppy
  oval(32, 34, 24, 25, '#fff0d3', 3) +
    mirror(path('M22 12Q18 30 9 39C-6 40 4 5 22 12Z', '#a46343', 3)) +
    oval(42, 30, 8, 10, '#df9458') + eyes(21, 31) +
    path('M27 46V51C27 61 37 61 37 51V46Z', blush, 2.5) +
    mirror(path('M32 44Q27 51 22 45', 'none', 2.5)) + nose(38),

  // Piglet
  mirror(path('M27 17C15 2 -1 7 5 27L16 32Z', '#ee6391', 3)) +
    oval(32, 34, 27, 24, '#ffabc6', 3) + eyes(18, 29, 3.6) +
    oval(32, 43, 14, 10, '#ff719d', 2.5) + mirror(oval(27, 43, 2.5, 4, ink)),

  // Koala
  mirror(oval(15, 23, 13, 15, '#aac2e0', 3) + oval(14, 23, 8, 9, '#ffc9c0')) +
    oval(32, 36, 23, 22, '#bcd4ea', 3) + oval(32, 48, 13, 8, snow) +
    eyes(19, 34, 3.7) + oval(32, 40, 6, 9, ink) + oval(30, 36, 2, 2, '#9ba7c4'),
]

const artwork = faces.map(face =>
  `<svg class="animal-art" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" aria-hidden="true" focusable="false" stroke="${ink}" stroke-linejoin="round" stroke-linecap="round">${face}</svg>`,
)

export function animalArt(index) {
  return Number.isInteger(index) ? artwork[index] ?? '' : ''
}
