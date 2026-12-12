/* Firebase stays unloaded until the player opens the online mode. */
const onlineRules = { actions, shuffle };
const onlineSessionKey = 'midnight-online-room-v13';
let onlineServices;
let onlineView;

function onlineLobby() {
  onlineView = new OnlineView();
  onlineView.open();
}

class OnlineView {
  constructor() {
    this.listeners = [];
    this.panel = 0;
    this.banner = '';
    this.challengeTimer = undefined;
    this.connected = false;
  }

  async open() {
    document.getElementById('nav').hidden = true;
    A.innerHTML = '<section><h2>Online spielen</h2><p>Verbindung wird vorbereitet …</p><button id="online-menu">Hauptmenü</button></section>';
    this.bind('online-menu', () => this.close());
    try {
      onlineServices ??= this.connect().catch(error => {
        onlineServices = undefined;
        throw error;
      });
      const { db, uid } = await onlineServices;
      if (onlineView !== this) return;
      this.db = db;
      this.uid = uid;
      const saved = localStorage.getItem(onlineSessionKey);
      if (saved && /^[A-Z2-9]{8}$/.test(saved)) this.entry(saved);
      else this.entry();
    } catch (error) {
      this.entry('', error.message);
    }
  }

  async connect() {
    if (!window.MIDNIGHT_FIREBASE?.apiKey) throw Error('Firebase ist nicht eingerichtet.');
    const base = 'https://www.gstatic.com/firebasejs/10.14.1/';
    for (const [module, loaded] of [['app', () => window.firebase], ['auth', () => window.firebase?.auth], ['database', () => window.firebase?.database]]) {
      if (loaded()) continue;
      await new Promise((resolve, reject) => {
        const script = document.createElement('script');
        script.src = base + 'firebase-' + module + '-compat.js';
        script.onload = resolve;
        script.onerror = () => {
          script.remove();
          reject(Error('Firebase ist nicht erreichbar.'));
        };
        document.head.append(script);
      });
    }
    const app = firebase.apps.length ? firebase.app() : firebase.initializeApp(window.MIDNIGHT_FIREBASE);
    const auth = app.auth();
    await auth.setPersistence(firebase.auth.Auth.Persistence.LOCAL);
    const previous = await new Promise((resolve, reject) => {
      const unsubscribe = auth.onAuthStateChanged(user => {
        unsubscribe();
        resolve(user);
      }, reject);
    });
    const user = previous || (await auth.signInAnonymously()).user;
    return { uid: user.uid, db: app.database() };
  }

  bind(id, callback) {
    document.getElementById(id).onclick = callback;
  }

  status(message) {
    const status = document.getElementById('online-status');
    if (onlineView === this && status) status.textContent = message;
  }

  entry(saved = '', error = '') {
    if (onlineView !== this) return;
    A.innerHTML = `<section><h2>Online spielen</h2><p>Für 2 bis 5 Spieler. Der Gastgeber startet die Partie.</p>
      ${saved ? '<button id="online-resume">Raum wieder öffnen</button>' : ''}
      <label>Einladungscode <input id="online-code" maxlength="8" autocomplete="off" autocapitalize="characters"></label>
      <button id="online-join">Raum beitreten</button> <button id="online-create">Raum erstellen</button>
      <p id="online-status" role="status"></p><button class="secondary" id="online-menu">Hauptmenü</button></section>`;
    this.status(error);
    this.bind('online-menu', () => this.close());
    if (saved) this.bind('online-resume', () => this.join(saved));
    this.bind('online-join', () => this.join(document.getElementById('online-code').value.trim().toUpperCase()));
    this.bind('online-create', () => this.create());
    if (!this.db) {
      document.getElementById('online-join').disabled = true;
      document.getElementById('online-create').textContent = 'Erneut verbinden';
      this.bind('online-create', () => this.open());
    }
  }

  async enter(operation) {
    if (this.entering) return;
    this.entering = true;
    this.status('Raum wird geöffnet …');
    try {
      await operation();
    } catch (error) {
      this.status(error.message);
    } finally {
      this.entering = false;
    }
  }

