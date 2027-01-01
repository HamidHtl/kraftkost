import { db } from '../db';
import type { Food } from '../types';

// ---------- Laden der eingebauten Datenbank ----------

let loading: Promise<void> | null = null;

/** Lädt public/data/foods.json beim ersten Start (und nach Updates) in IndexedDB. */
export function ensureFoodDb() {
  if (!loading) loading = load().finally(() => (loading = null));
  return loading;
}

interface CompactFood {
  id: string;
  n: string;
  c: string;
  b?: string;
  st?: Food['store'];
  r?: Food['ref'];
  rg?: number;
  pg?: number;
  pl?: string;
  k: number;
  p?: number;
  ch?: number;
  su?: number;
  f?: number;
  sf?: number;
  fi?: number;
  sa?: number;
  s: number;
  u?: string;
  a?: 1;
  fv?: 1;
  bc?: string;
  al?: string[];
  no?: string;
}
interface FoodFile {
  version: string;
  generated: string;
  sources: { name: string; url: string; fetched: string }[];
  foods: CompactFood[];
}

function expand(c: CompactFood, sources: FoodFile['sources']): Food {
  const src = sources[c.s] ?? { name: 'unbekannt', url: '', fetched: '' };
  return {
    id: c.id,
    name: c.n,
    category: c.c,
    brand: c.b,
    store: c.st,
    ref: c.r ?? '100g',
    refG: c.rg ?? (c.r === 'Stück' || c.r === 'Portion' ? undefined : 100),
    portionG: c.pg,
    portionLabel: c.pl,
    kcal: c.k,
    protein: c.p ?? null,
    carbs: c.ch ?? null,
    sugar: c.su ?? null,
    fat: c.f ?? null,
    satFat: c.sf ?? null,
    fiber: c.fi ?? null,
    salt: c.sa ?? null,
    source: src.name,
    sourceUrl: c.u ?? src.url,
    fetched: src.fetched,
    approx: !!c.a,
    fav: c.fv ? 1 : undefined,
    barcode: c.bc,
    aliases: c.al,
    note: c.no
  };
}

async function load() {
  const current = (await db.kv.get('foodDbVersion'))?.value as string | undefined;
  let file: FoodFile;
  try {
    const res = await fetch(import.meta.env.BASE_URL + 'data/foods.json', { cache: 'no-cache' });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    file = await res.json();
  } catch (e) {
    // Offline und noch nie geladen? Dann später nochmal versuchen.
    if (!current) throw new Error('noch nicht geladen – bitte einmal mit Internet öffnen');
    return;
  }
  if (file.version === current) return;
  const data = { foods: file.foods.map((c) => expand(c, file.sources)) };
  await db.transaction('rw', db.foods, db.kv, async () => {
    const ids = new Set(data.foods.map((f) => f.id));
    const old = await db.foods.filter((f) => !f.custom && !f.cached && !ids.has(f.id)).primaryKeys();
    await db.foods.bulkDelete(old);
    await db.foods.bulkPut(data.foods);
    await db.kv.put({ key: 'foodDbVersion', value: file.version });
  });
  index = null;
  listeners.forEach((l) => l());
}

// ---------- Suchindex im Speicher ----------

interface Indexed {
  food: Food;
  tokens: string[];
  full: string;
  compact: string; // ohne Leerzeichen, damit "redbull" auch "Red Bull" findet
}
let index: Indexed[] | null = null;
const listeners = new Set<() => void>();
export function onFoodsChanged(fn: () => void) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
export function invalidateFoods() {
  index = null;
  listeners.forEach((l) => l());
}

export async function getIndex(): Promise<Indexed[]> {
  if (index) return index;
  const foods = await db.foods.toArray();
  index = foods.map((food) => {
    const text = [food.name, food.brand, food.store, food.category, ...(food.aliases ?? [])].filter(Boolean).join(' ');
    const full = norm(text);
    return { food, full, compact: full.replace(/ /g, ''), tokens: full.split(' ').filter(Boolean) };
  });
  return index;
}

