import { isoDate } from './date';
import { norm } from './foods';
import type { Food } from '../types';

/**
 * Europaweite Produktsuche und Barcode-Abfrage über Open Food Facts
 * (offene Datenbank mit mehreren Millionen Produkten, Werte pro 100 g / 100 ml).
 * Braucht Internet. Gefundene Produkte werden beim Auswählen lokal gespeichert.
 */

const FIELDS = 'code,product_name,product_name_de,brands,nutriments,serving_quantity,quantity,countries_tags';
const FIELDS_IMG = FIELDS + ',image_front_small_url,image_small_url,image_url,images';
let imgFields = true; // merkt sich, ob die Suche die Bild-Felder akzeptiert

const EUROPE = [
  'austria', 'germany', 'switzerland', 'liechtenstein', 'italy', 'france', 'spain', 'portugal', 'netherlands',
  'belgium', 'luxembourg', 'poland', 'czech-republic', 'czechia', 'slovakia', 'hungary', 'slovenia', 'croatia',
  'romania', 'bulgaria', 'greece', 'denmark', 'sweden', 'finland', 'norway', 'ireland', 'united-kingdom',
  'lithuania', 'latvia', 'estonia', 'serbia', 'bosnia-and-herzegovina', 'north-macedonia', 'albania',
  'montenegro', 'kosovo', 'malta', 'cyprus', 'iceland', 'ukraine', 'moldova'
];
const EU_SET = new Set(EUROPE.map((c) => 'en:' + c));
const DACH = new Set(['en:germany', 'en:switzerland', 'en:liechtenstein']);

/** 0 = Österreich, 1 = DACH, 2 = übriges Europa, 3 = Land unbekannt, 99 = außerhalb Europas */
function rank(countries: unknown): number {
  const list = Array.isArray(countries) ? (countries as string[]) : [];
  if (list.includes('en:austria')) return 0;
  if (list.some((c) => DACH.has(c))) return 1;
  if (list.some((c) => EU_SET.has(c))) return 2;
  if (!list.length || list.every((c) => c === 'en:world')) return 3;
  return 99;
}

const num = (n: Record<string, unknown> | undefined, k: string) => {
  const v = n?.[k];
  if (v == null || v === '') return null;
  const x = Number(v);
  return Number.isFinite(x) ? Math.round(x * 10) / 10 : null;
};

function volumeMl(q: string): number | null {
  const m = q.toLowerCase().replace(',', '.').match(/(\d+(?:\.\d+)?)\s*(ml|cl|l)\b/);
  if (!m) return null;
  const v = parseFloat(m[1]);
  return Math.round(m[2] === 'l' ? v * 1000 : m[2] === 'cl' ? v * 10 : v);
}

/** Produktfoto-URL aus den Feldern (oder aus den Bild-Daten zusammengesetzt) */
function imageOf(p: any, code: string): string | undefined {
  const u = p?.image_front_small_url || p?.image_small_url || p?.image_front_url || p?.image_url;
  if (typeof u === 'string' && u.startsWith('http')) return u.replace('http://', 'https://');
  const imgs = p?.images;
  if (imgs && typeof imgs === 'object') {
    const keys = Object.keys(imgs).filter((k) => k.startsWith('front_'));
    const key = ['front_de', 'front_en'].find((k) => keys.includes(k)) ?? keys[0];
    const rev = key && imgs[key]?.rev;
    if (rev) {
      const path = code.length > 8 ? code.padStart(13, '0').replace(/^(\d{3})(\d{3})(\d{3})(\d*)$/, '$1/$2/$3/$4') : code;
      return `https://images.openfoodfacts.org/images/products/${path}/${key}.${rev}.200.jpg`;
    }
  }
  return undefined;
}

