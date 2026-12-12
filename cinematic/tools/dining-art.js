import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const beveled = new Map();

export function furnishDining(room, mats) {
  function surface(parent, geometry, material, x, y, z) {
    const mesh = new T.Mesh(geometry, mats[material]);
    mesh.position.set(x, y, z);
    parent.add(mesh);
    return mesh;
  }

  function rounded(parent, material, x, y, z, width, height, depth, radius = .025) {
    const key = [width, height, depth, radius].join(',');
    if (!beveled.has(key)) beveled.set(key, new RoundedBoxGeometry(width, height, depth, 2, radius));
    return surface(parent, beveled.get(key), material, x, y, z);
  }

  function lathe(parent, material, x, y, z, profile) {
    const key = 'lathe:' + JSON.stringify(profile);
    if (!beveled.has(key)) {
      beveled.set(key, new T.LatheGeometry(profile.map(([r, h]) => new T.Vector2(r, h)), 20));
    }
    return surface(parent, beveled.get(key), material, x, y, z);
  }

  function group(parent, name, x, y, z) {
    const item = new T.Group();
    item.name = name;
    item.position.set(x, y, z);
    parent.add(item);
    return item;
  }

  function frame(parent, x, y, z, w, h, radius) {
    const path = new T.Shape();
    const halfW = w / 2;
    const halfH = h / 2;
    path.moveTo(-halfW + radius, -halfH);
    path.lineTo(halfW - radius, -halfH);
    path.quadraticCurveTo(halfW, -halfH, halfW, -halfH + radius);
    path.lineTo(halfW, halfH - radius);
    path.quadraticCurveTo(halfW, halfH, halfW - radius, halfH);
    path.lineTo(-halfW + radius, halfH);
    path.quadraticCurveTo(-halfW, halfH, -halfW, halfH - radius);
    path.lineTo(-halfW, -halfH + radius);
    path.quadraticCurveTo(-halfW, -halfH, -halfW + radius, -halfH);
    const points = path.getPoints(4).map(point => new T.Vector3(point.x, point.y, 0));
    const key = ['frame', w, h, radius].join(',');
    if (!beveled.has(key)) beveled.set(key, new T.TubeGeometry(new T.CatmullRomCurve3(points.slice(0, -1), true), 36, .014, 5, true));
    surface(parent, beveled.get(key), 'gold', x, y, z);
    return path;
  }

  function curtain(sign) {
    const key = 'curtain-' + sign;
    if (beveled.has(key)) return beveled.get(key);
    const geometry = new T.PlaneGeometry(1, 1, 26, 13);
    const positions = geometry.attributes.position;
    for (let i = 0; i < positions.count; i++) {
      const u = positions.getX(i) + .5;
      const v = positions.getY(i) + .5;
      const pinch = 1 - .52 * Math.exp(-1 * ((v - .32) * 6) ** 2);
      positions.setXYZ(i, sign * (u * .26 * pinch + .034 * Math.sin(v * Math.PI)), v * 1.075,
        .052 * Math.sin(u * 7 * Math.PI + v * .55) * pinch + .025 * Math.sin(v * Math.PI));
    }
    geometry.computeVertexNormals();
    beveled.set(key, geometry);
    return geometry;
  }

  function windowRow(parent, mirror) {
    const row = group(parent, 'dining-window-row', 0, 0, 0);
    row.rotation.y = mirror ? Math.PI : 0;
    for (let i = -3; i <= 3; i++) {
      const x = i * 1.22;
      const panel = frame(row, x, 2.35, -1.395, .99, 1.055, .105);
      const glassKey = 'window-glass';
      if (!beveled.has(glassKey)) beveled.set(glassKey, new T.ShapeGeometry(panel, 12));
      surface(row, beveled.get(glassKey), 'windowGlass', x, 2.35, -1.458);
      rounded(row, 'wood', x, 1.789, -1.33, 1.074, .063, .23);
      rounded(row, 'gold', x, 2.906, -1.318, 1.073, .027, .045, .012);
      for (const sign of [-1, 1]) {
        surface(row, curtain(-sign), 'diningVelvet', x + sign * .49, 1.81, -1.33);
        const tie = lathe(row, 'gold', x + sign * .425, 2.15, -1.268, [[0,0],[.014,.003],[.022,.028],[.017,.055],[0,.06]]);
        tie.rotation.z = sign * .24;
      }
    }
  }

  function diningChair(parent, x, z, facing, fabric) {
    const chair = group(parent, 'dining-chair', x, .82, z);
    chair.rotation.y = facing;
    rounded(chair, 'wood', 0, .38, 0, .56, .11, .56, .054);
    rounded(chair, fabric, 0, .48, .016, .59, .159, .56, .067);
    rounded(chair, 'wood', 0, .746, -.237, .61, .65, .093, .045).rotation.x = -.105;
    rounded(chair, fabric, 0, .74, -.181, .54, .58, .121, .058).rotation.x = -.105;
    for (const side of [-1, 1]) {
      for (const legZ of [-.208, .215]) {
        const leg = lathe(chair, 'wood', side * .215, 0, legZ, [[.028,0],[.038,.052],[.027,.073],[.022,.25],[.038,.35],[.04,.38]]);
        leg.rotation.z = -side * .085;
        lathe(chair, 'gold', side * .215, .003, legZ, [[.032,0],[.033,.049],[.028,.051]]);
      }
      rounded(chair, 'gold', side * .165, .962, -.101, .025, .097, .019, .008);
    }
  }

  function placeTable(parent, x) {
    const table = group(parent, 'laid-table', x, .86, -.82);
    lathe(table, 'gold', 0, 0, 0, [[.34,0],[.39,.025],[.33,.047],[.15,.074],[.078,.14],[.048,.48],[.108,.546],[.10,.57]]);
    rounded(table, 'wood', 0, .61, 0, .99, .083, .88, .04);
    rounded(table, 'linen', 0, .66, 0, .975, .037, .872, .017);
    rounded(table, 'diningVelvet', 0, .686, 0, .277, .016, .898, .008);
    const lantern = group(table, 'dining-object-lamp', 0, .685, -.235);
    lathe(lantern, 'gold', 0, 0, 0, [[.093,0],[.107,.018],[.078,.037],[.035,.059],[.023,.196],[.052,.216]]);
    lathe(lantern, 'light', 0, .199, 0, [[.015,.113],[.051,.105],[.075,.079],[.103,.04],[.124,0],[.111,-.006]]);
    lathe(lantern, 'gold', 0, .199, 0, [[.112,0],[.128,-.009],[.117,-.019]]);
    const menu = group(table, 'dining-object-menu', .29, .689, .19);
    menu.rotation.y = -.21;
    rounded(menu, 'leather', 0, .012, 0, .172, .024, .226, .012);
    rounded(menu, 'paper', 0, .026, .004, .148, .023, .204, .007);
    for (const offset of [-.045, 0, .045]) rounded(menu, 'gold', 0, .039, offset, .086, .004, .008, .002);
    for (const direction of [-1, 1]) {
      const x = direction * .265;
      lathe(table, 'cream', x, .686, -.06, [[0,.01],[.074,.008],[.104,.021],[.129,.032],[.139,.021],[.139,.013],[.122,.006],[0,0]]);
      lathe(table, 'gold', x, .72, -.06, [[.124,0],[.132,0],[.132,-.003],[.124,-.003]]);
      const glass = group(table, 'dining-object-glass', x, .685, .249);
      lathe(glass, 'crystal', 0, 0, 0, [
        [0,0],[.06,0],[.062,.011],[.034,.022],[.012,.025],[.01,.102],
        [.036,.124],[.064,.153],[.075,.185],[.07,.23],[.066,.231],[.066,.182],[.059,.15],[.032,.128],[0,.117]
      ]);
      for (const offset of [-.173, .158]) {
        rounded(table, 'steel', x, .695, -.06 + offset, .20, .013, .018, .006);
      }
    }
  }

  windowRow(room, false);
  windowRow(room.getObjectByName('dining-interior-side'), true);
  for (const x of [-3.2, -1.1, 1.05, 3.12]) {
    placeTable(room, x);
    diningChair(room, x - .58, -.82, Math.PI / 2, 'diningVelvet');
    diningChair(room, x + .58, -.82, -Math.PI / 2, 'leather');
  }
  const ceiling = room.getObjectByName('roof');
  rounded(ceiling, 'linen', 0, 3.302, 0, 8.95, .15, 2.79, .068);
  for (const side of [-1, 1]) rounded(ceiling, 'gold', 0, 3.219, side * 1.15, 8.77, .026, .031, .012);

  for (const doorName of ['door-left', 'door-right']) {
    const door = room.getObjectByName(doorName);
    // Trim on the leaf shares the original hinge so it moves with the door.
    for (const face of [-1, 1]) {
      const trim = group(door, 'door-trim', face * .072, 1.02, .44);
      trim.rotation.y = face * Math.PI / 2;
      frame(trim, 0, .49, 0, .61, .78, .075);
      frame(trim, 0, -.49, 0, .61, .66, .067);
      for (const width of [.23, .36]) {
        rounded(trim, 'gold', 0, -.49 + width * .23, .02, width, .016, .017, .007);
      }
    }
  }
}
