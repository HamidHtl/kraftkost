import raw from '../data/exercises.json';
import type { BodyPart, Exercise, Joint, Level, Place, Plan, PlanItem, Style, TrainGoal } from '../types';

export const EXERCISES = raw as unknown as Exercise[];
export const byId = new Map(EXERCISES.map((e) => [e.id, e]));

export const PARTS: { value: BodyPart; label: string }[] = [
  { value: 'full', label: 'Ganzkörper' },
  { value: 'chest', label: 'Brust' },
  { value: 'back', label: 'Rücken' },
  { value: 'shoulders', label: 'Schultern' },
  { value: 'biceps', label: 'Bizeps' },
  { value: 'triceps', label: 'Trizeps' },
  { value: 'abs', label: 'Bauch' },
  { value: 'legs', label: 'Beine' },
  { value: 'glutes', label: 'Gesäß' },
  { value: 'calves', label: 'Waden' }
];
export const partLabel = (p: BodyPart) => PARTS.find((x) => x.value === p)!.label;
export const JOINTS: { value: Joint; label: string }[] = [
  { value: 'knee', label: 'Knie' },
  { value: 'shoulder', label: 'Schulter' },
  { value: 'back', label: 'Rücken' },
  { value: 'wrist', label: 'Handgelenk' }
];

export interface PlanInput {
  place: Place;
  style: Style;
  parts: BodyPart[];
  duration: number;
  spare: Joint[];
  trainGoal: TrainGoal;
  level: Level;
}

// Reihenfolge: große Muskelgruppen zuerst
const ORDER: BodyPart[] = ['legs', 'back', 'chest', 'shoulders', 'glutes', 'triceps', 'biceps', 'calves', 'abs'];
const FULL: BodyPart[] = ['legs', 'back', 'chest', 'shoulders', 'glutes', 'abs'];

function expandParts(parts: BodyPart[]) {
  const set = new Set<BodyPart>();
  for (const p of parts.length ? parts : (['full'] as BodyPart[])) {
    if (p === 'full') FULL.forEach((x) => set.add(x));
    else set.add(p);
  }
  return ORDER.filter((p) => set.has(p));
}

function atPlace(e: Exercise, place: Place) {
  if (!e.place.includes(place)) return false;
  // Zuhause: ausschließlich Körpergewicht und Boden (auch keine Wand)
  if (place === 'home' && (e.equipment !== 'Körpergewicht' || e.id === 'wall-sit' || e.id === 'calf-raise-floor-wall')) return false;
  return true;
}
const isSafe = (e: Exercise, spare: Joint[]) => spare.every((j) => e.load[j] === 0);

function levelOk(e: Exercise, level: Level) {
  if (level === 'beginner') return e.difficulty <= 2;
  return true;
}

/** Zufällige Gewichtung: niedriger Wert = bevorzugt */
function rank(e: Exercise, inp: PlanInput) {
  let r = Math.random();
  if (inp.place === 'gym' && e.equipment === 'Körpergewicht' && e.target !== 'abs') r += 2;
  if (e.compound) r -= 0.45;
  if (inp.level === 'advanced' && e.difficulty >= 2) r -= 0.25;
  if (inp.level === 'beginner' && e.difficulty === 1) r -= 0.35;
  if (inp.level === 'intermediate' && e.difficulty === 3) r += 0.4;
  return r;
}

/** Sätze, Wiederholungen, Pause je nach Trainingsziel und Level */
export function scheme(e: Exercise, inp: Pick<PlanInput, 'trainGoal' | 'level' | 'place'>): PlanItem {
  const { trainGoal: g, level } = inp;
  const main = e.compound && e.equipment !== 'Körpergewicht';
  let sets: number, reps: string, rest: number;
  if (g === 'strength') {
    sets = main ? 4 : 3;
    reps = main ? '4–6' : '6–10';
    rest = main ? 150 : 90;
  } else if (g === 'fatloss') {
    sets = 3;
    reps = '12–15';
    rest = main ? 45 : 35;
  } else if (g === 'fitness') {
    sets = 3;
    reps = '10–15';
    rest = main ? 60 : 45;
  } else {
    sets = main ? 4 : 3;
    reps = '8–12';
    rest = main ? 90 : 60;
  }
  if (level === 'beginner') sets = Math.max(2, sets - 1);
  if (level === 'advanced' && main) sets += 1;

  if (e.equipment === 'Körpergewicht') {
    // ohne Gewichte: Schwierigkeit über Wiederholungen und Tempo
    reps =
      g === 'strength' ? '6–10 langsam (3 s ab)' : g === 'fatloss' ? '15–20' : level === 'beginner' ? '8–12' : level === 'advanced' ? '15–20' : '10–15';
    if (g === 'strength') rest = 90;
  }
  if (e.timed) {
    const seconds = level === 'beginner' ? 30 : level === 'advanced' ? 60 : 45;
    return { exerciseId: e.id, sets: Math.min(sets, 3), seconds, rest: Math.min(rest, 60) };
  }
  return { exerciseId: e.id, sets, reps, rest };
}

