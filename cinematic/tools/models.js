import * as T from 'three';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { mkdir, writeFile } from 'node:fs/promises';
import { avatarSkin, avatarClothes } from '../dining-layout.js';
import { furnishDining } from './dining-art.js';

// GLTFExporter uses FileReader in browsers. Node exposes the same Blob API.
globalThis.FileReader = class {
  readAsArrayBuffer(blob) {
    blob.arrayBuffer().then(result => { this.result = result; this.onloadend(); });
  }
};

const assetFolder = new URL('../assets/', import.meta.url);
await mkdir(assetFolder, { recursive: true });
const mats = {
  wood: material(0x592c24, .38, .08), grain: material(0x351b17, .46),
  gold: material(0xc89144, .23, .79), dark: material(0x111f1c, .35, .63),
  steel: material(0x263336, .36, .86), leather: material(0x31564f, .58),
  velvet: material(0x782d3a, .86), cream: material(0xf2d5a5, .82),
  carpet: material(0x361c32, .94), glass: material(0x6a8da4, .18, .46),
  paper: material(0xe5cc98, .86), black: material(0x171719, .71),
  light: new T.MeshStandardMaterial({ color: 0xffc777, emissive: 0xffa141, emissiveIntensity: 1.65 }),
  moon: new T.MeshStandardMaterial({ color: 0x83aeb8, emissive: 0x34506b, emissiveIntensity: .65 })
};
Object.assign(mats, {
  diningVelvet: new T.MeshPhysicalMaterial({
    color: 0x67192e, roughness: .8, sheen: .95, sheenColor: new T.Color(0xba5167), sheenRoughness: .64,
    side: T.DoubleSide
  }),
  linen: material(0xe4ccaa, .84),
  windowGlass: new T.MeshStandardMaterial({ color: 0x9dbede, opacity: .14, transparent: true, roughness: .13, side: T.DoubleSide, depthWrite: false }),
  crystal: new T.MeshPhysicalMaterial({ color: 0xafcbd3, opacity: .47, transparent: true, roughness: .19, side: T.DoubleSide })
});
for (const [name, surface] of Object.entries(mats)) surface.name = name;
function material(color, roughness, metalness = 0) {
  return new T.MeshStandardMaterial({ color, roughness, metalness });
}
const cube = new T.BoxGeometry();
const round = new T.CylinderGeometry(1, 1, 1, 16);
const ball = new T.SphereGeometry(1, 14, 10);
function mesh(parent, geometry, mat, x, y, z, w, h, d) {
  const item = new T.Mesh(geometry, typeof mat === 'string' ? mats[mat] : mat);
  item.position.set(x, y, z);
  item.scale.set(w, h, d);
  parent.add(item);
  return item;
}
const box = (p, m, x, y, z, w, h, d) => mesh(p, cube, m, x, y, z, w, h, d);
const orb = (p, m, x, y, z, w, h, d) => mesh(p, ball, m, x, y, z, w, h, d);
const cylinder = (p, m, x, y, z, r, h) => mesh(p, round, m, x, y, z, r, h, r);
function group(parent, name, x = 0, y = 0, z = 0) {
  const item = new T.Group();
  item.name = name;
  item.position.set(x, y, z);
  parent?.add(item);
  return item;
}

function wheels(parent, positions) {
  positions.forEach(x => [-1, 1].forEach(side => {
    const wheel = group(parent, 'wheel', x, .41, side * 1.15);
    cylinder(wheel, 'steel', 0, 0, 0, .39, .16).rotation.x = Math.PI / 2;
    cylinder(wheel, 'gold', 0, 0, side * .11, .13, .07).rotation.x = Math.PI / 2;
    for (let i = 0; i < 6; i++) {
      const spoke = box(wheel, 'dark', 0, 0, side * .095, .65, .056, .04);
      spoke.rotation.z = i * Math.PI / 6;
    }
  }));
}

function wall(parent, side, near, dining = false) {
  const layer = near ? group(parent, 'exterior') : parent;
  const z = side * 1.48;
  box(layer, near ? 'dark' : 'wood', 0, 1.27, z, 9.1, 1.05, .13);
  box(layer, near ? 'dark' : 'wood', 0, 3.17, z, 9.1, .47, .13);
  box(layer, 'gold', 0, 1.75, z + side * .08, 9.16, .055, .05);
  box(layer, 'gold', 0, 2.92, z + side * .08, 9.16, .05, .05);
  for (let i = -3; i <= 3; i++) {
    const x = i * 1.22;
    box(layer, near ? 'dark' : 'wood', x - .61, 2.35, z, .29, 1.25, .16);
    for (const offset of [-.49, .49]) box(layer, 'gold', x + offset, 2.36, z, .046, 1.05, .18);
    if (near) box(layer, 'light', x, 2.35, z, .86, .98, .055);
    else {
      if (!dining) [-.48, .48].forEach(offset => box(layer, 'velvet', x + offset, 2.35, z + .14, .14, 1.02, .10));
      box(layer, 'wood', x, 1.45, z + .09, .84, .33, .064);
      box(layer, 'gold', x, 1.62, z + .12, .76, .016, .025);
    }
  }
  box(layer, near ? 'dark' : 'wood', 4.3, 2.28, z, .55, 1.25, .14);
}

