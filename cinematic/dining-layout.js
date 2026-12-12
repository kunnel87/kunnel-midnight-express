export const diningRoom = 1;
export const diningTables = [-3.2, -1.1, 1.05, 3.12];
export const diningEntry = { x: 3.72, z: .62 };
export const avatarSkin = [0xbe8f70, 0xe7b79a, 0xab7257, 0xd89073, 0xc0825b];
export const avatarClothes = [0x324245, 0x734252, 0x443043, 0x2d594d, 0x213047];

const radius = .22;
const obstacles = diningTables.flatMap(x => [
  [x - .47, x + .47, -1.32, -.34],
  [x - .94, x - .26, -1.14, -.49],
  [x + .26, x + .94, -1.14, -.49]
]);

function clear(x, z) {
  return !obstacles.some(([left, right, back, front]) => {
    const dx = x - Math.max(left, Math.min(right, x));
    const dz = z - Math.max(back, Math.min(front, z));
    return dx * dx + dz * dz < radius * radius;
  });
}

export function walkDining(position, dx, dz) {
  const count = Math.max(1, Math.ceil(Math.hypot(dx, dz) / (radius * .45)));
  let { x, z } = position;
  for (let step = 0; step < count; step++) {
    const nextX = Math.max(-4.27, Math.min(4.27, x + dx / count));
    const nextZ = Math.max(-1.22, Math.min(1.22, z + dz / count));
    if (clear(nextX, z)) x = nextX;
    if (clear(x, nextZ)) z = nextZ;
  }
  return { x, z };
}