const itemMinutes = (it: PlanItem) => (it.sets * ((it.seconds ?? 40) + it.rest)) / 60 + 0.75;

function warmup(inp: PlanInput) {
  const s = new Set(inp.spare);
  const list: string[] = [];
  if (inp.style === 'circuit' || inp.duration > 30) list.push(s.has('knee') ? '3 min lockeres Gehen am Stand, Arme mitschwingen' : '3 min locker am Stand laufen oder Seilspringen ohne Seil');
  else list.push('2 min Gehen am Stand, Arme mitschwingen');
  if (!s.has('shoulder')) list.push('10× Armkreisen vorwärts und rückwärts');
  if (!s.has('back')) list.push('8× Katze-Kuh im Vierfüßlerstand' + (s.has('wrist') ? ' (auf den Fäusten)' : ''));
  list.push(s.has('knee') ? '10× Hüftkreisen pro Richtung' : '10× langsame Kniebeugen, halbe Tiefe');
  if (s.has('knee') && s.has('shoulder')) list.push('10× Schultern und Fußgelenke mobilisieren, sanft');
  if (inp.place === 'gym' && inp.style === 'classic') list.push('Vor der ersten großen Übung 1–2 leichte Aufwärmsätze');
  return list;
}

/** Namen der Übungen, die wegen „Schonen“ nicht in Frage kamen */
function skippedNames(inp: PlanInput, targets: BodyPart[]) {
  if (!inp.spare.length) return [];
  const list = EXERCISES.filter(
    (e) =>
      atPlace(e, inp.place) &&
      (targets.includes(e.target) || (inp.style === 'circuit' && e.boxing)) &&
      !isSafe(e, inp.spare) &&
      (inp.place === 'home' || e.equipment !== 'Körpergewicht')
  );
  return list.sort((a, b) => Number(b.compound) - Number(a.compound)).map((e) => e.name);
}

export function generatePlan(inp: PlanInput): Plan {
  const targets = expandParts(inp.parts);
  const base: Plan = {
    createdAt: Date.now(),
    place: inp.place,
    style: inp.style,
    parts: inp.parts.length ? inp.parts : ['full'],
    duration: inp.duration,
    spare: inp.spare,
    warmup: warmup(inp),
    items: [],
    skipped: skippedNames(inp, targets)
  };
  const pool = EXERCISES.filter((e) => atPlace(e, inp.place) && isSafe(e, inp.spare) && levelOk(e, inp.level));
  const warmMin = inp.duration <= 30 ? 5 : 8;
  base.emptyParts = targets.filter((t) => !pool.some((e) => e.target === t && !e.boxing));
  return inp.style === 'circuit' ? circuit(base, inp, pool, targets, warmMin) : classic(base, inp, pool, targets, warmMin);
}

