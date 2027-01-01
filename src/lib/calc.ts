import type { DailyGoals, Entry, Food, Nutrients, Profile, Settings, AmountUnit } from '../types';

export const ACTIVITY: { value: number; label: string; hint: string }[] = [
  { value: 1.2, label: 'Kaum aktiv', hint: 'Bürojob, wenig Bewegung' },
  { value: 1.375, label: 'Leicht aktiv', hint: '1–3× Sport pro Woche' },
  { value: 1.55, label: 'Mäßig aktiv', hint: '3–5× Sport pro Woche' },
  { value: 1.725, label: 'Sehr aktiv', hint: '6–7× Sport pro Woche' },
  { value: 1.9, label: 'Extrem aktiv', hint: 'Körperliche Arbeit + Sport' }
];

/** Grundumsatz nach Mifflin-St Jeor */
export function bmr(p: Profile) {
  const base = 10 * p.weight + 6.25 * p.height - 5 * p.age;
  return Math.round(base + (p.sex === 'm' ? 5 : -161));
}

export function tdee(p: Profile) {
  return Math.round(bmr(p) * p.activity);
}

export const GOAL_DELTA = { lose: -500, keep: 0, gain: 250 } as const;

/** kcal pro kg Körpergewicht (Faustregel, in der Praxis nur eine Näherung) */
const KCAL_PER_KG = 7700;

export const PACES: Record<'lose' | 'gain', { value: number; label: string }[]> = {
  lose: [
    { value: 0.25, label: 'Langsam' },
    { value: 0.5, label: 'Normal' },
    { value: 0.75, label: 'Schnell' }
  ],
  gain: [
    { value: 0.15, label: 'Langsam' },
    { value: 0.25, label: 'Normal' },
    { value: 0.4, label: 'Schnell' }
  ]
};
export const defaultPace = (g: 'lose' | 'gain') => PACES[g][1].value;

/** Richtung aus Gewicht und Zielgewicht */
export function goalFor(weight: number, target: number): 'lose' | 'keep' | 'gain' {
  return target < weight - 0.4 ? 'lose' : target > weight + 0.4 ? 'gain' : 'keep';
}

export interface CalPlan {
  /** kcal-Anpassung pro Tag gegenüber dem Gesamtumsatz */
  delta: number;
  /** tatsächliche Veränderung in kg pro Woche (nach Begrenzung) */
  pace: number;
  weeks: number | null;
  date: Date | null;
  /** Tempo wurde aus Sicherheitsgründen gebremst */
  limited: boolean;
  /** Tagesziel in kcal */
  kcal: number;
  /** Gesamte kcal, die bis zum Zielgewicht ein- bzw. eingespart werden müssen */
  totalKcal: number;
  /** Das Tempo musste wegen eines Zieldatums angepasst werden */
  fromDate: boolean;
}

/** Kalorienziel aus Profil, Zielgewicht und Tempo */
export function planOf(p: Profile): CalPlan {
  const t = tdee(p);
  const floor = p.sex === 'm' ? 1500 : 1200;
  let delta: number = GOAL_DELTA[p.goal];
  let pace = 0;
  let limited = false;
  let fromDate = false;
  if (p.goal !== 'keep') {
    let want = p.pace ?? defaultPace(p.goal);
    if (p.targetDate && p.targetWeight != null) {
      const days = (new Date(p.targetDate).getTime() - Date.now()) / 86400000;
      if (days >= 7) {
        want = Math.abs(p.targetWeight - p.weight) / (days / 7);
        fromDate = true;
      }
    }
    delta = Math.round(((want * KCAL_PER_KG) / 7 / 10)) * 10 * (p.goal === 'lose' ? -1 : 1);
    if (p.goal === 'lose') {
      // Defizit höchstens 25 % des Gesamtumsatzes und Tagesziel nicht unter dem Mindestwert
      const maxDeficit = Math.max(0, Math.min(Math.round(t * 0.25), t - floor));
      if (-delta > maxDeficit) {
        delta = -Math.round(maxDeficit / 10) * 10;
        limited = true;
      }
    }
    if (p.goal === 'gain' && delta > 700) {
      // Aufbau: höchstens ca. 0,7 kg pro Woche, sonst wird es vor allem Fett
      delta = 700;
      limited = true;
    }
    pace = (Math.abs(delta) * 7) / KCAL_PER_KG;
  }
  const kcal = Math.max(1200, Math.round((t + delta) / 10) * 10);
  let weeks: number | null = null;
  let date: Date | null = null;
  if (p.targetWeight != null && p.goal !== 'keep' && pace > 0) {
    const diff = Math.abs(p.targetWeight - p.weight);
    weeks = Math.ceil(diff / pace);
    date = new Date(Date.now() + weeks * 7 * 86400000);
  }
  const totalKcal = p.goal !== 'keep' && p.targetWeight != null ? Math.round(Math.abs(p.targetWeight - p.weight) * KCAL_PER_KG) : 0;
  return { delta, pace, weeks, date, limited, kcal, totalKcal, fromDate };
}

export function autoGoals(p: Profile, water: number): DailyGoals {
  const kcal = planOf(p).kcal;
  const protein = Math.round(p.weight * 1.8);
  const fat = Math.round((kcal * 0.28) / 9);
  const carbs = Math.max(0, Math.round((kcal - protein * 4 - fat * 9) / 4));
  return { kcal, protein, carbs, fat, sugar: 50, fiber: 30, salt: 6, water };
}

