import { avatarCount } from './assets/avatars.js'

// The same rules run on the room server and in pass & play. Only view(id)
// crosses the network. A transport must bind id to the sender, never to a
// player ID specified inside a guess.
export const defaults = Object.freeze({
  length: 4, pool: 'numbers', custom: 'ABC123', repeats: true, difficulty: 'easy',
  tournament: false, dealerChallenge: false, streaks: true, achievements: false, surprise: false,
  mode: 'round', attempts: 0, roundTime: 0, gameTime: 0,
  cooldown: 0, duplicates: true, maxPlayers: 12, spectators: true,
  lateJoin: false, target: 3, rotation: 'next', auto: false, visibility: 'semi', revealHistory: false,
  whispers: 'always'
})

export const reactions = Object.freeze(['👏', '🔥', '🎉', '😄', '🤯', '🤝'])
export const cheers = Object.freeze(['👑', '😂', '🤯', '👏'])
const reactionCooldown = 2000
const reactionLifetime = 2500
const partyCooldown = 8000
const nudgeThreshold = 3
const skipDelay = 45_000
const extraKeys = { easy: 0, medium: 2, hard: 5 }
const numbers = '0123456789'
const english = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'
const pools = {
  numbers, english, greek: 'ΑΒΓΔΕΖΗΘΙΚΛΜΝΞΟΠΡΣΤΥΦΧΨΩ', mixed: english + numbers,
  // One stable token per illustration. Scoring never depends on translated labels.
  colors: 'ABCDEFGHIJKL', animals: 'MNOPQRSTUVWX'
}
const choices = {
  pool: [...Object.keys(pools), 'custom'],
  difficulty: [...Object.keys(extraKeys), 'expert'],
  mode: ['free', 'round', 'turn', 'survival'],
  visibility: ['public', 'semi', 'private'],
  whispers: ['always', 'between', 'off'],
  rotation: ['stay', 'next', 'winner', 'random']
}
const bounds = {
  length: [2, 10], attempts: [0, 999], roundTime: [0, 3600], gameTime: [0, 86400],
  cooldown: [0, 300], maxPlayers: [2, 32], target: [1, 99]
}

function check(test, error = 'invalid') {
  if (!test) throw new Error(error)
}

export function normalize(value) {
  return typeof value === 'string'
    ? value.normalize('NFD').replace(/[\p{M}\s]/gu, '').toUpperCase()
    : ''
}

export function alphabet(s) {
  if (s.pool === 'custom') return [...new Set(normalize(s.custom))].join('')
  return Object.hasOwn(pools, s.pool) ? pools[s.pool] : ''
}

export function valid(value, settings, choices = alphabet(settings)) {
  const code = normalize(value)
  return code.length === settings.length && [...code].every(c => choices.includes(c)) &&
    (settings.repeats || new Set(code).size === code.length)
}

function randomIndex(size) {
  check(size > 0, 'badSettings')
  const range = 2 ** 32
  const word = new Uint32Array(1)
  do { crypto.getRandomValues(word) } while (word[0] >= range - (range % size))
  return word[0] % size
}

export function generate(s) {
  const chars = [...alphabet(s)]
  let code = ''
  for (let i = 0; i < s.length; i++) {
    const index = randomIndex(chars.length)
    code += chars[index]
    if (!s.repeats) chars.splice(index, 1)
  }
  return code
}

function gameChoices(settings, secret) {
  const pool = alphabet(settings)
  if (settings.difficulty === 'expert') return pool
  const symbols = new Set(secret)
  const unused = [...pool].filter(c => !symbols.has(c))
  const count = Math.min(extraKeys[settings.difficulty], unused.length)
  for (let i = 0; i < count; i++) {
    // Sample without replacement, then order every key by the original alphabet.
    symbols.add(unused.splice(randomIndex(unused.length), 1)[0])
  }
  return [...pool].filter(c => symbols.has(c)).join('')
}

function configure(previous, patch) {
  check(patch && typeof patch === 'object' && !Array.isArray(patch), 'badSettings')
  const s = { ...previous }
  for (const [key, value] of Object.entries(patch)) {
    check(Object.hasOwn(defaults, key) && typeof value === typeof defaults[key], 'badSettings')
    if (choices[key]) check(choices[key].includes(value), 'badSettings')
    if (bounds[key]) {
      const [min, max] = bounds[key]
      check(Number.isInteger(value) && value >= min && value <= max, 'badSettings')
    }
    s[key] = value
  }
  check(s.custom.length <= 256, 'badSettings')
  s.custom = alphabet({ ...s, pool: 'custom' })
  check(s.custom.length <= 64 && !/[\p{C}\uD800-\uDFFF]/u.test(s.custom) &&
    [...s.custom].length === s.custom.length, 'badSettings')
  const size = alphabet(s).length
  check(size >= 2 && (s.repeats || size >= s.length), 'badSettings')
  check(!s.auto || (!s.tournament && !s.dealerChallenge), 'badSettings')
  check(!s.dealerChallenge || s.gameTime || s.attempts || s.mode === 'survival', 'needLimit')
  if (s.tournament) {
    s.rotation = 'next'
    s.lateJoin = false
  }
  return s
}

