import { defaults, Game } from './game.js'
import { icon } from './icons.js'

const names = {
  numbers: ['Digits 0–9', 'Αριθμοί 0–9'],
  english: ['English A–Z', 'Αγγλικά A–Z'],
  greek: ['Greek Α–Ω', 'Ελληνικά Α–Ω'],
  mixed: ['A–Z + 0–9', 'A–Z + 0–9'],
  colors: ['Colors', 'Χρώματα'],
  animals: ['Animals', 'Ζωάκια'],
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
  true: ['Automatic', 'Αυτόματος'],
  public: ['Public', 'Δημόσια'],
  semi: ['Scores only', 'Μόνο σκορ'],
  private: ['Private', 'Ιδιωτικά'],
  always: ['Always', 'Πάντα'],
  between: ['Between games only', 'Μόνο μεταξύ παρτίδων'],
  off: ['Off', 'Κλειστά']
}

const ruleHelp = {
  pool: [
    'Pick what goes in each slot. Colors have different shapes and animals use pictures. Choose Custom for your own symbols.',
    'Διάλεξε τι θα μπαίνει σε κάθε θέση. Τα χρώματα έχουν διαφορετικά σχήματα και τα ζωάκια εικόνες. Με το «Δικά σου» ορίζεις εσύ τα σύμβολα.',
  ],
  length: [
    'The secret and every guess fill the same 2–10 slots. Try three or four to start.',
    'Ο κωδικός και κάθε προσπάθεια γεμίζουν τις ίδιες 2–10 θέσεις. Ξεκίνα με τρεις ή τέσσερις.',
  ],
  custom: [
    'Enter the symbols everyone may use. Spaces and accents disappear. Without repeats you need at least one distinct symbol per slot.',
    'Γράψε τα διαθέσιμα σύμβολα. Κενά και τόνοι αφαιρούνται. Χωρίς επαναλήψεις χρειάζεσαι τουλάχιστον ένα διαφορετικό σύμβολο για κάθε θέση.',
  ],
  repeats: [
    'Allow the same symbol in several slots, even for the dealer. Switch this off to lock each key after one use.',
    'Επίτρεψε το ίδιο σύμβολο σε πολλές θέσεις, ακόμη και για τον dealer. Αν το κλείσεις, κάθε πλήκτρο κλειδώνει μετά την πρώτη χρήση.',
  ],
  difficulty: [
    'Easy shows the secret’s distinct symbols. Medium adds up to two extra keys and Hard up to five. Expert shows the full set.',
    'Στην εύκολη βλέπεις μόνο τα σύμβολα του κωδικού. Η μέτρια προσθέτει έως δύο πλήκτρα, η δύσκολη έως πέντε. Οι ειδικοί παίζουν με όλα τα πλήκτρα.',
  ],
  mode: [
    'Race, guess once per round, take turns, or try to survive on limited attempts. Only Rounds allows several winners together.',
    'Παίξτε ελεύθερα, σε γύρους, με σειρά ή με περιορισμένες προσπάθειες στην Επιβίωση. Οι γύροι επιτρέπουν πολλούς νικητές μαζί.',
  ],
  target: [
    'Choose one win for a single game or more for a series. Room points carry over when the series ends.',
    'Διάλεξε μία νίκη για μία παρτίδα ή περισσότερες για σειρά. Οι συνολικοί πόντοι παραμένουν όταν τελειώσει η σειρά.',
  ],
  auto: [
    'Choose Automatic so everyone can guess, including the host. A player acting as dealer knows the secret and sits out.',
    'Διάλεξε «Αυτόματος» για να μαντεύουν όλοι, μαζί και ο οικοδεσπότης. Όταν ο dealer είναι παίκτης, γνωρίζει τον κωδικό και δεν μαντεύει.',
  ],
  rotation: [
    'Keep the current dealer or pass the role to the next player, a winner or a randomly chosen player.',
    'Κράτησε τον ίδιο dealer ή δώσε τη θέση στον επόμενο παίκτη, σε νικητή ή σε τυχαίο παίκτη.',
  ],
  visibility: [
    'Public shows guesses. Scores only hides the symbols. Private also hides others’ scores and attempts during play. A human dealer sees all guesses.',
    'Δημόσια φαίνονται οι συνδυασμοί. Με «Μόνο σκορ» κρύβονται. Ιδιωτικά κρύβονται και τα σκορ και οι προσπάθειες μέχρι τη λήξη. Ο dealer βλέπει όλες τις προσπάθειες.',
  ],
  whispers: [
    'Only the host can change this. Between games allows private messages in the lobby and on the results screen. Room chat stays available.',
    'Το αλλάζει μόνο ο οικοδεσπότης. Με την επιλογή «Μόνο μεταξύ παρτίδων» στέλνετε προσωπικά μηνύματα στην αναμονή και στα αποτελέσματα. Η δημόσια συνομιλία μένει ανοιχτή.',
  ],
  revealHistory: [
    'The winning code and rankings always appear at the end. Enable this to reveal everyone’s previous guesses too.',
    'Στο τέλος εμφανίζονται ο κωδικός και η κατάταξη. Άνοιξε αυτή την επιλογή για να φανούν και όλες οι προηγούμενες προσπάθειες.',
  ],
  tournament: [
    'Everyone deals once. The roster and rules lock at the first start. The top scorers share the title.',
    'Όλοι γίνονται dealer από μία φορά. Οι παίκτες και οι κανόνες κλειδώνουν στην πρώτη έναρξη. Σε ισοβαθμία οι πρώτοι μοιράζονται τον τίτλο.',
  ],
  dealerChallenge: [
    'Requires a human dealer and a game timer or guess limit. Ending the game manually never earns the dealer a point.',
    'Χρειάζεται παίκτης ως dealer και όριο χρόνου ή προσπαθειών. Η χειροκίνητη λήξη δεν δίνει πόντο στον dealer.',
  ],
  surprise: [
    'The dealer can still choose a secret using the random category and length. Turn this off to return to your original choices.',
    'Η κατηγορία, το μήκος και η δυσκολία κληρώνονται σε κάθε παρτίδα. Κλείσε την έκπληξη για να επανέλθουν οι αρχικές επιλογές σου.',
  ],
  achievements: [
    'Collect titles for a first-try win, a solve in under ten seconds, a last-attempt win or a successful defense as dealer.',
    'Κέρδισε τίτλους με λύση στην πρώτη ή τελευταία προσπάθεια, σε λιγότερο από δέκα δευτερόλεπτα ή με νίκη ως dealer.',
  ],
  streaks: [
    'Two wins in a row light up your avatar. The flame grows at three wins and turns blue at five. A loss resets it.',
    'Δύο σερί νίκες ανάβουν φλόγες στο avatar σου. Στις τρεις δυναμώνουν και στις πέντε γίνονται μπλε. Η ήττα σβήνει τη φλόγα.',
  ],
  attempts: [
    'The last attempt can still win. Zero gives unlimited guesses, except in Survival where it gives six.',
    'Μπορείς να κερδίσεις και στην τελευταία προσπάθεια. Με 0 παίζεις χωρίς όριο, εκτός από την Επιβίωση όπου έχεις έξι προσπάθειες.',
  ],
  cooldown: [
    'Seconds each player must wait after submitting a guess. Set zero to play again immediately.',
    'Πόσα δευτερόλεπτα περιμένει κάθε παίκτης μετά από υποβολή. Με 0 παίζει αμέσως ξανά.',
  ],
  gameTime: [
    'Total seconds to solve the secret. Pausing freezes the timer. Zero removes the game timer.',
    'Συνολικά δευτερόλεπτα για να βρεις τον κωδικό. Η παύση σταματά το χρονόμετρο. Με 0 δεν υπάρχει όριο χρόνου παρτίδας.',
  ],
  roundTime: [
    'In Rounds the deadline reveals submitted scores. In Turns it passes play to the next player. Zero removes this deadline.',
    'Στους γύρους η λήξη αποκαλύπτει τα σκορ. Στο παιχνίδι με σειρά παίζει ο επόμενος. Με 0 δεν υπάρχει χρονικό όριο γύρου.',
  ],
  duplicates: [
    'Allow a player to submit a previous guess again in the same game. This concerns the entire code.',
    'Επίτρεψε στον παίκτη να ξαναστείλει προηγούμενη προσπάθεια στην ίδια παρτίδα. Η επιλογή αφορά ολόκληρο τον συνδυασμό.',
  ],
  maxPlayers: [
    'Reserve 2–32 seats, including the host and dealer. Spectators use separate seats.',
    'Όρισε 2–32 θέσεις μαζί με τον οικοδεσπότη και τον dealer. Οι θεατές έχουν ξεχωριστές θέσεις.',
  ],
  spectators: [
    'Guests can choose to watch without making guesses. Your score visibility rules apply to them too.',
    'Οι επισκέπτες μπορούν να παρακολουθούν χωρίς να μαντεύουν. Ισχύουν και για εκείνους οι κανόνες ορατότητας.',
  ],
  lateJoin: [
    'Off by default. New players wait for the next round, or the next game in Free-for-all and Survival. Turn on for immediate entry. Lock the room to stop new arrivals. Returning players keep their seats.',
    'Αρχικά οι νέοι παίκτες περιμένουν τον επόμενο γύρο ή την επόμενη παρτίδα στο Ελεύθερο και στην Επιβίωση. Ενεργοποίησέ το για άμεση είσοδο. Κλείδωσε το δωμάτιο για να σταματήσουν οι νέες είσοδοι. Οι παλιοί παίκτες κρατούν τη θέση τους.',
  ],
}

