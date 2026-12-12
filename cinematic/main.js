import { TrainWorld } from './world.js';
import { Inspector } from './inspect.js';
import { TrainAudio } from './sound.js';
import { DiningWalk } from './first-person.js';
import { diningRoom } from './dining-layout.js';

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
        <button type="button" data-view="perspective">Zugübersicht</button>
        <button type="button" data-view="objects" aria-expanded="false" hidden>Objekte</button>
        <button type="button" data-view="fullscreen" aria-label="Vollbild">⛶</button>
        <button type="button" data-view="settings" aria-label="Einstellungen">⚙</button>
        <button type="button" data-view="menu">Menü</button>
      </div>
    </div>
    <div class="immersive-object-list" aria-label="Objekte in Reichweite" hidden></div>
    <div class="immersive-location-controls" aria-label="Waggons"></div>
    <nav class="immersive-tabs" aria-label="Spielansichten">
      <button type="button" data-panel="0">Aktionen</button><button type="button" data-panel="1">Notizen</button>
      <button type="button" data-panel="2">Karten</button><button type="button" data-panel="3">Tagebuch</button>
    </nav>
  </div>
  <div class="walk-controls" hidden><span class="walk-status" role="status"></span>
    <span class="walk-help">WASD · Maus ziehen</span>
    <div class="walk-stick" role="group" aria-label="Joystick für Bewegung"><span></span></div>
  </div>`;
document.body.append(cockpit);
const view = cockpit.querySelector('.immersive-viewport');
const rooms = cockpit.querySelector('.immersive-location-controls');
const perspective = cockpit.querySelector('[data-view="perspective"]');
const fullscreen = cockpit.querySelector('[data-view="fullscreen"]');

const objects = cockpit.querySelector('[data-view="objects"]');
const objectList = cockpit.querySelector('.immersive-object-list');

let world, loaded, walk, scheduled = false, previous, panel = null;
let travellingTo, preferOverview = false, inCase = false;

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
      visitors: Array.from(avatars).filter((_, index) => index !== playerIndex)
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
    visitors: avatars.filter((_, index) => index !== game?.turn)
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
  walk.exit();
  cockpit.hidden = true;
  settings.open = false;
  hideObjects();
  setPanel(null);
  document.body.classList.remove('immersive-playing');
  header.append(stage);
  world.isometric = false;
  world.setMode(true, 0, false, true);
  inCase = false;
  previous = undefined;
  travellingTo = undefined;
  preferOverview = false;
}

function handleRoom(id) {
  const state = playerState();
  if (!state.allowed || walk.active || walk.pending) return;
  // The online renderer exposes the canonical action only on its Actions tab.
  if (!app.querySelector('.roomgallery button') && typeof onlineView !== 'undefined' && onlineView) {
    onlineView.panel = 0;
    onlineView.render();
  }
  const button = app.querySelectorAll('.roomgallery button')[id];
  if (!button || button.disabled) return;
  preferOverview = false;
  travellingTo = id;
  setPanel(null);
  sound.cue('door', Math.max(-1, Math.min(1, (id - (state.room ?? 0)) / 3)));
  if (id !== state.room) button.click();
  reschedule();
}

for (const [id, label] of roomNames.entries()) {
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = label;
  button.onclick = () => handleRoom(id);
  rooms.append(button);
}

function updateWorld(state) {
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
  if (seatChanged || roomChanged) {
    walk.exit();
    preferOverview = false;
    world.setMode(false, state.room, false, true);
  }
  // Online visits are acknowledged by the existing game state before entry.
  const arrived = travellingTo === state.room;
  if (arrived) travellingTo = undefined;
  const shouldEnter = (fresh || arrived || seatChanged || roomChanged) &&
    state.room === diningRoom && !preferOverview;
  if (shouldEnter && world.rooms[diningRoom]) walk.enter(state.avatar, state.visitors, state.key);
  else if (shouldEnter) travellingTo = diningRoom;
  if (state.challenge && !previous?.challenge) setPanel(0);
  previous = state;
  updateHUD(state);
}

function updateHUD(state) {
  const inside = walk.active || walk.pending;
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
  perspective.textContent = inside ? 'Zugübersicht' : 'Ego-Perspektive';
  perspective.hidden = state.room !== diningRoom;
  perspective.disabled = !world.rooms[diningRoom];
  rooms.hidden = Boolean(inside);
  objects.hidden = !inside;
  if (!inside) hideObjects();
  [...rooms.children].forEach((button, index) => {
    button.disabled = !state.allowed || !world.rooms[index];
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
  if (!nearby.length) objectList.textContent = 'Tritt näher an einen Tisch.';
  objectList.hidden = false;
  objects.setAttribute('aria-expanded', 'true');
};

cockpit.querySelector('[data-view="menu"]').onclick = () => {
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
perspective.onclick = () => {
  const state = playerState();
  if (walk.active || walk.pending) {
    preferOverview = true;
    walk.exit();
  } else if (state.room === diningRoom && world.rooms[diningRoom]) {
    preferOverview = false;
    walk.enter(state.avatar, state.visitors, state.key);
  }
  updateHUD(state);
};
cockpit.querySelectorAll('[data-panel]').forEach(button => {
  button.onclick = () => {
    const index = Number(button.dataset.panel);
    hideObjects();
    setPanel(panel === index ? null : index);
  };
});
document.addEventListener('keydown', event => {
  if (event.key !== 'Escape' || !inCase || document.querySelector('dialog[open]')) return;
  if (!objectList.hidden) hideObjects();
  else if (panel !== null) setPanel(null);
  else if (settings.open) settings.open = false;
  else if (walk.active || walk.pending) perspective.click();
});

async function initialize() {
  try {
    world = new TrainWorld(stage.querySelector('canvas'), {
      onRoom: handleRoom,
      onCharacter: id => app.querySelectorAll('.suspects button')[id]?.click(),
      onObject: (label, model) => inspector.open({ title: label, object: model })
    });
    walk = new DiningWalk(world, cockpit, () => {
      const state = playerState();
      return state.room === diningRoom && state.allowed && panel === null && !settings.open && objectList.hidden &&
        !document.querySelector('dialog[open]');
    }, sound);
    world.walkController = walk;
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
  for (const card of app.querySelectorAll('.clue')) {
    if (card.classList.contains('cinematic-card')) continue;
    card.classList.add('cinematic-card');
    const label = card.textContent.trim();
    const cardImage = card.querySelector('img')?.src;
    const match = cardImage?.match(/weapon([0-4])\.jpg$/);
    const inspect = document.createElement('button');
    inspect.type = 'button';
    inspect.className = 'cinematic-card-open';
    inspect.setAttribute('aria-label', label + ' ansehen');
    inspect.onclick = () => {
      sound.cue('card');
      inspector.open({ title: label, image: cardImage, evidence: match ? Number(match[1]) : undefined });
    };
    card.append(inspect);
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
  const note = app.querySelector('.note');
  if (note?.parentElement && !note.closest('.cinematic-book')) {
    const holder = note.parentElement;
    const cover = document.createElement('div');
    cover.className = 'cinematic-book';
    while (holder.firstChild) cover.append(holder.firstChild);
    holder.append(cover);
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
  const roomButton = event.target.closest('.roomgallery button');
  if (roomButton) {
    const index = [...roomButton.parentElement.children].indexOf(roomButton);
    sound.cue('door', Math.max(-1, Math.min(1, (index - (playerState().room ?? 0)) / 3)));
  }
  if (event.target.closest('.suspects button')) sound.cue('step');
  const pageButton = event.target.closest('.page-controls button');
  if (pageButton) {
    sound.cue('paper');
    const book = pageButton.closest('.cinematic-book');
    if (book && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      book.animate([{ transform: 'perspective(650px) rotateY(-12deg)' }, { transform: 'perspective(650px) rotateY(0)' }],
        { duration: 340, easing: 'ease-out' });
    }
  }
});
initialize();