function fixture(parent, x, z) {
  cylinder(parent, 'gold', x, 2.74, z, .052, .39);
  orb(parent, 'light', x, 2.55, z, .14, .09, .14);
  cylinder(parent, 'gold', x, 2.64, z, .19, .035);
}

function seat(parent, x, z, direction, fabric = 'leather') {
  const chair = group(parent, 'seat', x, 0, z);
  chair.rotation.y = direction;
  box(chair, 'wood', 0, 1.02, 0, .58, .48, .55);
  box(chair, fabric, 0, 1.29, 0, .65, .12, .60);
  box(chair, fabric, 0, 1.52, -.29, .65, .5, .14).rotation.x = -.09;
  for (const side of [-1, 1]) box(chair, 'gold', side * .33, 1.45, -.04, .055, .055, .47);
}

function table(parent, x, z, dining = false) {
  const height = dining ? 1.48 : 1.18;
  cylinder(parent, 'gold', x, (height + .75) / 2, z, .07, height - .75);
  cylinder(parent, dining ? 'cream' : 'wood', x, height, z, .49, .065);
  cylinder(parent, 'gold', x, height - .04, z, .49, .024);
  if (dining) {
    [-.24, .24].forEach(offset => {
      cylinder(parent, 'cream', x, height + .045, z + offset, .141, .019);
      cylinder(parent, 'glass', x + .21, height + .11, z + offset, .055, .14);
    });
  } else {
    box(parent, 'paper', x + .1, height + .048, z + .14, .22, .025, .14).rotation.y = .3;
  }
  orb(parent, 'light', x, height + .20, z, .077, .105, .077);
  cylinder(parent, 'gold', x, height + .125, z, .035, .21);
}

function caseBox(parent, x, y, z, mat = 'wood') {
  box(parent, mat, x, y, z, .58, .34, .35);
  [-.17, .17].forEach(dx => box(parent, 'gold', x + dx, y, z + .18, .035, .32, .028));
  box(parent, 'gold', x, y + .17, z, .15, .043, .085);
}

function shelves(parent, x, z) {
  box(parent, 'wood', x, 1.93, z - .15, .85, 2.15, .26);
  for (let row = 0; row < 4; row++) {
    const y = 1.27 + .42 * row;
    box(parent, 'gold', x, y - .12, z + .08, .93, .034, .13);
    for (let i = 0; i < 6; i++) {
      const dx = (i - 2.5) * .125;
      box(parent, ['leather', 'velvet', 'grain', 'cream'][((row * 2 + i) % 4)], x + dx, y, z + .08, .108, .22 + (i % 3) * .045, .18);
      box(parent, 'gold', x + dx, y + .07, z + .178, .075, .017, .011);
    }
  }
}

function passenger(parent, id, x, z) {
  const body = group(parent, 'character-' + id, x, .78, z);
  const clothes = material(avatarClothes[id], .77);
  const skin = material(avatarSkin[id], .72);
  const hair = material([0x5b4b42, 0x382621, 0x222020, 0x5f3225, 0x242121][id], .7);
  const height = [1.73, 1.62, 1.79, 1.68, 1.76][id];
  body.scale.setScalar(height / 1.72);
  const chest = group(body, 'chest', 0, .77, 0);
  orb(chest, clothes, 0, .29, 0, id === 1 || id === 3 ? .23 : .27, .38, .15);
  box(chest, 'cream', 0, .4, .134, .105, .19, .031);
  box(chest, id === 4 ? 'gold' : 'velvet', 0, .375, .157, .044, .16, .027);
  const head = group(chest, 'head', 0, .75, .01);
  orb(head, skin, 0, 0, 0, .133 + id * .004, .17, .138);
  orb(head, hair, 0, .102, -.031, .142, id === 1 ? .116 : .081, .14);
  orb(head, skin, 0, -.024, .142, .032, .046, .039);
  [-.057, .057].forEach(side => orb(head, 'black', side, .020, .123, .016, .01, .013));
  if (id === 0 || id === 2) box(head, 'gold', 0, .024, .139, .17, .026, .016);
  if (id === 4 || id === 1) {
    cylinder(head, 'black', 0, .145, 0, .17, .038);
    orb(head, clothes, 0, .191, -.015, .139, .056, .126);
  }
  for (const side of [-1, 1]) {
    const arm = group(chest, side < 0 ? 'arm-left' : 'arm-right', side * .237, .53, 0);
    orb(arm, clothes, side * .033, -.213, 0, .077, .247, .077);
    orb(arm, skin, side * .045, -.448, 0, .045, .062, .043);
    const leg = group(body, side < 0 ? 'leg-left' : 'leg-right', side * .106, .78, 0);
    orb(leg, clothes, 0, -.34, 0, .095, .405, .093);
    orb(leg, 'black', 0, -.739, .044, .095, .06, .146);
  }
  if (id === 1 || id === 3) cylinder(body, clothes, 0, .73, 0, .19, .43);
}

