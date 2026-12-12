const MidnightNotebook = (() => {
  const model = MidnightNotebookModel;
  const labels = ['Verdächtige', 'Tatwaffen', 'Motive', 'Tatorte', 'Tatzeiten'];
  const glyphs = ['–', 'I', 'II', '×', '?'];
  const app = document.getElementById('app');
  const dialog = document.createElement('dialog');
  dialog.className = 'investigation-notebook';
  dialog.setAttribute('aria-labelledby', 'notebook-title');
  dialog.innerHTML = `
    <header class="notebook-cover">
      <div><p>Midnight Express · 1936</p><h2 id="notebook-title">Ermittlungsbuch</h2></div>
      <button type="button" class="notebook-close" aria-label="Ermittlungsbuch schließen">×</button>
    </header>
    <div class="notebook-paper">
      <nav class="notebook-index" aria-label="Register"></nav>
      <div class="notebook-page"></div>
      <footer class="notebook-options">
        <label><input type="checkbox" name="notebook-assist"> Ermittlungsassistent</label>
        <label><input type="checkbox" name="notebook-motion"> Buchanimationen</label>
        <span class="notebook-save" role="status"></span>
      </footer>
    </div>`;
  document.body.append(dialog);

  const index = dialog.querySelector('.notebook-index');
  const page = dialog.querySelector('.notebook-page');
  const saveStatus = dialog.querySelector('.notebook-save');
  const assist = dialog.querySelector('[name="notebook-assist"]');
  const motion = dialog.querySelector('[name="notebook-motion"]');
  let session;
  let picture;
  let lastWriting = 0;
  let transition;
  let closing = false;

  function read(key) {
    try { return JSON.parse(localStorage.getItem(key)); } catch { return undefined; }
  }

  function current() {
    if (typeof onlineView !== 'undefined' && onlineView) {
      const { player, game } = onlineView;
      if (!player || !['play', 'guess', 'telegram'].includes(game?.phase) || player.challenge) return null;
      const key = onlineView.notesKey;
      return {
        owner: key, round: game.round, data: model.projection(player, game.round),
        book: () => read(key + '-v24'), legacy: () => read(key),
        save: book => localStorage.setItem(key + '-v24', JSON.stringify(book))
      };
    }
    if (!g?.reveal || !['play', 'guess'].includes(g.phase) || g.clock || !app.firstElementChild ||
        app.querySelector('.start-panel')) return null;
    const player = g.players[g.mode === 'solo' ? 0 : g.turn];
    if (!player) return null;
    return {
      owner: player, round: g.round, data: model.projection(player, g.round),
      book: () => player.notebook, legacy: () => player.notes,
      save: book => { player.notebook = book; save(); }
    };
  }

  function persist() {
    try {
      session.source.save(model.normalize(session.book));
      saveStatus.textContent = 'Gespeichert';
    } catch { saveStatus.textContent = 'Speichern derzeit nicht möglich'; }
  }

  function audio(cue) {
    window.dispatchEvent(new CustomEvent('midnight-notebook-sound', { detail: cue }));
  }

  function animate(element, frames, duration) {
    if (!session?.book.motion || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    return element.animate?.(frames, { duration, easing: 'ease-out' });
  }

  function button(label, action) {
    const node = document.createElement('button');
    node.type = 'button';
    node.textContent = label;
    node.onclick = action;
    return node;
  }

  function switchPage(value) {
    session.category = value;
    picture = undefined;
    render();
    index.querySelector('[aria-current="page"]')?.focus();
    audio('paper');
    animate(page, [{ opacity: .35, transform: 'translateX(7px)' }, { opacity: 1, transform: 'none' }], 180);
  }

  function render() {
    const { category, book, source } = session;
    assist.checked = book.assist;
    motion.checked = book.motion;
    index.replaceChildren(...[...labels, 'Eigene Karten'].map((label, value) => {
      const tab = button(label, () => switchPage(value));
      if (value === category) tab.setAttribute('aria-current', 'page');
      return tab;
    }));
    page.replaceChildren();
    if (category === 5) renderCards(source.data);
    else renderNotes(category, book, source);
  }

  function renderNotes(category, book, source) {
    const time = category === 4;
    const title = document.createElement('h3');
    title.textContent = labels[category];
    const hint = document.createElement('p');
    hint.textContent = time
      ? 'Halte nach der Uhr-Aufgabe deine Vermutungen fest. Die Zeittabelle erfasst keine eingeblendeten Uhrkarten automatisch.'
      : 'Markiere Hinweise pro Etappe. I und II stehen für verschiedene Exemplare derselben Karte.';
    const scroll = document.createElement('div');
    scroll.className = time ? 'notebook-matrix notebook-time' : 'notebook-matrix';
    scroll.setAttribute('role', 'region');
    scroll.setAttribute('aria-label', 'Ermittlungstabelle');
    scroll.tabIndex = 0;
    const table = document.createElement('table');
    const header = table.createTHead().insertRow();
    header.append(document.createElement('th'));
    for (const [offset, stop] of stops.entries()) {
      const col = document.createElement('th');
      col.scope = 'col';
      col.textContent = stop;
      if (source.round === offset + 1) col.className = 'notebook-current';
      header.append(col);
    }
    const body = table.createTBody();
    for (const [option, label] of vals[category].entries()) {
      const row = body.insertRow();
      const name = document.createElement('th');
      name.scope = 'row';
      name.textContent = label;
      row.append(name);
      for (let round = 1; round <= stops.length; round++) {
        const cell = row.insertCell();
        const key = `${category}:${option}:${round}`;
        const select = document.createElement('select');
        select.setAttribute('aria-label', `${label}, ${stops[round - 1]}`);
        for (const [value, statusLabel] of model.marks.entries()) {
          const status = new Option(glyphs[value], value);
          status.label = glyphs[value];
          status.setAttribute('aria-label', statusLabel);
          select.add(status);
        }
        const update = () => {
          select.dataset.mark = select.value;
          select.title = model.marks[Number(select.value)];
          select.setAttribute('aria-label', `${label}, ${stops[round - 1]} · ${select.title}`);
        };
        select.value = String(book.marks[key] || 0);
        update();
        select.onchange = () => {
          book.marks[key] = Number(select.value);
          update();
          persist();
          audio('write');
        };
        cell.append(select);
        const count = book.assist && model.suggestions(source.data.evidence, category, option, round);
        if (count) {
          const clue = document.createElement('small');
          clue.className = 'notebook-suggestion';
          clue.textContent = count === 2 ? 'Paar' : '1 Ex.';
          clue.title = count === 2 ? 'Zwei verschiedene bekannte Exemplare in dieser Etappe' : 'Ein bekanntes Exemplar in dieser Etappe';
          cell.append(clue);
        }
      }
    }
    scroll.append(table);
    const legend = document.createElement('p');
    legend.className = 'notebook-legend';
    legend.textContent = model.marks.map((mark, index) => glyphs[index] + ' ' + mark).join(' · ');
    const noteLabel = document.createElement('label');
    noteLabel.textContent = 'Persönliche Notizen';
    const note = document.createElement('textarea');
    note.rows = 3;
    note.maxLength = 6000;
    note.value = book.text[category] || '';
    note.oninput = () => {
      book.text[category] = note.value;
      persist();
      if (Date.now() - lastWriting > 420) {
        lastWriting = Date.now();
        audio('write');
      }
    };
    noteLabel.append(note);
    page.append(title, hint, scroll, legend, noteLabel);
    const legacy = model.legacy(source.legacy(), category);
    if (legacy.length) {
      const old = document.createElement('p');
      old.className = 'notebook-legend';
      old.textContent = 'Frühere Markierungen ohne Etappe · ' +
        legacy.map(({ option, mark }) => vals[category][option] + ' ' + glyphs[mark]).join(' · ');
      page.append(old);
    }
  }

  function cardFace(card) {
    const [category, option, copy] = card;
    const face = document.createElement('span');
    face.className = 'notebook-card-face';
    const prefix = { 0: 'portrait', 1: 'weapon', 3: 'room' }[category];
    if (prefix) {
      const art = new Image();
      art.src = prefix + option + '.jpg';
      art.alt = '';
      face.append(art);
    } else {
      const symbol = document.createElement('span');
      symbol.className = 'notebook-card-symbol';
      symbol.setAttribute('aria-hidden', 'true');
      symbol.textContent = symbols[category][option];
      face.append(symbol);
    }
    const caption = document.createElement('span');
    caption.textContent = `${vals[category][option]} · ${copy ? 'B' : 'A'}`;
    face.append(caption);
    return face;
  }

  function renderCards({ hand, discard }) {
    if (picture) {
      const zoom = document.createElement('div');
      zoom.className = 'notebook-card-zoom';
      const back = button('Zurück zu den Karten', () => { picture = undefined; render(); });
      zoom.append(back, cardFace(picture));
      if (document.body.classList.contains('cinematic-ready')) {
        const [category, option, copy] = picture;
        const prefix = { 0: 'portrait', 1: 'weapon', 3: 'room' }[category];
        zoom.append(button('Karte in 3D ansehen', () => {
          window.dispatchEvent(new CustomEvent('midnight-notebook-inspect', { detail: {
            title: `${vals[category][option]} · ${copy ? 'B' : 'A'}`,
            image: prefix ? prefix + option + '.jpg' : undefined,
            evidence: category === 1 ? option : undefined
          } }));
        }));
      }
      page.append(zoom);
      back.focus();
      return;
    }
    for (const [title, cards] of [['Eigene Handkarten', hand], ['Persönliche Ablage', discard]]) {
      const heading = document.createElement('h3');
      heading.textContent = title;
      page.append(heading);
      if (!cards.length) {
        const empty = document.createElement('p');
        empty.textContent = title === 'Persönliche Ablage' ? 'In der aktuellen Spielvariante gibt es keinen persönlichen Ablagestapel.' : 'Keine Handkarten.';
        page.append(empty);
      }
      for (const [category, label] of labels.entries()) {
        const matches = cards.filter(card => card[0] === category).sort((a, b) => a[1] - b[1] || a[2] - b[2]);
        if (!matches.length) continue;
        const sub = document.createElement('h4');
        sub.textContent = label;
        const grid = document.createElement('div');
        grid.className = 'notebook-card-grid';
        for (const card of matches) {
          const tile = button('', () => { picture = card; render(); audio('paper'); });
          tile.append(cardFace(card));
          grid.append(tile);
        }
        page.append(sub, grid);
      }
    }
  }

  function reset() {
    transition?.cancel();
    closing = false;
    session = undefined;
    picture = undefined;
    page.replaceChildren();
    dialog.close();
  }

  function close() {
    if (!session || closing) return;
    closing = true;
    audio('paper');
    transition = animate(dialog, [{ opacity: 1 }, { opacity: 0, transform: 'scale(.98)' }], 145);
    if (transition) transition.onfinish = reset;
    else reset();
  }

  function open(view = 'notes') {
    const source = current();
    if (!source || [...document.querySelectorAll('dialog[open]')].some(other => other !== dialog)) return;
    if (dialog.open) reset();
    session = { source, category: view === 'hand' ? 5 : 0, book: model.normalize(source.book()) };
    saveStatus.textContent = '';
    render();
    dialog.showModal();
    audio('paper');
    transition = animate(dialog, [{ opacity: 0, transform: 'translateY(12px) scale(.98)' }, { opacity: 1, transform: 'none' }], 210);
  }

  dialog.querySelector('.notebook-close').onclick = close;
  dialog.oncancel = event => { event.preventDefault(); close(); };
  assist.onchange = () => { session.book.assist = assist.checked; persist(); render(); };
  motion.onchange = () => { session.book.motion = motion.checked; persist(); };
  new MutationObserver(() => {
    if (!session) return;
    const source = current();
    if (!source || source.owner !== session.source.owner) { reset(); return; }
    if (JSON.stringify(source.data) === JSON.stringify(session.source.data) && source.round === session.source.round) return;
    session.source = source;
    if (picture && ![...source.data.hand, ...source.data.discard].some(card => card.join(':') === picture.join(':'))) {
      picture = undefined;
    }
    if (document.activeElement?.tagName !== 'TEXTAREA') render();
  }).observe(app, { childList: true, subtree: true });

  return { open };
})();
