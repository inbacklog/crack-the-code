// The recap projects public results only. Guesses, room IDs and chat never
// enter the image renderer. Ties are decided on the underlying measurements.
function bestOf(players, measure, lowest = false) {
  const values = players.map(measure).filter(Number.isFinite)
  const best = (lowest ? Math.min : Math.max)(...values)
  return Number.isFinite(best) ? players.filter(p => measure(p) === best) : []
}

export function leaders(players) {
  return bestOf(players.filter(p => !p.spectator && !p.waiting && p.points > 0), p => p.points)
}

function plural(n, one, many) {
  return n + ' ' + (n === 1 ? one : many)
}

export function nightRows(players, t) {
  const people = players.filter(p => !p.spectator && !p.waiting)
  const first = leaders(people)
  if (!first.length) return []
  const rows = []
  function add(key, title, winners, format) {
    if (!winners.length) return
    rows.push({ key, title, value: format(winners[0]),
      people: winners.map(({name, avatar}) => ({ name, avatar })) })
  }
  const decimal = value => value.replace('.', t('.', ','))
  const average = p => p.solveWins > 0 ? p.solveTries / p.solveWins : null
  const fastest = p => p.fastestSolve
  const clock = n => String(n).padStart(2, '0')
  add('leader', first.length === 1 ? t('Player of the night', 'Παίκτης της βραδιάς')
    : t('Players of the night', 'Παίκτες της βραδιάς'), first,
    p => plural(p.points, t('point','πόντος'), t('points','πόντοι')))
  add('brain', t('The detective', 'Ντετέκτιβ'), bestOf(people, average, true), p =>
    average(p) === 1 ? t('1 try per solve', '1 προσπάθεια ανά λύση')
      : decimal(average(p).toFixed(2).replace(/\.?0+$/, '')) + t(' tries per solve', ' προσπάθειες ανά λύση'))
  add('fast', t('Lightning bolt', 'Αστραπή'), bestOf(people, fastest, true), p => {
    const ms = p.fastestSolve
    return clock(Math.floor(ms / 60000)) + ':' + clock(Math.floor(ms / 1000) % 60) +
      t('.', ',') + String(ms % 1000).padStart(3, '0')
  })
  add('defense', t('Vault keeper', 'Άπιαστος dealer'), bestOf(people, p => p.dealerWins || null),
    p => plural(p.dealerWins, t('defense','άμυνα'), t('defenses','άμυνες')))
  add('lucky', t('Lucky bunny', 'Τυχερό λαγουδάκι'), bestOf(people, p => p.firstTryWins || null),
    p => plural(p.firstTryWins, t('first-try win','νίκη με την πρώτη'), t('first-try wins','νίκες με την πρώτη')))
  return rows
}

// A single, quiet line. Never use an in-progress guess or score to signal
// whether a player is close, including while a round is sealed.
export function announcement(view, t) {
  const {players, settings, tournament, champions} = view
  const team = players.filter(p => !p.spectator && !p.waiting)
  if (team.length < 2) return ''
  if (tournament && !tournament.cancelled) {
    if (tournament.finished) return tournament.leaders.length > 1
      ? t('A shared tournament title!', 'Μοιράζονται το τρόπαιο του τουρνουά!') : ''
    if (tournament.replay) return t('Same dealer for the replay.', 'Ο ίδιος dealer στην επανάληψη.')
    if (tournament.index === tournament.total) return t('Last deal of the tournament!', 'Τελευταία παρτίδα του τουρνουά!')
    const top = bestOf(team, p => tournament.scores[p.id] || null)
    if (top.length > 1) return t('Tied for the tournament lead!', 'Ισοβαθμία στην κορυφή του τουρνουά!')
    if (top.length) return t(top[0].name + ' leads the tournament!', 'Πρώτη θέση στο τουρνουά για ' + top[0].name + '!')
    return ''
  }
  if (champions.length && settings.target > 1) return ''
  const close = team.filter(p => settings.target > 1 && p.wins === settings.target - 1)
  if (close.length === 1) return t(close[0].name + ' is one win from the title!',
    close[0].name + ' απέχει μία νίκη από τον τίτλο!')
  if (close.length) return t(close.length + ' players are one win from the title!',
    close.length + ' παίκτες απέχουν μία νίκη από τον τίτλο!')
  const top = leaders(team)
  if (top.length > 1) return t('Tied at the top! ' + top.length + ' players share the lead.',
    'Ισοβαθμία στην κορυφή! ' + top.length + ' παίκτες μοιράζονται την πρώτη θέση.')
  if (top.length) return t(top[0].name + ' leads the room!', 'Στην κορυφή της παρέας ' + top[0].name + '!')
  return ''
}

export function funAwards(view, t) {
  if (view.phase !== 'ended' || view.tournament?.replay) return []
  const players = view.players.filter(p => !p.spectator && !p.waiting)
  const winners = players.filter(p => view.winners.includes(p.id))
  const guesses = players.filter(p => !view.winners.includes(p.id) && p.attempts > 0)
  const near = guesses.filter(p => p.best === view.settings.length - 1)
  const rows = []
  const add = (title, people) => {
    if (people.length) rows.push({ title, people })
  }
  if (view.dealerWin) add(t('🔐 Human padlock', '🔐 Ανθρώπινο λουκέτο'), winners)
  else if (winners.length > 1) add(t('🧲 Same wavelength', '🧲 Ίδια μυαλά'), winners)
  else if (winners[0]?.attempts === 1) add(t('🐰 Lucky bunny', '🐰 Τυχερό λαγουδάκι'), winners)
  else if (winners[0]?.attempts >= 6) add(t('🐢 Slow and steady', '🐢 Χελώνα με πείσμα'), winners)
  else add(t('🔎 Super sleuth', '🔎 Δαιμόνιος ντετέκτιβ'), winners)
  if (near.length) add(t('🤏 One tiny step away', '🤏 Για ένα τσακ'), near)
  else add(t('🏃 Marathon runner', '🏃 Μαραθωνοδρόμος'), bestOf(guesses, p => p.attempts >= 5 ? p.attempts : null))
  return rows
}
