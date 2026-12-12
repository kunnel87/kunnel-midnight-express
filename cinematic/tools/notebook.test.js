import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';

const load = name => readFile(new URL('../../' + name, import.meta.url), 'utf8');
const sources = await Promise.all(['game-rules.js', 'notebook-model.js', 'online-game.js'].map(load));
const { model, engine } = vm.runInNewContext(sources.join('\n') +
  '\n({model: MidnightNotebookModel, engine: MidnightOnline});');
const plain = data => JSON.parse(JSON.stringify(data));
const identity = items => items;
const categories = Array.from({ length: 5 }, () => ['A', 'B', 'C', 'D', 'E']);

test('Markings and notes persist without merging categories or travel sections', () => {
  const notebook = { marks: {
    '0:2:1': 2, '0:2:2': 4, '0:4:2': 3, '4:0:1': 2, '4:0:2': 4, '1:2:7': 2
  }, text: { 0: '<b>Eigene Spur</b>', 2: 'Gepäck prüfen' }, motion: false };
  const saved = model.normalize(notebook);
  const reopened = model.normalize(plain(saved));
  assert.deepEqual(plain(reopened), {
    marks: { '0:2:1': 2, '0:2:2': 4, '0:4:2': 3, '4:0:1': 2, '4:0:2': 4 },
    text: { 0: '<b>Eigene Spur</b>', 2: 'Gepäck prüfen' }, assist: false, motion: false
  });
  assert.deepEqual(plain(model.legacy({ '0:1': 2, '0-3': 1, '1:0': 2 }, 0)),
    [{ option: 1, mark: 3 }, { option: 3, mark: 4 }]);
});

test('The assistant deduplicates copies and never combines separate sections or retains clock reveals', () => {
  const player = { hand: [] };
  model.record(player, 1, [[0, 0, 0], [0, 0, 0], [4, 1, 0]]);
  model.record(player, 2, [[0, 0, 1], [4, 1, 1]]);
  assert.equal(model.suggestions(player.notebookEvidence, 0, 0, 1), 1);
  assert.equal(model.suggestions(player.notebookEvidence, 0, 0, 2), 1);
  assert.equal(model.suggestions(player.notebookEvidence, 4, 1, 1), 0);
  model.record(player, 2, [[0, 0, 0]]);
  assert.equal(model.suggestions(player.notebookEvidence, 0, 0, 2), 2);
  assert(player.notebookEvidence[1].every(card => card[0] !== 4));
});

test('A detached notebook view omits unscoped evidence, case data and pending clock cards', () => {
  const player = {
    hand: [[4, 0, 0], [0, 1, 1]],
    discard: [[2, 0, 0]],
    challenge: [[4, 4, 1]], seen: [[1, 4, 1]], guess: [1, 2, 3, 4, 0], telegram: [1],
    notebookEvidence: { 3: [[4, 4, 1], [0, 3, 0]] }
  };
  const view = model.projection(player, 3);
  assert.deepEqual(plain(view.hand), player.hand);
  assert.deepEqual(plain(view.discard), player.discard);
  assert.deepEqual(plain(view.evidence[3]), [[0, 3, 0], [0, 1, 1]]);
  assert.equal(model.suggestions(view.evidence, 1, 4, 3), 0);
  for (const property of ['challenge', 'seen', 'guess', 'telegram', 'solution']) assert.equal(view[property], undefined);
  view.hand[0][1] = 3;
  assert.equal(player.hand[0][1], 0);
});

test('Firebase notebook history stays in the corresponding private player record', () => {
  const room = { host: 'a', seats: [null, 'b'], public: { phase: 'lobby' } };
  engine.start(room, categories, identity);
  const aBefore = plain(room.private.a.notebookEvidence);
  const bBefore = plain(room.private.b.notebookEvidence);
  assert(aBefore[1].length > 0);
  assert(bBefore[1].length > 0);
  assert.equal(room.public.notebookEvidence, undefined);
  assert.equal(room.secret.notebookEvidence, undefined);
  room.requests = { a: { id: '1', revision: 0, type: 'neighbor', value: 0 } };
  engine.process(room, { shuffle: identity, actions: categories });
  assert.deepEqual(plain(room.private.b.notebookEvidence), bBefore);
  assert.equal(room.public.notebookEvidence, undefined);
  assert.equal(room.private.a.receipt.message, '');
});