function resetPlayer(p) {
  p.history = []
  p.entryRound = null
  p.skipped = 0
  p.best = null
  p.pending = null
  p.nextGuess = 0
  p.played = false
  p.arrivedAfterGame = false
  p.rematchVote = false
  p.partyReaction = null
  p.nudgedBy = []
}

export class Game {
  constructor({ countdownMs = 0 } = {}) {
    check(Number.isSafeInteger(countdownMs) && countdownMs >= 0)
    this.countdownMs = countdownMs
    this.settings = { ...defaults }
    this.players = new Map()
    this.sequence = 0
    this.version = 0
    this.locked = false
    this.host = null
    this.chosen = null
    this.game = 1
    this.resetGame()
  }

  resetGame() {
    this.reaction = null
    this.nextPartyAt = 0
    this.phase = 'lobby'
    this.rematch = false
    this.countingDown = false
    this.secret = null
    this.choices = ''
    this.turn = null
    this.turnOrder = -1
    this.skip = undefined
    this.round = 1
    this.step = 0
    this.received = 0
    this.winners = []
    this.champions = []
    this.dealerWin = false
    this.awards = []
    this.roundEnd = this.gameEnd = this.startedAt = this.stoppedAt = 0
    for (const p of this.players.values()) {
      resetPlayer(p)
      p.ready = false
    }
  }

  get dealer() { return this.settings.auto ? null : this.chosen }
  get inTournament() { return this.tournament && !this.tournament.finished && !this.tournament.cancelled }
  get pollOpen() { return this.phase === 'ended' && !this.inTournament }
  get limit() { return this.settings.attempts || (this.settings.mode === 'survival' ? 6 : 0) }
  // A queued seat counts against capacity, never against a deadline or vote.
  get participants() { return [...this.players.values()].filter(p => !p.spectator) }
  get members() { return this.participants.filter(p => !p.waiting) }
  get competitors() { return this.members.filter(p => p.id !== this.dealer) }
  get available() { return this.competitors.filter(p => p.online && !this.exhausted(p)) }
  exhausted(p) { return this.limit > 0 && p.history.length + (p.skipped || 0) >= this.limit }

  // Only time for which this one player can actually make a move counts.
  // A fresh turn resets the clock even if it belongs to the same player.
  trackWait(now) {
    const mode = this.settings.mode
    const waiting = mode === 'round' ? this.available.filter(p => !p.pending) : []
    const target = mode === 'turn' ? this.players.get(this.turn) : waiting.length === 1 ? waiting[0] : null
    if (!target) this.skip = null
    else if (target.id !== this.skip?.id) {
      this.skip = { id: target.id, at: Math.max(now, this.startedAt, target.nextGuess || 0) + skipDelay }
    }
  }

  skipFor(id) {
    if (this.phase !== 'playing' || this.countingDown || id !== this.host || !this.players.get(id)?.online ||
        !this.skip || this.skip.id === id) return null
    return { ...this.skip }
  }

  get queueUntil() {
    if (this.inTournament) return 'tournament'
    if (this.phase !== 'playing' && this.phase !== 'paused') return null
    if (this.settings.lateJoin) return null
    return !this.tournament && ['round', 'turn'].includes(this.settings.mode) ? 'round' : 'game'
  }

  admitQueue() {
    for (const p of this.players.values()) {
      if (!p.waiting) continue
      p.waiting = false
      p.arrivedAfterGame = this.phase === 'ended'
      p.played = p.online && this.phase === 'playing' && !this.countingDown
      if (p.played) p.entryRound = this.round
    }
  }

  // If the whole table leaves, the remaining queue must not be stranded
  // behind an admin-only button, nor inherit access to the abandoned deal.
  recoverQueue() {
    const queued = this.participants.filter(p => p.waiting)
    if (!queued.length) return false
    const next = queued.find(p => p.online) || queued[0]
    this.host = this.chosen = next.id
    if (this.tournament) {
      this.tournament = null
      this.settings.tournament = false
    }
    if (this.champions.length) for (const p of this.members) p.wins = 0
    this.game++
    this.resetGame()
    this.admitQueue()
    return true
  }

  // Only people already waiting on someone else's move get a nudge button.
  // Keep the voters on each seat, never in another player's public row.
  nudgeOptions(id) {
    const options = { nudgeTargets: [], nudged: [] }
    if (this.phase !== 'playing' || this.countingDown) return options
    const active = this.available
    if (active.length <= nudgeThreshold) return options
    const sender = active.find(p => p.id === id)
    const round = this.settings.mode === 'round'
    if (!sender || !(round ? sender.pending : this.settings.mode === 'turn' && id !== this.turn)) return options
    for (const p of active) {
      if (round ? p.pending : p.id !== this.turn) continue
      const votes = p.nudgedBy || []
      if (votes.includes(id)) options.nudged.push(p.id)
      else if (votes.length < nudgeThreshold) options.nudgeTargets.push(p.id)
    }
    return options
  }

