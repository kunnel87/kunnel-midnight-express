import * as T from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import gsap from 'gsap';
import { diningRoom, wagonCenter, wagonSpacing } from './dining-layout.js';

export const qualitySettings = {
  low: { density: .85, pixels: 780000, shadows: 0, trees: 34, smoke: 12, fps: 30 },
  medium: { density: 1.15, pixels: 1350000, shadows: 512, trees: 64, smoke: 22, fps: 45 },
  high: { density: 1.5, pixels: 2450000, shadows: 1024, trees: 94, smoke: 32, fps: 60 },
  ultra: { density: 2, pixels: 4200000, shadows: 1536, trees: 124, smoke: 46, fps: 60 }
};

const asset = name => new URL('./assets/' + name + '.glb', import.meta.url).href;
const dynamic = /^(wheel|roof|exterior|door-|character-|dining-interior-side|dining-object-|cutaway-roof)/;
const night = 0x101b2c;
const dummy = new T.Object3D();
const diningObjectNames = { lamp: 'Tischlampe', glass: 'Kristallglas', menu: 'Speisekarte' };
const diningObjectKind = object => object.name.match(/^dining-object-(lamp|glass|menu)/)?.[1];

function batch(group, colliders = true) {
  group.updateMatrixWorld(true);
  const inverse = group.matrixWorld.clone().invert();
  const byMaterial = new Map();
  function visit(parent) {
    for (const child of [...parent.children]) {
      if (dynamic.test(child.name)) {
        if (!child.name.startsWith('character-')) batch(child, colliders && !child.name.startsWith('wheel'));
        continue;
      }
      if (!child.isMesh) { visit(child); continue; }
      const geometry = child.geometry.clone().applyMatrix4(new T.Matrix4().multiplyMatrices(inverse, child.matrixWorld));
      if (!byMaterial.has(child.material)) byMaterial.set(child.material, [[], []]);
      byMaterial.get(child.material)[geometry.index ? 1 : 0].push(geometry);
      child.removeFromParent();
    }
  }
  visit(group);
  for (const [material, partitions] of byMaterial) {
    for (const geometries of partitions) {
      if (!geometries.length) continue;
      const merged = new T.Mesh(mergeGeometries(geometries), material);
      merged.castShadow = colliders && !material.transparent && !material.emissive?.getHex();
      merged.receiveShadow = colliders && !material.transparent;
      group.add(merged);
      geometries.forEach(geometry => geometry.dispose());
    }
  }
}

