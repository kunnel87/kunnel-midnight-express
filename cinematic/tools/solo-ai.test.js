import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';

const sources = await Promise.all(['game-rules.js', 'notebook-model.js', 'computer-player.js', 'solo-engine.js'].map(file =>
  readFile(new URL('../../' + file, import.meta.url), 'utf8')));
const { rules, computer, solo } = vm.runInNewContext(sources.join('\n') +
  '\n({rules: MidnightRules, computer: MidnightComputer, solo: MidnightSolo})');
const categories = Array.from({ length: 5 }, () => ['A', 'B', 'C', 'D', 'E']);
const plain = data => JSON.parse(JSON.stringify(data));
const identity = items => items;

function shuffled(seed) {
  return items => {
    for (let i = items.length - 1; i > 0; i--) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      const j = Math.floor(seed / 2 ** 32 * (i + 1));
      [items[i], items[j]] = [items[j], items[i]];
    }
    return items;
  };
}

function newCase(count, difficulty, shuffle) {
  const { solution, hands } = rules.deal(categories, count, shuffle);
  const players = hands.map((hand, seat) => ({ name: 'Seat ' + seat, hand, room: 0, seen: [...hand] }));
  return { players, solution, avatar: 0, difficulty, phase: 'play', log: [], round: 1, turn: 0, actions: 4 };
}

test('All three difficulties complete a full case with 3, 4 and 5 seats', () => {
  for (const [index, difficulty] of ['easy', 'normal', 'hard'].entries()) {
    for (const count of [3, 4, 5]) {
      const shuffle = shuffled(25 + index * 10 + count);
      const game = newCase(count, difficulty, shuffle);
      let turns = 0;
      while (game.phase === 'play') {
        const round = game.round;
        if (game.turn > 0) {
          const actions = solo.playTurn(game, categories, shuffle);
          assert(actions.length <= 6, 'The turn must stop after the finite action menu is exhausted');
          assert(game.actions >= 0);
          for (const action of actions) {
            assert.deepEqual(Object.keys(action).sort(), ['from', 'room', 'seat', 'type']);
          }
        }
        Object.assign(game, rules.advance(game.round, game.turn, count));
        if (game.round !== round) {
          solo.arrive(game, categories, shuffle);
          if (game.round === 3) assert(game.players.every(player => player.journal[3].length === 2));
          if (game.round === 6) {
            assert.equal(game.telegramPending, true);
            assert.equal(game.players[0].telegram, undefined);
            assert(game.players.slice(1).every(player => player.telegram.length === 5));
            game.players[0].telegram = [null, null, null, null, null];
            game.telegramPending = false;
          }
        }
        assert(++turns <= 6 * count);
      }
      assert.equal(turns, 6 * count);
      for (const player of game.players) {
        const odds = computer.probabilities(categories, player.seen);
        for (const [category, solution] of game.solution.entries()) assert(odds[category][solution] > 0);
        player.guess = computer.accusation(categories, player.seen, shuffle);
        assert.equal(player.guess.length, 5);
      }
      assert.equal(solo.ranking(game.players, game.solution).length, count);
    }
  }
});

test('The planner receives only detached public turn state and the active player’s knowledge', () => {
  const game = newCase(3, 'hard', shuffled(51));
  Object.defineProperty(game, 'solution', { get() { throw new Error('Secret case was read'); } });
  game.turn = 1;
  const before = plain(game.players.map(player => player.hand));
  const seen = plain(game.players[1].seen);
  let calls = 0;
  solo.playTurn(game, categories, identity, {
    choose(options, state) {
      calls++;
      assert.deepEqual(Object.keys(state).sort(), ['hand', 'observations', 'remaining', 'room', 'round', 'specialty', 'used']);
      assert.deepEqual(plain(state.hand), before[1]);
      assert.deepEqual(plain(state.observations), seen);
      assert.equal(options.length, 5);
      state.hand[0][0] = 100;
      state.observations[0][0] = 100;
      options[0][0] = 'Modified';
      return { type: 'clock', room: -1 };
    }
  });
  assert.equal(calls, 1);
  assert.deepEqual(plain(game.players.map(player => player.hand)), before);
  assert.deepEqual(plain(game.players[1].seen), seen);
  assert.equal(categories[0][0], 'A');
});

test('The withheld B copy, rather than a repeated A sighting, determines exclusion', () => {
  const odds = computer.probabilities(categories, [[0, 0, 0], [0, 0, 0], [0, 1, 1]]);
  assert.deepEqual(plain(odds[0]), [.25, 0, .25, .25, .25]);
  assert.deepEqual(plain(odds[1]), [.2, .2, .2, .2, .2]);
});

test('Telegram breaks equal case scores without changing scoring in other modes', () => {
  const solution = [0, 0, 0, 0, 0];
  const base = { guess: [0, 1, 1, 1, 1] };
  const ranking = solo.ranking([
    { ...base, name: 'Two correct, one wrong', telegram: [0, 0, 1, null, null] },
    { ...base, name: 'One correct', telegram: [0, null, null, null, null] },
    { ...base, name: 'No telegram' }
  ], solution);
  assert.deepEqual(plain(ranking.map(player => player.name)), ['One correct', 'Two correct, one wrong', 'No telegram']);
  assert.equal(solo.compare({ score: 2, telegram: 0, incorrect: 0 }, { score: 2, telegram: 0, incorrect: 0 }), 0);
});

test('A specialist uses the bonus only on an ordinary action in their own category', () => {
  const player = {};
  const plan = rules.investigation('investigate', 2, 4, () => false);
  assert(solo.focus(player, 2, plan));
  assert.equal(solo.applyFocus(plan).limit, plan.limit + 1);
  assert.equal(solo.applyFocus(plan).cost, plan.cost);
  assert(!solo.focus(player, 0, plan));
  assert(!solo.focus(player, 2, rules.investigation('neighbor', 2, 4, () => false)));
  assert(!solo.focus({ focusUsed: true }, 2, plan));
});

test('A KI trade costs two and reveals only one card to each participant', () => {
  const game = newCase(3, 'hard', shuffled(55));
  game.turn = 1;
  game.actions = 2;
  const [unrelated, actor, neighbor] = game.players;
  const offered = plain(actor.hand[0]);
  const received = plain(neighbor.hand[0]);
  const unrelatedBefore = plain(unrelated);
  const replay = solo.playTurn(game, categories, identity, {
    choose(_options, state) {
      assert(!state.used.includes('trade'));
      return { type: 'trade', room: state.room, offer: 0 };
    }
  });
  assert.equal(game.actions, 0);
  assert.deepEqual(plain(actor.hand[0]), received);
  assert.deepEqual(plain(neighbor.hand[0]), offered);
  assert.deepEqual(plain(neighbor.journal[1]), [offered]);
  assert.deepEqual(plain(unrelated), unrelatedBefore);
  assert.deepEqual(plain(replay), [{ seat: 1, from: 0, room: 0, type: 'trade' }]);
});