function wagon(id) {
  const root = group(null, 'wagon-' + id);
  box(root, 'steel', 0, .63, 0, 9.36, .25, 2.95);
  box(root, 'wood', 0, .77, 0, 9.14, .15, 2.96);
  box(root, 'carpet', 0, .858, .24, 8.86, .023, .98);
  [-.25, .73].forEach(z => box(root, 'gold', 0, .873, z, 8.75, .012, .027));
  for (let i = -16; i <= 16; i++) box(root, 'grain', i * .267, .848, 0, .014, .012, 2.94);
  wall(root, 1, true);
  wall(root, -1, false, id === 1);
  if (id === 1) {
    const entranceSide = group(root, 'dining-interior-side');
    entranceSide.visible = false;
    const mirroredWall = group(entranceSide, 'window-wall');
    wall(mirroredWall, -1, false, true);
    mirroredWall.rotation.y = Math.PI;
    const fittings = group(root, 'dining-fittings');
    for (const z of [-1.32, 1.32]) {
      box(fittings, 'wood', 0, .94, z, 8.86, .15, .12);
      box(fittings, 'gold', 0, 1.04, z, 8.84, .026, .072);
      for (let i = -3; i <= 3; i++) {
        const x = i * 1.22;
        for (const offset of [-.30, .30]) {
          const motif = box(fittings, 'gold', x + offset, 1.48, z, .13, .13, .019);
          motif.rotation.z = Math.PI / 4;
        }
      }
    }
    for (const x of [-3.25, -1.05, 1.05, 3.25]) {
      cylinder(fittings, 'gold', x, 3.19, .13, .045, .35);
      orb(fittings, 'light', x, 2.98, .13, .23, .102, .23);
      cylinder(fittings, 'gold', x, 3.08, .13, .25, .043);
      cylinder(fittings, 'gold', x, 2.92, .13, .17, .03);
    }
  }
  const roof = group(root, 'roof');
  box(roof, 'dark', 0, 3.41, 0, 9.4, .19, 3.12);
  box(roof, 'steel', 0, 3.54, 0, 9.22, .12, 2.74);
  for (const x of [-4.56, 4.56]) {
    [-1, 1].forEach(side => box(root, 'wood', x, 2.04, side * .96, .14, 2.38, 1.03));
    box(root, 'wood', x, 3.12, 0, .15, .44, 1.24);
    const door = group(root, x < 0 ? 'door-left' : 'door-right', x, .8, -.43);
    box(door, 'wood', 0, 1.05, .42, .11, 2.09, .84);
    box(door, 'glass', .07, 1.55, .42, .014, .66, .52);
    orb(door, 'gold', .12, 1.04, .72, .07, .065, .065);
  }
  wheels(root, [-3.45, -2.47, 2.47, 3.45]);
  for (const x of [-3.7, -1.85, 0, 1.85, 3.7]) fixture(root, x, -.87);
  switch (id) {
    case 0:
      [-2.7, -.1, 2.55].forEach(x => {
        seat(root, x - .64, -.83, Math.PI / 2);
        seat(root, x + .64, -.83, -Math.PI / 2, 'velvet');
        table(root, x, -.83);
      });
      break;
    case 1:
      furnishDining(root, mats);
      break;
    case 2:
      [-2.8, .15, 3].forEach(x => {
        box(root, 'wood', x, 1.05, -.91, 2.0, .41, .86);
        box(root, 'cream', x, 1.35, -.91, 1.84, .16, .78);
        box(root, 'velvet', x + .24, 1.45, -.91, 1.34, .06, .81);
        orb(root, 'cream', x - .7, 1.48, -.91, .21, .075, .29);
        box(root, 'wood', x + 1.1, 1.96, -1.04, .1, 2.18, .73);
      });
      break;
    case 3:
      [-3.35, -1.62, .15, 1.87, 3.55].forEach((x, i) => {
        box(root, 'wood', x, 1.16, -.92, 1.18, .55, .83);
        caseBox(root, x, 1.61, -.9, i % 2 ? 'leather' : 'velvet');
        caseBox(root, x + .2, 1.96, -.95, 'grain');
        for (const offset of [-.44, .44]) box(root, 'gold', x + offset, 1.15, -.5, .047, .52, .03);
      });
      break;
    case 4:
      [-3.8, -2.8, -1.8, 1.7, 2.7, 3.7].forEach(x => shelves(root, x, -1.2));
      seat(root, -.89, -.80, Math.PI / 2, 'velvet');
      seat(root, .85, -.80, -Math.PI / 2);
      table(root, 0, -.76);
      break;
  }
  passenger(root, id, id === 3 ? 1.1 : 0, .36);
  return root;
}

