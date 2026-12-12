import * as T from 'three';
import gsap from 'gsap';
import { wagonCenter, wagonSpacing } from './dining-layout.js';
const floor = .78;
const aisle = .045;
const jointNames = ['leftArm', 'rightArm', 'leftLeg', 'rightLeg', 'head'];
const jointPrefixes = ['arm-left', 'arm-right', 'leg-left', 'leg-right', 'head'];
const actionTitles = {
  investigate: 'Untersuchung', neighbor: 'Befragung', trade: 'Kartentausch', clock: 'Uhrzeit abgleichen'
};

function modelRig(model) {
  const rig = {};
  model.traverse(part => {
    const index = jointPrefixes.findIndex(prefix => part.name.startsWith(prefix));
    if (index >= 0) rig[jointNames[index]] = part;
  });
  return rig;
}

export class TrainDirector {
  constructor(world, onState, audio) {
    this.world = world;
    this.onState = onState;
    this.audio = audio;
    const geometry = new T.BoxGeometry(.145, .012, .206);
    const material = new T.MeshStandardMaterial({ color: 0xe7d2a3, roughness: .64 });
    this.card = new T.Mesh(geometry, material);
    this.card.visible = false;
    this.world.scene.add(this.card);
    const marker = new T.Mesh(new T.RingGeometry(.305, .332, 38), new T.MeshBasicMaterial({
      color: 0xf6c676, transparent: true, opacity: .85, side: T.DoubleSide, depthWrite: false
    }));
    marker.rotation.x = -Math.PI / 2;
    marker.visible = false;
    this.marker = marker;
    this.world.scene.add(marker);

  }

  character(id) {
    const model = this.world.avatarModels?.[id]?.clone();
    if (!model) return null;
    this.world.scene.add(model);
    return { model, rig: modelRig(model) };
  }

  showPlayer(avatar, room) {
    if (this.busy) return;
    if (this.identity !== avatar || !this.player) {
      this.player?.model.removeFromParent();
      this.player = this.character(avatar);
      this.identity = avatar;
    }
    if (this.player) {
      this.player.model.visible = true;
      this.player.model.position.set(wagonCenter(room) + .35, floor, aisle);
      this.player.model.rotation.y = Math.PI / 2;
      this.marker.position.set(wagonCenter(room) + .35, .875, aisle);
      this.marker.visible = true;
    }
  }

  move(avatar, from, to) {
    this.skip();
    this.showPlayer(avatar, from);
    const actor = this.player;
    if (!actor || this.world.reduced.matches) {
      this.showPlayer(avatar, to);
      this.world.setMode(false, to, this.world.reduced.matches, true);
      return;
    }
    const start = wagonCenter(from) + .35;
    const end = wagonCenter(to) + .35;
    const progress = { value: 0 };
    const seconds = Math.min(3.1, 1.22 + Math.abs(to - from) * .44);
    const direction = Math.sign(end - start);
    this.begin('Waggonwechsel', to, () => {
      this.resetRig(actor);
      this.showPlayer(avatar, to);
    });
    this.timeline.to(progress, {
      value: 1, duration: seconds, ease: 'power1.inOut',
      onUpdate: () => {
        const amount = progress.value;
        const x = T.MathUtils.lerp(start, end, amount);
        const step = Math.sin(amount * Math.abs(end - start) * 4.1);
        actor.model.position.set(x, floor + Math.abs(step) * .035, aisle);
        this.marker.position.x = x;
        actor.model.rotation.y = direction * Math.PI / 2;
        this.rotation(actor, 'leftLeg', step * .40);
        this.rotation(actor, 'rightLeg', -step * .40);
        this.rotation(actor, 'leftArm', -step * .27);
        this.rotation(actor, 'rightArm', step * .27);
        this.world.followShot(x, 7.15, 7.1);
        this.world.setCutaway(Math.max(0, Math.min(4, Math.round(-x / wagonSpacing))));
      }
    });
  }

  action({ type, avatar, partner, room, returnRoom }, after) {
    if (this.busy) this.skip();
    const label = actionTitles[type];
    const other = Number.isInteger(partner) ? this.character(partner) : null;
    const actor = this.character(avatar);
    if (!actor || !label || this.world.reduced.matches) {
      actor?.model.removeFromParent();
      other?.model.removeFromParent();
      after?.();
      return false;
    }
    const center = wagonCenter(room);
    if (this.player) this.player.model.visible = false;
    this.marker.visible = false;
    actor.model.position.set(center + .55, floor, aisle);
    actor.model.rotation.y = -Math.PI / 2;
    if (other) {
      other.model.position.set(center - .55, floor, aisle - .14);
      other.model.rotation.y = Math.PI / 2;
    }
    this.world.setCutaway(room);
    const shot = { value: 0 };
    this.begin(label, returnRoom, () => {
      this.card.visible = false;
      actor.model.removeFromParent();
      other?.model.removeFromParent();
      if (this.player) this.player.model.visible = true;
      this.marker.visible = Boolean(this.player);
      after?.();
    });
    this.timeline.to(shot, {
      value: 1, duration: 1.72, ease: 'power1.inOut',
      onUpdate: () => {
        const progress = shot.value;
        const look = Math.sin(Math.PI * progress);
        this.world.followShot(center - progress * .45, 4.8 - look * .83, 4.72 - look * .9);
        this.rotation(actor, 'head', type === 'investigate' || type === 'clock' ? look * .27 : 0);
        this.rotation(actor, 'rightArm', -.36 - look * (type === 'trade' ? .92 : .37));
        if (other) this.rotation(other, 'leftArm', -.29 - look * .44);
        if (type === 'trade') {
          this.card.visible = progress > .27 && progress < .79;
          this.card.position.set(center + .44 - .88 * progress, 1.71 + look * .12, aisle - .045);
          this.card.rotation.y = progress * 1.4;
        }
      }
    });
    this.audio.cue(type === 'trade' ? 'card' : 'step');
    return true;
  }

  rotation(actor, joint, angle) {
    if (actor.rig[joint]) actor.rig[joint].rotation.x = angle;
  }

  resetRig(actor) {
    for (const joint of jointNames) this.rotation(actor, joint, 0);
  }

  begin(label, returnRoom, done) {
    this.busy = true;
    this.world.presenting = true;
    this.world.controls.enabled = false;
    this.world.cameraFlight?.kill();
    this.onState(label);
    this.finish = () => {
      this.finish = null;
      this.busy = false;
      this.world.presenting = false;
      this.world.controls.enabled = true;
      done();
      this.world.setMode(false, returnRoom, true, true);
      this.onState('');
    };
    this.timeline = gsap.timeline({ onComplete: () => this.finish?.() });
  }

  skip() {
    this.timeline?.kill();
    this.finish?.();
  }

  hide() {
    this.skip();
    if (this.player) this.player.model.visible = false;
    this.marker.visible = false;
  }
}
