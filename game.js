// The same rules run on the room server and in pass & play. Only view(id)
// crosses the network. A transport must bind id to the sender, never to a
// player ID specified inside a guess.
export const defaults = Object.freeze({
  length: 4, pool: 'numbers', custom: 'ABC123', repeats: true, difficulty: 'easy',
  mode: 'free', attempts: 0, roundTime: 0, gameTime: 0,
  cooldown: 0, duplicates: true, maxPlayers: 12, spectators: true,
  lateJoin: false, target: 1, rotation: 'next', auto: false, visibility: 'semi', revealHistory: false
})

export const reactions = Object.freeze(['👏', '🔥', '🎉', '😄', '🤯', '🤝'])
const reactionCooldown = 2000
const reactionLifetime = 2500
const extraKeys = { easy: 0, medium: 2, hard: 5 }
const numbers = '0123456789'
const english = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'
const pools = { numbers, english, greek: 'ΑΒΓΔΕΖΗΘΙΚΛΜΝΞΟΠΡΣΤΥΦΧΨΩ', mixed: english + numbers }
const choices = {
  pool: [...Object.keys(pools), 'custom'],
  difficulty: [...Object.keys(extraKeys), 'expert'],
  mode: ['free', 'round', 'turn', 'survival'],
  visibility: ['public', 'semi', 'private'],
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
  return s
}

function resetPlayer(p) {
  p.history = []
  p.best = null
  p.pending = null
  p.nextGuess = 0
  p.played = false
}

export class Game {
  constructor({ countdownMs = 0 } = {}) {
    check(Number.isSafeInteger(countdownMs) && countdownMs >= 0)
    this.countdownMs = countdownMs
    this.reaction = null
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
    this.phase = 'lobby'
    this.countingDown = false
    this.secret = null
    this.choices = ''
    this.turn = null
    this.turnOrder = -1
    this.round = 1
    this.step = 0
    this.received = 0
    this.winners = []
    this.champions = []
    this.roundEnd = this.gameEnd = this.startedAt = this.stoppedAt = 0
    for (const p of this.players.values()) {
      resetPlayer(p)
      p.ready = false
    }
  }

