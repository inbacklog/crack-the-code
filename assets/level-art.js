// The vault changes finish as the raccoon works through the four chapters.
const finishes = [
  ['#d097ff', '#824ada', '#3a217f'],
  ['#80fff2', '#159ab4', '#163477'],
  ['#ff9fc6', '#d03e93', '#722166'],
  ['#ffe597', '#ff912e', '#922f50'],
]

const glint = (x, y, size) =>
  `<path transform="translate(${x} ${y}) scale(${size})" fill="#ffed94" d="M0-10Q1-1 8 0Q1 1 0 10Q-1 1-8 0Q-1-1 0-10Z"/>`

export function vaultArt(chapter = 0) {
  const [light, mid, deep] = finishes[chapter] || finishes[0]
  return `<svg xmlns="http://www.w3.org/2000/svg" class="vault-art" viewBox="0 0 150 100" aria-hidden="true" focusable="false">
    <ellipse cx="76" cy="90" rx="66" ry="6" fill="#090d2e" opacity=".6"/>
    <g stroke="#19113f" stroke-linecap="round" stroke-linejoin="round" stroke-width="2.8">
      <path d="M75 26L114 15L132 21Q139 24 139 33V79Q139 85 124 90H74Z" fill="${deep}"/>
      <path d="M119 18L132 23Q137 25 137 32V74L132 41L118 37Z" stroke="none" fill="${mid}"/>
      <g transform="skewY(-4)">
        <rect x="64" y="23" width="60" height="75" rx="9" fill="${mid}"/>
        <path d="M67 43V33Q67 26 74 26H114Q121 26 121 32" stroke="${light}" fill="none"/>
        <rect x="70" y="32" width="46" height="58" rx="6" fill="${deep}"/>
        <rect x="73" y="36" width="40" height="51" rx="4" fill="${mid}" stroke="none"/>
        <path d="M76 37H111L75 73Z" fill="${light}" opacity=".45" stroke="none"/>
        <path d="M113 42h7v11h-7zM113 68h7v11h-7z" fill="#ffce49" stroke-width="2"/>
      </g>
      <circle cx="92" cy="55" r="17" fill="#dc6520"/>
      <circle cx="92" cy="53" r="15" fill="#ffcc38" stroke-width="1.8"/>
      <path d="M80 53A12 12 0 0 1 102 46" stroke="#fff499" fill="none"/>
      <path d="M92 40v3m13 10h-3M92 66v-3m9-19-2 2m0 14 2 2M83 44l2 2" stroke="#89324a" stroke-width="2"/>
      <circle cx="92" cy="53" r="7" fill="#ff9e26" stroke="#8e4021" stroke-width="2"/>
      <path d="M89 51q2-4 6-1" stroke="#ffed91" fill="none"/>
      <path d="M44 88C7 98 18 68 4 65C28 49 31 79 46 72Z" fill="#b9c3e3"/>
      <path d="M11 63Q18 61 24 65Q17 65 14 74L9 67L7 65ZM17 80Q20 72 29 70L35 75Q26 77 25 87L20 85Z" stroke="none" fill="#343157"/>
      <path d="M31 87Q21 61 44 51L66 59L62 89Z" fill="#343878"/>
      <path d="M31 79Q27 68 38 62" fill="none" stroke="#7677f3"/>
      <path d="M44 91Q26 95 26 88Q27 77 38 79Q46 79 44 91ZM72 90Q54 94 52 89Q52 78 63 79Q71 79 72 90Z" fill="#343157"/>
      <g transform="rotate(-8 44 41)">
        <path d="M18 37Q8 20 17 7Q28 8 37 22H53Q64 9 73 9Q80 23 70 39Z" fill="#dfebff"/>
        <path d="M21 27Q16 18 20 13L31 23ZM59 25L70 15Q73 22 67 31Z" fill="#ff8bab" stroke-width="2"/>
        <path d="M13 44Q14 15 43 15Q74 16 75 44Q63 76 35 69Q18 65 13 44Z" fill="#343878"/>
        <path d="M16 40Q22 15 50 19Q28 20 16 40" fill="#808efb" stroke="none"/>
        <path d="M18 43Q29 23 53 24Q72 24 73 44L78 51H72Q52 83 14 49L20 48Z" fill="#becae2"/>
        <path d="M18 49Q30 46 47 50Q64 46 74 49Q62 67 48 65Q33 64 18 49" stroke="none" fill="#fff5df"/>
        <path d="M19 48C31 33 33 31 49 40Q60 28 72 46Q64 56 50 48Q36 56 19 48" fill="#29264a" stroke="none"/>
        <path d="M30 36L47 41Q36 53 30 36ZM53 41L68 36Q64 51 53 41Z" fill="white" stroke-width="2"/>
        <path d="M39 40l1 2M61 39v2" stroke-width="4"/>
        <path d="M40 41h.2M62 40h.2" stroke="white" stroke-width="1.25"/>
        <path d="M28 33Q31 30 36 31M60 32L65 31" fill="none" stroke-width="2.3"/>
        <path d="M46 48Q50 46 55 48Q53 55 46 48" fill="#19113f" stroke-width="1.8"/>
        <path d="M36 53Q45 60 56 54Q46 66 36 53Z" fill="white" stroke-width="1.8"/>
      </g>
      <path d="M40 67Q60 69 70 55L79 65Q58 87 36 78" fill="#464b99"/>
      <path d="M44 70Q55 73 66 63" fill="none" stroke="#858afa"/>
      <path d="M67 59Q68 48 78 50L87 52Q92 57 84 58Q90 62 81 64Q74 70 67 59Z" fill="#393960"/>
      <g fill="#ffb626" stroke-width="2">
        <path d="M112 78h22v12q-11 5-22 0Z"/>
        <path d="M112 84q11 4 22 0" fill="none" stroke="#b53a35"/>
        <ellipse cx="123" cy="78" rx="11" ry="3.5" fill="#ffea6c"/>
        <ellipse cx="102" cy="91" rx="10" ry="3.5" fill="#ffd543"/>
      </g>
    </g>
    ${glint(95, 10, .93)}${glint(143, 57, .81)}${glint(8, 41, .67)}${glint(113, 78, .65)}
  </svg>`
}
