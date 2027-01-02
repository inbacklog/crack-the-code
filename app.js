import { alphabet, cheers, Game, generate, normalize, reactions, valid } from './game.js'
import { avatarArt, avatarEmoji, avatarIndex, avatarNames, avatarUnlocked, baseAvatarCount, rewardStars, rewardDays, rewardBlitz } from './assets/avatars.js'
import { Blitz, blitzDuration } from './assets/blitz.js'
import { createBlitzUI } from './assets/blitz-ui.js'
import { openNotes, clearNotes, snapshotNotes, restoreNotes } from './assets/notes.js'
import { scoreCard, resultsText, resultsImage, nightImage } from './assets/results.js'
import { keepsakeImage, keepsakeText } from './assets/keepsake.js'
import { leaders, nightRows, funAwards, announcement, bests, rivals, surprise } from './assets/night.js'
import { clearChampions, readChampions, rememberChampions } from './assets/champions.js'
import { randomName, randomFace, revealFace, emojiParty } from './assets/fun.js'
import { playEffect } from './assets/vault-sound.js'
import { createSupport } from './assets/coffee.js'
import { openGuide } from './assets/guide.js'
import { openInstall } from './assets/install.js'
import { createChat } from './assets/chat.js'
import { Draft, saveEntry, restoreEntry, clearEntry } from './assets/draft.js'
import { pictures, picture, pictureName } from './assets/pictures.js'
import { Connection } from './transport.js'
import { BACKEND } from './config.js'
import { city, icon } from './icons.js'
import { bindSettings, label, readSettings, settingsForm } from './settings.js'
import { createProgress, isBoss, levels, levelScore, levelSettings, starsFor } from './assets/levels.js'
import { chapterStart, createLevelUI } from './assets/level-ui.js'
import { athensDay, challengeBook, challengeId, challengeRequest, invitePayload, linkFor } from './assets/challenges.js'
import { createChallengeUI } from './assets/challenge-ui.js'
import { createDailyBoard } from './assets/daily-board.js'

const $ = (s) => document.querySelector(s)
const stage = $('#stage'), dialog = $('#modal')
const read = (k) => {
  try {
    return localStorage.getItem('crack.' + k)
  } catch {
    return null
  }
}
const save = (k, v) => {
  try {
    localStorage.setItem('crack.' + k, v)
  } catch { /* Optional preferences */ }
}
let lang = read('lang') || (navigator.language.startsWith('el') ? 'el' : 'en')
const t = (en, el) => lang === 'el' ? el : en
const esc = (v) =>
  String(v ?? '').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll(
    '"',
    '&quot;',
  ).replaceAll("'", '&#39;')
const list = (n, fn) => Array.from({ length: n }, (_, i) => fn(i)).join('')
const btn = (act, body, cls = '', attrs = '') =>
  `<button type="button" class="${cls}" data-act="${act}" ${attrs}>${body}</button>`
const title = (text) => `title="${esc(text)}" aria-label="${esc(text)}"`
const tool = (act, img, text, extra = '') => btn(act, icon(img), 'tool', title(text) + ' ' + extra)
const primary = (act, text, img = 'check', attr = '') => btn(act, icon(img) + text, 'big gold', attr)
const passTitle = () => t('Pass & Play', 'Στην ίδια συσκευή')
const soloTitle = () => t('Solo', 'Σόλο')
const solo = () => local?.players.size === 1
const levelUI = createLevelUI({t, btn, primary})
const progress = createProgress()
const book = challengeBook()
const streakStart = baseAvatarCount + rewardStars.length
const blitzStart = streakStart + rewardDays.length
let blitz, bestInTab = 0
function blitzBest() {
  const saved = Number(read('blitz.best'))
  if (Number.isSafeInteger(saved)) bestInTab = Math.max(bestInTab, saved)
  return bestInTab
}
const challenges = createChallengeUI({t, btn, primary, book, streakGoal})
let freeSolo, level, firstAttempts = 0, reward, challenge, friendId, lastKeys
const settingsTitle = () => t('Game settings', 'Ρυθμίσεις παιχνιδιού')
const how = () => t('How to play', 'Πώς παίζεται')
const codeTitle = () => t('Room code', 'Κωδικός δωματίου')
const startTitle = () => t('Start game', 'Έναρξη παρτίδας')
const guessTitle = () => t('Submit guess', 'Υποβολή')
const copyTitle = () => t('Copy link', 'Αντιγραφή link')
const playersTitle = () => t('Players', 'Παίκτες')
const nameTitle = () => t('Nickname', 'Ψευδώνυμο')
const inviteParam = new URL(location.href).searchParams.get('room')?.toUpperCase()
let room = /^[A-Z2-9]{6}$/.test(inviteParam) ? inviteParam : ''
let pinMode = false
const pinTitle = () => t('Recovery PIN', 'PIN επιστροφής')
let screen = room ? 'join' : 'home', nick = '', localNames = ['', '']
let view, local, pass, pending, draft, blind = false
const drafts = new Map()
let sound = read('sound') === 'on', buzz = read('buzz') === 'on', ctx
const nudgeModes = typeof navigator.vibrate === 'function' ? ['visual', 'vibrate', 'off'] : ['visual', 'off']
let nudges = read('nudges') || 'visual'
if (!nudgeModes.includes(nudges)) nudges = 'visual'
let secretSetup = false, toastTimer, showing = 'mine'
const net = new Connection(BACKEND, receive, status, error)
const byId = (id) => view.players.find((p) => p.id === id)
const me = () => byId(view.me)
const owner = () => !!local || view.me === view.host
const admin = () => owner() || view.me === view.dealer
const canStart = () => !!local || view.me === (view.dealer || view.host)
let topIds = new Set()
const faces = [...avatarEmoji, ...avatarNames]
const artStart = faces.length - avatarNames.length
let face = Number(read('avatar') ?? -1)
if (!avatarUnlocked(face, progress.stars, book.stats().best, blitzBest())) face = artStart + Math.floor(Math.random() * (baseAvatarCount - artStart))
const avatar = (name, choice) => {
  const i = avatarIndex(name, choice)
  if (i >= artStart) return `<span aria-hidden="true" class="avatar illustrated">${avatarArt(i)}</span>`
  return `<span aria-hidden="true" class="avatar" style="--h:${(i * 41) % 360}">${faces[i]}</span>`
}

const chat = createChat({ net, t, esc, modal, avatar, icon })
const blitzUI = createBlitzUI({t, btn, primary, avatar})
const dailyBoard = createDailyBoard({backend:BACKEND,t,esc,btn,avatar,read,save,dialog,modal,dismiss,
  share:showChallengeShare,shortDate:challenges.shortDate})
const support = createSupport($('#supportCard'), t)

let lastQuip = -1
function llamaQuip() {
  const lines = [
    t('Need a prescription for that guess?', 'Θα χρειαστείς και συνταγή για να παίξεις;'),
    t('The pharmacy closes in a minute!', 'Το φαρμακείο κλείνει σε λίγο!'),
    t('Can I get you something for all that thinking?', 'Να σου φέρω κάτι για τη σκέψη;'),
    t('Our patience needs a refill!', 'Η υπομονή μας χρειάζεται ανανέωση!'),
    t('Take one guess with a glass of water.', 'Μία προσπάθεια με ένα ποτήρι νερό, παρακαλώ!'),
    t('Three friends are waiting at the counter!', 'Τρεις φίλοι σε περιμένουν στο ταμείο!'),
  ]
  lastQuip = (lastQuip + 1 + Math.floor(Math.random() * (lines.length - Number(lastQuip !== -1)))) % lines.length
  return lines[lastQuip]
}
net.onNudge = packet => {
  if (nudges === 'off' || document.hidden || local || !view || !me().canGuess ||
      view.game !== packet.game || view.round !== packet.round || view.step !== packet.step) return
  toast('👋 ' + llamaQuip(), true)
  if (nudges === 'vibrate') {
    try { navigator.vibrate?.(90) } catch { /* The visual notice still works. */ }
  }
}

function feedback(effect = '') {
  const win = effect === 'win'
  if (buzz && effect !== 'party') navigator.vibrate?.(win ? [55, 45, 75] : 12)
  if (!sound) return
  try {
    ctx ??= new AudioContext()
    ctx.resume().catch(() => {})
    if (win && !view?.dealerWin) return playEffect(ctx, 'vault')
    if (effect && !win) return playEffect(ctx, effect)
    const o = ctx.createOscillator(), g = ctx.createGain(), now = ctx.currentTime
    o.frequency.setValueAtTime(win ? 420 : 620, now)
    o.frequency.exponentialRampToValueAtTime(win ? 1650 : 280, now + (win ? .33 : .055))
    g.gain.setValueAtTime(.052, now)
    g.gain.exponentialRampToValueAtTime(.0001, now + (win ? .6 : .085))
    o.connect(g).connect(ctx.destination)
    o.start()
    o.stop(now + .65)
  } catch { /* Sound is optional on devices with restricted playback. */ }
}
function toast(message, llama = false) {
  const box = $('#toast')
  clearTimeout(toastTimer)
  ;(dialog.open ? dialog : document.body).append(box)
  if (llama) box.innerHTML = avatar('', 28) + '<span>' + esc(message) + '</span>'
  else box.textContent = message
  box.className = llama ? 'visible llama-toast' : 'visible'
  toastTimer = setTimeout(() => box.className = '', 3200)
}
function error(code) {
  pending = false
  const messages = {
    expired: t('This challenge expired. Try a new one.', 'Η πρόκληση έληξε. Δοκίμασε μια νέα.'),
    invalidName: t('Choose a nickname with 1–20 characters.', 'Διάλεξε ψευδώνυμο με 1–20 χαρακτήρες.'),
    nameTaken: t('Name taken. Use your original browser or recovery PIN.', 'Το όνομα χρησιμοποιείται. Μπες από τον αρχικό browser ή με το PIN επιστροφής.'),
    invalidPin: t('Check the nickname and PIN. The PIN may have expired.', 'Έλεγξε το ψευδώνυμο και το PIN. Το PIN μπορεί να έχει λήξει.'),
    transferred: t('Your seat moved to another device.', 'Η θέση σου μεταφέρθηκε σε άλλη συσκευή.'),
    roomFull: t('This room is full.', 'Το δωμάτιο είναι γεμάτο.'),
    locked: t('The host locked this room.', 'Το δωμάτιο είναι κλειδωμένο.'),
    tournamentOffline: t('Everyone must be online to start a tournament game.', 'Για να ξεκινήσει η παρτίδα του τουρνουά πρέπει να είναι όλοι συνδεδεμένοι.'),
    needLimit: t('Dealer Challenge needs a game timer or a guess limit.', 'Η πρόκληση dealer χρειάζεται χρονικό όριο παρτίδας ή όριο προσπαθειών.'),
    spectatorsOff: t('Spectating is off.', 'Δεν επιτρέπονται θεατές.'),
    inProgress: t('Game in progress. Try joining as a spectator.', 'Η παρτίδα ξεκίνησε. Δοκίμασε ως θεατής.'),
    forbidden: t('Only the host or dealer can do that.', 'Αυτό γίνεται μόνο από τον οικοδεσπότη ή τον dealer.'),
    badSettings: t(
      'Check the alphabet size, player limit and spectators.',
      'Έλεγξε το πλήθος χαρακτήρων, το όριο παικτών και τους θεατές.',
    ),
    notEnough: t(
      'Invite another player or switch to computer dealer.',
      'Προσκάλεσε έναν παίκτη ή επίλεξε τον υπολογιστή ως dealer.',
    ),
    badCode: t(
      'Check the length, characters and repeats.',
      'Έλεγξε το μήκος, τους χαρακτήρες και τις επαναλήψεις.',
    ),
    notTurn: t('The turn changed. Wait for yours.', 'Άλλαξε η σειρά. Περίμενε τη δική σου.'),
    notPlaying: t('The game is no longer active.', 'Η παρτίδα δεν είναι σε εξέλιξη.'),
    submitted: t('You already played this round.', 'Έπαιξες ήδη σε αυτόν τον γύρο.'),
    cooldown: t('Wait for the countdown.', 'Περίμενε να λήξει η αντίστροφη μέτρηση.'),
    duplicate: t('Already tried. Enter a different code.', 'Το δοκίμασες ήδη. Βάλε άλλον κωδικό.'),
    eliminated: t('No guesses left.', 'Τέλος προσπαθειών.'),
    network: t(
      'Can’t reach the server. Check your connection and retry.',
      'Δεν υπάρχει σύνδεση με τον server. Δοκίμασε ξανά.',
    ),
    roomMissing: t('Room not found. Check the code.', 'Δεν βρέθηκε δωμάτιο. Έλεγξε τον κωδικό.'),
    roomExpired: t('The room expired. Create a new one.', 'Το δωμάτιο έληξε. Άνοιξε νέο.'),
    sessionExpired: t('Session expired. Join again.', 'Η σύνδεση έληξε. Μπες ξανά.'),
    kicked: t('You were removed from the room.', 'Απομακρύνθηκες από το δωμάτιο.'),
    replaced: t('Your seat opened in another tab.', 'Μπήκες από άλλη καρτέλα.'),
    rateLimit: t('Slow down for a moment.', 'Περίμενε μια στιγμή.'),
    busy: t('Server busy. Try again shortly.', 'Ο server είναι απασχολημένος. Δοκίμασε ξανά.'),
  }
  toast(messages[code] || t('Try again.', 'Δοκίμασε ξανά.'))
}
function modal(heading, html) {
  if (chat.isOpen()) dismiss()
  document.body.append($('#toast'))

  dialog.innerHTML = `<div class="line"><h2 id="modalTitle">${heading}</h2>${
    tool('close', 'close', t('Close', 'Κλείσιμο'))
  }</div>${html}`
  // Keep the game controls and active play dialogs free of donation prompts.
  if (!document.body.classList.contains('in-play') && !$('#room-chat')) {
    const scrollArea = dialog.querySelector('.rule-body') || dialog
    scrollArea.insertAdjacentHTML('beforeend', support.footer())
  }
  if (!dialog.open) {
    // Chat opens below its toggle so a second tap on the bubble closes it.
    // Other dialogs still block the game until dismissed.
    if ($('#room-chat')) {
      const trigger = $('.chat-trigger')
      dialog.style.setProperty('--chat-top', Math.max(8, trigger.getBoundingClientRect().bottom + 10) + 'px')
      trigger.setAttribute('aria-expanded', 'true')
      dialog.show()
    } else dialog.showModal()
  }
  dialog.scrollTop = 0
}
function dismiss() {
  support.close()
  $('#pin-secret')?.remove()
  dialog.querySelector('.private-result')?.remove()
  if (resultURL) URL.revokeObjectURL(resultURL)
  resultURL = null
  if (chat.isOpen()) {
    $('.chat-trigger')?.setAttribute('aria-expanded', 'false')
    dialog.querySelector('#room-chat').remove()
  }
  if (dialog.open) dialog.close()
  document.body.append($('#toast'))
}
function top() {
  document.documentElement.lang = lang
  const footer = $('#support-footer')
  if (footer.lang !== lang) {
    footer.lang = lang
    footer.innerHTML = support.footer()
  }
  $('#top').innerHTML = `<div class="row">
    ${view ? tool('leave', 'exit', t('Leave room', 'Έξοδος')) : ''}
    ${btn('help', icon('help') + `<span>${how()}</span>`, 'nav help', title(how()))}
    ${view && !view.waiting && !local && net.chatSupported ? chat.button() : ''}
    </div><div class="row">
    ${
    btn('language', icon('globe', 19) + t('EN', 'ΕΛ'), 'nav', title(t('Switch to Greek', 'Switch to English')))
  }
    ${
    tool(
      'sound',
      sound ? 'sound' : 'muted',
      sound ? t('Mute', 'Σίγαση') : t('Enable sound', 'Ενεργοποίηση ήχου'),
    )
  }
    ${tool('preferences', 'sliders', t('Preferences', 'Προτιμήσεις'))}
    </div>`
}
const practiceTitle = () => t('Practice game', 'Εξάσκηση')
const collectionTitle = () => t('Achievements', 'Επιτεύγματα')
const championsTitle = () => t('Game nights', 'Ιστορικό βραδιών')
const installTitle = () => t('Add to home screen', 'Προσθήκη στην αρχική οθόνη')

function help(practice = false) {
  const live = view?.phase === 'playing'
  modal(how(), `${live ? `<p class="tiny">${t('The game continues while you read.', 'Η παρτίδα συνεχίζεται όσο διαβάζεις.')}</p>` : ''}<div id="guide"></div>`)
  openGuide($('#guide'), t, practice)
}

