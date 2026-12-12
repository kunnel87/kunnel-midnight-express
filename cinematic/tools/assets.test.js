import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import assert from 'node:assert/strict';

const assets = new URL('../assets/', import.meta.url);

async function nodes(name) {
  const blob = await readFile(new URL(name + '.glb', assets));
  assert.equal(blob.toString('ascii', 0, 4), 'glTF');
  assert.equal(blob.readUInt32LE(4), 2);
  assert.equal(blob.readUInt32LE(8), blob.length);
  assert.equal(blob.toString('ascii', 16, 20), 'JSON');
  return JSON.parse(blob.subarray(20, 20 + blob.readUInt32LE(12))).nodes.map(node => node.name);
}

test('Each wagon has separate cutaway parts, doors, wheels and a poseable passenger', async () => {
  for (let id = 0; id < 5; id++) {
    const names = await nodes('wagon-' + id);
    for (const name of ['wagon-' + id, 'character-' + id, 'roof', 'exterior', 'door-left', 'door-right',
      'head', 'arm-left', 'arm-right', 'leg-left', 'leg-right']) {
      assert(names.includes(name), `wagon-${id}: ${name}`);
    }
    assert.equal(names.filter(name => name === 'wheel').length, 8);
  }
  assert.equal((await nodes('locomotive')).filter(name => name === 'wheel').length, 10);
});

test('All seven GLBs are included in the offline cache', async () => {
  const worker = await readFile(new URL('../../sw.js', import.meta.url), 'utf8');
  const props = await nodes('evidence');
  for (let id = 0; id < 5; id++) assert(props.includes('evidence-' + id));
  for (const name of ['locomotive', 'evidence', ...[0, 1, 2, 3, 4].map(id => 'wagon-' + id)]) {
    assert(worker.includes(`cinematic/assets/${name}.glb`), name);
  }
  assert(worker.includes('cinematic/cinematic.bundle.js'));
  assert(worker.includes('cinematic/cinematic.css'));
});
