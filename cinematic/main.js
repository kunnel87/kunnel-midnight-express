import { TrainWorld } from './world.js';
import { Inspector } from './inspect.js';
import { TrainAudio } from './sound.js';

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

let world, loaded, activeRoom = 0, roomDialog, mode = 'menu', scheduled = false;
function useFallback() {
  document.body.classList.remove('cinematic-ready');
  document.body.classList.add('cinematic-fallback');
  stage.hidden = true;
  if (roomDialog?.open) roomDialog.close();
}

const handleRoom = id => {
  const button = app.querySelectorAll('.roomgallery button')[id];
  if (!button || button.disabled) {
    world?.setMode(false, id);
    return;
  }
  activeRoom = id;
  button.click();
};

async function initialize() {
  try {
    world = new TrainWorld(stage.querySelector('canvas'), {
      onRoom: handleRoom,
      onCharacter: id => app.querySelectorAll('.suspects button')[id]?.click()
    });
    world.quality(quality.value);
    inspector.quality(quality.value);
    await world.loadRoom(0);
    loaded = true;
    document.body.classList.add('cinematic-ready');
    update();
    await Promise.allSettled([world.loadLocomotive(), ...[1, 2, 3, 4].map(id => world.loadRoom(id))]);
  } catch {
    useFallback();
  }
}

function openBoard() {
  if (!loaded || stage.hidden) return;
  if (!roomDialog) {
    roomDialog = document.createElement('dialog');
    roomDialog.className = 'cinematic-board-dialog';
    roomDialog.innerHTML = `<div class="cinematic-board-top"><strong>3D-Zug</strong><button class="secondary" type="button" aria-label="Kamera zurücksetzen">Kamera ↺</button><button type="button">Schließen</button></div>
      <div class="cinematic-board-view"></div><div class="cinematic-board-controls"><div class="cinematic-rooms" aria-label="Waggons"></div><div class="cinematic-actions" aria-label="Verfügbare Aktionen"></div></div>`;
    document.body.append(roomDialog);
    const [reset, close] = roomDialog.querySelectorAll('button');
    reset.onclick = () => world.setMode(false, Number(app.querySelector('.scene')?.dataset.room || 0), false, true);
    close.onclick = () => roomDialog.close();
    roomDialog.addEventListener('close', update);
  }
  roomDialog.querySelector('.cinematic-board-view').append(stage);
  roomDialog.showModal();
  world.setMode(false, activeRoom, false, true);
  updateRooms();
}

function updateRooms() {
  if (!roomDialog?.open) return;
  const container = roomDialog.querySelector('.cinematic-rooms');
  const buttons = [...app.querySelectorAll('.roomgallery button')];
  if (!container.childElementCount) {
    ['Salon', 'Speisewagen', 'Schlafabteil', 'Gepäckwagen', 'Bibliothek'].forEach((label, id) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'secondary';
      button.textContent = label;
      button.onclick = () => { handleRoom(id); updateRooms(); };
      container.append(button);
    });
  }
  [...container.children].forEach((button, id) => {
    button.setAttribute('aria-pressed', String(id === world.room));
    button.dataset.available = String(Boolean(buttons[id] && !buttons[id].disabled));
  });
  const actions = roomDialog.querySelector('.cinematic-actions');
  const originals = [...app.querySelectorAll('.roomactions button, .end-turn')].filter(button => !button.disabled);
  const names = originals.map(button => button.textContent.trim());
  const state = names.join('\n');
  if (actions.dataset.state !== state) {
    actions.dataset.state = state;
    actions.replaceChildren(...names.map((label, index) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = label;
      button.onclick = () => {
        roomDialog.close();
        const available = [...app.querySelectorAll('.roomactions button, .end-turn')].filter(item => !item.disabled);
        if (available[index]?.textContent.trim() === label) available[index].click();
      };
      return button;
    }));
  }

}

function update() {
  scheduled = false;
  if (!loaded || stage.hidden) return;
  const scene = app.querySelector('.scene');
  const activeSection = scene?.closest('section');
  const playing = Boolean(activeSection && !activeSection.classList.contains('hiddenpanel'));
  if (scene) activeRoom = Number(scene.dataset.room || 0);
  mode = playing || roomDialog?.open ? 'game' : 'menu';
  if (!roomDialog?.open) {
    // Tall screens display the board directly. Compact layouts reuse the header and the full board dialog.
    const host = playing && scene.clientHeight ? scene : header;
    if (stage.parentElement !== host) host.prepend(stage);
    world.setMode(mode === 'menu', activeRoom);
  } else {
    if (world.room !== activeRoom && activeRoom !== previousRoom) world.setMode(false, activeRoom);
    updateRooms();
  }
  previousRoom = activeRoom;
  if (playing && !activeSection.querySelector('.cinematic-open')) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'secondary cinematic-open';
    button.textContent = '3D-Zug';
    button.onclick = openBoard;
    (activeSection.querySelector('.board-switch') || scene).after(button);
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
let previousRoom = 0;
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
    sound.cue('door', Math.max(-1, Math.min(1, (index - activeRoom) / 3)));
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