function seeded(seed) {
  return () => {
    seed = (1664525 * seed + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

function surfaceTexture(name) {
  const size = 192;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  const pixels = ctx.createImageData(size, size);
  const random = seeded(1936 + name.length);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const fiber = name === 'wood'
        ? 19 * Math.sin(x * 1.27 + 2.4 * Math.sin(y * .037)) + 15 * Math.sin(x * .3 + Math.sin(y * .055))
        : 10 * Math.sin(x * 2.11) * Math.sin(y * 2.11) + 10 * Math.sin(y * .19);
      const light = 210 + fiber + (random() - .5) * 28;
      pixels.data.set([light, light, light, 255], (y * size + x) * 4);
    }
  }
  ctx.putImageData(pixels, 0, 0);
  const texture = new T.CanvasTexture(canvas);
  texture.colorSpace = T.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

function runnerTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 768;
  canvas.height = 112;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#601f29';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.strokeStyle = '#d6a461';
  for (const margin of [5, 10, 16]) ctx.strokeRect(margin, margin, canvas.width - 2 * margin, canvas.height - 2 * margin);
  for (let x = 28; x < canvas.width; x += 53) {
    ctx.save();
    ctx.translate(x, 56);
    ctx.rotate(Math.PI / 4);
    ctx.strokeStyle = '#d49e67';
    ctx.strokeRect(-15, -15, 30, 30);
    ctx.strokeRect(-11, -11, 22, 22);
    ctx.restore();
    for (const y of [26, 86]) {
      ctx.fillStyle = '#b87551'; ctx.fillRect(x - 1, y - 1, 3, 3);
    }
  }
  const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const random = seeded(1936);
  for (let i = 0; i < pixels.data.length; i += 4) {
    const grain = Math.round((random() - .5) * 17);
    for (let c = 0; c < 3; c++) pixels.data[i + c] += grain;
  }
  ctx.putImageData(pixels, 0, 0);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}

function winterGround() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 192;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#273234';
  ctx.fillRect(0, 0, 192, 192);
  const random = seeded(2311);
  const levels = [9, 23, 47].map(size =>
    Array.from({ length: size }, () => Array.from({ length: size }, random)));
  function noise(x, y, values) {
    const size = values.length;
    const px = x * size / 192, py = y * size / 192;
    const ix = Math.floor(px), iy = Math.floor(py);
    const sx = px - ix, sy = py - iy;
    const tx = sx * sx * (3 - 2 * sx), ty = sy * sy * (3 - 2 * sy);
    return T.MathUtils.lerp(T.MathUtils.lerp(values[iy][ix], values[iy][(ix + 1) % size], tx),
      T.MathUtils.lerp(values[(iy + 1) % size][ix], values[(iy + 1) % size][(ix + 1) % size], tx), ty);
  }
  const pixels = ctx.createImageData(192, 192);
  for (let y = 0; y < 192; y++) for (let x = 0; x < 192; x++) {
    const drift = noise(x, y, levels[0]) * .60 + noise(x, y, levels[1]) * .27 + noise(x, y, levels[2]) * .13;
    const cover = T.MathUtils.smoothstep(drift, .44, .66);
    const grain = (random() - .5) * 28;
    const light = 31 + cover * 114 + grain;
    pixels.data.set([light * .81, light * .93, light * 1.08, 255], (y * 192 + x) * 4);
  }
  ctx.putImageData(pixels, 0, 0);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.repeat.set(28, 8);
  return map;
}

