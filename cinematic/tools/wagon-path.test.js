import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { wagonCenter } from '../dining-layout.js';
import { aisle, arrivalPath, idleX } from '../wagon-path.js';

test('Each passenger car enters through the door facing the origin and reaches its idle position', async () => {
  for (let room = 0; room < 5; room++) {
    const glb = await readFile(new URL('../assets/wagon-' + room + '.glb', import.meta.url));
    const { nodes } = JSON.parse(glb.subarray(20, 20 + glb.readUInt32LE(12)));
    const center = wagonCenter(room);
    for (const direction of [-1, 1]) {
      const door = nodes.find(node => node.name === (direction < 0 ? 'door-right' : 'door-left'));
      assert(door, 'Entrance door is part of the model');
      const path = arrivalPath(room, direction);
      const doorX = center + (door.translation?.[0] ?? door.matrix[12]);
      assert(Math.abs(path[0].x - doorX) < .25, 'Start just inside the entrance');
      assert.deepEqual(path.at(-1), { x: center + idleX, z: aisle });
      for (let i = 1; i < path.length; i++) {
        assert(Math.sign(path[i].x - path[i - 1].x) === direction, 'Advance toward the idle position');
      }
    }
  }
});

test('The service-bar entrance takes the open side of the dining aisle', () => {
  const local = arrivalPath(1, -1).map(({ x, z }) => [x - wagonCenter(1), z]);
  const stoolX = [3.05, 3.89];
  for (const x of stoolX) {
    const index = local.findIndex(point => point[0] <= x);
    const [startX, startZ] = local[index - 1];
    const [endX, endZ] = local[index];
    const z = startZ + (endZ - startZ) * (x - startX) / (endX - startX);
    assert(z >= .25 && z <= .30);
  }
});