  create() {
    return this.enter(async () => {
      const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
      const code = Array.from(crypto.getRandomValues(new Uint8Array(8)), n => alphabet[n % 32]).join('');
      const ref = this.db.ref('roomsV13').child(code);
      await ref.set({ host: this.uid, public: { phase: 'lobby' } });
      this.attach(code, ref, true);
    });
  }

  join(code) {
    return this.enter(async () => {
      if (!/^[A-Z2-9]{8}$/.test(code)) throw Error('Bitte gib einen achtstelligen Einladungscode ein.');
      const ref = this.db.ref('roomsV13').child(code);
      const host = (await ref.child('host').once('value')).val();
      if (!host) throw Error('Dieser Raum wurde nicht gefunden.');
      if (host === this.uid) return this.attach(code, ref, true);
      const seats = (await ref.child('seats').once('value')).val() || {};
      if (!Object.values(seats).includes(this.uid)) {
        let joined = false;
        for (const slot of ['1', '2', '3', '4']) {
          if (seats[slot]) continue;
          try {
            const result = await ref.child('seats').child(slot).transaction(uid => uid === null ? this.uid : undefined);
            if (result.committed) {
              joined = true;
              break;
            }
          } catch (error) {
            if (error.code !== 'PERMISSION_DENIED') throw error;
            // Another tab may already have reserved a seat for this anonymous UID.
            const current = (await ref.child('seats').once('value')).val() || {};
            if (Object.values(current).includes(this.uid)) {
              joined = true;
              break;
            }
          }
        }
        if (!joined) throw Error('Der Raum ist voll oder die Partie hat bereits begonnen.');
      }
      this.attach(code, ref, false);
    });
  }

  watch(ref, callback) {
    ref.on('value', callback, error => {
      this.banner = error.message;
      this.render();
    });
    this.listeners.push(() => ref.off('value', callback));
  }

  attach(code, ref, isHost) {
    if (onlineView !== this) return;
    Object.assign(this, { code, ref, isHost, player: null, game: null, seats: {}, requested: null, pending: null });
    localStorage.setItem(onlineSessionKey, code);
    this.render();
    this.serverOffset = 0;
    this.watch(this.db.ref('.info/serverTimeOffset'), snapshot => {
      this.serverOffset = Number(snapshot.val()) || 0;
    });
    this.watch(this.db.ref('.info/connected'), snapshot => {
      this.connected = snapshot.val() === true;
      if (!this.connected) this.hostSession = undefined;
      if (this.isHost && this.connected && !this.hostSession) this.publishHostPresence();
      this.render();
      this.processRequests();
    });
    const setGame = snapshot => {
      const next = snapshot.val();
      if (this.game?.phase !== next?.phase) this.panel = 0;
      this.game = next;
      this.loadClock();
      this.render();
    };
    this.watch(ref.child('public'), setGame);
    this.avatar = null;
    const avatar = ref.child('avatars').child(this.uid);
    const avatarChanged = snapshot => {
      this.avatar = snapshot.val();
      this.render();
    };
    avatar.on('value', avatarChanged, () => {
      // Existing production rooms remain playable before the optional rule is published.
    });
    this.listeners.push(() => avatar.off('value', avatarChanged));
    this.watch(ref.child('seats'), snapshot => {
      this.seats = snapshot.val() || {};
      this.render();
    });
    this.watch(ref.child('private').child(this.uid), snapshot => {
      this.player = snapshot.val();
      const receipt = this.player?.receipt;
      if (receipt && receipt.id === this.pending) {
        this.banner = receipt.message;
        this.pending = null;
      }
      this.loadClock();
      this.render();
    });
    this.watch(ref.child('requests').child(this.uid), snapshot => {
      this.requested = snapshot.val();
      this.render();
    });
    if (isHost) this.watch(ref, snapshot => {
      this.hostHasRequests = Boolean(snapshot.val()?.requests);
      this.processRequests();
    });
  }

