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

export function autoGoals(p: Profile, water: number): DailyGoals {
  const kcal = Math.max(1200, Math.round((tdee(p) + GOAL_DELTA[p.goal]) / 10) * 10);
  const protein = Math.round(p.weight * 1.8);
  const fat = Math.round((kcal * 0.28) / 9);
  const carbs = Math.max(0, Math.round((kcal - protein * 4 - fat * 9) / 4));
  return { kcal, protein, carbs, fat, sugar: 50, fiber: 30, salt: 6, water };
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
