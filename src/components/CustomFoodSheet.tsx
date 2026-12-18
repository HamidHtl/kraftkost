import { useState } from 'react';
import { db } from '../db';
import { invalidateFoods } from '../lib/foods';
import { Sheet, Seg, useToast } from './UI';
import { isoDate } from '../lib/date';
import type { Food } from '../types';

type Basis = '100g' | 'Stück';

const FIELDS: { key: keyof Food; label: string; unit: string; required?: boolean }[] = [
  { key: 'kcal', label: 'Kalorien', unit: 'kcal', required: true },
  { key: 'protein', label: 'Protein', unit: 'g', required: true },
  { key: 'carbs', label: 'Kohlenhydrate', unit: 'g', required: true },
  { key: 'sugar', label: 'davon Zucker', unit: 'g' },
  { key: 'fat', label: 'Fett', unit: 'g', required: true },
  { key: 'satFat', label: 'davon gesättigt', unit: 'g' },
  { key: 'fiber', label: 'Ballaststoffe', unit: 'g' },
  { key: 'salt', label: 'Salz', unit: 'g' }
];

export default function CustomFoodSheet({
  initial,
  onClose,
  onSaved
}: {
  initial?: Partial<Food>;
  onClose: () => void;
  onSaved: (f: Food) => void;
}) {
  const toast = useToast();
  const [name, setName] = useState(initial?.name ?? '');
  const [brand, setBrand] = useState(initial?.brand ?? '');
  const [basis, setBasis] = useState<Basis>(initial?.ref === 'Stück' ? 'Stück' : '100g');
  const [pieceG, setPieceG] = useState(initial?.portionG ? String(initial.portionG) : '');
  const [vals, setVals] = useState<Record<string, string>>(() => {
    const o: Record<string, string> = {};
    for (const f of FIELDS) {
      const v = initial?.[f.key];
      if (typeof v === 'number') o[f.key] = String(v).replace('.', ',');
    }
    return o;
  });

  const num = (s?: string) => {
    if (s == null || s.trim() === '') return null;
    const v = parseFloat(s.replace(',', '.'));
    return Number.isFinite(v) && v >= 0 ? v : NaN;
  };

  const save = async () => {
    if (!name.trim()) return toast('Bitte einen Namen eingeben');
    const n: Record<string, number | null> = {};
    for (const f of FIELDS) {
      const v = num(vals[f.key]);
      if (Number.isNaN(v)) return toast(`${f.label}: ungültige Zahl`);
      if (f.required && v == null) return toast(`${f.label} fehlt`);
      n[f.key] = v;
    }
    const pg = num(pieceG);
    if (Number.isNaN(pg)) return toast('Stückgewicht: ungültige Zahl');
    const food: Food = {
      id: initial?.id && initial.custom ? initial.id : 'custom-' + Date.now().toString(36),
      name: name.trim(),
      brand: brand.trim() || undefined,
      category: 'Eigene',
      ref: basis,
      refG: basis === '100g' ? 100 : pg ?? undefined,
      portionG: pg ?? undefined,
      portionLabel: pg || basis === 'Stück' ? '1 Stück' : undefined,
      kcal: n.kcal!,
      protein: n.protein,
      carbs: n.carbs,
      sugar: n.sugar,
      fat: n.fat,
      satFat: n.satFat,
      fiber: n.fiber,
      salt: n.salt,
      source: 'Eigene Angabe',
      fetched: isoDate(),
      approx: false,
      custom: 1,
      barcode: initial?.barcode
    };
    await db.foods.put(food);
    invalidateFoods();
    toast('Gespeichert');
    onSaved(food);
  };

  return (
    <Sheet title={initial?.custom ? 'Lebensmittel bearbeiten' : 'Eigenes Lebensmittel'} onClose={onClose}>
      <div className="col">
        <div className="field">
          <label htmlFor="cf-name">Name</label>
          <input id="cf-name" className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="z. B. Omas Topfenkuchen" />
        </div>
        <div className="field">
          <label htmlFor="cf-brand">Marke / Händler (optional)</label>
          <input id="cf-brand" className="input" value={brand} onChange={(e) => setBrand(e.target.value)} />
        </div>
        <div className="field">
          <label>Nährwerte pro</label>
          <Seg
            value={basis}
            options={[
              { value: '100g', label: '100 g' },
              { value: 'Stück', label: '1 Stück' }
            ]}
            onChange={setBasis}
          />
        </div>
        <div className="field">
          <label htmlFor="cf-piece">{basis === 'Stück' ? 'Gewicht eines Stücks in g (optional)' : 'Gewicht einer Portion/eines Stücks in g (optional)'}</label>
          <input id="cf-piece" className="input" inputMode="decimal" value={pieceG} onChange={(e) => setPieceG(e.target.value)} />
        </div>
        <div className="grid2">
          {FIELDS.map((f) => (
            <div className="field" key={f.key}>
              <label htmlFor={'cf-' + f.key}>
                {f.label} ({f.unit}){f.required ? '' : ''}
              </label>
              <input
                id={'cf-' + f.key}
                className="input"
                inputMode="decimal"
                value={vals[f.key] ?? ''}
                onChange={(e) => setVals((v) => ({ ...v, [f.key]: e.target.value }))}
              />
            </div>
          ))}
        </div>
        <button className="btn primary block" onClick={save} style={{ marginTop: 6 }}>
          Speichern
        </button>
      </div>
    </Sheet>
  );
}