// No seat ids, room codes or nicknames are needed for the device collection.
// Shared-device players see their room's achievements separately.
const badgeKeys = ['lucky', 'speed', 'comeback', 'vault']
const collection = new Set((read('badges') || '').split(',').filter(k => badgeKeys.includes(k)))
function collectBadges() {
  if (local && !solo()) return
  const before = collection.size
  for (const key of me()?.badges || []) if (badgeKeys.includes(key)) collection.add(key)
  if (before !== collection.size) save('badges', [...collection].join(','))
}
function showCollection() {
  const descriptions = {
    lucky: t('Solve the code on your first guess.', 'Βρες τον κωδικό με την πρώτη προσπάθεια.'),
    speed: t('Solve in under 10 seconds.', 'Βρες τη λύση σε λιγότερο από 10 δευτερόλεπτα.'),
    comeback: t('Win on the last allowed guess, with a limit of at least two.', 'Κέρδισε στην τελευταία προσπάθεια με όριο τουλάχιστον δύο.'),
    vault: t('Win a Dealer Challenge as the dealer.', 'Κέρδισε την πρόκληση ως dealer.'),
  }
  const shared = local && !solo()
  const holders = key => shared ? view.players.filter(p => p.badges?.includes(key)).map(p => esc(p.name)).join(', ') : ''
  const has = key => shared ? !!holders(key) : collection.has(key)
  const count = badgeKeys.filter(has).length
  const who = shared ? t('This session', 'Αυτή η σειρά') : t('This device', 'Αυτή η συσκευή')
  modal(collectionTitle(), `<section class="collection">
    <div class="line"><strong>${who}</strong><b>${count} / ${badgeKeys.length}</b></div>
    <div class="progress-gems">${badgeKeys.map(k => `<i class="${has(k) ? 'lit' : ''}"></i>`).join('')}</div>
    ${badgeKeys.map(k => {
      const [art, ...name] = badgeTitle(k).split(' ')
      return `<div class="badge-card ${has(k) ? 'earned' : ''}">
        <span aria-hidden="true">${art}</span>
        <div><strong>${name.join(' ')}</strong><p>${descriptions[k]}</p>
          ${holders(k) ? `<small>${holders(k)}</small>` : ''}
        </div>${has(k) ? icon('check',20) : icon('lock',18)}
      </div>`
    }).join('')}
    <p class="tiny">${t('Turn on Achievements in Game settings before you play. Solo and online badges stay in this browser. Pass & Play awards belong to that session.',
      'Άνοιξε τα Επιτεύγματα στις Ρυθμίσεις παιχνιδιού πριν παίξεις. Στο Σόλο και online οι τίτλοι μένουν σε αυτόν τον browser. Στην ίδια συσκευή η παρέα κερδίζει τίτλους για τη συγκεκριμένη σειρά.')}</p>
  </section>`)
}

const turnTitle = () => t('It’s your turn!', 'Είναι η σειρά σου!')
const canNotify = () => 'Notification' in globalThis && 'serviceWorker' in navigator && 'ServiceWorkerRegistration' in globalThis &&
  typeof Notification.requestPermission === 'function' && 'showNotification' in ServiceWorkerRegistration.prototype
let systemAlerts = read('turnAlerts') === 'on' && canNotify() && Notification.permission === 'granted'
let activeTurn = '', alertSent = false
const pageTitle = document.title
function turnMessage(show) {
  if (!show && !alertSent) return
  alertSent = show
  navigator.serviceWorker?.controller?.postMessage({type:'turn', show, greek:lang === 'el'})
}
function updateTurn() {
  const active = !local && net.status === 'connected' && view?.phase === 'playing' &&
    view.turn === view.me && me()?.canGuess
  const key = active ? [view.me, view.game, view.step].join('/') : ''
  if (key === activeTurn) return
  activeTurn = key
  document.title = key ? `${turnTitle()} · ${pageTitle}` : pageTitle
  $('#turn-status').textContent = key ? turnTitle() : ''
  if (!key) return turnMessage(false)
  if (systemAlerts && document.hidden) turnMessage(true)
  else feedback()
}
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) checkBlitzClock()
  if (!document.hidden) turnMessage(false)
})
async function toggleAlerts() {
  if (!canNotify()) return
  if (systemAlerts) {
    systemAlerts = false
    turnMessage(false)
  } else {
    try {
      systemAlerts = (await Notification.requestPermission()) === 'granted'
    } catch { systemAlerts = false }
  }
  save('turnAlerts', systemAlerts ? 'on' : 'off')
  if (dialog.open && dialog.querySelector('[data-act=turn-alerts]')) preferences()
}
function showChampions() {
  const entries = readChampions()
  const dates = new Intl.DateTimeFormat(t('en-GB', 'el-GR'), { dateStyle: 'medium', timeStyle: 'short' })
  const caption = t(
    'The last 20 series and tournament winners are saved only in this browser.',
    'Οι νικητές των 20 τελευταίων σειρών και τουρνουά αποθηκεύονται μόνο σε αυτόν τον browser.',
  )
  const records = entries.map(({ date, winners, score, type }) => {
    const tour = type === 'tournament'
    const units = tour
      ? score === 1 ? t('point', 'πόντος') : t('points', 'πόντοι')
      : score === 1 ? t('win', 'νίκη') : t('wins', 'νίκες')
    return `<article class="champion-record">
      <header><span>${tour ? t('Tournament', 'Τουρνουά') : t('Series', 'Σειρά')} · ${score} ${units}</span>
      <time>${esc(dates.format(date))}</time></header>
      ${winners.map(p => `<div>${avatar(p.name, p.avatar)}<bdi>${esc(p.name)}</bdi>${icon('cup', 20)}</div>`).join('')}
    </article>`
  }).join('')
  modal(championsTitle(), `<p class="tiny">${caption}</p>${entries.length
    ? records + btn('clear-champions', t('Clear history', 'Διαγραφή ιστορικού'), 'plain')
    : `<div class="champions-empty">${icon('cup', 40)}<p>${t('Finish a series or a tournament with friends to see your first champions here.', 'Παίξε μια σειρά ή ένα τουρνουά με την παρέα σου για να δεις εδώ τους πρώτους νικητές.')}</p></div>`
  }`)
}
function home() {
  const name = `<label class="nick" for="nick">${nameTitle()}</label>
    <div class="name-field">${
    btn('avatar', avatar(nick, face), 'avatar-btn', title(t('Choose avatar', 'Διάλεξε avatar')))
  }<input id="nick" type="text" autocomplete="off" maxlength="20" placeholder="${
    t('Enter your name', 'Γράψε το όνομά σου')
  }" value="${esc(nick)}">${tool('shuffle', 'dice', t('Random name', 'Τυχαίο όνομα'))}</div>`
  const mainButton = (a, i, txt, c) =>
    btn(a, icon(i, 28) + `<span>${txt}</span>` + icon('right', 21), 'big menu-btn ' + c)
  const join = screen === 'join', offline = screen === 'offline'
  const saved = net.previous(join ? room : '')
  const rejoin = saved ? btn('rejoin', icon('replay', 18) +
    `<span>${t('Return as', 'Επιστροφή ως')} <bdi>${esc(saved.name)}</bdi> · ${esc(saved.code)}</span>`,
    'mini return-seat', `data-id="${esc(saved.code)}" data-value="${esc(saved.name)}"`) : ''
  const back = btn('back', icon('back', 18) + t('Back', 'Πίσω'), 'plain')
  let body
  if (net.status !== 'closed') {
    body = `<div class="center wait"><div class="spinner"></div><h2>${t('Connecting…', 'Σύνδεση…')}</h2><p>${
      t(
        'The first room after a break may take a minute.',
        'Το πρώτο δωμάτιο μετά από παύση ίσως χρειαστεί ένα λεπτό.',
      )
    }</p>${btn('cancel', t('Cancel', 'Άκυρο'), 'mini')}</div>`
  } else if (offline) {
    body = `${back}<h2>${passTitle()}</h2>
    <p>${t('Add all players. You can choose an automatic dealer next.', 'Πρόσθεσε όλους τους παίκτες. Μετά μπορείς να επιλέξεις αυτόματο dealer.')}</p>
    <div class="locals">${
      localNames.map((n, i) =>
        `<div class="row"><input autocomplete="off" data-person="${i}" value="${
          esc(n)
        }" maxlength="20" placeholder="${t('Player', 'Παίκτης')} ${i + 1}" aria-label="${
          t('Player', 'Παίκτης')
        } ${i + 1}">${tool('shuffle-local', 'dice', t('Random name', 'Τυχαίο όνομα') + ' ' + (i + 1), `data-value="${i}"`)}
        ${i > 1 ? tool('remove', 'close', t('Remove', 'Αφαίρεση'), `data-value="${i}"`) : ''}</div>`
      ).join('')
    }</div>
    ${localNames.length < 32 ? btn('add', icon('plus') + t('Add player', 'Προσθήκη παίκτη'), 'plain') : ''}
    ${primary('local', t('Continue', 'Συνέχεια'), 'play')}`
  } else if (join) {
    body = `${back}<h2>${pinMode ? pinTitle() : t('Join room', 'Είσοδος σε δωμάτιο')}</h2>${pinMode
      ? `<label class="nick" for="nick">${nameTitle()}</label>
         <input id="nick" class="recover-name" autocomplete="off" maxlength="20" value="${esc(nick)}">`
      : rejoin + name}
    <label class="nick" for="code">${codeTitle()}</label><input id="code" autocomplete="off" autocapitalize="characters" maxlength="6" placeholder="ABC123" value="${
      esc(room)
    }">
    ${pinMode ? `<label class="nick pin-label" for="recover-pin">${t('8-digit PIN', '8ψήφιο PIN')}</label>
      <input id="recover-pin" type="password" maxlength="12" inputmode="numeric" autocomplete="one-time-code"
        placeholder="•••• ••••" aria-describedby="pin-help">
      <p class="tiny" id="pin-help">${t('Use the PIN from Preferences on the other device. That device will disconnect.',
        'Βάλε το PIN από τις Προτιμήσεις της άλλης συσκευής. Η συσκευή εκείνη θα αποσυνδεθεί.')}</p>
      ${primary('recover', t('Recover my seat', 'Επιστροφή στη θέση μου'), 'phone')}`
      : `<label class="row check"><input id="spectate" type="checkbox">${
      t('Watch as spectator', 'Είσοδος ως θεατής')
    }</label>
    ${primary('connect', t('Join room', 'Είσοδος'), 'enter')}`}
    ${btn('use-pin', icon(pinMode ? 'back' : 'lock', 16) + (pinMode
      ? t('Join normally', 'Απλή είσοδος') : t('I have a recovery PIN', 'Έχω PIN επιστροφής')), 'plain use-pin')}`
  } else {body = `${rejoin}${name}<div class="choices">
    ${mainButton('create', 'create', t('Create room', 'Νέο δωμάτιο'), 'gold')}
    ${mainButton('join', 'enter', t('Join room', 'Μπες σε δωμάτιο'), 'purple')}
    <div class="or">${t('or', 'ή')}</div>
    <div class="local-modes">${btn('solo', icon('user', 21) + soloTitle(), 'big navy')}
      ${btn('offline', icon('phone', 21) + passTitle(), 'big navy')}</div></div>
    <div class="game-links">
      ${btn('practice', icon('play',17) + practiceTitle(), 'plain')}
      ${btn('collection', icon('medal',18) + collectionTitle(), 'plain')}
      ${btn('champions', icon('cup',17) + t('Nights', 'Βραδιές'), 'plain', title(championsTitle()))}
    </div>`}
  return `<section class="home ${screen}"><div class="hero"><img src="assets/heist.webp" alt="Crack the Code" width="1254" height="1254" fetchpriority="high"></div><div class="menu">${body}</div></section>`
}