export function label(value, t) {
  return Object.hasOwn(names, value) ? t(...names[value]) : String(value)
}

function escapeAttribute(value) {
  return String(value).replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;')
}

export function settingsForm(settings, t, local = false, readOnly = false, solo = false, whispers = 'edit') {
  const s = { ...defaults, ...settings }
  const attributes = key => `id="rule-${key}" name="rule-${key}"${readOnly || (key === 'whispers' && whispers !== 'edit') ? ' disabled' : ''}`
  const field = (key, title, input) =>
    `<div class="rule-field rule-${key}">
      <div class="rule-label"><label for="rule-${key}">${title}</label>
        <button type="button" class="rule-help" data-rule-help="${key}" aria-controls="rule-tip"
          aria-expanded="false" aria-label="${t('Help for', 'Βοήθεια για')} ${title}">${icon('help', 17)}</button>
      </div>
      ${input}
    </div>`

  const select = (key, title, options) => field(key, title,
    `<select ${attributes(key)}>${options.map(value =>
      `<option value="${value}"${s[key] === value ? ' selected' : ''}>${label(value, t)}</option>`
    ).join('')}</select>`)

  const number = (key, title, min, max) => field(key, title,
    `<input type="number" inputmode="numeric" ${attributes(key)} required
      min="${min}" max="${max}" value="${escapeAttribute(s[key])}">`)

  const toggle = (key, title) => field(key, title,
    `<input ${attributes(key)} type="checkbox" role="switch"${s[key] ? ' checked' : ''}>`)

  const hint = (name, en, el) => `<small class="rule-hint hint-${name}">${t(en, el)}</small>`
  const advanced = readOnly || s.gameTime || s.roundTime || s.attempts || s.cooldown || !s.duplicates
  const preset = (name, image, title, description) =>
    `<button type="button" data-preset="${name}" aria-pressed="false" title="${description}">
      ${icon(image, 20)}${title}</button>`

  return `<div class="rule-body"><fieldset class="game-rules"${readOnly ? ' data-readonly' : ''}${local ? ' data-local' : ''}${solo ? ' data-solo' : ''}>
    ${readOnly ? '' : `<div class="rule-presets" role="group" aria-label="${t('Quick settings', 'Γρήγορες ρυθμίσεις')}">
      ${preset('party', 'users', t('Easy party', 'Παρέα'),
        t('Four digits, rounds, three wins, no timer.', 'Τέσσερα ψηφία, με γύρους, τρεις νίκες, χωρίς χρονόμετρο.'))}
      ${preset('speed', 'clock', t('Speed race', 'Σπριντ'),
        t('Four digits, computer dealer, 60 seconds.', 'Τέσσερα ψηφία, αυτόματος dealer, 60 δευτερόλεπτα.'))}
      ${preset('tournament', 'cup', t('Tournament', 'Τουρνουά'),
        t('Four digits, rounds, one game as dealer each.', 'Τέσσερα ψηφία, με γύρους, μία φορά ο καθένας ως dealer.'))}
      <small role="status"></small>
    </div>`}
    ${readOnly ? '' : `<div class="favorite-rules">
      <div class="favorite-buttons">
        <button type="button" data-favorite="save">${t('☆ Save favorite', '☆ Αποθήκευση αγαπημένων')}</button>
        <button type="button" data-favorite="load">${t('Load', 'Φόρτωση')}</button>
        <button type="button" data-favorite="delete">${t('Delete', 'Διαγραφή')}</button>
      </div>
      <small role="status"></small>
      <div class="favorite-confirm" hidden>
        <button type="button" data-favorite="confirm">${t('Yes', 'Ναι')}</button>
        <button type="button" data-favorite="cancel">${t('Cancel', 'Άκυρο')}</button>
      </div>
    </div>`}
    <div class="rule-grid">
      ${select('pool', t('Characters', 'Χαρακτήρες'), ['numbers', 'colors', 'animals', 'english', 'greek', 'mixed', 'custom'])}
      ${select('length', t('Code length', 'Μήκος κωδικού'), [2,3,4,5,6,7,8,9,10])}
      ${field('custom', t('Your alphabet · 2–64 distinct characters', 'Δώσε 2–64 διαφορετικούς χαρακτήρες'),
        `<input ${attributes('custom')} type="text" maxlength="256" autocomplete="off" spellcheck="false"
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
      ${hint('round', local
        ? 'Pass the device after one guess each. Scores appear together. Ties are allowed.'
        : 'Everyone plays at once, one guess each. Scores appear together. Ties are allowed.',
        local ? 'Δώστε τη συσκευή στον επόμενο μετά από μία προσπάθεια. Τα σκορ βγαίνουν μαζί. Επιτρέπονται ισοπαλίες.'
          : 'Παίζετε όλοι ταυτόχρονα, μία προσπάθεια ο καθένας. Τα σκορ βγαίνουν μαζί. Επιτρέπονται ισοπαλίες.')}
      ${hint('turn', 'Take turns making one guess each.', 'Ο καθένας κάνει μία προσπάθεια με τη σειρά του.')}
      ${hint('survival', 'Run out of guesses and you’re out. Set the limit below or keep the default of 6.',
        'Όποιος εξαντλήσει τις προσπάθειες βγαίνει εκτός. Το αρχικό όριο είναι 6 και αλλάζει παρακάτω.')}
      ${select('auto', 'Dealer', [false, true])}
      ${select('rotation', t('Next dealer', 'Επόμενος dealer'), ['next', 'stay', 'winner', 'random'])}
      ${hint('auto', 'Everyone plays. Tournament and Dealer Challenge require a player as dealer.',
        'Παίζουν όλοι. Για τουρνουά ή πρόκληση χρειάζεται παίκτης ως dealer.')}
      ${select('visibility', t('What other players see', 'Τι βλέπουν οι άλλοι'), ['public', 'semi', 'private'])}
      ${hint('public', 'Everyone sees all guesses and scores.', 'Όλοι βλέπουν όλες τις προσπάθειες και τα σκορ.')}
      ${hint('semi', 'Others see scores and attempt counts. Only a human dealer can see your guesses.',
        'Οι άλλοι βλέπουν το σκορ και το πλήθος προσπαθειών σου. Αν ένας παίκτης είναι dealer, βλέπει και τους συνδυασμούς σου.')}
      ${hint('private', 'Results stay private until the end, except for a human dealer.',
        'Μέχρι τη λήξη τα αποτελέσματά σου είναι ιδιωτικά. Αν ένας παίκτης είναι dealer, τα βλέπει κι εκείνος.')}
      ${toggle('revealHistory', t('Share all guesses after the game', 'Εμφάνιση όλων των συνδυασμών στη λήξη'))}
      ${local || whispers === 'hidden' ? '' : select('whispers', t('Private messages', 'Προσωπικά μηνύματα'), ['always', 'between', 'off'])}
    </div>
    <div class="rule-grid extras">
      ${toggle('tournament', t('Tournament', 'Τουρνουά'))}
      <small>${t('Each player deals once in order. Highest score wins. No new players after the start.',
        'Κάθε παίκτης γίνεται dealer μία φορά με τη σειρά. Κερδίζει όποιος έχει τους περισσότερους πόντους. Δεν μπαίνουν νέοι παίκτες μετά την έναρξη.')}</small>
      ${toggle('dealerChallenge', t('Dealer Challenge', 'Πρόκληση για τον dealer'))}
      <small>${t('The dealer earns a point if nobody solves the code before time or attempts run out.',
        'Ο dealer παίρνει έναν πόντο αν κανείς δεν βρει τον κωδικό πριν τελειώσει ο χρόνος ή οι προσπάθειες.')}</small>
      <small class="rule-limit" role="status"
        data-default="${t('A two-minute timer is set. Adjust the limits below.', 'Ο χρόνος ορίστηκε στα 2 λεπτά. Άλλαξε τα όρια παρακάτω.')}"
        data-required="${t('Set a game time or attempt limit below.', 'Όρισε χρόνο παρτίδας ή όριο προσπαθειών παρακάτω.')}"></small>
      ${toggle('surprise', t('Surprise round', 'Γύρος έκπληξη'))}
      <small>${t('Each game gets a random difficulty and 3–6 digits, letters, mixed characters, colors or animals.',
        'Τυχαία δυσκολία σε κάθε παρτίδα με 3–6 αριθμούς, γράμματα, συνδυασμούς γραμμάτων και αριθμών, χρώματα ή ζωάκια.')}</small>
      ${toggle('achievements', t('Achievements', 'Επιτεύγματα'))}
      <small>${t('Earn special titles as you play.', 'Κέρδισε ξεχωριστούς τίτλους παίζοντας.')}</small>
      ${toggle('streaks', t('Win streaks', 'Σερί νικών'))}
      <small>${t('Count consecutive wins. Games as dealer only count in Dealer Challenge.',
        'Μετρά τις συνεχόμενες νίκες. Οι παρτίδες ως dealer μετράνε μόνο στην πρόκληση.')}</small>
    </div>
    <details class="rule-limits"${advanced ? ' open' : ''}>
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
        ${toggle('lateJoin', t('Skip the waiting list', 'Είσοδος χωρίς αναμονή'))}
      </div>
    </details>`}
  </fieldset></div>
  <aside id="rule-tip" hidden>
    <div role="status"></div>
    <button type="button" aria-label="${t('Close help', 'Κλείσιμο βοήθειας')}">${icon('close',18)}</button>
  </aside>`
}

