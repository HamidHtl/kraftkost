import type { BodyPart, Place } from '../types';

export interface SplitDay {
  name: string;
  parts: BodyPart[];
}
export interface Split {
  id: string;
  label: string;
  places: Place[];
  /** Empfohlene Trainingstage pro Woche */
  days: string;
  info: string;
  plan: SplitDay[];
}

export const SPLITS: Split[] = [
  {
    id: 'ppl',
    label: 'Push / Pull / Beine',
    places: ['gym', 'home'],
    days: '3 oder 6 Tage',
    info: 'Drück-, Zug- und Beintag im Wechsel. Bei 6 Tagen pro Woche trainierst du jeden Muskel 2×, bei 3 Tagen nur 1×.',
    plan: [
      { name: 'Push', parts: ['chest', 'shoulders', 'triceps'] },
      { name: 'Pull', parts: ['back', 'biceps', 'abs'] },
      { name: 'Beine', parts: ['legs', 'glutes', 'calves'] }
    ]
  },
  {
    id: 'arnold',
    label: 'Arnold-Split',
    places: ['gym'],
    days: '6 Tage',
    info: 'Der klassische Split von Arnold Schwarzenegger: Brust und Rücken, Schultern und Arme, Beine. Zwei Durchgänge pro Woche, also jeder Muskel 2×.',
    plan: [
      { name: 'Brust & Rücken', parts: ['chest', 'back'] },
      { name: 'Schultern & Arme', parts: ['shoulders', 'biceps', 'triceps'] },
      { name: 'Beine & Bauch', parts: ['legs', 'calves', 'abs'] }
    ]
  },
  {
    id: 'upperlower',
    label: 'Oben / Unten',
    places: ['gym', 'home'],
    days: '4 Tage',
    info: 'Oberkörper und Unterkörper im Wechsel. Mit 4 Tagen trainierst du jeden Muskel 2× pro Woche, ein guter Mittelweg.',
    plan: [
      { name: 'Oberkörper', parts: ['chest', 'back', 'shoulders', 'biceps', 'triceps'] },
      { name: 'Unterkörper', parts: ['legs', 'glutes', 'calves', 'abs'] }
    ]
  },
  {
    id: 'fullbody',
    label: 'Ganzkörper',
    places: ['gym', 'home'],
    days: '3 Tage',
    info: 'Jede Einheit trainiert den ganzen Körper. Mit 3 Tagen pro Woche bekommt jeder Muskel 3 Reize, ideal für Anfänger und wenig Zeit.',
    plan: [{ name: 'Ganzkörper', parts: ['full'] }]
  },
  {
    id: 'bro',
    label: 'Bodybuilding-Split',
    places: ['gym'],
    days: '5 Tage',
    info: 'Ein Muskel pro Tag: Brust, Rücken, Schultern, Arme, Beine. Jeder Muskel kommt nur 1× pro Woche dran, das ist laut Studien weniger effektiv als 2×.',
    plan: [
      { name: 'Brust', parts: ['chest', 'abs'] },
      { name: 'Rücken', parts: ['back'] },
      { name: 'Schultern', parts: ['shoulders'] },
      { name: 'Arme', parts: ['biceps', 'triceps'] },
      { name: 'Beine', parts: ['legs', 'glutes', 'calves'] }
    ]
  }
];

export const splitsFor = (place: Place) => SPLITS.filter((s) => s.places.includes(place));
export const splitById = (id?: string) => SPLITS.find((s) => s.id === id);

/** Tag, der nach dem zuletzt absolvierten kommt */
export function nextDay(split: Split, lastDayName?: string) {
  const i = split.plan.findIndex((d) => d.name === lastDayName);
  return i < 0 ? 0 : (i + 1) % split.plan.length;
}
