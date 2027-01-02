import { isBoss, levels, levelScore, perChapter, starsFor } from './levels.js'
import { vaultArt } from './level-art.js'
import { icon } from '../icons.js'
import { label } from '../settings.js'

const chapterOf = level => Math.floor((level.number - 1) / perChapter)
export const chapterStart = index => index * perChapter + 1
const captions = [
  ['The rooftops', 'Στις ταράτσες'],
  ['The museum', 'Στο μουσείο'],
  ['The bank', 'Στην τράπεζα'],
  ['The big heist', 'Η μεγάλη ληστεία'],
]
const star = (lit = true) => `<svg aria-hidden="true" viewBox="0 0 32 32" class="vault-star${lit ? ' lit' : ''}">
  <path d="M16 2 20.6 10.8 30.5 12.5 23.6 19.8 24.9 29.5 16 25.2 7.1 29.5 8.4 19.8 1.5 12.5 11.4 10.8Z"/>
  <path class="shine" d="M16 5.4 16 16.4 5 13.6 12.7 12.2Z"/>
</svg>`

export function createLevelUI({t, btn, primary}) {
  const title = level => (isBoss(level) ? 'Boss ' : t('Level ', 'Επίπεδο ')) + level.number
  const tries = n => n === 1 ? t('1 guess', '1 προσπάθεια') : t(`${n} guesses`, `${n} προσπάθειες`)
  const target = n => n === 1 ? t('First try', 'Με την πρώτη') : t('Up to ', 'Έως ') + tries(n)
  const stars = n => `<span class="vault-stars" role="img" aria-label="${t(`${n} of 3 stars`, `${n} από 3 αστέρια`)}">
    ${[1,2,3].map(i => star(i <= n)).join('')}</span>`
  const total = progress => `<span class="star-total">${star()} ${progress.stars} / ${levels.length * 3}</span>`
  const memoryNotice = progress => progress.saved ? '' : `<p class="tiny">${t(
    'Storage is unavailable. Progress lasts until you refresh or close this tab.',
    'Η αποθήκευση δεν είναι διαθέσιμη. Η πρόοδος χάνεται με ανανέωση ή κλείσιμο της καρτέλας.')}</p>`
  const rule = level => `${level.length} × ${label(level.pool,t)} · <span>${label(level.difficulty,t)}</span>`
  const bossRule = () => t('Crack both codes. The one that takes more guesses sets your stars.',
    'Βρες και τους δύο κωδικούς. Για τα αστέρια μετρά ο μεγαλύτερος αριθμός προσπαθειών.')
  const bossLimit = level => t(`${tries(level.attempts)} per code`, `${tries(level.attempts)} ανά κωδικό`)
  const bossTitle = level => `<span class="boss-title">${icon('crown',20)}${title(level)}</span>`
  function banner(progress) {
    const level = levels[progress.unlocked - 1]
    const message = progress.cleared === levels.length ? t('All vaults open!', 'Τα άνοιξες όλα!')
      : progress.cleared ? t('Continue at level ', 'Συνέχεια από το επίπεδο ') + level.number
      : t('Crack 24 safes', 'Άνοιξε 24 χρηματοκιβώτια')
    return btn('levels', `${vaultArt(chapterOf(level))}
      <span><strong>${t('Levels','Επίπεδα')}</strong><small>${message}</small></span>
      ${icon('right', 24)}`, 'level-banner')
  }

  function map(level, progress) {
    const chapter = chapterOf(level)
    const boss = isBoss(level)
    const start = chapter * perChapter
    const arrow = (direction, text, disabled) => btn('level-page', icon('right', 20), 'tool',
      `aria-label="${text}" data-value="${chapter + direction}" ${disabled ? 'disabled' : ''}`)
    const path = levels.slice(start, start + perChapter).map(item => {
      const n = item.number, active = n === level.number
      const locked = n > progress.unlocked
      const won = starsFor(item, progress.best(n))
      const crown = isBoss(item) ? `<span class="boss-crown">${icon('crown',22)}</span>` : ''
      const state = locked ? t('Locked', 'Κλειδωμένο') : won
        ? t(`${won} of 3 stars`, `${won} από 3 αστέρια`) : t('Open','Διαθέσιμο')
      return btn('level-select', `<span class="vault-disc">${n}${locked ? icon('lock',15) : ''}</span>${crown}
        ${won ? stars(won) : ''}`, 'vault-stop' + (crown ? ' boss' : '') + (won ? ' cleared' : ''),
        `data-value="${n}" aria-pressed="${active}" aria-label="${title(item)}, ${state}" ${locked ? 'disabled' : ''}`)
    }).join('')
    const best = progress.best(level.number)
    return `<section class="pane solo level-map center" data-chapter="${chapter}">
      <div class="line">${btn('free-play',icon('back',17)+t('Free play','Ελεύθερο παιχνίδι'),'mini')}${total(progress)}</div>
      <div class="vault-scene">
        <div class="vault-heading">
          <div class="row">${arrow(-1,t('Previous chapter','Προηγούμενο κεφάλαιο'),chapter === 0)}
            <small>${t('Chapter','Κεφάλαιο')} ${chapter+1}/${captions.length}</small>
            ${arrow(1,t('Next chapter','Επόμενο κεφάλαιο'),progress.unlocked <= start + perChapter)}</div>
          <h2>${t(...captions[chapter])}</h2>
        </div>
        ${vaultArt(chapter)}
      </div>
      <div class="vault-path" role="group" aria-label="${t('Levels','Επίπεδα')}">
        <svg viewBox="0 0 300 140" preserveAspectRatio="none" aria-hidden="true">
          <path d="M50 40Q100 30 150 40T250 40 C310 40 310 110 250 110 Q200 120 150 110 T50 110"/>
        </svg>${path}
      </div>
      <div class="vault-info" aria-live="polite">
        <strong>${rule(level)}</strong>
        <small>${boss ? `${t('2 codes','2 κωδικοί')} · ${bossLimit(level)}`
          : `${tries(level.attempts)} · ${t('No repeats', 'Χωρίς επαναλήψεις')}`}</small>
        <div>${stars(3)} ${target(level.gold)}</div>
        ${best ? `<small>${t('Best','Ρεκόρ')} · ${tries(best)}</small>` : ''}
      </div>
      ${boss ? primary('level-start', t('Play ', 'Παίξε το ') + title(level), 'crown')
        : primary('level-start', t('Play level ', 'Παίξε το επίπεδο ') + level.number, 'play')}
      <p class="tiny">${boss ? bossRule()
        : progress.stars === levels.length * 3 ? t('Perfect! You earned every star.', 'Τέλεια! Μάζεψες όλα τα αστέρια.')
        : progress.cleared === levels.length ? t('All 24 vaults open! Replay for more stars.', 'Άνοιξες και τα 24! Παίξε ξανά για περισσότερα αστέρια.')
        : best ? t('Replay with a new code. Your best score stays.', 'Παίξε με νέο κωδικό. Το ρεκόρ σου διατηρείται.')
        : t('Solve the code to unlock the next level.', 'Βρες τον κωδικό για να ανοίξεις το επόμενο επίπεδο.')}</p>
      ${memoryNotice(progress)}
    </section>`
  }

  function mission(level, progress, firstAttempts = 0) {
    const boss = isBoss(level)
    const best = progress.best(level.number)
    const tip = level.difficulty === 'easy'
      ? t('Use every key once. Only the right symbol in the right spot scores.', 'Βάλε κάθε σύμβολο μία φορά. Μετράνε μόνο όσα είναι στη σωστή θέση.')
      : t('Some keys are decoys. Use each symbol at most once.', 'Κάποια πλήκτρα περισσεύουν. Χρησιμοποίησε κάθε σύμβολο το πολύ μία φορά.')
    const thresholds = [level.gold, level.silver, level.attempts]
    return `<section class="pane level-goals" id="board">
      <div class="line"><h3>${boss ? bossTitle(level) : icon('cup') + title(level)}</h3>${total(progress)}</div>
      ${boss ? `<div class="boss-step">${t('Code', 'Κωδικός')} ${firstAttempts ? 2 : 1}/2 · ${tries(level.attempts)}</div>` : ''}
      <p>${boss ? bossRule() : tip}</p>
      ${thresholds.map((n,i) => n === thresholds[i-1] ? '' :
        `<div class="line">${stars(3-i)}<span>${target(n)}</span></div>`).join('')}
      ${best ? `<p class="tiny">${t('Personal best','Ατομικό ρεκόρ')} · ${tries(best)}</p>` : ''}
      ${memoryNotice(progress)}
    </section>`
  }

  function result(level, progress, won, attempts, firstAttempts = 0) {
    const last = level.number === levels.length
    const next = won && !last
    const best = progress.best(level.number)
    const boss = isBoss(level)
    const score = won ? levelScore(level, attempts, firstAttempts) : 0
    const header = `<div class="line"><b>${boss ? bossTitle(level) : title(level)}</b>${total(progress)}</div>`
    const mapLabel = t('Levels', 'Επίπεδα')
    if (won && boss && !firstAttempts) {
      return `<section class="pane center level-result boss-result">${header}
        <div class="boss-keys">${icon('unlock',33)}${icon('right',19)}${icon('lock',33)}</div>
        <h2>${t('First lock open!', 'Άνοιξες την πρώτη κλειδαριά!')}</h2>
        <p>${t('Code 1/2', 'Κωδικός 1/2')} · ${tries(attempts)}</p>
        ${primary('boss-next', t('Play the second code', 'Πάμε για τον δεύτερο'), 'right')}
        <p class="tiny">${t(`You get ${tries(level.attempts)} again. Leaving resets both locks.`,
          `Έχεις ξανά ${tries(level.attempts)}. Αν φύγεις, θα ξεκινήσεις από τον πρώτο κωδικό.`)}</p>
        ${btn('levels', icon('back',16) + mapLabel, 'mini')}
      </section>`
    }
    const heading = !won ? t('Still locked!', 'Έμεινε κλειστό!')
      : last ? t('All 24 vaults open!', 'Άνοιξες και τα 24!')
      : boss ? t('Chapter complete!', 'Ολοκλήρωσες το κεφάλαιο!')
      : t('Vault cracked!', 'Το άνοιξες!')
    const retry = boss ? t('Retry both codes', 'Ξανά από την αρχή') : t('Try again', 'Νέα προσπάθεια')
    return `<section class="pane center level-result${boss ? ' boss-result' : ''}">${header}
      <div class="level-prize">${stars(starsFor(level, score))}</div>
      <h2>${heading}</h2>
      ${boss && won ? `<div class="boss-step">${t('Code', 'Κωδικός')} 1 · ${firstAttempts} &nbsp; / &nbsp; ${t('Code', 'Κωδικός')} 2 · ${attempts}</div>` : ''}
      <p>${won ? tries(score) : attempts >= level.attempts
        ? t('Out of guesses.', 'Τέλος προσπαθειών.') : t('You ended the game.', 'Τερμάτισες την παρτίδα.')}
        ${best && (!won || best < score) ? ' · ' + t('Best','Ρεκόρ') + ' ' + tries(best) : ''}</p>
      ${next ? primary('level-next', t('Next level', 'Επόμενο επίπεδο') + ' · ' + (level.number + 1), 'right')
        : won ? primary('levels', t('View levels', 'Δες τα επίπεδα'), 'cup') : primary('level-retry', retry, 'replay')}
      <div class="row center">
        ${won ? btn('level-retry', icon('replay',16) + t('Replay', 'Ξανά'), 'mini') : ''}
        ${!won || next ? btn('levels', icon('back',16) + mapLabel, 'mini') : ''}
      </div>${memoryNotice(progress)}
    </section>`
  }
  return {banner, map, title, result, mission}
}