  removeNudgeVote(id) {
    // Drop unconfirmed votes from absent seats. Once sent, the alert stays
    // consumed even if a voter or the recipient reconnects in the same wait.
    for (const p of this.players.values()) {
      if (p.nudgedBy?.length < nudgeThreshold) p.nudgedBy = p.nudgedBy.filter(v => v !== id)
    }
  }

  join(id, name, spectator = false) {
    this.tick()
    check(typeof id === 'string' && id && !this.players.has(id) && typeof spectator === 'boolean')
    check(!this.locked, 'locked')
    check(typeof name === 'string' && !/[\p{Cc}\p{Cf}]/u.test(name), 'invalidName')
    name = name.normalize().trim().replace(/\s+/gu, ' ')
    check(name && [...name].length <= 20, 'invalidName')
    const others = [...this.players.values()]
    check(!others.some(p => p.name.toUpperCase() === name.toUpperCase()), 'nameTaken')
    if (spectator) {
      check(this.settings.spectators && this.host, 'spectatorsOff')
      check(others.length - this.participants.length < 32, 'roomFull')
    } else {
      check(this.participants.length < this.settings.maxPlayers, 'roomFull')
    }
    const waiting = !spectator && !!this.queueUntil
    const p = {
      id, name, avatar: null, online: true, spectator, waiting, ready: false, order: ++this.sequence,
      wins: 0, points: 0, games: 0, totalGuesses: 0, fastestSolve: null, lastReactionAt: null,
      firstTryWins: 0, dealerWins: 0, solveWins: 0, solveTries: 0,
      streak: 0, bestStreak: 0, perfectRun: 0, badges: []
    }
    resetPlayer(p)
    if (!spectator && !waiting && this.phase === 'ended') p.arrivedAfterGame = true
    this.players.set(id, p)
    if (!spectator && !waiting && !this.host) this.host = id
    if (!spectator && !waiting && !this.chosen && this.phase === 'lobby') this.chosen = id
    this.sync(Date.now())
    this.version++
  }

  disconnect(id) {
    const p = this.players.get(id)
    if (!p?.online) return
    p.online = p.ready = false
    p.partyReaction = null
    this.removeNudgeVote(id)
    p.offlineAt = Date.now()
    this.sync(p.offlineAt)
    this.version++
  }

  reconnect(id) {
    this.tick()
    const p = this.players.get(id)
    check(p, 'notFound')
    p.online = true
    this.sync(Date.now())
    this.version++
  }

  leave(id) {
    if (!this.players.delete(id)) return
    this.removeNudgeVote(id)
    if (this.inTournament && this.tournament.roster.includes(id)) {
      if (this.phase === 'lobby') {
        this.tournament = null
        this.settings.tournament = false
        this.admitQueue()
      } else {
        this.tournament.cancelled = true
        if (this.phase === 'ended') this.admitQueue()
      }
    }
    if (this.reaction?.id === id) this.reaction = null
    if (id === this.host) this.host = (this.members.find(p => p.online) || this.members[0])?.id || null
    // A replacement may compete in the current game. Never promote them
    // to dealer (and hence expose the secret) until the lobby is open.
    if (id === this.chosen) this.chosen = this.phase === 'lobby' ? this.host : null
    const now = Date.now()
    if (this.phase === 'paused' && !this.competitors.length) this.finish(now)
    this.sync(now)
    if (!this.members.length) this.recoverQueue()
    this.version++
  }