function chooseAvatar(id) {
  const who = id && byId(id)
  book.session(athensDay())
  const {best} = book.stats()
  const speed = blitzBest()
  const section = (icon, label, total) => `<div class="face-section">${icon} ${label}<b>${total}</b></div>`
  const sections = {
    [baseAvatarCount]: section('★', t('Solo stars','Αστέρια στο Σόλο'), progress.stars),
    [streakStart]: section('🔥', t('Best daily streak','Καλύτερο σερί ημερών'), best),
    [blitzStart]: section('⚡', t('Blitz record','Ρεκόρ Blitz'), speed),
    0: section('', 'Emoji', ''),
  }
  modal(
    t('Choose avatar', 'Διάλεξε avatar'),
    `${btn('mystery', icon('dice', 21) + t('Mystery avatar', 'Avatar έκπληξη') + icon('spark', 19), 'mystery-btn', `data-id="${esc(id)}"`)}
    <div class="faces">${
      faces.map((_, i) => (i + artStart) % faces.length).map(i => {
        const cost = rewardStars[i-baseAvatarCount]
        const days = rewardDays[i-streakStart]
        const codes = rewardBlitz[i-blitzStart]
        const locked = !avatarUnlocked(i, progress.stars, best, speed)
        const caption = i < artStart ? faces[i] : t(...faces[i])
        const suffix = !locked ? '' : codes
          ? t(` · Crack ${codes} codes in one Blitz`, ` · Βρες ${codes} κωδικούς σε ένα Blitz`)
          : days
          ? t(` · Solve the daily challenge ${days} days in a row`, ` · Λύσε τον γρίφο ημέρας ${days} μέρες στη σειρά`)
          : t(` · Earn ${cost} stars in Solo`, ` · Κέρδισε ${cost} αστέρια στο Σόλο`)
        const badge = i < baseAvatarCount ? '' : `<span class="avatar-cost">${icon(locked ? 'lock' : 'check',11)} ${cost || days || codes}</span>`
        return (sections[i] || '') + btn('face', avatar('', i) + badge, codes ? 'avatar-btn blitz-face' : 'avatar-btn',
          `data-value="${i}" data-id="${esc(id)}" ${title(caption+suffix)} aria-pressed="${
            i === (who ? avatarIndex(who.name, who.avatar) : face)
          }" ${locked ? 'disabled' : ''}`)
      }).join('')
    }</div>`,
  )
}

function crowned(img) {
  const label = t('Room leader', 'Πρώτη θέση στους πόντους δωματίου')
  return `<span class="crowned">${img}<span class="gold-crown" role="img" ${title(label)}>
    <svg viewBox="0 0 36 26" aria-hidden="true">
      <path d="M6 22 2 6l10 5 6-9 6 9 10-5-4 16q-12-2-24 0Z" fill="#ffb528"
        stroke="#251942" stroke-width="2.6" stroke-linejoin="round"/>
      <path d="M5 9l8 5 5-9 5 9 8-5-2 7H7Z" fill="#fff489"/>
      <path d="M15 14l3-4 3 4-3 4Z" fill="#e84b78"/>
      <path d="M8 19q10-2 20 0" fill="none" stroke="#fff195" stroke-width="2"/>
    </svg></span></span>`
}
function streakFace(p) {
  const portrait = avatar(p.name,p.avatar)
  if (!(p.streak >= 2)) return portrait
  const heat = p.streak >= 5 ? 'blue' : p.streak >= 3 ? 'blaze' : 'ember'
  return `<span class="hot-streak ${heat}" ${title(t(`${p.streak} wins in a row`,`${p.streak} σερί νίκες`))}>
    ${portrait}<svg class="hot-flame" viewBox="0 0 32 40" aria-hidden="true">
      <path d="M17 2c1 10-10 12-9 20-2-2-3-4-3-6C-4 36 13 40 20 38c10-3 14-14 8-24-1 5-4 6-4 6C27 13 23 6 17 2Z" fill="currentColor" stroke="#181536" stroke-linejoin="round" stroke-width="2.4"/>
      <path d="M17 15c2 6-6 7-5 14l-3-3c-1 15 21 12 14-3l-2 5c1-5 0-9-4-13Z" fill="var(--core)"/>
      <path d="M16 28q-6 8 1 8 6-1-1-8" fill="#fff9cd"/></svg></span>`
}
function playerFace(p) {
  const portrait = streakFace(p)
  const img = topIds.has(p.id) ? crowned(portrait) : portrait
  if (!local && chat.canWrite(p)) {
    const hint = t('Private message to ', 'Προσωπικό μήνυμα προς ') + p.name
    const lock = view.phase === 'lobby' ? `<span class="whisper-mark">${icon('lock',11)}</span>` : ''
    return btn('whisper', img + lock, 'whisper-face', title(hint) + ` data-id="${esc(p.id)}" aria-haspopup="dialog"`)
  }
  return (local || p.id === view.me) && view.phase === 'lobby'
    ? btn(
      'avatar',
      img,
      'avatar-btn',
      title(t('Choose avatar', 'Διάλεξε avatar')) + ` data-value="${esc(p.id)}"`,
    )
    : img
}

function inviteLink() {
  const url = new URL(location.pathname, location.origin)
  url.searchParams.set('room', net.code)
  return url.href
}
function showQR() {
  const qr = globalThis.qrcode(0, 'M')
  qr.addData(inviteLink())
  qr.make()
  modal(
    t('Scan to join', 'Σάρωσε για είσοδο'),
    `<div class="center">
    <div class="qr">${qr.createSvgTag(5, 20)}</div>
    <h2 class="roomcode">${esc(net.code)}</h2>
    <input id="link" aria-label="URL" value="${esc(inviteLink())}" readonly>
    ${primary('copy', copyTitle(), 'copy')}</div>`,
  )
}
async function copy() {
  try {
    await navigator.clipboard.writeText(inviteLink())
    toast(t('Invite link copied!', 'Το link αντιγράφηκε!'))
  } catch {
    showQR()
    $('#link').select()
    toast(t('Copy this link to invite your friends.', 'Αντίγραψε το link για την παρέα.'))
  }
}
function roomTools() {
  const lock = view.locked
  return `<div class="line room-tools">
    <div>${
    local
      ? `<h2>${passTitle()}</h2>`
      : `<small>${codeTitle()}</small><b class="roomcode" id="room-code">${esc(net.code)}</b>`
  }</div>
    <div class="row">${
    local ? '' : `
    ${tool('copy', 'copy', copyTitle())}
    ${tool('qr', 'qr', t('Show QR', 'Εμφάνιση QR'))}
    ${navigator.share ? tool('share', 'share', t('Invite', 'Πρόσκληση')) : ''}
    ${
      owner()
        ? tool(
          'lock',
          lock ? 'lock' : 'unlock',
          lock ? t('Unlock', 'Ξεκλείδωμα') : t('Lock room', 'Κλείδωμα'),
          'aria-pressed="' + lock + '"',
        )
        : lock
        ? icon('lock')
        : ''
    }`
  }</div>
  </div>`
}
function roster() {
  const s = view.settings
  return `<section class="pane roster">${roomTools()}
    ${
    !local
      ? `<p class="tiny">${
        view.locked
          ? t('Room locked to new players', 'Το δωμάτιο κλειδώθηκε')
          : t('Share the link or QR to invite your friends.', 'Στείλε το link ή το QR στην παρέα σου.')
      }</p>`
      : ''
  }
    <h3>${icon('users')}${playersTitle()} <small>${view.players.filter((p) => !p.spectator).length}${
    !local ? ' / ' + s.maxPlayers : ''
  }</small></h3><div class="seats">
    ${
    view.players.map((p) => {
      const dealer = p.id === view.dealer
      const ready = p.online && (p.ready || local || (s.auto && p.id === view.host))
      const status = !p.online
        ? t('Offline', 'Εκτός')
        : p.waiting
        ? t('On the waiting list', 'Σε λίστα αναμονής')
        : p.spectator
        ? t('Spectator', 'Θεατής')
        : dealer
        ? 'Dealer'
        : ready
        ? t('Ready', 'Έτοιμος')
        : t('Waiting', 'Αναμονή')
      const role = p.id === view.host
        ? `<span class="host-mark" role="img" ${title(t('Host', 'Οικοδεσπότης'))}>${icon('house', 15)}</span>`
        : ''
      return `<div class="line person"><div class="row">${playerFace(p)}<div class="who"><b>${
        esc(p.name)
      } ${role}${streak(p)}</b><small class="${dealer ? 'gold-text' : ready ? 'aqua' : ''}">${status} ${
        p.points ? ' · ' + p.points + ' ' + t('pts', 'πτ.') : ''
      }</small></div></div>
        <div class="row">
        ${
        admin() && !s.auto && !activeTournament() && !p.waiting && !p.spectator && !dealer && p.online
          ? btn('dealer', t('Make dealer', 'Νέος dealer'), 'mini', `data-value="${esc(p.id)}"`)
          : ''
      }
        ${
        owner() && p.id !== view.host && !local
          ? tool('kick', 'close', t('Remove', 'Αφαίρεση'), `data-value="${esc(p.id)}"`)
          : ''
      }</div></div>`
    }).join('')
  }</div>
    ${
    !local && !me().spectator && !canStart()
      ? btn(
        'ready',
        icon('check') + (me().ready ? t('Ready!', 'Έτοιμος!') : t('I’m ready', 'Είμαι έτοιμος')),
        me().ready ? 'big navy aqua' : 'big purple',
      )
      : ''
  }
    </section>`
}
function dealerControl(s) {
  if (activeTournament() || (!owner() && !s.auto)) return ''
  const name = t('Automatic dealer', 'Αυτόματος dealer')
  const hint = s.auto
    ? t('Everyone plays. The game picks the code.', 'Παίζουν όλοι. Το παιχνίδι βάζει τον κωδικό.')
    : t('Turn on to play along with your friends.', 'Άνοιξέ το για να παίζετε όλοι.')
  const info = `${icon('robot', 28)}<span><b>${name}</b><small id="auto-hint">${hint}</small></span>`
  if (!owner()) return `<div class="auto-info" role="status">${info}</div>`
  return btn('auto-dealer', info + '<i aria-hidden="true"></i>', 'dealer-switch',
    `role="switch" aria-checked="${s.auto}" aria-label="${name}" aria-describedby="auto-hint"`)
}
function setAutoDealer(enabled) {
  // Only update the related rules. Leave the category, rotation, timers and scores alone.
  const settings = enabled ? { auto: true, tournament: false, dealerChallenge: false } : { auto: false }
  send({ type: 'settings', settings })
}
function lobby() {
  const s = view.settings, can = canStart()
  if (solo()) return soloLobby(s)
  const details = [
    [t('Code', 'Κωδικός'), `${s.length} × ${label(s.pool, t)}`],
    [t('Difficulty', 'Δυσκολία'), label(s.difficulty || 'easy', t)],
    [t('Repeated characters', 'Επανάληψη χαρακτήρων'), s.repeats ? t('Yes', 'Ναι') : t('No', 'Όχι')],
    [t('Mode', 'Λειτουργία'), label(s.mode, t)],
    s.tournament ? [t('Tournament', 'Τουρνουά'), t('One deal each', 'Μία φορά dealer ο καθένας')] :
      [t('Wins needed', 'Στόχος νικών'), s.target],
    ...(s.auto ? [] : [[t('Next dealer', 'Επόμενος dealer'), label(s.rotation, t)]]),
    [t('Visibility', 'Ορατότητα'), label(s.visibility, t)],
  ]
  if (secretSetup && can && !s.auto) {
    return `<section class="pane solo center"><div class="line">${
      tool('lobby', 'back', t('Lobby', 'Πίσω'))
    }<b>${esc(byId(view.dealer)?.name)} · Dealer</b>${
      tool('mask', 'eye', t('Show or hide', 'Εμφάνιση ή απόκρυψη'))
    }</div>
      <h2>${t('Set the secret', 'Βάλε τον κωδικό')}</h2>
      <p class="tiny">${
      t('Only the dealer should see this screen.', 'Μόνο ο dealer πρέπει να βλέπει αυτή την οθόνη.')
    }</p>
      ${!local ? `<div id="invite-wait">${inviteWhileWaiting()}</div>` : ''}
      ${editor(true)}</section>`
  }
  return `<div class="layout">${roster()}<section class="pane setup">
    <h2>${t('Game', 'Παρτίδα')} ${view.game}</h2>
    ${dealerControl(s)}
    ${
    can
      ? primary(
        s.auto ? 'start' : 'prepare',
        s.auto ? startTitle() : t('Set code & start', 'Βάλε κωδικό και ξεκίνα'),
        s.auto ? 'play' : 'lock',
      )
      : `<p class="center">${t('Waiting for', 'Περιμένουμε τον παίκτη')} <b>${
        esc(byId(view.dealer || view.host)?.name)
      }</b>…</p>`
  }
    ${btn('rules', icon('sliders') + settingsTitle(), 'big navy')}
    ${spotlight()}
    ${gameExtras()}
    ${tournamentPanel()}
    <dl>${details.map(([k, v]) => `<div class="line"><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>
    ${statsLink()}
    ${s.achievements ? btn('collection',icon('medal',17)+collectionTitle(),'mini') : ''}
  </section></div>`
}
function slots(value, length, edit = false, pool = view?.settings.pool) {
  const visual = pictures(pool)
  return `<div class="slots${visual ? ' visual' : ''}" style="--count:${length}">${
    list(length, (i) => {
      const key = value[i]
      const visible = visual && key && !(edit && blind)
      const v = visible ? picture(pool, key) : esc(key ? (edit && blind ? '•' : key) : '')
      const desc = visible ? pictureName(pool, key, t) : ''
      if (!edit) return `<span class="slot" ${desc ? 'role="img" ' + title(desc) : ''}>${v}</span>`
      const locked = draft.locked.has(i)
      const position = t('Position', 'Θέση') + ' ' + (i + 1)
      const name = key ? blind ? '•' : desc || key : t('empty', 'κενή')
      const attrs = `data-value="${i}"`
      const cell = btn('slot', v, 'slot' + (draft.cursor === i && !locked ? ' cursor' : ''),
        `${attrs} aria-label="${position} · ${esc(name)}" aria-pressed="${draft.selected === i}"` +
        (locked ? ' aria-disabled="true"' : ''))
      if (secretSetup) return cell
      const action = locked ? t('Unlock position', 'Ξεκλείδωσε τη θέση') : t('Lock position', 'Κλείδωσε τη θέση')
      const lock = btn('pin', icon(locked ? 'lock' : 'unlock', 17), 'pin',
        `${attrs} ${title(action + ' ' + (i + 1))} aria-pressed="${locked}"${key ? '' : ' disabled'}`)
      return `<div class="tile${locked ? ' pinned' : ''}">${cell}${lock}</div>`
    })
  }</div>`
}
function inviteWhileWaiting() {
  const ready = view.players.some((p) => p.online && !p.waiting && !p.spectator && p.id !== view.dealer)
  return ready
    ? ''
    : `<div class="line waiting-invite"><small>${
      t('Invite a player to start.', 'Προσκάλεσε παίκτη για να ξεκινήσεις.')
    }</small>${btn('copy', icon('copy', 16) + copyTitle(), 'mini')}</div>`
}
// Only the dealer composing a new secret ever uses the full configured alphabet.
function availableKeys() {
  return secretSetup ? alphabet(view.settings) : view.choices || ''
}
function editor(dealing) {
  const s = view.settings, letters = availableKeys()
  if (!letters) {
    return `<p>${t('Refresh to load the new keyboard.', 'Ανανέωσε τη σελίδα για το νέο πληκτρολόγιο.')}</p>`
  }
  const visual = pictures(s.pool)
  const columns = visual && letters.length > 10 ? 4 : letters.length <= 5
    ? letters.length
    : letters.length <= 20
    ? Math.ceil(letters.length / 2)
    : letters.length === 24
    ? 8
    : 9
  return `<div id="editor">
    <div class="ed-info">${dealing ? esc(label(s.pool, t)) : label(s.difficulty || 'easy', t)} · ${
    s.repeats ? t('Repeats allowed', 'Με επαναλήψεις') : t('No repeats', 'Χωρίς επαναλήψεις')
  }</div>
    <div id="input">${slots(draft.cells, s.length, true)}</div>
    <div class="pad ${visual ? 'visual' : letters.length <= 10 ? 'numeric' : ''}" style="--keys:${columns}">${
    [...letters].map(c => btn('key', visual ? picture(s.pool, c) : esc(c), 'key',
      `data-value="${esc(c)}" ${visual ? title(pictureName(s.pool, c, t)) : ''}`)).join('')
  }</div>
    <div class="row edit-tools">${
    dealing
      ? btn('random', icon('dice') + t('Random', 'Τυχαίος'), 'plain')
      : me().history.length
      ? btn('retry', t('Last guess', 'Προηγούμενη'), 'plain')
      : ''
  }
    ${btn('reset', t('Clear', 'Καθαρισμός'), 'plain')}${
    tool('erase', 'clear', t('Backspace', 'Διαγραφή'))
  }</div>
    ${
    primary(
      dealing ? 'start' : 'guess',
      dealing ? startTitle() : guessTitle(),
      dealing ? 'play' : 'check',
      'id="submit"',
    )
  }
  ${
    !dealing
      ? `<small class="swap-tip">${
        t('Tap a box to edit it or two to swap. Lock a symbol to keep it for your next guess.',
          'Πάτα μία θέση για αλλαγή ή δύο για ανταλλαγή. Το λουκέτο κρατά το σύμβολο για την επόμενη προσπάθεια.')
      }</small>`
      : ''
  }
  </div>`
}
function typeKey(key) {
  if (!$('#editor') || pending) return
  if (key === 'Backspace' || key === 'Delete') {
    draft.erase()
  } else {
    const c = normalize(key)
    if (!c || c.length !== 1 || !availableKeys().includes(c)) return
    if (draft.put(c) === false) {
      return toast(t('Use each character only once.', 'Κάθε χαρακτήρας επιτρέπεται μόνο μία φορά.'))
    }
  }
  updateInput()
}
function syncKeys() {
  for (const key of document.querySelectorAll('.pad [data-act="key"]')) {
    key.disabled = !view.settings.repeats && draft.cells.includes(key.dataset.value)
  }
}
function keepEntry() {
  if (!local && !secretSetup) saveEntry(view, draft, snapshotNotes(view))
}
function updateInput() {
  if (!$('#editor')) return
  keepEntry()
  $('#toast').className = ''
  const active = $('#input').contains(document.activeElement) && document.activeElement.dataset
  $('#input').innerHTML = slots(draft.cells, view.settings.length, true)
  if (active) $('#input [data-act="' + active.act + '"][data-value="' + active.value + '"]')?.focus({preventScroll:true})
  syncKeys()
  updateTime()
}
function resetEntry() {
  draft?.clear()
  blind = false
  pending = false
}

const time = (ms) => {
  const secs = Math.max(0, Math.floor(ms / 1000))
  return `${String(Math.floor(secs / 60)).padStart(2, '0')}:${String(secs % 60).padStart(2, '0')}`
}
const ratio = (n) => n == null ? '–' : n + '/' + view.settings.length
function updateTime() {
  if (!view) return
  const clock = $('#blitz-clock')
  if (clock) {
    const left = blitz.remaining()
    clock.textContent = time(Math.ceil(left / 1000) * 1000)
    clock.classList.toggle('urgent', left <= 10000)
    $('#blitz-bar').style.transform = `scaleX(${left/blitzDuration})`
    const offline = $('#duel-offline')
    if (offline) offline.hidden = navigator.onLine
  }
  const now = view.phase === 'playing' ? Date.now() + (local ? 0 : net.clockOffset) : view.now
  const digit = $('#count-digit')
  if (digit) {
    const remaining = Math.ceil((view.startedAt - now) / 1000)
    const value = remaining > 0 ? String(remaining) : t('Go!', 'Πάμε!')
    if (digit.textContent !== value) {
      digit.textContent = value
      digit.classList.toggle('go', remaining <= 0)
      if (remaining > 0) feedback()
    }
    return
  }
  if ($('#elapsed')) $('#elapsed').textContent = time(view.elapsed + now - view.now)
  for (const node of document.querySelectorAll('[data-until]')) {
    const left = Number(node.dataset.until) - now
    node.textContent = time(left + 999)
    node.classList.toggle('urgent', left < 10000)
  }
  const skip = $('#skip-move')
  if (skip) skip.hidden = !view.skip || net.status !== 'connected' || now < view.skip.at
  const submit = $('#submit')
  if (submit) {
    const wait = secretSetup ? 0 : Math.ceil((me().nextGuess - now) / 1000)
    submit.disabled = !!pending || (clock && (!blitz.remaining() || (blitz.token && !navigator.onLine))) ||
      wait > 0 || !valid(draft.code, view.settings, availableKeys())
    if (blitz?.sending) submit.textContent = t('Checking…','Έλεγχος…')
    else if (wait > 0) submit.textContent = `${t('Wait', 'Αναμονή')} ${wait}s`
    else if (!submit.querySelector('svg')) submit.innerHTML = icon('check') + guessTitle()
  }
}
function timers() {
  return `<div class="row clock">${icon('clock', 18)}<span id="elapsed">${time(view.elapsed)}</span>
    ${view.gameEnd ? `${t('Game', 'Παρτίδα')} <b data-until="${view.gameEnd}"></b>` : ''}
    ${view.roundEnd ? `${t('Round', 'Γύρος')} <b data-until="${view.roundEnd}"></b>` : ''}</div>`
}
function waitingRoom() {
  if (view.arrivedAfterGame) return `<section class="pane solo center" id="next-game">
    ${avatar(me().name, me().avatar)}
    <h2>${t('You’re in the room!', 'Μπήκες στο δωμάτιο!')}</h2>
    <p>${t('The game just ended. Chat or vote for a rematch while you wait for the next game.',
      'Η παρτίδα τελείωσε. Μέχρι την επόμενη μπορείς να μιλήσεις στο chat ή να ψηφίσεις για ρεβάνς.')}</p>
    ${poll()}
    ${admin() ? primary('again', t('Back to lobby', 'Στο δωμάτιο'), 'play') : ''}
  </section>`
  const next = view.waiting === 'tournament'
    ? t('You’ll join automatically when the tournament is over.', 'Θα μπεις αυτόματα μόλις ολοκληρωθεί το τουρνουά.')
    : view.waiting === 'round'
    ? t('You’ll play automatically in the next round.', 'Θα παίξεις αυτόματα από τον επόμενο γύρο.')
    : t('You’ll join automatically for the next game.', 'Θα μπεις αυτόματα στην επόμενη παρτίδα.')
  return `<section class="pane solo center" id="waiting-room" role="status">
    ${avatar(me().name, me().avatar)}
    <h2>${t('Your seat is saved!', 'Η θέση σου κρατήθηκε!')}</h2>
    <bdi>${esc(me().name)}</bdi> · ${esc(net.code)}
    <p class="aqua">${next}</p>
    ${view.phase === 'playing' || view.phase === 'paused' ? timers() : ''}
    <small>${view.phase === 'paused' ? t('Game paused', 'Η παρτίδα είναι σε παύση') :
      t('Keep this tab open. No need to join again.', 'Κράτησε ανοιχτή την καρτέλα. Δεν χρειάζεται να ξαναμπείς.')}</small>
  </section>`
}
function entryLabel(p) {
  if (!(p.entryRound > 1)) return ''
  return `<small class="entry-round">${t('From round', 'Από γύρο')} ${p.entryRound}</small>`
}
function skipLabel(p) {
  if (!p.skipped) return ''
  const label = p.skipped === 1 ? t('skipped move', 'παράλειψη σειράς') : t('skipped moves', 'παραλείψεις σειράς')
  return `<small class="skip-count">${p.skipped} ${label}</small>`
}
function board() {
  const all = view.players.filter(p => !p.waiting && !p.arrivedAfterGame).sort((a, b) => (a.rank ?? 100) - (b.rank ?? 100))
  const queue = view.players.filter(p => p.waiting || p.arrivedAfterGame)
  return `<section class="pane" id="board"><h3>${icon('cup')}${
    view.phase === 'ended' ? t('Final rankings', 'Τελική κατάταξη') : t('Live scores', 'Ζωντανή βαθμολογία')
  }</h3>
    ${view.phase === 'ended' ? '' : spotlight()}
    <div class="scorehead scores"><span>${t('Player', 'Παίκτης')}</span><span>${
    t('Tries', 'Φορές')
  }</span><span>${t('Last', 'Τώρα')}</span><span>${t('Best', 'Ρεκόρ')}</span><span>${
    t('Pts', 'Πόντοι')
  }</span></div>
    ${
    all.map((p) =>
      `<div class="scores ${p.id === view.me ? 'own' : ''} ${view.winners.includes(p.id) ? 'winning' : ''}">
      <div class="row"><i>${p.rank ?? ''}</i><span class="online ${p.online ? '' : 'off'}" title="${
        p.online ? t('Online', 'Εντός') : t('Offline', 'Εκτός')
      }">${playerFace(p)}</span><div class="who"><b>${esc(p.name)}${streak(p)}</b><small>${
        p.id === view.dealer
          ? 'Dealer'
          : p.spectator
          ? t('Spectator', 'Θεατής')
          : p.eliminated
          ? t('Out', 'Εκτός')
          : p.id === view.turn
          ? t('Playing', 'Παίζει')
          : p.submitted
          ? t('Sent', 'Έστειλε')
          : view.tournament && !view.tournament.cancelled
          ? `${view.tournament.scores[p.id] ?? 0} ${t('tournament pts', 'πτ. τουρνουά')}`
          : `${p.wins}/${view.settings.target} ${t('wins', 'νίκες')}`
      }</small>${entryLabel(p)}</div></div>
      <span>${p.attempts ?? '–'}</span><span>${ratio(p.latest)}</span><span>${
        ratio(p.best)
      }</span><b>${p.points}</b>
      ${skipLabel(p)}
      </div>`
    ).join('')
  }
    ${queue.length ? `<div class="queue-list tiny">${icon('clock', 16)}
      ${queue.some(p => p.arrivedAfterGame) ? t('Next game', 'Επόμενη παρτίδα') : t('Waiting list', 'Σε αναμονή')} · ${queue.map(p => `<bdi>${esc(p.name)}</bdi>`).join(', ')}</div>` : ''}
    </section>`
}
function historyCode(code) {
  const pool = view.settings.pool
  if (!pictures(pool)) return esc(code)
  const names = [...code].map(key => pictureName(pool, key, t)).join(', ')
  return `<span role="img" class="picture-code" ${title(names)}>${[...code].map(key => picture(pool,key)).join('')}</span>`
}
function historyPane() {
  const everyone = !solo() && ((!local && view.dealer === view.me) || view.settings.visibility === 'public' ||
    (view.phase === 'ended' && view.settings.revealHistory))
  const personal = view.me !== view.dealer && !me().spectator && !(local && !solo() && view.phase === 'ended')
  const winnersOnly = !solo() && !everyone && !view.dealerWin && view.phase === 'ended' && view.winners.length > 0
  if (!personal && !everyone && !winnersOnly) return ''
  const mine = personal && ((!everyone && !winnersOnly) || showing === 'mine')
  const rows = view.players.filter((p) => !mine || p.id === view.me).flatMap((p) =>
    p.history.map((h, i) => ({ ...h, player: p, n: h.winning ? p.attempts : i + 1 }))
      .filter((h) => mine || everyone || h.winning)
  ).sort((a, b) => b.at - a.at)
  return `<section class="pane" id="history"><div class="line"><h3>${
    mine
      ? t('My guesses', 'Προσπάθειές μου')
      : winnersOnly
      ? t('Winning guesses', 'Νικητήριες προσπάθειες')
      : t('All guesses', 'Όλες οι προσπάθειες')
  }</h3>
    ${
    personal && (everyone || winnersOnly)
      ? btn(
        'history',
        mine ? (winnersOnly ? t('Winners', 'Νικητές') : t('Show all', 'Όλες')) : t('Mine', 'Δικές μου'),
        'mini',
      )
      : ''
  }</div>
    <div class="feed">${
    rows.map((h) =>
      `<div class="line record ${h.winning ? 'winning' : ''}">
      <span>${h.winning ? icon('cup', 16) : ''} ${
        mine ? '#' + h.n : esc(h.player.name) + (h.winning ? ' #' + h.n : '')
      }</span><b>${historyCode(h.guess)}</b><strong>${h.score === null ? '…' : ratio(h.score)}</strong></div>`
    ).join('') ||
    `<p class="tiny">${t('Guesses will appear here.', 'Εδώ θα φαίνονται οι προσπάθειες.')}</p>`
  }</div></section>`
}
const notesTitle = () => t('My notes', 'Σημειώσεις μου')
const shareTitle = () => t('Share results', 'Κοινοποίηση αποτελεσμάτων')
const activeTournament = () => view.tournament && !view.tournament.finished && !view.tournament.cancelled
let resultURL = null

