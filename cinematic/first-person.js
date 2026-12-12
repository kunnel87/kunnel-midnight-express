import * as T from 'three';
import gsap from 'gsap';
import { avatarClothes, avatarSkin, diningEntry, diningRoom, walkDining } from './dining-layout.js';

const eyeHeight = 2.37;
const wagonX = -diningRoom * 9.8;
const movement = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowLeft', 'ArrowDown', 'ArrowRight']);

export class DiningWalk {
  constructor(world, panel, access, audio) {
    this.world = world;
    this.panel = panel;
    this.access = access;
    this.audio = audio;
    this.canvas = world.canvas;
    this.keys = new Set();
    this.look = new T.Euler(0, Math.PI / 2, 0, 'YXZ');
    this.position = { ...diningEntry };
    this.touch = { x: 0, z: 0 };
    this.ui = panel.querySelector('.walk-controls');
    this.stick = panel.querySelector('.walk-stick');
    this.thumb = this.stick.firstElementChild;
    this.status = panel.querySelector('.walk-status');
    this.arms = this.makeArms();
    world.camera.add(this.arms);
    this.bindInput();
  }

  makeArms() {
    const arms = new T.Group();
    this.skin = new T.MeshStandardMaterial({ roughness: .7 });
    this.clothes = new T.MeshStandardMaterial({ roughness: .81 });
    const cuff = new T.MeshStandardMaterial({ color: 0xe6d7bd, roughness: .84 });
    const geometry = new T.CapsuleGeometry(.048, .17, 4, 10);
    for (const side of [-1, 1]) {
      const arm = new T.Group();
      arm.position.set(side * .23, -.28, -.39);
      arm.rotation.set(-1.06, 0, side * .14);
      const sleeves = new T.Mesh(geometry, this.clothes);
      const wrist = new T.Mesh(new T.CylinderGeometry(.047, .047, .032, 10), cuff);
      wrist.position.y = .122;
      const hand = new T.Mesh(new T.SphereGeometry(1, 14, 10), this.skin);
      hand.position.y = .178;
      hand.scale.set(.045, .077, .035);
      const thumb = new T.Mesh(new T.SphereGeometry(1, 10, 8), this.skin);
      thumb.position.set(side * -.038, .175, .007);
      thumb.scale.set(.018, .035, .017);
      arm.add(sleeves, wrist, hand, thumb);
      arms.add(arm);
    }
    arms.visible = false;
    return arms;
  }

  enter(avatar, visitors, key) {
    if (this.active || this.pending) return;
    this.world.cameraFlight?.kill();
    const camera = this.world.camera;
    this.world.controls.enabled = false;
    this.world.walkMode = true;
    this.world.room = diningRoom;
    this.world.menu = false;
    this.world.updateCutaway();
    this.world.showDiningVisitors(visitors);
    this.skin.color.setHex(avatarSkin[avatar] ?? avatarSkin[0]);
    this.clothes.color.setHex(avatarClothes[avatar] ?? avatarClothes[0]);
    if (this.playerKey !== key) {
      this.playerKey = key;
      this.look.set(0, Math.PI / 2, 0);
      this.position = { ...diningEntry };
    }
    this.pending = true;
    this.panel.dataset.walking = 'true';
    this.ui.hidden = false;
    this.renderStatus();
    const start = camera.quaternion.clone();
    const angle = new T.Quaternion().setFromEuler(this.look);
    const blend = { value: 0 };
    const seconds = this.world.reduced.matches ? 0 : .95;
    this.transition = gsap.timeline({ onComplete: () => {
      this.pending = false;
      this.active = true;
      this.arms.visible = true;
      this.renderStatus();
    }});
    this.transition.to(camera.position, {
      x: wagonX + this.position.x, y: eyeHeight, z: this.position.z, duration: seconds, ease: 'power2.inOut'
    }, 0).to(blend, {
      value: 1, duration: seconds, ease: 'power2.inOut',
      onUpdate: () => camera.quaternion.slerpQuaternions(start, angle, blend.value)
    }, 0);
    this.audio.cue('door', -.38);
  }

  exit() {
    if (!this.pending && !this.active) return;
    this.transition?.kill();
    this.pending = this.active = false;
    this.resetInput();
    this.arms.visible = false;
    this.ui.hidden = true;
    delete this.panel.dataset.walking;
    this.world.walkMode = false;
    this.world.controls.enabled = true;
    this.world.setMode(false, diningRoom, false, true);
  }