  async publishHostPresence() {
    const presence = this.ref.child('public/hostPresence');
    const session = presence.child('sessions').push();
    this.hostSession = session;
    const isCurrent = () => onlineView === this && this.hostSession === session;
    try {
      // Register cleanup before advertising this connection, including on abrupt exits.
      await session.onDisconnect().remove();
      if (!isCurrent()) return;
      await presence.transaction(state => {
        if (!isCurrent()) return;
        return { enabled: true, sessions: { ...state?.sessions, [session.key]: true } };
      }, undefined, false);
      if (!isCurrent()) await session.remove();
    } catch (error) {
      if (!isCurrent()) return;
      this.banner = 'Verbindungsstatus konnte nicht veröffentlicht werden.';
      this.render();
    }
  }

  async processRequests() {
    if (!this.isHost || !this.hostHasRequests || !this.connected || this.processing || onlineView !== this) return;
    this.processing = true;
    try {
      this.hostHasRequests = false;
      await this.ref.transaction(room =>
        room && MidnightOnline.process(room, { ...onlineRules, now: () => this.serverNow() })
          ? room : undefined, undefined, false);
    } catch (error) {
      this.hostHasRequests = false;
      this.banner = error.message;
      this.render();
    } finally {
      this.processing = false;
    }
    if (this.hostHasRequests && this.game?.phase !== 'lobby') this.processRequests();
  }

  async chooseAvatar(value) {
    this.savingAvatar = true;
    try {
      await this.ref.child('avatars').child(this.uid).set(value === '' ? null : Number(value));
      this.banner = '';
    } catch {
      this.banner = 'Figur konnte nicht gespeichert werden. Die Partie kann mit Standardfiguren starten.';
    } finally {
      this.savingAvatar = false;
      this.render();
    }
  }

  async start() {
    try {
      await this.ref.transaction(room => {
        if (!room || room.public.phase !== 'lobby' || MidnightOnline.members(room).length < 2) return;
        MidnightOnline.start(room, vals, shuffle);
        return room;
      }, undefined, false);
    } catch (error) {
      this.banner = error.message;
      this.render();
    }
  }

  async send(type, value = 0) {
    if (!this.canAct() || this.pending || this.requested || !this.connected) return;
    if (this.player?.challenge && (type !== 'clockAnswer' || this.showTimes)) return;
    const id = this.ref.push().key;
    this.pending = id;
    this.banner = '';
    const revision = this.game.revision;
    this.render();
    try {
      await this.ref.child('requests').child(this.uid).set({ id, revision, type, value });
    } catch (error) {
      if (this.pending === id) this.pending = null;
      this.banner = error.code === 'PERMISSION_DENIED' ? 'Aktion wurde abgelehnt. Bitte prüfe den aktuellen Spielstand.' : error.message;
      this.render();
    }
  }

  canAct() {
    return this.game?.order?.[this.game.turn] === this.uid;
  }

  serverNow() {
    return Date.now() + this.serverOffset;
  }

  loadClock() {
    if (!this.player?.challenge) {
      clearTimeout(this.challengeTimer);
      this.clockUntil = undefined;
      this.showTimes = false;
      return;
    }
    if (this.game?.phase !== 'play') return;
    const until = this.player.challengeUntil || this.clockUntil || this.serverNow() + MidnightRules.clockDisplayTime;
    if (this.clockUntil === until) return;
    this.clockUntil = until;
    const timeLeft = until - this.serverNow();
    this.showTimes = timeLeft > 0;
    clearTimeout(this.challengeTimer);
    if (this.showTimes) this.challengeTimer = setTimeout(() => {
      this.showTimes = false;
      this.render();
    }, timeLeft);
  }

  close() {
    const hostSession = this.hostSession;
    this.hostSession = undefined;
    if (hostSession) hostSession.remove().catch(() => {});
    this.listeners.forEach(stop => stop());
    clearTimeout(this.challengeTimer);
    onlineView = null;
    menu();
  }

