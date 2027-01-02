// Server only. A shared challenge identifies a puzzle, never a player's attempt.
// Each private attempt has its own token and the same filtered view as a room.
import { alphabet, Game, generate, normalize, valid } from './game.js';
import { avatarCount } from './assets/avatars.js';
import { blitzDuration, blitzSettings } from './assets/blitz.js';

const DAY = 86_400_000;
const athens = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Athens' });
const pools = ['numbers', 'animals', 'greek', 'colors', 'english', 'mixed'];
const uuid = value => typeof value === 'string' &&
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(value);
const seat = 'solo';

function check(condition, reason = 'invalid') {
  if (!condition) throw Error(reason);
}

// The same compare-and-set contract as roomStore when running locally without Redis.
function memoryStore() {
  const values = new Map();
  return {
    load(key) {
      const row = values.get(key);
      if (row && row.expires <= Date.now()) values.delete(key);
      return structuredClone(values.get(key));
    },
    save(key, revision, snapshot) {
      if (values.get(key)?.revision !== revision) return null;
      if (!revision && values.size >= 4096) {
        for (const [k, item] of values) if (item.expires <= Date.now()) values.delete(k);
        check(values.size < 4096, 'busy');
      }
      const next = crypto.randomUUID();
      values.set(key, { ...structuredClone(snapshot), revision: next });
      return next;
    },
  };
}

function newGame(settings, attempts) {
  const game = new Game();
  game.join(seat, 'Solo');
  const { pool, difficulty, repeats, length } = settings;
  // Never accept client-controlled roles, timers, visibility or extra players.
  const rules = { pool, difficulty, repeats, length, attempts,
    auto: true, mode: 'free', target: 1, visibility: 'private', duplicates: false };
  if (pool === 'custom') rules.custom = settings.custom;
  game.act(seat, { type: 'settings', settings: rules });
  game.act(seat, { type: 'start' });
  return game;
}

function friendPuzzle({ secret, settings, choices, target }) {
  check(settings && Number.isInteger(target) && target >= 1 && target <= 999);
  const game = newGame(settings, target);
  check(typeof secret === 'string' && secret === normalize(secret) && valid(secret, game.settings), 'badCode');
  const pool = alphabet(game.settings);
  const extras = { easy: 0, medium: 2, hard: 5, expert: Infinity }[game.settings.difficulty];
  // Verify the exact keyboard from the completed game, including its decoys.
  check(typeof choices === 'string' && choices === [...pool].filter(c => choices.includes(c)).join('') &&
    choices.length === Math.min(pool.length, new Set(secret).size + extras) &&
    valid(secret, game.settings, choices), 'badCode');
  return { secret, choices, settings: game.settings, target, expires: Date.now() + 7 * DAY };
}

function dailyPuzzle(id) {
  const start = Date.parse(id);
  const pool = pools[(start / DAY) % pools.length];
  const game = newGame({ pool, difficulty: 'easy', repeats: false, length: 4 }, 10);
  // Start switches days at Athens midnight. Existing attempts can finish
  // until UTC midnight, two or three hours later depending on daylight saving.
  return { secret: game.secret, choices: game.choices, settings: game.settings,
    target: null, expires: start + DAY };
}

function blitzVault(index, secret) {
  const game = newGame(blitzSettings(index), 0);
  game.secret = secret;
  game.choices = [...alphabet(game.settings)].filter(c => secret.includes(c)).join('');
  return game;
}