/** Open-Food-Facts-Produkt -> Food (null, wenn keine Kalorien bekannt sind) */
export function offToFood(p: any, code: string): Food | null {
  const n = (p?.nutriments ?? {}) as Record<string, unknown>;
  let kcal: unknown = n['energy-kcal_100g'] ?? n['energy-kcal'];
  if (kcal == null || kcal === '') {
    const kj = n['energy_100g'] ?? n['energy-kj_100g'];
    kcal = kj != null && kj !== '' ? Number(kj) / 4.184 : null;
  }
  const kc = kcal == null ? NaN : Number(kcal);
  if (!Number.isFinite(kc)) return null;
  const raw = String(p.product_name_de || p.product_name || '').trim();
  if (!raw) return null;
  const brand = String(p.brands || '').split(',')[0].trim();
  const quantity = String(p.quantity || '').trim();
  let name = raw;
  if (brand && !norm(raw).includes(norm(brand))) name = `${brand} ${raw}`;
  if (quantity && !norm(name).includes(norm(quantity))) name += ` · ${quantity}`;
  const vol = volumeMl(quantity);
  const drink = vol != null;
  const serving = Number(p.serving_quantity);
  let portionG: number | undefined;
  let portionLabel: string | undefined;
  if (serving > 0) {
    portionG = Math.round(serving);
    portionLabel = '1 Portion';
  } else if (drink && vol! <= 750) {
    portionG = vol!;
    portionLabel = '1 Packung';
  }
  return {
    id: 'off-' + code,
    name,
    brand: brand || undefined,
    category: 'Online',
    ref: drink ? '100ml' : '100g',
    refG: 100,
    portionG,
    portionLabel,
    kcal: Math.round(kc),
    protein: num(n, 'proteins_100g'),
    carbs: num(n, 'carbohydrates_100g'),
    sugar: num(n, 'sugars_100g'),
    fat: num(n, 'fat_100g'),
    satFat: num(n, 'saturated-fat_100g'),
    fiber: num(n, 'fiber_100g'),
    salt: num(n, 'salt_100g'),
    source: 'Open Food Facts',
    sourceUrl: `https://world.openfoodfacts.org/product/${code}`,
    fetched: isoDate(),
    approx: n['sugars_100g'] == null || n['salt_100g'] == null,
    barcode: code,
    img: imageOf(p, code),
    cached: 1
  };
}

async function getJson(url: string, signal?: AbortSignal, ms = 9000): Promise<any> {
  const ctrl = new AbortController();
  const t = window.setTimeout(() => ctrl.abort(), ms);
  const onAbort = () => ctrl.abort();
  signal?.addEventListener('abort', onAbort);
  try {
    const res = await fetch(url, { signal: ctrl.signal });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    return await res.json();
  } finally {
    window.clearTimeout(t);
    signal?.removeEventListener('abort', onAbort);
  }
}

function mapList(list: any[]): { food: Food; rank: number }[] {
  const out: { food: Food; rank: number }[] = [];
  const seen = new Set<string>();
  for (const p of list ?? []) {
    const code = String(p?.code ?? p?._id ?? '');
    if (!code || seen.has(code)) continue;
    const r = rank(p.countries_tags);
    if (r === 99) continue;
    const food = offToFood(p, code);
    if (!food) continue;
    seen.add(code);
    out.push({ food, rank: r });
  }
  return out;
}

/** Wie gut passt ein Treffer zur Suche? null = passt nicht. */
function relevance(f: Food, qTokens: string[]): number | null {
  const hay = norm(`${f.brand ?? ''} ${f.name}`);
  const tokens = hay.split(' ').filter(Boolean);
  const compact = hay.replace(/ /g, '');
  let s = 0;
  for (const q of qTokens) {
    if (tokens.includes(q)) s += 4;
    else if (tokens.some((t) => t.startsWith(q))) s += 3;
    else if (hay.includes(q)) s += 1.5;
    else if (q.length >= 4 && compact.includes(q)) s += 1;
    else return null;
  }
  if (qTokens.length > 1 && compact.includes(qTokens.join(''))) s += 3;
  const first = qTokens[0] ?? '';
  if (norm(f.name).startsWith(first) || norm(f.brand ?? '').startsWith(first)) s += 2;
  return s - hay.length / 80;
}

