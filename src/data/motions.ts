import type { FrontMotion, Hold, Motion, Pose, Prop, V } from '../lib/figure';

const P = (h: V, t: number, F: V, o: Partial<Pose> = {}): Pose => ({ h, t, F, ...o });
const M = (A: Pose, B: Pose, o: Partial<Motion> = {}): Motion => ({ A, B, ...o });

// Gemeinsame Geräteteile (alle Maschinen sehen gleich aus: graues Polster + Rahmen)
const seat = (x: number, y: number): Prop[] => [['rect', x - 16, y + 4, 36, 7], ['line', x + 2, y + 11, x + 2, 172, 6]];
const back = (x1: number, y1: number, x2: number, y2: number): Prop => ['pad', x1, y1, x2, y2];
const bench = (x: number, y: number, w: number): Prop[] => [['rect', x, y, w, 7], ['line', x + 8, y + 7, x + 8, 172, 5], ['line', x + w - 8, y + 7, x + w - 8, 172, 5]];

const STAND: V = [150, 166];
const ST = (S: V): Pose => P([150, 106], -90, STAND, { S });

// --- Beine ---
const squat = (S: V, S2: V = S): Motion => M(ST(S), P([122, 138], -58, STAND, { S: S2 }));
const lunge = (S: V): Motion => M(P([150, 106], -90, STAND, { S }), P([150, 138], -86, [180, 166], { G: [108, 158], K: 1, KG: -1, S }));


