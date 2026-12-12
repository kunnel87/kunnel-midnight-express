import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';

const load = name => readFile(new URL('../../' + name, import.meta.url), 'utf8');
const sources = await Promise.all(['game-rules.js', 'notebook-model.js', 'online-game.js', 'computer-player.js'].map(load));
const { rules, engine, computer } = vm.runInNewContext(sources.join('\n') +
  '\n({ rules: MidnightRules, engine: MidnightOnline, computer: MidnightComputer });');
const categories = Array.from({ length: 5 }, () => ['A', 'B', 'C', 'D', 'E']);
const plain = value => JSON.parse(JSON.stringify(value));
function randomizer(seed) {
  return items => {
    for (let i = items.length - 1; i > 0; i--) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      const j = Math.floor(seed / 2 ** 32 * (i + 1));
      [items[i], items[j]] = [items[j], items[i]];
    }
    return items;
  };
}

test('Cases vary and 45 unique cards are distributed evenly for each supported player count', () => {
  const cases = new Set();
  for (let count = 2; count <= 5; count++) {
    for (let seed = 1; seed <= 12; seed++) {
      const { solution, hands } = rules.deal(categories, count, randomizer(seed));
      const cards = hands.flat();
      const names = new Set(cards.map(card => card.join(':')));
      cases.add(solution.join(''));
      assert.equal(cards.length, 45);
      assert.equal(names.size, 45);
      assert(Math.max(...hands.map(hand => hand.length)) - Math.min(...hands.map(hand => hand.length)) <= 1);
      for (let category = 0; category < 5; category++) {
        for (let value = 0; value < 5; value++) {
          assert(names.has([category, value, 0].join(':')));
          assert.equal(names.has([category, value, 1].join(':')), solution[category] !== value);
        }
      }
    }
  }
  assert(cases.size > 1);
});

function start() {
  const room = { host: 'a', seats: [null, 'b', 'c', 'd', 'e'], public: { phase: 'lobby' } };
  const ids = ['a', 'b', 'c', 'd', 'e'];
  let time = 6000;
  let request = 0;
  engine.start(room, categories, randomizer(42));
  assert.deepEqual(plain(room.public.order), ids);
  const options = { shuffle: randomizer(77), now: () => time, actions: ['Salon', 'Waffen', 'Motive', 'Orte', 'Uhren'] };
  return {
    room, ids, tick: milliseconds => { time += milliseconds; },
    act(type, value = 0, uid = room.public.active, revision = room.public.revision) {
      room.requests = { [uid]: { id: String(++request), type, value, revision } };
      engine.process(room, options);
      return room.private[uid].receipt.message;
    }
  };
}

test('A complete five-player case uses all action types, six budgets and private accusations', () => {
  const { room, ids, tick, act } = start();
  const game = room.public;
  assert.equal(game.actions, 4);
  assert(act('visit', -1));
  assert(act('investigate', 0, 'b'));
  assert(act('neighbor', 0, 'a', -1));
  assert.equal(act('visit', 2), '');
  assert.equal(game.actions, 4);
  assert.equal(room.private.a.room, 2);
  assert.equal(act('investigate'), '');
  assert.equal(game.actions, 3);
  assert(room.private.a.evidence.cards.every(card => card[0] === 2));
  assert(act('investigate'));
  assert.equal(act('neighbor'), '');
  assert.equal(game.actions, 2);
  assert(room.private.a.evidence.cards.length <= 1);
  assert(room.private.a.evidence.sources.every(source => source === 1));
  const offer = plain(room.private.a.hand[0]);
  const cardsBefore = room.private.b.hand.map(card => card.join(':'));
  assert(act('trade', 23));
  assert.equal(act('trade', 0), '');
  assert(room.private.b.hand.some(card => card.join(':') === offer.join(':')));
  assert(cardsBefore.includes(room.private.a.hand[0].join(':')));
  assert.equal(game.actions, 0);
  assert(act('clock'));
  assert.equal(act('end'), '');
  assert.equal(act('clock'), '');
  const challenge = room.private.b.challenge;
  assert(challenge.every(card => card[0] === 4));
  assert(act('end'));
  assert(act('clockAnswer', challenge[0][1]));
  tick(rules.clockDisplayTime);
  assert(act('clockAnswer', 5));
  assert.equal(act('clockAnswer', challenge[0][1]), '');
  assert.equal(room.private.b.challenge, undefined);
  assert.equal(room.private.b.evidence.type, 'clock');
  assert(act('clock'));
  assert.equal(act('end'), '');
  assert.equal(game.active, 'c');
  for (let round = 1; round <= 6; round++) {
    for (const [index, player] of ids.entries()) {
      if (round === 1 && index < 2) continue;
      assert.equal(game.round, round);
      assert.equal(game.active, player);
      assert.equal(game.actions, [4, 5, 4, 5, 4, 4][round - 1]);
      assert.equal(act('end'), '');
    }
  }
  assert.equal(game.phase, 'guess');
  assert.equal(game.round, 6);
  assert.equal(game.actions, 0);
  assert.equal(game.active, 'a');
  assert(act('end'));
  assert(act('accuse', '99999'));
  assert(act('accuse', '00000', 'b'));
  const correct = room.secret.solution.join('');
  const wrong = room.secret.solution.map(option => (option + 1) % 5).join('');
  for (const [index, uid] of ids.entries()) {
    assert.equal(game.active, uid);
    assert.equal(game.result, undefined);
    assert.equal(game.solution, undefined);
    assert.equal(act('accuse', index < 2 ? correct : wrong), '');
  }
  assert.equal(game.phase, 'result');
  assert.deepEqual(plain(game.result.scores), [5, 5, 0, 0, 0]);
  assert.deepEqual(plain(game.result.solution), plain(room.secret.solution));
  assert.equal(game.active, undefined);
  assert(act('accuse', correct, 'a'));
});


