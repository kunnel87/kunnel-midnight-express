import * as T from 'three';
import gsap from 'gsap';
import { wagonCenter } from './dining-layout.js';
import { aisle, idleX, exitThreshold, arrivalPath } from './wagon-path.js';
const floor = .78;
const walkingSpeed = 1.35;
const jointNames = ['leftArm', 'rightArm', 'leftLeg', 'rightLeg', 'head'];
const jointPrefixes = ['arm-left', 'arm-right', 'leg-left', 'leg-right', 'head'];
function modelRig(model) {
  const rig = {};
  model.traverse(part => {
    const index = jointPrefixes.findIndex(prefix => part.name.startsWith(prefix));
    if (index >= 0) rig[jointNames[index]] = part;
  });
  return rig;
}

export class TrainDirector {
  constructor(world, onState, audio, blackout) {
    this.world = world;
    this.onState = onState;
    this.audio = audio;
    this.blackout = blackout;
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
    this.placePlayer(room);
  }

  placePlayer(room) {
    if (!this.player) return;
    const x = wagonCenter(room) + idleX;
    this.player.model.visible = true;
    this.player.model.position.set(x, floor, aisle);
    this.player.model.rotation.y = Math.PI / 2;
    this.marker.position.set(x, .875, aisle);
    this.marker.visible = true;
  }

  move(avatar, from, to, after) {
    if (this.busy || from === to) { after?.(); return; }
    this.showPlayer(avatar, from);
    const actor = this.player;
    if (!actor || this.world.reduced.matches) {
      this.placePlayer(to);
      this.world.setMode(false, to, this.world.reduced.matches, true);
      after?.();
      return;
    }

    const center = wagonCenter(from);
    const start = center + idleX;
    const direction = Math.sign(wagonCenter(to) - center);
    const exit = center + direction * exitThreshold;
    const distance = Math.abs(exit - start);
    const stride = { distance: 0 };
    const arrival = arrivalPath(to, direction);
    this.begin('Waggonwechsel', to, () => {
      this.blackout.style.opacity = '0';
      this.resetRig(actor);
      this.placePlayer(to);
    }, after);
    const timeline = this.timeline;
    timeline.to(stride, {
      distance, duration: distance / walkingSpeed, ease: 'none',
      onUpdate: () => {
        const x = start + direction * stride.distance;
        const step = Math.sin(stride.distance * 7) * Math.min(1, (distance - stride.distance) * 5);
        actor.model.position.set(x, floor + Math.abs(step) * .023, aisle);
        this.marker.position.x = x;
        actor.model.rotation.y = direction * Math.PI / 2;
        this.rotation(actor, 'leftLeg', step * .34);
        this.rotation(actor, 'rightLeg', -step * .34);
        this.rotation(actor, 'leftArm', -step * .21);
        this.rotation(actor, 'rightArm', step * .21);
        this.world.followShot(center + (x - start) * .65, 9.85, 8.2);
      }
    }).call(() => this.audio.cue('door', -direction * .45))
      .to(this.blackout, { opacity: 1, duration: .24, ease: 'power1.inOut' })
      .addPause('>', () => {
        this.blackout.style.opacity = '1';
        this.resetRig(actor);
        this.positionArrival(actor, arrival[0], direction * Math.PI / 2, 0);
        this.world.setMode(false, to, true, true);
        this.world.camera.lookAt(this.world.controls.target);
        setTimeout(() => {
          if (this.busy && this.timeline === timeline) timeline.resume();
        }, 120);
      })
      .to(this.blackout, { opacity: 0, duration: .32, ease: 'power1.inOut' });
    this.animateArrival(timeline, actor, arrival);
  }

  positionArrival(actor, point, heading, step) {
    actor.model.position.set(point.x, floor + Math.abs(step) * .023, point.z);
    actor.model.rotation.y = heading;
    this.marker.position.set(point.x, .875, point.z);
    this.rotation(actor, 'leftLeg', step * .34);
    this.rotation(actor, 'rightLeg', -step * .34);
    this.rotation(actor, 'leftArm', -step * .21);
    this.rotation(actor, 'rightArm', step * .21);
  }

