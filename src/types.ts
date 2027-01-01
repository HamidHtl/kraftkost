// ---------- Lebensmittel ----------
export type RefUnit = '100g' | '100ml' | 'Stück' | 'Portion';
export type StoreTag = 'Billa' | 'Spar' | 'Hofer' | "McDonald's";

export interface Food {
  id: string;
  name: string;
  category: string; // z. B. "Backwaren", "Gerichte", "Milchprodukte"
  brand?: string; // Marke, z. B. "Clever", "Ja! Natürlich"
  store?: StoreTag; // Händler-Tag für die Filter-Chips
  ref: RefUnit; // Bezugsgröße der Nährwerte
  refG?: number; // Gramm (bzw. ml) der Bezugsgröße; bei 100g = 100
  portionG?: number; // typische Portion/Stück in g (für "1 Stück · 55 g")
  portionLabel?: string; // "1 Stück", "1 Portion", "1 Becher"
  kcal: number;
  protein: number | null;
  carbs: number | null;
  sugar: number | null;
  fat: number | null;
  satFat: number | null;
  fiber: number | null;
  salt: number | null;
  source: string; // Quelle (Name)
  sourceUrl?: string;
  fetched: string; // Abrufdatum YYYY-MM-DD
  approx: boolean; // unsicher -> in der App "ca."
  barcode?: string;
  custom?: 1; // selbst angelegt (1 statt true, damit IndexedDB es indizieren kann)
  img?: string; // Produktfoto (URL), z. B. von Open Food Facts
  imgTried?: 1; // Foto-Suche lief schon (ohne Treffer)
  cached?: 1; // aus Open Food Facts geholt (Suche/Scan) und lokal zwischengespeichert
  aliases?: string[]; // Suchbegriffe
  fav?: 1; // häufiges Lebensmittel -> in der Suche weiter oben
  note?: string; // Herleitung (z. B. Rezept, BLS-Bezeichnung)
}

export type Meal = 'breakfast' | 'lunch' | 'dinner' | 'snacks';
export const MEALS: { id: Meal; label: string }[] = [
  { id: 'breakfast', label: 'Frühstück' },
  { id: 'lunch', label: 'Mittag' },
  { id: 'dinner', label: 'Abend' },
  { id: 'snacks', label: 'Snacks' }
];

export type AmountUnit = 'g' | 'portion';

export interface Nutrients {
  kcal: number;
  protein: number;
  carbs: number;
  sugar: number;
  fat: number;
  fiber: number;
  salt: number;
}

export interface Entry {
  id?: number;
  date: string; // YYYY-MM-DD
  meal: Meal;
  foodId: string;
  // Kopie der Lebensmitteldaten, damit Einträge nie verloren gehen,
  // auch wenn die Datenbank aktualisiert oder ein eigenes Lebensmittel gelöscht wird.
  food: Food;
  amount: number;
  unit: AmountUnit;
  createdAt: number;
}

// ---------- Profil & Ziele ----------
export type Sex = 'm' | 'w';
export type BodyGoal = 'lose' | 'keep' | 'gain';
export type TrainGoal = 'hypertrophy' | 'strength' | 'fatloss' | 'fitness';
export type Level = 'beginner' | 'intermediate' | 'advanced';

export interface Profile {
  weight: number;
  height: number;
  age: number;
  sex: Sex;
  activity: number; // PAL-Faktor
  goal: BodyGoal;
  targetWeight?: number; // Zielgewicht in kg
  pace?: number; // gewünschte Veränderung in kg pro Woche
  targetDate?: string; // gewünschtes Zieldatum (YYYY-MM-DD), ersetzt das Tempo
}

export interface DailyGoals {
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  sugar: number; // max.
  fiber: number;
  salt: number; // max.
  water: number; // Gläser à 250 ml
}

export interface Settings {
  profile: Profile;
  mode: 'auto' | 'manual';
  goals: DailyGoals;
  trainGoal: TrainGoal;
  level: Level;
}

// ---------- Training ----------
export type Place = 'gym' | 'home';
export type Style = 'classic' | 'circuit';
export type Joint = 'knee' | 'shoulder' | 'back' | 'wrist';
export type BodyPart =
  | 'full'
  | 'chest'
  | 'back'
  | 'shoulders'
  | 'biceps'
  | 'triceps'
  | 'abs'
  | 'legs'
  | 'glutes'
  | 'calves';

export interface Exercise {
  id: string;
  name: string;
  target: BodyPart; // Zielmuskel (Körperteil)
  secondary: BodyPart[];
  equipment: string; // "Körpergewicht", "Langhantel", ...
  place: Place[];
  load: Record<Joint, 0 | 1 | 2>; // 0 = keine, 1 = mittel, 2 = hoch
  difficulty: 1 | 2 | 3;
  compound: boolean;
  boxing?: boolean; // Box-/Konditionsübung für Zirkel
  timed?: boolean; // wird nach Zeit gemacht (Plank, Seilspringen)
  howto: string;
}

export interface PlanItem {
  exerciseId: string;
  sets: number;
  reps?: string; // "8–10"
  seconds?: number; // Arbeitszeit (Zirkel / Halteübungen)
  rest: number; // Pause in s
  effort?: string; // Anstrengung, z. B. "1–2 Wdh. Reserve"
}

export interface Plan {
  createdAt: number;
  place: Place;
  style: Style;
  parts: BodyPart[];
  duration: number;
  spare: Joint[];
  rounds?: number; // Zirkel-Runden
  roundRest?: number;
  warmup: string[];
  items: PlanItem[];
  skipped: string[]; // Namen, die wegen "Schonen" ausgelassen wurden
  emptyParts?: BodyPart[]; // Körperteile ohne passende Übung
  tips?: string[]; // Hinweise zum richtigen Training
  estMinutes?: number; // geschätzte Dauer inkl. Aufwärmen
  split?: { id: string; label: string; day: string }; // Trainingsprogramm, z. B. Push/Pull/Beine
}

export interface SetLog {
  done: boolean;
  weight?: number;
  reps?: number;
}

export interface Workout {
  id?: number;
  date: string;
  startedAt: number;
  finishedAt?: number;
  plan: Plan;
  logs: SetLog[][]; // pro PlanItem die Sätze
}
