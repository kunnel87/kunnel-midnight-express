/* Paginate long game panels while keeping the main navigation visible. */
(() => {
  const pages = new Map();

  function paginate(key, container, groups, position = 'after') {
    if (groups.length < 2) return;
    const controls = document.createElement('div');
    controls.className = 'page-controls';
    controls.innerHTML = '<button class="secondary" type="button" aria-label="Zurück">‹</button><span aria-live="polite"></span><button class="secondary" type="button" aria-label="Weiter">›</button>';
    container.insertAdjacentElement(position === 'after' ? 'afterend' : 'beforebegin', controls);
    const [previous, label, next] = controls.children;
    let page = Math.min(pages.get(key) || 0, groups.length - 1);
    function draw() {
      groups.forEach((items, index) => items.forEach(item => { item.hidden = index !== page; }));
      label.textContent = `${page + 1} / ${groups.length}`;
      previous.disabled = page === 0;
      next.disabled = page === groups.length - 1;
      pages.set(key, page);
    }
    previous.onclick = () => { page--; draw(); };
    next.onclick = () => { page++; draw(); };
    draw();
  }

  function chunks(items, size) {
    return Array.from({ length: Math.ceil(items.length / size) }, (_, i) =>
      items.slice(i * size, (i + 1) * size));
  }

  const train = `<span class="train-motion" aria-hidden="true">
    <span class="train-model">
      <span class="train-roof"></span>
      <span class="train-side"><i></i><i></i><i></i><i></i></span>
      <span class="train-end"></span>
      <span class="train-wheels"><i></i><i></i></span>
      <span class="engine">
        <span class="engine-roof"></span><span class="engine-boiler"></span>
        <span class="engine-front"></span><span class="engine-stack"></span>
        <span class="engine-smoke"><i></i><i></i><i></i></span>
        <span class="train-wheels"><i></i><i></i></span>
      </span>
    </span>
  </span>`;
  document.querySelector('main > header').insertAdjacentHTML('beforeend', train);

  let boardPage = 'actions';

  function arrangeBoard(scene) {
    const section = scene.parentElement;
    const gallery = section.querySelector('.roomgallery');
    const portraits = section.querySelector('.suspects');
    const actions = section.querySelector('.roomactions');
    const evidence = section.querySelector('.evidence');
    if (!gallery || !portraits || !actions || !evidence) return;
    const budget = portraits.nextElementSibling;
    if (budget?.matches('p')) scene.before(budget);
    const switcher = document.createElement('div');
    switcher.className = 'board-switch';
    switcher.innerHTML = '<button type="button" class="secondary">Aktionen</button><button type="button" class="secondary">Abteile &amp; Profile</button>';
    scene.after(switcher);
    const locations = document.createElement('div');
    locations.className = 'board-locations';
    switcher.after(locations);
    locations.append(gallery, portraits);
    const moves = document.createElement('div');
    moves.className = 'board-moves';
    locations.after(moves);
    for (let element = actions; element && element.id !== 'online-menu';) {
      const next = element.nextElementSibling;
      moves.append(element);
      element = next;
    }
    const end = moves.lastElementChild;
    const controls = [...moves.children].filter(element => element.matches('button, .trade-select'));
    actions.append(...controls.filter(element => element !== end));
    if (end?.matches('button')) end.classList.add('end-turn');
    const update = () => {
      const showActions = boardPage === 'actions';
      section.dataset.board = boardPage;
      moves.hidden = !showActions;
      [...switcher.children].forEach((button, index) =>
        button.setAttribute('aria-pressed', String(showActions === (index === 0))));
    };
    [...switcher.children].forEach((button, index) => {
      button.onclick = () => { boardPage = index === 0 ? 'actions' : 'locations'; update(); };
    });
    update();
  }

  function enhance() {
    const compact = window.matchMedia('(max-width: 600px), (max-height: 480px)').matches;
    A.querySelectorAll('.scene').forEach(scene => {
      if (scene.querySelector('.train-model')) return;
      arrangeBoard(scene);
      scene.insertAdjacentHTML('beforeend', train);
    });
    const grid = A.querySelector('.grid:has(.clue)');
    const offline = !A.querySelector('.online-panel');
    if (grid && !grid.nextElementSibling?.matches('.page-controls')) {
      paginate(offline ? 'hand' : 'online-hand', grid, chunks([...grid.children], window.innerHeight < 480 ? 3 : window.innerHeight < 620 ? 2 : compact ? 4 : 6));
    }
    const notebook = A.querySelector('#online-notes') || A.querySelector('.note')?.parentElement;
    if (notebook && !notebook.nextElementSibling?.matches('.page-controls') && !notebook.querySelector('.page-controls')) {
      const pairs = [...notebook.querySelectorAll(':scope > .note')].map(note => [note.previousElementSibling, note]);
      const anchor = pairs[0]?.[0];
      if (anchor) paginate(offline ? 'notes' : 'online-notes', anchor, pairs, 'before');
    }
    const log = A.querySelector('#log, #online-log');
    if (log && !log.nextElementSibling?.matches('.page-controls')) {
      paginate(offline ? 'log' : 'online-log', log, chunks([...log.children], 5));
    }
    const result = A.querySelector('.result-panel');
    if (result && !result.dataset.enhanced) {
      result.dataset.enhanced = 'true';
      const first = result.querySelector('.resulthero');
      const heading = result.querySelector(':scope > h3');
      if (first && heading) {
        const content = document.createElement('div');
        content.className = 'result-pages';
        first.before(content);
        const solution = document.createElement('div');
        solution.className = 'solution-page';
        const scores = document.createElement('div');
        scores.className = 'score-page';
        let page = solution;
        for (let element = first; element && !element.matches('button');) {
          const next = element.nextElementSibling;
          if (element === heading) page = scores;
          page.append(element);
          element = next;
        }
        content.append(solution, scores);
        paginate('result', content, [[solution], [scores]]);
      }
    }
    const intro = A.querySelector('.caseintro');
    if (intro && !intro.dataset.enhanced) {
      intro.dataset.enhanced = 'true';
      const link = document.createElement('button');
      link.type = 'button';
      link.className = 'secondary story-button';
      link.textContent = 'Vorgeschichte lesen';
      intro.before(link);
      link.onclick = () => {
        const dialog = document.getElementById('bio');
        dialog.replaceChildren(...Array.from(intro.childNodes, node => node.cloneNode(true)));
        const close = document.createElement('button');
        close.textContent = 'Schließen';
        close.onclick = () => dialog.close();
        dialog.append(close);
        dialog.showModal();
      };
    }
    const guide = A.querySelector('.instructions details');
    if (guide && !guide.dataset.enhanced) {
      guide.dataset.enhanced = 'true';
      guide.querySelector('summary').onclick = event => {
        event.preventDefault();
        const dialog = document.getElementById('bio');
        const instructions = [...guide.querySelectorAll('li')].map(item => item.textContent);
        const rules = guide.querySelector('p').textContent.split(/(?<=\.)\s+/);
        dialog.innerHTML = '<h2>Spielanleitung</h2><div class="guide-pages"></div><button class="secondary" type="button">Schließen</button>';
        const content = dialog.querySelector('.guide-pages');
        for (const [parts, tag] of [[chunks(instructions, 3), 'ol'], [chunks(rules, 3), 'ul']]) {
          for (const part of parts) {
            const list = document.createElement(tag);
            part.forEach(line => {
              const item = document.createElement('li');
              item.textContent = line;
              list.append(item);
            });
            content.append(list);
          }
        }
        paginate('guide', content, [...content.children].map(element => [element]));
        dialog.querySelector(':scope > button').onclick = () => dialog.close();
        dialog.showModal();
      };
    }
  }

  new MutationObserver(enhance).observe(A, { childList: true });
  enhance();
})();