  act(id, action) {
    this.tick()
    const p = this.players.get(id)
    check(p?.online && (!p.spectator || ['avatar', 'react', 'cheer'].includes(action?.type)), 'forbidden')
    check(!p.waiting || action?.type === 'avatar', 'forbidden')
    check(action && typeof action === 'object')
    const admin = id === this.host || id === this.dealer
    const lobby = this.phase === 'lobby'
    const now = Date.now()
    let event
    switch (action.type) {
      case 'skip': {
        check(id === this.host && id !== action.id, 'forbidden')
        check(this.phase === 'playing' && !this.countingDown, 'notPlaying')
        check(action.game === this.game && action.round === this.round && action.step === this.step, 'notTurn')
        const skip = this.skipFor(id)
        check(skip && skip.id === action.id && now >= skip.at, 'forbidden')
        const target = this.players.get(skip.id)
        // Spending a move is not a guess: no invented score, draft or history item.
        target.skipped = (target.skipped || 0) + 1
        if (this.settings.mode === 'round') this.newRound(now)
        else if (this.competitors.every(m => this.exhausted(m))) this.finish(now, true)
        else this.advance(now)
        break
      }
      case 'nudge': {
        check(this.phase === 'playing' && !this.countingDown, 'notPlaying')
        check(action.game === this.game && action.round === this.round && action.step === this.step, 'notTurn')
        const { nudgeTargets, nudged } = this.nudgeOptions(id)
        if (nudged.includes(action.id)) return
        check(nudgeTargets.includes(action.id), 'forbidden')
        const target = this.players.get(action.id)
        const votes = target.nudgedBy ??= []
        votes.push(id)
        if (votes.length === nudgeThreshold) event = { nudge: target.id }
        break
      }
      case 'cheer': {
        check(this.phase === 'ended' && action.game === this.game && !p.arrivedAfterGame, 'forbidden')
        check(action.id !== id && this.winners.includes(action.id) && this.players.get(action.id)?.online, 'forbidden')
        check(cheers.includes(action.emoji))
        check(p.lastReactionAt === null || now - p.lastReactionAt >= reactionCooldown, 'cooldown')
        p.lastReactionAt = now
        p.partyReaction = null
        // A personal cheer is not a public reaction or part of Emoji Party.
        return { cheer: action.id, emoji: action.emoji }
      }
      case 'react': {
        check(reactions.includes(action.emoji))
        check(p.lastReactionAt === null || now - p.lastReactionAt >= reactionCooldown, 'cooldown')
        p.lastReactionAt = now
        this.reaction = { id, emoji: action.emoji, at: now }
        // Keep one emoji per seat. The room version breaks timestamp ties,
        // even after a snapshot restore. Only the three symbols go on the wire.
        p.partyReaction = { emoji: action.emoji, order: this.version }
        if (now >= (this.nextPartyAt ?? 0)) {
          const recent = [...this.players.values()]
            .filter(m => m.online && m.partyReaction && now - m.lastReactionAt <= reactionLifetime)
            .map(m => m.partyReaction)
          if (recent.length >= 3) {
            recent.sort((a, b) => a.order - b.order)
            this.reaction.party = recent.slice(-3).map(r => r.emoji)
            this.nextPartyAt = now + partyCooldown
          }
        }
        break
      }
      case 'avatar':
        check(Number.isInteger(action.avatar) && action.avatar >= 0 && action.avatar < avatarCount)
        p.avatar = action.avatar
        break
      case 'vote':
        // A vote signals interest. Only an admin may actually start a rematch.
        check(this.pollOpen && action.game === this.game, 'forbidden')
        check(typeof action.yes === 'boolean')
        if (!!p.rematchVote === action.yes) return
        p.rematchVote = action.yes
        break
      case 'ready':
        check(lobby && typeof action.ready === 'boolean')
        p.ready = action.ready
        break
      case 'settings': {
        check(admin && lobby && !this.inTournament, 'forbidden')
        const s = configure({ ...defaults, ...this.settings, ...this.manual }, action.settings)
        check(id === this.host || s.whispers === (this.settings.whispers ?? defaults.whispers), 'forbidden')
        check(s.maxPlayers >= this.participants.length &&
          (s.spectators || this.players.size === this.participants.length), 'badSettings')
        if (s.target !== this.settings.target && this.members.some(m => m.wins >= s.target)) {
          for (const m of this.members) m.wins = 0
        }
        if (s.streaks !== !!this.settings.streaks) for (const m of this.members) m.streak = 0
        const previous = this.settings
        this.rematch = false
        this.settings = s
        this.manual = s.surprise ? { length: s.length, difficulty: s.difficulty, pool: s.pool } : null
        if (s.surprise) {
          if (previous.surprise) {
            const { pool, difficulty, length } = previous
            Object.assign(s, { pool, difficulty, length })
          } else this.rollSurprise()
        }
        if (!s.auto && !this.players.get(this.chosen)?.online) this.chosen = this.host
        break
      }
      case 'lock':
        check(id === this.host && typeof action.locked === 'boolean', 'forbidden')
        this.locked = action.locked
        break
      case 'kick':
        check(id === this.host && action.id !== id, 'forbidden')
        check(this.players.has(action.id), 'notFound')
        this.leave(action.id)
        return
      case 'dealer':
        check(admin && lobby && !this.inTournament, 'forbidden')
        check(this.members.some(m => m.id === action.id && m.online), 'notFound')
        this.chosen = action.id
        this.rematch = false
        this.settings.auto = false
        break
      case 'cancelTournament':
        check(lobby && id === this.host && this.inTournament, 'forbidden')
        this.tournament = null
        this.settings.tournament = false
        this.admitQueue()
        break
      case 'start': {
        check(lobby && id === (this.dealer || this.host), 'forbidden')
        check(this.available.length, 'notEnough')
        if (this.settings.tournament) check(this.members.every(m => m.online), 'tournamentOffline')
        if (this.settings.auto || action.secret === undefined || action.secret === '') {
          this.secret = generate(this.settings)
        } else {
          check(valid(action.secret, this.settings), 'badCode')
          this.secret = normalize(action.secret)
        }
        this.choices = gameChoices(this.settings, this.secret)
        this.rematch = false
        if (this.settings.tournament && !this.inTournament) {
          const ids = this.members.map(p => p.id)
          const offset = ids.indexOf(this.dealer)
          const roster = [...ids.slice(offset), ...ids.slice(0, offset)]
          this.tournament = {
            roster, total: ids.length, index: 1, scores: Object.fromEntries(ids.map(id => [id, 0])),
            leaders: [], finished: false, cancelled: false, replay: false
          }
        }
        this.phase = 'playing'
        this.countingDown = this.countdownMs > 0
        this.startedAt = now + this.countdownMs
        this.gameEnd = this.settings.gameTime ? this.startedAt + this.settings.gameTime * 1000 : 0
        if (this.settings.mode === 'round') this.startClock(this.startedAt)
        this.sync(now)
        break
      }
      case 'guess':
        check(id !== this.dealer, 'forbidden')
        check(this.phase === 'playing' && !this.countingDown, 'notPlaying')
        check(['game', 'round', 'step'].every(k => action[k] === undefined || action[k] === this[k]), 'notTurn')
        this.guess(p, action.guess, now)
        break
      case 'pause':
        check(admin && this.phase === 'playing', 'forbidden')
        check(!this.countingDown, 'notPlaying')
        this.phase = 'paused'
        this.stoppedAt = now
        break
      case 'resume':
        check(admin && this.phase === 'paused', 'forbidden')
        this.shiftTimers(now - this.stoppedAt)
        this.stoppedAt = 0
        this.phase = 'playing'
        this.sync(now)
        break
      case 'end':
        check(admin && ['playing', 'paused'].includes(this.phase), 'forbidden')
        this.finish(now)
        break
      case 'rematch':
      case 'again':
        check(admin && this.phase === 'ended', 'forbidden')
        // Rematches must follow the configured rotation. The scheduled
        // tournament games can only advance with "again".
        if (action.type === 'rematch') {
          check(!this.inTournament && action.game === this.game, 'forbidden')
          check(this.participants.filter(p => p.online).length >= (this.settings.auto ? 1 : 2), 'notEnough')
        }
        if (this.inTournament) {
          const tour = this.tournament
          if (!tour.replay) tour.index++
          tour.replay = false
          this.chosen = tour.roster[tour.index - 1]
        } else {
          this.admitQueue()
          this.rotate()
          if (this.tournament?.cancelled) this.settings.tournament = false
          this.tournament = null
        }
        if (this.settings.surprise) this.rollSurprise()
        if (this.champions.length) for (const m of this.members) m.wins = 0
        this.game++
        this.resetGame()
        if (action.type === 'rematch') {
          if (this.settings.auto) return this.act(id, {type: 'start'})
          this.rematch = true
        }
        break
      default:
        throw new Error('invalid')
    }
    this.version++
    return event
  }

