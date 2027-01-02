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
  ['Robot pup', 'Σκυλάκι ρομπότ'],
  ['Monster wink', 'Τερατάκι με ένα μάτι'],
  ['Lime alien', 'Εξωγήινος λάιμ'],
  ['Captain Octopus', 'Καπετάν Χταπόδι'],
  ['Detective fox', 'Αλεπού ντετέκτιβ'],
  ['Disco dino', 'Ντίνο ντίσκο'],
  ['DJ koala', 'Κοάλα DJ'],
  ['Ninja kitten', 'Γατάκι νίντζα'],
  ['Bubblegum ghost', 'Φαντασματάκι τσιχλόφουσκα'],
  ['Pharma Llama', 'Λάμα φαρμακοποιός'],
  ['Sleepy capybara', 'Καπιμπάρα σε σιέστα'],
  ['Sushi sensei', 'Δάσκαλος σούσι'],
  ['Karaoke cactus', 'Κάκτος καραόκε'],
  ['Keykeeper mouse', 'Ποντίκι κλειδοκράτορας'],
  ['Gem penguin', 'Πιγκουίνος των διαμαντιών'],
  ['Phoenix', 'Φοίνικας'],
  ['Vault king', 'Βασιλιάς των θησαυρών'],
  ['Fire Fox', 'Πύρινη αλεπού'],
  ['Golden Llama', 'Χρυσό λάμα'],
  ['Celestial Dragon', 'Ουράνιος δράκος'],
  ['Diamond Llama', 'Διαμαντένιο λάμα'],
  ['Cyber Cat', 'Κυβερνογάτα'],
  ['Cosmic Octopus', 'Κοσμικό χταπόδι']
]
export const avatarCount = avatarEmoji.length + avatarNames.length
// Earned portraits are appended so existing player IDs and saved results stay stable.
export const rewardStars = Object.freeze([3, 12, 30, 54])
export const rewardDays = Object.freeze([3, 7, 14, 30])
export const rewardBlitz = Object.freeze([3, 5])
export const baseAvatarCount = avatarCount - rewardStars.length - rewardDays.length - rewardBlitz.length

export function avatarUnlocked(index, stars = 0, bestStreak = 0, blitzBest = 0) {
  if (!Number.isInteger(index) || index < 0 || index >= avatarCount) return false
  if (index < baseAvatarCount) return true
  const reward = index - baseAvatarCount
  if (reward < rewardStars.length) return Number.isInteger(stars) && stars >= rewardStars[reward]
  const dayIndex = reward - rewardStars.length
  if (dayIndex < rewardDays.length) return Number.isInteger(bestStreak) && bestStreak >= rewardDays[dayIndex]
  return Number.isInteger(blitzBest) && blitzBest >= rewardBlitz[dayIndex - rewardDays.length]
}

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

const llama = (coat, shade, ears) =>
  pair(path(coat, 'M17 25Q9 11 16 6Q21 3 25 21Z', 2.3) +
    path(ears, 'M18 21Q14 13 17 10Q20 12 21 19Z')) +
  path(coat, 'M21 57L22 43Q11 39 15 31Q13 17 25 17H39Q51 17 49 31Q53 39 42 43L43 57Q32 64 21 57Z', 2.3) +
  path(shade, 'M16 33Q24 44 38 39L48 35L41 43V53L23 55V42Q16 40 16 33')
