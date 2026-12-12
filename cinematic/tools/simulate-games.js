import { readFile } from 'node:fs/promises';
import { parseArgs } from 'node:util';
import assert from 'node:assert/strict';
import vm from 'node:vm';

const { values } = parseArgs({ options: {
  seed: { type: 'string', default: '27000' }, repeats: { type: 'string', default: '20' },
  planner: { type: 'string' }
} });
const seed = Number(values.seed);
const repeats = Number(values.repeats);
if (!Number.isSafeInteger(seed) || !Number.isSafeInteger(repeats) || repeats < 1) throw Error('Invalid seed or repeats');

const load = file => readFile(new URL('../../' + file, import.meta.url), 'utf8');
const sources = await Promise.all(['game-rules.js', 'notebook-model.js', 'solo-engine.js'].map(load));
const planner = values.planner ? await readFile(values.planner, 'utf8') : await load('computer-player.js');
const { rules, solo, computer } = vm.runInNewContext([...sources, planner,
  '({rules: MidnightRules, solo: MidnightSolo, computer: MidnightComputer})'].join('\n'));
const categories = Array.from({ length: 5 }, () => ['A', 'B', 'C', 'D', 'E']);
const difficulty = ['easy', 'normal', 'hard'];
const table = Object.fromEntries(difficulty.map(level => [level, { games: 0, seats: 0, points: 0, perfect: 0, used: 0, unused: 0 }]));
const characters = categories.map(() => ({ seats: 0, gamesWithFocus: 0, focusUsed: 0, points: 0, winShares: 0 }));
const counts = Object.fromEntries([2, 3, 4, 5].map(count => [count, { games: 0, seats: 0, points: 0, ties: 0 }]));
const actions = categories.map(() => ({ investigate: 0, neighbor: 0, clock: 0, trade: 0 }));
const mixed = Object.fromEntries(difficulty.map(level => [level, { seats: 0, points: 0, winShares: 0 }]));
const failures = [];
let games = 0, turns = 0, zeroActionTurns = 0, ties = 0, mixedGames = 0;

function rng(initial) {
  let state = initial >>> 0;
  return items => {
    for (let i = items.length - 1; i > 0; i--) {
      state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
      const j = Math.floor(state / 2 ** 32 * (i + 1));
      [items[i], items[j]] = [items[j], items[i]];
    }
    return items;
  };
}

function play(count, avatar, strategy, useMixed, gameSeed) {
  const shuffle = rng(gameSeed);
  const { solution, hands, depot } = rules.deal(categories, count, shuffle, { reserve: true });
  const players = hands.map(hand => ({ hand, seen: [...hand], room: 0 }));
  const schedule = players.map((_, seat) => useMixed ? difficulty[(seat + avatar + strategy) % 3] : difficulty[strategy]);
  const game = { players, depot, avatar, phase: 'play', turn: 0, round: 1, actions: rules.budget(1),
    specialties: count !== 2, log: [] };
  const expected = new Set([...hands.flat(), ...depot].map(card => card.join(':')));
  assert.equal(expected.size, 45, 'missing or duplicated cards at deal');
  for (const [category, value] of solution.entries()) {
    assert(expected.has([category, value, 0].join(':')));
    assert(!expected.has([category, value, 1].join(':')));
    for (const option of categories[category].keys()) {
      if (value !== option) assert(expected.has([category, option, 1].join(':')));
    }
  }
  let steps = 0;
  while (game.phase === 'play') {
    const round = game.round;
    game.difficulty = schedule[game.turn];
    assert.equal(game.actions, rules.budget(round));
    const moves = solo.playTurn(game, categories, shuffle);
    assert(moves.length <= 6, 'unbounded turn');
    assert(game.actions >= 0);
    for (const move of moves) actions[move.room][move.type]++;
    if (!moves.length) zeroActionTurns++;
    if (!useMixed) {
      table[game.difficulty].used += rules.budget(round) - game.actions;
      table[game.difficulty].unused += game.actions;
    }
    turns++;
    const remainingCards = [...players.flatMap(player => player.hand), ...depot];
    assert.equal(remainingCards.length, expected.size);
    assert.equal(new Set(remainingCards.map(card => card.join(':'))).size, expected.size);
    assert(remainingCards.every(card => expected.has(card.join(':'))));
    Object.assign(game, rules.advance(round, game.turn, count));
    if (game.round !== round && count > 2) solo.arrive(game, categories, shuffle);
    if (game.round !== round && game.round === 6 && count > 2) {
      players[0].telegram = computer.probabilities(categories, players[0].seen)
        .map(row => row.includes(1) ? row.indexOf(1) : null);
    }
    assert(++steps <= count * 6, 'unbounded journey');
  }
  assert.equal(steps, count * 6);
  assert.equal(game.phase, 'guess');
  for (const player of players) {
    const observations = solo.view(player, game.round, 0, []).observations;
    const odds = computer.probabilities(categories, observations);
    assert(odds.every((row, category) => row[solution[category]] > 0), 'true solution excluded');
    player.guess = computer.accusation(categories, observations, shuffle);
    assert(player.guess.every((value, category) => rules.isIndex(value, categories[category].length)));
  }
  const result = rules.resolveCase(players, solution, 0);
  assert.equal(result.scores.length, count);
  assert(result.winners.length >= 1);
  assert(result.winners.every(winner => result.scores[winner] === Math.max(...result.scores)));
  counts[count].games++;
  counts[count].seats += count;
  counts[count].points += result.scores.reduce((a, b) => a + b, 0);
  if (result.winners.length > 1) { counts[count].ties++; ties++; }
  if (useMixed) mixedGames++;
  else table[difficulty[strategy]].games++;
  players.forEach((player, seat) => {
    const win = result.winners.includes(seat) ? 1 / result.winners.length : 0;
    const points = result.scores[seat];
    if (useMixed) {
      const row = mixed[schedule[seat]];
      row.seats++; row.points += points; row.winShares += win;
    } else {
      const row = table[schedule[seat]];
      row.seats++; row.points += points; row.perfect += Number(points === 5);
    }
    const row = characters[(seat + avatar) % 5];
    row.seats++; row.points += points; row.winShares += win;
    row.gamesWithFocus += Number(game.specialties);
    row.focusUsed += Number(player.focusUsed === true);
  });
  games++;
}

for (const count of [2, 3, 4, 5]) {
  for (let avatar = 0; avatar < 5; avatar++) {
    for (const [strategy] of difficulty.entries()) {
      for (let trial = 0; trial < repeats; trial++) {
        const gameSeed = seed + ((count * 5 + avatar) * 3 + strategy) * 10000 + trial;
        try {
          play(count, avatar, strategy, false, gameSeed);
          if (trial % 4 === 0) play(count, avatar, strategy, true, gameSeed + 5000);
        } catch (error) {
          failures.push({ seed: gameSeed, count, avatar, strategy, message: error.message });
        }
      }
    }
  }
}
process.stdout.write(JSON.stringify({ seed, repeats, games, mixedGames, turns, zeroActionTurns,
  failedOrBlockedStates: failures.length, ties, difficulty: table, characters, byPlayerCount: counts,
  actionsByWagon: actions, mixed, failures }, null, 2) + '\n');
if (failures.length) process.exitCode = 1;