const M_: Record<string, Motion | FrontMotion> = {
  squat_back: squat([-4, -2]),
  squat_front: squat([14, 8]),
  squat_air: squat([36, 0], [38, -4]),
  squat_hack: M(P([146, 108], -86, STAND, { S: [4, 44] }), P([128, 136], -66, STAND, { S: [4, 44] }), { props: [back(118, 52, 96, 160)] }),
  jump: M(P([122, 138], -58, STAND, { S: [36, 0] }), P([150, 90], -90, [150, 150], { S: [10, -36], fa: 60 })),
  lunge: lunge([4, 40]),
  lunge_free: lunge([14, 20]),
  split: lunge([14, 18]),
  pistol: M(ST([36, 0]), P([124, 134], -58, STAND, { G: [178, 134], KG: 1, S: [38, 0] })),
  wallsit: M(P([128, 134], -90, [156, 164], { S: [16, 36] }), P([128, 135], -90, [156, 164], { S: [16, 36] }), { props: [['line', 114, 30, 114, 172, 6]] }),
  hinge: M(P([150, 106], -90, STAND, { S: [6, 44] }), P([126, 111], -22, STAND, { S: [0, 44] })),
  bridge: M(P([190, 160], 180, [224, 166], { H: [150, 164] }), P([190, 132], 140.5, [224, 166], { H: [150, 164] })),
  bridge_bench: M(P([190, 150], 180, [224, 166], { H: [150, 148] }), P([190, 124], 140.5, [224, 166], { H: [150, 150] }), { props: [...bench(110, 154, 50)] }),
  bridge_single: M(P([190, 160], 180, [224, 166], { G: [224, 166], H: [150, 164] }), P([190, 132], 140.5, [224, 166], { G: [238, 108], KG: 1, H: [150, 164] })),
  legpress: M(P([108, 142], -150, [136, 112], { S: [14, 10] }), P([108, 142], -150, [150, 98], { S: [14, 10] }), {
    props: [back(60, 112, 100, 152), ['line', 120, 150, 200, 60, 4], ['rect', 192, 56, 12, 40], ...seat(108, 150).slice(0, 1)]
  }),
  legpress_calf: M(P([108, 142], -150, [149, 99], { S: [14, 10], fa: 90 }), P([108, 142], -150, [154, 94], { S: [14, 10], fa: 60 }), {
    props: [back(60, 112, 100, 152), ['line', 120, 150, 200, 60, 4]]
  }),
  legext: M(P([150, 140], -96, [186, 166], { S: [10, 26] }), P([150, 140], -96, [208, 140], { S: [10, 26] }), { props: [back(142, 150, 140, 80), ...seat(150, 144).slice(0, 1)] }),
  legcurl: M(P([140, 150], 0, [82, 150], { H: [196, 156], fa: 90 }), P([140, 150], 0, [112, 108], { H: [196, 156], fa: 90 }), { props: bench(60, 158, 150).slice(0, 1) }),
  abductor: M(P([150, 140], -96, [186, 166], { S: [10, 26] }), P([150, 140], -96, [190, 160], { S: [10, 26] }), { props: [back(142, 150, 140, 80), ...seat(150, 144).slice(0, 1)] }),
  calf: M(ST([4, 40]), P([150, 98], -90, [150, 158], { S: [4, 40], fa: 60 })),
  seatedcalf: M(P([150, 140], -90, [188, 166], { S: [18, 26] }), P([150, 140], -90, [188, 158], { S: [18, 26], fa: 60 }), { props: [...seat(150, 144).slice(0, 1), back(190, 124, 168, 130)] }),
  kickback: M(P([150, 110], -64, STAND, { S: [34, 24] }), P([150, 110], -64, STAND, { G: [98, 136], KG: 1, S: [34, 24] })),
  donkey: M(P([138, 112], -18, [112, 160], { H: [182, 168], fa: 90, K: 1 }), P([138, 112], -18, [112, 160], { G: [90, 90], KG: 1, H: [182, 168], fa: 90, K: 1 })),
  sidelift: M(P([190, 156], 180, [226, 158], { H: [150, 150] }), P([190, 156], 180, [226, 158], { G: [218, 106], KG: 1, H: [150, 150] })),
  nordic: M(P([140, 130], -90, [112, 162], { S: [30, 4], fa: 90 }), P([150, 124], -125, [112, 162], { S: [8, -12], fa: 90 })),

  // --- Brust ---
  bench: M(P([200, 150], 180, [232, 166], { S: [2, -14] }), P([200, 150], 180, [232, 166], { S: [2, -46] }), { props: bench(100, 156, 140) }),
  incline: M(P([196, 140], -158, [230, 166], { S: [2, -16] }), P([196, 140], -158, [230, 166], { S: [4, -46] }), { props: [back(190, 142, 144, 108), ...bench(180, 154, 50).slice(0, 1)] }),
  chestmach: M(P([150, 140], -92, [176, 166], { S: [8, -4] }), P([150, 140], -92, [176, 166], { S: [44, -6] }), { props: [back(142, 150, 140, 70), ...seat(150, 144).slice(0, 1)] }),
  pushup: M(P([140, 139], -19, [64, 160], { H: [182, 168], fa: 90 }), P([136, 155], -4, [64, 160], { H: [182, 168], fa: 90 })),
  kneepush: M(P([146, 140], -16, [104, 152], { H: [188, 168], fa: 0, K: 1 }), P([140, 154], -4, [104, 152], { H: [188, 168], fa: 0, K: 1 })),
  pike: M(P([145, 108], 34, [112, 158], { H: [190, 168], fa: 90 }), P([150, 112], 52, [112, 158], { H: [190, 168], fa: 90 })),
  sphinx: M(P([138, 140], -16, [64, 160], { H: [176, 168], fa: 90 }), P([142, 128], -20, [64, 160], { H: [184, 168], fa: 90 })),
  plank: M(P([138, 142], -14, [64, 160], { H: [176, 168], fa: 90 }), P([138, 142], -14, [64, 160], { H: [176, 168], fa: 90 })),
  hipdip: M(P([138, 142], -14, [64, 160], { H: [176, 168], fa: 90 }), P([138, 152], -10, [64, 160], { H: [176, 168], fa: 90 })),
  climber: M(P([141, 139], -19, [64, 160], { G: [160, 150], KG: 1, H: [182, 168], fa: 90 }), P([141, 139], -19, [160, 150], { G: [64, 160], K: 1, KG: 1, H: [182, 168], fa: 90 })),
  bear: M(P([138, 112], -18, [112, 150], { G: [112, 150], H: [186, 168], fa: 90 }), P([138, 106], -18, [112, 150], { G: [126, 158], H: [186, 168], fa: 90 })),
  inchworm: M(P([150, 106], -90, STAND, { S: [6, 44] }), P([141, 139], -19, [64, 160], { H: [182, 168], fa: 90 })),
  burpee: M(P([130, 140], -40, [146, 166], { H: [182, 168] }), P([141, 139], -19, [64, 160], { H: [182, 168], fa: 90 })),
  benchdip: M(P([122, 134], -103, [176, 166], { H: [112, 138] }), P([122, 156], -103, [176, 166], { H: [112, 138] }), { props: bench(76, 138, 38).slice(0, 1) }),
  dipmach: M(P([150, 140], -92, [176, 166], { S: [6, 20] }), P([150, 140], -92, [176, 166], { S: [4, 44] }), { props: [back(142, 150, 140, 80), ...seat(150, 144).slice(0, 1)] }),
  fly: { front: true, A: { hy: 106, H: [58, 68], F: [14, 166] }, B: { hy: 106, H: [8, 70], F: [14, 166] }, hold: 'none' },

  // --- Rücken ---
  pulldown: M(P([150, 140], -96, [178, 166], { S: [22, -38] }), P([150, 140], -96, [178, 166], { S: [12, 0] }), { cable: [182, 20], props: [back(160, 120, 176, 132)] }),
  seatedrow: M(P([150, 152], -86, [206, 160], { S: [46, 4] }), P([150, 152], -86, [206, 160], { S: [10, 6] }), { cable: [236, 150], props: [['rect', 134, 156, 40, 7]] }),
  rowbent: M(P([126, 111], -30, STAND, { S: [4, 44] }), P([126, 111], -30, STAND, { S: [-6, 14] })),
  rowmach: M(P([150, 140], -92, [176, 166], { S: [44, 6] }), P([150, 140], -92, [176, 166], { S: [8, 8] }), { props: [back(172, 70, 170, 140), ...seat(150, 144).slice(0, 1)] }),
  backext: M(P([150, 98], 60, [112, 142], { S: [-6, -8] }), P([150, 98], -8, [112, 142], { S: [-6, -8] }), { props: [back(160, 104, 106, 150)] }),
  facepull: M(P([150, 106], -90, STAND, { S: [42, -2] }), P([150, 106], -90, STAND, { S: [12, -10] }), { cable: [236, 62] }),
  pronefloor: M(P([128, 158], 0, [58, 158], { H: [246, 160] }), P([128, 150], -12, [58, 146], { H: [250, 142] })),
  superman: M(P([128, 158], 0, [58, 158], { H: [250, 162] }), P([128, 154], -14, [58, 144], { H: [254, 146] })),
  snowangel: M(P([128, 158], 0, [58, 158], { H: [168, 160] }), P([128, 156], -6, [58, 156], { H: [254, 150] })),
  proneRow: M(P([128, 158], 0, [58, 158], { H: [250, 160] }), P([128, 154], -10, [58, 154], { H: [194, 154] })),
  birddog: M(P([138, 112], -18, [112, 158], { H: [182, 168], fa: 0 }), P([138, 112], -18, [112, 158], { G: [84, 114], KG: 1, H: [234, 112], fa: 0 })),

  // --- Schultern ---
  ohp: M(ST([10, -2]), ST([2, -44])),
  seatpress: M(P([150, 140], -90, [180, 166], { S: [10, -2] }), P([150, 140], -90, [180, 166], { S: [2, -44] }), { props: [back(142, 150, 140, 70), ...seat(150, 144).slice(0, 1)] }),
  lateral: { front: true, A: { hy: 106, H: [20, 104], F: [14, 166] }, B: { hy: 106, H: [62, 62], F: [14, 166] } },
  revfly: { front: true, A: { hy: 106, H: [22, 96], F: [14, 166], lean: 0 }, B: { hy: 106, H: [62, 80], F: [14, 166] } },
  circles: { front: true, A: { hy: 106, H: [60, 64], F: [14, 166] }, B: { hy: 106, H: [46, 26], F: [14, 166] } },
  jack: { front: true, A: { hy: 106, H: [20, 100], F: [8, 166] }, B: { hy: 100, H: [48, 18], F: [34, 164] } },
  thruster: M(P([122, 138], -58, STAND, { S: [10, -2] }), P([150, 106], -90, STAND, { S: [2, -44] })),
  snatch: M(P([126, 111], -30, STAND, { S: [2, 44] }), P([150, 106], -90, STAND, { S: [2, -44] })),
  shoulderTap: M(P([141, 139], -19, [64, 160], { H: [182, 168], fa: 90 }), P([141, 139], -19, [64, 160], { H: [222, 124], fa: 90 })),
  plankpunch: M(P([141, 139], -19, [64, 160], { H: [182, 168], fa: 90 }), P([141, 139], -19, [64, 160], { H: [226, 126], fa: 90 })),

  // --- Arme ---
  curl: M(ST([4, 44]), ST([24, 4])),
  preacher: M(P([150, 140], -92, [176, 166], { S: [26, 20] }), P([150, 140], -92, [176, 166], { S: [26, -6] }), { props: [back(142, 150, 140, 80), back(176, 100, 190, 118)] }),
  isocurl: M(ST([4, 44]), ST([24, 4])),
  pushdown: M(ST([16, 10]), ST([8, 44]), { cable: [168, 20] }),
  overheadext: M(ST([-4, -30]), ST([4, -44]), { cable: [96, 150] }),
  skull: M(P([200, 150], 180, [232, 166], { S: [-22, -22] }), P([200, 150], 180, [232, 166], { S: [0, -46] }), { props: bench(100, 156, 140) }),

  // --- Bauch ---
  crunch: M(P([190, 160], 180, [222, 166], { H: [160, 154], K: 1 }), P([190, 160], -150, [222, 166], { S: [-14, -14], hd: -10 })),
  revcrunch: M(P([190, 160], 180, [214, 126], { H: [150, 164] }), P([190, 152], 175, [196, 108], { H: [150, 164] })),
  legraise: M(P([190, 160], 180, [248, 156], { H: [150, 164], fa: -30 }), P([190, 160], 180, [192, 100], { H: [150, 164], fa: -90 })),
  bicycle: M(P([190, 160], -150, [212, 126], { G: [244, 150], S: [-12, -12] }), P([190, 160], -150, [244, 150], { G: [212, 126], S: [-12, -12] })),
  deadbug: M(P([190, 160], 180, [214, 128], { S: [0, -46], fa: 0 }), P([190, 160], 180, [214, 128], { G: [246, 158], S: [-44, -8] })),
  hollow: M(P([190, 158], -168, [248, 128], { S: [-44, -12], fa: -60 }), P([190, 158], -168, [248, 120], { S: [-44, -12], fa: -60 })),
  russian: M(P([150, 150], -126, [196, 126], { S: [26, -2] }), P([150, 150], -126, [196, 126], { S: [20, 18] })),
  cablecrunch: M(P([150, 128], -90, [112, 162], { S: [8, -24], fa: 90 }), P([150, 128], -34, [112, 162], { S: [8, -24], fa: 90 }), { cable: [186, 20] }),
  abmach: M(P([150, 140], -100, [178, 166], { S: [18, -8] }), P([150, 140], -58, [178, 166], { S: [20, -6] }), { props: [back(142, 150, 140, 80), ...seat(150, 144).slice(0, 1)] }),
  pallof: M(ST([14, 8]), ST([44, 6]), { cable: [236, 72] }),
  chop: M(P([150, 106], -90, STAND, { S: [-14, -40] }), P([150, 110], -70, STAND, { S: [26, 36] }), { cable: [100, 20] }),
  sidebend: { front: true, A: { hy: 106, H: [20, 104], F: [12, 166], lean: -10 }, B: { hy: 106, H: [20, 104], F: [12, 166], lean: 10 } },

  // --- Cardio / Boxen ---
  shadow: M(P([150, 112], -84, [172, 166], { G: [128, 166], S: [14, -12] }), P([150, 112], -84, [172, 166], { G: [128, 166], S: [44, -2] }), { hold: 'fist' }),
  slip: M(P([150, 112], -84, [172, 166], { G: [128, 166], S: [14, -12] }), P([142, 124], -58, [172, 166], { G: [128, 166], S: [12, -8], hd: -20 }), { hold: 'fist' }),
  squatpunch: M(P([122, 138], -58, STAND, { S: [14, -12] }), P([122, 138], -58, STAND, { S: [44, -6] }), { hold: 'fist' }),
  rope: M(P([150, 106], -90, [150, 166], { S: [22, 28] }), P([150, 98], -90, [150, 158], { S: [22, 22], fa: 60 })),
  highknees: M(P([150, 106], -86, STAND, { G: [172, 122], KG: 1, S: [14, -4] }), P([150, 106], -86, [172, 122], { G: STAND, K: 1, S: [14, -4] })),
  skater: M(P([150, 114], -76, STAND, { G: [114, 156], KG: -1, S: [22, 14] }), P([150, 114], -76, [114, 156], { G: STAND, K: -1, KG: 1, S: [-8, 20] })),
  farmer: M(P([150, 106], -90, STAND, { G: [166, 164], S: [4, 44] }), P([150, 106], -90, [134, 164], { G: STAND, S: [4, 44] }))
};