function gameExtras() {
  const s = view.settings
  const types = [
    [s.surprise, t('🎲 Surprise', '🎲 Έκπληξη')],
    [s.tournament, t('🏆 Tournament', '🏆 Τουρνουά')],
    [s.dealerChallenge, t('🛡️ Dealer Challenge', '🛡️ Πρόκληση dealer')],
    [s.streaks && view.players.some(p => p.streak >= 2), t('🔥 Hot streak', '🔥 Σερί νικών')],
    [s.achievements, t('🏅 Achievements', '🏅 Επιτεύγματα')],
  ].filter(([enabled]) => enabled)
  return types.length ? `<div class="room-extras">${types.map(([,text]) => `<span>${text}</span>`).join('')}</div>` : ''
}

function tournamentPanel() {
  const tour = view.tournament
  if (!tour) return ''
  if (tour.cancelled) return `<p class="tiny">${t(
    'A player left. Tournament cancelled. Room points are kept.',
    'Παίκτης αποχώρησε. Το τουρνουά ακυρώθηκε. Οι πόντοι δωματίου παραμένουν.',
  )}</p>`
  const leaders = tour.leaders.map(byId).filter(Boolean).map(p => esc(p.name)).join(' · ')
  const scores = tour.roster.map(byId).filter(Boolean).sort((a,b) => tour.scores[b.id] - tour.scores[a.id])
  const final = tour.finished
    ? `<div class="leaders">${icon('crown', 24)}${leaders ? t('Top spot', 'Κορυφή') + ' · ' + leaders : t('No winner', 'Χωρίς νικητή')}</div>` : ''
  const upNext = byId(tour.roster[tour.replay ? tour.index - 1 : tour.index])
  return `<section class="tournament${tour.finished ? ' trophy' : ''}">
    <h3>${icon('cup', 20)}${t('Tournament', 'Τουρνουά')}<small>${tour.index} / ${tour.total}</small></h3>
    ${final}
    <div class="tour-list">${scores.map(p =>
      `<div class="line"><span>${esc(p.name)}${p.id === view.dealer ? ' · Dealer' : ''}</span><b>${tour.scores[p.id]}</b></div>`
    ).join('')}</div>
    ${upNext && !tour.finished ? `<small>${tour.replay ? t('Replay with', 'Επανάληψη με') : t('Next dealer', 'Επόμενος dealer')} · ${esc(upNext.name)}</small>` : ''}
    ${owner() && view.phase === 'lobby' ? btn('stop-tour',t('End tournament', 'Λήξη τουρνουά'), 'mini') : ''}
  </section>`
}

function streak(p) {
  return p.streak >= 2 ? ` <span class="streak" ${title(t('Consecutive wins', 'Συνεχόμενες νίκες'))}>🔥${p.streak}</span>` : ''
}
function badgeTitle(key) {
  return {
    lucky: t('🎯 Lucky Shot', '🎯 Με την πρώτη'),
    speed: t('⚡ Speed Demon', '⚡ Αστραπή'),
    comeback: t('💥 Comeback King', '💥 Στο νήμα'),
    vault: t('🛡️ Vault Keeper', '🛡️ Φύλακας'),
  }[key]
}
function awards() {
  return (view.awards || []).filter(a => byId(a.id)).map(a =>
    `<span class="award">${badgeTitle(a.badge)}${view.winners.length > 1 ? ' · ' + esc(byId(a.id).name) : ''}</span>`
  ).join('')
}
function honors(people) {
  const collected = people.map(p => {
    const badges = (p.badges || []).map(badgeTitle)
    if (p.bestStreak >= 2) badges.unshift(t('🔥 Best streak', '🔥 Καλύτερο σερί') + ' × ' + p.bestStreak)
    return badges.length ? `<div><b>${esc(p.name)}</b> · ${badges.join(' · ')}</div>` : ''
  }).join('')
  return collected ? `<div class="honors">${collected}</div>` : ''
}

function shareChoices() {
  const choices = []
  if (view.phase === 'ended') {
    choices.push(['game', t('Game', 'Παρτίδα')])
    if (view.tournament && !view.tournament.cancelled) choices.push(['tournament', t('Tournament', 'Τουρνουά')])
    else if (!solo() && view.settings.target > 1) choices.push(['series', t('Series', 'Σειρά')])
  }
  if (topIds.size) choices.push(['night', t('Night awards', 'Βραδιά')])
  if (canTakePhoto()) choices.push(['photo', photoTitle()])
  if (!solo()) choices.push(['totals', t('Final table', 'Τελικός πίνακας')])
  return choices
}

async function previewResults(kind) {
  const choices = shareChoices()
  if (!choices.some(([key]) => key === kind)) {
    kind = choices.some(([key]) => key === 'tournament') ? 'tournament' : choices[0]?.[0]
  }
  if (!kind) return
  const heading = shareTitle()
  const tabs = choices.length <= 1 ? '' : `<div class="share-choices" role="group" aria-label="${heading}">${choices.map(
    ([key, label]) => btn('score-image', label, 'mini', `data-value="${key}" aria-pressed="${key === kind}"`)
  ).join('')}</div>`
  if (resultURL) URL.revokeObjectURL(resultURL)
  resultURL = null
  modal(heading, tabs + `<div class="results-preview" aria-live="polite"><p>${t('Preparing image…', 'Δημιουργία εικόνας…')}</p></div>`)
  const box = $('.results-preview')
  const night = kind === 'night' ? nightRows(view.players, t) : null
  const photo = kind === 'photo'
  const card = night || photo ? null : scoreCard(view, kind, t)
  if (level && kind === 'game') {
    const earned = view.winners.length ? starsFor(level, levelScore(level, me().attempts,firstAttempts)) : 0
    card.title = `${soloTitle()} · ${levelUI.title(level)} · ${label(level.pool,t)}`
    card.headers[3] = t('Stars', 'Αστέρια')
    card.rows[0].values[3] = earned + '/3'
    if (firstAttempts) card.rows[0].values[0] = firstAttempts + ' + ' + me().attempts
  }
  const text = photo ? keepsakeText(view,t) : resultsText(card, night)
  const name = 'crack-the-code-' + (level ? 'level-' + level.number : kind === 'game' ? view.game : kind) + '.png'
  let blob
  try {
    blob = photo ? await keepsakeImage(view,t) : night ? await nightImage(night, t) : await resultsImage(card, t)
  } catch { /* Text sharing works even when the device cannot allocate the canvas. */ }
  if (!box.isConnected || !dialog.open) return
  box.innerHTML = ''
  if (blob) {
    resultURL = URL.createObjectURL(blob)
    box.innerHTML = `<img src="${resultURL}" alt="${esc(text)}">
      <a class="big navy" href="${resultURL}" download="${name}">${t('Save image', 'Αποθήκευση εικόνας')}</a>`
  } else box.innerHTML = `<p class="score-text">${esc(text)}</p>`
  if (navigator.share) {
    const data = { title: 'Crack the Code' }
    if (blob && navigator.canShare && typeof File !== 'undefined') {
      const files = [new File([blob], name, {type: 'image/png'})]
      if (navigator.canShare({ ...data, files })) data.files = files
    }
    if (!data.files) data.text = text
    const share = document.createElement('button')
    share.className = 'big gold'
    share.innerHTML = icon('share') + (data.files ? heading : t('Share text', 'Κοινοποίηση κειμένου'))
    share.onclick = async () => {
      try {
        await navigator.share(data)
      } catch (e) {
        if (e.name !== 'AbortError') toast(t('Try copying the text.', 'Δοκίμασε να αντιγράψεις το κείμενο.'))
      }
    }
    box.insertBefore(share, box.querySelector('a'))
  }
  const copy = document.createElement('button')
  copy.className = 'mini copy-results'
  copy.textContent = t('Copy text', 'Αντιγραφή κειμένου')
  copy.onclick = async () => {
    try {
      await navigator.clipboard.writeText(text)
      copy.textContent = t('Copied!', 'Αντιγράφηκε!')
    } catch {
      if (!box.querySelector('.score-text')) box.insertAdjacentHTML('beforeend', `<p class="score-text">${esc(text)}</p>`)
      globalThis.getSelection()?.selectAllChildren(box.querySelector('.score-text'))
    }
  }
  box.append(copy)
}

const nightTitle = () => t('Player of the night', 'Παίκτης της βραδιάς')
const photoTitle = () => t('Group photo','Φωτογραφία παρέας')
const canTakePhoto = () => view.phase === 'ended' && !view.waiting && !view.arrivedAfterGame &&
  view.players.filter(p => !p.spectator && !p.waiting && !p.arrivedAfterGame).length >= 2
const shareNightTitle = () => t('Share recap', 'Κοινοποίηση βραδιάς')
const shareTableButton = () => solo() ? '' : btn('score-image', icon('share',17) +
  t('Share final table', 'Κοινοποίηση τελικού πίνακα'), 'mini share-table', 'data-value="totals"')
const nightButton = () => topIds.size
  ? btn('night', icon('crown',18) + nightTitle(), 'mini night-link') : ''

function spotlight() {
  if (solo()) return ''
  const message = announcement(view, t)
  return message ? `<div class="spotlight" role="status">${icon('spark',18)}<span>${esc(message)}</span></div>` : ''
}

function playfulTitles() {
  if (solo()) return ''
  const prizes = funAwards(view, t)
  if (!prizes.length) return ''
  return `<div class="prizes">${prizes.map(({title, people}) =>
    `<div><b>${title}</b> <span>${people.map(p => esc(p.name)).join(', ')}</span></div>`
  ).join('')}</div>`
}

function hiddenPrize() {
  const prize = surprise(view,t,blitz)
  if (!prize) return ''
  const [symbol, title, caption] = prize
  return `<div class="hidden-prize"><span aria-hidden="true">${symbol}</span>
    <div><b>${title}</b><small>${esc(caption)}</small></div></div>`
}

function poll() {
  if (local || !view.poll) return ''
  const { yes, total } = view.poll
  if (!total) return ''
  const count = yes.length + '/' + total
  const voted = yes.includes(view.me)
  const names = yes.map(id => byId(id)?.name).filter(Boolean).join(', ')
  const label = voted ? t('Undo vote', 'Αναίρεση') : t('Count me in', 'Θέλω ρεβάνς')
  return `<div class="poll" style="--votes:${yes.length / total * 100}%">
    <div role="status" title="${esc(names)}"><b>${count}</b>
      ${t('for a rematch', 'υπέρ της ρεβάνς')}</div>
    ${me().spectator ? '' : btn('vote', icon(voted ? 'check' : 'replay', 16) + label, 'mini',
      `aria-pressed="${voted}" title="${voted ? t('Undo vote', 'Αναίρεση ψήφου') : label}"`)}
    </div>`
}

function nightCard() {
  if (!topIds.size) return ''
  const [lead, ...rows] = nightRows(view.players, t)
  const symbols = { brain:'🔎', fast:'⚡', defense:'🛡️', lucky:'🐰' }
  return `<section class="night-card">
    <div class="starlight">
      <h3>${lead.title}</h3>
      <div class="night-winners">${lead.people.map(p =>
        `<div>${crowned(streakFace(view.players.find(player => player.name === p.name) || p))}<bdi>${esc(p.name)}</bdi></div>`
      ).join('')}</div>
      <span>${lead.value} · ${t('Room total', 'Σύνολο δωματίου')}</span>
    </div>
    ${!local && (view.champions.length || view.tournament?.finished) ? closestRival(rivals(view.players)[0]) : ''}
    <div class="night-roll">${rows.map(row =>
      `<div data-record="${row.key}"><span aria-hidden="true">${symbols[row.key]}</span>
        <div><b>${row.title}</b><small>${row.value}</small></div>
        <strong>${row.people.map(p => esc(p.name)).join(', ')}</strong></div>`
    ).join('')}
      ${btn('night-image',icon('share',18) + shareNightTitle(),'big navy')}
      ${canTakePhoto() ? btn('score-image', '📸 ' + photoTitle(), 'plain group-photo', 'data-value="photo"') : ''}
    </div>
  </section>`
}

const statsTitle = () => t('Session stats', 'Στατιστικά παρέας')
function statsLink() {
  return view.players.some(p => p.games || p.points)
    ? btn('stats', icon('cup', 16) + statsTitle(), 'mini stats-link')
    : ''
}

const recordsTitle = () => solo() ? t('Personal bests', 'Ατομικά ρεκόρ')
  : t('Records & rivals', 'Ρεκόρ και μονομαχίες')

function closestRival(opponent) {
  if (!opponent) return ''
  const { wins, draws, losses } = opponent.duel
  if (wins + draws + losses < 2) return ''
  const gap = Math.abs(wins - losses)
  const comment = !gap ? t('All tied!', 'Απόλυτη ισοπαλία!')
    : gap === 1 ? t('Just one win apart!', 'Μία νίκη διαφορά!')
    : t(`${gap} wins apart`, `${gap} νίκες διαφορά`)
  return `<div class="top-rival">
    <small>${t('Your biggest rival', 'Ο μεγάλος σου αντίπαλος')}</small>
    <div>${t('You','Εσύ')} <strong>${wins}–${losses}</strong>
      ${avatar(opponent.name, opponent.avatar)} <bdi>${esc(opponent.name)}</bdi></div>
    <small>${comment}${draws ? ' · ' + draws + ' ' + (draws === 1 ? t('draw', 'ισοπαλία') : t('draws', 'ισοπαλίες')) : ''}</small>
  </div>`
}

