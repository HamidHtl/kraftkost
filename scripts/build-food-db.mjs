// Erzeugt public/data/foods.json aus echten Quellen.
//
//   npm run db:food              (nutzt den Cache in .cache/, schnell)
//   npm run db:food -- --fresh   (alles neu herunterladen)
//
// Quellen:
//  1. BLS 4.0 – Bundeslebensmittelschlüssel, Max Rubner-Institut (CC BY 4.0)
//  2. McDonald's Österreich – offizielle Nährwerte auf den Produktseiten mcdonalds.at
//  3. Open Food Facts – at.openfoodfacts.org (ODbL), Werte pro 100 g
//
// Nichts wird geschätzt: Fehlt ein Wert, bleibt er leer oder das Produkt fehlt und
// landet in scripts/output/fehlliste.md. Gerichte ohne eigenen Tabellenwert werden aus
// BLS-Zutaten berechnet oder als Median aus Open-Food-Facts-Produkten gebildet und
// sind mit approx = true markiert ("ca." in der App).

import { mkdirSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import ExcelJS from 'exceljs';
import { DISHES, BAKERY, STORES, OFF_BRANDS, OFF_TERMS, BRAND_STORE, STORE_TAGS, BLS_FAVORITES } from './food-sources/curated.mjs';

const ROOT = new URL('../', import.meta.url);
const CACHE = new URL('.cache/', ROOT);
const OUT_JSON = new URL('public/data/foods.json', ROOT);
const OUT_DIR = new URL('scripts/output/', ROOT);
const FRESH = process.argv.includes('--fresh');
const TODAY = new Date().toISOString().slice(0, 10);
const UA = 'kraftkost-db-script/1.0 (privates Ernaehrungs-Tagebuch, Open Source)';

mkdirSync(CACHE, { recursive: true });
mkdirSync(new URL('off/', CACHE), { recursive: true });
mkdirSync(new URL('mcd/', CACHE), { recursive: true });
mkdirSync(OUT_DIR, { recursive: true });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const r1 = (n) => (n == null || !Number.isFinite(n) ? null : Math.round(n * 10) / 10);
const r2 = (n) => (n == null || !Number.isFinite(n) ? null : Math.round(n * 100) / 100);
const slug = (s) =>
  s.toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

const missing = []; // Fehlliste
const log = (...a) => console.log(...a);

// ---------------------------------------------------------------------------
// Quellen-Tabelle
// ---------------------------------------------------------------------------
const SOURCES = [];
function source(name, url, fetched = TODAY) {
  let i = SOURCES.findIndex((s) => s.name === name && s.url === url);
  if (i < 0) i = SOURCES.push({ name, url, fetched }) - 1;
  return i;
}

// ---------------------------------------------------------------------------
// HTTP mit Cache
// ---------------------------------------------------------------------------
let lastOff = 0;
async function cachedFetch(dir, key, url, { json = false, minGap = 0, retries = 4, headers = {} } = {}) {
  const file = new URL(`${dir}/${createHash('sha1').update(key).digest('hex').slice(0, 16)}.${json ? 'json' : 'html'}`, CACHE);
  if (!FRESH && existsSync(file)) {
    const txt = readFileSync(file, 'utf8');
    return json ? JSON.parse(txt) : txt;
  }
  for (let attempt = 0; attempt <= retries; attempt++) {
    if (minGap) {
      const wait = lastOff + minGap - Date.now();
      if (wait > 0) await sleep(wait);
      lastOff = Date.now();
    }
    try {
      const res = await fetch(url, { headers: { 'User-Agent': UA, ...headers } });
      if (res.status === 404) return null;
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const txt = await res.text();
      if (json) JSON.parse(txt); // prüfen
      writeFileSync(file, txt);
      return json ? JSON.parse(txt) : txt;
    } catch (e) {
      const backoff = 15000 * (attempt + 1);
      log(`   ! ${url.slice(0, 90)} – ${e.message}, neuer Versuch in ${backoff / 1000}s`);
      await sleep(backoff);
    }
  }
  return null;
}

// ---------------------------------------------------------------------------
// 1. BLS 4.0
// ---------------------------------------------------------------------------
const BLS_GROUPS = {
  B: 'Brot & Brötchen',
  C: 'Getreide & Flocken',
  D: 'Backwaren & Kuchen',
  E: 'Eier & Teigwaren',
  F: 'Obst',
  G: 'Gemüse',
  H: 'Hülsenfrüchte, Nüsse & Soja',
  K: 'Kartoffeln & Pilze',
  M: 'Milchprodukte & Käse',
  N: 'Getränke',
  P: 'Alkoholische Getränke',
  Q: 'Fette & Öle',
  R: 'Saucen & Würzmittel',
  S: 'Süßwaren & Eis',
  T: 'Fisch & Meeresfrüchte',
  U: 'Fleisch',
  V: 'Geflügel, Wild & Innereien',
  W: 'Wurst & Aufschnitt',
  X: 'Gerichte & Zubereitungen',
  Y: 'Gerichte & Zubereitungen'
};

async function downloadBls() {
  const dir = new URL('bls/', CACHE);
  const xlsx = new URL('bls/x/BLS_4_0_2025_DE/BLS_4_0_Daten_2025_DE.xlsx', CACHE);
  if (existsSync(xlsx) && !FRESH) return xlsx;
  mkdirSync(dir, { recursive: true });
  log('BLS: lade Daten von blsdb.de …');
  // Die Seite gibt den Download-Link nur mit Sitzungs-Token heraus.
  const r = await fetch('https://blsdb.de/search', { headers: { 'User-Agent': UA } });
  const cookie = (r.headers.getSetCookie?.() ?? []).map((c) => c.split(';')[0]).join('; ');
  const html = await r.text();
  const token = html.match(/name="token" value="([A-Z0-9-]+)"/)?.[1];
  if (!token) throw new Error('BLS-Token nicht gefunden');
  const zip = await fetch(`https://blsdb.de/assets/uploads/BLS_4_0_2025_DE.zip?token=${token}`, {
    headers: { 'User-Agent': UA, Cookie: cookie }
  });
  if (!zip.ok) throw new Error('BLS-Download: HTTP ' + zip.status);
  const zipFile = new URL('bls/bls.zip', CACHE);
  writeFileSync(zipFile, Buffer.from(await zip.arrayBuffer()));
  const zipPath = decodeURIComponent(zipFile.pathname).replace(/^\/([A-Za-z]:)/, '$1');
  const outPath = decodeURIComponent(new URL('bls/x', CACHE).pathname).replace(/^\/([A-Za-z]:)/, '$1');
  if (process.platform === 'win32') {
    execFileSync('powershell', ['-NoProfile', '-Command', `Expand-Archive -Force '${zipPath}' '${outPath}'`]);
  } else {
    execFileSync('unzip', ['-o', zipPath, '-d', outPath]);
  }
  return xlsx;
}

async function loadBls() {
  const file = await downloadBls();
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.readFile(decodeURIComponent(file.pathname).replace(/^\/([A-Za-z]:)/, '$1'));
  const ws = wb.worksheets[0];
  const head = ws.getRow(1).values;
  const col = (code) => {
    const i = head.findIndex((h) => typeof h === 'string' && h.startsWith(code + ' '));
    if (i < 0) throw new Error('BLS-Spalte fehlt: ' + code);
    return i;
  };
  const C = {
    kcal: col('ENERCC'),
    protein: col('PROT625'),
    fat: col('FAT'),
    carbs: col('CHO'),
    fiber: col('FIBT'),
    salt: col('NACL'),
    sugar: col('SUGAR'),
    satFat: col('FASAT')
  };
  const num = (v) => (typeof v === 'number' ? v : v == null || v === '' ? null : Number(String(v).replace(',', '.')));
  const map = new Map();
  ws.eachRow((row, i) => {
    if (i === 1) return;
    const v = row.values;
    const code = String(v[1]);
    map.set(code, {
      code,
      name: String(v[2]).trim(),
      kcal: num(v[C.kcal]),
      protein: num(v[C.protein]),
      fat: num(v[C.fat]),
      carbs: num(v[C.carbs]),
      fiber: num(v[C.fiber]),
      salt: num(v[C.salt]),
      sugar: num(v[C.sugar]),
      satFat: num(v[C.satFat])
    });
  });
  log(`BLS: ${map.size} Lebensmittel gelesen`);
  return map;
}

// ---------------------------------------------------------------------------
// 2. McDonald's Österreich
// ---------------------------------------------------------------------------
function parseMcdPage(html) {
  const h1 = html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/)?.[1]?.replace(/<[^>]+>/g, '').replace(/®|™/g, '').replace(/(\S)\(/g, '$1 (').replace(/\s+/g, ' ').trim();
  const i = html.indexOf('id="product-nutritional-values"');
  if (i < 0 || !h1) return null;
  const text = html
    .slice(i, i + 60000)
    .replace(/<(script|style)[\s\S]*?<\/\1>/g, '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ');
  const sizes = text.match(/Nährwerte (.*?) Portion per 100/)?.[1]?.trim() ?? '';
  const portion = text.match(/Tab Inhalt Portion \/RI\* (.*?) Tab Inhalt per 100/)?.[1];
  const per100 = text.match(/Tab Inhalt per 100(?:g|ml)? \/RI\* (.*?) Tab Inhalt/)?.[1];
  const isMl = /per 100ml/.test(text);
  const parse = (s) => {
    if (!s) return null;
    const get = (label) => {
      const m = s.match(new RegExp(label + ' ([0-9]+(?:[.,][0-9]+)?) '));
      return m ? Number(m[1].replace(',', '.')) : null;
    };
    return {
      kj: get('Kilojoule'),
      kcal: get('Kilokalorien'),
      fat: get('Fett'),
      satFat: get('Gesättigte Fette'),
      carbs: get('Kohlenhydrate'),
      sugar: get('Zucker'),
      fiber: get('Ballaststoffe'),
      protein: get('Eiweiß'),
      salt: get('Salz')
    };
  };
  return { name: h1, sizes: sizes ? sizes.split(/ (?=\d)/).map((x) => x.trim()) : [], portion: parse(portion), per100: parse(per100), isMl };
}

function mcdCategory(slugName, name) {
  const s = slugName + ' ' + name.toLowerCase();
  if (/sauce|dip|dressing|ketchup|mayonnaise|senf|croutons/.test(s)) return 'Saucen & Dips';
  if (/mcmuffin|mctoast|fruehstueck|frühstück|semmel|kornspitz|butter|honig|nutella|fruchtaufstrich|eierspeis|hashbrown|muesli|croissant|laugenbrezel|roesti-egg|big-roesti/.test(s)) return 'Frühstück';
  if (/cola|sprite|fanta|almdudler|wasser|saft|tee|ice-tea|red-bull|capri|refresher|fizzer|energizer|voeslauer|roemerquelle/.test(s)) return 'Getränke';
  if (/kaffee|espresso|cappuccino|latte|melange|brauner|verlaengerter|chocolate|kakao|matcha|chai|frappe|eiskaffee/.test(s)) return 'McCafé';
  if (/sundae|mcflurry|shake|eis|torte|kuchen|cookie|muffin|donut|brownie|cheesecake|tasche|profiteroles|schnitte|mcpops|apfel|fruchtpueree|carrot-cake/.test(s)) return 'Desserts';
  if (/pommes|fries|salat|karottensticks|nuggets|stripes|herzen|wedges/.test(s)) return 'Beilagen & Snacks';
  return 'Burger & Wraps';
}

async function loadMcDonalds() {
  const src = source("McDonald's Österreich – Nährwerte der Produktseiten", 'https://www.mcdonalds.at/produkte');
  const sm = await cachedFetch('mcd', 'sitemap', 'https://www.mcdonalds.at/wso_product-sitemap.xml');
  if (!sm) {
    missing.push("McDonald's: Produktliste (Sitemap) nicht erreichbar");
    return [];
  }
  const urls = [...sm.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  log(`McDonald's: ${urls.length} Produktseiten`);
  const foods = [];
  const byKey = new Map(); // für Menüs
  for (const url of urls) {
    const slugName = url.replace(/\/$/, '').split('/').pop();
    const html = await cachedFetch('mcd', url, url, { minGap: 700 });
    if (!html) {
      missing.push(`McDonald's: Seite nicht erreichbar – ${url}`);
      continue;
    }
    const p = parseMcdPage(html);
    if (!p || !p.portion?.kcal) {
      if (p?.name) missing.push(`McDonald's: keine Nährwerte auf der Seite – ${p.name} (${url})`);
      continue;
    }
    const per = p.portion;
    // Portionsgewicht aus Verhältnis Portion / 100 g (über kJ, am genauesten)
    const g = p.per100?.kj && per.kj ? Math.round((per.kj / p.per100.kj) * 100) : null;
    const cat = mcdCategory(slugName, p.name);
    const baseName = p.name.replace(/\s+/g, ' ').trim();
    const sizeLabel = p.sizes[0];
    const unit = p.isMl ? 'ml' : 'g';
    const mk = (id, name, n, portionG, label) => ({
      id,
      name,
      category: cat,
      store: "McDonald's",
      brand: "McDonald's",
      ref: 'Portion',
      refG: portionG ?? undefined,
      portionLabel: label,
      kcal: n.kcal,
      protein: n.protein,
      carbs: n.carbs,
      sugar: n.sugar,
      fat: n.fat,
      satFat: n.satFat,
      fiber: n.fiber,
      salt: n.salt,
      src,
      url,
      approx: false,
      isMl: p.isMl
    });
    const first = mk(`mcd-${slugName}`, sizeLabel ? `${baseName} ${sizeLabel}` : baseName, per, g, sizeLabel ? `1 × ${sizeLabel}` : '1 Portion');
    foods.push(first);
    byKey.set(slugName, first);
    // Weitere Größen (Getränke) aus den Werten pro 100 ml berechnen
    if (p.sizes.length > 1 && p.per100?.kcal != null && p.isMl) {
      for (const s of p.sizes.slice(1)) {
        const liters = Number(s.replace(',', '.').replace(/[^0-9.]/g, ''));
        if (!liters) continue;
        const ml = /ml/.test(s) ? liters : liters * 1000;
        const k = ml / 100;
        const n = Object.fromEntries(Object.entries(p.per100).map(([key, v]) => [key, v == null ? null : r1(v * k)]));
        const f = mk(`mcd-${slugName}-${slug(s)}`, `${baseName} ${s}`, n, Math.round(ml), `1 × ${s}`);
        foods.push(f);
        byKey.set(`${slugName}@${s}`, f);
      }
    }
    void unit;
  }

  // Menüs = Summe der offiziellen Einzelprodukte (Pommes mittel + Coca-Cola 0,4 l)
  const fries = byKey.get('pommes-mittel');
  const cola = byKey.get('coca-cola@0,4 l') ?? [...byKey.entries()].find(([k]) => k.startsWith('coca-cola@0,4'))?.[1];
  const colaZero = [...byKey.entries()].find(([k]) => k.startsWith('coca-cola-zero@0,4'))?.[1];
  const menuBase = ['big-mac', 'cheeseburger', 'double-cheeseburger', 'hamburger-royal-ts', 'hamburger-royal-mit-kaese', 'mcchicken', 'chickenburger-2', 'filet-o-fish', 'chicken-mcnuggets-9-stk', 'mccrispy-homestyle', 'mccrispy-highcrunch', 'baconhamburger-royal-mit-kaese', 'crispy-veggie-burger', '1955'];
  for (const key of menuBase) {
    const main = byKey.get(key);
    if (!main || !fries) continue;
    for (const drink of [cola, colaZero].filter(Boolean)) {
      const parts = [main, fries, drink];
      const sum = (k) => (parts.some((x) => x[k] == null) ? null : r1(parts.reduce((a, x) => a + x[k], 0)));
      foods.push({
        id: `mcd-menu-${key}${drink === colaZero ? '-zero' : ''}`,
        name: `${main.name} Menü (Pommes mittel, ${drink.name.replace(/®/g, '')})`,
        category: 'Menüs',
        store: "McDonald's",
        brand: "McDonald's",
        ref: 'Portion',
        portionLabel: '1 Menü',
        kcal: sum('kcal'),
        protein: sum('protein'),
        carbs: sum('carbs'),
        sugar: sum('sugar'),
        fat: sum('fat'),
        satFat: sum('satFat'),
        fiber: sum('fiber'),
        salt: sum('salt'),
        src: source("McDonald's Österreich – Summe der Einzelprodukte", 'https://www.mcdonalds.at/produkte'),
        url: main.url,
        approx: false,
        aliases: ['Menü', 'Menu', 'McMenü']
      });
    }
  }
  log(`McDonald's: ${foods.length} Einträge`);
  return foods;
}

// ---------------------------------------------------------------------------
// 3. Open Food Facts (Österreich)
// ---------------------------------------------------------------------------
// Suche über search.openfoodfacts.org ("Search-a-licious", Elasticsearch-Index von OFF).
// Die klassische Suche (/cgi/search.pl, /api/v2/search) ist für anonyme Skripte stark gedrosselt.
const OFF_FIELDS = 'code,product_name,product_name_de,brands,stores,categories,nutriments,quantity,serving_quantity,nutrition_data_per';
const OFF_GAP = 1500;

const BRAND_NAMES = {
  clever: 'Clever', 'ja-naturlich': 'Ja! Natürlich', billa: 'Billa', 'billa-bio': 'Billa Bio', 'billa-corso': 'Billa Corso',
  's-budget': 'S-Budget', spar: 'Spar', 'spar-natur-pur': 'Spar Natur*pur', 'spar-premium': 'Spar Premium', 'spar-vital': 'Spar Vital',
  'spar-veggie': 'Spar Veggie', 'spar-enjoy': 'Spar Enjoy', milsani: 'Milsani', hofer: 'Hofer', 'zuruck-zum-ursprung': 'Zurück zum Ursprung',
  'back-family': 'Back Family', mibell: 'Mibell', manner: 'Manner', milka: 'Milka', almdudler: 'Almdudler', schardinger: 'Schärdinger',
  nom: 'NÖM', berglandmilch: 'Berglandmilch', 'tirol-milch': 'Tirol Milch', ottakringer: 'Ottakringer', stiegl: 'Stiegl', gosser: 'Gösser',
  rauch: 'Rauch', voslauer: 'Vöslauer', romerquelle: 'Römerquelle', 'red-bull': 'Red Bull', recheis: 'Recheis', inzersdorfer: 'Inzersdorfer',
  'kelly-s': "Kelly's", soletti: 'Soletti', knabbernossi: 'Knabbernossi', olz: 'Ölz', maresi: 'Maresi', darbo: 'Darbo', 'happy-day': 'Happy Day'
};
const brandName = (tag) => {
  const t = String(tag).replace(/^[a-z]{2}:/, '');
  return BRAND_NAMES[t] ?? t.split('-').map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
};

/** Treffer aus Search-a-licious in das Format der klassischen OFF-API umwandeln */
function salToOff(h) {
  return {
    ...h,
    brands: (h.brands ?? []).map(brandName).join(','),
    brand_tags: (h.brands ?? []).map((b) => String(b).replace(/^[a-z]{2}:/, '')),
    stores_tags: (h.stores ?? []).map((s) => String(s).toLowerCase().replace(/^[a-z]{2}:/, '').replace(/\s+/g, '-')),
    categories_tags: h.categories ?? h.categories_tags ?? []
  };
}

async function salQuery(q, maxPages = 4) {
  const out = [];
  for (let page = 1; page <= maxPages; page++) {
    const url =
      'https://search.openfoodfacts.org/search?' +
      new URLSearchParams({ q, page_size: '100', page: String(page), langs: 'de', fields: OFF_FIELDS }).toString();
    const data = await cachedFetch('off', url, url, { json: true, minGap: OFF_GAP });
    if (!data?.hits?.length) break;
    out.push(...data.hits.map(salToOff));
    if (page >= (data.page_count ?? 1)) break;
  }
  return out;
}

const AT = 'countries:"en:austria"';
const offSearchBrand = (brand) => salQuery(`brands:"xx:${brand}" AND ${AT}`, 5);
const offSearchTerm = (term, pageSize = 100) => salQuery(`${term.split(/\s+/).map((w) => `"${w}"`).join(' AND ')} AND ${AT}`, pageSize > 50 ? 2 : 1);

const OFF_CATS = [
  [/en:(protein-powders|whey|dietary-supplements|bodybuilding)/, 'Sportnahrung'],
  [/en:(alcoholic-beverages|beers|wines)/, 'Alkoholische Getränke'],
  [/en:(beverages|waters|juices|sodas)/, 'Getränke'],
  [/en:(breads|bread-rolls|toasts)/, 'Brot & Brötchen'],
  [/en:(viennoiseries|pastries|cakes)/, 'Backwaren & Kuchen'],
  [/en:(cheeses)/, 'Milchprodukte & Käse'],
  [/en:(dairies|milks|yogurts|fermented-milk-products|desserts)/, 'Milchprodukte & Käse'],
  [/en:(sausages|hams|prepared-meats)/, 'Wurst & Aufschnitt'],
  [/en:(meats|poultries)/, 'Fleisch'],
  [/en:(fishes|seafood)/, 'Fisch & Meeresfrüchte'],
  [/en:(chocolates|confectioneries|biscuits|sweet-snacks|wafers|candies)/, 'Süßwaren & Snacks'],
  [/en:(salty-snacks|chips|crisps|appetizers)/, 'Süßwaren & Snacks'],
  [/en:(breakfast-cereals|cereal-flakes|mueslis|oat)/, 'Getreide & Flocken'],
  [/en:(pastas|rices|cereals-and-their-products|flours)/, 'Getreide, Nudeln & Reis'],
  [/en:(fruits|fruit-based)/, 'Obst'],
  [/en:(vegetables|vegetable-based)/, 'Gemüse'],
  [/en:(legumes|nuts|seeds)/, 'Hülsenfrüchte, Nüsse & Soja'],
  [/en:(fats|oils|butters|margarines)/, 'Fette & Öle'],
  [/en:(sauces|condiments|spreads|honeys|jams)/, 'Saucen & Aufstriche'],
  [/en:(meals|prepared-meals|soups|pizzas)/, 'Fertiggerichte'],
  [/en:(frozen-foods)/, 'Tiefkühlprodukte']
];

function offCategory(tags = []) {
  const s = tags.join(' ');
  for (const [re, name] of OFF_CATS) if (re.test(s)) return name;
  return 'Sonstiges';
}

const BRAND_TAG_STORE = {
  clever: 'Billa', 'ja-naturlich': 'Billa', billa: 'Billa', 'billa-bio': 'Billa', 'billa-corso': 'Billa',
  's-budget': 'Spar', spar: 'Spar', 'spar-natur-pur': 'Spar', 'spar-premium': 'Spar', 'spar-vital': 'Spar', 'spar-veggie': 'Spar', 'spar-enjoy': 'Spar',
  milsani: 'Hofer', hofer: 'Hofer', 'zuruck-zum-ursprung': 'Hofer', 'back-family': 'Hofer'
};

function offStore(p) {
  for (const t of p.stores_tags ?? []) if (STORE_TAGS[t]) return STORE_TAGS[t];
  const brands = (p.brands ?? '').toLowerCase().split(',').map((b) => b.trim());
  for (const b of brands) if (BRAND_STORE[b]) return BRAND_STORE[b];
  for (const t of p.brand_tags ?? []) if (BRAND_STORE[t.replace(/-/g, ' ')] || BRAND_TAG_STORE[t]) return BRAND_STORE[t.replace(/-/g, ' ')] ?? BRAND_TAG_STORE[t];
  return undefined;
}

function pieceFromQuantity(q) {
  // "4 x 55 g", "6 Stück à 50 g", "70g"
  if (!q) return null;
  const s = String(q).toLowerCase().replace(',', '.');
  let m = s.match(/(\d+)\s*(?:x|×|stk\.?|stück)\s*(?:à|a|je)?\s*(\d+(?:\.\d+)?)\s*g/);
  if (m) return Number(m[2]);
  m = s.match(/(\d+(?:\.\d+)?)\s*g\s*\(\s*(\d+)\s*(?:x|stk|stück)/);
  if (m) return Number(m[1]) / Number(m[2]);
  return null;
}

/** Wandelt ein OFF-Produkt um; null, wenn die Daten unvollständig/unplausibel sind */
function offToFood(p, srcIdx) {
  const n = p.nutriments ?? {};
  if (p.nutrition_data_per && p.nutrition_data_per !== '100g') return null;
  const num = (k) => {
    const v = n[k];
    return v == null || v === '' ? null : Number(v);
  };
  const kcal = num('energy-kcal_100g') ?? (num('energy_100g') != null ? num('energy_100g') / 4.184 : null);
  const protein = num('proteins_100g');
  const carbs = num('carbohydrates_100g');
  const fat = num('fat_100g');
  const name = (p.product_name_de || p.product_name || '').replace(/\s+/g, ' ').trim();
  if (!name || name.length < 2 || kcal == null || protein == null || carbs == null || fat == null) return null;
  if (kcal < 0 || kcal > 950 || protein > 100 || carbs > 100 || fat > 100) return null;
  const sugar = num('sugars_100g');
  const fiber = num('fiber_100g');
  const salt = num('salt_100g');
  // Plausibilität: Energie aus Makros vs. angegebene kcal
  const calc = protein * 4 + carbs * 4 + fat * 9 + (fiber ?? 0) * 2 + (num('alcohol_100g') ?? 0) * 7;
  const off = kcal > 20 ? Math.abs(calc - kcal) / kcal : 0;
  if (kcal > 20 && off > 0.35) return null; // sehr wahrscheinlich Tippfehler im Datensatz
  const approx = off > 0.15 || sugar == null || salt == null;
  const cats = p.categories_tags ?? [];
  const isDrink = cats.some((c) => /^en:(beverages|milks|waters|sodas|alcoholic-beverages|juices-and-nectars|beers|wines)$/.test(c)) || /\d\s*(ml|l|cl)\b/i.test(p.quantity ?? '');
  const brand = (p.brands ?? '').split(',')[0].trim() || undefined;
  const servingQ = Number(p.serving_quantity);
  const piece = pieceFromQuantity(p.quantity);
  const portionG = servingQ > 0 && servingQ < 2000 ? Math.round(servingQ) : piece ? Math.round(piece) : undefined;
  return {
    id: `off-${p.code}`,
    name,
    category: offCategory(cats),
    brand,
    store: offStore(p),
    ref: isDrink && !cats.some((c) => /yogurts|cheeses/.test(c)) ? '100ml' : '100g',
    refG: 100,
    portionG,
    portionLabel: portionG ? (piece ? '1 Stück' : '1 Portion') : undefined,
    kcal: r1(kcal),
    protein: r1(protein),
    carbs: r1(carbs),
    sugar: r1(sugar),
    fat: r1(fat),
    satFat: r1(num('saturated-fat_100g')),
    fiber: r1(fiber),
    salt: r2(salt),
    src: srcIdx,
    url: `https://at.openfoodfacts.org/product/${p.code}`,
    approx,
    barcode: /^\d{8,14}$/.test(p.code) ? p.code : undefined
  };
}

// ---------------------------------------------------------------------------
// Hilfen
// ---------------------------------------------------------------------------
function blsFood(b, extra = {}) {
  const fav = BLS_FAVORITES[b.code] ?? {};
  return {
    id: `bls-${b.code}`,
    name: fav.name ?? b.name,
    category: BLS_GROUPS[b.code[0]] ?? 'Sonstiges',
    ref: fav.ref ?? (b.code[0] === 'N' || b.code[0] === 'P' ? '100ml' : '100g'),
    refG: 100,
    portionG: fav.portionG,
    portionLabel: fav.portionLabel,
    kcal: r1(b.kcal),
    protein: r1(b.protein),
    carbs: r1(b.carbs),
    sugar: r1(b.sugar),
    fat: r1(b.fat),
    satFat: r1(b.satFat),
    fiber: r1(b.fiber),
    salt: r2(b.salt),
    approx: false,
    aliases: fav.aliases ?? (fav.name ? [b.name] : undefined),
    fav: !!BLS_FAVORITES[b.code],
    ...extra
  };
}

function median(arr) {
  const a = arr.filter((x) => x != null && Number.isFinite(x)).sort((x, y) => x - y);
  if (!a.length) return null;
  const m = Math.floor(a.length / 2);
  return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2;
}

function medianFood(list) {
  const keys = ['kcal', 'protein', 'carbs', 'sugar', 'fat', 'satFat', 'fiber', 'salt'];
  return Object.fromEntries(keys.map((k) => [k, k === 'salt' ? r2(median(list.map((f) => f[k]))) : r1(median(list.map((f) => f[k])))]));
}

const norm = (s) => s.toLowerCase().normalize('NFC');

// ---------------------------------------------------------------------------
// Hauptprogramm
// ---------------------------------------------------------------------------
async function main() {
  const foods = new Map();
  const add = (f) => {
    if (!f || foods.has(f.id)) return;
    foods.set(f.id, f);
  };

  // --- BLS ---
  const bls = await loadBls();
  const blsSrc = source('BLS 4.0 – Bundeslebensmittelschlüssel, Max Rubner-Institut (CC BY 4.0)', 'https://blsdb.de/');
  for (const b of bls.values()) {
    if (b.kcal == null) continue;
    add(blsFood(b, { src: blsSrc }));
  }

  // --- Gerichte ---
  const dishSrcRecipe = source('Berechnet aus BLS 4.0-Zutaten (Standardrezept)', 'https://blsdb.de/');
  const offSrc = source('Open Food Facts Österreich (ODbL)', 'https://at.openfoodfacts.org/');
  const offMedianSrc = source('Open Food Facts Österreich – Median mehrerer Produkte', 'https://at.openfoodfacts.org/');
  for (const d of DISHES) {
    let n = null;
    let src = blsSrc;
    let note = '';
    if (d.bls) {
      const b = bls.get(d.bls);
      if (!b) {
        missing.push(`Gericht „${d.name}“: BLS-Code ${d.bls} nicht gefunden`);
        continue;
      }
      n = b;
      note = b.name;
    } else if (d.recipe) {
      const parts = d.recipe.map(([code, g]) => [bls.get(code), g]);
      const bad = parts.find(([b]) => !b);
      if (bad) {
        missing.push(`Gericht „${d.name}“: Zutat fehlt im BLS`);
        continue;
      }
      const total = parts.reduce((a, [, g]) => a + g, 0);
      const yieldG = d.yieldG ?? total;
      const sum = (k) => parts.reduce((a, [b, g]) => (a == null || (b[k] == null && b.code[0] !== 'Q') ? null : a + ((b[k] ?? 0) * g) / 100), 0);
      n = Object.fromEntries(['kcal', 'protein', 'carbs', 'sugar', 'fat', 'satFat', 'fiber', 'salt'].map((k) => [k, sum(k) == null ? null : (sum(k) / yieldG) * 100]));
      src = dishSrcRecipe;
      note = parts.map(([b, g]) => `${g} g ${b.name}`).join(' + ');
    } else if (d.off) {
      const prods = (await offSearchTerm(d.off, 50)).map((p) => offToFood(p, offSrc)).filter(Boolean);
      const words = norm(d.off).split(' ');
      const hits = prods.filter((f) => words.every((w) => norm(f.name).includes(w.slice(0, -1))));
      if (!hits.length) {
        missing.push(`Gericht „${d.name}“: keine passenden Produkte in Open Food Facts`);
        continue;
      }
      n = medianFood(hits);
      src = offMedianSrc;
      note = `Median aus ${hits.length} Produkt(en): ${hits.slice(0, 5).map((h) => h.name + (h.brand ? ' (' + h.brand + ')' : '')).join(', ')}`;
    }
    add({
      id: `dish-${d.id}`,
      name: d.name,
      category: 'Gerichte',
      ref: '100g',
      refG: 100,
      portionG: d.portionG,
      portionLabel: d.portionLabel ?? '1 Portion',
      kcal: r1(n.kcal),
      protein: r1(n.protein),
      carbs: r1(n.carbs),
      sugar: r1(n.sugar),
      fat: r1(n.fat),
      satFat: r1(n.satFat),
      fiber: r1(n.fiber),
      salt: r2(n.salt),
      src,
      note,
      approx: true, // Rezepte und Portionen schwanken
      aliases: d.aliases,
      fav: true
    });
  }
  log(`Gerichte: ${DISHES.length}`);

  // --- Backwaren pro Händler ---
  for (const item of BAKERY) {
    const found = new Map(); // store -> foods
    for (const term of item.terms) {
      const prods = await offSearchTerm(term, 100);
      for (const p of prods) {
        const f = offToFood(p, offSrc);
        if (!f || !f.store) continue;
        if (!item.match.test(f.name) || (item.not && item.not.test(f.name))) continue;
        // belegte Weckerl, Knabbergebäck und unplausible Werte aussortieren
        if (item.id !== 'schinken-kaese-stangerl' && item.id !== 'pizzaschnecke' && /würfel|gemüse|wurst|schinken|salami|thunfisch|fleisch|käse|fisch|pizza|soletti|linzer|belegt|gefüllt mit speck/i.test(f.name)) continue;
        if (f.kcal < 200 || f.kcal > (item.id === 'salzstangerl' ? 330 : 480)) continue;
        if (!found.has(f.store)) found.set(f.store, new Map());
        found.get(f.store).set(f.id, f);
      }
    }
    for (const store of STORES) {
      const list = [...(found.get(store)?.values() ?? [])];
      if (list.length) {
        for (const f of list) {
          add({
            ...f,
            category: 'Backwaren',
            portionG: f.portionG ?? item.pieceG,
            portionLabel: item.pieceLabel ?? '1 Stück',
            // Stückgewicht nicht vom Hersteller -> ca.
            approx: f.approx || !f.portionG,
            aliases: [item.name, ...(item.aliases ?? [])],
            fav: true
          });
        }
      } else {
        missing.push(`Backwaren: ${item.name} von ${store} – keine Herstellerwerte, BLS-Durchschnitt eingetragen`);
        const bb = bls.get(item.bls);
        if (bb) {
          add({
            ...blsFood(bb, { src: blsSrc }),
            id: `bak-${item.id}-${store.toLowerCase()}`,
            name: item.name,
            category: 'Backwaren',
            store,
            portionG: item.pieceG,
            portionLabel: item.pieceLabel ?? '1 Stück',
            approx: true,
            note: `Durchschnittswert der Gebäckart (BLS: ${bb.name}), nicht vom Händler. Stückgewicht ist ein üblicher Durchschnitt.`,
            aliases: [item.name, ...(item.aliases ?? [])],
            fav: true
          });
        }
      }
    }
    // Allgemeiner Eintrag (Durchschnitt) aus dem BLS
    const b = bls.get(item.bls);
    if (b) {
      add({
        ...blsFood(b, { src: blsSrc }),
        id: `bak-${item.id}`,
        name: `${item.name} (Durchschnitt)`,
        category: 'Backwaren',
        portionG: item.pieceG,
        portionLabel: item.pieceLabel ?? '1 Stück',
        approx: true,
        note: `BLS: ${b.name}; Stückgewicht ist ein üblicher Durchschnitt`,
        aliases: [item.name, ...(item.aliases ?? []), b.name],
        fav: true
      });
    }
  }
  log('Backwaren: fertig');

  // --- Marken (Open Food Facts) ---
  for (const brand of OFF_BRANDS) {
    const prods = await offSearchBrand(brand);
    let n = 0;
    for (const p of prods) {
      const f = offToFood(p, offSrc);
      if (f) {
        add(f);
        n++;
      }
    }
    log(`OFF Marke ${brand}: ${prods.length} Produkte, ${n} übernommen`);
    if (!prods.length) missing.push(`Open Food Facts: keine Produkte für Marke „${brand}“ (Österreich)`);
  }
  for (const term of OFF_TERMS) {
    const prods = await offSearchTerm(term, 100);
    let n = 0;
    for (const p of prods) {
      const f = offToFood(p, offSrc);
      if (f) {
        add(f);
        n++;
      }
    }
    log(`OFF Suche „${term}“: ${n} übernommen`);
  }

  // --- McDonald's ---
  for (const f of await loadMcDonalds()) add(f);

  // --- Doppelte Markenprodukte zusammenführen (gleicher Name + Marke) ---
  const seen = new Map();
  for (const f of foods.values()) {
    if (!f.id.startsWith('off-')) continue;
    const key = norm(`${f.brand ?? ''}|${f.name}`);
    const prev = seen.get(key);
    if (prev) {
      // den vollständigeren behalten
      const score = (x) => ['sugar', 'salt', 'fiber', 'satFat'].filter((k) => x[k] != null).length + (x.store ? 1 : 0);
      if (score(f) > score(prev)) {
        foods.delete(prev.id);
        seen.set(key, f);
      } else foods.delete(f.id);
    } else seen.set(key, f);
  }

  // --- Ausgabe (kompakt) ---
  const list = [...foods.values()];
  const compact = list.map((f) => {
    const o = { id: f.id, n: f.name, c: f.category };
    if (f.brand) o.b = f.brand;
    if (f.store) o.st = f.store;
    if (f.ref && f.ref !== '100g') o.r = f.ref;
    if (f.refG && f.refG !== 100) o.rg = f.refG;
    if (f.portionG) o.pg = f.portionG;
    if (f.portionLabel) o.pl = f.portionLabel;
    o.k = f.kcal;
    for (const [k, s] of [['protein', 'p'], ['carbs', 'ch'], ['sugar', 'su'], ['fat', 'f'], ['satFat', 'sf'], ['fiber', 'fi'], ['salt', 'sa']]) if (f[k] != null) o[s] = f[k];
    o.s = f.src;
    if (f.url) o.u = f.url;
    if (f.approx) o.a = 1;
    if (f.fav) o.fv = 1;
    if (f.barcode) o.bc = f.barcode;
    if (f.aliases?.length) o.al = f.aliases;
    if (f.note) o.no = f.note;
    return o;
  });
  const version = createHash('sha1').update(JSON.stringify(compact)).digest('hex').slice(0, 10);
  writeFileSync(OUT_JSON, JSON.stringify({ version, generated: TODAY, sources: SOURCES, foods: compact }));

  // --- Berichte ---
  const count = (pred) => list.filter(pred).length;
  const stats = [
    `Erzeugt am ${TODAY} · Version ${version}`,
    '',
    `| Bereich | Einträge |`,
    `|---|---|`,
    `| Gesamt | ${list.length} |`,
    `| BLS 4.0 (allgemein) | ${count((f) => f.id.startsWith('bls-'))} |`,
    `| Gerichte | ${count((f) => f.id.startsWith('dish-'))} |`,
    `| Backwaren allgemein (BLS, Durchschnitt) | ${count((f) => f.id.startsWith('bak-'))} |`,
    `| Open Food Facts | ${count((f) => f.id.startsWith('off-'))} |`,
    `| – davon Billa | ${count((f) => f.id.startsWith('off-') && f.store === 'Billa')} |`,
    `| – davon Spar | ${count((f) => f.id.startsWith('off-') && f.store === 'Spar')} |`,
    `| – davon Hofer | ${count((f) => f.id.startsWith('off-') && f.store === 'Hofer')} |`,
    `| McDonald's | ${count((f) => f.id.startsWith('mcd-'))} |`,
    `| mit "ca." (approx) | ${count((f) => f.approx)} |`
  ].join('\n');
  writeFileSync(
    new URL('fehlliste.md', OUT_DIR),
    `# Fehlliste – nicht gefunden (nicht geraten)\n\n${stats}\n\n${[...new Set(missing)].map((m) => `- ${m}`).join('\n')}\n`
  );
  writeFileSync(
    new URL('quellen.md', OUT_DIR),
    `# Quellen der Lebensmitteldatenbank\n\n${stats}\n\n${SOURCES.map((s) => `- **${s.name}** – ${s.url} (abgerufen ${s.fetched})`).join('\n')}\n\n` +
      `## Lizenzen\n\n- BLS: Max Rubner-Institut (2025): Bundeslebensmittelschlüssel (BLS), Version 4.0 — Deutsche Nährstoffdatenbank. Karlsruhe. DOI: 10.25826/Data20251217-134202-0 – CC BY 4.0\n- Open Food Facts: Open Database License (ODbL), Inhalte CC BY-SA\n- McDonald's: Angaben von mcdonalds.at, Stand zum Abrufdatum. Werte pro Portion laut Hersteller.\n\n` +
      `## Gerichte\n\n${list
        .filter((f) => f.id.startsWith('dish-'))
        .map((f) => `- **${f.name}**: ${f.kcal} kcal/100 g, Portion ${f.portionG} g – ${SOURCES[f.src].name}${f.note ? ' – ' + f.note : ''}`)
        .join('\n')}\n`
  );
  log('\n' + stats);
  log(`\nFehlliste: ${new Set(missing).size} Punkte -> scripts/output/fehlliste.md`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