function terrain(scene) {
  const size = 140;
  const landscape = new T.Group();
  scene.add(landscape);
  const ground = new T.Mesh(new T.PlaneGeometry(460, 110), new T.MeshStandardMaterial({ color: 0x9ca9bb, map: winterGround(), roughness: .99 }));
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  landscape.add(ground);
  const rock = new T.MeshStandardMaterial({ color: 0x454746, roughness: .9 });
  const railMaterial = new T.MeshStandardMaterial({ color: 0x586365, metalness: .8, roughness: .34 });
  const track = new T.Mesh(new T.BoxGeometry(400, .09, 3.2), rock);
  track.position.y = .036;
  track.receiveShadow = true;
  landscape.add(track);
  [-1.17, 1.17].forEach(z => {
    const rail = new T.Mesh(new T.BoxGeometry(400, .11, .073), railMaterial);
    rail.position.set(0, .185, z);
    landscape.add(rail);
  });
  const sleepers = new T.InstancedMesh(new T.BoxGeometry(.22, .09, 2.98),
    new T.MeshStandardMaterial({ color: 0x453531, roughness: .94 }), 220);
  landscape.add(sleepers);
  dummy.rotation.set(0, 0, 0);
  dummy.scale.setScalar(1);
  for (let i = 0; i < sleepers.count; i++) {
    dummy.position.set(i * .71 - 87, .125, 0);
    dummy.updateMatrix();
    sleepers.setMatrixAt(i, dummy.matrix);
  }
  const random = seeded(1936);
  const treeShape = [[.025,-.5],[.025,-.26],[.72,-.26],[.53,-.20],[.34,-.03],[.56,-.075],
    [.34,.12],[.42,.09],[.20,.26],[.24,.23],[0,.5]].map(pair => new T.Vector2(...pair));
  const pine = new T.LatheGeometry(treeShape, 7);
  const vertices = pine.attributes.position;
  const colors = new Float32Array(vertices.count * 3);
  const foliage = new T.Color(0x263937);
  const snow = new T.Color(0x71819b);
  for (let i = 0; i < vertices.count; i++) {
    const height = vertices.getY(i);
    const color = vertices.getZ(i) > 0 && height > -.23 ? snow : foliage;
    colors.set(color.toArray(), i * 3);
  }
  pine.setAttribute('color', new T.BufferAttribute(colors, 3));
  const trees = new T.InstancedMesh(pine, new T.MeshStandardMaterial({
    vertexColors: true, roughness: .95
  }), 124);
  landscape.add(trees);
  const treeData = Array.from({ length: 124 }, (_, i) => ({
    x: random() * size - size * .5, z: (i % 5 === 0 ? 1 : -1) * (5.8 + random() * 20),
    h: 2 + random() * 5, w: .6 + random() * 1.5
  }));
  const mountains = new T.InstancedMesh(new T.IcosahedronGeometry(1, 0), new T.MeshStandardMaterial({ color: 0x2d3a50, roughness: .99 }), 28);
  landscape.add(mountains);
  for (let i = 0; i < 28; i++) {
    dummy.position.set((i - 14) * 11, -.4, -35 - random() * 15);
    dummy.scale.set(6 + random() * 13, 3 + random() * 6, 6);
    dummy.updateMatrix();
    mountains.setMatrixAt(i, dummy.matrix);
  }
  const stars = new T.BufferGeometry();
  const attributes = new Float32Array(400 * 3);
  for (let i = 0; i < attributes.length; i += 3) {
    attributes[i] = random() * 190 - 95;
    attributes[i + 1] = 9 + random() * 52;
    attributes[i + 2] = -55 - random() * 42;
  }
  stars.setAttribute('position', new T.BufferAttribute(attributes, 3));
  scene.add(new T.Points(stars, new T.PointsMaterial({ size: .16, color: 0xb9c9e6, fog: false })));
  const moon = new T.Mesh(new T.SphereGeometry(2.4, 24, 16), new T.MeshBasicMaterial({ color: 0xc3d3ee, fog: false }));
  moon.position.set(-23, 16, -57);
  scene.add(moon);
  const smoke = new T.InstancedMesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({
    transparent: true, depthWrite: false,
    vertexShader: `
      varying vec2 vUv;
      varying float strength;
      void main() {
        vec4 center = modelViewMatrix * instanceMatrix * vec4(0.,0.,0.,1.);
        float size = length(instanceMatrix[0].xyz);
        strength = 1. - smoothstep(.2,.8,size);
        center.xy += position.xy * size;
        vUv = uv;
        gl_Position = projectionMatrix * center;
      }`,
    fragmentShader: `
      varying vec2 vUv;
      varying float strength;
      void main() {
        float r = length(vUv - .5) * 2.;
        float noise = .8 + .2 * sin(vUv.x * 23. + sin(vUv.y * 19.));
        gl_FragColor = vec4(.58,.65,.72, (1. - smoothstep(.14,1.,r)) * noise * strength * .21);
      }`
  }), 46);
  smoke.frustumCulled = false;
  scene.add(smoke);

  function update(time, quality, reduced) {
    const speed = reduced ? 0 : time * 8;
    dummy.rotation.set(0, 0, 0);
    sleepers.position.x = -(speed % .71);
    trees.count = quality.trees;
    for (let i = 0; i < trees.count; i++) {
      const t = treeData[i];
      dummy.position.set(T.MathUtils.euclideanModulo(t.x - speed + size / 2, size) - size / 2, t.h * .39, t.z);
      dummy.scale.set(t.w, t.h, t.w);
      dummy.updateMatrix();
      trees.setMatrixAt(i, dummy.matrix);
    }
    trees.instanceMatrix.needsUpdate = true;
    smoke.count = reduced ? 0 : quality.smoke;
    for (let i = 0; i < smoke.count; i++) {
      const age = (time * .72 + i / smoke.count) % 1;
      dummy.position.set(12 - age * 10, 3.6 + age * 4.1 + Math.sin(i * 2.3) * age * .44, Math.sin(i) * age * 1.3);
      dummy.scale.setScalar(.16 + age * .6);
      dummy.updateMatrix();
      smoke.setMatrixAt(i, dummy.matrix);
    }
    smoke.instanceMatrix.needsUpdate = true;
  }
  return update;
}