  render() {
    if (onlineView !== this || !this.ref) return;
    const game = this.game;
    const phase = game?.phase;
    const nameOf = index => `Ermittler ${index + 1}`;
    const waiting = Boolean(this.requested || this.pending);
    const enabled = this.connected && this.canAct() && !waiting;
    const seatCount = 1 + Object.keys(this.seats).length;
    const presence = game?.hostPresence;
    const hostOffline = presence?.enabled && !Object.keys(presence.sessions || {}).length;
    const hostStatus = !this.isHost && this.connected && presence?.enabled && phase !== 'result'
      ? (hostOffline ? 'Gastgeber ist nicht verbunden.' : 'Gastgeber ist verbunden.') : '';
    const status = !this.connected ? 'Verbindung unterbrochen. Der Raum wird automatisch wieder verbunden.'
      : waiting ? (hostOffline ? 'Dein Zug wartet auf die Rückkehr des Gastgebers.'
        : 'Aktion wartet auf den Gastgeber.') : this.banner;
    let heading = 'Online-Raum';
    let body = '<p>Spielstand wird geladen …</p>';
    let configure = () => {};
    const tabs = this.player && phase === 'play' ? ['Ermitteln', 'Notizen', 'Karten', 'Tagebuch']
      : this.player && phase === 'guess' ? ['Anklage', 'Notizen', 'Karten'] : [];

    if (phase === 'lobby') {
      body = `<p>${seatCount} von 5 Plätzen belegt</p>
        <label>Ermittlerfigur <select id="online-avatar" ${!this.connected || this.savingAvatar ? 'disabled' : ''}>
          <option value="">Automatisch zuweisen</option>
          ${vals[0].map((name, id) => `<option value="${id}" ${this.avatar === id ? 'selected' : ''}>${name}</option>`).join('')}
        </select></label>
        ${this.isHost ? `<button id="online-start" ${seatCount < 2 || !this.connected || this.savingAvatar ? 'disabled' : ''}>Partie starten</button>` : '<p>Der Gastgeber startet die Partie.</p>'}
        <button class="secondary" id="online-leave">Platz freigeben</button>`;
      configure = () => {
        if (this.isHost) this.bind('online-start', () => this.start());
        document.getElementById('online-avatar').onchange = event => this.chooseAvatar(event.target.value);
        this.bind('online-leave', () => this.leaveLobby());
      };
    } else if (phase === 'play' && this.player) {
      heading = 'Online-Ermittlungen';
      const journal = `<h3>Reisetagebuch</h3><div id="online-log">${MidnightOnline.cards(game.log).map(line => `<p>${line}</p>`).join('')}</div>`;
      const content = [this.playMarkup(enabled), this.notesPanel(), this.handPanel(), journal];
      body = `<p class="turn-line">Etappe ${game.round}/6 · ${stops[game.round - 1]} · ${nameOf(game.turn)} ist am Zug
        · ${game.actions}/${roundBudget(game.round)} Zeit</p>${content[this.panel]}`;
      configure = () => this.bindPlay();
    } else if (phase === 'guess') {
      heading = 'Anklage';
      body = `<p>${nameOf(game.turn)} ist an der Reihe.</p>`;
      if (this.canAct()) {
        body += cats.map((category, i) => `<label>${category} <select id="online-guess-${i}">${vals[i].map((label, index) =>
          `<option value="${index}" ${this.guessDraft?.[i] === String(index) ? 'selected' : ''}>${label}</option>`).join('')}</select></label>`).join('');
        body += `<button id="online-accuse" ${enabled ? '' : 'disabled'}>Anklage abgeben</button>`;
      }
      if (this.player && this.panel) body = this.panel === 1 ? this.notesPanel() : this.handPanel();
      configure = () => {
        if (this.player) this.bindPrivate();
        if (!this.canAct() || this.panel) return;
        const selects = cats.map((_, i) => document.getElementById(`online-guess-${i}`));
        selects.forEach(select => { select.onchange = () => { this.guessDraft = selects.map(input => input.value); }; });
        this.bind('online-accuse', () => this.send('accuse', selects.map(input => input.value).join('')));
      };
    } else if (phase === 'result') {
      heading = 'Gemeinsame Fallauflösung';
      const { solution, scores } = game.result;
      const best = Math.max(...scores);
      body = `<div class="resulthero"><img src="portrait${solution[0]}.jpg" alt=""></div>
        ${cats.map((category, i) => `<p>${category} <b>${vals[i][solution[i]]}</b></p>`).join('')}
        <img class="finalweapon" src="weapon${solution[1]}.jpg" alt="">
        <h3>Ergebnis</h3>${scores.map((score, i) => `<p>${nameOf(i)} · ${score}/5 ${score === best ? '· Sieg' : ''}</p>`).join('')}`;
    }

    A.innerHTML = `<section class="online-panel ${phase === 'result' ? 'result-panel' : ''}"><h2>${heading}</h2><p class="room-code">Einladungscode <strong>${this.code}</strong></p>
      ${this.player && game?.order ? `<p class="player-id">Du bist ${nameOf(game.order.indexOf(this.uid))}.</p>` : ''}
      <p id="online-status" role="status"></p>
      ${hostStatus ? `<p id="online-host-status" role="status">${hostStatus}</p>` : ''}${body}
      <button class="secondary" id="online-menu">Hauptmenü</button></section>`;
    this.status(status);
    this.bind('online-menu', () => this.close());
    configure();
    const nav = document.getElementById('nav');
    nav.hidden = !tabs.length;
    nav.innerHTML = tabs.map((label, index) =>
      `<button class="secondary" aria-pressed="${this.panel === index}">${label}</button>`).join('');
    Array.from(nav.children).forEach((button, index) => {
      button.onclick = () => {
        this.panel = index;
        this.render();
        nav.children[index].focus();
      };
    });
  }

