const scene = (title, subtitle, image, cue, point, pose) => ({ title, subtitle, image, cue, point, pose });
const investigation = [
  scene('Verdächtige befragen', 'Im Salon wird eine Aussage überprüft.', 'room0.jpg', 'step', .8, 'talk'),
  scene('Tatwaffen vergleichen', 'Der Ermittler vergleicht Hinweise im Speisewagen.', 'room1.jpg', 'paper', .85, 'inspect'),
  scene('Motive untersuchen', 'Im Schlafabteil werden mögliche Beweggründe abgewogen.', 'room2.jpg', 'paper', .85, 'think'),
  scene('Tatorte rekonstruieren', 'Im Gepäckwagen wird die Spur am Gepäckregal geprüft.', 'room3.jpg', 'luggage', .85, 'inspect')
];
const actions = {
  neighbor: scene('Nachbarn befragen', 'Eine vertrauliche Frage an den nächsten Mitspieler.', 'room0.jpg', 'step', .8, 'talk'),
  trade: scene('Kartentausch', 'Zwei Ermittler tauschen verdeckte Karten.', 'room0.jpg', 'card', .82, 'trade'),
  clock: scene('Tatzeit abgleichen', 'Der Ermittler geht die beobachteten Zeiten im Kopf durch.', 'room4.jpg', 'clock', .76, 'think')
};
const stations = [
  scene('Abfahrt aus Paris', 'Der Nachtzug setzt sich in Bewegung.', 'salon.jpg', 'steam'),
  scene('Straßburg', 'Der Zug erreicht die nächste Station.', 'salon.jpg', 'rail'),
  scene('München', 'Die Reise wird in München fortgesetzt.', 'salon.jpg', 'rail'),
  scene('Salzburg', 'Die nächste Etappe beginnt.', 'salon.jpg', 'rail'),
  scene('Wien', 'Der Nachtzug erreicht Wien.', 'salon.jpg', 'rail'),
  scene('Budapest', 'Die letzte Etappe beginnt.', 'salon.jpg', 'rail')
];
const events = {
  tunnel: scene('Tunnel bei München', 'Im Dunkeln gewinnen die Ermittler private Hinweise.', 'salon.jpg', 'rail'),
  telegram: scene('Telegramm aus Budapest', 'Die Ermittler halten ihre Zwischenvermutungen fest.', 'room4.jpg', 'telegram'),
  finale: scene('Fallauflösung', 'Die Ermittlungen sind abgeschlossen.', 'salon.jpg', 'steam')
};

// Add only licensed, deployed files here. A missing quality or unsupported
// codec falls back to the existing still without requesting placeholder URLs.
export const videos = Object.freeze({
  'station-1': {
    durationMs: 5350,
    high: { mp4: './cinematic/assets/video/paris-departure-high.mp4' },
    low: { mp4: './cinematic/assets/video/paris-departure-low.mp4' }
  }
});

export function resolveSequence({ type, room, round }) {
  if (type === 'station' && stations[round - 1]) return { ...stations[round - 1], key: 'station-' + round };
  if (events[type]) return { ...events[type], key: type };
  if (type === 'investigate' && investigation[room]) return { ...investigation[room], key: 'investigate-' + room };
  if (!actions[type]) return null;
  const entry = actions[type];
  return { ...entry, key: type, image: type === 'clock' ? entry.image : 'room' + (Number.isInteger(room) && room >= 0 && room < 5 ? room : 0) + '.jpg' };
}

export function selectSources(formats, quality, lowPower, canPlay) {
  const preferred = quality === 'auto' ? (lowPower ? 'low' : 'high') : quality;
  const alternate = preferred === 'high' ? 'low' : 'high';
  return [preferred, alternate].flatMap(level => [
    ['webm', 'video/webm'], ['mp4', 'video/mp4']
  ].flatMap(([format, mime]) => formats?.[level]?.[format] && canPlay(mime) ? [formats[level][format]] : []));
}

export function sequenceDuration(mode, world, clipLength) {
  if (mode === 'off') return 0;
  if (mode === 'short') return world ? .73 : 780;
  if (Number.isFinite(clipLength)) {
    const duration = Math.max(1000, Math.min(12000, clipLength));
    return world ? duration / 1000 : duration;
  }
  return world ? 2.25 : 2050;
}