export const MOTIONS = M_;

/** Übung -> Bewegung (+ optional Halteobjekt: 'none' = nichts in den Händen) */
const MAP: Record<string, [string, Hold?]> = {
  'bb-squat': ['squat_back', 'bb'], 'leg-press': ['legpress', 'none'], 'hack-squat': ['squat_hack', 'none'], 'db-lunge': ['lunge', 'db'], 'goblet-squat': ['squat_front', 'db'],
  'leg-extension': ['legext', 'none'], 'leg-curl': ['legcurl', 'none'], rdl: ['hinge', 'bb'], 'hip-thrust': ['bridge_bench', 'bb'], 'cable-kickback': ['kickback', 'none'],
  abductor: ['abductor', 'none'], 'standing-calf': ['calf', 'none'], 'seated-calf': ['seatedcalf', 'none'], 'legpress-calf': ['legpress_calf', 'none'],
  'bench-press': ['bench', 'bb'], 'db-bench': ['bench', 'db'], 'incline-db': ['incline', 'db'], 'chest-press': ['chestmach', 'bar'], 'cable-fly': ['fly', 'rope'], 'pec-deck': ['fly', 'bar'],
  deadlift: ['hinge', 'bb'], 'lat-pulldown': ['pulldown', 'bar'], 'seated-row': ['seatedrow', 'bar'], 'db-row': ['rowbent', 'db'], 'bb-row': ['rowbent', 'bb'], 'machine-row': ['rowmach', 'bar'],
  'back-ext': ['backext', 'none'], 'face-pull': ['facepull', 'rope'], ohp: ['ohp', 'bb'], 'db-shoulder-press': ['seatpress', 'db'], 'machine-shoulder': ['seatpress', 'bar'],
  'lateral-raise': ['lateral', 'db'], 'cable-lateral': ['lateral', 'rope'], 'reverse-fly': ['revfly', 'db'], 'bb-curl': ['curl', 'bb'], 'db-curl': ['curl', 'db'], 'hammer-curl': ['curl', 'db'],
  'cable-curl': ['curl', 'bar'], 'preacher-curl': ['preacher', 'bar'], pushdown: ['pushdown', 'rope'], 'overhead-ext': ['overheadext', 'rope'], skullcrusher: ['skull', 'db'],
  'close-bench': ['bench', 'bb'], 'dip-machine': ['dipmach', 'bar'], 'cable-crunch': ['cablecrunch', 'rope'], 'ab-machine': ['abmach', 'bar'], pallof: ['pallof', 'bar'], 'wood-chop': ['chop', 'rope'],
  'air-squat': ['squat_air'], 'jump-squat': ['jump'], 'reverse-lunge': ['lunge_free'], 'split-squat': ['split'], 'pistol-assist': ['pistol'], 'wall-sit': ['wallsit'],
  'glute-bridge': ['bridge'], 'single-bridge': ['bridge_single'], 'donkey-kick': ['donkey'], 'side-lying-abd': ['sidelift'], 'calf-raise-floor': ['calf'], 'calf-pogo': ['rope'], 'nordic-reverse': ['nordic'],
  pushup: ['pushup'], 'knee-pushup': ['kneepush'], 'wide-pushup': ['pushup'], 'archer-pushup': ['pushup'], 'fist-pushup': ['pushup'], 'diamond-pushup': ['pushup'], 'tricep-pushup': ['pushup'],
  'floor-dip': ['benchdip'], 'sphinx-pushup': ['sphinx'], 'pike-pushup': ['pike'], 'plank-shoulder-tap': ['shoulderTap'], ytw: ['snowangel'], 'arm-circles': ['circles'],
  superman: ['superman'], 'prone-swimmer': ['pronefloor'], 'reverse-snow-angel': ['snowangel'], 'bird-dog': ['birddog'], 'prone-pulldown': ['proneRow'], 'towelless-row': ['proneRow'],
  'iso-curl': ['isocurl'], 'biceps-pushup': ['pushup'], 'self-resist-curl': ['isocurl'], plank: ['plank'], 'side-plank': ['hipdip'], crunch: ['crunch'], 'reverse-crunch': ['revcrunch'],
  'dead-bug': ['deadbug'], 'leg-raise': ['legraise'], 'bicycle-crunch': ['bicycle'], 'hollow-hold': ['hollow'], 'mountain-climber': ['climber'], shadowbox: ['shadow'], 'shadowbox-fast': ['shadow'],
  'slip-duck': ['slip'], 'jump-rope': ['rope'], 'jump-rope-air': ['rope'], burpee: ['burpee'], sprawl: ['burpee'], 'high-knees': ['highknees'], 'jumping-jack': ['jack'], 'boxer-shuffle': ['skater'],
  'squat-punch': ['squatpunch'], 'plank-punch': ['plankpunch'], 'russian-twist': ['russian'], 'skater-jump': ['skater'], 'bear-crawl': ['bear'], inchworm: ['inchworm'],
  'kb-free-thruster': ['thruster'], 'db-thruster': ['thruster', 'db'], 'db-snatch': ['snatch', 'db'], 'farmer-walk': ['farmer', 'db'], 'cable-row-high': ['facepull', 'rope']
};

export function motionFor(id: string): Motion | FrontMotion | null {
  const e = MAP[id];
  if (!e) return null;
  const m = M_[e[0]];
  if (!m) return null;
  return e[1] ? { ...m, hold: e[1] } : m;
}
export const HAS_MOTION = (id: string) => id in MAP;
export const MOTION_IDS = Object.keys(MAP);
