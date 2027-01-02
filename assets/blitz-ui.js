import { icon } from '../icons.js'
import { avatarCount, avatarNames, avatarEmoji, rewardBlitz } from './avatars.js'

const watch = `<svg class="blitz-watch" aria-hidden="true" viewBox="0 0 90 80" fill="none">
  <g stroke="#191333" stroke-width="3" stroke-linejoin="round" stroke-linecap="round">
    <g transform="rotate(12 49 43)">
      <path d="M43 17V7h12v10m8 2 7-8 7 6-7 9" fill="#7581c4"/>
      <rect x="38" y="2" width="22" height="9" rx="3" fill="#ffa646"/>
      <circle cx="49" cy="44" r="32" fill="#ec633b"/>
      <circle cx="49" cy="42" r="31" fill="#ffc545"/>
      <circle cx="49" cy="42" r="24" fill="#232354"/>
      <path d="M30 41a19 19 0 0 1 11-16m23 6 1 2m-5 24 2-2" stroke="#82f7ed"/>
    </g>
    <path d="M8 32h17M3 43h19M11 54h13" stroke="#ffd971" stroke-width="4"/>
    <path d="M58 14 32 46l15 1-7 23 28-35H52Z" fill="#ffb02f"/>
    <path d="M55 22 37 44h13l-6 17 20-24H50Z" fill="#fff485" stroke="none"/>
    <path d="m81 4 2 6 6 2-6 2-2 6-2-6-6-2 6-2Z" fill="#fffca9" stroke="none"/>
  </g></svg>`

export function createBlitzUI({t, btn, primary, avatar}) {
  const bestLabel = () => t('Personal best','Ρεκόρ')
  const back = () => btn('blitz-exit', icon('back',16) + t('Back to Solo','Πίσω στο Σόλο'), 'plain')
  function tile(best) {
    return btn('blitz', `${watch}<span><b>Blitz · 60″</b><small>${best ? bestLabel() + ' · ' + best :
      t('Race the clock','Κόντρα στον χρόνο')}</small></span>${icon('right')}`, 'daily-link blitz-link')
  }

  function intro(best, target) {
    if (target != null) return `<section class="pane solo center blitz-intro">
      ${watch}<h2>Blitz Challenge</h2>
      <div class="blitz-duel"><span>${t('Score to beat','Σκορ φίλου')}</span><b id="blitz-target">${target}</b></div>
      <p>${t('Same codes, same order. Use every key once. Your 60 seconds start when you press play.',
        'Ίδιοι κωδικοί, ίδια σειρά. Βάλε κάθε σύμβολο μία φορά. Το λεπτό σου αρχίζει μόλις πατήσεις έναρξη.')}</p>
      <p class="tiny">${t('Stay online. Reloading keeps the clock running.',
        'Μείνε συνδεδεμένος. Το ρολόι συνεχίζει και με ανανέωση.')}</p>
      ${primary('blitz-start', t('Start Blitz','Έναρξη Blitz'), 'play')}${back()}
    </section>`
    const goals = rewardBlitz.map((n,i) => {
      const index = avatarCount - rewardBlitz.length + i
      return `<div>${avatar('',index)}<b>${t(...avatarNames[index-avatarEmoji.length])}</b>
        <small>${best >= n ? icon('check',15) + t('Unlocked','Δικό σου') : t(`${n} codes`,`${n} κωδικοί`)}</small></div>`
    }).join('')
    return `<section class="pane solo center blitz-intro">
      ${watch}<h2>Blitz · 60″</h2>
      <p>${t('Crack as many codes as you can in one minute. Use every key once. Each solve starts the next code immediately.',
        'Βρες όσους κωδικούς μπορείς σε ένα λεπτό. Χρησιμοποίησε κάθε πλήκτρο μία φορά. Μόλις βρεις τη λύση, ξεκινά ο επόμενος κωδικός.')}</p>
      <div class="blitz-best">${icon('cup',18)} ${bestLabel()} <b id="blitz-best">${best}</b></div>
      <div class="blitz-goals">${goals}</div>
      ${primary('blitz-start', t('Start Blitz','Έναρξη Blitz'), 'play')}${back()}
    </section>`
  }

  function play(run, previous, editor, history) {
    const solved = run.score && !previous
    return `<div class="layout"><section class="pane play center blitz-play">
        <div class="line blitz-header"><b>${watch}Blitz</b>
          <strong id="blitz-clock" role="timer">01:00</strong>
          <span aria-live="polite">${icon('unlock',18)}<b id="blitz-score">${run.score}</b>
            <span class="blitz-sr">${t('solved','λύσεις')}</span></span></div>
        <div class="blitz-track"><div id="blitz-bar"></div></div>
        ${run.token ? `<small class="duel-target">${icon('cup',15)} ${t('Score to beat','Σκορ φίλου')} · ${run.target}</small>
          <small id="duel-offline" role="status" hidden>${t('Offline. Reconnect for your score. The clock keeps running.',
            'Χωρίς σύνδεση. Ο χρόνος συνεχίζει. Συνδέσου ξανά για το σκορ σου.')}</small>` : ''}
        <div class="blitz-feedback">${previous || (solved ?
          `<b class="blitz-pop">${icon('check',19)} ${t('Cracked!','Το βρήκες!')} +1</b>` :
          t('Use every key once','Κάθε πλήκτρο μία φορά'))}</div>
        ${editor}
        ${btn('blitz-exit',icon('stop',15) + t('End Blitz','Λήξη Blitz'),'plain')}
      </section><div class="stack">${history}</div></div>`
  }

  function result(run, best, reward, reveal, history) {
    const online = !!run.token
    const verdict = !online ? '' : run.score > run.target ? t('You won!', 'Κέρδισες!') :
      run.score === run.target ? t('It’s a tie!', 'Ισοπαλία!') : t('Your friend won!', 'Κέρδισε ο φίλος σου!')
    return `<div class="layout"><div class="stack">
      <section id="blitz-result" class="pane center">
        <div class="blitz-headline">${watch}Blitz · ${run.early ? t('Finished','Τέλος') : t('Time’s up!','Τέλος χρόνου!')}</div>
        ${online ? `<h2 id="blitz-verdict">${verdict}</h2><div class="blitz-duel">
          ${t('You','Εσύ')} <b>${run.score} – ${run.target}</b> ${t('Friend','Φίλος')}</div>` :
          `<h2>${run.score === 1 ? t('1 code cracked','1 κωδικός') : t(`${run.score} codes cracked`, `${run.score} κωδικοί`)}</h2>`}
        <div class="blitz-best">${icon('cup',18)}
          ${run.score > run.priorBest ? t('New personal best!','Νέο ρεκόρ!') : bestLabel() + ' · ' + best}</div>
        <p class="tiny">${t('Total guesses','Σύνολο προσπαθειών')} · ${run.attempts}</p>
        ${primary('blitz-again', online ? t('New Solo Blitz','Νέο Σόλο Blitz') : t('Play again','Παίξε ξανά'),'replay')}
        ${btn('blitz-invite', icon(online ? 'share':'users',19) + (online
          ? t('Share this challenge','Κοινοποίηση πρόκλησης') : t('Challenge a friend','Προκάλεσε φίλο')),'big purple friend-btn')}
        ${back()}
      </section>${reward}</div>
      <div class="stack"><section class="pane reveal center"><h3>${icon('unlock')}${t('Last code','Τελευταίος κωδικός')}</h3>
        ${reveal}</section>${history}</div></div>`
  }
  return {tile, intro, play, result}
}
