import { TrainWorld } from './world.js';
import { Inspector } from './inspect.js';
import { TrainAudio } from './sound.js';
import { TrainDirector } from './director.js';
import { diningRoom } from './dining-layout.js';
import { SequencePlayer } from './sequence-player.js';
import { resolveSequence } from './action-sequences.js';

const app = document.getElementById('app');
const header = document.querySelector('main > header');
const graphics = document.createElement('label');
graphics.innerHTML = 'Grafikqualität <select id="cinematic-quality"><option value="low">Niedrig</option><option value="medium">Mittel</option><option value="high">Hoch</option><option value="ultra">Ultra</option></select>';
document.querySelector('main > details').append(graphics);
const quality = graphics.querySelector('select');
const stored = localStorage.getItem('midnight-quality');
quality.value = ['low', 'medium', 'high', 'ultra'].includes(stored) ? stored : matchMedia('(pointer: coarse)').matches ? 'low' : 'medium';
const sound = new TrainAudio();
const inspector = new Inspector();
const stage = document.createElement('div');
stage.className = 'cinematic-stage';
stage.innerHTML = '<canvas aria-label="Interaktive Zugansicht"></canvas>';
header.append(stage);

const settings = document.querySelector('main > details');
const cinematicSettings = document.createElement('div');
cinematicSettings.innerHTML = `
  <label>Cinematics <select id="action-cinematic-mode"><option value="full">Vollständig</option><option value="short">Verkürzt</option><option value="off">Deaktiviert</option></select></label>
  <label>Videoqualität <select id="action-cinematic-quality"><option value="auto">Automatisch</option><option value="low">Niedrig</option><option value="high">Hoch</option></select></label>
  <label>Lautstärke der Cinematic-Soundeffekte <input id="action-cinematic-volume" type="range" min="0" max="1" step=".1" value=".7"></label>`;
settings.append(cinematicSettings);
const [sequenceMode, videoQuality, sequenceVolume] = cinematicSettings.querySelectorAll('select, input');
for (const input of [sequenceMode, videoQuality, sequenceVolume]) {
  const saved = localStorage.getItem(input.id);
  if (saved !== null && (input.type === 'range' || [...input.options].some(option => option.value === saved))) input.value = saved;
  input.onchange = () => {
    localStorage.setItem(input.id, input.value);
    if (input === sequenceMode && input.value === 'off') {
      if (replay) stopReplay();
      else if (sequences.done) sequences.stop();
      else if (!sequences.root.hidden && director?.busy) director.skip();
    }
  };
}
const sequences = new SequencePlayer({
  mode: () => sequenceMode.value, quality: () => videoQuality.value,
  volume: () => Number(sequenceVolume.value), audio: sound
});
const aiSpeedLabel = document.createElement('label');
aiSpeedLabel.innerHTML = 'KI-Geschwindigkeit <select><option value="normal">Normal</option><option value="fast">Schnell</option><option value="instant">Sofort</option></select>';
settings.append(aiSpeedLabel);
const aiSpeed = aiSpeedLabel.querySelector('select');
const storedSpeed = localStorage.getItem('midnight-ai-speed');
aiSpeed.value = ['normal', 'fast', 'instant'].includes(storedSpeed) ? storedSpeed : 'fast';
aiSpeed.onchange = () => {
  localStorage.setItem('midnight-ai-speed', aiSpeed.value);
  if (aiSpeed.value === 'instant') stopReplay();
};
const navigation = document.getElementById('nav');
const roomNames = ['Salon', 'Speisewagen', 'Schlafabteil', 'Gepäckwagen', 'Bibliothek'];
const cockpit = document.createElement('section');
cockpit.className = 'immersive-world';
cockpit.hidden = true;
cockpit.setAttribute('aria-label', '3D-Spielwelt');
cockpit.innerHTML = `
  <div class="immersive-viewport"></div>
  <div class="immersive-hud">
    <div class="immersive-top">
      <div class="immersive-route"><strong id="immersive-room"></strong><p id="immersive-turn" role="status"></p><p id="immersive-message"></p></div>
      <div class="immersive-tools">
        <button type="button" data-view="objects" aria-expanded="false" hidden>Objekte</button>
        <button type="button" data-view="fullscreen" aria-label="Vollbild">⛶</button>
        <button type="button" data-view="settings" aria-label="Einstellungen">⚙</button>
        <button type="button" data-view="menu">Menü</button>
      </div>
    </div>
    <div class="immersive-object-list" aria-label="Objekte in Reichweite" hidden></div>
    <div class="immersive-location-controls" aria-label="Waggons"></div>
    <div class="immersive-portraits" aria-label="Ermittlerprofile"></div>
    <nav class="immersive-tabs" aria-label="Spielansichten">
      <button type="button" data-panel="0">Aktionen</button><button type="button" data-panel="1">Notizen</button>
      <button type="button" data-panel="2">Karten</button><button type="button" data-panel="3">Tagebuch</button>
    </nav>
  </div>
  <div class="wagon-blackout" aria-hidden="true"></div>
  <div class="sequence-controls" hidden><span role="status"></span>
    <button type="button">Überspringen</button>
  </div>`;