function bindFavorites(form, rules, t, apply, hideTip) {
  const panel = form.querySelector('.favorite-rules')
  const mode = rules.hasAttribute('data-solo') ? 'solo' : rules.hasAttribute('data-local') ? 'pass' : 'online'
  const storageKey = 'crack.favorite.' + mode
  const confirm = panel.querySelector('.favorite-confirm')
  const status = panel.querySelector('[role=status]')
  const buttons = panel.querySelector('.favorite-buttons')
  const button = action => panel.querySelector(`[data-favorite="${action}"]`)
  const notice = message => { status.textContent = message }
  const empty = t('Save these rules on this device.', 'Κράτησε τις ρυθμίσεις σε αυτή τη συσκευή.')
  const present = t('Favorite available on this device.', 'Υπάρχουν αγαπημένες ρυθμίσεις σε αυτή τη συσκευή.')
  let pending

  function unavailable() {
    buttons.hidden = confirm.hidden = true
    notice(t('Device storage unavailable. You can still play.',
      'Η τοπική αποθήκευση δεν είναι διαθέσιμη. Μπορείς να παίξεις κανονικά.'))
  }
  function display(saved) {
    button('delete').hidden = button('load').hidden = !saved
    button('save').textContent = saved
      ? t('★ Update', '★ Ενημέρωση')
      : t('☆ Save favorite', '☆ Αποθήκευση αγαπημένων')
    notice(saved ? present : empty)
  }
  function clearConfirmation() {
    pending = null
    confirm.hidden = true
    buttons.hidden = false
  }
  function validate(values) {
    // Whitelist only rules in this form, never a room view or nickname.
    const snapshot = {}
    for (const key of Object.keys(defaults)) {
      const field = form.elements.namedItem(`rule-${key}`)
      // Older favorites predate private messages. Retain the room's current rule.
      if (field && !(key === 'whispers' && (field.disabled || values[key] === undefined))) snapshot[key] = values[key]
    }
    if (mode === 'solo') Object.assign(snapshot, {
      mode:'free', auto:true, dealerChallenge:false, tournament:false, visibility:'private', revealHistory:false,
    })
    if (snapshot.pool !== 'custom') snapshot.custom = defaults.custom
    // Reuse the game's exact limits, including normalized custom alphabets.
    const check = new Game()
    check.join('local','Player')
    check.act('local', {type:'settings', settings:snapshot})
    snapshot.custom = check.settings.custom
    return snapshot
  }

  try {
    display(localStorage.getItem(storageKey) !== null)
  } catch {
    return unavailable()
  }

  function cancelPending() {
    if (pending) {
      clearConfirmation()
      notice(t('No changes to favorite.', 'Τα αγαπημένα έμειναν ίδια.'))
    }
  }
  form.addEventListener('input', cancelPending)
  rules.querySelector('.rule-presets').addEventListener('click', cancelPending)
  panel.addEventListener('click', event => {
    const action = event.target.closest('[data-favorite]')?.dataset.favorite
    if (!action) return
    hideTip(null)
    let raw
    try {
      raw = localStorage.getItem(storageKey)
    } catch {
      return unavailable()
    }
    if (action === 'cancel') {
      clearConfirmation()
      return display(raw !== null)
    }
    if (action === 'load') {
      try {
        apply(validate(JSON.parse(raw)))
        notice(t('Loaded. Review the rules and press Save settings to apply.',
          'Φορτώθηκαν. Έλεγξε τους κανόνες και πάτα «Αποθήκευση» για εφαρμογή.'))
      } catch {
        notice(t('Favorite unavailable. Save a new one.', 'Αδυναμία φόρτωσης. Αποθήκευσε πάλι τις ρυθμίσεις.'))
      }
      return
    }
    if (action !== 'confirm' && raw !== null) {
      pending = { action, raw }
      notice(action === 'delete'
        ? t('Delete your saved favorite?', 'Διαγραφή των αγαπημένων ρυθμίσεων;')
        : t('Replace your saved favorite?', 'Αντικατάσταση των αγαπημένων ρυθμίσεων;'))
      buttons.hidden = true
      confirm.hidden = false
      button('cancel').focus()
      return
    }
    const task = pending?.action ?? action
    const conflict = pending && pending.raw !== raw
    clearConfirmation()
    if (conflict) return display(raw !== null)
    let values
    if (task === 'save') {
      if (!form.reportValidity()) return
      try {
        values = validate(readSettings(form))
      } catch {
        return notice(t('Check your alphabet, length and limits first.',
          'Έλεγξε πρώτα τους χαρακτήρες, το μήκος και τα όρια.'))
      }
    }
    try {
      if (task === 'delete') {
        localStorage.removeItem(storageKey)
        display(false)
        notice(t('Favorite deleted.', 'Τα αγαπημένα διαγράφηκαν.'))
      } else if (task === 'save') {
        localStorage.setItem(storageKey, JSON.stringify(values))
        display(true)
        notice(t('Favorite saved on this device.', 'Τα αγαπημένα αποθηκεύτηκαν στη συσκευή.'))
      }
    } catch {
      unavailable()
    }
  })
}

