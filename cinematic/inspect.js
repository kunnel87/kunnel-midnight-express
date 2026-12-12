import * as T from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import gsap from 'gsap';
import { asset, qualitySettings } from './world.js';

function cardTexture(title, image, back = false) {
  const page = document.createElement('canvas');
  page.width = 512;
  page.height = 720;
  const ctx = page.getContext('2d');
  ctx.fillStyle = back ? '#243b36' : '#ead3a3';
  ctx.fillRect(0, 0, page.width, page.height);
  ctx.strokeStyle = back ? '#d2ad63' : '#715030';
  for (const margin of [18, 30]) {
    ctx.lineWidth = margin === 18 ? 4 : 2;
    ctx.strokeRect(margin, margin, page.width - 2 * margin, page.height - 2 * margin);
  }
  ctx.textAlign = 'center';
  ctx.fillStyle = back ? '#e5c789' : '#39261c';
  ctx.font = '32px Georgia';
  ctx.fillText(back ? 'MIDNIGHT EXPRESS' : 'ERMITTLUNGSAKTE', 256, 91);
  ctx.font = back ? '122px Georgia' : '38px Georgia';
  ctx.fillText(back ? '❖' : title, 256, back ? 392 : 643, 440);
  const texture = new T.CanvasTexture(page);
  texture.colorSpace = T.SRGBColorSpace;
  if (image && !back) {
    const source = new Image();
    source.onload = () => {
      const ratio = Math.min(390 / source.width, 420 / source.height);
      const width = source.width * ratio;
      const height = source.height * ratio;
      ctx.drawImage(source, (512 - width) / 2, 353 - height / 2, width, height);
      texture.needsUpdate = true;
    };
    source.src = image;
  } else if (!back) {
    ctx.font = '108px Georgia';
    ctx.fillText('✦', 256, 390);
    texture.needsUpdate = true;
  }
  return texture;
}

export class Inspector {
  constructor() {
    this.level = 'medium';
    this.serial = 0;
  }

  quality(level) {
    this.level = level;
    if (this.dialog?.open && this.renderer) this.resize();
  }

  setup() {
    this.dialog = document.createElement('dialog');
    this.dialog.className = 'cinematic-inspector';
    this.dialog.innerHTML = `<div class="cinematic-board-top"><strong></strong><button class="secondary" type="button">Umdrehen</button><button type="button">Schließen</button></div><div class="inspection-stage"><canvas aria-label="Drehbare Karte oder Beweismittel"></canvas></div><p role="status"></p>`;
    document.body.append(this.dialog);
    const [flip, close] = this.dialog.querySelectorAll('button');
    flip.onclick = () => {
      if (!this.display) return;
      gsap.to(this.display.rotation, { y: this.display.rotation.y + Math.PI, duration: this.duration(.55), overwrite: true });
    };
    close.onclick = () => this.dialog.close();
    this.dialog.addEventListener('close', () => {
      this.serial++;
      this.renderer?.setAnimationLoop(null);
      this.clear();
    });
    this.canvas = this.dialog.querySelector('canvas');
    this.renderer = new T.WebGLRenderer({ canvas: this.canvas, alpha: false, antialias: true });
    this.renderer.toneMapping = T.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.38;
    this.scene = new T.Scene();
    this.scene.background = new T.Color(0x192521);
    this.scene.add(new T.HemisphereLight(0xffead0, 0x452736, 2.45));
    const key = new T.DirectionalLight(0xffdb9c, 3.2);
    key.position.set(1, 3, 5);
    this.scene.add(key);
    const rim = new T.DirectionalLight(0xb9dbfe, 2.6);
    rim.position.set(-2, 1, -3);
    this.scene.add(rim);
    this.camera = new T.PerspectiveCamera(42, 1, .1, 40);
    this.controls = new OrbitControls(this.camera, this.canvas);
    this.controls.enablePan = false;
    this.controls.enableDamping = true;
    this.controls.minDistance = 1.4;
    this.controls.maxDistance = 7;
    new ResizeObserver(() => this.resize()).observe(this.canvas);
  }

  duration(seconds) {
    return matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : seconds;
  }

  resize() {
    const { clientWidth: width, clientHeight: height } = this.canvas;
    if (!width || !height) return;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, qualitySettings[this.level].density));
    this.renderer.setSize(width, height, false);
  }

  clear() {
    if (!this.display) return;
    gsap.killTweensOf(this.display.rotation);
    this.scene.remove(this.display);
    if (this.display.userData.card) {
      this.display.geometry.dispose();
      this.display.material.forEach(material => {
        material.map?.dispose();
        material.dispose();
      });
    }
    this.display = undefined;
  }

  createCard(title, image) {
    const edge = new T.MeshStandardMaterial({ color: 0xcda56c, roughness: .8 });
    const face = (back = false) => new T.MeshStandardMaterial({ map: cardTexture(title, image, back), roughness: .71 });
    const card = new T.Mesh(new T.BoxGeometry(1.34, 1.88, .055), [edge, edge, edge, edge, face(), face(true)]);
    card.userData.card = true;
    card.rotation.set(-.11, Math.PI - .2, .07);
    gsap.to(card.rotation, { x: 0, y: -.22, z: 0, duration: this.duration(.75), ease: 'power2.out' });
    return card;
  }

  async open({ title, image, evidence, object }) {
    try {
      if (!this.renderer) this.setup();
    } catch { return; }
    this.clear();
    const serial = ++this.serial;
    this.dialog.querySelector('strong').textContent = title;
    const message = this.dialog.querySelector('p');
    message.textContent = '';
    if (!this.dialog.open) this.dialog.showModal();
    this.canvas.setAttribute('aria-label', object ? 'Drehbarer Gegenstand im Speisewagen' : 'Drehbare Spielkarte');
    if (object) {
      const copy = object.clone();
      copy.position.set(0, 0, 0);
      copy.updateMatrixWorld(true);
      const bounds = new T.Box3().setFromObject(copy);
      const size = bounds.getSize(new T.Vector3());
      copy.position.sub(bounds.getCenter(new T.Vector3()));
      this.display = new T.Group();
      this.display.add(copy);
      this.display.scale.setScalar(1.48 / Math.max(size.x, size.y, size.z));
      this.display.rotation.y = -.38;
    } else {
      this.display = this.createCard(title, image);
    }
    this.scene.add(this.display);
    this.camera.position.set(.35, .39, 3.55);
    this.controls.target.set(0, 0, 0);
    this.controls.update();
    this.resize();
    this.renderer.setAnimationLoop(() => {
      if (document.hidden) return;
      this.controls.update();
      this.renderer.render(this.scene, this.camera);
    });
    if (evidence === undefined) return;
    try {
      this.evidence ||= new GLTFLoader().loadAsync(asset('evidence')).catch(error => {
        this.evidence = undefined;
        throw error;
      });
      const { scene } = await this.evidence;
      if (serial !== this.serial) return;
      const model = scene.getObjectByName('evidence-' + evidence);
      if (!model) return;
      this.clear();
      this.canvas.setAttribute('aria-label', 'Drehbares 3D-Beweismittel');
      this.display = model.clone();
      this.display.scale.setScalar(1.35);
      this.display.rotation.y = -.85;
      this.scene.add(this.display);
      gsap.to(this.display.rotation, { y: .32, duration: this.duration(.66), ease: 'power2.out' });
    } catch {
      if (serial === this.serial) message.textContent = 'Beweismittel als Karte verfügbar.';
    }
  }
}
