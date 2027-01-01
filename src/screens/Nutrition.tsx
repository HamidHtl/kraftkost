import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db';
import { useSettings } from '../lib/useSettings';
import { addDays, dayLabel, isoDate, longDate } from '../lib/date';
import { amountLabel, factor, fmt, nutrientsOf, sum } from '../lib/calc';
import { invalidateFoods } from '../lib/foods';
import Ring from '../components/Ring';
import { Bar, Sheet, useToast } from '../components/UI';
import { IconDrop, IconLeft, IconMinus, IconPlus, IconRight } from '../components/Icons';
import AmountSheet from '../components/AmountSheet';
import AddFood from './AddFood';
import { MEALS, type Entry, type Food, type Meal } from '../types';

export default function Nutrition() {
  const [date, setDate] = useState(isoDate());
  const [s] = useSettings();
  const toast = useToast();
  const [adding, setAdding] = useState<Meal | null>(null);
  const [openMeal, setOpenMeal] = useState<Meal | null>(null);
  const [editing, setEditing] = useState<Entry | null>(null);
  const [mealName, setMealName] = useState<string | null>(null);

  const entries = useLiveQuery(() => db.entries.where('date').equals(date).sortBy('createdAt'), [date]) ?? [];
  const water = useLiveQuery(() => db.water.get(date), [date]);
  const glasses = water?.glasses ?? 0;

  if (!s) return <div className="screen" />;
  const g = s.goals;
  const t = sum(entries);
  const isToday = date === isoDate();

  const setWater = (n: number) => db.water.put({ date, glasses: Math.max(0, n) });

  const removeEntry = async (e: Entry) => {
    await db.entries.delete(e.id!);
    setEditing(null);
    toast(`${e.food.name} gelöscht`);
  };

  /** Die Einträge einer Mahlzeit als ein eigenes Lebensmittel („1 Portion“) speichern */
  const saveAsMeal = async () => {
    const list = entries.filter((e) => e.meal === openMeal);
    const name = mealName?.trim();
    if (!name || !list.length) return;
    const n = sum(list);
    const satFat = list.reduce((a, e) => a + (e.food.satFat ?? 0) * factor(e.food, e.amount, e.unit), 0);
    const food: Food = {
      id: 'custom-' + Date.now().toString(36),
      name,
      category: 'Meine Mahlzeiten',
      ref: 'Portion',
      portionLabel: '1 Portion',
      kcal: Math.round(n.kcal),
      protein: Math.round(n.protein * 10) / 10,
      carbs: Math.round(n.carbs * 10) / 10,
      sugar: Math.round(n.sugar * 10) / 10,
      fat: Math.round(n.fat * 10) / 10,
      satFat: Math.round(satFat * 10) / 10,
      fiber: Math.round(n.fiber * 10) / 10,
      salt: Math.round(n.salt * 100) / 100,
      source: 'Eigene Mahlzeit',
      fetched: isoDate(),
      approx: list.some((e) => e.food.approx),
      custom: 1,
      note: 'Enthält: ' + list.map((e) => `${e.food.name} (${amountLabel(e.food, e.amount, e.unit)})`).join(', ')
    };
    await db.foods.put(food);
    invalidateFoods();
    setMealName(null);
    toast(`„${name}“ gespeichert. Du findest es in der Suche.`);
  };

  return (
    <div className="screen">
      {/* Datum */}
      <div className="head">
        <button className="icon-btn filled" onClick={() => setDate(addDays(date, -1))} aria-label="Vorheriger Tag">
          <IconLeft />
        </button>
        <label className="grow center" style={{ position: 'relative', cursor: 'pointer' }}>
          <span style={{ fontSize: 22, fontWeight: 700 }}>{dayLabel(date)}</span>
          <br />
          <span className="muted small">{longDate(date)}</span>
          <input
            type="date"
            value={date}
            onChange={(e) => e.target.value && setDate(e.target.value)}
            aria-label="Datum wählen"
            style={{ position: 'absolute', inset: 0, opacity: 0, width: '100%' }}
          />
        </label>
        <button className="icon-btn filled" onClick={() => setDate(addDays(date, 1))} aria-label="Nächster Tag">
          <IconRight />
        </button>
      </div>
      {!isToday && (
        <div className="center" style={{ marginTop: -4, marginBottom: 8 }}>
          <button className="chip" onClick={() => setDate(isoDate())}>
            Zu heute
          </button>
        </div>
      )}

      {/* Kalorienring */}
      <div className="card row" style={{ gap: 18 }}>
        <Ring value={t.kcal} max={g.kcal} />
        <div className="col grow" style={{ gap: 14 }}>
          <div className="stat">
            <span className="v">{fmt(t.kcal)}</span>
            <span className="l">Gegessen</span>
          </div>
          <div className="stat">
            <span className="v">{fmt(g.kcal)}</span>
            <span className="l">Tagesziel</span>
          </div>
        </div>
      </div>

      {/* Makros */}
      <div className="card">
        <MacroBar label="Protein" v={t.protein} goal={g.protein} color="var(--protein)" />
        <MacroBar label="Kohlenhydrate" v={t.carbs} goal={g.carbs} color="var(--carbs)" />
        <MacroBar label="Fett" v={t.fat} goal={g.fat} color="var(--fat)" />
        <div className="row between small" style={{ marginTop: 4, color: 'var(--muted)' }}>
          <span style={{ color: t.sugar > g.sugar ? 'var(--warn)' : undefined }}>
            Zucker {fmt(t.sugar)}/{fmt(g.sugar)} g
          </span>
          <span>
            Ballastst. {fmt(t.fiber)}/{fmt(g.fiber)} g
          </span>
          <span style={{ color: t.salt > g.salt ? 'var(--warn)' : undefined }}>
            Salz {fmt(t.salt, 1)}/{fmt(g.salt, 1)} g
          </span>
        </div>
      </div>

      {/* Mahlzeiten */}
      <h2>Mahlzeiten</h2>
      <div className="card tight">
        {MEALS.map((m) => {
          const list = entries.filter((e) => e.meal === m.id);
          const kcal = sum(list).kcal;
          return (
            <div className="list-row" key={m.id} style={{ paddingRight: 8 }}>
              <button className="grow" style={{ textAlign: 'left', minHeight: 44 }} onClick={() => (list.length ? setOpenMeal(m.id) : setAdding(m.id))}>
                <div className="row between">
                  <span className="title">{m.label}</span>
                  <span className="small" style={{ fontWeight: 600, fontVariantNumeric: 'tabular-nums' }}>
                    {list.length ? `${fmt(kcal)} kcal` : ''}
                  </span>
                </div>
                <div className="meta ellipsis" style={{ maxWidth: 250 }}>
                  {list.length ? list.map((e) => e.food.name).join(', ') : 'Noch nichts eingetragen'}
                </div>
              </button>
              <button className="icon-btn accent" onClick={() => setAdding(m.id)} aria-label={`Zu ${m.label} hinzufügen`} style={{ marginLeft: 8 }}>
                <IconPlus size={22} />
              </button>
            </div>
          );
        })}
      </div>

      {/* Wasser */}
      <h2>Wasser</h2>
      <div className="card">
        <div className="row">
          <button className="icon-btn filled" onClick={() => setWater(glasses - 1)} aria-label="Ein Glas weniger" disabled={glasses === 0}>
            <IconMinus size={20} />
          </button>
          <div className="grow center">
            <div style={{ fontSize: 22, fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>
              {glasses} / {g.water} <span className="muted small">Gläser</span>
            </div>
            <div className="muted small">{fmt(glasses * 0.25, 2)} l von {fmt(g.water * 0.25, 2)} l</div>
          </div>
          <button className="icon-btn accent" onClick={() => setWater(glasses + 1)} aria-label="Ein Glas mehr">
            <IconPlus size={22} />
          </button>
        </div>
        <div className="row" style={{ justifyContent: 'center', gap: 4, marginTop: 12, flexWrap: 'wrap' }}>
          {Array.from({ length: Math.max(g.water, glasses) }, (_, i) => (
            <button key={i} className="icon-btn" style={{ width: 34, height: 44, flexBasis: 34 }} onClick={() => setWater(i + 1 === glasses ? i : i + 1)} aria-label={`${i + 1} Gläser`}>
              <IconDrop size={24} style={{ color: i < glasses ? 'var(--protein)' : 'var(--line)' }} fill={i < glasses ? 'var(--protein)' : 'none'} />
            </button>
          ))}
        </div>
      </div>

      {/* Mahlzeit-Details */}
      {openMeal && (
        <Sheet title={MEALS.find((m) => m.id === openMeal)!.label} onClose={() => setOpenMeal(null)}>
          <div className="card tight">
            {entries
              .filter((e) => e.meal === openMeal)
              .map((e) => {
                const n = nutrientsOf(e.food, e.amount, e.unit);
                return (
                  <button className="list-row" key={e.id} onClick={() => setEditing(e)}>
                    <div className="grow">
                      <div className="title">{e.food.name}</div>
                      <div className="meta">{amountLabel(e.food, e.amount, e.unit)}</div>
                    </div>
                    <div style={{ textAlign: 'right' }}>
                      <div style={{ fontWeight: 650 }}>
                        {e.food.approx ? 'ca. ' : ''}
                        {fmt(n.kcal)} kcal
                      </div>
                      <div className="meta" style={{ color: 'var(--protein)' }}>
                        {fmt(n.protein)} g P
                      </div>
                    </div>
                  </button>
                );
              })}
            {!entries.some((e) => e.meal === openMeal) && <div className="empty">Keine Einträge</div>}
          </div>
          <p className="muted small center">Eintrag antippen zum Ändern oder Löschen</p>
          {entries.some((e) => e.meal === openMeal) && (
            <button className="btn block" style={{ marginBottom: 10 }} onClick={() => setMealName(MEALS.find((m) => m.id === openMeal)!.label)}>
              Als Mahlzeit speichern
            </button>
          )}
          <button
            className="btn primary block"
            onClick={() => {
              const m = openMeal;
              setOpenMeal(null);
              setAdding(m);
            }}
          >
            <IconPlus size={20} /> Hinzufügen
          </button>
        </Sheet>
      )}

      {mealName != null && (
        <Sheet title="Als Mahlzeit speichern" onClose={() => setMealName(null)}>
          <input className="input" value={mealName} onChange={(e) => setMealName(e.target.value)} aria-label="Name der Mahlzeit" placeholder="Name, z. B. Mein Frühstück" />
          <p className="muted small">
            Alle Einträge dieser Mahlzeit werden zu einem Lebensmittel („1 Portion“) mit den Summenwerten. Du findest es danach in der Suche. Tipp: Für ein Rezept trägst du die Zutaten einmal ein und speicherst sie hier.
          </p>
          <button className="btn primary block" onClick={saveAsMeal} disabled={!mealName.trim()}>
            Speichern
          </button>
        </Sheet>
      )}

      {editing && (
        <AmountSheet
          food={editing.food}
          initial={{ amount: editing.amount, unit: editing.unit }}
          meal={editing.meal}
          mode="edit"
          onSave={async (amount, unit) => {
            await db.entries.update(editing.id!, { amount, unit });
            setEditing(null);
          }}
          onDelete={() => removeEntry(editing)}
          onClose={() => setEditing(null)}
        />
      )}

      {adding && <AddFood date={date} meal={adding} onClose={() => setAdding(null)} />}
    </div>
  );
}

function MacroBar({ label, v, goal, color }: { label: string; v: number; goal: number; color: string }) {
  return (
    <div style={{ marginBottom: 12 }}>
      <div className="row between small" style={{ marginBottom: 6 }}>
        <span className="row" style={{ gap: 8 }}>
          <span className="dot" style={{ background: color }} />
          {label}
        </span>
        <span style={{ fontVariantNumeric: 'tabular-nums' }}>
          <b>{fmt(v)}</b> <span className="muted">/ {fmt(goal)} g</span>
        </span>
      </div>
      <Bar value={v} max={goal} color={color} />
    </div>
  );
}
