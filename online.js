/* Firebase stays unloaded until the player opens the online mode. */
const onlineRules = { actions, shuffle };
const onlineSessionKey = 'midnight-online-room-v25';
const legacySessionKey = 'midnight-online-room-v13';
const sixDigits = /^[0-9]{6}$/;
const legacyCode = /^[A-Z2-9]{8}$/;
const inviteCode = new URLSearchParams(location.search).get('room') || '';
const html = value => String(value ?? '').replace(/[&<>"']/g, glyph =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[glyph]);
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
    A.innerHTML = '<section class="multiplayer-lobby"><h2>Online spielen</h2><p>Verbindung wird vorbereitet …</p><button id="online-menu">Hauptmenü</button></section>';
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
      const saved = localStorage.getItem(onlineSessionKey) || localStorage.getItem(legacySessionKey);
      this.entry(saved && (sixDigits.test(saved) || legacyCode.test(saved)) ? saved : '');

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
    A.innerHTML = `<section class="multiplayer-lobby"><h2>Online spielen</h2><p>Für zwei bis fünf Personen. Der Gastgeber bestätigt neue Teilnehmer.</p>
      ${saved ? '<button id="online-resume">Raum wieder öffnen</button>' : ''}
      <label>Einladungscode <input id="online-code" maxlength="8" autocomplete="off" autocapitalize="characters" placeholder="000000" value="${sixDigits.test(inviteCode) ? inviteCode : ''}"></label>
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
      for (let attempt = 0; attempt < 4; attempt++) {
        const sample = crypto.getRandomValues(new Uint32Array(1))[0];
        const code = String(sample % 1000000).padStart(6, '0');
        const ref = this.db.ref('roomsV25').child(code);
        if ((await ref.child('admitted').child(this.uid).get()).exists()) continue;
        try {
          await ref.set({ host: this.uid, version: 25, public: { phase: 'lobby' },
            admitted: { [this.uid]: true }, options: { aiCount: 0, difficulty: 'normal' } });
        } catch (error) {
          if (error.code !== 'PERMISSION_DENIED') throw error;
          continue;
        }
        this.attach(code, ref, true);
        return;
      }
      throw Error('Raum konnte nicht erstellt werden. Sind die v2.5-Datenbankregeln veröffentlicht?');
    });
  }

  join(code) {
    return this.enter(async () => {
      if (legacyCode.test(code)) return this.joinLegacy(code);
      if (!sixDigits.test(code)) throw Error('Bitte gib einen sechsstelligen Einladungscode ein.');
      const ref = this.db.ref('roomsV25').child(code);
      const admission = ref.child('admitted').child(this.uid);
      if (!(await admission.get()).val()) {
        try {
          await ref.child('claims').child(this.uid).set(true);
        } catch {
          if (!(await admission.get()).val()) throw Error('Der Raum ist nicht für neue Anfragen geöffnet.');
        }
        this.status('Anfrage ' + this.uid.slice(-5) + ' gesendet. Der Gastgeber muss deinen Beitritt bestätigen.');
        await new Promise((resolve, reject) => {
          const finish = error => {
            admission.off('value', receive);
            clearTimeout(timeout);
            this.cancelAdmission = undefined;
            if (error) reject(error); else resolve();
          };
          const receive = snapshot => { if (snapshot.val() === true) finish(); };
          const timeout = setTimeout(() => finish(Error('Die Anfrage wartet noch auf den Gastgeber. Versuche es erneut.')), 45000);
          this.cancelAdmission = () => finish(Error('Beitritt abgebrochen.'));
          admission.on('value', receive, finish);
        });
      }
      if (onlineView !== this) return;
      const host = (await ref.child('host').get()).val();
      this.attach(code, ref, host === this.uid);
    });
  }

  async joinLegacy(code) {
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
    Object.assign(this, { code, ref, isHost, modern: sixDigits.test(code), player: null, game: null, seats: {}, requested: null, pending: null });
    localStorage.setItem(this.modern ? onlineSessionKey : legacySessionKey, code);
    this.render();
    this.serverOffset = 0;
    this.watch(this.db.ref('.info/serverTimeOffset'), snapshot => {
      this.serverOffset = Number(snapshot.val()) || 0;
    });
    this.watch(this.db.ref('.info/connected'), snapshot => {
      this.connected = snapshot.val() === true;
      if (!this.connected) this.hostSession = undefined;
      if (this.connected && !this.hostSession) {
        if (this.modern) this.publishPresence();
        else if (this.isHost) this.publishHostPresence();
      }
      this.render();
      this.processRequests();
    });
    const setGame = snapshot => {
      const next = snapshot.val();
      const previousGame = this.game;
      const previousRevision = previousGame?.revision;
      if (this.game?.phase !== next?.phase) this.panel = 0;
      if (this.game?.caseId !== next?.caseId) {
        this.guessDraft = undefined;
        this.guessCategory = undefined;
        this.telegramDraft = undefined;
      }
      this.game = next;
      this.loadClock();
      this.render();
      if (this.modern && Number.isInteger(previousRevision)) {
        const visuals = MidnightOnline.cards(next?.visuals).filter(event => event.id > previousRevision &&
          next.order[event.actor] !== this.uid);
        if (visuals.length) {
          const steps = visuals.flatMap(event => (event.type === 'bot' ? MidnightOnline.cards(event.steps) : [{
            seat: event.actor, from: event.from ?? event.room, room: event.room, type: event.type
          }]).map(step => ({ ...step, bot: event.type === 'bot', avatar: next.avatars[step.seat], name: next.names[step.seat],
            label: ({ visit: 'Waggonwechsel', trade: 'Kartentausch', neighbor: 'Befragung', clock: 'Tatzeit beobachtet' })[step.type] || actions[step.room] })));
          if (steps.length) window.dispatchEvent(new CustomEvent('midnight-online-replay', { detail: steps }));
        }
      }
      if (previousGame && next?.round && (previousGame.phase === 'lobby' || previousGame.round !== next.round)) {
        const journey = [{ type: 'station', round: next.round }];
        if (this.modern && next.round === 3 && next.order.length > 2) journey.push({ type: 'tunnel' });
        if (next.phase === 'telegram') journey.push({ type: 'telegram' });
        window.dispatchEvent(new CustomEvent('midnight-journey', { detail: journey }));
      }
    };
    this.watch(ref.child('public'), setGame);
    this.avatar = null;
    if (this.modern && !isHost) {
      this.watch(ref.child('host'), snapshot => { this.hostId = snapshot.val(); this.render(); });
      this.watch(ref.child('profiles'), snapshot => { this.profiles = snapshot.val() || {}; this.render(); });
      this.watch(ref.child('presence'), snapshot => { this.presences = snapshot.val() || {}; this.render(); });
      this.watch(ref.child('options'), snapshot => { this.options = snapshot.val() || {}; this.render(); });
    } else if (!this.modern) {
      this.watch(ref.child('avatars').child(this.uid), snapshot => { this.avatar = snapshot.val(); this.render(); });
    }
    if (!this.modern || !isHost) this.watch(ref.child('seats'), snapshot => {
      this.seats = snapshot.val() || {};
      this.render();
    });
    this.watch(ref.child('private').child(this.uid), snapshot => {
      this.player = snapshot.val();
      if (this.player?.guess) {
        try { localStorage.removeItem(this.notesKey + '-final-draft'); } catch {}
      }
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
      const room = snapshot.val();
      this.claims = room?.claims || {};
      this.hostHasRequests = Boolean(room?.requests || room?.public?.bots?.includes(room.public.active));
      if (this.modern) {
        const presence = room?.presence || {};
        const presenceChanged = JSON.stringify(presence) !== JSON.stringify(this.presences || {});
        this.presences = presence;
        this.profiles = room?.profiles || {};
        this.options = room?.options || {};
        this.seats = room?.seats || {};
        if (presenceChanged || this.game?.phase === 'lobby') this.render();
      }
      this.processRequests();
    });
  }

  async publishPresence() {
    const session = this.ref.child('presence').child(this.uid).push();
    this.hostSession = session;
    const current = () => onlineView === this && this.hostSession === session;
    try {
      await session.onDisconnect().remove();
      if (!current()) return;
      await session.set(true);
      if (!current()) await session.remove();
    } catch {
      if (current()) this.status('Verbindungsstatus konnte nicht gespeichert werden.');
    }
  }

  async admit(uid) {
    await this.ref.transaction(room => {
      if (!room || room.public.phase !== 'lobby' || !room.claims?.[uid]) return;
      const slot = ['1', '2', '3', '4'].find(key => !room.seats?.[key]);
      if (!slot) return;
      room.seats = { ...room.seats, [slot]: uid };
      room.admitted[uid] = true;
      room.profiles = { ...room.profiles, [uid]: { name: 'Ermittler ' + (Number(slot) + 1), ready: false } };
      delete room.claims[uid];
      return room;
    }, undefined, false).catch(error => this.status(error.message));
  }

  saveProfile(patch) {
    return this.ref.child('profiles').child(this.uid).update(patch).catch(error => this.status(error.message));
  }

  shareLink() {
    const link = new URL(location.pathname, location.href);
    link.searchParams.set('room', this.code);
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(link.href).then(() => this.status('Einladungslink kopiert.'), () => this.status(link.href));
    } else this.status(link.href);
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
      await this.ref.transaction(room => {
        if (!room) return;
        const rules = { ...onlineRules, now: () => this.serverNow() };
        const processed = MidnightOnline.process(room, rules);
        return MidnightOnline.runBot(room, vals, rules) || processed ? room : undefined;
      }, undefined, false);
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

  lobbyMarkup() {
    const people = [this.hostId || (this.isHost ? this.uid : null), ...Object.values(this.seats)].filter(Boolean);
    const total = people.length;
    const aiCount = Math.min(this.options?.aiCount || 0, Math.max(0, 5 - total));
    const own = this.profiles?.[this.uid] || {};
    const connected = uid => Object.keys(this.presences?.[uid] || {}).length > 0;
    const explicit = people.map(uid => this.profiles?.[uid]?.avatar).filter(avatar => MidnightRules.isIndex(avatar));
    const unique = new Set(explicit).size === explicit.length;
    const ready = unique && total >= 2 && people.every(uid => connected(uid) && this.profiles?.[uid]?.ready);
    const roster = people.map((uid, index) => {
      const profile = this.profiles?.[uid];
      const picture = MidnightRules.isIndex(profile?.avatar) ? profile.avatar : index;
      return `<li><img src="portrait${picture}.jpg" alt=""><div><strong>${html(profile?.name || 'Ermittler ' + (index + 1))}</strong>
        <span>${vals[0][picture]} · ${connected(uid) ? 'Verbunden' : 'Getrennt'} · ${profile?.ready ? 'Bereit' : 'Wartet'}</span></div>
        ${this.isHost && uid !== this.uid && !connected(uid) ? `<button type="button" class="secondary" data-remove-seat="${html(uid)}">Platz räumen</button>` : ''}</li>`;
    });
    for (let index = 0; index < aiCount; index++) roster.push(`<li><img src="portrait${total + index}.jpg" alt=""><div><strong>Kommissar ${index + 1}</strong><span>KI · Bereit</span></div></li>`);
    const claims = Object.keys(this.claims || {});
    const options = ['easy', 'normal', 'hard'];
    return `<p>${total} von 5 Personen · ${aiCount} KI</p>
      ${unique ? '' : '<p>Bitte wählt unterschiedliche Ermittlerfiguren.</p>'}
      <button id="online-share" type="button">Einladungslink kopieren</button>
      <ul class="multiplayer-roster">${roster.join('')}</ul>
      <div class="multiplayer-profile">
        <label>Anzeigename <input id="online-name" maxlength="24" autocomplete="off" value="${html(this.nameDraft ?? own.name ?? '')}"></label>
        <button id="online-save-name" type="button" class="secondary">Name speichern</button>
        <label>Ermittlerfigur <select id="online-avatar"><option value="">Automatisch zuweisen</option>
          ${vals[0].map((name, id) => `<option value="${id}" ${own.avatar === id ? 'selected' : ''}>${name}</option>`).join('')}
        </select></label>
        <button id="online-ready" type="button" aria-pressed="${Boolean(own.ready)}" ${this.connected ? '' : 'disabled'}>${own.ready ? 'Bereitschaft zurücknehmen' : 'Bereit melden'}</button>
      </div>
      ${this.isHost ? `<div class="multiplayer-profile">
        <label>KI-Mitspieler <select id="online-bots">${Array.from({ length: Math.min(3, 5 - total) + 1 }, (_, index) =>
          `<option value="${index}" ${index === aiCount ? 'selected' : ''}>${index}</option>`).join('')}</select></label>
        <label>KI-Schwierigkeit <select id="online-difficulty">${options.map((level, index) =>
          `<option value="${level}" ${level === (this.options?.difficulty || 'normal') ? 'selected' : ''}>${['Leicht', 'Normal', 'Schwer'][index]}</option>`).join('')}</select></label>
        <button id="online-start" ${ready && this.connected ? '' : 'disabled'}>Partie starten</button>
        </div><div class="multiplayer-admission">${claims.map(uid =>
          `<button type="button" data-admit="${html(uid)}" ${total >= 5 ? 'disabled' : ''}>Anfrage ${html(uid.slice(-5))} bestätigen</button>`).join('')}</div>` : ''}
      <button class="secondary" id="online-leave">${this.isHost ? 'Lobby auflösen' : 'Lobby verlassen'}</button>`;
  }

  bindLobby() {
    this.bind('online-share', () => this.shareLink());
    const name = document.getElementById('online-name');
    name.oninput = () => { this.nameDraft = name.value; };
    this.bind('online-save-name', () => {
      const value = name.value.trim();
      if (value) this.saveProfile({ name: value, ready: false });
    });
    document.getElementById('online-avatar').onchange = event =>
      this.saveProfile({ avatar: event.target.value === '' ? null : Number(event.target.value), ready: false });
    this.bind('online-ready', () => {
      const profile = this.profiles?.[this.uid];
      const patch = { ready: !profile?.ready };
      if (name.value.trim()) patch.name = name.value.trim();
      this.saveProfile(patch);
    });
    if (this.isHost) {
      this.bind('online-start', () => this.start());
      document.getElementById('online-bots').onchange = event =>
        this.ref.child('options/aiCount').set(Number(event.target.value)).catch(error => this.status(error.message));
      document.getElementById('online-difficulty').onchange = event =>
        this.ref.child('options/difficulty').set(event.target.value).catch(error => this.status(error.message));
      A.querySelectorAll('[data-admit]').forEach(button => { button.onclick = () => this.admit(button.dataset.admit); });
      A.querySelectorAll('[data-remove-seat]').forEach(button => {
        button.onclick = () => this.removeSeat(button.dataset.removeSeat);
      });
    }
    this.bind('online-leave', () => this.leaveLobby());
  }

  async removeSeat(uid) {
    await this.ref.transaction(room => {
      if (room?.public.phase !== 'lobby' || Object.keys(room.presence?.[uid] || {}).length) return;
      const slot = Object.keys(room.seats || {}).find(key => room.seats[key] === uid);
      if (!slot) return;
      delete room.seats[slot];
      delete room.admitted[uid];
      delete room.profiles?.[uid];
      return room;
    }, undefined, false).catch(error => this.status(error.message));
  }

  async start() {
    try {
      await this.ref.transaction(room => {
        if (!room || room.public.phase !== 'lobby' || MidnightOnline.members(room).length < 2) return;
        if (MidnightOnline.start(room, vals, shuffle)) return room;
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
    this.cancelAdmission?.();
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
    const nameOf = index => html(game?.names?.[index] || `Ermittler ${index + 1}`);
    const waiting = Boolean(this.requested || this.pending);
    const enabled = this.connected && this.canAct() && !waiting;
    const seatCount = 1 + Object.keys(this.seats).length;
    const presence = game?.hostPresence;
    const hostId = this.hostId || (this.isHost ? this.uid : game?.order?.[0]);
    const hostOffline = this.modern ? Boolean(hostId && !Object.keys(this.presences?.[hostId] || {}).length)
      : presence?.enabled && !Object.keys(presence.sessions || {}).length;
    const activeOffline = this.modern && game?.active && !game.bots?.includes(game.active) &&
      !Object.keys(this.presences?.[game.active] || {}).length;
    const hostStatus = !this.isHost && this.connected && (this.modern || presence?.enabled) && phase !== 'result'
      ? (hostOffline ? 'Gastgeber ist nicht verbunden.' : 'Gastgeber ist verbunden.') : '';
    const status = !this.connected ? 'Verbindung unterbrochen. Der Raum wird automatisch wieder verbunden.'
      : waiting ? (hostOffline ? 'Dein Zug wartet auf die Rückkehr des Gastgebers.'
        : 'Aktion wartet auf den Gastgeber.') : this.banner;
    let heading = 'Online-Raum';
    let body = '<p>Spielstand wird geladen …</p>';
    let configure = () => {};
    const tabs = this.player && phase === 'play' ? ['Ermitteln', 'Notizen', 'Karten', 'Tagebuch']
      : this.player && ['guess', 'telegram'].includes(phase) ? [phase === 'guess' ? 'Anklage' : 'Telegramm', 'Notizen', 'Karten'] : [];

    if (phase === 'lobby' && this.modern) {
      heading = 'Private Reiselobby';
      body = this.lobbyMarkup();
      configure = () => this.bindLobby();
    } else if (phase === 'lobby') {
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
      const journal = `<h3>Reisetagebuch</h3><div id="online-log">${MidnightOnline.cards(game.log).map(line => `<p>${html(line)}</p>`).join('')}</div>`;
      const content = this.panel === 3 ? journal : this.playMarkup(enabled);
      body = `<p class="turn-line">Etappe ${game.round}/6 · ${stops[game.round - 1]} · ${nameOf(game.turn)} ist am Zug${activeOffline ? ' · getrennt' : ''}
        · ${game.actions}/${roundBudget(game.round)} Zeit</p>${content}`;
      configure = () => this.bindPlay();
    } else if (phase === 'telegram') {
      heading = 'Telegramm aus Budapest';
      body = `<p>${nameOf(game.turn)} übermittelt eine private Vermutung.</p>`;
      if (this.canAct()) {
        body += cats.map((category, i) => `<label>${category} <select id="online-telegram-${i}">
          <option value="-">Offen lassen</option>${vals[i].map((label, index) =>
            `<option value="${index}" ${this.telegramDraft?.[i] === String(index) ? 'selected' : ''}>${label}</option>`).join('')}</select></label>`).join('');
        body += `<button id="online-telegram" ${enabled ? '' : 'disabled'}>Telegramm abgeben</button>`;
        configure = () => {
          const fields = cats.map((_, i) => document.getElementById('online-telegram-' + i));
          fields.forEach(field => { field.onchange = () => { this.telegramDraft = fields.map(input => input.value); }; });
          this.bind('online-telegram', () => this.send('telegram', fields.map(input => input.value).join('')));
        };
      }
    } else if (phase === 'guess') {
      heading = 'Anklage';
      body = `<p>${nameOf(game.turn)} ist an der Reihe.</p>`;
      if (this.canAct()) body += '<div id="online-final-cards"></div>';
      configure = () => {
        if (!this.canAct()) return;
        const key = this.notesKey + '-final-draft';
        let saved;
        try { saved = JSON.parse(localStorage.getItem(key)); } catch {}
        MidnightFinale.mountGuess(document.getElementById('online-final-cards'), {
          draft: this.guessDraft || saved?.choice, category: this.guessCategory ?? saved?.category, enabled,
          onChange: (choice, category) => {
            this.guessDraft = choice;
            this.guessCategory = category;
            try { localStorage.setItem(key, JSON.stringify({ choice, category })); } catch {}
          },
          onConfirm: choice => this.send('accuse', choice.join(''))
        });
      };
    } else if (phase === 'result' && game.result) {
      document.getElementById('nav').hidden = true;
      if (this.resultRevision === game.revision && A.querySelector('.case-theatre')) return;
      this.resultRevision = game.revision;
      MidnightFinale.mountResult(A, {
        result: game.result, names: game.order.map((_, seat) => game.names?.[seat] || 'Ermittler ' + (seat + 1)),
        avatars: game.avatars || [], travel: MidnightOnline.cards(game.log),
        heading: 'Gemeinsame Fallauflösung', now: () => this.serverNow(),
        actions: [
          ['Neue Reise', () => { this.close(); MidnightFinale.newJourney(); }],
          ['Erneut mit denselben Mitspielern', this.modern && this.isHost ? () => this.rematch() : undefined],
          ['Zum Hauptmenü', () => this.close()]
        ],
        rematchHint: this.modern && !this.isHost ? 'Der Gastgeber kann die gemeinsame Revanche eröffnen.' : ''
      });
      return;
    }

    A.innerHTML = `<section class="online-panel ${phase === 'lobby' && this.modern ? 'multiplayer-lobby' : ''} ${phase === 'result' ? 'result-panel' : ''}"><h2>${heading}</h2><p class="room-code">Einladungscode <strong>${this.code}</strong></p>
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
        if (index === 1 || index === 2) {
          MidnightNotebook.open(index === 2 ? 'hand' : 'notes');
          return;
        }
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

  get notesKey() {
    return `midnight-notes-${this.modern ? 'v25' : 'v13'}-${this.code}-${this.uid}${this.game?.caseId ? '-case-' + this.game.caseId : ''}`;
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
  }

  async rematch() {
    const revision = this.game?.revision;
    try {
      await this.ref.transaction(room => MidnightOnline.rematch(room, revision) ? room : undefined, undefined, false);
    } catch (error) {
      const result = A.querySelector('.case-overview');
      const message = document.createElement('p');
      message.setAttribute('role', 'status');
      message.textContent = error.message;
      result?.append(message);
    }
  }

  async leaveLobby() {
    try {
      if (this.isHost) {
        const result = await this.ref.transaction(room => room?.public.phase === 'lobby' ? null : undefined);
        if (!result.committed) throw Error('Die Partie wurde bereits gestartet.');
      } else if (this.modern) {
        await this.saveProfile({ ready: false });
      } else {
        const slot = Object.keys(this.seats).find(key => this.seats[key] === this.uid);
        if (slot) {
          await this.ref.child('avatars').child(this.uid).remove().catch(() => {});
          await this.ref.child('seats').child(slot).remove();
        }
      }
      localStorage.removeItem(this.modern ? onlineSessionKey : legacySessionKey);
      this.close();
    } catch (error) {
      this.banner = error.message;
      this.render();
    }
  }
}

if (sixDigits.test(inviteCode)) onlineLobby();