export class TrainWorld {
  constructor(canvas, { onRoom, onCharacter, onQuality, onObject }) {
    // A slow frame should advance the cinematic to real elapsed time.
    gsap.ticker.lagSmoothing(0);
    this.canvas = canvas;
    this.onRoom = onRoom;
    this.onCharacter = onCharacter;
    this.onObject = onObject;
    this.onQuality = onQuality;
    this.reduced = matchMedia('(prefers-reduced-motion: reduce)');
    this.scene = new T.Scene();
    this.scene.background = new T.Color(night);
    this.scene.fog = new T.FogExp2(night, .0105);
    this.renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
    this.renderer.outputColorSpace = T.SRGBColorSpace;
    this.renderer.toneMapping = T.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.13;
    this.renderer.shadowMap.type = T.PCFShadowMap;
    const pmrem = new T.PMREMGenerator(this.renderer);
    const roomEnvironment = new RoomEnvironment();
    this.scene.environment = pmrem.fromScene(roomEnvironment, .025).texture;
    this.scene.environmentIntensity = .39;
    roomEnvironment.dispose();
    pmrem.dispose();
    this.camera = new T.PerspectiveCamera(42, 1, .1, 145);
    this.camera.position.set(14, 6, 13);
    this.scene.add(this.camera);
    this.overviewCamera = new T.OrthographicCamera(-12, 12, 6, -6, .1, 145);
    this.controls = new OrbitControls(this.camera, canvas);
    this.controls.enableDamping = true;
    this.controls.enablePan = false;
    this.controls.minDistance = 3.5;
    this.controls.maxDistance = 32;
    this.controls.maxPolarAngle = Math.PI * .491;
    this.controls.target.set(4, 1.4, 0);
    this.controls.addEventListener('start', () => {
      this.cameraFlight?.kill();
      this.autoCamera = false;
    });
    this.train = new T.Group();
    this.scene.add(this.train);
    this.walkways = new T.Group();
    this.train.add(this.walkways);
    const gangwayMaterial = new T.MeshStandardMaterial({ color: 0x263336, metalness: .6, roughness: .48 });
    const deck = new T.BoxGeometry(.78, .09, 1.13);
    for (let i = 0; i < 4; i++) {
      const connection = new T.Mesh(deck, gangwayMaterial);
      connection.position.set(wagonCenter(i) - wagonSpacing / 2, .79, .44);
      this.walkways.add(connection);
    }
    this.ambient = new T.HemisphereLight(0x9daff3, 0x43332a, 1.48);
    this.scene.add(this.ambient);
    this.key = new T.DirectionalLight(0x9ec3ff, 2.15);
    this.key.position.set(6, 11, 6);
    this.key.shadow.camera.left = -7;
    this.key.shadow.camera.right = 7;
    this.key.shadow.camera.top = 6;
    this.key.shadow.camera.bottom = -6;
    this.key.shadow.camera.far = 35;
    this.key.shadow.normalBias = .045;
    this.scene.add(this.key, this.key.target);
    this.interior = new T.PointLight(0xffb16a, 29, 11, 1.5);
    this.interior.position.set(0, 4.4, 2.5);
    this.scene.add(this.interior);
    this.diningLights = [-2.9, 0, 2.9].map(offset => {
      const fixture = new T.PointLight(0xffbf78, 4.7, 5, 1.8);
      fixture.position.set(wagonCenter(diningRoom) + offset, 2.91, -.13);
      fixture.visible = false;
      this.scene.add(fixture);
      return fixture;
    });
    this.landscape = terrain(this.scene);
    this.loader = new GLTFLoader();
    this.woodMaps = undefined;
    this.runner = runnerTexture();
    this.surfaces = new Map(['wood', 'leather', 'velvet', 'carpet'].map(name => [name, surfaceTexture(name)]));
    this.rooms = [];
    this.wheels = [];
    this.characters = [];
    this.menu = true;
    this.autoCamera = true;
    this.room = 0;
    this.frameTimes = [];
    this.scale = 1;
    this.lastRender = 0;
    this.ray = new T.Raycaster();
    this.pointer = new T.Vector2();
    this.quality('medium');
    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(canvas);
    this.pickListeners();
    this.renderer.setAnimationLoop(time => this.frame(time));
    canvas.addEventListener('webglcontextlost', event => {
      event.preventDefault();
      canvas.dispatchEvent(new CustomEvent('cinematic-unavailable', { bubbles: true }));
    });
    canvas.addEventListener('webglcontextrestored', () => this.resize());
  }

