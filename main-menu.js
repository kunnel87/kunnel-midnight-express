const MidnightMenu = (() => {
  const scenes = [
    { id: 'night', image: 'salon.jpg', side: 'left', effect: 'snow', cue: 'steam', clip: 'night-journey.mp4' },
    { id: 'dining', image: 'room1.jpg', side: 'right', effect: 'glow', clip: 'dining-car.mp4' },
    { id: 'travellers', image: 'room0.jpg', side: 'left', effect: 'rain', clip: 'travellers.mp4' }
  ];
  // Enable a clip per scene only when its file is present in media/menu/.
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const pointer = matchMedia('(pointer: fine)');
  const small = matchMedia('(max-width: 700px)');
  const icons = {
    start: '<path d="M5 8h14v9H5zM7 6h10M8 3h8v3M5 13h14M8 17l-2 4m10-4 2 4M8 15h1m6 0h1"/>',
    resume: '<path d="M8 4h12v16H8zM4 7v12m7-11h6m-6 4h6m-6 4h4"/><path d="m4 8 2-2-2-2"/>',
    online: '<path d="M4 9h6v6H4zM14 9h6v6h-6zM10 12h4M7 6V3m10 3V3M7 18v3m10-3v3"/>',
    guide: '<path d="M3 5c4-1 6 0 9 2 3-2 5-3 9-2v13c-4-1-6 0-9 2-3-2-5-3-9-2zM12 7v13M6 9l3 1m6 0 3-1"/>',
    settings: '<path d="M3 6h18M3 12h18M3 18h18M8 3v6m8 0v6m-6 0v6"/>'
  };
  const labels = {
    start: 'Neue Reise', resume: 'Reise fortsetzen', online: 'Online spielen',
    guide: 'Spielanleitung', settings: 'Einstellungen'
  };

  function markup(fields, guide, hasSave) {
    return `
      <section class="start-panel living-menu" data-placement="left" data-scene="night" aria-label="Hauptmenü">
        <div class="living-scenes" aria-hidden="true">
          ${scenes.map((scene, index) => `<div class="living-scene ${index ? '' : 'is-current'}" data-art="${scene.id}">
            <img class="living-photo" src="${scene.image}" alt="" ${index ? 'decoding="async"' : 'fetchpriority="high"'}>
            ${scene.id === 'travellers' ? '<div class="living-portraits"><img src="portrait1.jpg" alt=""><img src="portrait0.jpg" alt=""></div>' : ''}
            <i class="living-mist"></i><i class="living-light"></i>
          </div>`).join('')}
          <canvas class="living-weather"></canvas>
        </div>
        <div class="living-shade" aria-hidden="true"></div>
        <div class="living-menu-content">
          <div class="living-title">
            <p>Kunnel <span aria-hidden="true">◆</span> 1936</p>
            <h1>Midnight<br>Express</h1>
          </div>
          <nav class="living-actions" aria-label="Reise">
            ${Object.entries(labels).map(([id, label]) => `<button type="button" data-menu-action="${id}" ${id === 'resume' && !hasSave ? 'disabled' : ''}>
              <span class="living-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor"
                stroke-width="1.25" stroke-linecap="round" stroke-linejoin="round">${icons[id]}</svg></span>
              <span>${label}</span>
            </button>`).join('')}
          </nav>
        </div>
      </section>
      <dialog class="living-setup" aria-labelledby="living-setup-title">
        <form>
          <h2 id="living-setup-title">Neue Reise</h2>
          <div class="living-setup-fields">${fields}</div>
          <button type="submit">Reise beginnen</button>
          <button type="button" class="secondary" data-setup-close>Zurück</button>
        </form>
      </dialog>
      <div class="living-guide" hidden>${guide}</div>`;
  }

  const app = document.getElementById('app');
  const settings = document.querySelector('main > details');
  const sound = document.getElementById('sound');
  const toolbar = sound.parentElement;
  let active;
  let interval;
  let frame;
  let video;
  let fadeCleanup;
  let current = 0;
  let refreshWeather;
  let reducedDevice = false;

  function lowPower() {
    return (navigator.deviceMemory ?? 8) <= 2 || (navigator.hardwareConcurrency ?? 8) <= 4;
  }

  function showScene(next) {
    const previous = current;
    current = next;
    clearTimeout(fadeCleanup);
    const scene = scenes[current];
    active.dataset.scene = scene.id;
    active.dataset.placement = scene.side;
    const elements = active.querySelectorAll('.living-scene');
    elements.forEach((element, index) => {
      element.classList.toggle('is-outgoing', !motion.matches && previous !== next && index === previous);
      element.classList.toggle('is-current', index === next);
    });
    if (previous !== next && !motion.matches) {
      fadeCleanup = setTimeout(() => elements[previous].classList.remove('is-outgoing'), 2650);
    }
    video?.remove();
    video = undefined;
    if (scene.videoEnabled && !reducedDevice && !motion.matches) {
      const clip = document.createElement('video');
      clip.src = 'media/menu/' + scene.clip;
      clip.loop = clip.muted = clip.playsInline = true;
      clip.preload = 'metadata';
      clip.setAttribute('aria-hidden', 'true');
      clip.addEventListener('playing', () => clip.classList.add('is-playing'), { once: true });
      clip.addEventListener('error', () => clip.remove(), { once: true });
      elements[next].querySelector('.living-photo').after(clip);
      video = clip;
      clip.play().catch(() => clip.remove());
    }
    if (scene.cue && !motion.matches) window.dispatchEvent(new CustomEvent('midnight-menu-ambience', { detail: scene.cue }));
  }

  function configureAtmosphere(menu) {
    reducedDevice = lowPower();
    menu.classList.toggle('living-lightweight', reducedDevice);
    const canvas = menu.querySelector('.living-weather');
    const context = canvas.getContext('2d');
    const flakes = Array.from({ length: small.matches ? 24 : 44 }, () => ({
      x: Math.random(), y: Math.random(), size: .3 + Math.random() * 1.2
    }));
    let width, height, last = 0;
    refreshWeather = () => {
      width = canvas.width = Math.ceil(menu.clientWidth / 2);
      height = canvas.height = Math.ceil(menu.clientHeight / 2);
    };
    refreshWeather();
    const update = now => {
      frame = requestAnimationFrame(update);
      if (now - last < 42) return;
      const elapsed = Math.min(now - last, 70);
      last = now;
      context.clearRect(0, 0, width, height);
      const effect = scenes[current].effect;
      if (effect === 'glow') return;
      const rain = effect === 'rain';
      context.fillStyle = rain ? '#b6c8cf28' : '#f6e8d2a0';
      for (const flake of flakes) {
        flake.y = (flake.y + elapsed * (rain ? .00064 : .000034) * flake.size) % 1;
        flake.x = (flake.x + 1 - elapsed * (rain ? .00007 : .000025)) % 1;
        if (rain) context.fillRect(flake.x * width, flake.y * height, .5, 5 * flake.size);
        else if (flake.y < .53) context.fillRect(flake.x * width, flake.y * height, flake.size, flake.size);
      }
    };
    if (context && !reducedDevice && !motion.matches && !document.hidden) frame = requestAnimationFrame(update);
    if (!motion.matches && !document.hidden) {
      interval = setInterval(() => showScene((current + 1) % scenes.length), reducedDevice ? 22000 : 15000);
    }
  }

  function stopMotion() {
    clearInterval(interval);
    cancelAnimationFrame(frame);
    video?.pause();
    refreshWeather = undefined;
  }

  function mount(menu) {
    settings.open = false;
    settings.insertBefore(sound, settings.querySelector('summary').nextSibling);
    const setup = app.querySelector('.living-setup');
    setup.querySelector('form').onsubmit = event => {
      event.preventDefault();
      setup.close();
      start();
    };
    setup.querySelector('[data-setup-close]').onclick = () => setup.close();
    menu.querySelector('[data-menu-action="start"]').onclick = () => setup.showModal();
    menu.querySelector('[data-menu-action="resume"]').onclick = () => resume();
    menu.querySelector('[data-menu-action="online"]').onclick = () => onlineLobby();
    menu.querySelector('[data-menu-action="guide"]').onclick = () => app.querySelector('.living-guide summary').click();
    menu.querySelector('[data-menu-action="settings"]').onclick = () => {
      settings.open = !settings.open;
      if (settings.open) sound.focus();
    };
    menu.addEventListener('pointermove', event => {
      if (!pointer.matches || small.matches || reducedDevice || motion.matches) return;
      menu.style.setProperty('--shift-x', `${(event.clientX / innerWidth - .5) * 11}px`);
      menu.style.setProperty('--shift-y', `${(event.clientY / innerHeight - .5) * 8}px`);
    });
    configureAtmosphere(menu);
    showScene(0);
  }

  new MutationObserver(() => {
    const menu = app.querySelector('.living-menu');
    if (menu === active) return;
    if (active) {
      stopMotion();
      clearTimeout(fadeCleanup);
      video?.remove();
      video = undefined;
      toolbar.append(sound);
      settings.open = false;
    }
    active = menu;
    document.body.classList.toggle('living-menu-active', Boolean(menu));
    if (active) mount(active);
  }).observe(app, { childList: true });

  addEventListener('resize', () => refreshWeather?.());
  const restart = () => {
    if (!active) return;
    stopMotion();
    configureAtmosphere(active);
    if (!document.hidden) showScene(motion.matches ? 0 : current);
  };
  document.addEventListener('visibilitychange', restart);
  motion.addEventListener?.('change', restart);
  document.addEventListener('keydown', event => {
    if (active && event.key === 'Escape' && settings.open && !document.querySelector('dialog[open]')) {
      settings.open = false;
      active.querySelector('[data-menu-action="settings"]').focus();
    }
  });

  return { markup };
})();