function showRecords() {
  const shared = local && !solo()
  const seats = view.players.filter(p => !p.spectator && !p.waiting && p.games)
  const chosen = shared ? seats.find(p => p.id === view.me) || seats[0] : me()
  if (!chosen) return
  const selector = shared ? `<select class="record-seat" aria-label="${t('Player','Παίκτης')}">${seats.map(p =>
    `<option value="${esc(p.id)}" ${p.id === chosen.id ? 'selected' : ''}>${esc(p.name)}</option>`
  ).join('')}</select>` : ''
  modal(recordsTitle(), selector + '<div class="record-panel"></div>')
  const update = id => {
    const snapshot = shared ? local.view(id) : view
    const player = snapshot.players.find(p => p.id === id)
    const opponents = rivals(snapshot.players)
    const records = bests(player, t)
    $('.record-panel').innerHTML = `<h3>${avatar(player.name,player.avatar)}<bdi>${esc(player.name)}</bdi></h3>
      ${records.length ? `<div class="night-bests">${records.map(r =>
        `<div><small>${r.label}</small><b>${r.value}</b></div>`).join('')}</div>` :
        `<p class="tiny">${t('Crack a code to set your first record.', 'Βρες έναν κωδικό για το πρώτο σου ρεκόρ.')}</p>`}
      ${closestRival(opponents[0])}
      ${solo() ? '' : `<h3>${t('Head-to-head', 'Μονομαχίες')}</h3>
        ${opponents.length ? `<table class="duels">
          <thead><tr><th>${t('Rival', 'Αντίπαλος')}</th><th>${t('Wins','Νίκες')}</th>
          <th>${t('Draws','Ισοπ.')}</th><th>${t('Losses','Ήττες')}</th></tr></thead>
          <tbody>${opponents.map(p =>
            `<tr><th scope="row"><bdi>${esc(p.name)}</bdi></th><td>${p.duel.wins}</td>
              <td>${p.duel.draws}</td><td>${p.duel.losses}</td></tr>`).join('')}</tbody>
        </table>` : ''}
        <p class="tiny">${t(
          'Each game you both played counts once. Finish ahead to win the duel. Equal ranks count as a draw.',
          'Κάθε παρτίδα που παίξατε και οι δύο μετράει μία φορά. Αν τερματίσεις πιο ψηλά, κερδίζεις τη μονομαχία. Ίδια θέση σημαίνει ισοπαλία.',
        )}</p>`}
    `
  }
  update(chosen.id)
  if (shared) $('.record-seat').onchange = e => update(e.target.value)
}

function statsTable() {
  const people = view.players.filter(p => !p.waiting && !p.spectator && (p.games || p.points)).sort((a, b) => b.points - a.points ||
    (a.fastestSolve ?? Infinity) - (b.fastestSolve ?? Infinity))
  const avg = (n) => n == null ? '–' : n.toFixed(1).replace('.', t('.', ','))
  const best = (ms) => ms == null ? '–' : `${time(ms)}${t('.', ',')}${Math.floor(ms / 100) % 10}`
  return `<table class="session"><thead><tr>
    <th>${t('Player', 'Παίκτης')}</th><th>${t('Games', 'Παρτίδες')}</th><th>${t('Wins', 'Νίκες')}</th>
    <th>${t('Avg tries', 'Μ.Ο.')}</th><th>${t('Fastest', 'Ρεκόρ')}</th></tr></thead>
    <tbody>${people.map(p => `<tr class="${p.id === view.me ? 'own' : ''}">
      <th scope="row">${esc(p.name)}${entryLabel(p)}</th><td>${p.games}</td><td>${p.points}</td>
      <td>${avg(p.averageGuesses)}</td><td>${best(p.fastestSolve)}</td></tr>`).join('')}</tbody></table>
    <p class="tiny">${t(
      'Games and wins include Dealer Challenges. Average tries and fastest solve only count games as a guesser.',
      'Στις παρτίδες και στις νίκες μετράνε και οι προκλήσεις dealer. Ο Μ.Ο. και το ρεκόρ αφορούν μόνο τις παρτίδες στις οποίες μαντεύεις.',
    )}</p>${honors(people)}
    ${(local && !solo() ? people.length : me().games) ? btn('records', icon('medal',17) + recordsTitle(), 'mini personal-stats') : ''}`
}

function podium() {
  const players = (view.podium || []).map(byId)
  if (!players.length) return ''
  const tiers = [2, 1, 3].map(rank => {
    const tied = players.filter(p => p.rank === rank)
    if (!tied.length) return ''
    return `<div class="tier place-${rank}">
      ${tied.map(p => `<div class="medalist">${playerFace(p)}<b>${esc(p.name)}</b></div>`).join('')}
      <div class="step"><b>${rank}</b></div></div>`
  })
  return `<div class="podium">${tiers.join('')}</div>`
}

let nextReaction = 0
let cheerFor = ''
net.onCheer = ({ from, to, game, emoji }) => {
  if (local || view?.phase !== 'ended' || view.game !== game || !cheers.includes(emoji)) return
  if (view.me === from && byId(to)) toast(t('Sent to ', 'Στάλθηκε σε ') + byId(to).name + ' ' + emoji)
  else if (view.me === to && byId(from)) showReaction({ id: from, emoji, personal: true })
}
function winnerCheers() {
  if (local) return ''
  const winners = view.winners.map(byId).filter(p => p?.online && p.id !== view.me)
  if (!winners.length) return reactionStrip()
  if (!winners.some(p => p.id === cheerFor)) cheerFor = winners[0].id
  const labels = [t('Crown', 'Στέμμα'), t('Laugh', 'Γέλιο'), t('Mind blown', 'Έκπληξη'), t('Applause', 'Χειροκρότημα')]
  const target = winners.length === 1 ? `<bdi>${esc(winners[0].name)}</bdi>`
    : `<select id="cheer-for" aria-label="${t('Choose a winner', 'Διάλεξε νικητή')}">${winners.map(p =>
      `<option value="${esc(p.id)}" ${p.id === cheerFor ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}</select>`
  return `<div class="cheers"><div>${t('Send to', 'Στείλε σε')} ${target}</div>
    <div class="emotes" role="group" aria-label="${t('Congratulate a winner', 'Συγχαρητήρια σε νικητή')}">${cheers.map(
      (emoji, i) => btn('cheer', emoji, '', `data-value="${emoji}" ${title(labels[i])}`)).join('')}</div></div>`
}

function reactionStrip() {
  if (local) return ''
  const names = lang === 'el' ? ['Μπράβο', 'Φωτιά', 'Γιορτή', 'Γέλιο', 'Έκπληξη', 'Καλή παρτίδα']
    : ['Applause', 'Fire', 'Party', 'Laugh', 'Mind blown', 'Good game']
  return `<div class="emotes" role="group" aria-label="${t('Reactions', 'Αντιδράσεις')}">${
    reactions.map((emoji, i) => btn('react', emoji, '', `data-value="${emoji}" ${title(names[i])}`)).join('')
  }</div>`
}

function showReaction({ id, emoji, party, personal }) {
  const player = byId(id)
  if (!player) return
  if (party?.length === 3) {
    $('#bursts')?.remove()
    if (!document.hidden) feedback('party')
    return emojiParty(party, t)
  }
  let tray = $('#bursts')
  if (!tray) {
    tray = document.createElement('div')
    tray.id = 'bursts'
    tray.setAttribute('role', 'status')
    document.body.append(tray)
  }
  if (tray.children.length >= 3) tray.firstElementChild.remove()
  const bubble = document.createElement('div')
  bubble.className = 'burst'
  if (personal) bubble.classList.add('personal')
  bubble.innerHTML = `<span>${esc(emoji)}</span><b>${esc(player.name)}</b>` +
    (personal ? `<small>${t('to you', 'για σένα')}</small>` : '')
  tray.append(bubble)
  setTimeout(() => bubble.remove(), 2400)
}

function countdown() {
  return `<section class="pane solo center countdown">
    <strong>${t('Game', 'Παρτίδα')} ${view.game} · ${label(view.settings.difficulty, t)}</strong>
    <h2>${t('Get ready!', 'Ετοιμαστείτε!')}</h2>
    <div class="count-ring"><b id="count-digit" role="timer" aria-live="polite"></b></div>
    <p>${label(view.settings.mode, t)} · ${view.settings.length} × ${label(view.settings.pool, t)}</p>
  </section>`
}

function controls() {
  if (challenge) return `<div class="line controls">
    ${btn('solo-return', icon('back',16) + soloTitle(), 'mini')}
    ${challenge.kind === 'daily' ? btn('daily-board', icon('users',16) + t('Friends','Παρέα'), 'mini daily-friends') : ''}
    ${btn('finish', icon('stop',16) + t('End', 'Λήξη'), 'mini')}
  </div>`
  return `<div class="line controls"><div class="row">
    ${tool('rules', 'sliders', settingsTitle())}
    ${tool('scores', 'cup', level ? t('Star goals','Στόχοι αστεριών') : t('Live scores', 'Βαθμολογία'))}
    ${!local ? tool('qr', 'qr', codeTitle()) : ''}
    ${!local && owner() ? tool('manage', 'users', playersTitle()) : ''}</div><div class="row">${
    admin()
      ? `
    ${
        view.phase === 'playing'
          ? btn('pause', icon('pause', 17) + t('Pause', 'Παύση'), 'mini')
          : btn('resume', icon('play', 17) + t('Resume', 'Συνέχεια'), 'mini')
      }
    ${btn('finish', icon('stop', 17) + t('End', 'Λήξη'), 'mini')}`
      : ''
  }</div></div>`
}
function roundProgress() {
  const seats = view.roundProgress
  const canNudge = id => !local && view.nudgeTargets?.includes(id)
  const sent = id => !local && view.nudged?.includes(id)
  if (view.turn && (canNudge(view.turn) || sent(view.turn))) {
    return btn('nudge', icon('bell', 17) + (sent(view.turn) ?
      t('Nudge sent', 'Το σκούντημα στάλθηκε') : t('Nudge', 'Σκούντημα')), 'mini',
      `data-id="${esc(view.turn)}" ${sent(view.turn) ? 'disabled' : ''}`)
  }
  if (!seats?.length || solo()) return ''
  const left = seats.filter(p => !p.submitted).length
  const message = t(`Waiting for ${left} of ${seats.length} players`,
    `Αναμονή για ${left} από ${seats.length} ${seats.length === 1 ? 'παίκτη' : 'παίκτες'}`)
  return `<div id="round-progress" class="${me().canGuess ? 'compact' : ''}">
    <span role="status">${message}</span>
    <div class="round-faces">${seats.map(({id, submitted}) => {
      const p = byId(id)
      const active = canNudge(id)
      const badge = submitted ? icon('check', 12) : active || sent(id) ? icon('bell', 13) : ''
      const face = `<span>${avatar(p.name, p.avatar)}<i>${badge}</i></span><bdi>${esc(p.name)}</bdi>`
      if (active) return btn('nudge', face, 'round-face nudge',
        `data-id="${esc(id)}" ${title(t('Nudge', 'Σκούντημα') + ' · ' + p.name)}`)
      const state = submitted ? t('Submitted', 'Έπαιξε') : t('Thinking', 'Σκέφτεται')
      const status = sent(id) ? t('Nudge sent', 'Το σκούντημα στάλθηκε') : state
      return `<span class="round-face${submitted ? ' sent' : sent(id) ? ' nudged' : ''}" role="img"
        ${title(p.name + ' · ' + status)}>${face}</span>`
    }).join('')}</div>
    ${!local && view.nudgeTargets?.length ? `<small>${t('Tap a bell to nudge. It takes three players.',
      'Πάτα το καμπανάκι για σκούντημα. Χρειάζονται τρεις παίκτες.')}</small>` : ''}
  </div>`
}
function skipMove() {
  if (local || !view.skip || !owner()) return ''
  const name = esc(byId(view.skip.id)?.name)
  return `<div id="skip-move" hidden>
    ${btn('skip', icon('clock', 16) + t('Skip move', 'Παράλειψη σειράς') + ` · <bdi>${name}</bdi>`, 'mini')}
    <small>${t('45 seconds have passed. They stay in the room.', 'Πέρασαν 45 δευτερόλεπτα. Ο παίκτης παραμένει στο δωμάτιο.')}</small></div>`
}
function playing() {
  const p = me(), s = view.settings
  if (blitz) {
    const last = p.history.at(-1)
    const previous = last ? `<b>${historyCode(last.guess)}</b><strong>${ratio(last.score)}</strong>` : ''
    return blitzUI.play(blitz, previous, editor(false), historyPane())
  }
  if (view.countingDown) return countdown()
  const scored = p.latest != null && !p.submitted && p.id !== view.dealer && !p.spectator
  const near = scored && p.latest === s.length - 1 && view.phase === 'playing'
  const almost = '🤏 ' + t('So close!', 'Παραλίγο!')
  const round = ['round', 'turn'].includes(s.mode) ? ` · ${t('Round', 'Γύρος')} ${view.round}` : ''
  let body
  if (view.phase === 'paused') body = `<h2>${t('Game paused', 'Η παρτίδα είναι σε παύση')}</h2>`
  else if (view.dealer === view.me) {
    body = `<h2>${t('Your secret', 'Ο κωδικός σου')}</h2>${slots(view.secret, s.length)}`
  } else if (p.spectator) body = `<h2>${t('Spectating', 'Παρακολούθηση')}</h2>`
  else if (local && pass?.done) {
    body = `<h2>${
      p.latest === null || p.submitted ? t('Guess sealed', 'Η προσπάθεια υποβλήθηκε') : ratio(p.latest)
    }</h2>
    <p>${
      p.submitted
        ? t('Results after everyone plays.', 'Αποτελέσματα όταν παίξουν όλοι.')
        : near ? `<strong class="near-miss">${almost}</strong>`
        : t('Characters in the right spot', 'Χαρακτήρες στη σωστή θέση')
    }</p>
    ${primary('pass', t('Hide & pass', 'Απόκρυψη και αλλαγή'), 'phone')}`
  } else if (p.canGuess) {
    body = `${view.turn === view.me && !local ? `<div class="turn-cue">${icon('bell',18)}${turnTitle()}</div>` : ''}
    <div class="line"><h2>${level ? levelUI.title(level) : local && !challenge ? esc(p.name) : t('Your guess', 'Η προσπάθειά σου')}</h2>
    <small>${t('Try', 'Προσπάθεια')} ${p.attempts + 1 + (view.limit ? p.skipped || 0 : 0)}${view.limit ? ' / ' + view.limit : ''}</small></div>${
      editor(false)
    }`
  } else {body = `<h2>${
      p.eliminated
        ? t('No guesses left', 'Τέλος προσπαθειών')
        : p.submitted
        ? t('Guess submitted', 'Η προσπάθεια υποβλήθηκε')
        : t('Up next', 'Παίζει τώρα') + ' · ' + esc(byId(view.turn)?.name)
    }</h2>`}
  return `<div class="layout"><div class="stack">
    <section class="pane play center">${controls()}
    <div class="play-detail">${challenge ? challengeHeader() : level ? `${soloTitle()} · ${label(level.pool,t)}` :
      `${solo() ? soloTitle() : label(s.mode, t)}${round} · ${t('Game', 'Παρτίδα')} ${view.game}`}
      ${isBoss(level) ? ' · ' + t('Code ', 'Κωδικός ') + (firstAttempts ? 2 : 1) + '/2' : ''}
      ${s.dealerChallenge ? ' · ' + t('🛡️ Dealer Challenge', '🛡️ Πρόκληση dealer') : ''}</div>
      ${challenge ? '' : timers()}${
    scored && !pass?.done
      ? `<div class="last-score${near ? ' near-miss' : ''}">${near ? almost : t('Last guess', 'Τελευταία προσπάθεια')} <strong>${
        ratio(p.latest)
      }</strong></div>`
      : ''
  }${p.canGuess ? roundProgress() : ''}${body}${!p.canGuess ? roundProgress() : ''}
    ${skipMove()}
    ${p.id !== view.dealer && !p.spectator && view.phase === 'playing' && !pass?.done
      ? btn('notes', icon('notes', 17) + notesTitle(), 'mini personal-notes') : ''}
    ${reactionStrip()}</section>
    ${level || challenge ? '' : historyPane()}</div><div class="stack">
    ${challenge ? historyPane() + challenges.info(challenge) : level ? historyPane() + levelUI.mission(level,progress,firstAttempts)
      : board() + tournamentPanel() + statsLink()}</div></div>`
}
function personalResult(player) {
  if (view.phase !== 'ended' || !player?.rank || player.id === view.dealer || player.spectator || player.waiting) return ''
  const rounds = ['round', 'turn'].includes(view.settings.mode)
  const last = player.history.at(-1)
  if (!last || (rounds && last.round !== view.round)) {
    return `<p class="tiny">${rounds
      ? t(`No guess from you in round ${view.round}.`, `Δεν έπαιξες στον γύρο ${view.round}.`)
      : t('You didn’t submit a guess.', 'Δεν έστειλες προσπάθεια.')}</p>`
  }
  const label = last.winning ? t('You got it!', 'Το βρήκες!')
    : rounds ? t('Your guess · Round ', 'Η προσπάθειά σου · Γύρος ') + view.round
    : t('Your last guess', 'Η τελευταία σου προσπάθεια')
  const improved = bests(player, t).filter(r => player.improved?.includes(r.key))
  const record = improved.length > 1 ? t('New personal bests', 'Νέα ατομικά ρεκόρ')
    : t('New personal best', 'Νέο ατομικό ρεκόρ')
  return `<div class="my-result"><span>${label} <strong>${ratio(last.score)}</strong></span>
    ${last.winning ? '' : slots(last.guess, view.settings.length)}
    ${improved.length ? `<div class="record-flash">🏅 ${record} · ${improved.map(r => r.value).join(' · ')}</div>` : ''}
    </div>`
}

function compareSeats() {
  if (!local || solo() || view.phase !== 'ended') return
  const players = view.players.filter(p => p.rank && p.id !== view.dealer && !p.spectator)
  modal(t('Compare guesses', 'Σύγκριση προσπαθειών'), `<p>${
    t('Pass the device to each player. Tap your own name to see your guess.',
      'Δώστε τη συσκευή σε κάθε παίκτη. Πάτησε το όνομά σου για να δεις την προσπάθειά σου.')
  }</p><div class="compare-seats">${players.map(p =>
    btn('compare-seat', avatar(p.name, p.avatar) + '<bdi>' + esc(p.name) + '</bdi>', 'mini', `data-id="${esc(p.id)}"`)
  ).join('')}</div>`)
}

function showSeatResult(id) {
  if (!local || solo() || view.phase !== 'ended' || !byId(id)?.rank || id === view.dealer) return
  const player = local.view(id).players.find(p => p.id === id)
  modal(esc(player.name), `<div class="private-result reveal center">
    <p>${t('The secret code', 'Ο μυστικός κωδικός')}</p>${slots(view.secret, view.settings.length)}
    ${personalResult(player)}
    ${primary('compare-seats', t('Hide and pass', 'Απόκρυψη και πάσα'), 'lock')}
  </div>`)
}

function ended() {
  if (blitz) {
    const earned = rewardBlitz.map((n,i) => n > blitz.priorBest && n <= blitz.score
      ? rewardNotice(blitzStart+i) : '').join('')
    const reveal = slots(view.secret,view.settings.length) + (me().attempts ? personalResult(me()) : '')
    return blitzUI.result(blitz, blitzBest(), hiddenPrize() + earned, reveal, me().attempts > 1 ? historyPane() : '')
  }
  if (challenge) return `<div class="layout"><div class="stack">
      ${challenges.outcome(challenge,view.winners.length > 0,me().attempts)}
      ${rewardNotice()}
      <section class="pane reveal center"><h3>${icon('unlock')}${t('The secret code','Ο μυστικός κωδικός')}</h3>
        ${slots(view.secret,view.settings.length)}${personalResult(me())}</section>
    </div><div class="stack">${historyPane()}${challenge.kind === 'friend' ? challenges.info(challenge) : ''}</div></div>`
  if (level) {
    const halfway = isBoss(level) && !firstAttempts && view.winners.length
    return `<div class="layout"><div class="stack">
      ${levelUI.result(level,progress,view.winners.length > 0,me().attempts,firstAttempts)}
      ${rewardNotice()}
      <section class="pane reveal center"><h3>${icon('unlock')}${t('The secret code','Ο μυστικός κωδικός')}</h3>
        ${slots(view.secret,level.length)}${personalResult(me())}${timers()}
        ${halfway ? '' : btn('results', icon('share',17) + shareTitle(), 'mini share-results') + friendButton()}
      </section></div><div class="stack">${historyPane()}${levelUI.mission(level,progress,firstAttempts)}</div></div>`
  }
  const names = (ids) => ids.map((id) => esc(byId(id)?.name)).join(', ')
  const rematch = admin() && !activeTournament()
  const final = !!(view.champions.length || view.tournament?.finished)
  return `<div class="layout${final && topIds.size ? ' with-night' : ''}"><div class="stack">
    <section class="reveal pane center">${podium() || icon('unlock', 54)}
    <h2>${solo() ? (view.winners.length ? t('Code cracked!', 'Το βρήκες!') : t('Game over', 'Τέλος παρτίδας'))
      : view.winners.length ? names(view.winners) + '!' : t('No winner', 'Χωρίς νικητή')}</h2>
    ${view.dealerWin ? `<strong class="aqua">${t('The dealer defended the code!', 'Ο dealer κράτησε τον κωδικό μυστικό!')}</strong>` : ''}
    ${awards()}
    ${tournamentPanel()}
    ${view.champions.length && view.settings.target > 1
      ? `<p>${t('Series won by ', 'Τίτλος σειράς · ')}${names(view.champions)}</p>` : ''}
    <p>${t('The secret code', 'Ο μυστικός κωδικός')}</p>
    ${slots(view.secret, view.settings.length)}
    ${local && !solo() ? btn('compare-seats', icon('lock', 16) + t('My guess', 'Η προσπάθειά μου'), 'mini')
      : personalResult(me())}
    ${timers()}
    ${hiddenPrize()}${spotlight()}${playfulTitles()}${poll()}
    ${rematch ? primary('rematch', !local && view.poll ? t('Start rematch', 'Ξεκίνα ρεβάνς') : t('Rematch', 'Ρεβάνς'), 'replay') +
      `<small class="rematch-hint">${view.settings.auto
        ? t('Same rules, fresh code.', 'Ίδιοι κανόνες, νέος κωδικός.')
        : t('Same rules. The next dealer picks a code.', 'Ίδιοι κανόνες. Ο dealer επιλέγει νέο κωδικό.')}</small>` : ''}
    ${
    rematch
      ? btn('again', icon('sliders',17) + (solo() ? t('Change settings', 'Άλλαξε ρυθμίσεις') : t('Back to lobby', 'Στο δωμάτιο')), 'mini share-results')
      : admin()
      ? primary(
        'again',
        view.tournament?.replay ? t('Replay this deal', 'Επανάληψη παρτίδας') :
          solo() ? t('Play again', 'Παίξε ξανά') :
          view.champions.length || view.tournament?.finished ? t('Play again', 'Παίξτε ξανά') : t('Next game', 'Επόμενη παρτίδα'),
        'play',
      )
      : `<p>${t('Waiting for the next game…', 'Αναμονή για την επόμενη παρτίδα…')}</p>`
  }
    ${btn('results', icon('share', 17) + shareTitle(), 'mini share-results')}
    ${friendButton()}
    ${final ? '' : nightButton()}
    ${view.settings.achievements ? btn('collection',icon('medal',17)+collectionTitle(),'mini share-results') : ''}
    ${winnerCheers()}</section>
    ${historyPane()}</div><div class="stack">${final ? nightCard() : ''}${board()}
    <section class="pane night-stats"><h3>${icon('clock')}${statsTitle()}</h3>${statsTable()}${shareTableButton()}</section>
    </div></div>`
}
function celebrate() {
  feedback('win')
  const bits = document.createElement('div')
  bits.className = 'confetti'
  bits.innerHTML = list(
    68,
    (i) =>
      `<i style="left:${Math.random() * 100}%;background:${
        ['#ffbf35', '#a28cff', '#6eeacb', '#ff7baf'][i % 4]
      };animation-delay:${Math.random() * .9}s;animation-duration:${1.25 + Math.random() * 1.5}s"></i>`,
  )
  document.body.append(bits)
  setTimeout(() => bits.remove(), 4000)
}
function render() {
  const seatsOffset = $('.seats')?.scrollTop || 0
  top()
  document.body.classList.toggle('room', !!view)
  const privacy = local && pass?.hidden
  document.body.classList.toggle('in-play',
    !!(privacy || secretSetup || view?.phase === 'playing' || view?.phase === 'paused'))
  stage.innerHTML = !view ? home() : view.waiting || view.arrivedAfterGame ? waitingRoom() : privacy
    ? `<section class="pane center solo handoff">
    ${icon('lock', 40)}<p>${t('Pass the device to', 'Δώσε τη συσκευή στον παίκτη')}</p>
    <h2>${playerFace(me())} ${esc(me().name)}</h2>
    ${primary('show', t('I’m ready', 'Είμαι έτοιμος'), 'eye')}${
      view.phase === 'playing' ? timers() : ''
    }</section>`
    : view.phase === 'lobby'
    ? lobby()
    : view.phase === 'ended'
    ? ended()
    : playing()
  if (view && !local && net.status !== 'connected') {
    stage.insertAdjacentHTML('afterbegin', `<div class="banner">${t('Reconnecting…', 'Επανασύνδεση…')}</div>`)
  }
  if ($('.seats')) $('.seats').scrollTop = seatsOffset
  if ($('#editor')) syncKeys()
  updateTime()
}
function receive(next) {
  const first = !view
  const promoted = view?.waiting && !next.waiting
  const freshReaction = next.reaction && !first &&
    (view.reaction?.at !== next.reaction.at || view.reaction?.id !== next.reaction.id)
  const phaseChange = view?.phase !== next.phase
  const editorChanged = view &&
    (view.dealer !== next.dealer || JSON.stringify(view.settings) !== JSON.stringify(next.settings))
  const self = (v) => v.players.find((p) => p.id === v.me)
  const skipped = !first && view.game === next.game && self(next).skipped > (self(view).skipped || 0)
  const confirmation = dialog.querySelector('[data-act="confirm-skip"]')
  if (dialog.open && confirmation && confirmation.dataset.value !== `${next.skip?.id}:${next.skip?.at}`) dismiss()
  const nextAttempt = !local && !first && (view.round !== next.round || view.step !== next.step ||
    self(view).attempts !== self(next).attempts)
  // Keep the keyboard in place when someone else plays during a tap.
  const scoreUpdate = !local && !phaseChange && !editorChanged &&
    next.phase === 'playing' && next.host === view.host && next.round === view.round &&
    next.step === view.step && !$('.banner') && $('#editor') &&
    self(view).canGuess && self(next).canGuess && self(view).attempts === self(next).attempts
  if (phaseChange || editorChanged || promoted) {
    $('#toast').className = ''
    if (next.phase !== 'paused' && view?.phase !== 'paused') resetEntry()
    secretSetup = false
    dismiss()
    if (phaseChange) {
      showing = next.phase === 'ended' && !solo() ? 'all' : 'mine'
      globalThis.scrollTo(0, 0)
    }
  }
  if (nextAttempt) resetEntry()
  // Local seats share one screen, never a draft. Locks last only for this game.
  const newGame = first || editorChanged || view.game !== next.game ||
    (phaseChange && !['paused','playing'].includes(next.phase))
  if (newGame) {
    drafts.clear()
    clearNotes()
  }
  view = next
  if (!local) chat.refresh()
  if (solo() && !challenge && !blitz && next.phase === 'playing') {
    lastKeys = next.choices
    friendId = reward = null
  }
  if (level && phaseChange && next.phase === 'ended' && next.winners.includes(next.me)) {
    const score = levelScore(level, me().attempts, firstAttempts)
    const before = progress.stars
    if (score) progress.record(level.number, score)
    const i = rewardStars.findIndex(n => before < n && progress.stars >= n)
    if (i !== -1) reward = baseAvatarCount + i
  }
  if (!next.waiting && !next.arrivedAfterGame && phaseChange && next.phase === 'ended' && !solo()) rememberChampions(next)
  topIds = new Set(solo() ? [] : leaders(view.players).map(p => p.id))
  if (!drafts.has(next.me)) drafts.set(next.me, new Draft(next.settings.length, next.settings.repeats))
  draft = drafts.get(next.me)
  if (!local && first) restoreNotes(next, restoreEntry(next, draft))
  if (newGame || nextAttempt || phaseChange || promoted) keepEntry()
  if (!local && phaseChange && next.phase === 'lobby' && next.rematch && next.dealer === next.me) secretSetup = true
  if (next.settings.achievements) collectBadges()
  updateTurn()
  if (!next.waiting && freshReaction) showReaction(next.reaction)
  if (scoreUpdate) {
    $('#board').outerHTML = board()
    const progress = $('#round-progress')
    if (progress) progress.outerHTML = roundProgress()
    if (showing === 'all' && next.settings.visibility === 'public') {
      const offset = $('.feed').scrollTop
      $('#history').outerHTML = historyPane()
      $('.feed').scrollTop = offset
    }
    updateTime()
    return
  }
  if (!local && !phaseChange && !editorChanged && secretSetup && !$('.banner')) {
    $('#invite-wait').innerHTML = inviteWhileWaiting()
    return
  }
  if (!local && first) {
    history.replaceState(null, '', inviteLink())
    pinMode = false
    nick = me().name
    if (me().avatar == null) net.send({ type: 'avatar', avatar: face })
  }
  render()
  if (promoted && !next.arrivedAfterGame) {
    globalThis.scrollTo(0, 0)
    toast(t('You’re in! 👋', 'Μπήκες στο παιχνίδι! 👋'))
  }
  if (skipped) toast(t('The host skipped your move after 45 seconds.', 'Ο οικοδεσπότης παρέλειψε τη σειρά σου μετά από 45 δευτερόλεπτα.'))
  if (!next.waiting && !next.arrivedAfterGame && !first && phaseChange && next.phase === 'ended' && view.winners.length) celebrate()
}
function status(s) {
  chat.status(s)
  if (s === 'reconnecting' && dialog.open && $('#pin-output')) dismiss()
  if (s === 'closed') {
    $('#bursts')?.remove()
    $('.emoji-party')?.remove()
    $('.mystery-reveal')?.remove()
    clearNotes()
    clearEntry()
    view = null
    secretSetup = false
    resetEntry()
    drafts.clear()
    draft = null
    dismiss()
    history.replaceState(null, '', location.pathname)
  }
  if (s !== 'connected') {
    updateTurn()
    render()
  }
}
function streakGoal({current, best}) {
  const i = rewardDays.findIndex(n => n > best)
  if (i < 0 || reward) return ''
  const index = streakStart + i
  return `<div class="streak-goal">${avatar('',index)}
    <div><small>${t('Next avatar','Επόμενο avatar')}</small><b>${t(...faces[index])}</b></div>
    <strong>${current}/${rewardDays[i]}</strong></div>`
}