document.body.append(cockpit);
const view = cockpit.querySelector('.immersive-viewport');
const rooms = cockpit.querySelector('.immersive-location-controls');
const fullscreen = cockpit.querySelector('[data-view="fullscreen"]');

const objects = cockpit.querySelector('[data-view="objects"]');
const objectList = cockpit.querySelector('.immersive-object-list');

const sequenceHUD = cockpit.querySelector('.sequence-controls');
let world, loaded, director, scheduled = false, previous, panel = null;
let inCase = false;
let replay;
sequenceHUD.querySelector('button').onclick = () => replay ? stopReplay() : director?.skip();

function stopReplay() {
  if (!replay) return;
  replay = null;
  app.inert = false;
  sequences.stop();
  cockpit.querySelector('.immersive-route').style.visibility = '';
  director?.skip();
  sequenceHUD.hidden = true;
  cockpit.classList.remove('is-presenting');
  // The actual human turn has already been saved independently of playback.
  const state = playerState();
  if (state.playing) world?.setMode(false, state.room, true, true);
  reschedule();
}

async function playReplay(actions, journey = false) {
  if (!sequences.enabled) return;
  if (!journey && aiSpeed.value === 'instant') actions = actions.filter(step => !step.bot);
  if (!actions.length) return;
  if (replay) { replay.actions.push(...actions); return; }
  if (sequences.done) sequences.stop();
  const session = { actions: [...actions] };
  replay = session;
  app.inert = true;
  cockpit.querySelector('.immersive-route').style.visibility = 'hidden';
  setPanel(null);
  cockpit.classList.add('is-presenting');
  const show = label => {
    sequenceHUD.hidden = false;
    sequenceHUD.querySelector('span').textContent = label;
  };
  const animate = (start, rate) => new Promise(resolve => {
    start(resolve);
    if (director.busy) director.timeline.timeScale(rate);
  });
  try {
    for (const step of session.actions) {
      if (replay !== session) return;
      const stop = ['station', 'tunnel', 'telegram'].includes(step.type);
      if (stop || !inCase || !director) {
        const scene = resolveSequence(step);
        if (scene) await new Promise(done => sequences.play(scene, done));
        continue;
      }
      const rate = step.bot && aiSpeed.value === 'fast' ? 3.5 : 1;
      session.name = step.name;
      session.label = step.label;
      show(`${step.name} · überlegt`);
      await new Promise(resolve => setTimeout(resolve, 420 / rate));
      if (replay !== session) return;
      if (step.from !== step.room) {
        await animate(done => director.move(step.avatar, step.from, step.room, done), rate);
      } else {
        world.setMode(false, step.room, true, true);
        director.showPlayer(step.avatar, step.room);
      }
      if (replay !== session) return;
      if (step.type === 'visit') continue;
      const avatars = playerState().avatars;
      const partner = ['trade', 'neighbor'].includes(step.type) ? avatars[(step.seat + 1) % avatars.length] : undefined;
      await animate(done => presentAction(step, { avatar: step.avatar, room: step.room }, partner, done), rate);
    }
  } finally {
    if (replay === session) stopReplay();
  }
}
window.addEventListener('midnight-solo-replay', event => { void playReplay(event.detail.map(step => ({ ...step, bot: true }))); });
window.addEventListener('midnight-online-replay', event => { void playReplay(event.detail); });