  loadDiningMaterials() {
    this.woodMaps ||= Promise.allSettled(['color', 'normal', 'rough'].map(async channel => {
      const url = new URL('./assets/materials/wood-' + channel + '.webp', import.meta.url).href;
      const texture = await new T.TextureLoader().loadAsync(url);
      texture.flipY = false;
      texture.anisotropy = 4;
      if (channel === 'color') texture.colorSpace = T.SRGBColorSpace;
      return texture;
    })).then(results => results.map(result => result.value || null));
    return this.woodMaps;
  }

  async loadRoom(id) {
    const { scene } = await this.loader.loadAsync(asset('wagon-' + id));
    const room = scene.children[0];
    const wood = await this.loadDiningMaterials();
    room.position.x = wagonCenter(id);
    room.userData.room = id;
    room.traverse(child => {
      const material = child.material;
      if (!material) return;
      const texture = this.surfaces.get(material.name);
      if (texture) material.map = texture;
      if (material.name === 'wood' && wood[0]) {
        material.color.setHex(0xd18c73);
        material.map = wood[0];
        material.normalMap = wood[1] || null;
        material.normalScale.set(.27, .27);
        material.roughnessMap = wood[2] || null;
        material.roughness = .67;
      }
      if (material.name === 'diningVelvet' || material.name === 'linen') material.map = this.surfaces.get('velvet');
      if (material.name === 'carpet') {
        material.color.setHex(0xffdcc2);
        material.map = this.runner;
      }
      if (material.transparent) material.depthWrite = false;
    });
    batch(room);
    this.train.add(room);
    this.registerMovingParts(room);
    this.rooms[id] = room;
    this.updateCutaway();
    return room;
  }

  async loadAvatars() {
    const { scene } = await this.loader.loadAsync(asset('avatars'));
    this.avatarModels = Array.from({ length: 5 }, (_, id) => scene.getObjectByName('character-' + id));
  }

  async loadLocomotive() {
    const { scene } = await this.loader.loadAsync(asset('locomotive'));
    this.locomotive = scene.children[0];
    this.locomotive.position.x = 9.2;
    batch(this.locomotive);
    this.train.add(this.locomotive);
    this.registerMovingParts(this.locomotive);
  }

  registerMovingParts(model) {
    model.traverse(child => {
      if (child.name.startsWith('wheel')) this.wheels.push(child);
      if (child.name.startsWith('character-')) {
        const rig = ['head', 'arm-left', 'arm-right', 'leg-left', 'leg-right'].map(name => child.getObjectByName(name));
        if (rig.every(Boolean)) this.characters.push({ person: child, id: Number(child.name.slice(10)), rig });
      }
    });
  }

  pickListeners() {
    let press;
    this.canvas.addEventListener('pointerdown', event => { press = [event.clientX, event.clientY]; });
    this.canvas.addEventListener('pointercancel', () => { press = undefined; });
    this.canvas.addEventListener('pointerup', event => {
      if (!press || Math.hypot(event.clientX - press[0], event.clientY - press[1]) > 7 || this.menu || this.presenting) return;
      const rect = this.canvas.getBoundingClientRect();
      this.pointer.set((event.clientX - rect.left) / rect.width * 2 - 1, -(event.clientY - rect.top) / rect.height * 2 + 1);
      this.ray.setFromCamera(this.pointer, this.isometric ? this.overviewCamera : this.camera);
      const hits = this.ray.intersectObject(this.train, true);
      for (const { object } of hits) {
        if (this.hiddenAncestor(object)) continue;
        let node = object;
        let character;
        let objectName;
        let model;
        while (node && node !== this.train) {
          if (node.name.startsWith('character-')) character = Number(node.name.slice(10));
          const kind = diningObjectKind(node);
          if (kind) { objectName = diningObjectNames[kind]; model = node; }
          if (node.userData.room !== undefined) {
            const selected = this.room === node.userData.room;
            if (selected && objectName) this.onObject?.(objectName, model);
            else if (selected && character !== undefined) this.onCharacter(character);
            else this.onRoom(node.userData.room);
            return;
          }
          node = node.parent;
        }
      }
    });
  }