  resetInput() {
    this.keys.clear();
    this.drag = undefined;
    this.stickPointer = undefined;
    this.touch.x = this.touch.z = 0;
    this.thumb.style.transform = '';
  }

  renderStatus() {
    const canWalk = this.access();
    if (canWalk === this.canWalk && this.status.textContent) return;
    this.canWalk = canWalk;
    this.status.textContent = canWalk ? 'Du bist am Zug.' : 'Du wartest. Umschauen ist möglich.';
    this.stick.setAttribute('aria-disabled', String(!canWalk));
    if (!canWalk) this.keys.clear();
  }

  bindInput() {
    window.addEventListener('keydown', event => {
      if (!this.active || this.panel.hidden || !movement.has(event.code) ||
        event.target.closest?.('input, select, textarea')) return;
      event.preventDefault();
      if (this.access()) this.keys.add(event.code);
    });
    window.addEventListener('keyup', event => this.keys.delete(event.code));
    window.addEventListener('blur', () => this.resetInput());
    this.canvas.addEventListener('pointerdown', event => {
      if (!this.active || event.button > 0) return;
      this.drag = { id: event.pointerId, x: event.clientX, y: event.clientY };
      this.canvas.setPointerCapture(event.pointerId);
    });
    this.canvas.addEventListener('pointermove', event => {
      if (!this.active) return;
      if (this.drag?.id === event.pointerId) {
        this.rotate(event.clientX - this.drag.x, event.clientY - this.drag.y, .005);
        this.drag.x = event.clientX;
        this.drag.y = event.clientY;
      }
    });
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
      this.canvas.addEventListener(type, event => {
        if (this.drag?.id === event.pointerId) this.drag = undefined;
      });
      this.stick.addEventListener(type, event => {
        if (this.stickPointer !== event.pointerId) return;
        this.stickPointer = undefined;
        this.touch.x = this.touch.z = 0;
        this.thumb.style.transform = '';
      });
    }
    this.stick.addEventListener('pointerdown', event => {
      if (!this.active || !this.access() || this.stickPointer !== undefined) return;
      this.stickPointer = event.pointerId;
      this.stick.setPointerCapture(event.pointerId);
      this.moveStick(event);
    });
    this.stick.addEventListener('pointermove', event => {
      if (this.stickPointer === event.pointerId) this.moveStick(event);
    });
  }

  rotate(dx, dy, sensitivity) {
    this.look.y -= dx * sensitivity;
    this.look.x = T.MathUtils.clamp(this.look.x - dy * sensitivity, -1.32, 1.32);
  }

  moveStick(event) {
    const bounds = this.stick.getBoundingClientRect();
    const x = event.clientX - bounds.left - bounds.width / 2;
    const z = event.clientY - bounds.top - bounds.height / 2;
    const reach = bounds.width * .32;
    const divisor = Math.max(reach, Math.hypot(x, z));
    this.touch.x = x / divisor;
    this.touch.z = z / divisor;
    this.thumb.style.transform = `translate(${this.touch.x * reach}px,${this.touch.z * reach}px)`;
  }

  step(dt, time) {
    if (!this.active) return;
    this.renderStatus();
    const down = (...keys) => Number(keys.some(key => this.keys.has(key)));
    const x = this.touch.x + down('KeyD', 'ArrowRight') - down('KeyA', 'ArrowLeft');
    const z = this.touch.z + down('KeyS', 'ArrowDown') - down('KeyW', 'ArrowUp');
    const length = Math.max(1, Math.hypot(x, z));
    const rate = 2.2 * dt / length;
    const sin = Math.sin(this.look.y);
    const cos = Math.cos(this.look.y);
    const next = this.canWalk ? walkDining(this.position, (x * cos + z * sin) * rate, (-x * sin + z * cos) * rate) : this.position;
    const moved = next.x !== this.position.x || next.z !== this.position.z;
    this.position = next;
    if (moved && time > (this.nextStep || 0)) {
      this.audio.cue('step', this.leftStep ? -.25 : .25);
      this.leftStep = !this.leftStep;
      this.nextStep = time + .37;
    }
    const sway = this.world.reduced.matches ? 0 : Math.sin(time * (moved ? 10 : 2)) * (moved ? .021 : .008);
    this.arms.position.y = sway;
    const camera = this.world.camera;
    camera.position.set(wagonX + next.x, eyeHeight + sway, next.z);
    camera.quaternion.setFromEuler(this.look);
    this.world.interior.position.x = wagonX + next.x * .58;
  }
}
