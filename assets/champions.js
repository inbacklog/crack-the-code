// Only finished titles live here. Never persist a room, seat or game snapshot.
import { avatarIndex } from './avatars.js'

const key = 'crack.champions'
const limit = 20
const timestamp = n => Number.isSafeInteger(n) && n > 0 && n <= 8640000000000000

// Project both new and stored data onto the same narrow display shape.
function title(record) {
  if (!timestamp(record?.date)) return
  const { date, type, winners, score } = record
  if (type !== 'series' && type !== 'tournament') return
  if (!Number.isInteger(score) || score < 1 || score > (type === 'series' ? 99 : 32)) return
  if (!Array.isArray(winners) || !winners.length || winners.length > 32) return
  const names = new Set()
  const people = []
  for (const p of winners) {
    if (typeof p?.name !== 'string' || /[\p{Cc}\p{Cf}]/u.test(p.name)) return
    const name = p.name.trim()
    if (!name || [...name].length > 20 || names.has(name.toUpperCase())) return
    names.add(name.toUpperCase())
    people.push({ name, avatar: avatarIndex(name, p.avatar) })
  }
  return { date, type, winners: people, score }
}

function history() {
  try {
    const state = JSON.parse(localStorage.getItem(key))
    const clearedThrough = timestamp(state?.clearedThrough) ? state.clearedThrough : 0
    const entries = []
    if (Array.isArray(state?.entries)) {
      for (const raw of state.entries.slice(0, limit)) {
        const entry = title(raw)
        if (entry && entry.date > clearedThrough && !entries.some(e => e.date === entry.date)) entries.push(entry)
      }
    }
    return { entries: entries.sort((a, b) => b.date - a.date), clearedThrough }
  } catch {
    return { entries: [], clearedThrough: 0 }
  }
}

function write(state) {
  try {
    localStorage.setItem(key, JSON.stringify(state))
    return true
  } catch {
    return false
  }
}

export function readChampions() {
  return history().entries
}

export function clearChampions() {
  const { entries, clearedThrough } = history()
  // Keep just a timestamp so reloading an old results screen cannot undo clear.
  return write({ entries: [], clearedThrough: entries[0]?.date ?? clearedThrough })
}

export function rememberChampions(view) {
  if (view?.phase !== 'ended' || !Array.isArray(view.players)) return false
  const me = view.players.find(p => p.id === view.me)
  if (!me || me.spectator) return false
  const tour = view.tournament
  if (tour && (!tour.finished || tour.cancelled || tour.replay)) return false
  const ids = tour ? tour.leaders : view.champions
  if (!Array.isArray(ids) || !ids.length || ids.length > 32) return false
  const winners = ids.map(id => view.players.find(p => p.id === id && !p.spectator))
  const score = tour ? tour.scores?.[ids[0]] : view.settings?.target
  if (winners.some(p => !p || (tour ? tour.scores?.[p.id] : p.wins) !== score)) return false
  // Server completion time stays the same through votes, avatar changes and reconnects.
  const date = view.startedAt + view.elapsed
  const entry = title({ date, winners, score, type: tour ? 'tournament' : 'series' })
  if (!entry) return false
  const { entries, clearedThrough } = history()
  if (date <= clearedThrough || entries.some(e => e.date === date)) return false
  entries.push(entry)
  entries.sort((a, b) => b.date - a.date)
  return write({ entries: entries.slice(0, limit), clearedThrough })
}
