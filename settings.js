import { defaults } from './game.js'

const names = {
  numbers: ['Digits 0–9', 'Αριθμοί 0–9'],
  english: ['English A–Z', 'Αγγλικά A–Z'],
  greek: ['Greek Α–Ω', 'Ελληνικά Α–Ω'],
  mixed: ['A–Z + 0–9', 'A–Z + 0–9'],
  custom: ['Custom', 'Δικά σου'],
  easy: ['Easy', 'Εύκολη'],
  medium: ['Medium', 'Μέτρια'],
  hard: ['Hard', 'Δύσκολη'],
  expert: ['Expert', 'Για ειδικούς'],
  free: ['Free-for-all', 'Ελεύθερο'],
  round: ['Rounds', 'Με γύρους'],
  turn: ['Turns', 'Με σειρά'],
  survival: ['Survival', 'Επιβίωση'],
  stay: ['Same dealer', 'Ο ίδιος'],
  next: ['Next in line', 'Ο επόμενος'],
  winner: ['Winner', 'Ο νικητής'],
  random: ['Random', 'Στην τύχη'],
  false: ['Player', 'Παίκτης'],
  true: ['Computer', 'Υπολογιστής'],
  public: ['Public', 'Δημόσια'],
  semi: ['Scores only', 'Μόνο σκορ'],
  private: ['Private', 'Ιδιωτικά']
}

export function label(value, t) {
  return Object.hasOwn(names, value) ? t(...names[value]) : String(value)
}

function escapeAttribute(value) {
  return String(value).replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;')
}