export function bindSettings(form, t = en => en) {
  const rules = form.querySelector('.game-rules')
  const tip = form.querySelector('#rule-tip')
  let activeHelp
  function showHelp(button) {
    activeHelp?.setAttribute('aria-expanded', 'false')
    activeHelp = activeHelp === button ? null : button
    tip.hidden = !activeHelp
    if (!activeHelp) return
    activeHelp.setAttribute('aria-expanded', 'true')
    const heading = document.createElement('b')
    heading.textContent = button.previousElementSibling.textContent
    tip.querySelector('div').replaceChildren(heading, t(...ruleHelp[button.dataset.ruleHelp]))
    tip.scrollTop = 0
    activeHelp.scrollIntoView({block:'nearest'})
  }
  rules.addEventListener('click', event => {
    const button = event.target.closest('[data-rule-help]')
    if (button) showHelp(button)
  })
  tip.querySelector('button').onclick = () => {
    activeHelp?.focus()
    showHelp(null)
  }
  if (rules.hasAttribute('data-readonly')) return

  const field = key => form.elements.namedItem(`rule-${key}`)
  const tournament = field('tournament'), challenge = field('dealerChallenge')
  const auto = field('auto'), timer = field('gameTime'), attempts = field('attempts')
  const limit = form.querySelector('.rule-limit')
  const limits = form.querySelector('.rule-limits')
  const presets = form.querySelector('.rule-presets')
  const keys = presets.querySelectorAll('button')
  let addedTimer = false

  function sync(changed) {
    if (changed === auto && auto.value === 'true') {
      tournament.checked = challenge.checked = false
    }
    if (tournament.checked || challenge.checked) auto.value = 'false'
    field('target').disabled = tournament.checked

    // Keep an untouched manual time limit when toggling the challenge.
    if (changed === timer) addedTimer = false
    const needsTime = challenge.checked && field('mode').value !== 'survival' && !attempts.valueAsNumber
    if (!needsTime && addedTimer) {
      timer.value = '0'
      addedTimer = false
    }
    if (needsTime && timer.value === '0' && (changed === challenge || changed === field('mode'))) {
      timer.value = '120'
      addedTimer = true
    }
    const missing = needsTime && !timer.valueAsNumber
    timer.setCustomValidity(missing ? limit.dataset.required : '')
    limit.textContent = missing ? limit.dataset.required : addedTimer ? limit.dataset.default : ''
    limit.classList.toggle('missing', missing)
    if (missing || challenge.checked && changed === challenge) limits.open = true
  }

  function pressed(button) {
    for (const key of keys) key.setAttribute('aria-pressed', String(key === button))
    presets.querySelector('small').textContent = button?.title || ''
  }

  function apply(values) {
    for (const [key, value] of Object.entries(values)) {
      const input = field(key)
      if (input.type === 'checkbox') input.checked = value
      else input.value = String(value)
    }
    addedTimer = false
    limits.open = !!(values.gameTime || values.roundTime || values.attempts || values.cooldown || !values.duplicates)
    pressed(null)
    sync()
  }
  bindFavorites(form, rules, t, apply, showHelp)
  presets.addEventListener('click', event => {
    const button = event.target.closest('[data-preset]')
    if (!button) return
    const preset = button.dataset.preset
    const speed = preset === 'speed', cycle = preset === 'tournament'
    const values = {
      length: 4, pool: 'numbers', difficulty: 'easy', auto: speed || (!cycle && auto.value === 'true'), rotation: 'next',
      target: speed ? 1 : defaults.target,
      mode: speed ? (rules.hasAttribute('data-local') ? 'turn' : 'free') : 'round',
      tournament: cycle, dealerChallenge: false, surprise: false,
      cooldown: 0, duplicates: true, gameTime: speed ? 60 : 0, roundTime: 0, attempts: 0,
    }
    showHelp(null)
    apply(values)
    pressed(button)
  })
  form.addEventListener('input', event => {
    showHelp(null)
    pressed(null)
    sync(event.target)
  })
  sync()
}

// Leave off settings absent from this form, e.g. room access on a shared device.
export function readSettings(form) {
  const settings = {}
  for (const [key, initial] of Object.entries(defaults)) {
    const field = form.elements.namedItem(`rule-${key}`)
    if (!field || (key === 'whispers' && field.disabled)) continue
    if (field.type === 'checkbox') settings[key] = field.checked
    else if (typeof initial === 'boolean') settings[key] = field.value === 'true'
    else if (typeof initial === 'number') settings[key] = Number(field.value)
    else settings[key] = field.value
  }
  if (settings.tournament) {
    settings.rotation = 'next'
    if ('lateJoin' in settings) settings.lateJoin = false
    settings.target = defaults.target
  }
  return settings
}