/** Neues Körpergewicht übernehmen und Tagesziele neu berechnen */
export function applyWeight(s: Settings, kg: number): { next: Settings; reached: boolean } {
  const profile: Profile = { ...s.profile, weight: kg };
  let reached = false;
  if (profile.goal !== 'keep' && profile.targetWeight != null) {
    const t = profile.targetWeight;
    if ((profile.goal === 'lose' && kg <= t + 0.4) || (profile.goal === 'gain' && kg >= t - 0.4)) {
      profile.goal = 'keep';
      profile.pace = undefined;
      profile.targetWeight = kg;
      reached = true;
    }
  }
  const next: Settings = { ...s, profile };
  if (s.mode === 'auto') next.goals = autoGoals(profile, s.goals.water);
  return { next, reached };
}

export function defaultSettings(): Settings {
  const profile: Profile = { weight: 80, height: 178, age: 30, sex: 'm', activity: 1.55, goal: 'keep' };
  return {
    profile,
    mode: 'auto',
    goals: autoGoals(profile, 8),
    trainGoal: 'hypertrophy',
    level: 'intermediate'
  };
}

// ---------- Nährwerte einer Menge ----------

/** Gramm einer "Portion/Stück" des Lebensmittels, falls bekannt */
export function portionGrams(f: Food): number | undefined {
  if (f.portionG) return f.portionG;
  if ((f.ref === 'Stück' || f.ref === 'Portion') && f.refG) return f.refG;
  return undefined;
}

/** Faktor gegenüber der Bezugsgröße */
export function factor(f: Food, amount: number, unit: AmountUnit): number {
  const refIsPiece = f.ref === 'Stück' || f.ref === 'Portion';
  if (unit === 'portion') {
    if (refIsPiece) return amount;
    const pg = portionGrams(f) ?? 100;
    return (amount * pg) / (f.refG || 100);
  }
  // Gramm
  if (refIsPiece) {
    const g = f.refG || f.portionG;
    return g ? amount / g : amount / 100;
  }
  return amount / (f.refG || 100);
}

export function nutrientsOf(f: Food, amount: number, unit: AmountUnit): Nutrients {
  const k = factor(f, amount, unit);
  return {
    kcal: f.kcal * k,
    protein: (f.protein ?? 0) * k,
    carbs: (f.carbs ?? 0) * k,
    sugar: (f.sugar ?? 0) * k,
    fat: (f.fat ?? 0) * k,
    fiber: (f.fiber ?? 0) * k,
    salt: (f.salt ?? 0) * k
  };
}

export const ZERO: Nutrients = { kcal: 0, protein: 0, carbs: 0, sugar: 0, fat: 0, fiber: 0, salt: 0 };

export function sum(entries: Entry[]): Nutrients {
  const t = { ...ZERO };
  for (const e of entries) {
    const n = nutrientsOf(e.food, e.amount, e.unit);
    (Object.keys(t) as (keyof Nutrients)[]).forEach((k) => (t[k] += n[k]));
  }
  return t;
}

/** Standardmenge beim Hinzufügen */
export function defaultAmount(f: Food): { amount: number; unit: AmountUnit } {
  if (f.ref === 'Stück' || f.ref === 'Portion' || f.portionG) return { amount: 1, unit: 'portion' };
  return { amount: 100, unit: 'g' };
}

export function portionName(f: Food) {
  if (f.portionLabel) {
    // "1 Stück" -> "Stück"; "2 Stück", "1 × 0,4 l", "1/2 Hendl" -> "Portion"
    const m = f.portionLabel.match(/^1\s+(?!×)(.+)$/);
    return m ? m[1] : 'Portion';
  }
  return f.ref === 'Portion' ? 'Portion' : 'Stück';
}

export function amountLabel(f: Food, amount: number, unit: AmountUnit) {
  const isMl = f.ref === '100ml';
  if (unit === 'g') return `${fmt(amount)} ${isMl ? 'ml' : 'g'}`;
  const g = portionGrams(f);
  const name = portionName(f);
  return `${fmt(amount)} ${name}${g ? ` · ${fmt(amount * g)} ${isMl ? 'ml' : 'g'}` : ''}`;
}

/** Bezugsgrößen-Text für Trefferliste, z. B. "1 Stück · 55 g" oder "100 g" */
export function refLabel(f: Food) {
  const isMl = f.ref === '100ml';
  if (f.ref === 'Stück' || f.ref === 'Portion') {
    const g = f.refG ?? f.portionG;
    return `${f.portionLabel ?? '1 ' + f.ref}${g ? ` · ${fmt(g)} ${isMl ? 'ml' : 'g'}` : ''}`;
  }
  if (f.portionG) return `${f.portionLabel ?? '1 Portion'} · ${fmt(f.portionG)} ${isMl ? 'ml' : 'g'}`;
  return isMl ? '100 ml' : '100 g';
}

/** kcal für die Standardmenge (für Trefferliste) */
export function listKcal(f: Food) {
  const d = defaultAmount(f);
  return nutrientsOf(f, d.amount, d.unit);
}

export function fmt(n: number, digits = 0) {
  const v = Number.isFinite(n) ? n : 0;
  return v.toLocaleString('de-AT', { maximumFractionDigits: digits, minimumFractionDigits: 0 });
}
