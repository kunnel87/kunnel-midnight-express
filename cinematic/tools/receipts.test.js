import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';

const source = await readFile(new URL('../../online-game.js', import.meta.url), 'utf8');
const shared = (await Promise.all(['game-rules.js', 'notebook-model.js'].map(file =>
  readFile(new URL('../../' + file, import.meta.url), 'utf8')))).join('\n');
const engine = vm.runInNewContext(shared + '\n' + source + '\nMidnightOnline;');
const rules = {
  costs: [1, 2, 1, 2, 2], limits: [1, 2, 1, 2, 2], actions: ['Salon'], shuffle: cards => cards,
  budget: () => 4
};
function game() {
  const room = { host: 'a', seats: ['b'], public: { phase: 'lobby' } };
  engine.start(room, Array.from({ length: 5 }, () => ['A', 'B', 'C', 'D', 'E']), cards => cards);
  return room;
}
function submit(room, uid, type, value) {
  room.requests = { [uid]: { id: 'TEST', type, value, revision: room.public.revision } };
  engine.process(room, rules);
  return room.private[uid].receipt;
}

test('A successful trade emits a private direction cue without cards, guesses, or another hand', () => {
  const room = game();
  const receipt = submit(room, 'a', 'trade', 0);
  assert.deepEqual(JSON.parse(JSON.stringify(receipt.visual)), { type: 'trade', actor: 0, room: 0, partner: 1 });
  assert.equal(room.public.actions, 2);
  assert.equal(room.public.visual, undefined);
  assert.equal(room.private.b.receipt, undefined);
});

test('Disallowed or purely navigational requests do not start an action sequence', () => {
  const room = game();
  const denied = submit(room, 'b', 'investigate', 0);
  assert(denied.message.length > 0);
  assert.equal(denied.visual, undefined);
  assert.equal(room.public.actions, 4);
  const visit = submit(room, 'a', 'visit', 1);
  assert.equal(visit.visual, undefined);
  assert.equal(room.private.a.room, 1);
});
