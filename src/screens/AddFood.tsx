import { useDeferredValue, useEffect, useMemo, useRef, useState, lazy, Suspense } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db';
import { getIndex, onFoodsChanged, search, ensureFoodDb, invalidateFoods } from '../lib/foods';
import { lookupBarcode, searchOnline } from '../lib/online';
import { defaultAmount, fmt, listKcal, refLabel } from '../lib/calc';
import { useBackClose, useToast } from '../components/UI';
import { IconBack, IconBarcode, IconClose, IconPlus, IconSearch, IconStar, IconClock, IconEdit } from '../components/Icons';
import AmountSheet from '../components/AmountSheet';
import FoodThumb from '../components/FoodThumb';
import CustomFoodSheet from '../components/CustomFoodSheet';
import { MEALS, type AmountUnit, type Food, type Meal } from '../types';

const Scanner = lazy(() => import('../components/Scanner'));

const FILTERS = [
  { value: 'all', label: 'Alle' },
  { value: 'Billa', label: 'Billa' },
  { value: 'Spar', label: 'Spar' },
  { value: 'Hofer', label: 'Hofer' },
  { value: "McDonald's", label: "McDonald's" },
  { value: 'Gerichte', label: 'Gerichte' }
];

export default function AddFood({ date, meal, onClose }: { date: string; meal: Meal; onClose: () => void }) {
  useBackClose(onClose);
  const toast = useToast();
  const [q, setQ] = useState('');
  const dq = useDeferredValue(q);
  const [filter, setFilter] = useState('all');
  const [idx, setIdx] = useState<Awaited<ReturnType<typeof getIndex>> | null>(null);
  const [picked, setPicked] = useState<Food | null>(null);
  const [custom, setCustom] = useState<Partial<Food> | null>(null);
  const [scan, setScan] = useState(false);
  const [online, setOnline] = useState<{ q: string; foods: Food[]; loading: boolean; failed: boolean }>({
    q: '',
    foods: [],
    loading: false,
    failed: false
  });
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let alive = true;
    const load = () => getIndex().then((i) => alive && setIdx(i));
    load();
    ensureFoodDb().then(load).catch(() => {});
    const off = onFoodsChanged(load);
    return () => {
      alive = false;
      off();
    };
  }, []);

  const favorites = useLiveQuery(async () => {
    const favs = await db.favorites.orderBy('addedAt').reverse().toArray();
    const foods = await db.foods.bulkGet(favs.map((f) => f.foodId));
    return foods.filter(Boolean) as Food[];
  }, []);

  const recent = useLiveQuery(async () => {
    const list = await db.entries.orderBy('createdAt').reverse().limit(200).toArray();
    const seen = new Set<string>();
    const out: Food[] = [];
    for (const e of list) {
      if (seen.has(e.foodId)) continue;
      seen.add(e.foodId);
      out.push(e.food);
      if (out.length >= 15) break;
    }
    return out;
  }, []);

  const boost = useMemo(() => {
    const m = new Map<string, number>();
    recent?.forEach((f, i) => m.set(f.id, 4 - i * 0.1));
    favorites?.forEach((f) => m.set(f.id, (m.get(f.id) ?? 0) + 4));
    return m;
  }, [recent, favorites]);

  const results = useMemo(() => {
    if (!idx) return [];
    if (!dq.trim() && filter === 'all') return [];
    return search(idx, dq, { store: filter, boost, limit: 80 });
  }, [idx, dq, filter, boost]);

  // Europaweite Suche (Open Food Facts), sobald man mindestens 3 Zeichen tippt
  useEffect(() => {
    const term = dq.trim();
    if (filter !== 'all' || term.length < 3 || !navigator.onLine) {
      setOnline({ q: '', foods: [], loading: false, failed: false });
      return;
    }
    const ctrl = new AbortController();
    setOnline((o) => ({ ...o, q: term, loading: true, failed: false }));
    const timer = window.setTimeout(async () => {
      try {
        const foods = /^\d{8,14}$/.test(term)
          ? [await lookupBarcode(term, ctrl.signal)].filter(Boolean) as Food[]
          : await searchOnline(term, ctrl.signal);
        setOnline({ q: term, foods, loading: false, failed: false });
      } catch {
        if (!ctrl.signal.aborted) setOnline({ q: term, foods: [], loading: false, failed: true });
      }
    }, 450);
    return () => {
      window.clearTimeout(timer);
      ctrl.abort();
    };
  }, [dq, filter]);

  // Online gefundene Produkte beim Auswählen lokal speichern (dann auch offline auffindbar)
  const pick = async (f: Food) => {
    if (f.cached) {
      await db.foods.put(f);
      invalidateFoods();
    }
    setPicked(f);
  };

  const onlineFoods = useMemo(() => {
    if (online.q !== dq.trim()) return [];
    const have = new Set(results.map((f) => f.id));
    const codes = new Set(results.map((f) => f.barcode).filter(Boolean));
    return online.foods.filter((f) => !have.has(f.id) && !(f.barcode && codes.has(f.barcode)));
  }, [online, results, dq]);

  const add = async (food: Food, amount: number, unit: AmountUnit, m: Meal) => {
    await db.entries.add({ date, meal: m, foodId: food.id, food, amount, unit, createdAt: Date.now() });
    setPicked(null);
    toast(`${food.name} → ${MEALS.find((x) => x.id === m)!.label}`);
  };

  const mealLabel = MEALS.find((m) => m.id === meal)!.label;
  const showHome = !dq.trim() && filter === 'all';

  return (
    <div className="layer">
      <div className="layer-inner">
        <div className="sticky-top">
          <div className="head" style={{ marginBottom: 4 }}>
            <button className="icon-btn" onClick={onClose} aria-label="Zurück">
              <IconBack />
            </button>
            <h1 style={{ fontSize: 20 }}>{mealLabel} hinzufügen</h1>
            <button className="icon-btn filled" onClick={() => setScan(true)} aria-label="Barcode scannen">
              <IconBarcode size={20} />
            </button>
          </div>
          <div style={{ position: 'relative' }}>
            <span style={{ position: 'absolute', left: 14, top: 15, color: 'var(--muted)' }}>
              <IconSearch size={22} />
            </span>
            <input
              ref={inputRef}
              className="input"
              style={{ paddingLeft: 46, paddingRight: 46, borderRadius: 999 }}
              placeholder="Suchen, z. B. Semmel, Red Bull, Skyr"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              autoFocus
              enterKeyHint="search"
              aria-label="Lebensmittel suchen"
            />
            {q && (
              <button className="icon-btn" style={{ position: 'absolute', right: 4, top: 4 }} onClick={() => (setQ(''), inputRef.current?.focus())} aria-label="Suche leeren">
                <IconClose size={20} />
              </button>
            )}
          </div>
          <div className="chips scroll" style={{ marginTop: 10 }}>
            {FILTERS.map((f) => (
              <button key={f.value} className={'chip' + (filter === f.value ? ' on' : '')} onClick={() => setFilter(f.value)}>
                {f.label}
              </button>
            ))}
          </div>
        </div>

        {!idx && <div className="empty">Datenbank wird geladen …</div>}
        {idx && idx.length === 0 && <div className="empty">Die Lebensmitteldatenbank ist noch leer. Öffne die App einmal mit Internet.</div>}

        {showHome && (
          <>
            <button className="btn block" style={{ marginTop: 8 }} onClick={() => setCustom({})}>
              <IconPlus size={20} /> Eigenes Lebensmittel anlegen
            </button>
            {!!favorites?.length && (
              <>
                <h2 className="row" style={{ gap: 6 }}>
                  <IconStar size={18} /> Favoriten
                </h2>
                <FoodList foods={favorites} onPick={setPicked} onQuick={(f) => setPicked(f)} />
              </>
            )}
            <h2 className="row" style={{ gap: 6 }}>
              <IconClock size={18} /> Zuletzt verwendet
            </h2>
            {recent?.length ? (
              <FoodList foods={recent} onPick={setPicked} onQuick={(f) => setPicked(f)} />
            ) : (
              <div className="empty">Noch nichts eingetragen. Suche oben nach einem Lebensmittel.</div>
            )}
          </>
        )}

        {!showHome && idx && (
          <>
            {results.length > 0 && (
              <div style={{ marginTop: 8 }}>
                <FoodList foods={results} onPick={pick} onQuick={pick} />
              </div>
            )}
            {filter === 'all' && dq.trim().length >= 3 && (
              <>
                {onlineFoods.length > 0 && (
                  <>
                    <h2 style={{ marginTop: 16 }}>Weitere Produkte aus Europa</h2>
                    <FoodList foods={onlineFoods} onPick={pick} onQuick={pick} />
                  </>
                )}
                {online.loading && <div className="empty">Suche in ganz Europa …</div>}
                {!online.loading && online.failed && (
                  <div className="info" style={{ marginTop: 12 }}>
                    Die Online-Suche antwortet gerade nicht. Versuche es gleich noch einmal.
                  </div>
                )}
                {!navigator.onLine && (
                  <div className="info" style={{ marginTop: 12 }}>
                    Offline – es wird nur die eingebaute Liste und alles bereits Gespeicherte durchsucht.
                  </div>
                )}
              </>
            )}
            {!results.length && !onlineFoods.length && !online.loading && (
              <div className="empty">
                Nichts gefunden für „{dq}“.
                <br />
                <button className="btn sm" style={{ marginTop: 14 }} onClick={() => setCustom({ name: dq })}>
                  <IconPlus size={18} /> Als eigenes Lebensmittel anlegen
                </button>
              </div>
            )}
          </>
        )}
      </div>

      {picked && (
        <AmountSheet
          food={picked}
          initial={defaultAmount(picked)}
          meal={meal}
          mode="add"
          onSave={(a, u, m) => add(picked, a, u, m)}
          onClose={() => setPicked(null)}
        />
      )}
      {custom && (
        <CustomFoodSheet
          initial={custom}
          onClose={() => setCustom(null)}
          onSaved={(f) => {
            setCustom(null);
            setPicked(f);
          }}
        />
      )}
      {scan && (
        <Suspense fallback={null}>
          <Scanner
            onClose={() => setScan(false)}
            onFound={(food) => {
              setScan(false);
              setPicked(food);
            }}
            onUnknown={(code) => {
              setScan(false);
              setCustom({ barcode: code });
              toast('Produkt unbekannt – bitte Werte von der Packung eintragen');
            }}
          />
        </Suspense>
      )}
    </div>
  );
}

