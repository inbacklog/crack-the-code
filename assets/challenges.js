// Calendar arithmetic uses civil dates. A day in Athens can have 23 or 25 hours.
const calendar = new Intl.DateTimeFormat('sv-SE', {
  timeZone: 'Europe/Athens', year: 'numeric', month: '2-digit', day: '2-digit',
})
export const athensDay = (now = Date.now()) => calendar.format(now)
export const challengeId = value => typeof value === 'string' &&
  /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/.test(value)
const dayNumber = day => Date.parse(day + 'T00:00:00Z') / 86400000
const isDay = value => typeof value === 'string' && /^\d{4}-\d\d-\d\d$/.test(value) &&
  Number.isFinite(dayNumber(value)) && new Date(value).toISOString().startsWith(value)

export function streakInfo(wins, today, lost = false) {
  const end = dayNumber(today)
  const days = new Set(wins.filter(isDay).map(dayNumber).filter(n => n <= end).sort((a,b) => a-b))
  let previous, run = 0, best = 0
  for (const n of days) {
    run = previous === n - 1 ? run + 1 : 1
    best = Math.max(run, best)
    previous = n
  }
  const current = previous === end || (previous === end - 1 && !lost) ? run : 0
  const week = Array.from({length:7}, (_,i) => {
    const n = end - 6 + i
    return { day:new Date(n * 86400000).toISOString().slice(0,10), won:days.has(n) }
  })
  return {current, best, week}
}

// The public challenge ID and the private play token serve different purposes.
// Save only the resume token, the outcome and days won. Never cache a game view.
const key = 'crack.challenges.v1'
export function challengeBook(storage) {
  const wins = new Set()
  const sessions = new Map()
  let saved = true
  function load() {
    try {
      if (storage === undefined) storage = localStorage
      const value = storage.getItem(key)
      if (!value) return
      const data = JSON.parse(value)
      if (Array.isArray(data?.wins)) for (const date of data.wins) if (isDay(date)) wins.add(date)
      if (Array.isArray(data?.sessions)) for (const p of data.sessions) {
        if ((!isDay(p?.id) && !challengeId(p?.id)) || !challengeId(p.token)) continue
        if (!['playing','won','lost'].includes(p.state) || !Number.isFinite(p.at)) continue
        if (sessions.get(p.id)?.at > p.at) continue
        sessions.set(p.id, {id:p.id, token:p.token, state:p.state, at:p.at})
      }
    } catch { saved = false }
  }
  load()
  return {
    get saved() { return saved },
    session(id) {
      // Another tab may already have started this puzzle.
      load()
      return sessions.get(id)
    },
    stats(today = athensDay()) {
      return streakInfo([...wins], today, sessions.get(today)?.state === 'lost')
    },
    remember({id,token,view,kind,score,target}) {
      load()
      const won = kind === 'blitz' ? score > target : view.winners.includes(view.me)
      const state = view.phase === 'ended' ? won ? 'won' : 'lost' : 'playing'
      if (kind === 'daily' && state === 'won') wins.add(id)
      sessions.set(id, {id, token, state, at:Date.now()})
      const recent = [...sessions.values()].filter(p => p.at >= Date.now() - 7 * 86400000)
        .sort((a,b) => b.at - a.at)
      const list = [...recent.filter(p => isDay(p.id)).slice(0,2),
        ...recent.filter(p => challengeId(p.id)).slice(0,30)]
      try {
        storage.setItem(key, JSON.stringify({wins:[...wins], sessions:list}))
        saved = true
      } catch { saved = false }
    },
  }
}

export function linkFor(base, kind, id) {
  const link = new URL(base)
  link.search = link.hash = ''
  if (kind === 'blitz' && challengeId(id)) link.searchParams.set('blitz', id)
  else if (kind === 'friend' && challengeId(id)) link.searchParams.set('challenge', id)
  else if (kind === 'board' && challengeId(id)) link.searchParams.set('board',id)
  else if (kind === 'daily') link.searchParams.set('daily','1')
  else throw Error('invalid')
  return link.href
}

export function invitePayload(settings, secret, choices, target) {
  const { pool, difficulty, repeats, length } = settings
  return { action:'create', secret, choices, target, settings:{
    pool, difficulty, repeats, length, ...(pool === 'custom' ? {custom:settings.custom} : {}),
  }}
}

export async function challengeRequest(backend, payload) {
  const endpoint = new URL('/challenge', backend || location.origin)
  if (endpoint.protocol === 'wss:') endpoint.protocol = 'https:'
  if (endpoint.protocol === 'ws:') endpoint.protocol = 'http:'
  const controller = new AbortController()
  // Allow for a cold server, but don't leave the keyboard locked indefinitely.
  const timed = payload.kind === 'blitz' && payload.token
  const timeout = setTimeout(() => controller.abort(), timed ? 7000 : 90000)
  let packet
  try {
    const response = await fetch(endpoint, {
      method:'POST', body:JSON.stringify(payload), cache:'no-store', credentials:'omit',
      referrerPolicy:'no-referrer', redirect:'error', signal:controller.signal,
    })
    packet = await response.json()
    if (!response.ok && !packet?.error) throw Error()
  } catch { throw Error('network') }
  finally { clearTimeout(timeout) }
  if (packet?.error) throw Error(packet.error)
  if (payload.action.startsWith('blitz')) {
    const count = n => Number.isSafeInteger(n) && n >= 0
    if (!challengeId(packet?.id) || (payload.id && payload.id !== packet.id) || !count(packet.target)) throw Error('network')
    if (!['blitzCreate','blitzInfo'].includes(payload.action) && (
      packet.kind !== 'blitz' || !challengeId(packet.token) || (payload.token && payload.token !== packet.token) ||
      !count(packet.score) || !count(packet.attempts) || !count(packet.remaining) || packet.remaining > 60000 ||
      !['playing','ended'].includes(packet.view?.phase) ||
      (packet.view.phase === 'playing' && packet.view.secret !== null))) throw Error('network')
  } else if (['boardCreate','boardJoin','board','boardLeave'].includes(payload.action)) {
    if (!challengeId(packet?.id) || (payload.id && payload.id !== packet.id) || !isDay(packet.day) ||
        typeof packet.joined !== 'boolean' || !Array.isArray(packet.entries)) throw Error('network')
  } else if (payload.action === 'create') {
    if (!challengeId(packet?.id)) throw Error('network')
  } else if (!challengeId(packet?.token) || !packet.view ||
      packet.kind !== payload.kind || !(packet.kind === 'daily' ? isDay(packet.id) :
        challengeId(packet.id) && packet.id === payload.id)) throw Error('network')
  return packet
}
