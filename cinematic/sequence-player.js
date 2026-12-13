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
    this.retry = document.createElement('button');
    this.retry.type = 'button';
    this.retry.className = 'secondary action-cinematic-retry';
    this.retry.textContent = 'Video abspielen';
    this.retry.hidden = true;
    this.root.append(this.retry);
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
    const media = videos[scene.key];
    this.root.style.setProperty('--cinematic-video-position', media?.position ?? 'center');
    this.root.style.setProperty('--cinematic-image-position', scene.imagePosition ?? 'center');
    this.art.style.backgroundImage = 'url("' + scene.image + '")';
    this.copy.querySelector('strong').textContent = scene.title;
    this.copy.querySelector('p').textContent = scene.subtitle;
    this.skip.hidden = world;
    this.root.hidden = false;
    this.audio.cue(scene.cue, 0, this.volume());
    const clip = document.createElement('video');
    const lowPower = matchMedia('(pointer: coarse)').matches || navigator.connection?.saveData;
    const paths = selectSources(media, this.quality(), lowPower, mime => clip.canPlayType(mime));
    if (!paths.length || (this.mode() === 'short' && scene.key !== 'station-1')) return;
    clip.defaultMuted = true;
    clip.muted = true;
    clip.playsInline = true;
    clip.setAttribute('webkit-playsinline', '');
    clip.preload = 'auto';
    clip.setAttribute('aria-hidden', 'true');
    for (const path of paths) {
      const source = document.createElement('source');
      source.src = path;
      clip.append(source);
    }
    const playbackTime = this.mode() === 'short' ? 2000 : this.duration(scene, false);
    clip.onplaying = () => {
      if (this.video !== clip) return;
      this.retry.hidden = true;
      if (!this.root.classList.contains('has-clip') && this.done) this.schedule(playbackTime, true);
      this.root.classList.add('has-clip');
    };
    clip.onerror = () => {
      if (this.video !== clip) return;
      this.retry.hidden = true;
      this.root.classList.remove('has-clip');
    };
    const start = () => clip.play().catch(error => {
      if (this.video !== clip || world || error.name !== 'NotAllowedError') return;
      this.retry.hidden = false;
      if (this.done) this.schedule(8000);
    });
    this.root.prepend(clip);
    this.video = clip;
    this.retry.onclick = start;
    void start();
  }

  schedule(duration, fade = false) {
    clearTimeout(this.timer);
    clearTimeout(this.fadeTimer);
    this.fadeTimer = fade ? setTimeout(() => this.root.classList.add('is-fading'), duration - 350) : undefined;
    this.timer = setTimeout(() => this.stop(), duration);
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
    this.schedule(this.video ? 6000 : this.duration(scene, false));
    return true;
  }

  hide() {
    this.root.hidden = true;
    this.retry.hidden = true;
    this.retry.onclick = null;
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