function Nut({ k, v, text, color, big }: { k: string; v?: number | null; text?: string; color: string; big?: boolean }) {
  const val = text ?? (v == null ? '–' : `${fmt(v, v < 10 ? 1 : 0)} g`);
  return (
    <span className="nc">
      <b style={{ color, fontSize: big ? 16 : 14 }}>{val}</b>
      <span className="k">{k}</span>
    </span>
  );
}

function FoodList({ foods, onPick, onQuick }: { foods: Food[]; onPick: (f: Food) => void; onQuick: (f: Food) => void }) {
  return (
    <div className="card tight">
      {foods.map((f) => {
        const n = listKcal(f);
        const ca = f.approx ? 'ca. ' : '';
        return (
          <div className="list-row" key={f.id} style={{ paddingRight: 8 }}>
            <button className="grow" style={{ textAlign: 'left', minHeight: 44 }} onClick={() => onPick(f)}>
              <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
                <FoodThumb food={f} />
                <div className="grow">
                <div className="title" style={{ lineHeight: 1.3 }}>
                  {f.name}
                  {f.custom && (
                    <>
                      {' '}
                      <IconEdit size={14} style={{ color: 'var(--muted)', verticalAlign: -2 }} />
                    </>
                  )}
                </div>
                <div className="meta" style={{ marginTop: 3, display: 'flex', flexWrap: 'wrap', gap: '4px 8px', alignItems: 'center' }}>
                  {f.store && <span className="tag">{f.store}</span>}
                  {!f.store && f.brand && <span className="tag">{f.brand}</span>}
                  {f.category === 'Gerichte' && <span className="tag">Gericht</span>}
                  <span>{refLabel(f)}</span>
                </div>
                </div>
              </div>
              <div className="nut4">
                <Nut k="kcal" text={`${ca}${fmt(n.kcal)}`} color="var(--text)" big />
                <Nut k="Protein" v={f.protein == null ? null : n.protein} color="var(--protein)" />
                <Nut k="Kohlenh." v={f.carbs == null ? null : n.carbs} color="var(--carbs)" />
                <Nut k="Fett" v={f.fat == null ? null : n.fat} color="var(--fat)" />
                <Nut k="Zucker" v={f.sugar == null ? null : n.sugar} color="var(--muted)" />
              </div>
            </button>
            <button className="icon-btn accent" onClick={() => onQuick(f)} aria-label={`${f.name} hinzufügen`}>
              <IconPlus size={22} />
            </button>
          </div>
        );
      })}
    </div>
  );
}
