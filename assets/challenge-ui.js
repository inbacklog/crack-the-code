import { athensDay, linkFor } from './challenges.js'
import { icon } from '../icons.js'

const calendar = `<svg class="daily-icon" aria-hidden="true" viewBox="0 0 56 56">
  <g transform="rotate(-8,28,28)" stroke="#14153c" stroke-width="2.6" stroke-linejoin="round">
    <rect x="6" y="9" width="44" height="42" rx="8" fill="#7586ce"/>
    <rect x="6" y="8" width="44" height="39" rx="7" fill="#faf7ff"/>
    <path d="M6 20v-6a6 6 0 0 1 6-6h32a6 6 0 0 1 6 6v6Z" fill="#fa6285"/>
    <rect x="15" y="3" width="5" height="11" rx="2.5" fill="#58e1d9"/>
    <rect x="36" y="3" width="5" height="11" rx="2.5" fill="#58e1d9"/>
    <path d="m28 22 3.8 7.2 8.2 1.2-6 5.7 1.5 8-7.5-3.8-7.5 3.8 1.5-8-6-5.7 8.2-1.2Z" fill="#ffce35" stroke-width="2"/>
  </g></svg>`

export function createChallengeUI({ t, btn, primary, book, streakGoal }) {
  const title = kind => kind === 'daily' ? t('Daily challenge','Γρίφος ημέρας')
    : t('Friend challenge','Πρόκληση φίλου')
  const count = n => n === 1 ? t('1 guess', '1 προσπάθεια') : t(`${n} guesses`, `${n} προσπάθειες`)
  const days = n => n === 1 ? t('1 day', '1 μέρα') : t(`${n} days`, `${n} μέρες`)
  const shortDate = date => new Intl.DateTimeFormat(t('en-GB','el-GR'), {
    day:'numeric', month:'short', timeZone:'UTC',
  }).format(new Date(date))

  function tile() {
    const today = athensDay()
    const state = book.session(today)?.state
    const {current} = book.stats(today)
    const subtitle = state === 'playing' ? t('Resume','Συνέχεια')
      : state === 'won' ? t('Solved! View results','Το βρήκες! Δες το σκορ')
      : state === 'lost' ? t('View results','Δες το σκορ')
      : t('New every day','Κάθε μέρα κάτι νέο')
    return btn('daily', `${calendar}<span><b>${title('daily')}</b><small>${subtitle}</small></span>
      ${current ? `<strong aria-label="${t('Streak', 'Σερί')} · ${days(current)}">🔥 ${current}</strong>` : ''}${icon('right')}`,
      'daily-link')
  }

  function streak(date) {
    const {current,best,week} = book.stats(date)
    const ticks = week.map(({day,won}) => `<span class="${won ? 'hit' : ''}" aria-label="${shortDate(day)} ${won ? t('Solved','Λύθηκε') : '–'}">
      ${won ? icon('check',16) : Number(day.slice(-2))}</span>`).join('')
    return `<div class="daily-strip">
      <div class="line"><strong>🔥 ${t('Streak','Σερί')} · ${days(current)}</strong>
        <small>${t('Best','Ρεκόρ')} · ${best}</small></div>
      <div class="daily-week" aria-label="${t('Last seven days','Τελευταίες επτά ημέρες')}">${ticks}</div>
      ${streakGoal({current,best})}
    </div>`
  }
  function info({kind,id,target}) {
    return `<section class="pane challenge-info" id="board">
      <h3>${kind === 'daily' ? calendar : icon('users')}${title(kind)}</h3>
      ${kind === 'daily' ? `${streak(id)}<p>${t(
        'One puzzle for everyone. Win on consecutive days to build your streak. A new code arrives at midnight in Athens.',
        'Ο ίδιος γρίφος για όλους. Λύσε τον κάθε μέρα για να μεγαλώσεις το σερί σου. Ο κωδικός αλλάζει τα μεσάνυχτα ώρα Ελλάδας.')}</p>`
        : `<p>${t('Score to beat', 'Σκορ φίλου')} · <b>${count(target)}</b></p>
          <p>${t('Same code, same keys. Solve in fewer guesses to win, or match the score to tie.',
            'Ίδιος κωδικός, ίδια πλήκτρα. Βρες τον με λιγότερες προσπάθειες για να κερδίσεις ή με τις ίδιες για ισοπαλία.')}</p>`}
      ${book.saved ? '' : `<small>${t('Storage blocked. Progress stays in this tab only.',
        'Δεν επιτρέπεται η αποθήκευση. Η πρόοδος μένει μόνο σε αυτή την καρτέλα.')}</small>`}
    </section>`
  }

  function verdict({kind,target}, won, attempts) {
    if (kind === 'daily') return won ? t('Code cracked!', 'Το βρήκες!') : t('Try again tomorrow!', 'Αύριο πάλι!')
    if (!won) return t('Your friend wins!', 'Κέρδισε ο φίλος σου!')
    return attempts < target ? t('You beat the score!', 'Κέρδισες!') : t('A tie!', 'Ισοπαλία!')
  }

  function outcome(run, won, attempts) {
    const daily = run.kind === 'daily'
    return `<section class="pane center challenge-result">
      <div class="row center">${daily ? calendar : icon('users')}${title(run.kind)}${daily ? ' · ' + shortDate(run.id) : ''}</div>
      <h2>${verdict(run, won, attempts)}</h2>
      <p>${count(attempts)}${daily ? '' : ' · ' + t('Target','Στόχος') + ' ' + run.target}</p>
      ${daily ? streak(run.id) : ''}
      ${primary('share-challenge', t('Share result','Κοινοποίηση σκορ'), 'share')}
      ${daily ? btn('daily-board',icon('users',19) + t('Friends leaderboard','Πίνακας παρέας'),'big navy daily-friends') : ''}
      ${btn('solo-return', icon('back',16) + t('Back to Solo','Πίσω στο Σόλο'), 'plain')}
    </section>`
  }

  // The text and the invitation are built from result totals only.
  function report(run, won, attempts, limit) {
    const daily = run.kind === 'daily'
    const score = won ? attempts : '×'
    const date = daily ? ' · ' + shortDate(run.id) : ''
    const extra = daily ? '🔥 ' + days(book.stats(run.id).current) : verdict(run,won,attempts)
    return {
      text: `Crack the Code · ${title(run.kind)}${date}\n${won ? '🔓' : '🔒'} ${score}/${limit} · ${extra}`,
      url: linkFor(location.href, run.kind, run.id),
    }
  }

  return {title, tile, info, outcome, report, count, shortDate}
}