  playMarkup(enabled) {
    const player = this.player;
    const game = this.game;
    const room = player.room;
    const used = player.used || {};
    const disabled = condition => condition ? '' : 'disabled';
    const button = (type, value, label, active) =>
      `<button data-online-action="${type}" data-value="${value}" ${disabled(enabled && active)}>${label}</button>`;
    if (player.challenge) {
      return this.showTimes ? `<h3>Merke dir diese Exemplare</h3>${player.challenge.map(card => `<p>${this.cardText(card)}</p>`).join('')}`
        : `<h3>Welche Uhrzeit war zu sehen?</h3>${vals[4].map((time, i) => button('clockAnswer', i, time, true)).join('')}`;
    }
    const evidence = player.evidence;
    const found = MidnightOnline.cards(evidence?.cards);
    return `<div class="scene" data-room="${room}">${rooms[room]} · Nachtzug 1936</div>
      <div class="suspects">${vals[0].map((label, i) => `<figure><button data-online-bio="${i}"><img src="portrait${i}.jpg" alt="">${label}</button></figure>`).join('')}</div>
      <div class="roomgallery">${rooms.map((label, i) => button('visit', i, `<img src="room${i}.jpg" alt="">${label}`, true)).join('')}</div>
      <div class="roomactions">
        ${button('investigate', 0, `${actions[room]} (${costs[room]} Zeit)`, game.actions >= costs[room] && !used[room + '-0'])}
        ${button('neighbor', 0, game.hasDepot ? 'Mitspieler und Depot prüfen (1 Zeit)' : 'Nachbarn befragen (1 Zeit)', game.actions >= 1 && !used[room + '-1'])}
        ${button('clock', 0, 'Tatzeit beobachten (2 Zeit)', game.actions >= 2 && !used['4-0'])}
      </div>
      <label class="trade-select"><span class="sr-only">Eigene Karte für den Tausch</span><select id="online-trade-card">${player.hand.map((card, i) =>
        `<option value="${i}" ${this.tradeDraft === String(i) ? 'selected' : ''}>${this.cardText(card)}</option>`).join('')}</select></label>
      <button id="online-trade" ${disabled(enabled && game.actions >= 2)}>Kartentausch (2 Zeit)</button>
      <p class="evidence">${evidence ? (found.length ? found.map((card, i) => {
        const source = evidence.sources?.[i];
        if (source === -1) return `Hinweisdepot: ${this.cardText(card)}`;
        return source === undefined ? this.cardText(card) : `Ermittler ${source + 1} zeigt ${this.cardText(card)}`;
      }).join(' · ')
        : evidence.type === 'clock' ? 'Leider falsch erinnert.' : 'Keine Karte gefunden.') : 'Deine Ermittlungsergebnisse erscheinen hier.'}</p>
      ${button('end', 0, 'Zug beenden', true)}`;
  }