  get dealer() { return this.settings.auto ? null : this.chosen }
  get limit() { return this.settings.attempts || (this.settings.mode === 'survival' ? 6 : 0) }
  get members() { return [...this.players.values()].filter(p => !p.spectator) }
  get competitors() { return this.members.filter(p => p.id !== this.dealer) }
  get available() { return this.competitors.filter(p => p.online && !this.exhausted(p)) }
  exhausted(p) { return this.limit > 0 && p.history.length >= this.limit }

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
      check(others.length - this.members.length < 32, 'roomFull')
    } else {
      check(!['playing', 'paused'].includes(this.phase) || this.settings.lateJoin, 'inProgress')
      check(this.members.length < this.settings.maxPlayers, 'roomFull')
    }
    const p = {
      id, name, avatar: null, online: true, spectator, ready: false, order: ++this.sequence,
      wins: 0, points: 0, games: 0, totalGuesses: 0, fastestSolve: null, lastReactionAt: null
    }
    resetPlayer(p)
    this.players.set(id, p)
    if (!spectator && !this.host) this.host = id
    if (!spectator && !this.chosen && this.phase === 'lobby') this.chosen = id
    this.sync(Date.now())
    this.version++
  }

  disconnect(id) {
    const p = this.players.get(id)
    if (!p?.online) return
    p.online = p.ready = false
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
    if (this.reaction?.id === id) this.reaction = null
    if (id === this.host) this.host = (this.members.find(p => p.online) || this.members[0])?.id || null
    // A replacement may compete in the current game. Never promote them
    // to dealer (and hence expose the secret) until the lobby is open.
    if (id === this.chosen) this.chosen = this.phase === 'lobby' ? this.host : null
    const now = Date.now()
    if (this.phase === 'paused' && !this.competitors.length) this.finish(now)
    this.sync(now)
    this.version++
  }

  act(id, action) {
    this.tick()
    const p = this.players.get(id)
    check(p?.online && (!p.spectator || ['avatar', 'react'].includes(action?.type)), 'forbidden')
    check(action && typeof action === 'object')
    const admin = id === this.host || id === this.dealer
    const lobby = this.phase === 'lobby'
    const now = Date.now()
    switch (action.type) {
      case 'react':
        check(reactions.includes(action.emoji))
        check(p.lastReactionAt === null || now - p.lastReactionAt >= reactionCooldown, 'cooldown')
        p.lastReactionAt = now
        this.reaction = { id, emoji: action.emoji, at: now }
        break
      case 'avatar':
        check(Number.isInteger(action.avatar) && action.avatar >= 0 && action.avatar < 20)
        p.avatar = action.avatar
        break
      case 'ready':
        check(lobby && typeof action.ready === 'boolean')
        p.ready = action.ready
        break
      case 'settings': {
        check(admin && lobby, 'forbidden')
        const s = configure(this.settings, action.settings)
        check(s.maxPlayers >= this.members.length &&
          (s.spectators || this.players.size === this.members.length), 'badSettings')
        if (s.target !== this.settings.target && this.members.some(m => m.wins >= s.target)) {
          for (const m of this.members) m.wins = 0
        }
        this.settings = s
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
        check(admin && lobby, 'forbidden')
        check(this.members.some(m => m.id === action.id && m.online), 'notFound')
        this.chosen = action.id
        this.settings.auto = false
        break
      case 'start': {
        check(lobby && id === (this.dealer || this.host), 'forbidden')
        check(this.available.length, 'notEnough')
        if (this.settings.auto || action.secret === undefined || action.secret === '') {
          this.secret = generate(this.settings)
        } else {
          check(valid(action.secret, this.settings), 'badCode')
          this.secret = normalize(action.secret)
        }
        this.choices = gameChoices(this.settings, this.secret)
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
      case 'again':
        check(admin && this.phase === 'ended', 'forbidden')
        this.rotate()
        if (this.champions.length) for (const m of this.members) m.wins = 0
        this.game++
        this.resetGame()
        break
      default:
        throw new Error('invalid')
    }
    this.version++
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
    if (this.winners.length || this.competitors.every(m => this.exhausted(m))) this.finish(now)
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

  finish(now) {
    this.reveal()
    // Commit the session aggregates only once the game has ended. A pending
    // round winner's solve time stops at submission, before any reveal delay.
    for (const p of this.competitors) {
      if (!p.played) continue
      p.games++
      p.totalGuesses += p.history.length
      const last = p.history.at(-1)
      if (last?.winning) p.fastestSolve = Math.min(p.fastestSolve ?? Infinity, last.elapsed)
    }
    for (const id of this.winners) {
      const p = this.players.get(id)
      p.points++
      if (++p.wins >= this.settings.target) this.champions.push(id)
    }
    if (this.phase !== 'paused') this.stoppedAt = now
    this.phase = 'ended'
    this.countingDown = false
    this.choices = ''
    this.gameEnd = this.roundEnd = 0
    this.turn = null
  }

  startClock(now) {
    // A turn may be reassigned before GO if a device disconnects.
    this.roundEnd = this.settings.roundTime ? Math.max(this.startedAt, now) + this.settings.roundTime * 1000 : 0
  }

  newRound(now) {
    this.reveal()
    if (this.winners.length || this.competitors.every(p => this.exhausted(p))) return this.finish(now)
    this.round++
    this.startClock(now)
  }

  advance(now) {
    const active = this.available
    let next = active.find(p => p.order > this.turnOrder)
    if (!next && active.length) {
      next = active[0]
      this.round++
    }
    this.turn = next?.id || null
    if (next) {
      this.step++
      this.turnOrder = next.order
      this.startClock(now)
    } else {
      this.roundEnd = 0
    }
  }

  // A dropped device must not stall others waiting for a turn or a reveal.
  sync(now) {
    if (this.phase !== 'playing') return
    if (!this.countingDown) {
      for (const p of this.competitors) if (p.online) p.played = true
    }
    if (this.competitors.every(m => this.exhausted(m))) return this.finish(now)
    if (this.settings.mode === 'round' && this.competitors.some(p => p.pending) &&
        this.available.every(p => p.pending)) this.newRound(now)
    if (this.settings.mode === 'turn' && !this.available.some(p => p.id === this.turn)) this.advance(now)
  }

  shiftTimers(delta) {
    this.startedAt += delta
    if (this.gameEnd) this.gameEnd += delta
    if (this.roundEnd) this.roundEnd += delta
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
      }
    }
    if (this.phase === 'lobby' && absent(this.dealer) && this.players.get(this.host)?.online) {
      this.chosen = this.host
      this.version++
    }
    if (this.phase === 'playing') {
      if (this.countingDown && now >= this.startedAt) {
        this.countingDown = false
        this.sync(now)
        this.version++
      }
      if (this.gameEnd && now >= this.gameEnd) {
        this.finish(this.gameEnd)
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
    const ended = this.phase === 'ended'
    const full = id === this.dealer || ended
    const showAllHistory = id === this.dealer || this.settings.visibility === 'public' ||
      (ended && this.settings.revealHistory)
    const hidden = !full && this.settings.visibility === 'private'
    const compare = (a, b) => {
      const wonA = this.winners.includes(a.id), wonB = this.winners.includes(b.id)
      if (wonA || wonB) return Number(wonB) - Number(wonA)
      return (b.best ?? -1) - (a.best ?? -1) || a.history.length - b.history.length
    }
    const sorted = this.competitors.filter(p => !ended || p.played).sort((a, b) =>
      compare(a, b) || (a.history.at(-1)?.order || 0) - (b.history.at(-1)?.order || 0))
    const ranks = new Map(), podium = []
    let place = 0
    sorted.forEach((p, index) => {
      if (!index || compare(p, sorted[index - 1])) place = index + 1
      ranks.set(p.id, place)
      if (ended && place <= 3 && p.history.length) podium.push(p.id)
    })
    const players = [...this.players.values()].map(p => {
      const own = id === p.id
      const visible = own || !hidden
      const history = []
      if (own || showAllHistory || ended) {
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
      return {
        id: p.id, name: p.name, avatar: p.avatar, online: p.online, spectator: p.spectator, ready: p.ready,
        points: p.points, wins: p.wins, rank: hidden || !rank ? null : rank,
        games: p.games, averageGuesses: p.games ? p.totalGuesses / p.games : null, fastestSolve: p.fastestSolve,
        attempts: visible ? p.history.length + Number(!!p.pending) : null,
        best: visible ? p.best : null,
        latest: visible ? p.history.at(-1)?.score ?? null : null,
        eliminated: visible && this.exhausted(p) && !this.winners.includes(p.id),
        submitted: !!p.pending, history,
        nextGuess: own && p.nextGuess ? p.nextGuess + extra : 0,
        canGuess: own && !!rank && p.online && this.phase === 'playing' && !this.countingDown && !this.exhausted(p) &&
          !p.pending && (!this.turn || p.id === this.turn)
      }
    })
    return {
      me: id, host: this.host, dealer: this.dealer, phase: this.phase,
      settings: { ...this.settings }, countingDown: this.countingDown,
      choices: this.countingDown ? '' : this.choices, locked: this.locked, now,
      reaction: this.reaction && now - this.reaction.at < reactionLifetime ? { ...this.reaction } : null,
      podium,
      startedAt: this.startedAt + extra,
      elapsed: this.phase === 'lobby' ? 0 : Math.max(0, (this.phase === 'playing' ? now : this.stoppedAt) - this.startedAt),
      gameEnd: this.gameEnd ? this.gameEnd + extra : 0, roundEnd: this.roundEnd ? this.roundEnd + extra : 0,
      game: this.game, round: this.round, step: this.step, turn: this.turn, limit: this.limit,
      secret: full ? this.secret : null, winners: [...this.winners], champions: [...this.champions], players
    }
  }
}