function locomotive() {
  const root = group(null, 'locomotive');
  box(root, 'dark', 0, .79, 0, 8.7, .55, 2.75);
  box(root, 'velvet', 4.19, 1.04, 0, .22, .51, 2.8);
  cylinder(root, 'dark', .73, 1.81, 0, .91, 5.85).rotation.z = Math.PI / 2;
  for (const x of [-1.6, -.35, 1.05, 2.25]) cylinder(root, 'gold', x, 1.81, 0, .925, .045).rotation.z = Math.PI / 2;
  cylinder(root, 'steel', 3.71, 1.81, 0, .91, .15).rotation.z = Math.PI / 2;
  orb(root, 'light', 3.82, 2.56, 0, .15, .19, .19);
  cylinder(root, 'steel', 2.64, 2.88, 0, .259, .69);
  cylinder(root, 'gold', 2.64, 3.22, 0, .31, .12);
  box(root, 'dark', -2.86, 2.07, 0, 2.18, 2.47, 2.51);
  box(root, 'steel', -2.86, 3.37, 0, 2.35, .19, 2.75);
  for (const z of [-1.28, 1.28]) box(root, 'light', -2.76, 2.47, z, 1.01, .67, .065);
  wheels(root, [-3.1, -1.65, -.19, 1.27, 2.65]);
  return root;
}

function props() {
  const root = group(null, 'props');
  let prop = group(root, 'evidence-0');
  box(prop, 'wood', 0, -.32, 0, .15, .45, .13);
  box(prop, 'gold', 0, -.1, 0, .41, .051, .10);
  const blade = cylinder(prop, 'steel', 0, .25, 0, .14, .71);
  blade.scale.z = .024;
  blade.geometry = new T.CylinderGeometry(0, 1, 1, 4);
  prop = group(root, 'evidence-1');
  cylinder(prop, 'leather', 0, -.03, 0, .29, .68);
  orb(prop, 'leather', 0, .27, 0, .29, .18, .29);
  cylinder(prop, 'glass', 0, .45, 0, .12, .185);
  cylinder(prop, 'gold', 0, .57, 0, .14, .098);
  box(prop, 'paper', 0, -.02, .28, .34, .30, .024);
  prop = group(root, 'evidence-2');
  for (let i = 0; i < 12; i++) {
    const angle = i * Math.PI / 6;
    box(prop, 'velvet', .24 * Math.cos(angle), .20 * Math.sin(angle), .045 * Math.sin(i), .28, .1, .16).rotation.z = angle + .2;
  }
  box(prop, 'velvet', -.18, -.35, .02, .35, .26, .04).rotation.z = -.55;
  prop = group(root, 'evidence-3');
  box(prop, 'steel', .22, .19, 0, .62, .16, .15);
  cylinder(prop, 'steel', -.1, .17, 0, .177, .23).rotation.x = Math.PI / 2;
  box(prop, 'wood', -.29, -.14, 0, .24, .5, .19).rotation.z = -.35;
  prop = group(root, 'evidence-4');
  box(prop, 'gold', 0, -.34, 0, .17, .34, .08);
  const opener = cylinder(prop, 'steel', 0, .18, 0, .089, .80);
  opener.geometry = new T.CylinderGeometry(0, 1, 1, 4);
  opener.scale.z = .016;
  return root;
}

const ids = process.argv.includes('--prototype') ? [0] : [0, 1, 2, 3, 4];
const exporter = new GLTFExporter();
async function save(name, root) {
  const glb = await exporter.parseAsync(root, { binary: true, onlyVisible: false });
  await writeFile(new URL(name + '.glb', assetFolder), Buffer.from(glb));
}
for (const id of ids) await save('wagon-' + id, wagon(id));
if (ids.length > 1) {
  await save('locomotive', locomotive());
  await save('evidence', props());
  const avatars = group(null, 'avatars');
  for (let id = 0; id < 5; id++) passenger(avatars, id, 0, 0);
  await save('avatars', avatars);
}
