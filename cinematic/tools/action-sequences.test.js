import { test } from 'node:test';
import assert from 'node:assert/strict';
import { access, readFile } from 'node:fs/promises';
import { resolveSequence, selectSources, sequenceDuration, videos } from '../action-sequences.js';

test('Each playable action and travel event maps to an existing still without revealing cards', async () => {
  const events = [0, 1, 2, 3].map(room => ({ type: 'investigate', room }));
  events.push({ type: 'neighbor', room: 0 }, { type: 'trade', room: 1 }, { type: 'clock', room: 4 },
    { type: 'tunnel' }, { type: 'telegram' }, { type: 'finale' },
    ...[1, 2, 3, 4, 5, 6].map(round => ({ type: 'station', round })));
  const scenes = events.map(event => resolveSequence({ ...event, cards: ['secret A'], solution: ['secret B'] }));
  assert.equal(new Set(scenes.map(scene => scene.key)).size, events.length);
  for (const scene of scenes) {
    await readFile(new URL('../../' + scene.image, import.meta.url));
    assert(scene.subtitle);
    assert(!JSON.stringify(scene).includes('secret'));
  }
  for (const type of ['conductor', 'passenger', 'public-disclosure', 'istanbul']) assert.equal(resolveSequence({ type }), null);
  assert.deepEqual(Object.keys(videos), ['station-1']);
  for (const quality of ['high', 'low']) {
    await access(new URL('../../' + videos['station-1'][quality].mp4, import.meta.url));
  }
});

test('Video source selection prioritizes supported codecs and the chosen quality', () => {
  const formats = { high: { webm: 'high.webm', mp4: 'high.mp4' }, low: { webm: 'low.webm', mp4: 'low.mp4' } };
  assert.deepEqual(selectSources(formats, 'auto', true, type => type === 'video/mp4'), ['low.mp4', 'high.mp4']);
  assert.deepEqual(selectSources(formats, 'high', true, () => true), ['high.webm', 'high.mp4', 'low.webm', 'low.mp4']);
  assert.deepEqual(selectSources(undefined, 'high', false, () => true), []);
});

test('Short and deactivated settings only reduce presentation duration', () => {
  for (const world of [false, true]) {
    assert.equal(sequenceDuration('off', world), 0);
    assert(sequenceDuration('short', world) < sequenceDuration('full', world));
  }
});
