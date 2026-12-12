const MidnightFinale = (() => {
  const phaseTime = 2050;
  const introTime = 1200;
  const motion = matchMedia('(prefers-reduced-motion: reduce)');

  function element(tag, text, className) {
    const node = document.createElement(tag);
    if (text !== undefined) node.textContent = text;
    if (className) node.className = className;
    return node;
  }

  function button(label, action, className) {
    const node = element('button', label, className);
    node.type = 'button';
    node.addEventListener('click', action);
    return node;
  }

  function image(prefix, id) {
    const node = new Image();
    node.src = prefix + id + '.jpg';
    node.alt = '';
    return node;
  }

  function card(category, option) {
    const face = element('span', undefined, 'case-card-face');
    const prefix = {0: 'portrait', 1: 'weapon', 3: 'room'}[category];
    if (prefix) face.append(image(prefix, option));
    else {
      const symbol = element('span', symbols[category][option], 'case-symbol');
      symbol.setAttribute('aria-hidden', 'true');
      face.append(symbol);
    }
    face.append(element('strong', vals[category][option]));
    return face;
  }

  function sound(cue) {
    window.dispatchEvent(new CustomEvent('midnight-finale-sound', { detail: cue }));
  }

  function mountGuess(root, { draft, category = 0, onChange, onConfirm, enabled = true }) {
    const stage = element('section', undefined, 'case-accusation');
    stage.setAttribute('aria-label', 'Endgültige Anklage');
    const choice = Array.from({length: 5}, (_, i) => draft?.[i]);
    const valid = () => choice.every((value, i) => MidnightRules.isIndex(value, vals[i].length));
    let selected = category;
    let review = false;
    const render = () => {
      const text = review ? 'Prüfe deine fünf Karten. Nach der Abgabe ist die Anklage endgültig.' :
        'Wähle für jede Kategorie eine Karte.';
      stage.replaceChildren(element('p', text, 'case-instruction'));
      if (review) {
        const summary = element('ol', undefined, 'case-decision');
        choice.forEach((value, i) => {
          const item = element('li');
          item.append(element('span', cats[i]), element('strong', vals[i][value]));
          summary.append(item);
        });
        stage.append(summary,
          button('Auswahl bearbeiten', () => { review = false; render(); stage.querySelector('button').focus(); }, 'secondary'),
          button('Endgültig abgeben', () => {
            if (!valid() || !enabled) return;
            enabled = false;
            stage.querySelectorAll('button').forEach(control => { control.disabled = true; });
            onConfirm([...choice]);
          }));
        return;
      }
      const tabs = element('nav', undefined, 'case-categories');
      tabs.setAttribute('aria-label', 'Verbrechenskategorien');
      cats.forEach((label, index) => {
        const tab = button(label + (MidnightRules.isIndex(choice[index], vals[index].length) ? ' ✓' : ''), () => {
          selected = index;
          onChange([...choice], selected);
          render();
          stage.querySelector('[aria-current="page"]').focus();
        });
        if (selected === index) tab.setAttribute('aria-current', 'page');
        tabs.append(tab);
      });
      const cards = element('div', undefined, 'case-choices');
      cards.setAttribute('role', 'group');
      cards.setAttribute('aria-label', cats[selected]);
      vals[selected].forEach((_, option) => {
        const tile = button('', () => {
          choice[selected] = option;
          onChange([...choice], selected);
          sound('card');
          render();
          stage.querySelector('.case-choices [aria-pressed="true"]').focus();
        });
        tile.className = 'case-card-button';
        tile.disabled = !enabled;
        tile.setAttribute('aria-pressed', String(choice[selected] === option));
        tile.append(card(selected, option));
        cards.append(tile);
      });
      const next = button('Anklage prüfen', () => { review = true; render(); stage.querySelector('button').focus(); });
      next.disabled = !enabled || !valid();
      stage.append(tabs, cards, next);
    };
    root.replaceChildren(stage);
    render();
  }

  function mountResult(root, { result, names, avatars, travel, actions, now = Date.now, heading, rematchHint }) {
    const theatre = element('section', undefined, 'case-theatre');
    const slides = element('section', undefined, 'case-reveal');
    const backdrop = element('div', undefined, 'case-backdrop');
    const curtain = element('div', undefined, 'case-curtain');
    const cardSlot = element('div', undefined, 'case-card-slot');
    cardSlot.setAttribute('aria-live', 'polite');
    const skip = button('Enthüllung überspringen', () => { manual = true; end(); }, 'secondary case-skip');
    const overview = element('section', undefined, 'case-overview');
    overview.hidden = true;
    slides.append(backdrop, curtain, cardSlot, skip);
    theatre.append(element('h2', heading), slides, overview);
    root.replaceChildren(theatre);

    const winnerSeats = result.winners || result.scores.flatMap((score, seat) => score === Math.max(...result.scores) ? [seat] : []);
    const trophy = element('div', undefined, 'case-winners');
    winnerSeats.forEach(seat => {
      const figure = element('figure');
      figure.append(image('portrait', avatars[seat] ?? seat), element('figcaption', names[seat]));
      trophy.append(figure);
    });
    overview.append(element('h3', winnerSeats.length === 1 ? 'Sieger' : 'Geteilter Sieg'), trophy,
      element('h3', 'Die tatsächliche Falllösung'));
    const solved = element('div', undefined, 'case-choices case-solved');
    result.solution.forEach((value, category) => {
      const entry = element('div');
      entry.append(element('small', cats[category]), card(category, value));
      solved.append(entry);
    });
    overview.append(solved, element('h3', 'Ergebnis aller Ermittler'));
    names.forEach((name, seat) => {
      const details = element('details');
      details.append(element('summary', name + ' · ' + result.scores[seat] + '/5'));
      const entry = result.entries?.[seat];
      if (entry?.guess) {
        const list = element('ul', undefined, 'case-breakdown');
        entry.guess.forEach((guess, index) => {
          const correct = guess === result.solution[index];
          list.append(element('li', cats[index] + ' · ' + vals[index][guess] + ' · ' + (correct ? 'Richtig' : 'Falsch'),
            correct ? 'case-correct' : 'case-wrong'));
        });
        details.append(list);
      }
      if (entry?.hasTelegram) details.append(element('p', 'Telegramm · ' + entry.telegram + ' Punkte · ' + entry.incorrect + ' falsche Angaben'));
      overview.append(details);
    });
    if (result.entries?.some(entry => entry.hasTelegram)) {
      overview.append(element('p', 'Bei gleicher Hauptpunktzahl zählt das Telegramm. Bei erneutem Gleichstand entscheiden weniger falsche Telegrammangaben.'));
    }
    const log = element('details');
    log.append(element('summary', 'Zusammenfassung der Reise'), element('p', stops.join(' → ')));
    const lines = element('ol');
    travel.slice(0, 30).forEach(item => lines.append(element('li', item)));
    log.append(lines);
    overview.append(log);
    const controls = element('div', undefined, 'case-final-actions');
    for (const [label, action] of actions) {
      const control = button(label, action || (() => {}), 'secondary');
      control.disabled = !action;
      controls.append(control);
    }
    overview.append(controls);
    if (rematchHint) overview.append(element('p', rematchHint));

    let timeout;
    let last = -2;
    let manual = false;
    function end() {
      clearTimeout(timeout);
      slides.hidden = true;
      overview.hidden = false;
      if (manual) overview.querySelector('h3')?.focus();
    }
    overview.querySelector('h3').tabIndex = -1;


    function tick() {
      if (!theatre.isConnected) return;
      const elapsed = Math.max(0, now() - (result.revealedAt || 0));
      const step = Math.floor((elapsed - introTime) / phaseTime);
      if (step >= result.solution.length) { end(); return; }
      if (last !== step) {
        last = step;
        const background = step === 3 ? 'room' + result.solution[3] + '.jpg' : 'salon.jpg';
        backdrop.style.backgroundImage = 'url("' + background + '")';
        cardSlot.replaceChildren();
        const face = element('div', undefined, 'case-reveal-card');
        if (step < 0) {
          face.append(element('p', 'Die Wahrheit kommt ans Licht'));
          window.dispatchEvent(new CustomEvent('midnight-finale-establish', { detail: backdrop }));
        }
        else {
          face.append(element('p', cats[step]), card(step, result.solution[step]));
          sound('card');
        }
        cardSlot.append(face);
      }
      const next = introTime + (step + 1) * phaseTime;
      timeout = setTimeout(tick, Math.max(35, next - elapsed));
    }

    if (motion.matches || !result.revealedAt) end();
    else tick();
  }

  function newJourney() {
    menu();
    requestAnimationFrame(() => document.querySelector('[data-menu-action="start"]')?.click());
  }

  return { mountGuess, mountResult, newJourney };
})();
