// Einheitliche Strichfiguren für alle Übungen: Pose A -> Pose B per Inverse Kinematik.
// Seitenansicht, Figur schaut nach rechts. Boden bei y = 170, Zeichenfläche 300 x 190.
export type V = [number, number];

export interface Pose {
  h: V; // Hüfte
  t: number; // Rumpfwinkel Hüfte -> Schulter in Grad (-90 = aufrecht, 0 = nach vorn)
  H?: V; // Hand (absolut) ...
  S?: V; // ... oder relativ zur Schulter
  F: V; // Knöchel Bein 1
  G?: V; // Knöchel Bein 2 (sonst wie F)
  K?: 1 | -1; // Knie-Seite Bein 1
  KG?: 1 | -1; // Knie-Seite Bein 2
  E?: 1 | -1; // Ellbogen-Seite
  fa?: number; // Fußwinkel (Grad)
  hd?: number; // Kopfneigung zusätzlich
}
export type Prop =
  | ['line', number, number, number, number, number?]
  | ['rect', number, number, number, number]
  | ['circ', number, number, number]
  | ['pad', number, number, number, number];
export type Hold = 'bb' | 'db' | 'rope' | 'fist' | 'bar' | 'none' | 'kb';

export interface Motion {
  A: Pose;
  B: Pose;
  props?: Prop[];
  hold?: Hold;
  cable?: V; // Seilzug: Rolle an diesem Punkt
  front?: false;
}
export interface FrontMotion {
  front: true;
  A: FPose;
  B: FPose;
  hold?: Hold;
}
export interface FPose {
  hy: number; // Hüfthöhe
  H: V; // Hand relativ zur Mitte (dx, y absolut)
  F: V; // Fuß relativ zur Mitte
  lean?: number; // seitliche Neigung des Rumpfs (Grad)
}

const TORSO = 44;
const UA = 24;
const FA = 22;
const TH = 30;
const SH = 30;
const rad = (d: number) => (d * Math.PI) / 180;
const dir = (d: number): V => [Math.cos(rad(d)), Math.sin(rad(d))];
const add = (a: V, b: V): V => [a[0] + b[0], a[1] + b[1]];
const mul = (a: V, k: number): V => [a[0] * k, a[1] * k];
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const lerpV = (a: V, b: V, t: number): V => [lerp(a[0], b[0], t), lerp(a[1], b[1], t)];

function ik(a: V, b: V, l1: number, l2: number, side: 1 | -1): { mid: V; end: V } {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  let d = Math.hypot(dx, dy) || 0.001;
  const max = l1 + l2 - 0.5;
  const min = Math.abs(l1 - l2) + 0.5;
  const dd = Math.min(max, Math.max(min, d));
  const ux = dx / d;
  const uy = dy / d;
  const end: V = [a[0] + ux * dd, a[1] + uy * dd];
  d = dd;
  const x = (l1 * l1 - l2 * l2 + d * d) / (2 * d);
  const h = Math.sqrt(Math.max(0, l1 * l1 - x * x));
  const mid: V = [a[0] + ux * x - uy * h * side, a[1] + uy * x + ux * h * side];
  return { mid, end };
}

interface Joints {
  hip: V;
  sh: V;
  head: V;
  elbow: V;
  hand: V;
  knee: V;
  ankle: V;
  knee2: V;
  ankle2: V;
  toe: V;
  toe2: V;
}

function solve(p: Pose): Joints {
  const hip = p.h;
  const sh = add(hip, mul(dir(p.t), TORSO));
  const head = add(sh, mul(dir(p.t + (p.hd ?? 0)), 15));
  const target = p.H ?? add(sh, p.S ?? [0, 44]);
  const arm = ik(sh, target, UA, FA, p.E ?? 1);
  const l1 = ik(hip, p.F, TH, SH, ((p.K ?? 1) * -1) as 1 | -1);
  const l2 = ik(hip, p.G ?? p.F, TH, SH, ((p.KG ?? p.K ?? 1) * -1) as 1 | -1);
  const fl = 12;
  const fd = dir(p.fa ?? 0);
  return {
    hip,
    sh,
    head,
    elbow: arm.mid,
    hand: arm.end,
    knee: l1.mid,
    ankle: l1.end,
    knee2: l2.mid,
    ankle2: l2.end,
    toe: add(l1.end, mul(fd, fl)),
    toe2: add(l2.end, mul(fd, fl))
  };
}

