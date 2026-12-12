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
    const people = members(room);
    if (room.public.phase !== 'lobby' || people.length < 2 || people.length > 5) return;
    if (room.version === 25 && people.some(uid => !room.profiles?.[uid]?.ready ||
      !Object.keys(room.presence?.[uid] || {}).length)) return;
    if (room.version === 25) {
      const explicit = people.map(uid => room.profiles[uid].avatar).filter(avatar => MidnightRules.isIndex(avatar));
      if (new Set(explicit).size !== explicit.length) return;
    }
    const count = room.version === 25 ? Math.min(room.options?.aiCount || 0, 5 - people.length) : 0;
    const bots = Array.from({ length: count }, (_, index) => 'bot-' + index);
    const order = [...people, ...bots];
    const { solution, hands, depot } = MidnightRules.deal(categories, order.length, randomize, { reserve: true });
    room.secret = depot.length ? { solution, depot } : { solution };
    room.private = Object.fromEntries(order.map((uid, index) => [uid, { hand: hands[index], room: 0 }]));
    order.forEach(uid => {
      const player = hand(room, uid);
      player.seen = [...player.hand];
      MidnightNotebookModel.record(player, 1, player.hand);
    });
    const { hostPresence, revision = 0, caseId } = room.public;
    room.public = { phase: 'play', order, round: 1, turn: 0, actions: MidnightRules.budget(1), active: order[0], revision };
    if (caseId) room.public.caseId = caseId;
    if (depot.length) room.public.hasDepot = true;
    if (hostPresence) room.public.hostPresence = hostPresence;
    if (room.version !== 25) {
      room.public.avatars = order.map((uid, index) => {
        const selection = room.avatars?.[uid];
        return Number.isInteger(selection) && selection >= 0 && selection < 5 ? selection : index;
      });
      return true;
    }
    const selected = new Set(people.map(uid => room.profiles[uid].avatar).filter(avatar => MidnightRules.isIndex(avatar)));
    room.public.avatars = [];
    room.public.names = order.map((uid, index) => {
      const preferred = room.profiles?.[uid]?.avatar;
      const available = [0, 1, 2, 3, 4].find(avatar => !selected.has(avatar) && !room.public.avatars.includes(avatar));
      const avatar = MidnightRules.isIndex(preferred) && !room.public.avatars.includes(preferred) ? preferred : available ??
        [0, 1, 2, 3, 4].find(id => !room.public.avatars.includes(id));
      room.public.avatars.push(avatar);
      return room.profiles?.[uid]?.name || (index < people.length ? 'Ermittler ' + (index + 1) : 'Kommissar ' + (index - people.length + 1));
    });
    if (bots.length) room.public.bots = bots;
    room.public.positions = order.map(() => 0);
    return true;
  }

  function publish(room, visual) {
    if (room.version !== 25) return;
    const game = room.public;
    game.visuals = [...cards(game.visuals), { id: game.revision, ...visual }].slice(-16);
  }

  function travel(room) {
    const game = room.public;
    const round = game.round;
    Object.assign(game, MidnightRules.advance(round, game.turn, game.order.length));
    game.active = game.order[game.turn];
    if (game.round === round) return;
    game.order.forEach(id => {
      const player = hand(room, id);
      MidnightNotebookModel.record(player, game.round, cards(player.hand));
    });
  }

  function advanceJourney(room, rules) {
    const round = room.public.round;
    travel(room);
    const game = room.public;
    if (room.version !== 25 || game.order.length < 3 || round === game.round) return;
    if (game.round === 3) {
      game.order.forEach((uid, seat) => {
        const previous = (seat + game.order.length - 1) % game.order.length;
        const next = MidnightRules.nextSeat(seat, game.order.length);
        for (const neighbor of [previous, next]) {
          const clue = rules.shuffle([...hand(room, game.order[neighbor]).hand])[0];
          if (clue) see(hand(room, uid), clue, game.round);
        }
      });
      game.log = ['München: Alle Ermittler haben im Tunnel privat Hinweise gesammelt.', ...cards(game.log)].slice(0, 30);
    }
    if (game.round === 6) {
      game.phase = 'telegram';
      game.actions = 0;
    }
  }

  function telegram(room, uid, value) {
    const game = room.public;
    hand(room, uid).telegram = value;
    if (++game.turn === game.order.length) {
      game.phase = 'play';
      game.turn = 0;
      game.actions = MidnightRules.budget(game.round);
    }
    game.active = game.order[game.turn];
    game.revision++;
  }

  function accuse(room, uid, value, now) {
    const game = room.public;
    const player = hand(room, uid);
    if (player.guess) return 'Diese Anklage wurde bereits abgegeben.';
    player.guess = value;
    if (++game.turn === game.order.length) {
      game.result = MidnightRules.resolveCase(game.order.map(id => hand(room, id)), room.secret.solution, now);
      game.phase = 'result';
      delete game.active;
    } else {
      game.active = game.order[game.turn];
    }
    game.revision++;
  }

  function rematch(room, expectedRevision) {
    const game = room?.public;
    if (room?.version !== 25 || game?.phase !== 'result' || game.revision !== expectedRevision) return false;
    const revision = game.revision + 1;
    room.public = { phase: 'lobby', revision, caseId: String(revision) };
    for (const profile of Object.values(room.profiles || {})) profile.ready = false;
    delete room.private;
    delete room.secret;
    delete room.requests;
    delete room.claims;
    return true;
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

    if (game.phase === 'telegram' && type === 'telegram' && typeof value === 'string' && /^[0-4-]{5}$/.test(value)) {
      telegram(room, uid, Array.from(value));
      return;
    }
    if (game.phase === 'guess' && type === 'accuse' && typeof value === 'string' && /^[0-4]{5}$/.test(value)) {
      return accuse(room, uid, Array.from(value, Number), rules.now?.() ?? Date.now());
    }
    if (game.phase !== 'play') return 'Diese Aktion ist jetzt nicht verfügbar.';
    const roomIndex = player.room;
    const used = player.used || {};
    if (player.challenge && type !== 'clockAnswer') return 'Schließe zuerst das Uhrengedächtnisspiel ab.';

    switch (type) {
      case 'visit':
        if (!MidnightRules.isIndex(value)) return 'Unbekanntes Abteil.';
        player.room = value;
        if (game.positions) game.positions[game.turn] = value;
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
        advanceJourney(room, rules);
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
        const actor = room.public.order.indexOf(uid);
        const from = hand(room, uid).room;
        const error = room.private[uid].receipt?.id === request.id || room.private[uid].accepted?.[request.id]
          ? 'Diese Aktion wurde bereits verarbeitet.' : apply(room, uid, request, rules);
        const receipt = { id: request.id, message: error || '' };
        if (room.version === 25 && !error) {
          const player = hand(room, uid);
          player.accepted = { ...player.accepted, [request.id]: true };
        }
        const type = request.type === 'clockAnswer' ? 'clock' : request.type;
        const startsClock = type === 'investigate' && !!room.private[uid].challenge;
        if (!error && !startsClock && ['investigate', 'neighbor', 'trade', 'clock'].includes(type) && request.type !== 'clock') {
          receipt.visual = { type, actor, room: room.private[uid].room };
          const source = room.private[uid].evidence?.sources?.[0];
          if (type === 'trade' || type === 'neighbor') receipt.visual.partner = (actor + 1) % room.public.order.length;
          else if (Number.isInteger(source)) receipt.visual.partner = source;
        }
        if (!error && receipt.visual) {
          const { type, actor, room: position } = receipt.visual;
          const visual = { type, actor, room: position };
          if (['trade', 'neighbor'].includes(type)) visual.partner = (actor + 1) % room.public.order.length;
          publish(room, visual);
        }
        if (!error && type === 'visit' && from !== request.value) publish(room, { type, actor, from, room: request.value });
        room.private[uid].receipt = receipt;
      }
      delete requests[uid];
    }
    return true;
  }

  function runBot(room, categories, rules) {
    const game = room.public;
    const uid = game.active;
    if (!game.bots?.includes(uid)) return false;
    const player = hand(room, uid);
    const observations = MidnightSolo.view(player, game.round, game.actions, []).observations;
    if (game.phase === 'telegram') {
      const forecast = MidnightComputer.probabilities(categories, observations)
        .map(row => row.includes(1) ? String(row.indexOf(1)) : '-');
      telegram(room, uid, forecast);
    } else if (game.phase === 'guess') {
      accuse(room, uid, MidnightComputer.accusation(categories, observations, rules.shuffle), rules.now?.() ?? Date.now());
    } else if (game.phase === 'play') {
      const turn = { ...game, players: game.order.map(id => hand(room, id)),
        specialties: false, difficulty: room.options?.difficulty || 'normal' };
      const steps = MidnightSolo.playTurn(turn, categories, rules.shuffle);
      game.positions[game.turn] = player.room;
      game.revision++;
      for (const step of steps) {
        const label = step.type === 'trade' ? 'Kartentausch' : step.type === 'neighbor' ? 'Nachbarn befragen' : rules.actions[step.room];
        game.log = [game.names[step.seat] + ': ' + label, ...cards(game.log)].slice(0, 30);
      }
      publish(room, { type: 'bot', actor: game.turn, ...(steps.length ? { steps } : {}) });
      advanceJourney(room, rules);
    } else return false;
    return true;
  }

  return { start, process, members, cards, runBot, rematch };
})();
