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
    for (const name of ['wagon-' + id, 'character-' + id, 'roof', 'exterior', 'cutaway-roof', 'door-left', 'door-right',
      'head', 'arm-left', 'arm-right', 'leg-left', 'leg-right']) {
      assert(names.includes(name), `wagon-${id}: ${name}`);
    }
    assert.equal(names.filter(name => name === 'wheel').length, 8);
  }
  assert.equal((await nodes('locomotive')).filter(name => name === 'wheel').length, 10);
});

test('All GLBs are included in the offline cache', async () => {
  const worker = await readFile(new URL('../../sw.js', import.meta.url), 'utf8');
  const props = await nodes('evidence');
  for (let id = 0; id < 5; id++) assert(props.includes('evidence-' + id));
  for (const name of ['locomotive', 'evidence', 'avatars', ...[0, 1, 2, 3, 4].map(id => 'wagon-' + id)]) {
    assert(worker.includes(`cinematic/assets/${name}.glb`), name);
  }
  assert(worker.includes('cinematic/cinematic.bundle.js'));
  assert(worker.includes('cinematic/cinematic.css'));
});

test('The dining interior and five avatar models are exported', async () => {
  assert((await nodes('wagon-1')).includes('dining-interior-side'));
  const avatars = await nodes('avatars');
  for (let id = 0; id < 5; id++) assert(avatars.includes('character-' + id));
});

test('The detailed Speisewagen includes inspectable objects and cached PBR wood maps', async () => {
  const dining = await nodes('wagon-1');
  for (const kind of ['glass', 'menu', 'lamp']) assert(dining.includes('dining-object-' + kind));
  const serviceWorker = await readFile(new URL('../../sw.js', import.meta.url), 'utf8');
  for (const kind of ['color', 'normal', 'rough']) {
    const path = 'materials/wood-' + kind + '.webp';
    const data = await readFile(new URL(path, assets));
    assert.equal(data.toString('ascii', 8, 12), 'WEBP');
    assert(serviceWorker.includes(path));
  }
});

test('The five new cutaways have distinct, purpose-built interior geometry', async () => {
  const fixtures = ['salon-sideboard', 'carved-service-bar', 'sleeping-berth', 'brass-luggage-rack', 'inlaid-bookshelf'];
  for (const [id, fixture] of fixtures.entries()) {
    const names = await nodes('wagon-' + id);
    assert(names.includes(fixture), fixture);
    assert(names.includes('dining-window-row'), fixture + ' window row');
  }
});