function playerState() {
  if (typeof onlineView !== 'undefined' && onlineView) {
    const { game, player, uid, connected, pending, requested } = onlineView;
    const playerIndex = game?.order?.indexOf(uid) ?? -1;
    const avatars = game?.avatars || game?.order?.map((_, index) => index) || [];
    return {
      key: onlineView.code + ':' + uid,
      room: player?.room,
      playing: Boolean(game?.phase === 'play' && player),
      round: game?.round,
      turn: game?.turn,
      actions: game?.actions,
      challenge: Boolean(player?.challenge),
      message: document.getElementById('online-status')?.textContent || document.getElementById('online-host-status')?.textContent,
      allowed: game?.phase === 'play' && connected && game.active === uid && !pending && !requested && !player?.challenge,
      avatar: avatars[playerIndex] ?? 0,
      avatars,
      receipt: player?.receipt
    };
  }
  const game = typeof g === 'undefined' ? undefined : g;
  const player = game?.players[game.turn];
  const selection = game?.avatar || 0;
  const avatars = Array.from({ length: game?.players.length || 0 }, (_, index) => (selection + index) % 5);
  return {
    key: player,
    room: player?.room,
    playing: Boolean(game?.phase === 'play' && game?.reveal && app.querySelector('.scene')),
    round: game?.round,
    turn: game?.turn,
    actions: game?.actions,
    allowed: game?.phase === 'play' && game?.reveal,
    avatar: avatars[game?.turn] ?? selection,
    avatars
  };
}

function setPanel(index) {
  panel = index;
  document.body.classList.toggle('immersive-panel-open', index !== null);
  cockpit.querySelectorAll('[data-panel]').forEach(button =>
    button.setAttribute('aria-pressed', String(index !== null && Number(button.dataset.panel) === index)));
  if (index !== null && !navigation.hidden) navigation.children[index]?.click();
}

function useFallback() {
  finishView();
  document.body.classList.remove('cinematic-ready');
  document.body.classList.add('cinematic-fallback');
  stage.hidden = true;
  world?.renderer.setAnimationLoop(null);
}

function finishView() {
  if (!inCase) return;
  stopReplay();
  inCase = false;
  director.hide();
  cockpit.hidden = true;
  settings.open = false;
  hideObjects();
  setPanel(null);
  document.body.classList.remove('immersive-playing');
  header.append(stage);
  world.isometric = false;
  world.setMode(true, 0, false, true);
  previous = undefined;
}

function handleRoom(id) {
  const state = playerState();
  if (!state.allowed || director.busy || replay || state.room === id) return;
  // The online renderer exposes the canonical action only on its Actions tab.
  if (!app.querySelector('.roomgallery button') && typeof onlineView !== 'undefined' && onlineView) {
    onlineView.panel = 0;
    onlineView.render();
  }
  const button = app.querySelectorAll('.roomgallery button')[id];
  if (!button || button.disabled) return;
  setPanel(null);
  button.click();
  reschedule();
}

for (const [id, label] of roomNames.entries()) {
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = label;
  button.onclick = () => handleRoom(id);
  rooms.append(button);
}

const portraits = cockpit.querySelector('.immersive-portraits');
const names = typeof vals === 'undefined' ? [] : vals[0];
for (const [index, label] of names.entries()) {
  const button = document.createElement('button');
  button.type = 'button';
  button.setAttribute('aria-label', label);
  const image = new Image();
  image.src = 'portrait' + index + '.jpg';
  image.alt = '';
  button.append(image);
  button.onclick = () => { if (!director.busy && typeof bio === 'function') bio(index); };
  portraits.append(button);
}

function updateWorld(state) {
  if (replay) return;
  if (!state.playing || state.room === undefined) {
    finishView();
    return;
  }
  const fresh = !inCase;
  if (fresh) {
    inCase = true;
    cockpit.hidden = false;
    document.body.classList.add('immersive-playing');
    view.prepend(stage);
    world.isometric = true;
    world.setMode(false, state.room, true, true);
  }
  const seatChanged = previous && state.key !== previous.key;
  const roomChanged = previous && state.room !== previous.room;
  if (seatChanged) {
    director.skip();
    world.setMode(false, state.room, false, true);
  }
  if (roomChanged && !seatChanged) director.move(state.avatar, previous.room, state.room);
  if (!director.busy) director.showPlayer(state.avatar, state.room);

  const visual = state.receipt?.visual;
  const newReceipt = previous && state.receipt?.id !== previous.receipt?.id;
  if (visual && newReceipt && !seatChanged) playAction(visual, state);
  if (state.challenge && !previous?.challenge) setPanel(0);
  previous = state;
  updateHUD(state);
}