function rewardNotice(index = reward) {
  if (!index) return ''
  return `<section class="pane reward-notice">
    ${avatar('',index)}
    <div><small>${t('Avatar unlocked!', 'Νέο avatar!')}</small><strong>${t(...faces[index])}</strong></div>
    ${face === index ? icon('check') : btn('use-reward', t('Use','Επιλογή'),'mini',`data-value="${index}"`)}
  </section>`
}

function friendButton() {
  if (!solo() || challenge || !view.winners.length || !lastKeys || me().attempts > 999) return ''
  return btn('invite-friend', icon('users',18) + t('Challenge a friend', 'Προκάλεσε φίλο'), 'big purple friend-btn')
}

function showChallengeShare({text,url}) {
  const full = text + '\n' + url
  modal(shareTitle(), `<div class="challenge-share">
    <p>${esc(text)}</p><input readonly aria-label="URL" value="${esc(url)}">
    ${navigator.share ? primary('native-challenge', t('Share','Κοινοποίηση'),'share') : ''}
    ${btn('copy-challenge',icon('copy',18) + t('Copy link','Αντιγραφή link'), 'big navy')}
    ${btn('copy-score', t('Copy text and link','Αντιγραφή κειμένου και link'),'plain')}
    </div>`)
  const box = $('.challenge-share')
  const copyText = async value => {
    try { await navigator.clipboard.writeText(value); toast(t('Copied!', 'Αντιγράφηκε!')) }
    catch {
      const field = document.createElement('textarea')
      field.value = value
      field.readOnly = true
      box.querySelector('input,textarea').replaceWith(field)
      field.select()
    }
  }
  box.querySelector('[data-act=copy-challenge]').onclick = () => copyText(url)
  box.querySelector('[data-act=copy-score]').onclick = () => copyText(full)
  const native = box.querySelector('[data-act=native-challenge]')
  if (native) native.onclick = async () => {
    try { await navigator.share({ title:'Crack the Code', text, url }) }
    catch (e) { if (e.name !== 'AbortError') await copyText(full) }
  }
}

async function loadChallenge(heading, request, ready) {
  modal(heading, `<p class="challenge-status" role="status">${t('Opening the vault…','Ανοίγει το χρηματοκιβώτιο…')}</p>`)
  const status = $('.challenge-status')
  try {
    if (!navigator.onLine) throw Error('network')
    const packet = await challengeRequest(BACKEND,request)
    if (!dialog.open || !status.isConnected) return
    dismiss()
    ready(packet)
  } catch (e) {
    if (!status.isConnected || !dialog.open) return
    const expired = ['expired','invalid'].includes(e.message)
    status.textContent = expired ? t('This link is invalid or has expired.', 'Το link δεν ισχύει ή έληξε.')
      : e.message === 'rateLimit' ? t('Wait a moment and retry.', 'Περίμενε λίγο και δοκίμασε ξανά.')
      : t('This challenge needs a connection. Levels and Free play work offline.',
        'Η πρόκληση χρειάζεται σύνδεση. Τα Επίπεδα και το Ελεύθερο παιχνίδι λειτουργούν offline.')
    if (!expired) {
      status.insertAdjacentHTML('afterend', primary('retry-open', t('Retry','Δοκίμασε ξανά'),'replay'))
      dialog.querySelector('[data-act=retry-open]').onclick = () => loadChallenge(heading,request,ready)
    }
  }
}

function inviteFriend() {
  if (!friendButton()) return
  const share = ({id}) => {
    friendId = id
    const score = challenges.count(me().attempts)
    showChallengeShare({
      text: t(`Crack the Code · I solved it in ${score}. Can you match or beat me? Link valid for 7 days.`,
        `Crack the Code · Το βρήκα με ${score}. Μπορείς να με φτάσεις ή να με περάσεις; Το link ισχύει για 7 μέρες.`),
      url: linkFor(location.href,'friend',id),
    })
  }
  if (friendId) return share({id:friendId})
  const request = invitePayload(view.settings,view.secret,lastKeys,me().attempts)
  loadChallenge(challenges.title('friend'),request,share)
}

function challengeHeader() {
  const {kind,id,target} = challenge
  const context = kind === 'daily' ? challenges.shortDate(id)
    : t('Target','Στόχος') + ' ' + target
  return `<strong class="aqua">${challenges.title(kind)}</strong> · ${context}`
}

function applyChallenge(packet) {
  const {kind,id,target,token,view:next} = packet
  const before = kind === 'daily' && book.stats(id).best
  book.remember(packet)
  reward = null
  if (kind === 'daily' && next.winners.includes(next.me)) {
    const best = book.stats(id).best
    const i = rewardDays.findIndex(days => before < days && best >= days)
    if (i !== -1) reward = streakStart + i
  }
  challenge = {kind,id,target,token}
  // Keep the player's nickname and appearance on this device.
  next.players[0].name = freeSolo.players.get(freeSolo.host).name
  next.players[0].avatar = face
  receive(next)
}

function openChallenge(kind, id, boardId) {
  if (!solo() || level || view.phase !== 'lobby') return
  const token = book.session(kind === 'daily' ? athensDay() : id)?.token
  loadChallenge(challenges.title(kind), {action:'start',kind,id,token}, packet => {
    history.replaceState(null,'',boardId ? linkFor(location.href,'board',boardId) : linkFor(location.href,kind,id))
    applyChallenge(packet)
    if (boardId) openBoard()
  })
}

function openBoard() {
  if (challenge?.kind === 'daily' && !challenge.sending) {
    dailyBoard.open(challenge, nick.trim(), face, view.phase === 'ended')
  }
}