  cardText(card) {
    return `${name(card)} (${card[2] ? 'B' : 'A'})`;
  }

  cardMarkup(card) {
    const prefix = { 0: 'portrait', 1: 'weapon', 3: 'room' }[card[0]];
    const visual = prefix ? `<img src="${prefix}${card[1]}.jpg" alt="">` : `<span class="symbol" aria-hidden="true">${symbols[card[0]][card[1]]}</span>`;
    return `<div class="clue">${visual}<small>${cats[card[0]]}</small>${this.cardText(card)}</div>`;
  }

  notesMarkup() {
    const seen = MidnightOnline.cards(this.player.seen);
    const notes = this.readNotes();
    return cats.map((category, c) => `<h3>${category}</h3><div class="note">${vals[c].map((label, i) => {
      const count = seen.filter(card => card[0] === c && card[1] === i).length;
      const key = `${c}-${i}`;
      const mark = notes[key] || 0;
      const style = mark === 2 ? 'cross' : count === 2 ? 'two' : count === 1 ? 'one' : 'secondary';
      return `<button class="${style}" data-online-note="${key}">${label} · ${count}/2${mark === 1 ? ' ?' : mark === 2 ? ' ×' : ''}</button>`;
    }).join('')}</div>`).join('');
  }

  get notesKey() {
    return `midnight-notes-v13-${this.code}-${this.uid}`;
  }

  readNotes() {
    try {
      return JSON.parse(localStorage.getItem(this.notesKey)) || {};
    } catch {
      return {};
    }
  }

  handPanel() {
    return `<h3>Eigene Karten</h3><div id="online-hand" class="grid">${this.player.hand.map(card => this.cardMarkup(card)).join('')}</div>`;
  }

  notesPanel() {
    return `<h3>Privates Ermittlungsnotizbuch</h3><div id="online-notes">${this.notesMarkup()}</div>`;
  }

  bindPrivate() {
    A.querySelectorAll('[data-online-note]').forEach(button => {
      button.onclick = () => {
        const notes = this.readNotes();
        const key = button.dataset.onlineNote;
        notes[key] = ((notes[key] || 0) + 1) % 3;
        localStorage.setItem(this.notesKey, JSON.stringify(notes));
        this.render();
      };
    });
  }

  bindPlay() {
    A.querySelectorAll('[data-online-action]').forEach(button => {
      button.onclick = () => this.send(button.dataset.onlineAction, Number(button.dataset.value));
    });
    A.querySelectorAll('[data-online-bio]').forEach(button => {
      button.onclick = () => bio(Number(button.dataset.onlineBio));
    });
    const tradeCard = document.getElementById('online-trade-card');
    if (tradeCard) {
      tradeCard.onchange = () => { this.tradeDraft = tradeCard.value; };
      this.bind('online-trade', () => this.send('trade', Number(tradeCard.value)));
    }
    this.bindPrivate();
  }

  async leaveLobby() {
    try {
      if (this.isHost) {
        const result = await this.ref.transaction(room => room?.public.phase === 'lobby' ? null : undefined);
        if (!result.committed) throw Error('Die Partie wurde bereits gestartet.');
      } else {
        const slot = Object.keys(this.seats).find(key => this.seats[key] === this.uid);
        if (slot) {
          await this.ref.child('avatars').child(this.uid).remove().catch(() => {});
          await this.ref.child('seats').child(slot).remove();
        }
      }
      localStorage.removeItem(onlineSessionKey);
      this.close();
    } catch (error) {
      this.banner = error.message;
      this.render();
    }
  }
}