export function settingsForm(settings, t, local = false, readOnly = false) {
  const s = { ...defaults, ...settings }
  const field = (key, title, input) =>
    `<label class="rule-field rule-${key}"><span>${title}</span>${input}</label>`

  const select = (key, title, options) => field(key, title,
    `<select name="rule-${key}">${options.map(value =>
      `<option value="${value}"${s[key] === value ? ' selected' : ''}>${label(value, t)}</option>`
    ).join('')}</select>`)

  const number = (key, title, min, max) => field(key, title,
    `<input type="number" inputmode="numeric" name="rule-${key}" required
      min="${min}" max="${max}" value="${escapeAttribute(s[key])}">`)

  const toggle = (key, title) => field(key, title,
    `<input name="rule-${key}" type="checkbox" role="switch"${s[key] ? ' checked' : ''}>`)

  const hint = (name, en, el) => `<small class="rule-hint hint-${name}">${t(en, el)}</small>`
  const advanced = readOnly || s.gameTime || s.roundTime || s.attempts || s.cooldown || !s.duplicates

  return `<fieldset class="game-rules"${readOnly ? ' disabled' : ''}>
    <div class="rule-grid">
      ${select('pool', t('Characters', 'Χαρακτήρες'), ['numbers', 'english', 'greek', 'mixed', 'custom'])}
      ${select('length', t('Code length', 'Μήκος κωδικού'), [2,3,4,5,6,7,8,9,10])}
      ${field('custom', t('Your alphabet · 2–64 distinct characters', 'Δώσε 2–64 διαφορετικούς χαρακτήρες'),
        `<input name="rule-custom" type="text" maxlength="256" autocomplete="off" spellcheck="false"
          value="${escapeAttribute(s.custom)}" placeholder="ABC123">`)}
      ${toggle('repeats', t('Allow repeated characters', 'Επανάληψη χαρακτήρων'))}
      ${hint('with-repeats', 'The same digit or letter can appear more than once, as in 5115.',
        'Το ίδιο ψηφίο ή γράμμα μπορεί να μπει πολλές φορές, όπως στο 5115.')}
      ${hint('without-repeats', 'Each character can appear only once in the secret and in each guess.',
        'Κάθε χαρακτήρας μπαίνει μόνο μία φορά στον κωδικό και σε κάθε προσπάθεια.')}
      ${select('difficulty', t('Difficulty', 'Δυσκολία'), ['easy', 'medium', 'hard', 'expert'])}
      ${hint('easy', 'The keyboard shows only the characters in the code, once each.',
        'Το πληκτρολόγιο δείχνει μόνο τους χαρακτήρες του κωδικού, από μία φορά τον καθένα.')}
      ${hint('medium', 'The keyboard adds up to 2 random characters that aren’t in the code.',
        'Το πληκτρολόγιο προσθέτει έως 2 τυχαίους χαρακτήρες που δεν υπάρχουν στον κωδικό.')}
      ${hint('hard', 'The keyboard adds up to 5 random characters that aren’t in the code.',
        'Το πληκτρολόγιο προσθέτει έως 5 τυχαίους χαρακτήρες που δεν υπάρχουν στον κωδικό.')}
      ${hint('expert', 'The keyboard shows every character from the selected set.',
        'Το πληκτρολόγιο δείχνει όλους τους χαρακτήρες του συνόλου που επέλεξες.')}
      ${select('mode', t('Mode', 'Τρόπος παιχνιδιού'), ['free', 'round', 'turn', 'survival'])}
      ${number('target', t('Wins to finish', 'Νίκες για τίτλο'), 1, 99)}
      ${hint('free', local ? 'Pass the device after each guess. First to crack the code wins.' : 'Everyone plays at once. First to crack the code wins.',
        local ? 'Δώσε τη συσκευή μετά από κάθε προσπάθεια. Ο πιο γρήγορος κερδίζει.' : 'Όλοι παίζουν ταυτόχρονα. Κερδίζει όποιος βρει πρώτος τον κωδικό.')}
      ${hint('round', 'One guess each. Results appear together and more than one player can win.',
        'Μία προσπάθεια ο καθένας. Τα αποτελέσματα βγαίνουν μαζί και επιτρέπονται ισοπαλίες.')}
      ${hint('turn', 'Take turns making one guess each.', 'Ο καθένας κάνει μία προσπάθεια με τη σειρά του.')}
      ${hint('survival', 'Run out of guesses and you’re out. Set the limit below or keep the default of 6.',
        'Όποιος εξαντλήσει τις προσπάθειες βγαίνει εκτός. Το αρχικό όριο είναι 6 και αλλάζει παρακάτω.')}
      ${select('auto', 'Dealer', [false, true])}
      ${select('rotation', t('Next dealer', 'Επόμενος dealer'), ['next', 'stay', 'winner', 'random'])}
      ${hint('auto', 'The computer picks a secret so everyone can play.', 'Ο υπολογιστής διαλέγει κωδικό και παίζουν όλοι.')}
      ${select('visibility', t('What other players see', 'Τι βλέπουν οι άλλοι'), ['public', 'semi', 'private'])}
      ${hint('public', 'Everyone sees all guesses and scores.', 'Όλοι βλέπουν όλες τις προσπάθειες και τα σκορ.')}
      ${hint('semi', 'Others see your scores and attempt count. Only the dealer sees your guesses.',
        'Οι άλλοι βλέπουν το σκορ και το πλήθος προσπαθειών σου. Μόνο ο dealer βλέπει τι δοκίμασες.')}
      ${hint('private', 'Only you and the dealer see your results until the end.',
        'Μέχρι το τέλος, μόνο εσύ και ο dealer βλέπετε τα αποτελέσματά σου.')}
      ${toggle('revealHistory', t('Share all guesses after the game', 'Εμφάνιση όλων των συνδυασμών στη λήξη'))}
    </div>
    <details${advanced ? ' open' : ''}>
      <summary>${t('Attempts & timers', 'Προσπάθειες και χρόνος')}</summary>
      <div class="rule-grid">
        <small>${t('Times are in seconds. Use 0 for no limit, or 6 guesses in Survival.',
          'Οι χρόνοι είναι σε δευτερόλεπτα. Το 0 σημαίνει χωρίς όριο ή 6 προσπάθειες στην Επιβίωση.')}</small>
        ${number('attempts', t('Attempts each', 'Προσπάθειες ανά παίκτη'), 0, 999)}
        ${number('cooldown', t('Wait after guess', 'Αναμονή μετά την προσπάθεια'), 0, 300)}
        ${number('gameTime', t('Whole game', 'Χρόνος παρτίδας'), 0, 86400)}
        ${number('roundTime', t('Per round or turn', 'Ανά γύρο ή σειρά'), 0, 3600)}
        ${toggle('duplicates', t('Allow the same guess twice', 'Επανάληψη ίδιου κωδικού'))}
      </div>
    </details>
    ${local ? '' : `<details${readOnly ? ' open' : ''}>
      <summary>${t('Room access', 'Πρόσβαση στο δωμάτιο')}</summary>
      <div class="rule-grid">
        ${number('maxPlayers', t('Player limit including dealer', 'Όριο παικτών μαζί με τον dealer'), 2, 32)}
        ${toggle('spectators', t('Allow spectators', 'Επιτρέπονται θεατές'))}
        ${toggle('lateJoin', t('Allow joining during play', 'Είσοδος κατά την παρτίδα'))}
      </div>
    </details>`}
  </fieldset>`
}

// Leave off settings absent from this form, e.g. room access on a shared device.
export function readSettings(form) {
  const settings = {}
  for (const [key, initial] of Object.entries(defaults)) {
    const field = form.elements.namedItem(`rule-${key}`)
    if (!field) continue
    if (field.type === 'checkbox') settings[key] = field.checked
    else if (typeof initial === 'boolean') settings[key] = field.value === 'true'
    else if (typeof initial === 'number') settings[key] = Number(field.value)
    else settings[key] = field.value
  }
  return settings
}