export function createChallenges(store) {
  const db = store || memoryStore();
  const load = async key => {
    const row = await db.load(key);
    return row && row.expires > Date.now() ? row : null;
  };
  const save = (key, value, revision) => {
    const ttl = value.expires - Date.now();
    check(ttl > 0, 'expired');
    return db.save(key, revision, value, ttl);
  };

  // Keep the invitation's sequence immutable except for appending more codes
  // once somebody clears its last vault. A CAS race always uses the same tail.
  // A small lookahead keeps most guesses to a run lookup and one guarded write.
  const batchSize = 16;
  async function nextBlitzBatch(key, index) {
    let invitation = await load(key);
    check(invitation, 'expired');
    if (index === invitation.codes.length) {
      const { revision, codes, target, expires } = invitation;
      const extra = Array.from({ length: batchSize }, (_, i) => generate(blitzSettings(index + i)));
      const extended = { codes: [...codes, ...extra], target, expires };
      invitation = await save(key, extended, revision) ? extended : await load(key);
      check(invitation && invitation.codes.length > index, 'expired');
    }
    return invitation.codes.slice(index, index + batchSize);
  }

  async function blitz({ action, id, token, codes, attempt, guess }) {
    const received = Date.now();
    if (action === 'blitzCreate') {
      check(Array.isArray(codes) && codes.length >= 1 && codes.length <= 201);
      for (const [index, code] of codes.entries()) {
        check(typeof code === 'string' && code === normalize(code) && valid(code, blitzSettings(index)), 'badCode');
      }
      id = crypto.randomUUID();
      const target = codes.length - 1; // The final vault was still open at the buzzer.
      check(await save('solo:blitz:' + id, { codes, target, expires: received + 7 * DAY }), 'busy');
      return { id, target };
    }
    check(uuid(id));
    const key = 'solo:blitz:' + id;
    const fresh = action === 'blitzStart' && token === undefined;
    if (fresh) token = crypto.randomUUID();
    check(action === 'blitzInfo' || uuid(token));
    if (action === 'blitzInfo') {
      const invitation = await load(key);
      check(invitation, 'expired');
      return { id, target: invitation.target };
    }
    const runKey = 'solo:blitzRun:' + token;
    const respond = (run, game) => {
      const remaining = game.phase === 'ended' ? 0 : Math.max(0, Math.min(blitzDuration, run.deadline - Date.now()));
      // The final storage write can straddle the deadline.
      if (!remaining && game.phase === 'playing') game.act(seat, { type: 'end' });
      return { kind: 'blitz', id, token, target: run.target, score: run.score,
        attempts: run.attempts, remaining, early: run.early, view: game.view(seat) };
    };
    const persist = ({ revision, ...run }, game) => save(runKey, {
      ...run, game: { ...game, players: [...game.players] },
    }, revision);

    if (fresh) {
      const invitation = await load(key);
      check(invitation, 'expired');
      const { target, expires } = invitation;
      const game = blitzVault(0, invitation.codes[0]);
      const run = { id, target, expires, score: 0, attempts: 0, early: false,
        deadline: Date.now() + blitzDuration, next: invitation.codes.slice(1, batchSize) };
      check(await persist(run, game), 'busy');
      return respond(run, game);
    }

    // Concurrent tabs may submit the same attempt, or finish while a guess
    // is in flight. A losing writer rechecks the committed attempt and phase.
    for (let retry = 0; retry < 4; retry++) {
      const run = await load(runKey);
      check(run && run.id === id, 'expired');
      let game = Object.assign(new Game(), run.game, { players: new Map(run.game.players) });
      if (game.phase === 'ended') return respond(run, game);
      const inTime = received < run.deadline;
      if (inTime && action === 'blitzGuess') {
        check(Number.isSafeInteger(attempt) && attempt >= 0 && attempt <= run.attempts);
        if (attempt < run.attempts) return respond(run, game);
        check(typeof guess === 'string' && guess.length <= 128, 'badCode');
        game.act(seat, { type: 'guess', guess });
        run.attempts++;
        if (game.winners.length) {
          run.score++;
          if (!run.next.length) run.next = await nextBlitzBatch(key, run.score);
          game = blitzVault(run.score, run.next.shift());
        }
      } else if (action === 'blitzEnd' || !inTime) {
        run.early = inTime;
        game.act(seat, { type: 'end' });
      } else return respond(run, game);
      if (await persist(run, game)) return respond(run, game);
    }
    throw Error('busy');
  }

  // The reusable invitation contains no player data. Its roster lives only as
  // long as today's puzzle. A score always comes from a verified daily run,
  // even when a player finishes in a separate tab or before opening the link.
  async function board({action, token, id, name, avatar}) {
    check(uuid(token));
    const now = Date.now(), day = athens.format(now);
    const run = await load('solo:run:' + token);
    check(run && run.kind === 'daily' && run.id === day, 'newDay');
    const create = action === 'boardCreate';
    const joining = create || action === 'boardJoin';
    if (joining) {
      check(typeof name === 'string' && !/[\p{C}]/u.test(name));
      name = name.normalize().trim().replace(/\s+/gu, ' ');
      check(name && [...name].length <= 20 && Number.isInteger(avatar) && avatar >= 0 && avatar < avatarCount);
    }
    if (create) id = crypto.randomUUID();
    check(uuid(id));
    const key = 'solo:board:' + id;
    const invitation = create ? null : await load(key);
    check(create || invitation, 'expired');
    if (create || (joining && invitation.day !== day)) {
      const saved = await save(key, {day, expires:now + 30 * DAY}, invitation?.revision);
      check(saved || (!create && (await load(key))?.day === day), 'busy');
    }
    const roster = key + ':' + day;
    for (let retry = 0; retry <= 32; retry++) {
      const row = await load(roster);
      const members = row?.members ?? [];
      const index = members.findIndex(person => person.token === token);
      if (joining && index < 0) {
        check(members.length < 32, 'full');
        check(!members.some(person => person.name.toUpperCase() === name.toUpperCase()), 'nameTaken');
        members.push({name, avatar, token});
      } else if (action === 'boardLeave' && index >= 0) members.splice(index, 1);
      else return standings(id, day, members, token);
      if (await save(roster, {members, expires:run.expires}, row?.revision)) {
        return standings(id, day, members, token);
      }
    }
    throw Error('busy');
  }

  async function standings(id, day, members, token) {
    const joined = members.some(person => person.token === token);
    const result = {id, day, joined, count:members.length, entries:[]};
    if (!joined) return result;
    const keys = members.map(person => 'solo:run:' + person.token);
    const runs = db.loadMany ? await db.loadMany(keys) : await Promise.all(keys.map(load));
    for (const [i, person] of members.entries()) {
      const run = runs[i];
      if (run?.kind !== 'daily' || run.id !== day || run.expires <= Date.now()) continue;
      const {game} = run;
      const state = game.phase !== 'ended' ? 'playing' : game.winners.includes(seat) ? 'won' : 'lost';
      const attempts = state === 'playing' ? null : game.players[0][1].history.length;
      result.entries.push({name:person.name, avatar:person.avatar, me:person.token === token, state, attempts});
    }
    return result;
  }

  return async message => {
    const { action, kind, attempt, guess } = message || {};
    if (['blitzCreate', 'blitzInfo', 'blitzStart', 'blitzGuess', 'blitzEnd'].includes(action)) return blitz(message);
    if (['boardCreate','boardJoin','board','boardLeave'].includes(action)) return board(message);
    let { token, id } = message || {};
    if (action === 'create') {
      const puzzle = friendPuzzle(message);
      id = crypto.randomUUID();
      check(await save('solo:friend:' + id, puzzle), 'busy');
      return { id };
    }
    check(['start', 'guess', 'end'].includes(action) && ['daily', 'friend'].includes(kind));
    if (kind === 'daily' && action === 'start') id = athens.format(Date.now());
    check(kind === 'daily' ? typeof id === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(id) : uuid(id));
    check(action === 'start' && !token || uuid(token));

    const runKey = () => 'solo:run:' + token;
    const run = token && await load(runKey());
    const respond = (game, target) => ({ kind, id, token, target, view: game.view(seat) });
    const restore = saved => Object.assign(new Game(), saved.game, { players: new Map(saved.game.players) });
    const persist = (game, target, expires, revision) => save(runKey(), {
      kind, id, target, expires, game: { ...game, players: [...game.players] },
    }, revision);

    if (action === 'start' && (!token || (kind === 'daily' && (!run || run.id !== id)))) {
      const key = 'solo:' + kind + ':' + id;
      let puzzle = await load(key);
      if (!puzzle && kind === 'daily') {
        const candidate = dailyPuzzle(id);
        // SET NX across all instances prevents two simultaneous first visitors
        // from receiving different puzzles during an overlapping deploy.
        puzzle = await save(key, candidate) ? candidate : await load(key);
      }
      check(puzzle, 'expired');
      const game = newGame(puzzle.settings, puzzle.settings.attempts);
      game.secret = puzzle.secret;
      game.choices = puzzle.choices;
      token = crypto.randomUUID();
      check(await persist(game, puzzle.target, puzzle.expires), 'busy');
      return respond(game, puzzle.target);
    }

    check(run && run.kind === kind && run.id === id, 'expired');
    const game = restore(run);
    if (action === 'start' || game.phase === 'ended') return respond(game, run.target);
    if (action === 'guess') {
      const count = game.players.get(seat).history.length;
      check(Number.isInteger(attempt) && attempt >= 0 && attempt <= count);
      if (attempt < count) return respond(game, run.target);
      check(typeof guess === 'string' && guess.length <= 128, 'badCode');
      game.act(seat, { type: 'guess', guess });
    } else game.act(seat, { type: 'end' });
    if (await persist(game, run.target, run.expires, run.revision)) return respond(game, run.target);
    // A second tab or retried POST raced this one. Return the committed state.
    const committed = await load(runKey());
    check(committed, 'expired');
    return respond(restore(committed), committed.target);
  };
}