  animateArrival(timeline, actor, points) {
    const segments = points.slice(1).map((end, index) => {
      const start = points[index];
      const dx = end.x - start.x;
      const dz = end.z - start.z;
      return { start, dx, dz, length: Math.hypot(dx, dz), heading: Math.atan2(dx, dz) };
    });
    let walked = 0;
    let heading = Math.sign(segments[0].dx) * Math.PI / 2;
    for (const [index, segment] of segments.entries()) {
      const { start, dx, dz, length } = segment;
      const last = index === segments.length - 1;
      const progress = { value: 0 };
      const offset = walked;
      const turn = Math.atan2(Math.sin(segment.heading - heading), Math.cos(segment.heading - heading));
      const initialHeading = heading;
      timeline.to(progress, {
        value: 1,
        duration: length / (walkingSpeed * (last ? .9 : 1)),
        ease: last ? fraction => (fraction - 2.5 * Math.max(0, fraction - .8) ** 2) / .9 : 'none',
        onUpdate: () => {
          const covered = length * progress.value;
          const weight = Math.min(1, (offset + covered) * 5, last ? (length - covered) * 5 : 1);
          const step = Math.sin((offset + covered) * 7) * weight;
          const facing = initialHeading + turn * Math.min(1, covered * 7);
          this.positionArrival(actor, { x: start.x + dx * progress.value, z: start.z + dz * progress.value }, facing, step);
        }
      });
      walked += length;
      heading += turn;
    }
    const turn = Math.atan2(Math.sin(Math.PI / 2 - heading), Math.cos(Math.PI / 2 - heading));
    if (Math.abs(turn) > .001) {
      timeline.to(actor.model.rotation, { y: heading + turn, duration: .24, ease: 'power1.inOut' });
    }

  }

  action({ avatar, partner, room, returnRoom, scene, duration, onShot }, after) {
    if (this.busy) this.skip();
    if (!scene || !duration || this.world.reduced.matches) return false;
    const actor = this.character(avatar);
    if (!actor) return false;
    const other = Number.isInteger(partner) ? this.character(partner) : null;
    const center = wagonCenter(room);
    if (this.player) this.player.model.visible = false;
    this.marker.visible = false;
    actor.model.position.set(center + idleX, floor, aisle);
    actor.model.rotation.y = Math.PI / 2;
    if (other) {
      other.model.position.set(center - .55, floor, aisle - .14);
      other.model.rotation.y = Math.PI / 2;
    }

    this.world.setCutaway(room);
    const shot = { value: 0 };
    const position = center + scene.point;
    this.begin(scene.title, returnRoom, () => {
      this.card.visible = false;
      actor.model.removeFromParent();
      other?.model.removeFromParent();
      if (this.player) this.player.model.visible = true;
      this.marker.visible = Boolean(this.player);
    }, after);

    this.timeline.to(shot, {
      value: 1, duration: Math.min(.53, duration / 3), ease: 'power1.inOut',
      onUpdate: () => {
        const step = Math.sin(shot.value * Math.PI) * .32;
        this.positionArrival(actor, { x: T.MathUtils.lerp(center + idleX, position, shot.value), z: aisle },
          Math.PI / 2, step);
      }
    }).call(() => {
      actor.model.rotation.y = -Math.PI / 2;
      if (scene.pose === 'trade' && other) {
        this.card.visible = true;
        this.card.position.set(position, 1.71, aisle);
      }
      onShot?.();
    }).fromTo(shot, { value: 0 }, {
      value: 1, duration, immediateRender: false, ease: 'power1.inOut',
      onUpdate: () => {
        const progress = shot.value;
        const look = Math.sin(Math.PI * progress);
        this.world.followShot(center - progress * .38, 4.85 - look * .6, 4.9 - look * .65);
        this.rotation(actor, 'head', ['think', 'inspect'].includes(scene.pose) ? look * .34 : 0);
        this.rotation(actor, 'rightArm', -.36 - look * (scene.pose === 'trade' ? .92 : .37));
        if (other) this.rotation(other, 'leftArm', -.29 - look * .44);
        if (this.card.visible) {
          this.card.position.set(T.MathUtils.lerp(position, center - .5, progress), 1.71 + look * .12, aisle - .045);
          this.card.rotation.y = progress * 1.4;
        }
      }
    });
    return true;
  }

  rotation(actor, joint, angle) {
    if (actor.rig[joint]) actor.rig[joint].rotation.x = angle;
  }

  resetRig(actor) {
    for (const joint of jointNames) this.rotation(actor, joint, 0);
  }

  begin(label, returnRoom, done, after) {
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
      after?.();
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
