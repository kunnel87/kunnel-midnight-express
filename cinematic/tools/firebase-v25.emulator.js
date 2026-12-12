import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomInt } from 'node:crypto';

const auth = process.env.FIREBASE_AUTH_EMULATOR_HOST || '127.0.0.1:9099';
const database = process.env.FIREBASE_DATABASE_EMULATOR_HOST || '127.0.0.1:9000';
const project = process.env.GCLOUD_PROJECT || 'demo-midnight-v25';
if (!auth.startsWith('127.0.0.1:') || !database.startsWith('127.0.0.1:') || !project.startsWith('demo-')) {
  throw new Error('Use localhost emulators and a demo project for these tests.');
}

async function anonymous() {
  const response = await fetch(`http://${auth}/identitytoolkit.googleapis.com/v1/accounts:signUp?key=demo-key`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ returnSecureToken: true })
  });
  assert.equal(response.status, 200);
  return response.json();
}

function access(path, user, method = 'GET', body) {
  const url = new URL(`http://${database}/${path}.json`);
  url.searchParams.set('ns', project + '-default-rtdb');
  if (user) url.searchParams.set('auth', user.idToken);
  return fetch(url, { method, body: body === undefined ? undefined : JSON.stringify(body),
    headers: { 'Content-Type': 'application/json' } });
}

const allow = async promise => assert.equal((await promise).ok, true);
const deny = async promise => assert([401, 403].includes((await promise).status));

test('New rooms admit guests explicitly and protect hands, journals and moves', async () => {
  const [host, guest, outsider] = await Promise.all([anonymous(), anonymous(), anonymous()]);
  const hostId = host.localId;
  const guestId = guest.localId;
  const path = 'roomsV25/' + String(randomInt(1000000)).padStart(6, '0');
  const get = (child, user) => access(path + '/' + child, user);
  const put = (child, user, value) => access(path + '/' + child, user, 'PUT', value);
  await allow(access(path, host, 'PUT', {
    host: hostId, version: 25, public: { phase: 'lobby' }, admitted: { [hostId]: true }
  }));
  try {
    await deny(access('roomsV25', outsider));
    await deny(get('public'));
    await deny(get('host', guest));
    await deny(get('profiles', guest));
    await deny(put('admitted/' + guestId, guest, true));
    await allow(put('claims/' + guestId, guest, true));
    await deny(get('public', guest));
    await allow(access(path, host, 'PATCH', {
      ['admitted/' + guestId]: true, 'seats/1': guestId, ['claims/' + guestId]: null
    }));
    await allow(get('public', guest));
    await deny(get('public', outsider));
    await allow(put('profiles/' + guestId, guest, { name: 'Gast', avatar: 3, ready: true }));
    await deny(put('profiles/' + hostId, guest, { ready: false }));
    await deny(put('profiles/' + guestId, guest, { name: 'x'.repeat(25) }));
    await deny(put('presence/' + hostId + '/fake', guest, true));
    await allow(put('presence/' + guestId + '/session', guest, true));
    await allow(access(path, host, 'PATCH', {
      public: { phase: 'play', active: guestId, revision: 3 },
      ['private/' + guestId]: { hand: [[0, 0, 0]], notebookEvidence: { 1: [[0, 0, 0]] } },
      ['private/' + hostId]: { hand: [[1, 0, 0]], telegram: ['-'] },
      'private/bot-0': { hand: [[0, 4, 1]] },
      secret: { solution: [0, 1, 2, 3, 4] }
    }));
    await allow(get('private/' + guestId, guest));
    for (const child of ['private', 'private/' + hostId, 'private/bot-0', 'secret']) await deny(get(child, guest));
    await deny(put('public/revision', guest, 9));
    const action = { id: 'guest-action-0000000', revision: 3, type: 'visit', value: 1 };
    await deny(put('requests/' + guestId, guest, { ...action, revision: 2 }));
    await allow(put('requests/' + guestId, guest, action));
    await deny(put('requests/' + guestId, guest, { ...action, value: 2 }));
    await deny(put('private/' + guestId + '/hand', guest, [[0, 2, 1]]));
    await deny(put('host', host, guestId));
  } finally {
    await allow(access(path, host, 'DELETE'));
  }
});