  rollSurprise() {
    const pick = values => values[randomIndex(values.length)]
    this.settings = {
      ...this.settings, length: 3 + randomIndex(4),
      pool: pick(Object.keys(pools)), difficulty: pick(choices.difficulty)
    }
  }

  rotate() {
    const online = this.members.filter(p => p.online)
    const current = online.findIndex(p => p.id === this.chosen)
    let next = online[current] || online[0]
    if (!this.settings.auto) {
      if (this.settings.rotation === 'next') next = online[(current + 1) % online.length]
      if (this.settings.rotation === 'winner') {
        next = this.winners.map(id => this.players.get(id)).find(p => p?.online) || next
      }
      if (this.settings.rotation === 'random' && online.length > 1) {
        const others = online.filter(p => p.id !== this.chosen)
        next = others[randomIndex(others.length)]
      }
    }
    this.chosen = next?.id || this.host
  }

  guess(p, value, now) {
    const s = this.settings
    check(!this.exhausted(p), 'eliminated')
    check(s.mode !== 'turn' || p.id === this.turn, 'notTurn')
    check(!p.pending, 'submitted')
    check(now >= p.nextGuess, 'cooldown')
    check(valid(value, s, this.choices), 'badCode')
    const guess = normalize(value)
    check(s.duplicates || !p.history.some(h => h.guess === guess), 'duplicate')
    let score = 0
    for (let i = 0; i < s.length; i++) if (guess[i] === this.secret[i]) score++
    p.nextGuess = s.cooldown ? now + s.cooldown * 1000 : 0
    p.pending = {
      guess, score, round: this.round, at: now, elapsed: now - this.startedAt,
      winning: score === s.length, order: ++this.received
    }
    if (s.mode === 'round') return this.sync(now)
    this.reveal()
    if (this.winners.length || this.competitors.every(m => this.exhausted(m))) this.finish(now, true)
    else if (s.mode === 'turn') this.advance(now)
  }

  reveal() {
    for (const p of this.competitors.filter(m => m.pending).sort((a, b) => a.pending.order - b.pending.order)) {
      const h = p.pending
      p.history.push(h)
      p.best = Math.max(p.best ?? 0, h.score)
      if (h.winning) this.winners.push(p.id)
      p.pending = null
    }
  }