async function submitChallenge(action) {
  const run = challenge
  if (!['guess','end'].includes(action.type) || run.sending || view.phase !== 'playing') return
  run.sending = pending = true
  updateTime()
  try {
    const {id,kind,token} = run
    const packet = await challengeRequest(BACKEND, {
      action:action.type, kind, id, token, guess:action.guess, attempt:me().attempts,
    })
    if (challenge !== run) return
    resetEntry()
    applyChallenge(packet)
  } catch (e) {
    if (challenge !== run) return
    run.sending = false
    error(e.message)
    updateTime()
  }
}

function backToSolo() {
  if (!challenge) return
  challenge = reward = null
  history.replaceState(null,'',location.pathname)
  receive(freeSolo.view(freeSolo.host))
}

function newSolo() {
  clearNotes()
  const g = new Game()
  const id = 'solo'
  try {
    g.join(id, nick.trim() || t('Player', 'Παίκτης'))
    g.act(id, {type: 'settings', settings: {auto: true, visibility: 'private', mode:'free', target:1}})
    g.act(id, {type: 'avatar', avatar: face})
    local = freeSolo = g
    receive(g.view(id))
  } catch (e) {
    error(e.message)
  }
}

// A level is an isolated game. Keep free play's rules, records and session intact.
function showLevels(number) {
  if (!solo() || !['lobby','ended'].includes(view.phase)) return
  if (number && (!levels[number - 1] || number > progress.unlocked)) return
  if (local !== freeSolo) freeSolo.act(freeSolo.host, {type:'avatar', avatar:me().avatar})
  firstAttempts = 0
  level = number ? levels[number - 1] : null
  local = freeSolo
  receive(local.view(local.host))
  globalThis.scrollTo(0, 0)
}

function playLevel(number, second = false) {
  if (!solo() || !level || !['lobby','ended'].includes(view.phase) ||
      !levels[number - 1] || number > progress.unlocked) return
  const game = new Game()
  const id = 'solo'
  game.join(id, me().name)
  game.act(id, {type:'avatar', avatar:me().avatar})
  game.act(id, {type:'settings', settings:levelSettings(levels[number - 1])})
  if (second && (!isBoss(level) || number !== level.number || firstAttempts || !view.winners.includes(id))) return
  firstAttempts = second ? me().attempts : 0
  game.act(id, {type:'start'})
  // Level symbols are distinct. A rotation keeps the generated keypad valid.
  if (second && game.secret === view.secret) game.secret = game.secret.slice(1) + game.secret[0]
  local = game
  level = levels[number - 1]
  receive(game.view(id))
}

function inviteBlitz() {
  if (!blitz || view.phase !== 'ended') return
  const share = ({id, target}) => {
    blitz.invite = {id, target}
    showChallengeShare({
      text: t(`Crack the Code · Blitz Challenge · Can you beat ${target} in 60 seconds?`,
        `Crack the Code · Blitz Challenge · Μπορείς να ξεπεράσεις το ${target} σε 60 δευτερόλεπτα;`),
      url: linkFor(location.href,'blitz',id),
    })
  }
  if (blitz.token) return share(blitz)
  if (blitz.invite) return share(blitz.invite)
  loadChallenge('Blitz Challenge',{action:'blitzCreate',codes:blitz.codes},share)
}

function openBlitz(id, start = false) {
  const token = book.session(id)?.token
  const action = token || start ? 'blitzStart' : 'blitzInfo'
  loadChallenge('Blitz Challenge', {action,kind:'blitz',id,token}, packet => {
    if (packet.token) return receiveBlitz(packet)
    blitz = {intro:true,id,target:packet.target}
    render()
  })
}

function recordBlitz() {
  if (blitz.score <= blitzBest()) return
  bestInTab = blitz.score
  save('blitz.best', String(blitz.score))
}

// Remote runs never construct a local Game for the challenge. Only the server
// evaluates guesses, advances the sequence and decides which attempts count.
function receiveBlitz(packet) {
  const {id,token,score,target,attempts,early,remaining,view:next} = packet
  const resumed = blitz?.token === token
  const solved = resumed && score > blitz.score
  const priorBest = resumed ? blitz.priorBest : blitzBest()
  const wall = Date.now(), tick = performance.now()
  const left = resumed && blitz.remaining() > 0 ? Math.min(remaining,blitz.remaining()) : remaining
  blitz = {id,token,score,target,attempts,early,priorBest,
    remaining: () => Math.max(0, left - Math.max(Date.now()-wall, performance.now()-tick))}
  if (!resumed || next.phase === 'ended') book.remember(packet)
  recordBlitz()
  next.players[0].name = freeSolo.players.get(freeSolo.host).name
  next.players[0].avatar = face
  resetEntry()
  receive(next)
  if (next.phase === 'ended' && resumed && score > target) celebrate()
  else if (solved) feedback('vault')
}

async function submitBlitz(action, guess) {
  const run = blitz
  if (!run?.token || run.sending || view.phase !== 'playing') return
  run.sending = pending = true
  updateTime()
  try {
    const {id, token, attempts} = run
    const packet = await challengeRequest(BACKEND, {action,kind:'blitz',id,token,attempt:attempts,guess})
    if (blitz === run) {
      receiveBlitz(packet)
      if (run.finishRequested && packet.view.phase === 'playing') finishBlitz()
    }
  } catch (e) {
    if (blitz !== run) return
    run.sending = run.finishRequested = false
    run.retryAt = Date.now() + 3000
    if (e.message === 'expired') {
      exitBlitz()
      return error('expired')
    }
    error(e.message)
    updateTime()
  }
}

function exitBlitz() {
  if (blitz?.id) history.replaceState(null,'',location.pathname)
  blitz = null
  local = freeSolo
  receive(local.view(local.host))
  globalThis.scrollTo(0,0)
}

function startBlitz() {
  if (!blitz || !solo() || !['lobby','ended'].includes(view.phase)) return
  if (blitz.id && blitz.intro) return openBlitz(blitz.id, true)
  if (blitz.token) history.replaceState(null,'',location.pathname)
  const player = freeSolo.players.get(freeSolo.host)
  blitz = new Blitz(player.name, player.avatar)
  blitz.priorBest = blitzBest()
  local = blitz.game
  receive(local.view(local.host))
}

function finishBlitz() {
  if (blitz?.token) {
    dismiss()
    if (blitz.sending) {
      blitz.finishRequested = true
      return
    }
    return submitBlitz('blitzEnd')
  }
  if (!blitz?.game || view.phase !== 'playing') return
  blitz.finish()
  receive(local.view(local.host))
  if (blitz.score > blitz.priorBest) celebrate()
}

function checkBlitzClock() {
  if (blitz?.token && view.phase === 'playing' && !blitz.remaining() && !blitz.sending &&
      !(blitz.retryAt > Date.now()) && navigator.onLine) return submitBlitz('blitzStart')
  if (blitz?.game && view.phase === 'playing' && !blitz.remaining()) finishBlitz()
}

function guessBlitz(guess) {
  if (blitz.token) return submitBlitz('blitzGuess',guess)
  const solved = blitz.guess(guess)
  if (blitz.game.phase === 'ended') return finishBlitz()
  resetEntry()
  if (solved) {
    recordBlitz()
    local = blitz.game
    feedback('vault')
  }
  receive(local.view(local.host))
}

function soloLobby(s) {
  if (blitz) return blitzUI.intro(blitzBest(),blitz.target)
  if (level) return levelUI.map(level, progress)
  const pools = ['numbers','colors','animals','greek','english','mixed']
  const sample = { numbers:'123', greek:'ΑΒΓ', english:'ABC', mixed:'A7Z' }
  const options = pools.map(pool => {
    const group = alphabet({pool})
    const art = pictures(pool) ? [0,2,5].map(i => picture(pool, group[i])).join('') : sample[pool]
    const caption = pool === 'greek' ? t('Greek','Ελληνικά') : pool === 'english' ? t('English','Αγγλικά') : label(pool,t)
    return btn('solo-pool', `<span aria-hidden="true">${art}</span>${caption}`, '',
      `data-value="${pool}" aria-pressed="${!s.surprise && s.pool===pool}"`)
  }).join('')
  return `<section class="pane solo solo-setup center">
    <div class="line"><h3>${icon('user')}${soloTitle()}</h3>${playerFace(me())}</div>
    ${levelUI.banner(progress)}
    ${challenges.tile()}
    ${blitzUI.tile(blitzBest())}
    <div class="free-play-label">${t('Free play','Ελεύθερο παιχνίδι')}</div>
    <div class="solo-pools">${options}</div>
    <p class="tiny">${s.surprise ? '🎲 ' : ''}${s.length} × ${label(s.pool,t)} · ${label(s.difficulty,t)}
      · ${s.repeats ? t('Repeats allowed', 'Με επαναλήψεις') : t('No repeats', 'Χωρίς επαναλήψεις')}</p>
    ${primary('start',startTitle(),'play')}
    ${btn('rules',icon('sliders')+settingsTitle(),'big navy')}
    ${statsLink()}
  </section>`
}

function newLocal() {
  clearNotes()
  try {
    const g = new Game()
    localNames.forEach((name, i) => {
      const id = 'p' + i
      g.join(id, name.trim() || `${t('Player', 'Παίκτης')} ${i + 1}`)
      if (i === 0) {
        g.act(id, { type: 'settings', settings: { maxPlayers: 32 } })
        g.act(id, { type: 'avatar', avatar: face })
      }
    })
    local = g
    receive(g.view(g.host))
  } catch (e) {
    error(e.message)
  }
}
// Erase the previous player's screen before changing hands, including on timeout.
function handoff(to = 'next') {
  const current = view.me
  const order = local.competitors.map((p) => p.id)
  const index = to === 'first' ? 0 : order.indexOf(current) + 1
  const next = local.turn ||
    [...order.slice(index), ...order.slice(0, index)].find((id) =>
      local.view(id).players.find((p) => p.id === id)?.canGuess
    )
  const id = to === 'dealer' ? local.dealer : next
  if (!id) return
  resetEntry()
  pass = { hidden: true }
  showing = 'mine'
  dismiss()
  receive(local.view(id))
  globalThis.scrollTo(0, 0)
}
function send(action) {
  if (challenge) return submitChallenge(action)
  if (!local) return net.send(action)
  try {
    if (blitz && action.type === 'guess') return guessBlitz(action.guess)
    const actor = action.type === 'guess'
      ? view.me
      : action.type === 'start'
      ? local.dealer || local.host
      : action.type === 'avatar'
      ? action.id
      : local.host
    local.act(actor, action)
    if (action.type === 'rematch' && !local.settings.auto) {
      handoff('dealer')
      secretSetup = true
      return true
    }
    if ((action.type === 'start' || action.type === 'rematch') && !solo()) return handoff('first')
    if (action.type === 'guess') {
      resetEntry()
      if (!solo()) pass = { done: true }
    }
    if (local.phase === 'ended' || local.phase === 'lobby') pass = null
    receive(local.view(local.phase === 'lobby' ? local.host : view.me))
    return true
  } catch (e) {
    error(e.message)
    return false
  }
}

function pinPanel() {
  if (!view || local || me().spectator) return
  modal(pinTitle(), `<section class="pin-panel">
    <div><bdi>${esc(me().name)}</bdi> · <strong>${esc(net.code)}</strong></div>
    <p>${t('Before changing devices, make a PIN. On the other device, choose Join room → I have a recovery PIN. Enter this nickname, room code and PIN.',
      'Πριν αλλάξεις συσκευή, βγάλε PIN. Στη νέα συσκευή επίλεξε «Μπες σε δωμάτιο» → «Έχω PIN επιστροφής». Βάλε αυτό το ψευδώνυμο, τον κωδικό δωματίου και το PIN.')}</p>
    <p class="tiny">${t('Keep it private. One use, up to 6 hours while the room is active. A new PIN cancels the last one.',
      'Κράτησέ το μυστικό. Ισχύει για μία χρήση, έως 6 ώρες όσο υπάρχει το δωμάτιο. Κάθε νέο PIN ακυρώνει το προηγούμενο.')}</p>
    <div id="pin-output" role="status"></div>
    ${primary('issue-pin', t('Create PIN', 'Δημιουργία PIN'), 'lock')}
    ${btn('revoke-pin', t('Cancel existing PIN', 'Ακύρωση υπάρχοντος PIN'), 'plain')}
  </section>`)
}
net.onPin = ({ pin, error: code }) => {
  const output = $('#pin-output')
  if (!dialog.open || !output) return
  for (const action of dialog.querySelectorAll('.pin-panel button')) action.disabled = false
  if (code) return error(code)
  if (pin) {
    output.innerHTML = '<strong id="pin-secret"></strong>'
    $('#pin-secret').textContent = pin.slice(0, 4) + ' ' + pin.slice(4)
    dialog.querySelector('[data-act=issue-pin]').textContent = t('Replace PIN', 'Αντικατάσταση PIN')
  } else output.textContent = t('PIN cancelled', 'Το PIN ακυρώθηκε')
  output.scrollIntoView({ block: 'nearest' })
}

