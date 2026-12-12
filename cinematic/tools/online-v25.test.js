import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';

const load = name => readFile(new URL('../../' + name, import.meta.url), 'utf8');
const sources = await Promise.all(['game-rules.js', 'notebook-model.js', 'computer-player.js', 'solo-engine.js', 'online-game.js'].map(load));
const engine = vm.runInNewContext(sources.join('\n') + '\nMidnightOnline;');
const categories = Array.from({ length: 5 }, () => ['A', 'B', 'C', 'D', 'E']);
const rules = { actions: categories.map((_, index) => String(index)), shuffle: items => items, now: () => 6000 };
const plain = value => JSON.parse(JSON.stringify(value));

function lobby(aiCount = 0) {
  return {
    version: 25, host: 'a', seats: [null, 'b'], admitted: { a: true, b: true },
    profiles: { a: { name: 'A', avatar: 2, ready: true }, b: { name: 'B', avatar: 3, ready: true } },
    presence: { a: { session: true }, b: { session: true } },
    options: { aiCount, difficulty: 'hard' }, public: { phase: 'lobby' }
  };
}

function request(room, type, value = 0, id = 'request-' + room.public.revision) {
  const { active, revision } = room.public;
  room.requests = { [active]: { id, revision, type, value } };
  assert(engine.process(room, rules));
  return room.private[active].receipt;
}

test('Ready presence and distinct explicit characters are required to start', () => {
  const room = lobby(3);
  room.profiles.b.ready = false;
  assert.equal(engine.start(room, categories, rules.shuffle), undefined);
  room.profiles.b.ready = true;
  delete room.presence.b;
  assert.equal(engine.start(room, categories, rules.shuffle), undefined);
  room.presence.b = { session: true };
  room.profiles.b.avatar = 2;
  assert.equal(engine.start(room, categories, rules.shuffle), undefined);
  room.profiles.b.avatar = 3;
  assert.equal(engine.start(room, categories, rules.shuffle), true);
  assert.deepEqual(plain(room.public.order), ['a', 'b', 'bot-0', 'bot-1', 'bot-2']);
  assert.equal(new Set(room.public.avatars).size, 5);
});

test('Two-human games retain the previous deal, free moves and no telegram', () => {
  const room = lobby();
  engine.start(room, categories, rules.shuffle);
  assert.equal(room.secret.depot.length, 27);
  assert.equal(room.private.a.hand.length, 9);
  assert.equal(request(room, 'visit', 4, 'move').message, '');
  assert.equal(room.public.actions, 4);
  assert.deepEqual(plain(room.public.positions), [4, 0]);
  assert(request(room, 'visit', 3, 'move').message);
  assert.equal(room.public.positions[0], 4);
  for (let turn = 0; turn < 12; turn++) assert.equal(request(room, 'end').message, '');
  assert.equal(room.public.phase, 'guess');
});

test('A complete mixed case gives each bot a turn, isolates telegrams and emits public animation metadata', () => {
  const room = lobby(2);
  engine.start(room, categories, rules.shuffle);
  const known = plain(room.private.b.seen);
  assert.equal(request(room, 'visit', 2, 'a-visit').message, '');
  assert.equal(request(room, 'investigate', 0, 'a-investigate').message, '');
  assert.deepEqual(plain(room.private.b.seen), known);
  assert.equal(Object.keys(room.public.visuals.at(-1)).some(key => /card|source|guess/i.test(key)), false);
  assert(request(room, 'visit', 1, 'a-visit').message);
  assert.equal(room.public.positions[0], 2);
  const finalAccusations = new Set();
  const telegrams = new Set();
  const countedBots = new Set();
  let steps = 0;
  while (room.public.phase !== 'result') {
    const { phase, active, round, revision } = room.public;
    if (phase === 'telegram') telegrams.add(active);
    if (phase === 'guess') finalAccusations.add(active);
    if (active.startsWith('bot-')) {
      const turn = phase + ':' + round + ':' + active;
      assert(!countedBots.has(turn));
      countedBots.add(turn);
      assert(engine.runBot(room, categories, rules));
      assert.equal(room.public.revision, revision + 1);
    } else {
      const [type, value] = phase === 'telegram' ? ['telegram', '-----'] : phase === 'guess' ? ['accuse', '00000'] : ['end', 0];
      assert.equal(request(room, type, value).message, '');
    }
    assert(++steps <= 32);
    if (room.public.phase !== 'result') assert.equal(room.public.result, undefined);
  }
  assert.equal(room.public.result.scores.length, 4);
  assert.equal(telegrams.size, 4);
  assert.equal(finalAccusations.size, 4);
  assert.equal(countedBots.size, 16);
  assert(room.private['bot-1'].telegram);
  assert(room.private['bot-1'].journal);
  assert(room.public.visuals.length <= 16);
  assert(!JSON.stringify(room.public).includes('-----'));
  assert(!JSON.stringify(room.public).includes('notebookEvidence'));
});
