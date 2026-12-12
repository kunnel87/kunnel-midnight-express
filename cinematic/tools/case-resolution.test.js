import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';

const files = ['game-rules.js', 'notebook-model.js', 'computer-player.js', 'solo-engine.js', 'online-game.js'];
const code = await Promise.all(files.map(file => readFile(new URL('../../' + file, import.meta.url), 'utf8')));
const { rules, online } = vm.runInNewContext(code.join('\n') + '\n({rules: MidnightRules, online: MidnightOnline})');
const plain = data => JSON.parse(JSON.stringify(data));
const categories = Array.from({ length: 5 }, () => ['A', 'B', 'C', 'D', 'E']);
const shuffle = list => list;
const solution = [0, 0, 0, 0, 0];

test('The score awards one per correct category and applies both telegram tiebreakers in order', () => {
  const tie = [0, 0, 0, 1, 1];
  const result = rules.resolveCase([
    { guess: tie, telegram: ['0', '0', '1', '-', '-'] },
    { guess: tie, telegram: ['0', '-', '-', '-', '-'] },
    { guess: tie, telegram: [0, null, null, null, null] },
    { guess: [0, 0, 1, 1, 1], telegram: [0, 0, 0, 0, 0] },
    { guess: tie, telegram: ['1', '-', '-', '-', '-'] }
  ], solution, 42);
  assert.deepEqual(plain(result.scores), [3, 3, 3, 2, 3]);
  assert.deepEqual(plain(result.winners), [1, 2]);
  assert.equal(result.entries[0].telegram, 1);
  assert.equal(result.entries[0].incorrect, 1);
  assert.equal(result.entries[4].telegram, -1);
  assert.equal(result.revealedAt, 42);
  assert.equal(result.entries[0].guess.length, 5);
  assert.equal(result.entries[0].hand, undefined);
});

test('Published results are withheld until the final accusation and a rematch invalidates old actions', () => {
  const room = {
    host: 'a', seats: [null, 'b'], admitted: { a: true, b: true }, version: 25,
    public: { phase: 'lobby' }, profiles: { a: { ready: true }, b: { ready: true } },
    presence: { a: { session: true }, b: { session: true } }, options: { aiCount: 0 }
  };
  assert(online.start(room, categories, shuffle));
  let requestNo = 0;
  function act(uid, type, value, revision = room.public.revision) {
    room.requests = { [uid]: { id: String(++requestNo), type, value, revision } };
    online.process(room, { shuffle, now: () => 12345 });
    return room.private[uid].receipt.message;
  }
  for (let turn = 0; turn < 12; turn++) assert.equal(act(room.public.active, 'end', 0), '');
  const revision = room.public.revision;
  assert.equal(room.public.phase, 'guess');
  assert(act('a', 'accuse', '0000'));
  assert.equal(room.private.a.guess, undefined);
  assert.equal(act('a', 'accuse', '00000'), '');
  assert.equal(room.public.result, undefined);
  assert.equal(room.public.solution, undefined);
  assert(act('a', 'accuse', '11111', revision));
  assert.deepEqual(plain(room.private.a.guess), solution);
  assert.equal(act('b', 'accuse', '00000'), '');
  const result = plain(room.public.result);
  assert.equal(result.revealedAt, 12345);
  assert.deepEqual(result.scores, [5, 5]);
  assert.deepEqual(result.winners, [0, 1]);
  assert.deepEqual(result.entries[0].guess, solution);
  assert(act('b', 'accuse', '11111'));
  assert.deepEqual(plain(room.public.result), result);
  const completedRevision = room.public.revision;
  assert.equal(online.rematch(room, completedRevision - 1), false);
  assert(online.rematch(room, completedRevision));
  assert.equal(room.secret, undefined);
  assert.equal(room.private, undefined);
  assert.deepEqual(plain(room.admitted), { a: true, b: true });
  assert.equal(room.public.result, undefined);
  assert.equal(room.profiles.a.ready, false);
  assert.equal(online.rematch(room, completedRevision), false);
  room.profiles.a.ready = room.profiles.b.ready = true;
  assert(online.start(room, categories, shuffle));
  assert.equal(room.public.revision, completedRevision + 1);
  assert(act('a', 'visit', 4, completedRevision));
  assert.equal(room.private.a.room, 0);
});

test('Legacy hotseat and Solo saves resume with private defaults and preserve an active clock', () => {
  const saved = {
    mode: 'local', phase: 'play', turn: 1, round: 2, actions: 3, reveal: true,
    solution, players: [{ hand: [[0, 0, 0]] }, { hand: [[0, 1, 0]], room: 2 }],
    clock: { until: 5000, cards: [[4, 0, 0]] }
  };
  const adapted = rules.restoreLocal(saved);
  assert.equal(adapted.reveal, false);
  assert.equal(adapted.players[0].room, 0);
  assert.deepEqual(plain(adapted.players[0].seen), [[0, 0, 0]]);
  assert.equal(adapted.players[1].room, 2);
  assert.equal(adapted.clock.until, 5000);
  assert.throws(() => rules.restoreLocal({ ...saved, turn: 7 }), /Sitzplatz/);
  assert.throws(() => rules.restoreLocal({ ...saved, actions: 50 }), /Zeitbudget/);
  const oldSolo = { ...saved, mode: 'solo', players: [...saved.players, { hand: [] }], reveal: undefined };
  assert.equal(rules.restoreLocal(oldSolo).reveal, true);
});