function mixPose(a: Pose, b: Pose, t: number): Pose {
  const mv = (x: V | undefined, y: V | undefined) => (x && y ? lerpV(x, y, t) : (x ?? y));
  return {
    h: lerpV(a.h, b.h, t),
    t: lerp(a.t, b.t, t),
    H: mv(a.H, b.H),
    S: mv(a.S, b.S),
    F: lerpV(a.F, b.F, t),
    G: lerpV(a.G ?? a.F, b.G ?? b.F, t),
    K: (t < 0.5 ? a.K : b.K) ?? 1,
    KG: (t < 0.5 ? (a.KG ?? a.K) : (b.KG ?? b.K)) ?? 1,
    E: (t < 0.5 ? a.E : b.E) ?? 1,
    fa: lerp(a.fa ?? 0, b.fa ?? 0, t),
    hd: lerp(a.hd ?? 0, b.hd ?? 0, t)
  };
}

const f1 = (n: number) => Math.round(n * 10) / 10;
const ln = (a: V, b: V, cls: string, w = 7) => `<line class="${cls}" x1="${f1(a[0])}" y1="${f1(a[1])}" x2="${f1(b[0])}" y2="${f1(b[1])}" stroke-width="${w}"/>`;

function propsSvg(props: Prop[] = []): string {
  return props
    .map((p) => {
      if (p[0] === 'line') return `<line class="eq" x1="${p[1]}" y1="${p[2]}" x2="${p[3]}" y2="${p[4]}" stroke-width="${p[5] ?? 5}"/>`;
      if (p[0] === 'rect') return `<rect class="eqf" x="${p[1]}" y="${p[2]}" width="${p[3]}" height="${p[4]}" rx="3"/>`;
      if (p[0] === 'circ') return `<circle class="eq" cx="${p[1]}" cy="${p[2]}" r="${p[3]}" stroke-width="4" fill="none"/>`;
      // pad: dicke Linie (Polster)
      return `<line class="pad" x1="${p[1]}" y1="${p[2]}" x2="${p[3]}" y2="${p[4]}" stroke-width="${p[4] === undefined ? 10 : 12}"/>`;
    })
    .join('');
}

function holdSvg(hold: Hold | undefined, hand: V): string {
  const [x, y] = hand;
  switch (hold) {
    case 'bb':
      return `<circle class="hold" cx="${f1(x)}" cy="${f1(y)}" r="15" fill="none" stroke-width="5"/><circle class="holdf" cx="${f1(x)}" cy="${f1(y)}" r="4"/>`;
    case 'db':
      return `<rect class="holdf" x="${f1(x - 11)}" y="${f1(y - 6)}" width="22" height="12" rx="3"/>`;
    case 'kb':
      return `<circle class="holdf" cx="${f1(x)}" cy="${f1(y + 6)}" r="9"/>`;
    case 'fist':
      return `<circle class="holdf" cx="${f1(x)}" cy="${f1(y)}" r="7"/>`;
    case 'rope':
    case 'bar':
      return `<rect class="holdf" x="${f1(x - 9)}" y="${f1(y - 2.5)}" width="18" height="5" rx="2.5"/>`;
    default:
      return '';
  }
}

export function sideSvg(m: Motion, t: number): string {
  const p = mixPose(m.A, m.B, t);
  const j = solve(p);
  const parts: string[] = [];
  parts.push(`<line class="floor" x1="-300" y1="172" x2="700" y2="172" stroke-width="3"/>`);
  parts.push(propsSvg(m.props));
  if (m.cable) {
    parts.push(`<circle class="eq" cx="${m.cable[0]}" cy="${m.cable[1]}" r="6" stroke-width="3" fill="none"/>`);
    parts.push(`<line class="cab" x1="${m.cable[0]}" y1="${m.cable[1]}" x2="${f1(j.hand[0])}" y2="${f1(j.hand[1])}" stroke-width="2.5"/>`);
  }
  // hinteres Bein dunkler
  parts.push(ln(j.hip, j.knee2, 'far'), ln(j.knee2, j.ankle2, 'far'), ln(j.ankle2, j.toe2, 'far', 6));
  parts.push(ln(j.hip, j.sh, 'body', 9));
  parts.push(ln(j.hip, j.knee, 'body'), ln(j.knee, j.ankle, 'body'), ln(j.ankle, j.toe, 'body', 6));
  parts.push(ln(j.sh, j.elbow, 'arm'), ln(j.elbow, j.hand, 'arm'));
  parts.push(holdSvg(m.hold, j.hand));
  parts.push(`<circle class="head" cx="${f1(j.head[0])}" cy="${f1(j.head[1])}" r="9.5"/>`);
  return parts.join('');
}

