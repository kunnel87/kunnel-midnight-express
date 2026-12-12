/* The host reduces requests against one Firebase transaction snapshot. */
const MidnightOnline = (() => {
  const members = room => [...new Set([room.host, ...Object.values(room.seats || {})].filter(uid => typeof uid === 'string' && uid.length))];
  const hand = (room, uid) => room.private[uid];
  // RTDB treats null and empty collections as absent.
  const cards = value => Object.values(value || {});
  const same = (a, b) => a.join(':') === b.join(':');
  const see = (player, card, round) => {
    MidnightNotebookModel.record(player, round, [card]);
    const seen = cards(player.seen);
    if (!seen.some(other => same(card, other))) player.seen = [...seen, card];
  };

  function start(room, categories, randomize) {
    const order = members(room);
    if (room.public.phase !== 'lobby' || order.length < 2 || order.length > 5) return;
    const { solution, hands, depot } = MidnightRules.deal(categories, order.length, randomize, { reserve: true });
    room.secret = depot.length ? { solution, depot } : { solution };
    room.private = Object.fromEntries(order.map((uid, index) => [uid, { hand: hands[index], room: 0 }]));
    order.forEach(uid => {
      const player = hand(room, uid);
      player.seen = [...player.hand];
      MidnightNotebookModel.record(player, 1, player.hand);
    });
    const { hostPresence } = room.public;
    room.public = { phase: 'play', order, round: 1, turn: 0, actions: MidnightRules.budget(1), active: order[0], revision: 0 };
    if (depot.length) room.public.hasDepot = true;
    if (hostPresence) room.public.hostPresence = hostPresence;
    room.public.avatars = order.map((uid, index) => {
      const selection = room.avatars?.[uid];
      return Number.isInteger(selection) && selection >= 0 && selection < 5 ? selection : index;
    });
  }

  function apply(room, uid, request, rules) {
    const game = room.public;
    const { type, value, revision } = request;
    if (!game.order || game.order[game.turn] !== uid || game.revision !== revision) {
      return 'Der Spielstand hat sich geändert. Bitte versuche es erneut.';
    }
    const player = hand(room, uid);
    const next = game.order[MidnightRules.nextSeat(game.turn, game.order.length)];
    const addLog = message => {
      game.log = [`Ermittler ${game.turn + 1}: ${message}`, ...cards(game.log)].slice(0, 30);
    };

    if (game.phase === 'guess' && type === 'accuse' && typeof value === 'string' && /^[0-4]{5}$/.test(value)) {
      player.guess = Array.from(value, Number);
      if (++game.turn === game.order.length) {
        const solution = room.secret.solution;
        game.result = {
          solution,
          scores: game.order.map(id => MidnightRules.score(hand(room, id).guess, solution))
        };
        game.phase = 'result';
        delete game.active;
      } else {
        game.active = game.order[game.turn];
      }
      game.revision++;
      return;
    }
    if (game.phase !== 'play') return 'Diese Aktion ist jetzt nicht verfügbar.';
    const roomIndex = player.room;
    const used = player.used || {};
    if (player.challenge && type !== 'clockAnswer') return 'Schließe zuerst das Uhrengedächtnisspiel ab.';

    switch (type) {
      case 'visit':
        if (!MidnightRules.isIndex(value)) return 'Unbekanntes Abteil.';
        player.room = value;
        delete player.evidence;
        break;
      case 'investigate':
      case 'neighbor':
      case 'clock': {
        const plan = MidnightRules.investigation(type, roomIndex, game.actions,
          (category, method) => used[`${category}-${method}`]);
        if (!plan) return 'Diese Ermittlung ist nicht verfügbar.';
        const { clock, neighbor, category, method, cost } = plan;
        const others = game.order.filter(id => id !== uid).map(id => ({ id, hand: hand(room, id).hand }));
        const depot = room.secret.depot && { hand: cards(room.secret.depot) };
        const picks = MidnightRules.collectEvidence(others, others.find(owner => owner.id === next), depot, plan, rules.shuffle);
        const found = picks.map(pick => pick.card);
        if (clock && !found.length) return 'Keine Uhrzeit gefunden.';
        player.used = { ...used, [`${category}-${method}`]: true };
        game.actions -= cost;
        delete player.evidence;
        if (clock) {
          player.challenge = found;
          player.challengeUntil = (rules.now?.() ?? Date.now()) + MidnightRules.clockDisplayTime;
        } else {
          found.forEach(card => see(player, card, game.round));
          player.evidence = { type: 'found', cards: found, sources: picks.map(pick => game.order.indexOf(pick.owner.id)) };
        }
        addLog(clock ? 'Uhren beobachtet' : neighbor ? (depot ? 'Mitspieler und Depot geprüft' : 'Nachbarn befragt') : rules.actions[category]);
        break;
      }
      case 'clockAnswer': {
        if (!player.challenge || !MidnightRules.isIndex(value)) return 'Keine gültige Uhrzeit.';
        const found = MidnightRules.clockAnswer(player.challenge, value, player.challengeUntil, rules.now?.() ?? Date.now());
        if (!found) return 'Warte, bis die Uhrzeiten ausgeblendet sind.';
        found.forEach(card => see(player, card, game.round));
        player.evidence = { type: 'clock', cards: found };
        delete player.challenge;
        delete player.challengeUntil;
        break;
      }
      case 'trade': {
        if (game.actions < 2) return 'Dieser Tausch ist nicht möglich.';
        const other = hand(room, next);
        const exchange = MidnightRules.exchange(player, other, value, rules.shuffle);
        if (!exchange) return 'Dieser Tausch ist nicht möglich.';
        const { offered, received } = exchange;
        see(other, offered, game.round);
        see(player, received, game.round);
        player.evidence = { type: 'trade', cards: [received] };
        game.actions -= 2;
        addLog('eine Karte getauscht');
        break;
      }
      case 'end': {
        delete player.used;
        delete player.evidence;
        const round = game.round;
        Object.assign(game, MidnightRules.advance(round, game.turn, game.order.length));
        if (round !== game.round) {
          game.order.forEach(id => {
            const investigator = hand(room, id);
            MidnightNotebookModel.record(investigator, game.round, cards(investigator.hand));
          });
        }
        game.active = game.order[game.turn];
        break;
      }
      default:
        return 'Unbekannte Aktion.';
    }
    game.revision++;
  }

  function process(room, rules) {
    const requests = room.requests;
    if (!requests || room.public.phase === 'lobby') return false;
    const current = room.public.order[room.public.turn];
    // Process the current player's request first. Stale requests receive a private receipt.
    const order = [current, ...Object.keys(requests).filter(uid => uid !== current)];
    for (const uid of order) {
      const request = requests[uid];
      if (!request) continue;
      if (room.private[uid]) {
        const error = apply(room, uid, request, rules);
        const receipt = { id: request.id, message: error || '' };
        const actor = room.public.order.indexOf(uid);
        const type = request.type === 'clockAnswer' ? 'clock' : request.type;
        const startsClock = type === 'investigate' && !!room.private[uid].challenge;
        if (!error && !startsClock && ['investigate', 'neighbor', 'trade', 'clock'].includes(type) && request.type !== 'clock') {
          receipt.visual = { type, actor, room: room.private[uid].room };
          const source = room.private[uid].evidence?.sources?.[0];
          if (type === 'trade' || type === 'neighbor') receipt.visual.partner = (actor + 1) % room.public.order.length;
          else if (Number.isInteger(source)) receipt.visual.partner = source;
        }
        room.private[uid].receipt = receipt;
      }
      delete requests[uid];
    }
    return true;
  }

  return { start, process, members, cards };
})();
