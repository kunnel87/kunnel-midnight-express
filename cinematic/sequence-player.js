import { selectSources, sequenceDuration, videos } from './action-sequences.js';

export class SequencePlayer {
  constructor({ mode, quality, volume, audio }) {
    Object.assign(this, { mode, quality, volume, audio });
    this.reduced = matchMedia('(prefers-reduced-motion: reduce)');
    this.root = document.createElement('div');
    this.root.className = 'action-cinematic';
    this.root.hidden = true;
    this.root.innerHTML = '<div class="action-cinematic-art" aria-hidden="true"></div><div class="action-cinematic-wash"></div><div class="action-cinematic-copy" role="status"><strong></strong><p></p></div><button type="button" class="secondary">Sequenz überspringen</button>';
    this.art = this.root.firstElementChild;
    this.copy = this.root.querySelector('.action-cinematic-copy');
    this.skip = this.root.querySelector('button');
    document.body.append(this.root);
    this.skip.onclick = () => this.stop();
    document.addEventListener('keydown', event => {
      if (event.key === 'Escape' && this.done) {
        event.preventDefault();
        event.stopImmediatePropagation();
        this.stop();
      }
    }, true);
  }

  get enabled() { return this.mode() !== 'off' && !this.reduced.matches; }

  show(scene, world = false) {
    this.hide();
    this.root.classList.toggle('over-world', world);
    this.root.dataset.sequence = scene.key;
    this.root.dataset.mode = this.mode();
    this.art.style.backgroundImage = 'url("' + scene.image + '")';
    this.copy.querySelector('strong').textContent = scene.title;
    this.copy.querySelector('p').textContent = scene.subtitle;
    this.skip.hidden = world;
    this.root.hidden = false;
    this.audio.cue(scene.cue, 0, this.volume());
    const clip = document.createElement('video');
    const lowPower = matchMedia('(pointer: coarse)').matches || navigator.connection?.saveData;
    const paths = selectSources(videos[scene.key], this.quality(), lowPower, mime => clip.canPlayType(mime));
    if (!paths.length || this.mode() === 'short') return;
    clip.muted = true;
    clip.playsInline = true;
    clip.preload = 'none';
    clip.setAttribute('aria-hidden', 'true');
    for (const path of paths) {
      const source = document.createElement('source');
      source.src = path;
      clip.append(source);
    }
    const show = value => {
      if (this.video === clip) this.root.classList.toggle('has-clip', value);
    };
    clip.onplaying = () => show(true);
    clip.onerror = () => show(false);
    this.root.prepend(clip);
    this.video = clip;
    clip.play().catch(() => show(false));
  }

  duration(scene, world) {
    return sequenceDuration(this.mode(), world, videos[scene.key]?.durationMs);
  }

  play(scene, after) {
    this.stop();
    if (!scene || !this.enabled) {
      after?.();
      return false;
    }
    this.show(scene);
    this.done = after || (() => {});
    this.focus = document.activeElement;
    this.skip.focus();
    const duration = this.duration(scene, false);
    if (this.video) {
      this.fadeTimer = setTimeout(() => this.root.classList.add('is-fading'), duration - 350);
    }
    this.timer = setTimeout(() => this.stop(), duration);
    return true;
  }

  hide() {
    this.root.hidden = true;
    this.root.classList.remove('has-clip', 'is-fading');
    if (this.video) {
      this.video.pause();
      this.video.replaceChildren();
      this.video.removeAttribute('src');
      this.video.load();
      this.video.remove();
      this.video = undefined;
    }
  }

  stop() {
    const done = this.done;
    this.done = undefined;
    clearTimeout(this.timer);
    clearTimeout(this.fadeTimer);
    this.hide();
    if (this.focus?.isConnected) this.focus.focus();
    this.focus = undefined;
    done?.();
  }
}
