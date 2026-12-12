import { wagonCenter } from './dining-layout.js';

export const aisle = .045;
export const idleX = .35;
export const exitThreshold = 4.35;

// End doors share the same position in the five passenger models. The
// dining car's positive-X aisle bends around the two stools at the bar.
const approaches = [
  { negative: [[-4.35, aisle]], positive: [[4.35, aisle]] },
  { negative: [[-4.35, aisle]], positive: [[4.35, .21], [4.1, .28], [3.03, .28], [2.77, aisle]] },
  { negative: [[-4.35, aisle]], positive: [[4.35, aisle]] },
  { negative: [[-4.35, aisle]], positive: [[4.35, aisle]] },
  { negative: [[-4.35, aisle]], positive: [[4.35, aisle]] }
];

export function arrivalPath(room, direction) {
  const approach = approaches[room][direction < 0 ? 'positive' : 'negative'];
  const points = [...approach, [idleX, aisle]];
  const center = wagonCenter(room);
  return points.map(([x, z]) => ({ x: center + x, z }));
}
