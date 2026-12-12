/* Notebook records are separate from deductions, game state, and clock challenges. */
const MidnightNotebookModel = (() => {
  const marks = ['Unbekannt', 'Einmal gesehen', 'Zweimal gesehen', 'Ausgeschlossen', 'Verdächtig'];
  const values = value => Object.values(value || {});
  const validCard = card => Array.isArray(card) && card.length === 3 &&
    Number.isInteger(card[0]) && card[0] >= 0 && card[0] < 5 &&
    Number.isInteger(card[1]) && card[1] >= 0 && card[1] < 5 && [0, 1].includes(card[2]);
  const validRound = round => Number.isInteger(round) && round >= 1 && round <= 6;

  function record(player, round, cards) {
    if (!validRound(round)) return;
    const recordable = cards.filter(card => validCard(card) && card[0] !== 4);
    if (!recordable.length) return;
    const known = values(player.notebookEvidence?.[round]);
    const updated = new Map(known.filter(validCard).map(card => [card.join(':'), card]));
    let changed = false;
    for (const card of recordable) {
      const key = card.join(':');
      if (updated.has(key)) continue;
      updated.set(key, [...card]);
      changed = true;
    }
    if (changed) player.notebookEvidence = { ...player.notebookEvidence, [round]: [...updated.values()] };
  }

  function projection(player, round) {
    const evidence = {};
    for (let section = 1; section <= 6; section++) {
      const known = values(player.notebookEvidence?.[section]);
      if (section === round) known.push(...values(player.hand));
      evidence[section] = known.filter(card => validCard(card) && card[0] !== 4).map(card => [...card]);
    }
    return {
      evidence,
      hand: values(player.hand).filter(validCard).map(card => [...card]),
      discard: values(player.discard).filter(validCard).map(card => [...card])
    };
  }

  function suggestions(evidence, category, option, round) {
    if (category === 4 || !validRound(round)) return 0;
    const copies = new Set(values(evidence[round])
      .filter(card => validCard(card) && card[0] === category && card[1] === option).map(card => card[2]));
    return copies.size;
  }

  function normalize(value) {
    const book = { marks: {}, text: {}, assist: value?.assist === true, motion: value?.motion !== false };
    for (const [key, mark] of Object.entries(value?.marks || {})) {
      if (/^[0-4]:[0-4]:[1-6]$/.test(key) && Number.isInteger(mark) && mark > 0 && mark < marks.length) book.marks[key] = mark;
    }
    for (const [key, note] of Object.entries(value?.text || {})) {
      if (/^[0-4]$/.test(key) && typeof note === 'string') book.text[key] = note.slice(0, 6000);
    }
    return book;
  }

  function legacy(value, category) {
    return Object.entries(value || {}).flatMap(([key, mark]) => {
      const match = /^([0-4])[:-]([0-4])$/.exec(key);
      return match && Number(match[1]) === category && (mark === 1 || mark === 2)
        ? [{ option: Number(match[2]), mark: mark === 1 ? 4 : 3 }] : [];
    });
  }

  return { marks, record, projection, suggestions, normalize, legacy };
})();