function presentAction(visual, state, partner, after) {
  const scene = resolveSequence(visual);
  if (!scene || !sequences.enabled) { after?.(); return false; }
  const done = () => { sequences.hide(); after?.(); };
  if (loaded && inCase && director.action({
    avatar: state.avatar, partner, room: visual.room ?? state.room, returnRoom: state.room, scene,
    duration: sequences.duration(scene, true),
    onShot: () => sequences.show(scene, true)
  }, done)) return true;
  return playStandalone(scene, after);
}

function playStandalone(scene, after) {
  if (!scene || !sequences.enabled) { after?.(); return false; }
  if (sequences.done) sequences.stop();
  const inert = app.inert;
  app.inert = true;
  return sequences.play(scene, () => {
    app.inert = inert && Boolean(replay);
    after?.();
  });
}

function playAction(visual, state, after) {
  const priorPanel = panel;
  const acted = presentAction(visual, { ...state, avatar: state.avatars[visual.actor] ?? state.avatar },
    state.avatars[visual.partner], () => {
      if (inCase && priorPanel !== null) setPanel(priorPanel);
      after?.();
    });
  if (acted && inCase) setPanel(null);
}

window.addEventListener('midnight-stage-action', event => {
  const state = playerState();
  if (!state.playing && typeof onlineView !== 'undefined' && onlineView) return;
  event.preventDefault();
  playAction(event.detail, state, event.detail.after);
});

window.addEventListener('midnight-journey', event => {
  void playReplay(Array.isArray(event.detail) ? event.detail : [event.detail], true);
});

function updateHUD(state) {
  const presenting = director.busy;
  const player = state.turn === undefined ? '' : `Ermittler ${state.turn + 1} · `;
  const total = typeof roundBudget === 'function' ? '/' + roundBudget(state.round) : '';
  for (const [id, value] of [
    ['immersive-room', roomNames[state.room] || ''],
    ['immersive-turn', `${player}Etappe ${state.round}/6 · ${state.actions}${total} Zeit`],
    ['immersive-message', state.message || '']
  ]) {
    const element = document.getElementById(id);
    if (element.textContent !== value) element.textContent = value;
  }
  for (const [index, button] of [...portraits.children].entries()) {
    button.setAttribute('aria-current', String(index === (state.avatars[state.turn] ?? state.avatar)));
  }
  objects.hidden = state.room !== diningRoom || presenting;
  if (objects.hidden) hideObjects();
  [...rooms.children].forEach((button, index) => {
    button.disabled = presenting || !state.allowed || !world.rooms[index];
    button.setAttribute('aria-pressed', String(index === state.room));
  });
}

function hideObjects() {
  objectList.hidden = true;
  objects.setAttribute('aria-expanded', 'false');
}

objects.onclick = () => {
  if (!objectList.hidden) { hideObjects(); return; }
  setPanel(null);
  settings.open = false;
  const nearby = world.nearbyDiningObjects();
  objectList.replaceChildren(...nearby.map(([label, model]) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = label;
    button.onclick = () => {
      hideObjects();
      inspector.open({ title: label, object: model });
    };
    return button;
  }));
  if (!nearby.length) objectList.textContent = 'Hier sind keine Objekte verfügbar.';
  objectList.hidden = false;
  objects.setAttribute('aria-expanded', 'true');
};

cockpit.querySelector('[data-view="menu"]').onclick = () => {
  stopReplay();
  if (typeof onlineView !== 'undefined' && onlineView) onlineView.close();
  else {
    save();
    menu();
  }
};
cockpit.querySelector('[data-view="settings"]').onclick = () => { settings.open = !settings.open; };
fullscreen.hidden = !document.fullscreenEnabled || !document.documentElement.requestFullscreen;
fullscreen.onclick = async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  } catch { /* The stage already fills the viewport on browsers without native fullscreen. */ }
};
cockpit.querySelectorAll('[data-panel]').forEach(button => {
  button.onclick = () => {
    const index = Number(button.dataset.panel);
    if (index === 1 || index === 2) {
      MidnightNotebook.open(index === 2 ? 'hand' : 'notes');
      return;
    }
    if (director.busy || replay) return;
    hideObjects();
    setPanel(panel === index ? null : index);
  };
});
document.addEventListener('keydown', event => {
  if (event.key !== 'Escape' || !inCase || document.querySelector('dialog[open]')) return;
  if (replay) stopReplay();
  else if (director.busy) director.skip();
  else if (!objectList.hidden) hideObjects();
  else if (panel !== null) setPanel(null);
  else if (settings.open) settings.open = false;
});

