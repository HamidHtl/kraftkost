import { addDays } from './date';
import { nutrientsOf } from './calc';
import type { Entry } from '../types';

/** e = Ziel erreicht, k = knapp daneben, v = verfehlt, n = kein Eintrag */
export type DayStatus = 'e' | 'k' | 'v' | 'n';

export const STATUS_LABEL: Record<DayStatus, string> = {
  e: 'Ziel erreicht',
  k: 'Knapp daneben',
  v: 'Ziel verfehlt',
  n: 'Kein Eintrag'
};

/** Kalorien höchstens 10 % neben dem Ziel = erreicht, bis 20 % = knapp */
export function statusOf(kcal: number, goal: number): DayStatus {
  if (kcal <= 0 || goal <= 0) return 'n';
  const d = Math.abs(kcal - goal) / goal;
  return d <= 0.1 ? 'e' : d <= 0.2 ? 'k' : 'v';
}

export interface Day {
  date: string;
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  status: DayStatus;
  tracked: boolean;
  future: boolean;
}

export function buildDays(entries: Entry[], from: string, to: string, goal: number, today: string): Day[] {
  const by = new Map<string, Entry[]>();
  for (const e of entries) {
    const l = by.get(e.date);
    if (l) l.push(e);
    else by.set(e.date, [e]);
  }
  const out: Day[] = [];
  for (let d = from; d <= to; d = addDays(d, 1)) {
    const list = by.get(d) ?? [];
    let kcal = 0, protein = 0, carbs = 0, fat = 0;
    for (const e of list) {
      const n = nutrientsOf(e.food, e.amount, e.unit);
      kcal += n.kcal; protein += n.protein; carbs += n.carbs; fat += n.fat;
    }
    const future = d > today;
    out.push({ date: d, kcal, protein, carbs, fat, tracked: list.length > 0 && !future, future, status: future ? 'n' : statusOf(kcal, goal) });
  }
  return out;
}

export function weekStart(iso: string) {
  const [y, m, d] = iso.split('-').map(Number);
  const dow = (new Date(y, m - 1, d).getDay() + 6) % 7;
  return addDays(iso, -dow);
}

export const WEEKDAYS = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];

export function fmtDuration(ms: number) {
  const min = Math.round(ms / 60000);
  const h = Math.floor(min / 60);
  return h ? `${h} h ${min % 60} min` : `${min} min`;
}
