/* The host reduces requests against one Firebase transaction snapshot. */
const MidnightOnline = (() => {
  const members = room => [room.host, ...Object.values(room.seats || {})];
  const hand = (room, uid) => room.private[uid];
  // RTDB treats null and empty collections as absent.
  const cards = value => Object.values(value || {});
  const same = (a, b) => a.join(':') === b.join(':');
  const see = (player, card) => {
    const seen = cards(player.seen);
    if (!seen.some(other => same(card, other))) player.seen = [...seen, card];
  };

  function start(room, categories, randomize) {
    const order = members(room);
    if (room.public.phase !== 'lobby' || order.length < 2 || order.length > 5) return;
    const solution = categories.map(category => randomize(category.map((_, i) => i))[0]);
    const deck = [];
    categories.forEach((category, c) => category.forEach((_, i) => {
      deck.push([c, i, 0]);
      if (solution[c] !== i) deck.push([c, i, 1]);
    }));
    room.secret = { solution };
    room.private = Object.fromEntries(order.map(uid => [uid, { hand: [], room: 0 }]));
    randomize(deck).forEach((card, i) => hand(room, order[i % order.length]).hand.push(card));
    order.forEach(uid => { hand(room, uid).seen = [...hand(room, uid).hand]; });
    const { hostPresence } = room.public;
    room.public = { phase: 'play', order, round: 1, turn: 0, actions: 4, active: order[0], revision: 0 };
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
    const others = game.order.filter(id => id !== uid);
    const next = game.order[(game.turn + 1) % game.order.length];
    const addLog = message => {
      game.log = [`Ermittler ${game.turn + 1}: ${message}`, ...cards(game.log)].slice(0, 30);
    };

    if (game.phase === 'guess' && type === 'accuse' && typeof value === 'string' && /^[0-4]{5}$/.test(value)) {
      player.guess = Array.from(value, Number);
      if (++game.turn === game.order.length) {
        const solution = room.secret.solution;
        game.result = {
          solution,
          scores: game.order.map(id => hand(room, id).guess.filter((v, i) => v === solution[i]).length)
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
        if (!Number.isInteger(value) || value < 0 || value > 4) return 'Unbekanntes Abteil.';
        player.room = value;
        delete player.evidence;
        break;
      case 'investigate':
      case 'neighbor':
      case 'clock': {
        const neighbor = type === 'neighbor';
        const clock = type === 'clock' || (roomIndex === 4 && !neighbor);
        const category = clock ? 4 : roomIndex;
        const key = `${category}-${Number(neighbor)}`;
        const cost = neighbor ? 1 : rules.costs[category];
        if (game.actions < cost || used[key]) return 'Diese Ermittlung ist nicht verfügbar.';
        const pool = (neighbor ? [next] : others).flatMap(id =>
          hand(room, id).hand.filter(card => card[0] === category).map(card => ({ card, owner: id })));
        const picks = rules.shuffle(pool).slice(0, clock ? 3 : neighbor ? 1 : rules.limits[category]);
        const found = picks.map(pick => pick.card);
        if (clock && !found.length) return 'Keine Uhrzeit gefunden.';
        player.used = { ...used, [key]: true };
        game.actions -= cost;
        delete player.evidence;
        if (clock) {
          player.challenge = found;
        } else {
          found.forEach(card => see(player, card));
          player.evidence = { type: 'found', cards: found, sources: picks.map(pick => game.order.indexOf(pick.owner)) };
        }
        addLog(clock ? 'Uhren beobachtet' : neighbor ? 'Nachbarn befragt' : rules.actions[category]);
        break;
      }
      case 'clockAnswer': {
        if (!player.challenge || !Number.isInteger(value) || value < 0 || value > 4) return 'Keine gültige Uhrzeit.';
        const found = cards(player.challenge).filter(card => card[1] === value);
        found.forEach(card => see(player, card));
        player.evidence = { type: 'clock', cards: found };
        delete player.challenge;
        break;
      }
      case 'trade': {
        if (game.actions < 2 || !Number.isInteger(value) || !player.hand[value]) return 'Dieser Tausch ist nicht möglich.';
        const other = hand(room, next);
        const received = rules.shuffle([...other.hand])[0];
        const index = other.hand.findIndex(card => same(card, received));
        other.hand[index] = player.hand[value];
        player.hand[value] = received;
        see(other, other.hand[index]);
        see(player, received);
        player.evidence = { type: 'trade', cards: [received] };
        game.actions -= 2;
        addLog('eine Karte getauscht');
        break;
      }
      case 'end':
        delete player.used;
        delete player.evidence;
        if (++game.turn === game.order.length) {
          game.turn = 0;
          if (game.round === 6) game.phase = 'guess';
          else game.round++;
        }
        game.active = game.order[game.turn];
        game.actions = rules.budget(game.round);
        break;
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