export function frontSvg(m: FrontMotion, t: number): string {
  const lp = (a: FPose, b: FPose) => ({
    hy: lerp(a.hy, b.hy, t),
    H: lerpV(a.H, b.H, t),
    F: lerpV(a.F, b.F, t),
    lean: lerp(a.lean ?? 0, b.lean ?? 0, t)
  });
  const p = lp(m.A, m.B);
  const cx = 150;
  const hip: V = [cx, p.hy];
  const sh = add(hip, mul(dir(-90 + p.lean), TORSO));
  const head = add(sh, mul(dir(-90 + p.lean), 15));
  const parts: string[] = [`<line class="floor" x1="-300" y1="172" x2="700" y2="172" stroke-width="3"/>`];
  const sides: (1 | -1)[] = [-1, 1];
  const legs = sides.map((s) => {
    const a: V = [cx + s * 7, p.hy];
    const l = ik(a, [cx + s * p.F[0], p.F[1]], TH, SH, (-s) as 1 | -1);
    return [a, l] as const;
  });
  const arms = sides.map((s) => {
    const a: V = [sh[0] + s * 15, sh[1] + 1];
    const l = ik(a, [cx + s * p.H[0], p.H[1]], UA, FA, (-s) as 1 | -1);
    return [a, l] as const;
  });
  for (const [a, l] of legs) parts.push(ln(a, l.mid, 'body'), ln(l.mid, l.end, 'body'), ln(l.end, add(l.end, [a[0] < cx ? -9 : 9, 3]), 'body', 6));
  parts.push(ln(hip, sh, 'body', 9));
  parts.push(ln([sh[0] - 15, sh[1]], [sh[0] + 15, sh[1]], 'body', 7));
  for (const [a, l] of arms) {
    parts.push(ln(a, l.mid, 'arm'), ln(l.mid, l.end, 'arm'), holdSvg(m.hold, l.end));
  }
  parts.push(`<circle class="head" cx="${f1(head[0])}" cy="${f1(head[1])}" r="9.5"/>`);
  return parts.join('');
}

export const smooth = (x: number) => x * x * (3 - 2 * x);

/** Zeitverlauf 0..1 für einen Zyklus: A halten -> B -> halten -> A */
export function cycle(ms: number, period = 2600): number {
  const x = (ms % period) / period;
  if (x < 0.1) return 0;
  if (x < 0.45) return smooth((x - 0.1) / 0.35);
  if (x < 0.6) return 1;
  if (x < 0.95) return smooth(1 - (x - 0.6) / 0.35);
  return 0;
}

const vbCache = new WeakMap<object, string>();

/** Bildausschnitt: passt sich der Übung an, Boden bleibt unten */
export function viewBoxFor(m: Motion | FrontMotion): string {
  if ('front' in m && m.front) return '30 4 240 168';
  const hit = vbCache.get(m);
  if (hit) return hit;
  const mm = m as Motion;
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity;
  const pt = (x: number, y: number, r = 0) => {
    x0 = Math.min(x0, x - r);
    x1 = Math.max(x1, x + r);
    y0 = Math.min(y0, y - r);
  };
  for (const t of [0, 0.25, 0.5, 0.75, 1]) {
    const j = solve(mixPose(mm.A, mm.B, t));
    for (const p of [j.hip, j.sh, j.elbow, j.knee, j.ankle, j.knee2, j.ankle2, j.toe, j.toe2]) pt(p[0], p[1], 6);
    pt(j.head[0], j.head[1], 11);
    pt(j.hand[0], j.hand[1], mm.hold === 'bb' ? 17 : 8);
  }
  for (const p of mm.props ?? []) {
    if (p[0] === 'rect') (pt(p[1], p[2]), pt(p[1] + p[3], p[2] + p[4]));
    else if (p[0] === 'circ') pt(p[1], p[2], p[3]);
    else (pt(p[1], p[2]), pt(p[3], p[4]));
  }
  if (mm.cable) pt(mm.cable[0], mm.cable[1], 8);
  const floor = 176;
  const w = x1 - x0 + 24;
  const h = floor - y0 + 12;
  const W = Math.min(300, Math.max(w, (h * 240) / 168, 170));
  const H = (W * 168) / 240;
  const vb = `${Math.round((x0 + x1) / 2 - W / 2)} ${Math.round(floor - H)} ${Math.round(W)} ${Math.round(H)}`;
  vbCache.set(m, vb);
  return vb;
}
