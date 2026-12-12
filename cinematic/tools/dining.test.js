import { test } from 'node:test';
import assert from 'node:assert/strict';
import { diningEntry, diningTables, walkDining } from '../dining-layout.js';

test('The aisle is walkable and the end walls stop fast or repeated movement', () => {
  assert(Math.abs(walkDining(diningEntry, -2, 0).x - 1.72) < .001);
  const end = walkDining(diningEntry, -100, 0);
  assert.equal(end.x, -4.27);
  assert.equal(walkDining(end, 100, 0).x, 4.27);
  assert.equal(walkDining(diningEntry, 0, 100).z, 1.22);
});

test('Tables, chairs and their corners cannot be crossed', () => {
  for (const x of diningTables) {
    const table = walkDining({ x, z: .62 }, 0, -6);
    assert(table.z >= -.12 && table.z < .04, String(table.z));
    const chair = walkDining({ x: x + .62, z: .62 }, 0, -6);
    assert(chair.z >= -.27 && chair.z < -.10, String(chair.z));
  }
  const corner = walkDining({ x: -.31, z: .27 }, -.8, -.4);
  assert(corner.z >= -.12);
});