function classic(plan: Plan, inp: PlanInput, pool: Exercise[], targets: BodyPart[], warmMin: number): Plan {
  const queues = targets.map((t) =>
    pool
      .filter((e) => e.target === t && !e.boxing)
      .map((e) => ({ e, r: rank(e, inp) }))
      .sort((a, b) => a.r - b.r)
      .map((x) => x.e)
  );
  const budget = inp.duration - warmMin;
  const picked: { e: Exercise; it: PlanItem }[] = [];
  let used = 0;
  const maxPerPart = targets.length === 1 ? 7 : targets.length === 2 ? 4 : 3;
  for (let round = 0; round < maxPerPart; round++) {
    let added = false;
    for (const q of queues) {
      const e = q[round];
      if (!e) continue;
      const it = scheme(e, inp);
      const min = itemMinutes(it);
      if (used + min > budget + 2 && picked.length >= 3) continue;
      picked.push({ e, it });
      used += min;
      added = true;
    }
    if (!added) break;
  }
  // Zu wenig für die gewählte Dauer? Erst Übungen ergänzen, die das Ziel mittrainieren, dann Sätze.
  const goal = budget * 0.85;
  const have = new Set(picked.map((x) => x.e.id));
  const helpers = pool
    .filter((e) => !have.has(e.id) && !e.boxing && e.secondary.some((p) => targets.includes(p)))
    .map((e) => ({ e, r: rank(e, inp) }))
    .sort((a, b) => a.r - b.r);
  for (const { e } of helpers) {
    if (used >= goal || picked.length >= 6) break;
    const it = scheme(e, inp);
    picked.push({ e, it });
    used += itemMinutes(it);
  }
  for (let extra = true; extra && used < goal; ) {
    extra = false;
    for (const x of picked) {
      if (used >= goal || x.it.sets >= 5) continue;
      used -= itemMinutes(x.it);
      x.it = { ...x.it, sets: x.it.sets + 1 };
      used += itemMinutes(x.it);
      extra = true;
    }
  }

  // Große Verbundübungen zuerst, Bauch zum Schluss
  const weight = (e: Exercise) => (e.target === 'abs' ? 100 : 0) + (e.compound ? 0 : 50) + ORDER.indexOf(e.target);
  plan.items = picked.sort((a, b) => weight(a.e) - weight(b.e)).map((x) => x.it);
  return plan;
}

function circuit(plan: Plan, inp: PlanInput, pool: Exercise[], targets: BodyPart[], warmMin: number): Plan {
  const work = inp.level === 'beginner' ? 30 : inp.level === 'advanced' ? 45 : 40;
  const rest = inp.trainGoal === 'fatloss' ? 15 : inp.trainGoal === 'strength' ? 30 : 20;
  const stations = inp.duration <= 30 ? 6 : inp.duration <= 45 ? 7 : 8;
  const shuffle = (list: Exercise[]) =>
    list
      .map((e) => ({ e, r: rank(e, inp) }))
      .sort((a, b) => a.r - b.r)
      .map((x) => x.e);
  const boxing = pool.filter((e) => e.boxing).sort(() => Math.random() - 0.5);
  const queues = targets.map((t) => shuffle(pool.filter((e) => e.target === t && !e.boxing)));
  const strength: Exercise[] = [];
  for (let r = 0; r < stations; r++) for (const q of queues) if (q[r]) strength.push(q[r]);

  const chosen: Exercise[] = [];
  // abwechselnd Kraft und Boxen/Kondition; bei Ganzkörper mehr Boxen
  const boxEvery = inp.parts.includes('full') || !inp.parts.length ? 2 : 3;
  let s = 0;
  let b = 0;
  while (chosen.length < stations && (s < strength.length || b < boxing.length)) {
    const wantBox = chosen.length % boxEvery === 1;
    if ((wantBox && b < boxing.length) || s >= strength.length) chosen.push(boxing[b++]);
    else chosen.push(strength[s++]);
  }
  const roundRest = 90;
  const roundMin = (chosen.length * (work + rest) + roundRest) / 60;
  plan.rounds = Math.max(2, Math.min(8, Math.floor((inp.duration - warmMin) / roundMin)));
  plan.roundRest = roundRest;
  plan.items = chosen.map((e) => ({ exerciseId: e.id, sets: plan.rounds!, seconds: work, rest }));
  return plan;
}

/** Alternativen aus derselben Muskelgruppe unter denselben Bedingungen */
export function alternatives(plan: Plan, index: number, level: Level): Exercise[] {
  const cur = byId.get(plan.items[index].exerciseId);
  if (!cur) return [];
  const used = new Set(plan.items.map((i) => i.exerciseId));
  return EXERCISES.filter(
    (e) =>
      !used.has(e.id) &&
      atPlace(e, plan.place) &&
      isSafe(e, plan.spare) &&
      levelOk(e, level) &&
      (plan.style === 'classic' ? e.target === cur.target && !e.boxing : cur.boxing ? e.boxing : e.target === cur.target && !e.boxing)
  ).sort(
    (a, b) =>
      (plan.place === 'gym' ? Number(a.equipment === 'Körpergewicht') - Number(b.equipment === 'Körpergewicht') : 0) ||
      Number(b.compound === cur.compound) - Number(a.compound === cur.compound) ||
      a.name.localeCompare(b.name, 'de')
  );
}