  // Both the podium and head-to-head use the same places. Receipt order
  // only sorts people visually within a tie and never breaks a shared win.
  compare(a, b) {
    const wonA = this.winners.includes(a.id), wonB = this.winners.includes(b.id)
    if (wonA || wonB) return Number(wonB) - Number(wonA)
    return (b.best ?? -1) - (a.best ?? -1) ||
      a.history.length + (a.skipped || 0) - b.history.length - (b.skipped || 0)
  }

  recordDuels() {
    // Keep counters by seat order, never by nickname, and discard departed
    // seats. A former opponent can deal the next game without losing a record.
    const seats = this.members
    const played = p => p.id !== this.dealer && p.played && p.history.length
    for (const p of seats) {
      const duels = {}
      for (const other of seats) {
        if (p === other) continue
        const previous = p.duels?.[other.order]
        if (previous) duels[other.order] = previous
        if (!played(p) || !played(other)) continue
        // A late arrival hasn't competed against a player whose last
        // attempt was already over when the new seat was admitted.
        const start = Math.max(p.entryRound || 1, other.entryRound || 1)
        if (p.history.at(-1).round < start || other.history.at(-1).round < start) continue
        const counts = duels[other.order] ??= { wins: 0, draws: 0, losses: 0 }
        const place = this.compare(p, other)
        if (place < 0) counts.wins++
        else if (place > 0) counts.losses++
        else counts.draws++
      }
      p.duels = duels
    }
  }

  finish(now, limitReached = false) {
    this.reveal()
    // Ending manually or removing a player never earns a defensive win.
    const contested = this.competitors.some(p => p.played)
    this.dealerWin = !!(this.settings.dealerChallenge && this.dealer && !this.winners.length &&
      limitReached && contested && !this.tournament?.cancelled)
    if (this.dealerWin) this.winners.push(this.dealer)
    if (this.inTournament) {
      const tour = this.tournament
      tour.replay = !this.winners.length && (!limitReached || !contested)
      for (const id of this.winners) tour.scores[id]++
      if (!tour.replay && tour.index === tour.total) {
        tour.finished = true
        const high = Math.max(...Object.values(tour.scores))
        if (high) tour.leaders = tour.roster.filter(id => tour.scores[id] === high)
      }
    }
    // Commit the session aggregates only once the game has ended. A pending
    // round winner's solve time stops at submission, before any reveal delay.
    const replay = this.tournament?.replay
    if (limitReached && !replay && !this.tournament?.cancelled) this.recordDuels()
    if (!replay && this.settings.dealerChallenge && this.dealer && contested) {
      const dealer = this.players.get(this.dealer)
      dealer.defenses = (dealer.defenses || 0) + 1
    }
    for (const p of this.competitors) {
      p.improved = []
      if (!p.played || replay) continue
      p.games++
      p.totalGuesses += p.history.length
      const last = p.history.at(-1)
      if (last?.winning) {
        if (p.fastestSolve != null && last.elapsed < p.fastestSolve) p.improved.push('speed')
        if (p.fewestTries != null && p.history.length < p.fewestTries) p.improved.push('tries')
        p.fewestTries = Math.min(p.fewestTries ?? Infinity, p.history.length)
        p.fastestSolve = Math.min(p.fastestSolve ?? Infinity, last.elapsed)
        // Older room snapshots lack these counters. Only solved games count
        // towards the average number of guesses needed to crack a code.
        p.solveWins = (p.solveWins ?? 0) + 1
        p.solveTries = (p.solveTries ?? 0) + p.history.length
        if (p.history.length === 1) p.firstTryWins = (p.firstTryWins ?? 0) + 1
      }
    }
    for (const id of this.winners) {
      const p = this.players.get(id)
      p.points++
      if (this.dealerWin) p.dealerWins = (p.dealerWins ?? 0) + 1
      if (!this.tournament && ++p.wins >= this.settings.target) this.champions.push(id)
    }
    if (this.winners.length || limitReached) {
      for (const p of this.members) {
        if (p.id === this.dealer ? !this.settings.dealerChallenge : !p.played) continue
        const won = this.winners.includes(p.id)
        // A shared win counts. A skipped move or a defensive win isn't a first-try solve.
        if (!replay && !this.tournament?.cancelled) {
          p.perfectRun = won && p.id !== this.dealer && !p.skipped && p.history.length === 1
            ? (p.perfectRun || 0) + 1 : 0
        }
        if (this.settings.streaks) {
          p.streak = won ? (p.streak || 0) + 1 : 0
          p.bestStreak = Math.max(p.bestStreak || 0, p.streak)
        }
        if (!won || !this.settings.achievements) continue
        const award = badge => {
          p.badges ??= []
          if (!p.badges.includes(badge)) p.badges.push(badge)
          this.awards.push({ id: p.id, badge })
        }
        if (p.id === this.dealer) award('vault')
        else {
          if (p.history.length === 1) award('lucky')
          if (p.history.at(-1).elapsed < 10000) award('speed')
          if (this.limit > 1 && p.history.length === this.limit) award('comeback')
        }
      }
    }
    if (this.phase !== 'paused') this.stoppedAt = now
    this.phase = 'ended'
    this.countingDown = false
    this.choices = ''
    this.gameEnd = this.roundEnd = 0
    this.turn = null
    this.skip = null
    // A winning guess can close the round and the game together. Welcome
    // the queue to chat and the rematch vote immediately, after all scoring.
    if (this.host && !this.inTournament) this.admitQueue()
  }

