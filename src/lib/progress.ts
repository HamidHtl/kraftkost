import type { Exercise, PlanItem, SetLog } from '../types';

export interface LoadTip {
  weight: number;
  text: string;
}

const kg = (n: number) => n.toLocaleString('de-AT', { maximumFractionDigits: 2 });

/**
 * Gewichtsvorschlag nach der „doppelten Progression“: Schaffst du bei allen Sätzen
 * die obere Wiederholungszahl, wird das Gewicht erhöht, sonst zuerst die Wiederholungen.
 */
export function suggestLoad(e: Exercise | undefined, it: PlanItem, last?: SetLog[]): LoadTip | null {
  if (!e || !it.reps || !last) return null;
  const m = it.reps.match(/(\d+)\s*[–-]\s*(\d+)/);
  const lo = m ? Number(m[1]) : parseInt(it.reps, 10);
  const hi = m ? Number(m[2]) : lo;
  if (!Number.isFinite(lo) || !Number.isFinite(hi)) return null;
  const sets = last.filter((s) => s.done && s.weight != null && s.reps != null);
  if (!sets.length) return null;
  const top = Math.max(...sets.map((s) => s.weight!));
  const atTop = sets.filter((s) => s.weight === top);
  if (atTop.every((s) => s.reps! >= hi)) {
    const inc = e.target === 'legs' || e.target === 'glutes' ? 5 : 2.5;
    return { weight: top + inc, text: `Vorschlag: ${kg(top + inc)} kg. Letztes Mal hast du alle Sätze mit ${hi} Wdh. geschafft.` };
  }
  if (atTop.some((s) => s.reps! < lo)) return { weight: top, text: `Vorschlag: ${kg(top)} kg halten. Ziel: mindestens ${lo} Wdh. pro Satz.` };
  return { weight: top, text: `Vorschlag: ${kg(top)} kg halten. Ziel: alle Sätze mit ${hi} Wdh., dann wird gesteigert.` };
}