function preferences() {
  const toggle = (action, text, enabled) =>
    btn(
      action,
      `${text} <b class="${enabled ? 'aqua' : ''}">${enabled ? t('On', 'Ναι') : t('Off', 'Όχι')}</b>`,
      'big navy',
    )
  modal(
    t('Preferences', 'Προτιμήσεις'),
    `
    ${view && !local && !me().spectator ? btn('pin-panel', icon('lock', 19) + pinTitle(), 'big navy') : ''}
    ${toggle('sound', t('Sound effects', 'Ηχητικά εφέ'), sound)}
    ${'vibrate' in navigator ? toggle('buzz', t('Game vibration', 'Δόνηση παιχνιδιού'), buzz) : ''}
    ${btn('nudges', t('Group nudges', 'Σκουντήματα') + ' <b class="aqua">' +
      (nudges === 'vibrate' ? t('With vibration', 'Με δόνηση') : nudges === 'off'
        ? t('Off', 'Κλειστά') : t('On screen', 'Στην οθόνη')) + '</b>', 'big navy')}
    <p class="tiny">${t('Three players can nudge you once per round or turn. Tap to change how you’re notified.',
      'Τρεις παίκτες μπορούν να σε σκουντήσουν μία φορά ανά γύρο ή σειρά. Πάτα για να αλλάξεις την ειδοποίηση.')}</p>
    ${canNotify() ? toggle('turn-alerts', t('Turn notifications', 'Ειδοποιήσεις σειράς'), systemAlerts) : ''}
    <p class="tiny">${!canNotify() ? t('Turn alerts appear in the game on this device.', 'Σε αυτή τη συσκευή η ειδοποίηση σειράς εμφανίζεται μέσα στο παιχνίδι.')
      : Notification.permission === 'denied' ? t('To get system alerts, allow notifications in your browser settings.', 'Για ειδοποιήσεις συστήματος, δώσε άδεια από τις ρυθμίσεις του browser.')
      : t('Get notified when it’s your turn online. Keep the game tab open and connected.', 'Λάβε ειδοποίηση όταν έρθει η σειρά σου online. Κράτησε ανοιχτή και συνδεδεμένη την καρτέλα του παιχνιδιού.')}</p>
    ${btn('collection',icon('medal') + collectionTitle(),'big navy')}
    ${btn('champions', icon('cup') + championsTitle(), 'big navy')}
    ${btn('install', icon('install') + installTitle(), 'big navy')}
    ${btn('language', icon('globe') + t('Ελληνικά', 'English'), 'big navy')}`,
    'preferences',
  )
}
function enter(action) {
  if (!nick.trim()) {
    $('#nick').focus()
    return error('invalidName')
  }
  if (action === 'create') return net.create(nick)
  if (!/^[A-HJ-NP-Z2-9]{6}$/.test(room)) {
    $('#code').focus()
    return error('roomMissing')
  }
  if (pinMode) {
    const pin = $('#recover-pin').value.replace(/\s/g, '')
    if (!/^\d{8}$/.test(pin)) {
      $('#recover-pin').focus()
      return error('invalidPin')
    }
    return net.recover(room, nick, pin)
  }
  net.join(room, nick, $('#spectate').checked)
}
function rules() {
  const edit = view.phase === 'lobby' && admin() && !activeTournament()
  const settings = edit ? { ...view.settings, ...view.manual } : view.settings
  const whispers = !net.whisperSupported ? 'hidden' : owner() ? 'edit' : 'read'
  modal(
    settingsTitle(),
    `<form id="rules">${settingsForm(settings, t, !!local, !edit, solo(), whispers)}
    ${
      edit
        ? `<button type="submit" class="big gold">${icon('check')}${t('Save settings', 'Αποθήκευση')}</button>`
        : btn('close', t('Close', 'Κλείσιμο'), 'big navy')
    }</form>`,
    'rules',
  )
  bindSettings($('#rules'), t)
}
function confirmAction(act, message, val = '') {
  modal(
    message,
    `<div class="row">${btn('close', t('Cancel', 'Άκυρο'), 'big navy')}${
      btn(act, t('Yes', 'Ναι'), 'big gold', `data-value="${esc(val)}"`)
    }</div>`,
  )
}
function submitCode() {
  if (pending || !$('#submit') || $('#submit').disabled) return
  pending = true
  updateTime()
  if (secretSetup) send({ type: 'start', secret: draft.code })
  else send({ type: 'guess', guess: draft.code })
}
function leave(permanent = false) {
  nextReaction = 0
  screen = 'home'
  room = ''
  pass = null
  local = null
  challenge = friendId = lastKeys = reward = null
  firstAttempts = 0
  blitz = level = freeSolo = null
  localNames = ['', '']
  if (net.status !== 'closed') {
    if (permanent || me()?.spectator) net.close()
    else net.stepAway()
  }
  else status('closed')
}
document.addEventListener('input', (e) => {
  if (e.target.id === 'cheer-for') cheerFor = e.target.value
  if (e.target.id === 'nick') nick = e.target.value
  if (e.target.id === 'code') room = e.target.value = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '')
  if (e.target.dataset.person != null) localNames[e.target.dataset.person] = e.target.value
})
document.addEventListener('submit', (e) => {
  e.preventDefault()
  if (e.target.id !== 'rules') return
  const settings = readSettings(e.target)
  if (solo()) Object.assign(settings, { tournament: false, dealerChallenge: false, auto: true, mode: 'free' })
  if (
    settings.pool === 'custom' &&
    (alphabet(settings).length < 2 || alphabet(settings).length > 64 ||
      (!settings.repeats && alphabet(settings).length < settings.length))
  ) return error('badSettings')
  if (send({ type: 'settings', settings })) dismiss()
})
document.addEventListener('keydown', (e) => {
  if (support.open) return
  if (chat.isOpen() && e.key === 'Escape' && !e.isComposing) {
    e.preventDefault()
    dismiss()
    $('.chat-trigger')?.focus({preventScroll:true})
    return
  }
  if (dialog.open || e.ctrlKey || e.metaKey || e.altKey || e.isComposing || e.target.closest?.('a')) return
  if (e.key === 'Enter' && ['nick', 'code', 'recover-pin'].includes(e.target.id)) {
    return enter(screen === 'join' ? 'connect' : 'create')
  }
  if (!$('#editor')) return
  if (e.key === 'Enter' && e.target.matches?.('button:focus-visible')) return
  if (pictures(view.settings.pool) && !['Backspace','Delete','Enter'].includes(e.key)) return
  if (e.key === 'Enter') {
    e.preventDefault()
    if (!e.repeat) submitCode()
  } else if (
    e.key === 'Backspace' || e.key === 'Delete' ||
    (e.key.length === 1 && availableKeys().includes(normalize(e.key)) && e.key !== ' ')
  ) {
    e.preventDefault()
    typeKey(e.key)
    feedback()
  }
})
document.addEventListener('paste', (e) => {
  if (!$('#editor') || dialog.open || support.open || pending) return
  if (pictures(view.settings.pool)) return
  const value = e.clipboardData.getData('text')
  if (!valid(value, view.settings, availableKeys())) return error('badCode')
  const code = normalize(value)
  if ([...draft.locked].some(i => code[i] !== draft.cells[i])) {
    return toast(t('The pasted code changes a locked position.', 'Η επικόλληση αλλάζει κλειδωμένη θέση.'))
  }
  draft.fill(code)
  updateInput()
})
document.addEventListener('pointerdown', e => {
  if (chat.isOpen() && !e.target.closest('#modal, .chat-trigger, .whisper-alert')) dismiss()
})
document.addEventListener('click', async (e) => {
  const button = e.target.closest('[data-act]')
  if (!button) return
  const { act, value, id } = button.dataset
  if (act !== 'sound') feedback(act === 'mystery' ? 'mystery' :
    ['shuffle', 'shuffle-local', 'random'].includes(act) ? 'dice' : '')
  switch (act) {
    case 'coffee':
      support.show()
      break
    case 'language':
      lang = lang === 'en' ? 'el' : 'en'
      save('lang', lang)
      dismiss()
      render()
      break
    case 'sound':
      sound = !sound
      save('sound', sound ? 'on' : 'off')
      if (sound) feedback()
      top()
      if (dialog.open) preferences()
      break
    case 'buzz':
      buzz = !buzz
      save('buzz', buzz ? 'on' : 'off')
      preferences()
      break
    case 'nudges':
      nudges = nudgeModes[(nudgeModes.indexOf(nudges) + 1) % nudgeModes.length]
      save('nudges', nudges)
      preferences()
      dialog.querySelector('[data-act=nudges]').focus({ preventScroll: true })
      break
    case 'skip': {
      if (local || !view?.skip || !owner() || button.closest('[hidden]')) break
      const name = `<bdi>${esc(byId(view.skip.id)?.name)}</bdi>`
      const cost = view.limit ? t(' This uses one attempt.', ' Θα χαθεί μία προσπάθεια.') : ''
      confirmAction('confirm-skip', t(`Skip the move for ${name}?`, `Να παραλειφθεί η σειρά για ${name};`) + cost,
        `${view.skip.id}:${view.skip.at}`)
      break
    }
    case 'confirm-skip':
      dismiss()
      if (!local && view?.skip && value === `${view.skip.id}:${view.skip.at}`) {
        net.send({ type: 'skip', id: view.skip.id, game: view.game, round: view.round, step: view.step })
      }
      break
    case 'nudge':
      if (!local && view?.nudgeTargets?.includes(id) && net.send({ type: 'nudge', id })) {
        button.disabled = true
        toast(t('Nudge sent. Three players trigger the alert.', 'Το σκούντημα στάλθηκε. Στα τρία εμφανίζεται ειδοποίηση.'))
      }
      break
    case 'pin-panel':
      pinPanel()
      break
    case 'issue-pin':
    case 'revoke-pin':
      if (net.requestPin(act === 'revoke-pin')) {
        for (const action of dialog.querySelectorAll('.pin-panel button')) action.disabled = true
        $('#pin-output').textContent = '…'
      }
      break
    case 'preferences':
      preferences()
      break
    case 'chat':
      if (chat.current() === '') dismiss()
      else if (view && !local && net.chatSupported) chat.open()
      break
    case 'whisper':
      if (view && !local && id) chat.open(id)
      break
    case 'whisper-alert':
      if (view && !local) chat.openUnread()
      break
    case 'help':
      help()
      break
    case 'practice':
      help(true)
      break
    case 'turn-alerts':
      await toggleAlerts()
      break
    case 'collection':
      showCollection()
      break
    case 'champions':
      showChampions()
      break
    case 'clear-champions':
      confirmAction('erase-champions', t('Clear game nights from this browser?', 'Να διαγραφεί το ιστορικό βραδιών από αυτόν τον browser;'))
      break
    case 'erase-champions':
      if (clearChampions()) showChampions()
      else toast(t('Unable to clear history.', 'Η διαγραφή ιστορικού απέτυχε.'))
      break
    case 'install':
      modal(installTitle(), '<div id="install"></div>')
      openInstall($('#install'),t)
      break
    case 'close':
      dismiss()
      break
    case 'shuffle':
      nick = randomName(t, [nick])
      $('#nick').value = nick
      break
    case 'shuffle-local':
      localNames[value] = randomName(t, localNames)
      $(`[data-person="${value}"]`).value = localNames[value]
      break
    case 'avatar':
      chooseAvatar(value)
      break
    case 'mystery':
    case 'face': {
      const who = id && byId(id)
      const current = who ? avatarIndex(who.name, who.avatar) : face
      const {best} = book.stats()
      const choice = act === 'mystery' ? randomFace(faces.length, current, progress.stars, best, blitzBest()) : Number(value)
      if (!avatarUnlocked(choice,progress.stars,best,blitzBest())) break
      if (!local || id === view.host) {
        face = choice
        save('avatar', String(face))
      }
      dismiss()
      if (view) send({ type: 'avatar', id, avatar: choice })
      else render()
      if (act === 'mystery') revealFace(avatar('', choice),
        choice < artStart ? t('Surprise!', 'Έκπληξη!') : t(...faces[choice]))
      break
    }
    case 'use-pin':
      pinMode = !pinMode
      render()
      $(pinMode && nick.trim() && room ? '#recover-pin' : '#nick').focus()
      break
    case 'recover':
    case 'create':
    case 'connect':
      enter(act)
      break
    case 'cancel':
      net.stepAway()
      break
    case 'rejoin':
      if (!net.rejoin(id, value)) {
        render()
        error('sessionExpired')
      }
      break
    case 'solo':
      newSolo()
      break
    case 'blitz':
      blitz = {intro:true}
      reward = null
      render()
      globalThis.scrollTo(0,0)
      break
    case 'blitz-start':
    case 'blitz-again':
      startBlitz()
      break
    case 'blitz-exit':
      if (view.phase === 'playing') {
        confirmAction('blitz-end', t('End Blitz now? The clock is running.', 'Λήξη Blitz; Ο χρόνος μετράει.'))
      } else exitBlitz()
      break
    case 'blitz-invite':
      inviteBlitz()
      break
    case 'blitz-end':
      finishBlitz()
      break
    case 'boss-next':
      playLevel(level.number,true)
      break
    case 'use-reward':
      if (avatarUnlocked(Number(value),progress.stars,book.stats().best,blitzBest())) {
        face = Number(value)
        save('avatar',String(face))
        if (challenge || blitz) {
          freeSolo.act(freeSolo.host, {type:'avatar',avatar:face})
          me().avatar = face
          render()
        } else send({type:'avatar',id:view.me,avatar:face})
      }
      break
    case 'daily':
      openChallenge('daily')
      break
    case 'daily-board':
      openBoard()
      break
    case 'invite-friend':
      inviteFriend()
      break
    case 'share-challenge':
      showChallengeShare(challenges.report(challenge,view.winners.length > 0,me().attempts,view.limit))
      break
    case 'solo-return':
      backToSolo()
      break
    case 'levels':
      showLevels(progress.unlocked)
      break
    case 'free-play':
      showLevels(null)
      break
    case 'level-select':
      showLevels(Number(value))
      stage.querySelector('[aria-pressed=true]')?.focus({preventScroll:true})
      break
    case 'level-page':
      showLevels(chapterStart(Number(value)))
      break
    case 'level-start':
    case 'level-retry':
      playLevel(level.number)
      break
    case 'level-next':
      playLevel(level.number + 1)
      break
    case 'solo-pool':
      send({ type: 'settings', settings: {pool: value, surprise: false} })
      break
    case 'offline':
    case 'join':
      if (act === 'offline' && nick) localNames[0] = nick
      screen = act
      render()
      break
    case 'back':
      pinMode = false
      screen = 'home'
      history.replaceState(null, '', location.pathname)
      render()
      break
    case 'add':
      localNames.push('')
      render()
      $(`[data-person="${localNames.length - 1}"]`).focus()
      break
    case 'remove':
      localNames.splice(Number(value), 1)
      render()
      break
    case 'local':
      newLocal()
      break
    case 'leave':
      if (!local && !me().spectator) {
        modal(t('Leave the room?', 'Έξοδος από το δωμάτιο;'), `
          <p>${t('Return in this browser to keep your name and score. Empty rooms close after five minutes.',
            'Επίστρεψε από αυτόν τον browser με το ίδιο όνομα και σκορ. Αν φύγουν όλοι, το δωμάτιο κλείνει σε πέντε λεπτά.')}</p>
          ${primary('exit', t('Leave and keep my seat', 'Έξοδος με διατήρηση θέσης'), 'exit')}
          ${btn('close', t('Stay here', 'Παραμονή'), 'big navy')}
          ${net.status === 'connected' ? btn('confirm-forget', t('Leave permanently', 'Οριστική αποχώρηση'), 'plain') : ''}`)
        break
      }
      confirmAction(
        'exit',
        local ? t('End this session?', 'Λήξη της σειράς;') : t('Leave the room?', 'Έξοδος από το δωμάτιο;'),
      )
      break
    case 'exit':
      leave()
      break
    case 'confirm-forget':
      confirmAction('forget-seat', t('Delete your score and give up your seat?', 'Να διαγραφούν το σκορ και η θέση σου;'))
      break
    case 'forget-seat':
      if (net.status !== 'connected') return error('network')
      leave(true)
      break
    case 'copy':
      await copy()
      break
    case 'qr':
      showQR()
      break
    case 'share':
      try {
        await navigator.share({ title: 'Crack the Code', url: inviteLink() })
      } catch (err) {
        if (err.name !== 'AbortError') await copy()
      }
      break
    case 'lock':
      dismiss()
      send({ type: 'lock', locked: !view.locked })
      break
    case 'ready':
      send({ type: 'ready', ready: !me().ready })
      break
    case 'notes':
      modal(notesTitle(), '<div id="notes"></div>')
      openNotes($('#notes'), view, t, local ? undefined : keepEntry)
      break
    case 'results':
      await previewResults()
      break
    case 'compare-seats':
      compareSeats()
      break
    case 'compare-seat':
      showSeatResult(id)
      break
    case 'score-image':
      await previewResults(value)
      break
    case 'night':
      modal(t('Night recap', 'Ανασκόπηση βραδιάς'), nightCard())
      break
    case 'night-image':
      await previewResults('night')
      break
    case 'vote':
      if (!local && view.poll && !me().spectator) {
        send({ type:'vote', game:view.game, yes:!view.poll.yes.includes(view.me) })
      }
      break
    case 'stop-tour':
      confirmAction('cancel-tour', t('End tournament and keep room points?', 'Λήξη τουρνουά με διατήρηση των πόντων δωματίου;'))
      break
    case 'cancel-tour':
      dismiss()
      send({ type: 'cancelTournament' })
      break
    case 'stats':
      modal(statsTitle(), statsTable() + nightButton() + shareTableButton())
      break
    case 'records':
      showRecords()
      break
    case 'cheer':
      if (Date.now() >= nextReaction && !local && net.send({ type: 'cheer', game: view.game, id: cheerFor, emoji: value })) {
        nextReaction = Date.now() + 2100
      }
      break
    case 'react':
      if (Date.now() >= nextReaction && send({ type: 'react', emoji: value })) {
        nextReaction = Date.now() + 2100
      }
      break
    case 'scores':
      $('#board').scrollIntoView({ block: 'start' })
      break
    case 'rules':
      rules()
      break
    case 'manage':
      modal(
        playersTitle(),
        `${
          btn(
            'lock',
            icon(view.locked ? 'lock' : 'unlock') +
              (view.locked ? t('Unlock room', 'Ξεκλείδωμα') : t('Lock room', 'Κλείδωμα')),
            'mini',
          )
        }
      ${
          view.players.filter((p) => p.id !== view.host).map((p) =>
            `<div class="line person"><b class="who">${esc(p.name)}</b>${
              tool('kick', 'close', t('Remove', 'Αφαίρεση'), `data-value="${esc(p.id)}"`)
            }</div>`
          ).join('')
        }`,
      )
      break
    case 'kick':
      if (byId(value)) {
        confirmAction('removePlayer', t('Remove ', 'Αφαίρεση ') + esc(byId(value).name) + '?', value)
      }
      break
    case 'removePlayer':
      dismiss()
      send({ type: 'kick', id: value })
      break
    case 'dealer':
      send({ type: 'dealer', id: value })
      break
    case 'auto-dealer':
      if (view.settings.tournament || view.settings.dealerChallenge) {
        confirmAction('enable-auto', t(
          'Tournament and Dealer Challenge need a human dealer. Turn them off and let everyone play?',
          'Το τουρνουά και η πρόκληση χρειάζονται παίκτη ως dealer. Να απενεργοποιηθούν για να παίζετε όλοι;',
        ))
      } else setAutoDealer(!view.settings.auto)
      break
    case 'enable-auto':
      dismiss()
      setAutoDealer(true)
      break
    case 'prepare':
      secretSetup = true
      if (local) handoff('dealer')
      else {
        render()
        globalThis.scrollTo(0, 0)
      }
      break
    case 'lobby':
      secretSetup = false
      resetEntry()
      render()
      break
    case 'show':
      pass = null
      render()
      break
    case 'pass':
      handoff()
      break
    case 'key':
      typeKey(value)
      break
    case 'erase':
      typeKey('Backspace')
      break
    case 'retry':
      if (pending || secretSetup) break
      draft.fill(me().history.at(-1)?.guess ?? '')
      updateInput()
      break
    case 'slot': {
      if (pending) break
      if (!draft.select(Number(value))) {
        updateInput()
        toast(t('Tap the lock below to unlock this position.', 'Πάτα το λουκέτο για να ξεκλειδώσεις τη θέση.'))
        break
      }
      updateInput()
      break
    }
    case 'pin':
      if (pending || secretSetup) break
      draft.toggle(Number(value))
      updateInput()
      break
    case 'mask':
      blind = !blind
      updateInput()
      break
    case 'reset':
      if (pending) break
      draft.clear()
      updateInput()
      break
    case 'random':
      if (pending) break
      draft.fill(generate(view.settings))
      updateInput()
      break
    case 'start':
      if (view.settings.auto) send({ type: 'start' })
      else submitCode()
      break
    case 'guess':
      submitCode()
      break
    case 'history':
      showing = showing === 'mine' ? 'all' : 'mine'
      render()
      break
    case 'finish':
      confirmAction('end', challenge ? t('Reveal the code? This ends your challenge permanently.',
        'Αποκάλυψη κωδικού; Η προσπάθειά σου τελειώνει οριστικά.') : t('End game and reveal code?', 'Λήξη και αποκάλυψη κωδικού;'))
      break
    case 'end':
      dismiss()
      send({ type: 'end' })
      break
    case 'rematch':
      send({type: 'rematch', game: view.game})
      break
    case 'again':
    case 'pause':
    case 'resume':
      send({ type: act })
      break
  }
})
dialog.addEventListener('cancel', dismiss)
setInterval(() => {
  checkBlitzClock()
  if (local?.tick()) {
    if (local.phase === 'ended') {
      pass = null
      receive(local.view(local.host))
    } else if (solo()) receive(local.view(local.host))
    else handoff()
  }
  updateTime()
}, 200)
$('#sky').innerHTML = city()
const invitation = new URL(location.href).searchParams
if (!room && invitation.has('blitz')) {
  clearEntry()
  newSolo()
  const id = invitation.get('blitz')
  if (challengeId(id)) openBlitz(id)
  else error('expired')
} else if (!room && (invitation.has('challenge') || invitation.has('daily') || invitation.has('board'))) {
  clearEntry()
  newSolo()
  const id = invitation.get('challenge')
  const boardId = invitation.get('board')
  if (boardId !== null && !challengeId(boardId)) error('expired')
  else if (id === null) openChallenge('daily',undefined,boardId)
  else if (challengeId(id)) openChallenge('friend',id)
  else error('expired')
} else if (!room || !net.resume(room)) {
  clearEntry()
  render()
}
if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(() => {})