  startClock(now) {
    for (const p of this.players.values()) p.nudgedBy = []
    this.skip = null
    this.trackWait(now)
    // A turn may be reassigned before GO if a device disconnects.
    this.roundEnd = this.settings.roundTime ? Math.max(this.startedAt, now) + this.settings.roundTime * 1000 : 0
  }

  newRound(now) {
    this.reveal()
    if (this.winners.length || this.competitors.every(p => this.exhausted(p))) return this.finish(now, true)
    this.round++
    if (this.queueUntil === 'round') this.admitQueue()
    this.startClock(now)
  }

  advance(now) {
    const active = this.available
    let next = active.find(p => p.order > this.turnOrder)
    if (!next && active.length) {
      next = active[0]
      this.round++
      if (this.queueUntil === 'round') this.admitQueue()
    }
    this.turn = next?.id || null
    if (next) {
      this.step++
      this.turnOrder = next.order
      this.startClock(now)
    } else {
      this.roundEnd = 0
      this.skip = null
    }
  }

  // A dropped device must not stall others waiting for a turn or a reveal.
  sync(now) {
    if (this.phase !== 'playing') return
    if (!this.countingDown) {
      for (const p of this.competitors) {
        if (!p.online || p.played) continue
        p.played = true
        p.entryRound = this.round
      }
    }
    if (this.competitors.every(m => this.exhausted(m))) return this.finish(now)
    if (this.settings.mode === 'round' && this.competitors.some(p => p.pending) &&
        this.available.every(p => p.pending)) this.newRound(now)
    if (this.settings.mode === 'turn' && !this.available.some(p => p.id === this.turn)) this.advance(now)
    if (this.phase === 'playing') this.trackWait(now)
  }

  shiftTimers(delta) {
    this.startedAt += delta
    if (this.gameEnd) this.gameEnd += delta
    if (this.roundEnd) this.roundEnd += delta
    if (this.skip) this.skip.at += delta
    for (const p of this.players.values()) if (p.nextGuess) p.nextGuess += delta
  }

  tick() {
    const now = Date.now()
    const previous = this.version
    if (this.reaction && now - this.reaction.at >= reactionLifetime) {
      this.reaction = null
      this.version++
    }
    const absent = id => {
      const p = this.players.get(id)
      return p && !p.online && now - p.offlineAt >= 45000
    }
    if (absent(this.host)) {
      const replacement = this.members.find(p => p.online)
      if (replacement) {
        this.host = replacement.id
        this.version++
      } else if (this.members.every(p => absent(p.id)) && this.participants.some(p => p.waiting && p.online) &&
          this.recoverQueue()) {
        this.version++
      }
    }
    if (!this.inTournament && this.phase === 'lobby' && absent(this.dealer) && this.players.get(this.host)?.online) {
      this.chosen = this.host
      this.version++
    }
    if (this.phase === 'playing') {
      // Older live snapshots predate the optional skip clock.
      if (this.skip === undefined) this.trackWait(now)
      if (this.countingDown && now >= this.startedAt) {
        this.countingDown = false
        this.sync(now)
        this.version++
      }
      if (this.gameEnd && now >= this.gameEnd) {
        this.finish(this.gameEnd, true)
        this.version++
      } else if (this.roundEnd && now >= this.roundEnd) {
        if (this.settings.mode === 'turn') this.advance(now)
        else this.newRound(now)
        this.version++
      }
    }
    return previous !== this.version
  }

