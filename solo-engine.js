/* The local referee deals and samples cards. The computer planner gets a detached view. */
const MidnightSolo = (() => {
  function remember(player, round, cards) {
    MidnightNotebookModel.record(player, round, cards);
    player.journal ??= {};
    const entries = player.journal[round] ??= [];
    for (const card of cards) {
      if (!entries.some(other => other.join(':') === card.join(':'))) entries.push([...card]);
      if (!player.seen.some(other => other.join(':') === card.join(':'))) player.seen.push([...card]);
    }
  }

  function view(player, round, remaining, used, specialty) {
    return {
      round, remaining, room: player.room,
      hand: player.hand.map(card => [...card]),
      observations: player.seen.map(card => [...card]),
      used: [...used], ...(specialty !== undefined ? { specialty } : {})
    };
  }

  function focus(player, avatar, plan) {
    return !player.focusUsed && plan.category === avatar && !plan.neighbor;
  }

  function applyFocus(plan) {
    return { ...plan, limit: plan.limit + 1 };
  }

  function playTurn(game, categories, shuffle, planner = MidnightComputer) {
    const player = game.players[game.turn];
    const others = game.players.filter(other => other !== player);
    const next = game.players[MidnightRules.nextSeat(game.turn, game.players.length)];
    const used = new Set();
    const publicActions = [];
    let remaining = game.actions;
    const avatar = game.avatars?.[game.turn] ?? ((game.avatar || 0) + game.turn) % categories.length;
    const depot = game.depot?.length ? { hand: game.depot } : null;
    remember(player, game.round, player.hand);
    while (remaining > 0) {
      const specialty = !player.focusUsed && game.specialties !== false ? avatar : undefined;
      const choice = planner.choose(categories.map(options => [...options]),
        view(player, game.round, remaining, used, specialty), game.difficulty, shuffle);
      if (!choice || !MidnightRules.isIndex(choice.room, categories.length)) break;
      if (choice.type === 'trade') {
        if (remaining < 2 || used.has('trade') || choice.room !== player.room) break;
        const trade = MidnightRules.exchange(player, next, choice.offer, shuffle);
        if (!trade) break;
        used.add('trade');
        remember(player, game.round, [trade.received]);
        remember(next, game.round, [trade.offered]);
        remaining -= 2;
        publicActions.push({ seat: game.turn, from: player.room, room: player.room, type: 'trade' });
        continue;
      }
      let plan = MidnightRules.investigation(choice.type, choice.room, remaining,
        (category, method) => used.has(category + ':' + method));
      if (!plan) break;
      const from = player.room;
      player.room = choice.room;
      used.add(plan.category + ':' + plan.method);
      const focused = specialty !== undefined && focus(player, avatar, plan);
      if (focused) plan = applyFocus(plan);
      const picks = MidnightRules.collectEvidence(others, next, depot, plan, shuffle);
      const sampled = picks.map(({ card }) => [...card]);
      const evidence = plan.clock ? planner.clockEvidence(sampled,
        view(player, game.round, remaining, used).observations, game.difficulty, shuffle) : sampled;
      remember(player, game.round, evidence);
      if (focused && evidence.length) player.focusUsed = true;
      // An empty clock search is free under the existing rules. The attempted
      // option still leaves this planner's menu so it cannot loop on it.
      if (!plan.clock || sampled.length) remaining -= plan.cost;
      publicActions.push({
        seat: game.turn, from, room: player.room,
        type: plan.clock ? 'clock' : plan.neighbor ? 'neighbor' : 'investigate'
      });
    }
    game.actions = remaining;
    return publicActions;
  }

  function arrive(game, categories, shuffle) {
    if (game.round === 3) {
      // Kunnel's two adjacent seats are independent sources in solo (3–5 seats).
      game.players.forEach((player, index) => {
        const previous = (index + game.players.length - 1) % game.players.length;
        const next = MidnightRules.nextSeat(index, game.players.length);
        const clues = [previous, next].map(seat => shuffle([...game.players[seat].hand])[0]).filter(Boolean);
        remember(player, game.round, clues);
        if (index === 0) game.last = 'Im Münchner Tunnel hast du zwei Hinweise erfasst. Sie stehen in deinem Notizbuch.';
      });
      game.log.unshift('München: Alle Ermittler haben im Tunnel privat Hinweise gesammelt.');
    }
    if (game.round === 6) {
      game.players.slice(1).forEach(player => {
        player.telegram = MidnightComputer.probabilities(categories, view(player, game.round, 0, []).observations)
          .map(odds => odds.includes(1) ? odds.indexOf(1) : null);
      });
      game.telegramPending = true;
    }
  }

  const compare = MidnightRules.compareResults;
  function ranking(players, solution) {
    return players.map(player => ({ name: player.name, ...MidnightRules.resultEntry(player, solution) })).sort(compare);
  }

  return { playTurn, remember, view, arrive, ranking, compare, focus, applyFocus };
})();
