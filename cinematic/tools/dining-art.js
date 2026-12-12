import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const beveled = new Map();

export function furnishCoach(room, mats, id) {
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

  function placeTable(parent, x, z) {
    const table = group(parent, 'laid-table', x, .86, z);
    lathe(table, 'gold', 0, 0, 0, [[.34,0],[.39,.025],[.33,.047],[.15,.074],[.078,.14],[.048,.48],[.108,.546],[.10,.57]]);
    rounded(table, 'wood', 0, .61, 0, .99, .083, .88, .04);
    rounded(table, 'linen', 0, .66, 0, .975, .037, .872, .017);
    const skirt = group(table, 'draped-linen', 0, .666, 0);
    for (const side of [-1, 1]) {
      const key = 'tablecloth' + side;
      if (!beveled.has(key)) {
        const cloth = new T.PlaneGeometry(.96, .31, 32, 7);
        const vertices = cloth.attributes.position;
        for (let i = 0; i < vertices.count; i++) {
          const u = vertices.getX(i);
          const height = vertices.getY(i) + .155;
          const fold = .033 * Math.cos(u * 57) * (1 - height / .31);
          vertices.setXYZ(i, u, height - .31, side * (.431 + fold));
        }
        cloth.computeVertexNormals();
        beveled.set(key, cloth);
      }
      const cloth = surface(skirt, beveled.get(key), 'linen', 0, 0, 0);
      if (side < 0) cloth.material.side = T.DoubleSide;
    }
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

  function bar(parent) {
    const bar = group(parent, 'carved-service-bar', 3.47, .84, -.83);
    rounded(bar, 'wood', 0, .52, 0, 1.48, 1.02, .78, .121);
    rounded(bar, 'grain', 0, 1.035, .006, 1.62, .106, .876, .051);
    rounded(bar, 'gold', 0, .16, .391, 1.26, .038, .054, .018);
    rounded(bar, 'gold', 0, .948, .39, 1.32, .03, .048, .014);
    for (const x of [-.47, 0, .47]) {
      frame(bar, x, .54, .394, .365, .58, .062);
      rounded(bar, 'wood', x, .54, .396, .298, .508, .048, .019);
      const diamond = rounded(bar, 'gold', x, .54, .424, .073, .073, .013, .006);
      diamond.rotation.z = Math.PI / 4;
    }
    const back = group(bar, 'bottle-cabinet', .1, 0, -.54);
    rounded(back, 'wood', 0, 1.49, 0, 1.29, .86, .15, .043);
    for (const y of [1.19, 1.52, 1.84]) {
      rounded(back, 'gold', 0, y, .115, 1.22, .029, .23, .008);
      for (let i = 0; i < 6; i++) {
        const x = -.49 + i * .196;
        const bottle = lathe(back, i % 2 ? 'bottleBrown' : 'bottleGreen', x, y + .02, .14,
          [[.055,0],[.062,.019],[.058,.132],[.043,.164],[.026,.182],[.024,.229],[.029,.242],[0,.242]]);
        bottle.scale.y = .79 + (i % 3) * .097;
        rounded(back, 'cream', x, y + .103, .199, .071, .054, .011, .005);
      }
    }
    for (const x of [-.42, .42]) {
      lathe(bar, 'gold', x, 0, .55, [[.13,0],[.14,.026],[.073,.056],[.033,.12],[.037,.51],[.118,.567]]);
      lathe(bar, 'diningVelvet', x, .569, .55, [[0,0],[.16,0],[.175,.039],[.16,.085],[.14,.094],[0,.098]]);
    }
  }

  function salon(parent) {
    for (const x of [-2.72, -.45, 1.86]) {
      for (const side of [-1, 1]) diningChair(parent, x + .59 * side, -.87, -side * Math.PI / 2, 'leather');
      lathe(parent, 'gold', x, .86, -.87, [[.24,0],[.27,.026],[.09,.086],[.045,.43],[.094,.49]]);
      rounded(parent, 'wood', x, 1.39, -.87, .92, .084, .72, .041);
      rounded(parent, 'paper', x + .16, 1.444, -.88, .25, .026, .18, .008).rotation.y = .31;
      lathe(parent, 'light', x - .26, 1.44, -.95, [[.04,0],[.068,.022],[.093,.16],[.056,.24],[.048,.24]]);
    }
    const console = group(parent, 'salon-sideboard', 3.48, .85, -.95);
    rounded(console, 'wood', 0, .45, 0, 1.47, .89, .67, .063);
    rounded(console, 'grain', 0, .92, .01, 1.53, .077, .71, .028);
    for (const x of [-.47, 0, .47]) frame(console, x, .5, .338, .405, .60, .058);
    for (const x of [-.44, .44]) rounded(console, 'gold', x, .57, .365, .098, .032, .027, .011);
    lathe(console, 'bottleGreen', .31, .989, 0, [[.079,0],[.083,.04],[.073,.142],[.048,.24],[.049,.28]]);
    lathe(console, 'light', -.43, 1.02, .12, [[.04,0],[.078,.14],[.113,.20],[.059,.29]]);
  }

  function sleeper(parent) {
    for (const x of [-2.93, -.13, 2.67]) {
      const berth = group(parent, 'sleeping-berth', x, .85, -.99);
      rounded(berth, 'wood', 0, .27, 0, 2.13, .52, .87, .053);
      rounded(berth, 'linen', 0, .561, .006, 2.04, .135, .79, .062);
      rounded(berth, 'linen', -.69, .675, .003, .43, .14, .56, .064).rotation.y = -.045;
      rounded(berth, 'diningVelvet', .31, .653, .012, 1.38, .135, .82, .047);
      rounded(berth, 'diningVelvet', .46, .601, .416, 1.20, .194, .039, .015);
      for (const dx of [-.108, .117]) rounded(berth, 'gold', .47, .581 + dx * .35, .439, 1.19, .010, .013, .003);
      rounded(berth, 'wood', -1.083, .64, 0, .077, .89, .88, .035);
      rounded(berth, 'gold', -1.09, 1.08, .01, .088, .035, .884, .012);
      rounded(berth, 'wood', 1.16, 1.02, -.04, .086, 2.04, .83, .031);
      rounded(berth, 'gold', 1.164, 1.01, .381, .093, 1.83, .028, .009);
      lathe(berth, 'light', -.73, 1.29, -.335, [[.031,0],[.069,.016],[.085,.106],[.049,.214]]);
    }
  }

  function luggage(parent) {
    function trunk(root, x, y, z, width, material) {
      rounded(root, material, x, y, z, width, .395, .57, .059);
      rounded(root, 'wood', x, y + .169, z, width + .016, .074, .584, .032);
      for (const dx of [-width * .34, width * .34]) {
        rounded(root, 'gold', x + dx, y, z + .292, .042, .367, .024, .012);
        rounded(root, 'gold', x + dx, y + .208, z, .043, .021, .557, .009);
      }
      rounded(root, 'gold', x, y + .151, z + .298, .083, .078, .032, .011);
      rounded(root, 'grain', x, y + .076, z + .308, .16, .025, .04, .014);
    }
    for (const [index, x] of [-3.35, -1.66, .05, 1.75, 3.45].entries()) {
      const rack = group(parent, 'brass-luggage-rack', x, .85, -.92);
      for (const y of [.23, 1.19]) {
        rounded(rack, 'wood', 0, y, 0, 1.46, .076, .83, .034);
        rounded(rack, 'gold', 0, y + .061, .437, 1.47, .037, .033, .013);
      }
      for (const side of [-1, 1]) {
        lathe(rack, 'gold', side * .70, 0, .412, [[.033,0],[.038,.052],[.023,.10],[.023,1.58],[.031,1.63]]);
      }
      trunk(rack, -.13, .47, -.014, .99, index % 2 ? 'leather' : 'grain');
      trunk(rack, .14, .895, .025, .74, index % 2 ? 'grain' : 'leather');
      if (index % 2 === 0) trunk(rack, .04, 1.46, -.02, .77, 'diningVelvet');
    }
  }

  function library(parent) {
    for (const [row, x] of [-3.77, -2.80, -1.82, 1.69, 2.67, 3.66].entries()) {
      const shelf = group(parent, 'inlaid-bookshelf', x, .85, -1.17);
      rounded(shelf, 'wood', 0, 1.04, -.12, .91, 2.08, .42, .036);
      for (const side of [-1, 1]) {
        rounded(shelf, 'wood', side * .408, 1.04, .118, .096, 2.08, .47, .027);
        rounded(shelf, 'gold', side * .404, 1.07, .354, .023, 1.94, .023, .008);
      }
      for (let level = 0; level < 4; level++) {
        const y = .37 + level * .411;
        rounded(shelf, 'wood', 0, y, .115, .821, .047, .45, .012);
        rounded(shelf, 'gold', 0, y - .018, .343, .802, .019, .025, .009);
        for (let i = 0; i < 6; i++) {
          const material = ['diningVelvet', 'leather', 'grain', 'bottleGreen'][(row + level + i) % 4];
          const dx = (i - 2.5) * .114;
          const h = .217 + (i % 3) * .028;
          rounded(shelf, material, dx, y + .031 + h / 2, .14, .093, h, .217, .018);
          rounded(shelf, 'gold', dx, y + .043 + h * .65, .25, .072, .011, .012, .004);
        }
      }
      frame(shelf, 0, .195, .342, .60, .21, .044);
    }
    diningChair(parent, -.81, -.91, Math.PI / 2, 'leather');
    diningChair(parent, .66, -.91, -Math.PI / 2, 'leather');
    lathe(parent, 'gold', -.08, .85, -.87, [[.26,0],[.27,.025],[.09,.105],[.05,.48],[.14,.55]]);
    rounded(parent, 'wood', -.08, 1.44, -.87, .97, .076, .73, .038);
    rounded(parent, 'paper', .12, 1.495, -.87, .29, .026, .23, .008).rotation.y = -.37;
    lathe(parent, 'bottleGreen', -.39, 1.501, -.97, [[.086,0],[.095,.032],[.033,.048],[.018,.199],[.078,.22],[.111,.29],[.092,.36]]);
  }

  windowRow(room, false);
  windowRow(room.getObjectByName('dining-interior-side'), true);
  if (id === 1) {
    for (const [z, row] of [[-.91, [-3.02, -.84, 1.24]], [.91, [-2.6, -.24, 2.03]]]) {
      for (const x of row) {
        placeTable(room, x, z);
        diningChair(room, x - .58, z, Math.PI / 2, 'diningVelvet');
        diningChair(room, x + .58, z, -Math.PI / 2, 'diningVelvet');
      }
    }
    bar(room);
  } else [salon, null, sleeper, luggage, library][id](room);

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
