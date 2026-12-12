/* Rules shared by the local game and the Firebase host's request reducer. */
const MidnightRules = (() => {
  const costs = [1, 2, 1, 2, 2];
  const limits = [1, 2, 1, 2, 2];
  const clockRoom = 4;
  const clockDisplayTime = 3500;
  const budget = round => [4, 5, 4, 5, 4, 4][round - 1] ?? 4;
  const isIndex = (value, length = 5) => Number.isInteger(value) && value >= 0 && value < length;
  const nextSeat = (turn, count) => (turn + 1) % count;

  function deal(categories, count, shuffle, { reserve = false } = {}) {
    const solution = categories.map(category => shuffle(category.map((_, option) => option))[0]);
    const deck = [];
    categories.forEach((category, type) => category.forEach((_, option) => {
      deck.push([type, option, 0]);
      if (solution[type] !== option) deck.push([type, option, 1]);
    }));
    const hands = Array.from({ length: count }, () => []);
    const shuffled = shuffle(deck);
    const depot = reserve && count === 2 ? shuffled.splice(18) : [];
    shuffled.forEach((card, index) => hands[index % count].push(card));
    return { solution, hands, depot };
  }

  function investigation(type, room, available, used) {
    if (!isIndex(room) || !['investigate', 'neighbor', 'clock'].includes(type)) return null;
    const neighbor = type === 'neighbor';
    const clock = type === 'clock' || (room === clockRoom && !neighbor);
    const category = clock ? clockRoom : room;
    const method = neighbor ? 1 : 0;
    const cost = neighbor ? 1 : costs[category];
    return available >= cost && !used(category, method)
      ? { category, method, cost, clock, neighbor, limit: clock ? 3 : neighbor ? 1 : limits[category] }
      : null;
  }

  function investigate(others, category, limit, shuffle) {
    const pool = others.flatMap(owner => owner.hand.filter(card => card[0] === category).map(card => ({ card, owner })));
    return shuffle(pool).slice(0, limit);
  }

  function collectEvidence(others, next, depot, plan, shuffle) {
    const { category, limit, neighbor } = plan;
    const reserve = depot?.hand.length ? [depot] : [];
    if (!neighbor) return investigate([...others, ...reserve], category, limit, shuffle);
    return [next, ...reserve].flatMap(owner => investigate([owner], category, 1, shuffle));
  }

  function clockAnswer(cards, choice, until, now) {
    if (!isIndex(choice) || now < until) return null;
    return Object.values(cards).filter(card => card[1] === choice);
  }

  function exchange(player, other, index, shuffle) {
    if (!isIndex(index, player.hand.length) || !other.hand.length) return null;
    const incoming = shuffle(other.hand.map((_, slot) => slot))[0];
    const offered = player.hand[index];
    const received = other.hand[incoming];
    player.hand[index] = received;
    other.hand[incoming] = offered;
    return { offered, received };
  }

  function advance(round, turn, count) {
    const next = nextSeat(turn, count);
    if (next === 0 && round === 6) return { phase: 'guess', turn: 0, round, actions: 0 };
    const nextRound = next === 0 ? round + 1 : round;
    return { phase: 'play', turn: next, round: nextRound, actions: budget(nextRound) };
  }

  const score = (guess, solution) => solution.reduce((points, value, index) =>
    points + Number(guess?.[index] === value), 0);
  function restoreLocal(game) {
    if (!game || !['solo', 'local'].includes(game.mode) || !['play', 'guess', 'result'].includes(game.phase) ||
        !Array.isArray(game.players) || game.players.length < (game.mode === 'solo' ? 3 : 2) ||
        game.players.length > 5 || !Array.isArray(game.solution) || game.solution.length !== 5 ||
        !game.solution.every(value => isIndex(value))) throw Error('Ungültiger Spielstand.');
    if (game.phase !== 'result' && !isIndex(game.turn, game.players.length)) throw Error('Ungültiger Sitzplatz.');
    if (!Number.isInteger(game.round) || game.round < 1 || game.round > 6) throw Error('Ungültige Etappe.');
    if (game.phase === 'play' && (!Number.isInteger(game.actions) || game.actions < 0 || game.actions > budget(game.round))) {
      throw Error('Ungültiges Zeitbudget.');
    }
    for (const player of game.players) {
      if (!Array.isArray(player?.hand)) throw Error('Ungültige Handkarten.');
      player.seen ??= [...player.hand];
      player.notes ??= {};
      player.room ??= 0;
      if (!isIndex(player.room)) throw Error('Ungültiger Waggon.');
    }
    game.log ??= [];
    game.reveal ??= game.mode === 'solo';
    if (!Array.isArray(game.log)) throw Error('Ungültiges Reisetagebuch.');
    if (game.clock && (game.phase !== 'play' || !Number.isFinite(game.clock.until) || !Array.isArray(game.clock.cards))) {
      delete game.clock;
    }
    if (game.mode === 'local' && game.phase !== 'result') game.reveal = false;
    return game;
  }

  function compareResults(a, b) {
    return b.score - a.score || b.telegram - a.telegram || a.incorrect - b.incorrect;
  }

  function resultEntry(player, solution) {
    const forecast = typeof player.telegram === 'string' ? [...player.telegram] : player.telegram || [];
    const marks = solution.map((answer, index) => {
      const value = forecast[index];
      return value == null || value === '-' ? 0 : Number(value) === answer ? 1 : -1;
    });
    return {
      score: score(player.guess, solution),
      telegram: marks.reduce((sum, mark) => sum + mark, 0),
      incorrect: marks.filter(mark => mark === -1).length
    };
  }

  function resolveCase(players, solution, revealedAt) {
    const rows = players.map(player => resultEntry(player, solution));
    const sorted = rows.slice().sort(compareResults);
    return {
      solution: [...solution],
      scores: rows.map(row => row.score),
      winners: rows.flatMap((row, seat) => compareResults(row, sorted[0]) === 0 ? [seat] : []),
      entries: rows.map((row, index) => {
        const { guess, telegram } = players[index];
        return { ...row, ...(guess ? { guess: [...guess] } : {}), ...(telegram ? { hasTelegram: true } : {}) };
      }),
      revealedAt
    };
  }

  return { costs, limits, clockDisplayTime, budget, isIndex, nextSeat, deal, investigation, investigate, collectEvidence, clockAnswer, exchange, advance, score, restoreLocal, compareResults, resultEntry, resolveCase };
})();
