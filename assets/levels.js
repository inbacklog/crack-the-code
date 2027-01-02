import { defaults } from '../game.js'

export const perChapter = 6
export const isBoss = level => !!level && level.number > 0 && level.number % perChapter === 0

// Each chapter teaches one change at a time. When extra keys appear, start
// with shorter codes again. One star is enough to open the next safe.
// Pool, code length, keyboard, attempt limit, three-star and two-star limits.
export const levels = Object.freeze([
  ['animals', 2, 'easy', 2, 1, 2],
  ['colors', 3, 'easy', 6, 3, 5],
  ['numbers', 3, 'easy', 5, 3, 4],
  ['english', 3, 'easy', 4, 2, 3],
  ['animals', 4, 'easy', 10, 5, 8],
  ['numbers', 4, 'easy', 8, 4, 6],

  ['greek', 4, 'easy', 8, 4, 6],
  ['colors', 4, 'easy', 7, 4, 5],
  ['mixed', 4, 'easy', 6, 3, 5],
  ['animals', 5, 'easy', 13, 7, 10],
  ['numbers', 5, 'easy', 11, 6, 9],
  ['english', 6, 'easy', 16, 8, 12],

  ['colors', 3, 'medium', 12, 6, 9],
  ['animals', 3, 'medium', 10, 5, 8],
  ['numbers', 4, 'medium', 15, 8, 12],
  ['greek', 4, 'medium', 13, 7, 10],
  ['english', 5, 'medium', 18, 9, 14],
  ['mixed', 5, 'medium', 16, 8, 12],

  ['animals', 3, 'hard', 17, 9, 13],
  ['colors', 4, 'hard', 20, 10, 16],
  ['greek', 4, 'hard', 18, 9, 14],
  ['mixed', 5, 'hard', 24, 12, 18],
  ['english', 5, 'hard', 22, 11, 17],
  ['numbers', 6, 'expert', 25, 13, 19],
].map(([pool, length, difficulty, attempts, gold, silver], index) => Object.freeze({
  number: index + 1, pool, length, difficulty, attempts, gold, silver, repeats: false,
})))

export function levelSettings({ pool, length, difficulty, attempts, repeats }) {
  // Ignore saved Free Play options, including the timer and surprise rounds.
  return {
    ...defaults, pool, length, difficulty, attempts, repeats, duplicates: false,
    auto: true, mode: 'free', target: 1, visibility: 'private',
  }
}

export function starsFor(level, attempts) {
  if (!level || !Number.isInteger(attempts) || attempts < 1 || attempts > level.attempts) return 0
  return attempts <= level.gold ? 3 : attempts <= level.silver ? 2 : 1
}

// Call only on a win. The first boss code alone cannot award stars. Using
// the larger count keeps earlier bests and the one-score-per-level format.
export function levelScore(level, attempts, firstAttempts = 0) {
  if (!starsFor(level, attempts)) return 0
  if (!isBoss(level)) return attempts
  return starsFor(level, firstAttempts) ? Math.max(attempts, firstAttempts) : 0
}

// A contiguous list of best scores doubles as the unlock history. There are
// no player identifiers, puzzle contents or separate unlock flags to restore.
const storageKey = 'crack.levels.v1'

export function createProgress(storage) {
  const scores = []
  let saved = true
  function mergeSaved() {
    let raw
    try {
      if (storage === undefined) storage = localStorage
      raw = storage.getItem(storageKey)
    } catch {
      saved = false
      return false
    }
    let data
    try { data = JSON.parse(raw) } catch { /* Replace damaged data on the next win. */ }
    if (Array.isArray(data)) {
      for (let i = 0; i < levels.length && starsFor(levels[i], data[i]); i++) {
        scores[i] = Math.min(scores[i] ?? Infinity, data[i])
      }
    }
    return true
  }
  mergeSaved()

  return {
    get unlocked() { return Math.min(scores.length + 1, levels.length) },
    get cleared() { return scores.length },
    get stars() { return scores.reduce((sum, score, i) => sum + starsFor(levels[i], score), 0) },
    get saved() { return saved },
    best(number) { return Number.isInteger(number) ? scores[number - 1] ?? 0 : 0 },
    // Called on a win only. Return this run's stars even if an earlier run
    // was better, and merge another tab's results before saving.
    record(number, attempts) {
      if (!Number.isInteger(number) || number < 1 || number > scores.length + 1) return 0
      const stars = starsFor(levels[number - 1], attempts)
      if (!stars) return 0
      const readable = mergeSaved()
      const i = number - 1
      if (scores[i] <= attempts && saved) return stars
      scores[i] = Math.min(scores[i] ?? Infinity, attempts)
      // Don't overwrite progress we couldn't read from another tab.
      if (!readable) return stars
      try {
        storage.setItem(storageKey, JSON.stringify(scores))
        saved = true
      } catch {
        saved = false
      }
      return stars
    },
  }
}