test('Each wagon applies its costs, limits and once-per-turn investigation methods', () => {
  const identity = items => items;
  for (const [room, [cost, limit]] of [[1, 1], [2, 2], [1, 1], [2, 2], [2, 3]].entries()) {
    const owner = { hand: Array.from({ length: 5 }, (_, value) => [room, value, 0]) };
    assert.equal(rules.investigation('investigate', room, cost - 1, () => false), null);
    const plan = rules.investigation('investigate', room, cost, () => false);
    assert.deepEqual(plain(plan), { category: room, method: 0, cost, clock: room === 4, neighbor: false, limit });
    const used = (category, method) => category === room && method === 0;
    assert.equal(rules.investigation('investigate', room, cost, used), null);
    const next = rules.investigation('neighbor', room, 1, used);
    assert.equal(next.cost, 1);
    assert.equal(next.limit, 1);
    assert.equal(rules.investigate([owner], room, limit, identity).length, limit);
    assert.equal(rules.investigate([owner], (room + 1) % 5, limit, identity).length, 0);
  }
  assert.equal(rules.investigation('investigate', 5, 6, () => false), null);
  assert.equal(rules.investigation('unknown', 0, 6, () => false), null);
});

test('Clock answers reject premature and invalid choices, then return only matching copies', () => {
  const cards = [[4, 1, 0], [4, 1, 1], [4, 2, 0]];
  assert.equal(rules.clockAnswer(cards, 1, 500, 499), null);
  assert.equal(rules.clockAnswer(cards, 5, 500, 500), null);
  assert.deepEqual(plain(rules.clockAnswer(cards, 1, 500, 500)), cards.slice(0, 2));
  assert.deepEqual(plain(rules.clockAnswer(cards, 3, 500, 501)), []);
});

test('The computer planner uses its own observations, respects available options and does not mutate knowledge', () => {
  const identity = items => items;
  const seen = [[0, 0, 0], [0, 0, 0], [1, 0, 0], [1, 0, 1]];
  const snapshot = plain(seen);
  assert.deepEqual(plain(computer.accusation(categories, seen, identity)), [0, 1, 0, 0, 0]);
  const state = { room: 0, hand: [], observations: seen, remaining: 1, used: [] };
  assert.equal(computer.choose(categories, state, 'normal', identity).room, 0);
  state.used = ['0:0', '0:1'];
  assert.equal(computer.choose(categories, state, 'normal', identity).room, 2);
  state.used = [0, 1, 2, 3, 4].flatMap(room => [room + ':0', room + ':1']);
  assert.equal(computer.choose(categories, state, 'normal', identity), undefined);
  assert.deepEqual(seen, snapshot);
});

test('New two-player rooms keep 27 cards private and sample both sources without moving cards', () => {
  const identity = items => items;
  const room = { host: 'a', seats: [null, 'b'], public: { phase: 'lobby' } };
  engine.start(room, categories, items => {
    if (items.length === 45) [items[16], items[18]] = [items[18], items[16]];
    return items;
  });
  const { secret, public: game, private: players } = room;
  assert.equal(game.hasDepot, true);
  assert.equal(players.a.hand.length, 9);
  assert.equal(players.b.hand.length, 9);
  assert.equal(secret.depot.length, 27);
  const all = [...players.a.hand, ...players.b.hand, ...secret.depot];
  assert.equal(new Set(all.map(card => card.join(':'))).size, 45);
  assert.equal(game.depot, undefined);
  assert.equal(players.a.depot, undefined);
  assert.equal(players.b.depot, undefined);

  const snapshot = plain(all);
  const act = (type, value = 0) => {
    room.requests = { a: { id: String(game.revision), type, value, revision: game.revision } };
    engine.process(room, { shuffle: identity, actions: categories });
    assert.equal(players.a.receipt.message, '');
  };
  act('visit', 1);
  act('neighbor');
  assert.equal(game.actions, 3);
  assert.deepEqual(plain(players.a.evidence.sources), [1, -1]);
  assert(players.a.evidence.cards.every(card => card[0] === 1));
  assert.equal(players.b.evidence, undefined);
  assert.deepEqual(plain([...players.a.hand, ...players.b.hand, ...secret.depot]), snapshot);

  act('clock');
  assert(players.a.challenge.every(card => secret.depot.includes(card)));
  assert.equal(game.challenge, undefined);
});

test('Two-player games without a reserve keep their original deal and single neighbor', () => {
  const identity = items => items;
  const { hands, depot } = rules.deal(categories, 2, identity);
  assert.deepEqual(plain(hands.map(hand => hand.length)), [23, 22]);
  assert.equal(depot.length, 0);
  const neighbor = { hand: hands[1] };
  const plan = rules.investigation('neighbor', 0, 4, () => false);
  assert.equal(rules.collectEvidence([neighbor], neighbor, null, plan, identity).length, 1);
});

test('Computer clock evidence records one time and hard mode can prioritize new copies', () => {
  const identity = items => items;
  const sampled = [[4, 0, 0], [4, 2, 0], [4, 2, 1]];
  assert.deepEqual(plain(computer.clockEvidence(sampled, [], 'normal', identity)), [[4, 0, 0]]);
  assert.deepEqual(plain(computer.clockEvidence(sampled, [sampled[0]], 'hard', identity)), sampled.slice(1));
  assert.deepEqual(plain(computer.clockEvidence([], [], 'hard', identity)), []);
});
