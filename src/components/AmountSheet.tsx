import { useEffect, useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db';
import { Sheet, Seg, Stepper } from './UI';
import FoodThumb from './FoodThumb';
import { findPhoto } from '../lib/online';
import { shrink } from './Photos';
import { invalidateFoods } from '../lib/foods';
import { IconStar, IconTrash } from './Icons';
import { amountLabel, fmt, nutrientsOf, portionGrams, portionName, refLabel } from '../lib/calc';
import { MEALS, type AmountUnit, type Food, type Meal } from '../types';

/** Menge wählen – zum Hinzufügen (mode "add") oder Bearbeiten (mode "edit") */
export default function AmountSheet({
  food,
  initial,
  meal: initialMeal,
  mode,
  onSave,
  onDelete,
  onClose
}: {
  food: Food;
  initial: { amount: number; unit: AmountUnit };
  meal: Meal;
  mode: 'add' | 'edit';
  onSave: (amount: number, unit: AmountUnit, meal: Meal) => void;
  onDelete?: () => void;
  onClose: () => void;
}) {
  const [amount, setAmount] = useState(initial.amount);
  const [unit, setUnit] = useState<AmountUnit>(initial.unit);
  const [meal, setMeal] = useState<Meal>(initialMeal);
  const isFav = useLiveQuery(async () => !!(await db.favorites.get(food.id)), [food.id]);

  // Eingebaute Markenprodukte haben kein Foto: einmalig online suchen und merken
  const [photo, setPhoto] = useState<string | undefined>(food.img);
  useEffect(() => {
    if (food.img || food.custom || food.imgTried || !(food.brand || food.store) || !navigator.onLine) return;
    const ctrl = new AbortController();
    findPhoto(food, ctrl.signal)
      .then(async (url) => {
        if (ctrl.signal.aborted) return;
        await db.foods.update(food.id, url ? { img: url } : { imgTried: 1 });
        if (url) {
          setPhoto(url);
          invalidateFoods();
        }
      })
      .catch(() => {
        /* offline oder gesperrt: beim nächsten Mal wieder versuchen */
      });
    return () => ctrl.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [food.id]);

  const own = useLiveQuery(async () => (await db.foodPhotos.get(food.id))?.data, [food.id]);
  const camRef = useRef<HTMLInputElement>(null);
  const galRef = useRef<HTMLInputElement>(null);
  const setOwn = async (files: FileList | null) => {
    const f = files?.[0];
    if (!f) return;
    try {
      await db.foodPhotos.put({ id: food.id, data: await shrink(f, 400) });
    } catch {
      /* Bild nicht lesbar */
    }
  };

  const pg = portionGrams(food);
  const hasPortion = food.ref === 'Stück' || food.ref === 'Portion' || !!pg;
  const gramsPossible = food.ref === '100g' || food.ref === '100ml' || !!pg;
  const unitG = food.ref === '100ml' ? 'ml' : 'g';

  const switchUnit = (u: AmountUnit) => {
    if (u === unit) return;
    if (u === 'g') setAmount(Math.round((pg ?? 100) * amount));
    else setAmount(pg ? Math.max(0.5, Math.round((amount / pg) * 2) / 2) : 1);
    setUnit(u);
  };

  const n = nutrientsOf(food, amount, unit);
  const ca = food.approx ? 'ca. ' : '';

  const toggleFav = async () => {
    if (isFav) await db.favorites.delete(food.id);
    else await db.favorites.put({ foodId: food.id, addedAt: Date.now() });
  };

  return (
    <Sheet
      title={
        <span>
          {food.name} {food.approx && <span className="tag warn">ca.</span>}
        </span>
      }
      onClose={onClose}
    >
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8, marginBottom: 12 }}>
        <FoodThumb food={food} img={photo} large />
        <div className="row" style={{ gap: 6 }}>
          <button className="btn sm" onClick={() => camRef.current?.click()}>
            Eigenes Foto
          </button>
          <button className="btn sm" onClick={() => galRef.current?.click()}>
            Aus Galerie
          </button>
          {own && (
            <button className="btn sm" onClick={() => db.foodPhotos.delete(food.id)}>
              Entfernen
            </button>
          )}
        </div>
        <input ref={camRef} type="file" accept="image/*" capture="environment" hidden onChange={(e) => (setOwn(e.target.files), (e.target.value = ''))} />
        <input ref={galRef} type="file" accept="image/*" hidden onChange={(e) => (setOwn(e.target.files), (e.target.value = ''))} />
      </div>
      <div className="row" style={{ marginTop: -6, marginBottom: 12 }}>
        <span className="muted small grow">
          {[food.store, food.brand !== food.store ? food.brand : null, refLabel(food)].filter(Boolean).join(' · ')}
        </span>
        <button className="icon-btn" onClick={toggleFav} aria-label={isFav ? 'Aus Favoriten entfernen' : 'Zu Favoriten'} aria-pressed={isFav}>
          <IconStar filled={isFav} style={{ color: isFav ? 'var(--accent)' : 'var(--muted)' }} />
        </button>
      </div>

      {hasPortion && gramsPossible && (
        <div style={{ marginBottom: 12 }}>
          <Seg
            value={unit}
            options={[
              { value: 'portion', label: capital(portionName(food)) },
              { value: 'g', label: unitG === 'ml' ? 'Milliliter' : 'Gramm' }
            ]}
            onChange={switchUnit}
          />
        </div>
      )}

      <div className="card" style={{ padding: '10px 12px' }}>
        <div className="row between">
          <div className="col" style={{ gap: 2 }}>
            <span className="muted small">Menge</span>
            <span className="small">{amountLabel(food, amount, unit)}</span>
          </div>
          <Stepper
            value={amount}
            step={unit === 'g' ? (amount >= 100 ? 10 : 5) : 0.5}
            min={unit === 'g' ? 1 : 0.5}
            max={unit === 'g' ? 5000 : 50}
            decimals={unit === 'g' ? 0 : 1}
            onChange={setAmount}
          />
        </div>
        {unit === 'g' && (
          <div className="chips" style={{ marginTop: 10 }}>
            {[50, 100, 150, 200, 250].map((g) => (
              <button key={g} className={'chip' + (amount === g ? ' on' : '')} onClick={() => setAmount(g)}>
                {g} {unitG}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="card" style={{ marginTop: 12 }}>
        <div className="row between" style={{ marginBottom: 12 }}>
          <span className="stat">
            <span className="v" style={{ color: 'var(--accent)' }}>
              {ca}
              {fmt(n.kcal)}
            </span>
            <span className="l">kcal</span>
          </span>
          <Macro label="Protein" v={n.protein} color="var(--protein)" ca={ca} />
          <Macro label="Kohlenh." v={n.carbs} color="var(--carbs)" ca={ca} />
          <Macro label="Fett" v={n.fat} color="var(--fat)" ca={ca} />
        </div>
        <table className="nt">
          <tbody>
            <tr><td>Fett</td><td>{nv(food.fat, n.fat)}</td></tr>
            <tr className="sub"><td>davon gesättigt</td><td>{nv(food.satFat, (food.satFat ?? 0) * (n.fat && food.fat ? n.fat / food.fat : 0))}</td></tr>
            <tr><td>Kohlenhydrate</td><td>{nv(food.carbs, n.carbs)}</td></tr>
            <tr className="sub"><td>davon Zucker</td><td>{nv(food.sugar, n.sugar)}</td></tr>
            <tr><td>Ballaststoffe</td><td>{nv(food.fiber, n.fiber)}</td></tr>
            <tr><td>Eiweiß</td><td>{nv(food.protein, n.protein)}</td></tr>
            <tr><td>Salz</td><td>{nv(food.salt, n.salt, 2)}</td></tr>
          </tbody>
        </table>
      </div>

      {mode === 'add' && (
        <>
          <h2 style={{ marginTop: 16 }}>Mahlzeit</h2>
          <div className="chips">
            {MEALS.map((m) => (
              <button key={m.id} className={'chip' + (meal === m.id ? ' on' : '')} onClick={() => setMeal(m.id)}>
                {m.label}
              </button>
            ))}
          </div>
        </>
      )}

      <p className="muted tiny" style={{ margin: '14px 4px' }}>
        Quelle: {food.source}
        {food.fetched ? ` · abgerufen ${new Date(food.fetched).toLocaleDateString('de-AT')}` : ''}
        {food.note ? ` · ${food.note}` : ''}
      </p>

      <div className="row" style={{ gap: 10 }}>
        {onDelete && (
          <button className="btn danger" onClick={onDelete} aria-label="Eintrag löschen">
            <IconTrash size={20} />
          </button>
        )}
        <button className="btn primary grow" onClick={() => onSave(amount, unit, meal)} disabled={!(amount > 0)}>
          {mode === 'add' ? 'Hinzufügen' : 'Speichern'}
        </button>
      </div>
    </Sheet>
  );
}

function Macro({ label, v, color, ca }: { label: string; v: number; color: string; ca: string }) {
  return (
    <span className="stat" style={{ alignItems: 'flex-start' }}>
      <span className="v" style={{ fontSize: 18, color }}>
        {ca}
        {fmt(v, v < 10 ? 1 : 0)} g
      </span>
      <span className="l">{label}</span>
    </span>
  );
}

function nv(raw: number | null, v: number, d = 1) {
  return raw == null ? '–' : `${fmt(v, d)} g`;
}
function capital(s: string) {
  return s.charAt(0).toUpperCase() + s.slice(1);
}