async function initialize() {
  try {
    world = new TrainWorld(stage.querySelector('canvas'), {
      onRoom: handleRoom,
      onCharacter: id => app.querySelectorAll('.suspects button')[id]?.click(),
      onObject: (label, model) => inspector.open({ title: label, object: model })
    });
    director = new TrainDirector(world, label => {
      sequenceHUD.hidden = !label && !replay;
      sequenceHUD.querySelector('span').textContent = replay
        ? `${replay.name} · ${label === 'Waggonwechsel' ? label : replay.label}` : label;
      cockpit.classList.toggle('is-presenting', Boolean(label || replay));
      if (!replay) updateHUD(playerState());
    }, sound, cockpit.querySelector('.wagon-blackout'));
    world.quality(quality.value);
    inspector.quality(quality.value);
    await world.loadRoom(0);
    loaded = true;
    document.body.classList.add('cinematic-ready');
    update();
    await Promise.allSettled([world.loadLocomotive(), world.loadAvatars(), ...[1, 2, 3, 4].map(id => world.loadRoom(id))]);
    update();
  } catch {
    useFallback();
  }
}

function update() {
  scheduled = false;
  if (!loaded || stage.hidden) return;
  updateWorld(playerState());
  if (inCase && panel === 0) {
    const submenu = app.querySelector('[data-board="locations"] .board-switch button:first-child');
    submenu?.click();
  }
  const evidencePanel = app.querySelector('.evidence');
  const weapon = evidencePanel && ['Dolch', 'Gift', 'Seidenschal', 'Revolver', 'Brieföffner']
    .findIndex(name => new RegExp(`\\b${name}\\b`, 'i').test(evidencePanel.textContent));
  if (evidencePanel && weapon >= 0 && !evidencePanel.querySelector('button')) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'secondary evidence-inspect';
    button.textContent = 'Beweis ansehen';
    button.onclick = () => inspector.open({ title: evidencePanel.firstChild.textContent.trim(), evidence: weapon });
    evidencePanel.append(button);
  }

}
const reschedule = () => {
  if (!scheduled) {
    scheduled = true;
    requestAnimationFrame(update);
  }
};
new MutationObserver(reschedule).observe(app, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'hidden'] });
window.addEventListener('resize', reschedule);
stage.addEventListener('cinematic-unavailable', useFallback);
quality.onchange = () => {
  localStorage.setItem('midnight-quality', quality.value);
  world?.quality(quality.value);
  inspector.quality(quality.value);
};
const ambientSound = document.createElement('button');
ambientSound.className = 'secondary';
ambientSound.type = 'button';
ambientSound.setAttribute('aria-pressed', 'false');
ambientSound.textContent = 'Zugumgebung';
graphics.after(ambientSound);
ambientSound.onclick = () => {
  if (sound.enabled) sound.stop();
  else sound.start();
  ambientSound.setAttribute('aria-pressed', String(sound.enabled));
};
app.addEventListener('click', event => {
  if (director?.busy && event.target.closest('.roomgallery button')) {
    event.preventDefault();
    event.stopPropagation();
  }
}, true);
app.addEventListener('click', event => {
  if (event.target.closest('.suspects button')) sound.cue('step');

});
window.addEventListener('midnight-menu-ambience', event => sound.cue(event.detail));
window.addEventListener('midnight-finale-establish', event => {
  const shot = resolveSequence({ type: 'finale' });
  event.detail.style.backgroundImage = 'url("' + shot.image + '")';
  if (sequences.enabled) sound.cue(shot.cue, 0, Number(sequenceVolume.value));
});
window.addEventListener('midnight-finale-sound', event => {
  if (sequences.enabled) sound.cue(event.detail, 0, Number(sequenceVolume.value));
});
window.addEventListener('midnight-notebook-sound', event => sound.cue(event.detail));
window.addEventListener('midnight-notebook-inspect', event => {
  sound.cue('card');
  inspector.open(event.detail);
});
initialize();