export function norm(s: string) {
  return s
    .toLowerCase()
    .replace(/ä/g, 'ae')
    .replace(/ö/g, 'oe')
    .replace(/ü/g, 'ue')
    .replace(/ß/g, 'ss')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

// Österreichisch <-> Deutsch und häufige Schreibweisen
const SYN: Record<string, string[]> = {
  erdaepfel: ['kartoffel'],
  kartoffel: ['erdaepfel'],
  topfen: ['quark'],
  quark: ['topfen'],
  paradeiser: ['tomate'],
  tomate: ['paradeiser'],
  semmel: ['broetchen', 'semmerl'],
  broetchen: ['semmel', 'weckerl'],
  faschiertes: ['hackfleisch', 'faschiert'],
  hackfleisch: ['faschiertes'],
  obers: ['sahne', 'schlagobers'],
  sahne: ['obers', 'schlagobers'],
  marille: ['aprikose', 'marillen'],
  aprikose: ['marille'],
  karfiol: ['blumenkohl'],
  blumenkohl: ['karfiol'],
  fisolen: ['bohnen'],
  kren: ['meerrettich'],
  ribisel: ['johannisbeere'],
  kohlsprossen: ['rosenkohl'],
  rosenkohl: ['kohlsprossen'],
  hendl: ['haehnchen', 'huhn', 'huehner'],
  haehnchen: ['hendl', 'huhn'],
  huhn: ['hendl', 'haehnchen'],
  pommes: ['pommes', 'fritten'],
  fritten: ['pommes'],
  schlagobers: ['sahne', 'obers'],
  powidl: ['pflaumenmus'],
  zwetschke: ['pflaume', 'zwetschge'],
  pflaume: ['zwetschke'],
  kipferl: ['hoernchen', 'croissant'],
  hoernchen: ['kipferl'],
  palatschinke: ['pfannkuchen', 'crepe', 'palatschinken'],
  pfannkuchen: ['palatschinke'],
  krapfen: ['berliner', 'kreppel'],
  berliner: ['krapfen'],
  eierschwammerl: ['pfifferling'],
  pfifferling: ['eierschwammerl'],
  melanzani: ['aubergine'],
  aubergine: ['melanzani'],
  kukuruz: ['mais'],
  mais: ['kukuruz'],
  vogerlsalat: ['feldsalat'],
  feldsalat: ['vogerlsalat'],
  wurst: ['wuerstel'],
  wuerstel: ['wurst', 'wuerstchen'],
  burger: ['hamburger'],
  nuggets: ['mcnuggets', 'chicken'],
  cola: ['coca'],
  whey: ['protein', 'eiweiss'],
  eiweiss: ['protein', 'whey'],
  protein: ['eiweiss', 'whey'],
  haferflocken: ['oats', 'hafer'],
  ei: ['eier'],
  eier: ['ei']
};

/** Damerau-Levenshtein mit Abbruch bei > max */
function dist(a: string, b: string, max: number) {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  const prev2 = new Array(b.length + 1).fill(0);
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    let rowMin = i;
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let v = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, prev2[j - 2] + 1);
      cur[j] = v;
      if (v < rowMin) rowMin = v;
    }
    if (rowMin > max) return max + 1;
    for (let j = 0; j <= b.length; j++) prev2[j] = prev[j];
    prev = cur;
  }
  return prev[b.length];
}

function tokenScore(q: string, tokens: string[], full: string): number {
  let best = 0;
  for (const t of tokens) {
    if (t === q) return 10;
    if (t.startsWith(q)) best = Math.max(best, 8);
    else if (q.length >= 3 && t.includes(q)) best = Math.max(best, 5);
  }
  if (best) return best;
  // zusammengesetzte Wörter: "kaesesemmel" enthält "semmel"
  if (q.length >= 4 && full.includes(q)) return 4;
  if (q.length < 4) return 0;
  // Tippfehler
  const max = q.length >= 7 ? 2 : 1;
  for (const t of tokens) {
    const cmp = t.length > q.length + 1 ? t.slice(0, q.length) : t;
    const d = dist(q, cmp, max);
    if (d <= max) best = Math.max(best, d === 1 ? 3 : 2);
  }
  return best;
}

export interface SearchOptions {
  store?: string; // "Billa" | ... | "Gerichte"
  boost?: Map<string, number>; // Favoriten / zuletzt verwendet
  limit?: number;
}

export function search(idx: Indexed[], query: string, opt: SearchOptions = {}): Food[] {
  const qTokens = norm(query).split(' ').filter(Boolean);
  const filter = (f: Food) => {
    if (!opt.store || opt.store === 'all') return true;
    if (opt.store === 'Gerichte') return f.category === 'Gerichte';
    return f.store === opt.store;
  };
  const scored: { f: Food; s: number }[] = [];
  for (const it of idx) {
    if (!filter(it.food)) continue;
    let s = 0;
    let ok = true;
    for (const q of qTokens) {
      let ts = tokenScore(q, it.tokens, it.full);
      if (!ts && q.length >= 4 && it.compact.includes(q)) ts = 3;
      if (!ts && SYN[q]) for (const alt of SYN[q]) ts = Math.max(ts, tokenScore(alt, it.tokens, it.full) - 1);
      if (!ts) {
        ok = false;
        break;
      }
      s += ts;
    }
    if (!ok) continue;
    const nameN = norm(it.food.name);
    if (qTokens.length && nameN.startsWith(qTokens[0])) s += 3;
    s += opt.boost?.get(it.food.id) ?? 0;
    s -= nameN.length / 60; // kürzere Namen zuerst
    if (it.food.custom) s += 3;
    if (it.food.fav) s += 2.5;
    else if (it.food.id.startsWith('bls-')) s -= 1; // allgemeine BLS-Einträge nach Markenprodukten
    scored.push({ f: it.food, s });
  }
  scored.sort((a, b) => b.s - a.s);
  return scored.slice(0, opt.limit ?? 60).map((x) => x.f);
}
