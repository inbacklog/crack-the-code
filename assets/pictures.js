import { alphabet } from '../game.js'
import { animalArt, animalNames } from './animals.js'

const colors = [
  ['Red heart','Κόκκινη καρδιά','#ff354b','#ad123e','#fff4ed','M32 46 18 32C8 20 24 11 32 22 40 11 56 20 46 32Z'],
  ['Orange sun','Πορτοκαλί ήλιος','#ff8a19','#d84910','#52260c','M32 13 36 21 45 19 43 28 51 32 43 36 45 45 36 43 32 51 28 43 19 45 21 36 13 32 21 28 19 19 28 21Z'],
  ['Yellow star','Κίτρινο αστέρι','#ffde2a','#d9970c','#603a0e','M32 13 38 25 51 27 41 36 44 49 32 42 20 49 23 36 13 27 26 25Z'],
  ['Green leaf','Πράσινο φύλλο','#32d45d','#128445','#09452f','M47 16Q12 17 20 40L38 25 23 44Q46 51 47 16ZM16 49 21 38 26 43Z'],
  ['Turquoise drop','Τιρκουάζ σταγόνα','#1be2da','#07959a','#083c57','M32 12C26 22 18 28 18 36A14 14 0 0 0 46 36C46 28 38 22 32 12Z'],
  ['Blue moon','Μπλε φεγγάρι','#2870ff','#162ea6','#fff','M39 15A18 18 0 1 0 49 41A16 16 0 0 1 39 15Z'],
  ['Purple diamond','Μοβ διαμάντι','#9741ed','#541798','#fff','M13 26 22 16H42L51 26 32 48ZM18 27H46L39 20H25Z'],
  ['Pink flower','Ροζ λουλούδι','#ff79ca','#cd338e','#69205b','M25 22C24 10 40 10 39 22 52 16 55 35 44 35 54 46 37 53 32 43 27 53 10 46 20 35 9 35 12 16 25 22ZM32 27a5 5 0 1 0 .1 0'],
  ['Brown triangle','Καφέ τρίγωνο','#9b572f','#512919','#fff4d6','M32 15 50 46H14Z'],
  ['Grey square','Γκρι τετράγωνο','#94a2b9','#58657c','#202442','M19 19H45V45H19ZM25 25H39V39H25Z'],
  ['White cross','Λευκός σταυρός','#fafbff','#acbdda','#373152','M27 16H37V27H48V37H37V48H27V37H16V27H27Z'],
  ['Black bolt','Μαύρη αστραπή','#171726','#070614','#f6f7ff','M36 12 18 35H29L26 52 46 28H34Z'],
]

const pictures = pool => pool === 'animals' || pool === 'colors'
function pictureName(pool, key, t) {
  const index = alphabet({pool}).indexOf(key)
  const item = (pool === 'animals' ? animalNames : colors)[index]
  return item ? t(item[0],item[1]) : ''
}

// Only static local art goes into SVG markup. Text and custom pools use the
// existing escaped text path in the editor and textContent in the notes.
function picture(pool,key) {
  const index = alphabet({pool}).indexOf(key)
  if (index < 0 || !pictures(pool)) return ''
  if (pool === 'animals') return animalArt(index)
  const [, , fill, edge, ink, shape] = colors[index]
  return `<svg viewBox="0 0 64 64" class="color-art" aria-hidden="true" focusable="false">
    <circle cx="32" cy="32" r="30" fill="${edge}" stroke="#ffffff85" stroke-width="2"/>
    <circle cx="32" cy="30" r="28" fill="${fill}"/>
    <path d="M13 15Q29 0 48 13" fill="none" stroke="#fff" opacity=".39" stroke-width="4" stroke-linecap="round"/>
    <path d="${shape}" fill-rule="evenodd" fill="${ink}"/>
  </svg>`
}

export { pictures, pictureName, picture }
