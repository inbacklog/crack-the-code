// Server only. A shared challenge identifies a puzzle, never a player's attempt.
// Each private attempt has its own token and the same filtered view as a room.
import { alphabet, Game, normalize, valid } from './game.js';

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

  return async message => {
    const { action, kind, attempt, guess } = message || {};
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