  view(id) {
    check(this.players.has(id), 'notFound')
    const now = Date.now()
    const extra = this.phase === 'paused' ? now - this.stoppedAt : 0
    const waiting = this.players.get(id).waiting ? this.queueUntil || 'game' : null
    const ended = this.phase === 'ended'
    const arrivedAfterGame = !!this.players.get(id).arrivedAfterGame
    const full = !waiting && !arrivedAfterGame && (id === this.dealer || ended)
    const showAllHistory = id === this.dealer || this.settings.visibility === 'public' ||
      (ended && this.settings.revealHistory)
    const hidden = !!waiting || arrivedAfterGame || (!full && this.settings.visibility === 'private')
    const sorted = this.competitors.filter(p => !ended || p.played).sort((a, b) =>
      this.compare(a, b) || (a.history.at(-1)?.order || 0) - (b.history.at(-1)?.order || 0))
    const ranks = new Map(), podium = []
    if (this.dealerWin && this.dealer) {
      ranks.set(this.dealer, 1)
      podium.push(this.dealer)
    }
    let place = 0
    sorted.forEach((p, index) => {
      if (!index || this.compare(p, sorted[index - 1])) place = index + 1 + Number(!!this.dealerWin)
      ranks.set(p.id, place)
      if (ended && place <= 3 && p.history.length) podium.push(p.id)
    })
    // Keep sealed submissions in the count if a player disconnects after guessing.
    // Only the seat and submission flag are shared, even in a private room.
    const roundProgress = !waiting && this.settings.mode === 'round' && ['playing', 'paused'].includes(this.phase)
      ? this.competitors.filter(p => !this.exhausted(p) && (p.online || p.pending))
        .map(p => ({ id: p.id, submitted: !!p.pending }))
      : null
    // Keep an offline player's preference in their seat for reconnection,
    // but count only the people currently present in this room.
    const voters = this.pollOpen ? this.members.filter(p => p.online) : null
    const players = [...this.players.values()].map(p => {
      const own = id === p.id
      const visible = own || !hidden
      const history = []
      if (!waiting && !arrivedAfterGame && (own || showAllHistory || ended)) {
        for (const { guess, score, round, at, winning } of p.history) {
          if (!own && !showAllHistory && !winning) continue
          history.push({ guess, score, round, at, winning })
        }
      }
      // While submissions are sealed, even a perfect guess looks identical
      // to any other submission. In particular don't expose the winning bit.
      if (p.pending && (own || full)) {
        const { guess, score, round, at, winning } = p.pending
        history.push({ guess, score: full ? score : null, round, at, winning: full && winning })
      }
      const rank = ranks.get(p.id)
      // Only include the viewer's record against this opponent, never the
      // full matrix or any individual guesses from other games.
      const duel = this.players.get(id).duels?.[p.order]
      return {
        id: p.id, name: p.name, avatar: p.avatar, online: p.online, spectator: p.spectator,
        waiting: !!p.waiting, arrivedAfterGame: !!p.arrivedAfterGame, ready: p.ready,
        points: p.points, wins: p.wins, rank: hidden || !rank ? null : rank,
        firstTryWins: p.firstTryWins ?? 0, dealerWins: p.dealerWins ?? 0,
        ...(ended && p.perfectRun === 3 && this.winners.includes(p.id) && !this.dealerWin
          ? {perfectTriple:true} : {}),
        ...(duel ? { duel: { ...duel } } : {}),
        ...(own && p.fewestTries != null ? { fewestTries: p.fewestTries } : {}),
        ...(own && ended && p.id !== this.dealer && p.improved?.length ? { improved: [...p.improved] } : {}),
        solveWins: p.solveWins ?? 0, solveTries: p.solveTries ?? 0,
        streak: this.settings.streaks ? p.streak || 0 : 0,
        bestStreak: this.settings.streaks ? p.bestStreak || 0 : 0,
        badges: this.settings.achievements ? [...(p.badges || [])] : [],
        games: p.games + (p.defenses || 0),
        averageGuesses: p.games ? p.totalGuesses / p.games : null, fastestSolve: p.fastestSolve,
        attempts: visible ? p.history.length + Number(!!p.pending) : null,
        skipped: visible ? p.skipped || 0 : null, entryRound: p.entryRound ?? null,
        best: visible ? p.best : null,
        latest: visible ? p.history.at(-1)?.score ?? null : null,
        eliminated: visible && this.exhausted(p) && !this.winners.includes(p.id),
        submitted: !waiting && !!p.pending, history,
        nextGuess: own && p.nextGuess ? p.nextGuess + extra : 0,
        canGuess: own && !!rank && p.online && this.phase === 'playing' && !this.countingDown && !this.exhausted(p) &&
          !p.pending && (!this.turn || p.id === this.turn)
      }
    })
    return {
      me: id, host: this.host, dealer: this.dealer, phase: this.phase, waiting, arrivedAfterGame,
      rematch: !!this.rematch && id === this.dealer,
      poll: voters ? { yes: voters.filter(p => p.rematchVote).map(p => p.id), total: voters.length } : null,
      tournament: this.tournament ? structuredClone(this.tournament) : null,
      dealerWin: !!this.dealerWin, awards: ended ? structuredClone(this.awards || []) : [],
      manual: this.manual ? { ...this.manual } : null,
      settings: { ...this.settings }, countingDown: this.countingDown,
      choices: waiting || this.countingDown ? '' : this.choices, locked: this.locked, now,
      reaction: this.reaction && now - this.reaction.at < reactionLifetime ? structuredClone(this.reaction) : null,
      podium, roundProgress, skip: this.skipFor(id), ...this.nudgeOptions(id),
      startedAt: this.startedAt + extra,
      elapsed: this.phase === 'lobby' ? 0 : Math.max(0, (this.phase === 'playing' ? now : this.stoppedAt) - this.startedAt),
      gameEnd: this.gameEnd ? this.gameEnd + extra : 0, roundEnd: this.roundEnd ? this.roundEnd + extra : 0,
      game: this.game, round: this.round, step: this.step, turn: this.turn, limit: this.limit,
      secret: full ? this.secret : null, winners: [...this.winners], champions: [...this.champions], players
    }
  }
}