/** Produktsuche in ganz Europa, nach Treffsicherheit sortiert (bei Gleichstand Österreich zuerst) */
export async function searchOnline(query: string, signal?: AbortSignal): Promise<Food[]> {
  const q = query.trim();
  const qTokens = norm(q).split(' ').filter(Boolean);
  const enc = encodeURIComponent(q);
  const filter = EUROPE.map((c) => `"en:${c}"`).join(' OR ');

  const fetchHits = async (filtered: boolean) => {
    const query = filtered ? `${q} AND countries_tags:(${filter})` : q;
    for (const img of imgFields ? [true, false] : [false]) {
      const url = `https://search.openfoodfacts.org/search?q=${encodeURIComponent(query)}&page_size=${filtered ? 40 : 50}&fields=${encodeURIComponent(img ? FIELDS_IMG : FIELDS)}&langs=de`;
      try {
        const data = await getJson(url, signal);
        if (!img) imgFields = false;
        return mapList(data?.hits ?? data?.products ?? []);
      } catch (e) {
        if (signal?.aborted) throw e;
      }
    }
    return [];
  };

  let found = await fetchHits(true);
  if (!found.length) found = await fetchHits(false);
  // Reserve: ältere Such-API
  if (!found.length) {
    const url = `https://world.openfoodfacts.org/cgi/search.pl?search_terms=${enc}&search_simple=1&action=process&json=1&page_size=60&lc=de&sort_by=unique_scans_n&fields=${encodeURIComponent(FIELDS_IMG)}`;
    const data = await getJson(url, signal, 12000);
    found = mapList(data?.products ?? []);
  }

  const scored = found
    .map((x, i) => ({ ...x, i, rel: relevance(x.food, qTokens) }))
    .filter((x) => x.rel != null);
  const list = scored.length ? scored : found.slice(0, 10).map((x, i) => ({ ...x, i, rel: 0 }));
  return list
    .sort((a, b) => (b.rel! - b.rank * 0.6) - (a.rel! - a.rank * 0.6) || a.i - b.i)
    .slice(0, 40)
    .map((x) => x.food);
}

/**
 * Foto zu einem eingebauten Markenprodukt suchen (nur wenn Name und Marke sicher passen).
 * Gibt undefined zurück, wenn nichts Passendes gefunden wurde.
 */
export async function findPhoto(food: Food, signal?: AbortSignal): Promise<string | undefined> {
  const words = norm(food.name)
    .split(' ')
    .filter((w) => w.length >= 3 && !/^\d+$/.test(w));
  if (!words.length) return undefined;
  const brand = food.brand && !/^(spar|billa|hofer|s budget|clever)$/i.test(food.brand) ? food.brand : '';
  const list = await searchOnline(`${brand} ${food.name}`.trim(), signal);
  const hit = list.find((c) => {
    if (!c.img) return false;
    const hay = norm(`${c.brand ?? ''} ${c.name}`);
    if (!words.every((w) => hay.includes(w))) return false;
    return !brand || hay.includes(norm(brand).split(' ')[0]);
  });
  return hit?.img;
}

/** Gültige Barcode-Prüfziffer (EAN-8, UPC-A, EAN-13, GTIN-14) */
export function isValidGtin(code: string): boolean {
  if (!/^\d+$/.test(code) || ![8, 12, 13, 14].includes(code.length)) return false;
  const d = code.split('').map(Number);
  const check = d.pop()!;
  let sum = 0;
  d.reverse().forEach((v, i) => (sum += v * (i % 2 === 0 ? 3 : 1)));
  return (10 - (sum % 10)) % 10 === check;
}

/** Barcode-Varianten (mit/ohne führende Null), die in der Datenbank vorkommen können */
export function codeVariants(code: string): string[] {
  const set = new Set([code]);
  if (code.length === 12) set.add('0' + code);
  if (code.length === 13 && code.startsWith('0')) set.add(code.slice(1));
  return [...set];
}

/** Produkt zu einem Barcode. null = nicht gefunden, wirft bei Netzwerkfehler. */
export async function lookupBarcode(code: string, signal?: AbortSignal): Promise<Food | null> {
  let failed = 0;
  const variants = codeVariants(code);
  for (const c of variants) {
    try {
      const data = await getJson(
        `https://world.openfoodfacts.org/api/v2/product/${c}.json?fields=${encodeURIComponent(FIELDS_IMG)}`,
        signal
      );
      const food = data?.product ? offToFood(data.product, c) : null;
      if (food) return food;
    } catch {
      if (signal?.aborted) throw new Error('abgebrochen');
      failed++;
    }
  }
  if (failed === variants.length) throw new Error('netzwerk');
  return null;
}
