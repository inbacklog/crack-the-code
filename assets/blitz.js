import { Game } from '../game.js'

export const blitzDuration = 60_000
const pools = ['animals','colors','numbers','english','greek','mixed']

export function blitzSettings(index) {
  const pool = pools[index % pools.length]
  const length = index === 0 ? 2 : index < 4 ? 3 : 4
  return {
    auto:true, mode:'free', visibility:'private', target:1,
    difficulty:'easy', pool, length, repeats:false, duplicates:false,
  }
}

// All vaults in a run share one deadline. Use wall time to include sleep on
// mobile, and a monotonic timer so a clock correction cannot extend a run.
export class Blitz {
  constructor(name, avatar, now = Date.now, tick = () => performance.now()) {
    this.name = name
    this.avatar = avatar
    this.score = this.attempts = 0
    // Kept only in this offline run until the player chooses to invite a friend.
    this.codes = []
    this.game = this.nextVault()
    const start = now(), origin = tick()
    this.elapsed = () => Math.max(now() - start, tick() - origin)
    this.left = blitzDuration
  }

  nextVault() {
    const game = new Game()
    game.join('solo', this.name)
    game.act('solo', {type:'avatar', avatar:this.avatar})
    game.act('solo', {type:'settings', settings:blitzSettings(this.score)})
    game.act('solo', {type:'start'})
    this.codes.push(game.secret)
    return game
  }

  remaining() {
    this.left = Math.max(0, Math.min(this.left, blitzDuration - this.elapsed()))
    return this.left
  }

  guess(code) {
    // Check here too. A suspended tab may not have had its next timer tick.
    if (this.game.phase !== 'playing') return false
    if (!this.remaining()) {
      this.finish()
      return false
    }
    this.game.act('solo', {type:'guess', guess:code})
    this.attempts++
    if (!this.game.winners.length) return false
    this.score++
    this.game = this.nextVault()
    return true
  }

  finish() {
    if (this.game.phase !== 'playing') return
    this.early = this.remaining() > 0
    this.game.act('solo', {type:'end'})
  }
}