  nearbyDiningObjects() {
    const found = new Map();
    const position = new T.Vector3();
    this.rooms[diningRoom]?.traverse(item => {
      const kind = diningObjectKind(item);
      if (!kind || this.hiddenAncestor(item)) return;
      const distance = item.getWorldPosition(position).distanceTo(this.camera.position);
      if (distance < (found.get(kind)?.distance ?? Infinity)) {
        found.set(kind, { item, distance });
      }
    });
    return [...found].map(([kind, { item }]) => [diningObjectNames[kind], item]);
  }

  hiddenAncestor(node) {
    for (let item = node; item && item !== this.train; item = item.parent) if (!item.visible) return true;
    return false;
  }

  quality(name) {
    this.settings = qualitySettings[name] || qualitySettings.medium;
    this.scale = 1;
    this.frameTimes = [];
    this.updateDiningLights();
    this.renderer.shadowMap.enabled = Boolean(this.settings.shadows);
    this.key.castShadow = Boolean(this.settings.shadows);
    this.key.shadow.map?.dispose();
    this.key.shadow.map = null;
    this.key.shadow.mapSize.set(this.settings.shadows || 512, this.settings.shadows || 512);
    this.resize();
  }

  resize() {
    const width = this.canvas.clientWidth;
    const height = this.canvas.clientHeight;
    if (!width || !height || !this.settings) return;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    const budget = Math.sqrt(this.settings.pixels / (width * height));
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, this.settings.density, budget) * this.scale);
    this.renderer.setSize(width, height, false);
  }

  setMode(menu, room = this.room, immediate = false, force = false) {
    if (!force && menu === this.menu && (menu || this.room === room)) return;
    this.menu = menu;
    this.room = room;
    this.cutawayRoom = room;
    this.autoCamera = menu;
    this.updateCutaway();
    const x = menu ? 4 : wagonCenter(room);
    this.cameraFlight?.kill();
    const goal = menu ? [14, 5.2, 12] : this.isometric ? [x - 8.2, 9.85, 8.2] : [x + 5.1, 5.8, 7.9];
    const duration = this.reduced.matches || immediate ? 0 : .9;
    this.cameraFlight = gsap.timeline()
      .to(this.camera.position, { x: goal[0], y: goal[1], z: goal[2], duration, ease: 'power2.inOut' })
      .to(this.controls.target, { x, y: 1.65, z: 0, duration, ease: 'power2.inOut' }, 0);
  }

  followShot(x, height, distance) {
    this.camera.position.set(x - distance * .84, height, distance);
    this.controls.target.set(x, 1.5, 0);
    this.camera.lookAt(this.controls.target);
    this.key.position.x = x + 5;
    this.key.target.position.x = x;
    this.interior.position.x = x;
  }

  setCutaway(room) {
    if (this.cutawayRoom === room) return;
    this.cutawayRoom = room;
    this.updateCutaway();
  }

  updateDiningLights() {
    this.diningLights.forEach((light, index) => {
      light.visible = Boolean(!this.menu && this.cutawayRoom === diningRoom && (this.settings.shadows || index === 1));
    });
  }

  updateCutaway() {
    this.walkways.visible = !this.menu;
    this.rooms.forEach((wagon, i) => {
      const cutaway = !this.menu && i === this.cutawayRoom;
      wagon.traverse(child => {
        if (child.name === 'roof' || child.name === 'exterior') child.visible = !cutaway;
        if (child.name === 'cutaway-roof') child.visible = cutaway;
        if (child.name === 'dining-interior-side') child.visible = false;
        if (child.name.startsWith('door-')) {
          gsap.killTweensOf(child.rotation);
          const open = cutaway || (!this.menu && this.presenting && Math.abs(i - this.cutawayRoom) <= 1);
          gsap.to(child.rotation, { y: open ? (child.name === 'door-left' ? -.92 : .92) : 0,
            duration: this.reduced.matches ? 0 : .54, ease: 'power2.inOut' });
        }
      });
    });
    const center = this.menu ? 4 : wagonCenter(this.cutawayRoom);
    this.key.position.x = center + 5;
    this.key.target.position.x = center;
    this.interior.position.set(center, 4.4, 2.5);
    this.interior.intensity = this.menu ? 9 : 27;
    this.updateDiningLights();
  }

  frame(timestamp) {
    if (!this.canvas.clientWidth || !this.canvas.clientHeight || document.hidden || document.querySelector('.cinematic-inspector[open]')) return;
    const elapsed = timestamp - this.lastRender;
    const interval = 1000 / this.settings.fps;
    if (elapsed < interval - 1) return;
    this.lastRender = timestamp - (elapsed % interval);
    const now = timestamp / 1000;
    if (elapsed < 150 && elapsed > 0) this.frameTimes.push(elapsed);
    if (this.frameTimes.length === 60) {
      const average = this.frameTimes.reduce((sum, item) => sum + item, 0) / this.frameTimes.length;
      const next = T.MathUtils.clamp(this.scale + (average > interval * 1.35 ? -.10 : average < interval * 1.10 ? .05 : 0), .6, 1);
      this.frameTimes = [];
      if (next !== this.scale) { this.scale = next; this.resize(); }
      this.onQuality?.(Math.round(1000 / average), this.scale);
    }
    const reduced = this.reduced.matches;
    this.landscape(now, this.settings, reduced);
    if (!reduced) for (const wheel of this.wheels) wheel.rotation.z = -now * 11;
    for (const character of this.characters) this.pose(character, now, reduced);
    if (this.autoCamera && this.menu && !reduced && !this.cameraFlight?.isActive()) {
      this.camera.position.set(11 + Math.sin(now * .23) * 4.2, 4.7 + Math.sin(now * .19) * 1.05, 11 + Math.cos(now * .23) * 2.0);
    }
    if (!this.presenting) this.controls.update();
    if (this.isometric) {
      const camera = this.overviewCamera;
      const aspect = this.camera.aspect;
      const zoom = this.presenting ? .36 : Math.min(.60, .34 / Math.sqrt(Math.min(1, aspect)));
      const halfHeight = this.camera.position.distanceTo(this.controls.target) * zoom;
      camera.left = -halfHeight * this.camera.aspect;
      camera.right = -camera.left;
      camera.top = halfHeight;
      camera.bottom = -halfHeight;
      camera.position.copy(this.camera.position);
      camera.quaternion.copy(this.camera.quaternion);
      camera.updateProjectionMatrix();
      this.renderer.render(this.scene, camera);
    } else {
      this.renderer.render(this.scene, this.camera);
    }
    this.canvas.dataset.rendered = 'true';
  }

  pose({ person, id, rig }, time, reduced) {
    const duty = reduced ? 1 : Math.floor(time / 4.5 + id * .6) % 4;
    const movement = reduced ? 0 : time;
    const [head, leftArm, rightArm, leftLeg, rightLeg] = rig;
    const stride = duty === 0 ? Math.sin(movement * 7) * .5 : 0;
    person.position.x = (id === 3 ? 1.1 : 0) + (duty === 0 ? Math.sin(movement * 1.8) * .60 : 0);
    person.position.y = duty === 1 && !reduced ? .55 : .78 + Math.abs(stride) * .065;
    leftLeg.rotation.x = duty === 1 && !reduced ? -1.02 : stride;
    rightLeg.rotation.x = duty === 1 && !reduced ? -1.02 : -stride;
    head.rotation.z = duty === 2 ? -.19 : 0;
    head.rotation.y = Math.sin(movement * (duty === 3 ? 2.5 : .6) + id) * .23;
    leftArm.rotation.x = duty === 3 ? -.6 + Math.sin(movement * 5) * .24 : -stride;
    rightArm.rotation.x = duty === 2 ? -1.46 : stride;
    rightArm.rotation.z = duty === 2 ? .32 : 0;
  }
}

export { asset };