const muzzle = fill =>
  path(fill, 'M21 40C21 29 43 29 43 40C43 50 21 50 21 40Z') +
  path(ink, 'M27 36Q32 33 37 36Q32 43 27 36') +
  path('none', 'M26 41Q29 45 32 41Q35 45 38 41M32 41V38', 1.9)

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
    path(ink, 'M26 42Q32 39 38 42Q32 50 26 42Z')],

  ['#ff9973', '#ef5574',
    pair(path(gold, 'M20 27Q9 20 15 8Q18 19 29 17Z', 2.4) +
      path('none', 'M14 17L19 15', 2, '#c56723')) +
    path('#28dace', 'M10 40Q9 27 19 22L17 18L27 19L32 12L37 19L46 18L45 22Q55 27 54 40C54 61 10 61 10 40Z', 2.4) +
    path('#03a7ab', 'M12 41Q32 53 52 41C50 58 14 58 12 41') +
    dot('white', 32, 32, 12.5, 2.3) + dot('#8363ef', 33, 32, 8.6) +
    eye(34, 32, 6) + dot('white', 31, 29, 2.5) + pair(dot(rose, 16, 39, 2.6)) +
    path(ink, 'M23 45Q32 48 41 45Q32 58 23 45') +
    path(snow, 'M26 46L29 50L31 47Z')],

  ['#815ce9', '#5434ae',
    pair(path('none', 'M26 20L19 10', 3) + dot(aqua, 19, 10, 4, 2)) +
    path('#bded54', 'M9 33C5 7 59 7 55 33Q53 47 37 55Q32 58 27 55Q11 47 9 33Z', 2.4) +
    path('#66ce75', 'M12 36Q32 59 52 36Q47 47 35 54Q32 55 29 54Q17 47 12 36') +
    pair(path(ink, 'M14 28Q24 26 28 40Q14 43 14 28Z') +
      dot('white', 19, 32, 2) + dot('#69dce6', 22, 36, 1.2)) +
    path('none', 'M28 45Q32 49 36 45', 2.4) +
    path('none', 'M21 22Q25 19 30 19', 3, '#efffbe') + star(52, 16)],

  ['#69ebed', '#299bd2',
    path('#f06080', 'M13 40Q10 19 32 19Q54 19 51 40C61 31 63 50 49 49C45 59 36 54 32 50C28 54 19 59 15 49C1 50 3 31 13 40Z', 2.3) +
    pair(path('none', 'M13 40Q13 45 9 42M23 46Q21 50 16 48', 2) +
      dot('#ffa085', 18, 40, 2.5)) +
    path('#38356d', 'M10 30L5 16L16 18Q32-4 48 18L59 16L54 30Q32 25 10 30Z', 2.4) +
    path('none', 'M10 21L17 22Q32 2 47 22L54 21', 2.5, gold) +
    dot(snow, 32, 18, 5.7, 1.3) + pair(dot(ink, 29.8, 18.5, 1.3)) +
    path(snow, 'M29 22V25H35V22') +
    path('none', 'M17 29L38 35L49 28', 2.5) + dot(ink, 41, 34, 6.8) +
    eye(23, 35, 4.4) + dot('#ffa58f', 32, 43, 4.9, 2) + dot(ink, 32, 43, 2.1)],

  ['#68c6ff', '#4b83df',
    pair(path('#ff8c35', 'M11 31L8 13L27 24Z', 2.3) + path('#ac4748', 'M14 28L12 20L21 26Z')) +
    path('#ff983e', 'M8 40L14 34Q14 17 32 17Q50 17 50 34L56 40L49 41L52 45L32 56L12 45L15 41Z', 2.4) +
    path(snow, 'M13 43L20 39Q27 39 32 44Q37 39 44 39L51 43L32 54Z') +
    path('#b86e39', 'M16 24Q16 10 32 10Q48 10 48 24Z', 2.3) +
    path('none', 'M27 21L30 12M37 21L34 12', 2, '#824337') +
    dot('#e79c4f', 32, 9, 3.2, 1.7) +
    path('#fac76f', 'M12 27Q32 14 52 27L50 30Q32 25 14 30Z', 2.2) +
    eye(22, 35) + path(ink, 'M27 43Q32 41 37 43L32 48Z') +
    path('none', 'M47 43L53 50', 6) + path('none', 'M48 44L53 50', 2.4, gold) +
    dot('#b9fbf9', 42, 36, 9.5, 2.6) + eye(41, 36, 5.2) +
    path('none', 'M43 29L48 34', 2.5, 'white')],

  ['#ef69df', '#9342bc',
    path('#ff6146', 'M15 31L9 22L18 21L16 11L27 15L32 5L38 15L48 11L46 21L55 22L49 31Z', 2.4) +
    path('#7bdf74', 'M11 39C9 10 55 10 53 39C52 62 12 62 11 39Z', 2.5) +
    path('#cdff96', 'M14 43Q32 32 50 43Q46 54 32 54Q18 54 14 43') +
    path(ink, 'M7 25Q32 22 57 25L54 31L50 31C48 44 36 41 34 31H30C28 41 16 44 14 31H10Z', 1.8) +
    pair(path('#44ccec', 'M15 27H30L26 32H17Z')) +
    path('none', 'M20 27L17 31M45 27L40 34', 2.5, 'white') +
    pair(dot(ink, 27, 41, 1.8)) +
    path(ink, 'M21 45Q32 48 43 45Q32 56 21 45Z') +
    path('white', 'M36 46L38 49L40 45Z') + star(53, 26)],

  ['#ffb837', '#f07642',
    path('none', 'M10 35C7-2 57-2 54 35', 7) + path('none', 'M10 34C7 0 57 0 54 34', 2, aqua) +
    pair(dot('#aaa4ed', 14, 26, 10, 2.3) + dot('#fdadd7', 14, 26, 5.8)) +
    path('#cbc6ff', 'M11 38C11 9 53 9 53 38C53 61 11 61 11 38Z', 2.3) +
    pair(path('#4d47b6', 'M6 31H13Q16 31 16 34V44Q16 47 13 47H8Q3 40 6 31Z', 2.3) +
      path('none', 'M11 35V43', 3, aqua) + path('none', 'M18 35Q21 30 24 35', 2.8) + dot(rose, 21, 41, 2.7)) +
    path(ink, 'M26 39Q26 31 32 31Q38 31 38 39Q38 44 32 44Q26 44 26 39Z') +
    dot('white', 30, 35, 1.5) + path('none', 'M29 47Q32 50 35 47', 2.2)],

  ['#5ae5bf', '#009eac',
    path('#393260', 'M9 37L10 11L25 20Q32 18 39 20L54 11L55 37C55 63 9 63 9 37Z', 2.4) +
    pair(path(rose, 'M14 24L14 18L21 22Z')) +
    path('#ff4a55', 'M47 27L56 16L56 26L61 33L50 33ZM9 26Q32 22 55 26V33H9Z', 1.9) +
    path('#ffc990', 'M13 34Q32 29 51 34Q52 47 32 40Q12 47 13 34Z', 2) +
    pair(eye(22, 37, 3.6)) + star(32, 28) +
    pair(path('none', 'M17 46L23 45M19 50L24 48', 1.6, '#aca2ff'))],

  ['#5245ad', '#342976',
    star(13, 17) + star(53, 35, aqua) +
    path('#ffb6e0', 'M9 49Q13 45 13 32C13 5 51 5 51 32Q51 44 55 49Q49 56 43 50Q39 60 32 52Q25 60 21 50Q15 56 9 49Z', 2.4) +
    path('#ef7ec7', 'M11 49Q20 41 24 47Q31 54 40 47Q45 43 53 49Q49 53 43 48Q40 57 32 50Q24 57 21 48Q15 53 11 49') +
    pair(eye(23, 32, 4.8) + dot(rose, 19, 39, 2.8)) +
    path(ink, 'M26 37Q32 39 38 37C38 47 26 47 26 37Z') +
    path(snow, 'M27 38L29 42L31 38Z') +
    path('none', 'M21 22Q24 18 30 18', 3.3, snow) + star(47, 16, gold)],

  ['#60f1d0', '#0ba7a0',
    pair(path(snow, 'M17 25C10 12 16 3 19 6Q23 8 24 20Z', 2.2) +
      path('#ff9ac2', 'M18 22Q15 15 18 10Q21 15 21 20Z')) +
    path(snow, 'M21 57L22 42Q12 39 16 31Q13 19 23 17H41Q51 19 48 31Q52 39 42 42L43 57Q32 64 21 57Z', 2.3) +
    path('#ffd7b3', 'M23 45V39H41V45Q32 51 23 45') +
    path('#08b592', 'M20 49L32 54L44 49V56L32 62L20 56Z', 2) + dot(gold, 32, 57, 3.4, 1.5) +
    path(snow, 'M17 25C11 21 16 15 21 17Q23 11 28 14Q34 7 39 15Q47 13 47 20Q47 25 41 24Q36 27 32 23Q26 27 24 23', 2.1) +
    path('none', 'M27 30Q32 27 37 30', 2.8) +
    pair(dot('#c8faff', 22, 30, 7.3, 2.3) + eye(23, 31, 3.7)) +
    path('#ffdfc5', 'M22 40C22 29 42 29 42 40C42 49 22 49 22 40Z') +
    path(ink, 'M28 36Q32 34 36 36Q32 43 28 36') +
    path('none', 'M27 41Q29 44 32 41Q35 44 37 41M32 41V38', 1.8)],

  ['#9f87ff', '#6555c5',
    pair(dot('#a45a39', 17, 22, 6.6, 2.2) + dot('#623439', 17, 22, 3.2)) +
    path('#dc874d', 'M10 44Q14 15 32 17Q50 15 54 44C55 59 9 59 10 44Z', 2.3) +
    pair(path('none', 'M15 33Q19 36 23 33', 2.5) + dot('#ff997c', 18, 38, 2.7)) +
    path('#814541', 'M20 44Q20 32 32 32Q44 32 44 44Q44 52 32 52Q20 52 20 44Z', 1.9) +
    pair(path('none', 'M27 38L29 40', 2.8)) + path('none', 'M28 45H36', 2.2) +
    path('#69eef5', 'M5 45Q11 42 17 46T29 48T41 47T51 45Q55 42 59 45Q32 76 5 45Z', 2.2) +
    path('none', 'M17 51H25M35 54H44', 2.6, snow) +
    dot('#ff9623', 32, 14, 8.2, 2) + dot('#ffe063', 29, 12, 2.3) +
    path('#77df66', 'M32 7Q39 0 44 6Q40 13 32 7Z', 1.8)],

  ['#ffcc39', '#fc7845',
    path(snow, 'M10 33Q10 21 22 21H42Q54 21 54 33V43Q54 54 42 54H22Q10 54 10 43Z', 2.5) +
    path('#d3d4ff', 'M12 43Q32 52 52 43Q52 52 42 52H22Q12 52 12 43') +
    path('#ff624f', 'M6 28Q5 16 19 14Q32 11 45 14Q59 16 58 28Q58 33 53 32Q32 28 11 32Q6 33 6 28Z', 2.4) +
    path('none', 'M12 27L21 16M24 25L33 15M37 25L45 17M49 27L54 22', 3, '#ffb081') +
    path('#173d47', 'M23 27L25 14Q32 11 39 14L41 27Z', 2) +
    path(snow, 'M8 26Q32 22 56 26V33Q32 29 8 33Z', 2) + dot('#ff3258', 32, 28, 3.2) +
    pair(eye(21, 39, 3.6) + dot(rose, 16, 44, 2.5) +
      path(snow, 'M32 43Q26 38 22 47Q28 49 32 43Z', 1.8))],

  ['#fc80b1', '#ca4990',
    path('#8bea72', 'M17 51V43Q5 43 5 29C5 23 13 23 13 29Q13 34 17 34V27C17 8 47 8 47 27V51Q32 61 17 51Z', 2.4) +
    path('none', 'M21 48V41M28 51V47M36 51V47M43 48V41', 2.6, '#2bad70') +
    pair(path('none', 'M21 32Q24 26 27 32', 2.6) + dot('#ff808e', 22, 36, 2.5)) +
    path(ink, 'M27 35Q32 37 37 35C37 47 27 47 27 35Z') +
    path(rose, 'M29 41Q32 38 35 41Q32 45 29 41') +
    path('#ff5290', 'M23 10C24 1 36 3 35 11C44 11 41 23 34 19C31 26 21 22 24 17C15 20 15 9 23 10Z', 2) +
    dot(gold, 29, 14, 4, 1.8) +
    path('#5c4db3', 'M49 34L56 38L44 54L39 51Z', 2.2) +
    dot('#e4e6ff', 53, 34, 7.6, 2.1) + path('none', 'M47 31L59 37', 2.5, '#817ccb') +
    dot('#8bea72', 43, 45, 5, 2)],

  ['#51edce', '#149ab8',
    pair(dot('#b5a9fb', 16, 20, 12.5, 2.4) + dot('#ff90b7', 16, 20, 8, 1.8)) +
    path('#c9beff', 'M11 38Q14 15 32 15Q50 15 53 38C56 55 8 55 11 38Z', 2.4) +
    path(snow, 'M12 38Q18 33 32 39Q46 33 52 38Q52 49 32 51Q12 49 12 38Z') +
    pair(eye(23, 30, 4.5) + dot(rose, 16, 36, 2.5) + path('none', 'M14 39L6 36M14 42L7 44', 2)) +
    path(ink, 'M27 37C27 33 37 33 37 37Q32 44 27 37Z') +
    path(gold, 'M20 46H54V55H48V51H45V55H40V51H20Z', 2.2) +
    dot(gold, 17, 48, 9.2, 2.2) + dot('#168aa7', 17, 48, 3.8, 1.8) +
    path('none', 'M11 47Q12 42 17 42M27 48H39', 2, snow) +
    path(snow, 'M28 43H36V47Q32 50 28 47ZM32 43V47', 1.7) + star(32, 9)],

  ['#ff89ac', '#d2378d',
    path('#313067', 'M11 44C8 24 16 11 29 11L24 6Q33 5 38 12Q55 17 53 44Q32 68 11 44Z', 2.5) +
    path(snow, 'M13 40C13 20 24 13 32 25C40 13 51 20 51 40C51 58 13 58 13 40Z') +
    pair(eye(22, 30, 4) + dot(rose, 18, 37, 2.6)) +
    path('#ffac27', 'M25 35Q32 28 39 35Q32 43 25 35Z', 1.8) +
    path('#55e7ff', 'M15 46L22 39H42L49 46L32 60Z', 2.4) +
    path('#2389ed', 'M17 46H47L32 58Z') +
    path(aqua, 'M24 46L32 40L40 46L32 58Z') +
    path('none', 'M22 40L25 46L32 58L39 46L42 40M17 46H47', 1.6, '#284897') +
    pair(path('#313067', 'M11 34Q4 41 13 50Q17 54 22 47Q23 44 11 34Z', 2.3)) +
    star(27, 44, 'white') + star(52, 18, gold)],

  ['#4346ac', '#372372',
    path('#ff4c36', 'M32 58C15 53 4 41 6 24L15 30C9 19 18 10 23 8Q22 18 27 19Q28 10 38 3Q36 11 43 16L45 11Q54 18 49 30L58 24Q59 49 32 58Z', 2.3) +
    path('#ff9824', 'M32 55Q13 48 10 33L21 38Q15 29 21 20L30 26L37 12Q38 22 44 22L43 34L54 32Q49 50 32 55Z') +
    path('#ffdd45', 'M32 55L20 44L23 43L19 28L27 32L32 21L37 32L45 28L41 43L44 44Z') +
    pair(path(snow, 'M12 25L28 32C28 42 15 43 12 25Z', 1.9) + eye(23, 34, 3.4) +
      path('none', 'M12 25L28 32', 2.7)) +
    path('#ff7022', 'M25 40L32 35L39 40Q33 42 32 49Z', 2.2) +
    path('#fffbd4', 'M29 40L32 37L35 39Z') +
    star(32, 26, 'white') + star(11, 16, gold) + star(53, 44, gold)],

  ['#be85fe', '#6430b0',
    pair(path('#aab6e8', 'M12 38L7 17Q18 16 25 27Z', 2.4) + path(rose, 'M14 30L11 21L21 26Z')) +
    path('#bec9ed', 'M7 43L12 36L9 35Q12 18 32 18Q52 18 55 35L52 36L57 43Q32 69 7 43Z', 2.5) +
    path(snow, 'M10 44Q17 48 32 37Q47 48 54 44Q32 64 10 44Z') +
    pair(path('#343152', 'M9 42Q17 22 26 31L31 36Q20 47 9 42Z') +
      path(snow, 'M16 31L28 35Q20 44 16 31Z') + dot(ink, 23, 35, 2.7)) +
    path(ink, 'M27 41C27 38 37 38 37 41Q32 48 27 41Z') +
    path(snow, 'M24 46Q34 49 42 43Q34 56 24 46Z', 1.8) +
    path(gold, 'M17 26L13 9L25 16L32 4L39 16L51 9L47 26Q32 21 17 26Z', 2.2) +
    path('none', 'M18 22Q32 18 46 22', 2.5, '#eb8529') +
    path(aqua, 'M27 18L32 11L37 18L32 24Z', 1.9) +
    pair(dot('#f32e7f', 21, 20, 2.1, 1)) + star(49, 13, snow)],

  ['#6250c4', '#3c205f',
    pair(path('#ff5733', 'M13 34Q7 24 11 10L28 21Z', 2.4) +
      path('#762444', 'M15 28L13 16L22 23Z')) +
    path('#ff8326', 'M10 38L14 28Q18 19 27 18H37Q46 19 50 28L54 38L58 35Q57 49 32 57Q7 49 6 35Z', 2.4) +
    path('#ff4326', 'M31 31C20 24 21 16 24 12L28 16Q27 9 36 4Q34 10 39 15L43 12Q46 24 31 31Z', 2.2) +
    path('#ffed62', 'M31 28Q24 23 25 19L31 21L33 13Q40 22 31 28') +
    path(snow, 'M9 39Q19 35 32 44Q45 35 55 39Q45 51 32 55Q19 51 9 39') +
    pair(path(ink, 'M15 29L28 34Q18 41 15 29') + dot('white', 21, 33, 1.15) +
      path('#f54522', 'M12 40L23 40L16 43ZM18 45L25 42L22 47Z')) +
    path(ink, 'M27 42Q32 39 37 42Q32 50 27 42') +
    path('none', 'M26 47Q32 52 38 47', 2) + star(8, 27, gold) + star(52, 45, gold)],

  ['#e84986', '#912462',
    llama(gold, '#f5861b', '#c94a36') +
    path('#ffae1a', 'M16 25Q11 17 21 16Q22 10 29 13Q36 6 40 14Q50 12 49 21Q48 26 40 23Q35 27 30 23Q24 27 21 23Z', 2.1) +
    path('#fff49c', 'M16 21Q16 17 23 18Q23 13 30 15Q35 9 39 16Q45 13 47 19Q35 15 16 21') +
    eye(23, 30, 4.1) + path('none', 'M37 31Q41 26 45 31', 2.9) +
    pair(dot('#ff8453', 19, 36, 2.5)) + muzzle('#fff5b4') +
    path('#d92852', 'M20 47L32 52L44 47V55L32 60L20 55Z', 2) +
    dot('#ffab19', 32, 55, 6.3, 2) + star(32, 55, '#fff68d') +
    star(48, 14, 'white') + star(9, 33, '#fff79f') + star(53, 46, snow)],

  ['#315686', '#26165a',
    pair(path(gold, 'M17 25L9 16L16 17L18 6L23 16L27 12L24 25Z', 2.3) +
      path('#018c85', 'M20 24L5 22L10 34L5 39L22 46Z', 2.3)) +
    path('#16ce92', 'M10 36L14 25Q28 8 45 21L50 25L54 36L46 48L41 49L32 60L23 49L18 48Z', 2.4) +
    pair(path(snow, 'M13 26L29 32Q19 42 13 26Z', 1.8) + dot(ink, 22, 32, 3.2) +
      path('none', 'M13 24L28 30', 3, '#c7ffbf')) +
    path('#a6ffbb', 'M17 43C17 32 47 32 47 43Q47 52 32 53Q17 52 17 43Z', 2.1) +
    pair(dot(ink, 26, 40, 2) + path('none', 'M25 44C12 38 10 49 7 39', 3.2, gold) +
      path('white', 'M19 45L25 46L23 51Z', 1.3)) +
    path(aqua, 'M24 18L32 6L40 18L32 29Z', 2.2) + path('#0582bc', 'M26 18H38L32 26Z') +
    star(32, 16, 'white') + star(53, 24, snow) + star(16, 51, gold)],

  ['#5950cf', '#302284',
    llama('#73fff2', '#1abac9', '#1b89ca') +
    pair(path('#2dd7e8', 'M16 25L25 20L19 34L16 32Z') + path('#b9fbff', 'M19 34L25 20L31 24Z')) +
    path('#20cce3', 'M14 20L21 12L27 14L32 4L37 14L43 12L50 20L42 25L32 22L22 25Z', 2.1) +
    pair(path('#d8ffff', 'M16 20L21 14L26 16L22 22Z') + path('#1588cc', 'M23 23L27 15L32 21Z')) +
    path('#aaffff', 'M25 16L32 5L39 16L32 25Z', 1.8) +
    path('#239ff0', 'M27 16H37L32 23Z') + path('white', 'M27 15L32 8V15Z') +
    pair(eye(23, 30, 4.1) + path('#2185c7', 'M16 35L19 33L22 35L19 38Z')) + muzzle('#ebffff') +
    path('#4650ad', 'M20 47L32 52L44 47V55L32 60L20 55Z', 2) +
    path(aqua, 'M24 54L28 50H36L40 54L32 62Z', 2) + path('#0794dc', 'M26 54H38L32 60Z') +
    star(10, 28, snow) + star(54, 35, aqua) + star(17, 47, snow)],

  ['#ff70bf', '#883ed3',
    path('#484478', 'M9 40L11 10L25 18H39L53 10L55 40L46 51L32 56L18 51Z', 2.6) +
    pair(path(aqua, 'M14 24L15 16L22 21Z') +
      path('#979cf6', 'M8 28H14V42H8L5 36Z', 2.1) +
      path('none', 'M12 44H21L25 49', 2.1, '#f764c2')) +
    path(ink, 'M11 33Q11 25 19 25H45Q53 25 53 33Q53 42 42 42L32 39L22 42Q11 42 11 33Z', 2.2, '#cbdcff') +
    pair(path(aqua, 'M16 30L28 33L25 37H19Z') + path(snow, 'M20 32L25 34L23 36Z')) +
    path(gold, 'M31 9H39L33 16H38L27 28L30 20H25Z', 1.7) +
    path(rose, 'M28 42H36L32 46Z', 1.4) +
    path('none', 'M26 48Q30 50 32 46Q34 50 38 48', 2, snow) + star(48, 26, snow)],

  ['#32448b', '#27144f',
    path('#bd70ff', 'M15 36C1 0 63 0 49 36C55 25 64 35 58 44Q56 54 45 51Q42 63 32 53Q22 63 19 51Q8 54 6 44C0 35 9 25 15 36Z', 2.4) +
    path('#8242d2', 'M11 41Q32 51 53 41C57 37 57 44 51 46L45 45L40 53L32 49L24 53L19 45L13 46Z') +
    pair(path('none', 'M19 51L21 46M32 53L32 48M10 40Q12 46 16 42M23 51L26 48', 2) +
      dot('#ffa3e0', 18, 38, 2.6) + eye(23, 32, 4.5)) +
    path(ink, 'M27 37Q32 39 37 37C37 47 27 47 27 37Z') +
    path(rose, 'M29 42Q32 40 35 42Q32 45 29 42') +
    path(gold, 'M16 17Q6 17 20 21C50 26 63 20 47 17L45 13C84 20 34 38 8 21Q3 14 18 13Z', 1.8) +
    path('none', 'M18 18Q24 11 33 12', 3.2, '#f8c5ff') +
    star(41, 12, snow) + star(9, 28, aqua) + star(53, 23, snow)]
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
  if (Number.isInteger(choice) && choice >= 0 && choice < avatarCount) return choice
  return Array.from(name).reduce((a, c) => a * 17 % 997 + c.codePointAt(0), 0) % baseAvatarCount
}
