import { useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db';
import { useSettings } from '../lib/useSettings';
import { addDays, isoDate } from '../lib/date';
import { applyWeight, fmt, planOf } from '../lib/calc';
import { buildDays, fmtDuration, STATUS_LABEL, WEEKDAYS, weekStart, type Day, type DayStatus } from '../lib/stats';
import { Bar, Seg, Sheet, useToast } from '../components/UI';
import { IconLeft, IconRight } from '../components/Icons';
import Photos from '../components/Photos';

type Mode = 'week' | 'month' | 'year';

const short = (iso: string) => {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('de-AT', { day: 'numeric', month: 'short' });
};

function rangeOf(mode: Mode, offset: number, today: string) {
  if (mode === 'week') {
    const from = addDays(weekStart(today), offset * 7);
    const to = addDays(from, 6);
    return { from, to, label: `${short(from)} – ${short(to)}` };
  }
  const [y, m] = today.split('-').map(Number);
  if (mode === 'month') {
    const first = new Date(y, m - 1 + offset, 1);
    const last = new Date(y, m + offset, 0);
    return { from: isoDate(first), to: isoDate(last), label: first.toLocaleDateString('de-AT', { month: 'long', year: 'numeric' }) };
  }
  const yy = y + offset;
  return { from: `${yy}-01-01`, to: `${yy}-12-31`, label: String(yy) };
}

const Check = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M5 12l5 5 9-10" />
  </svg>
);

export default function Stats() {
  const [s, saveS] = useSettings();
  const toast = useToast();
  const [mode, setMode] = useState<Mode>('week');
  const [offset, setOffset] = useState(0);
  const [weightOpen, setWeightOpen] = useState(false);
  const [kg, setKg] = useState('');
  const today = isoDate();
  const r = rangeOf(mode, offset, today);

  const entries = useLiveQuery(() => db.entries.where('date').between(r.from, r.to, true, true).toArray(), [r.from, r.to]);
  const workouts = useLiveQuery(() => db.workouts.where('date').between(r.from, r.to, true, true).toArray(), [r.from, r.to]);
  const weights = useLiveQuery(() => db.weights.where('date').between(r.from, r.to, true, true).sortBy('date'), [r.from, r.to]);
  const lastWeight = useLiveQuery(() => db.weights.orderBy('date').last(), []);
  const recent = useLiveQuery(() => db.weights.where('date').aboveOrEqual(addDays(isoDate(), -28)).sortBy('date'), []);

  const goal = s?.goals.kcal ?? 0;
  const days = useMemo(() => buildDays(entries ?? [], r.from, r.to, goal, today), [entries, r.from, r.to, goal, today]);
  if (!s) return <div className="screen" />;

  const tracked = days.filter((d) => d.tracked);
  const count = (st: DayStatus) => days.filter((d) => d.status === st).length;
  const nE = count('e');
  const avg = (k: 'kcal' | 'protein' | 'carbs' | 'fat') => (tracked.length ? tracked.reduce((a, d) => a + d[k], 0) / tracked.length : 0);
  const done = (workouts ?? []).filter((w) => w.finishedAt);
  const totalMs = done.reduce((a, w) => a + (w.finishedAt! - w.startedAt), 0);
  const wList = weights ?? [];
  const wDelta = wList.length > 1 ? wList[wList.length - 1].kg - wList[0].kg : null;

  const change = (n: number) => setOffset(offset + n);
  const switchMode = (m: Mode) => (setMode(m), setOffset(0));

  const saveWeight = async () => {
    const v = parseFloat(kg.replace(',', '.'));
    if (!(v > 20 && v < 400)) return toast('Bitte ein gültiges Gewicht eintragen');
    const kgR = Math.round(v * 10) / 10;
    await db.weights.put({ date: today, kg: kgR });
    const { next, reached } = applyWeight(s, kgR);
    await saveS(next);
    setWeightOpen(false);
    toast(reached ? 'Zielgewicht erreicht! Die Kalorien sind jetzt auf Halten gestellt.' : 'Gewicht gespeichert, Kalorienziel aktualisiert');
  };

  // Vergleich: tatsächliche Gewichtsveränderung der letzten 4 Wochen mit dem Plan
  const paceHint = (() => {
    const rw = recent ?? [];
    if (s.profile.goal === 'keep' || rw.length < 2) return null;
    const days = (new Date(rw[rw.length - 1].date).getTime() - new Date(rw[0].date).getTime()) / 86400000;
    if (days < 10) return null;
    const actual = ((rw[rw.length - 1].kg - rw[0].kg) / days) * 7;
    const plan = planOf(s.profile).pace * (s.profile.goal === 'lose' ? -1 : 1);
    const diff = actual - plan;
    const a = `${actual > 0 ? '+' : actual < 0 ? '−' : '±'}${fmt(Math.abs(actual), 2)} kg pro Woche`;
    if (Math.abs(diff) <= 0.15) return `Im Plan: ${a}.`;
    const slow = s.profile.goal === 'lose' ? diff > 0 : diff < 0;
    return slow
      ? `Langsamer als geplant (${a}). Prüfe, ob du alles einträgst, oder wähle in „Ziele“ ein schnelleres Tempo.`
      : `Schneller als geplant (${a}). Iss etwas mehr oder wähle in „Ziele“ ein langsameres Tempo.`;
  })();

  const weightRow = (
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, paddingTop: 12, borderTop: '1px solid var(--line)' }}>
      <div>
        <div style={{ fontWeight: 600 }}>Gewicht</div>
        <div className="muted small">
          {wList.length
            ? `${fmt(wList[wList.length - 1].kg, 1)} kg${wDelta != null ? ` · ${wDelta > 0 ? '+' : wDelta < 0 ? '−' : '±'}${fmt(Math.abs(wDelta), 1)} kg` : ''}`
            : 'Noch nichts eingetragen'}
        </div>
        {s.profile.goal !== 'keep' && s.profile.targetWeight != null && (
          <div className="muted small">
            Ziel {fmt(s.profile.targetWeight, 1)} kg · noch {fmt(Math.abs(s.profile.weight - s.profile.targetWeight), 1)} kg
          </div>
        )}
        {paceHint && <div className="small" style={{ marginTop: 4, maxWidth: 260 }}>{paceHint}</div>}
      </div>
      <button className="btn sm" onClick={() => (setKg(String(lastWeight?.kg ?? s.profile.weight).replace('.', ',')), setWeightOpen(true))}>
        Eintragen
      </button>
    </div>
  );

  const spark =
    wList.length > 1 ? (() => {
      const W = 318, H = 64;
      const vals = wList.map((w) => w.kg);
      const lo = Math.min(...vals) - 0.2, hi = Math.max(...vals) + 0.2;
      const xs = vals.map((_, i) => (i * W) / (vals.length - 1));
      const ys = vals.map((v) => H - ((v - lo) / (hi - lo)) * (H - 12) - 6);
      return (
        <svg viewBox={`0 0 ${W} ${H}`} width="100%" height={H} role="img" aria-label="Gewichtsverlauf" style={{ display: 'block', overflow: 'visible' }}>
          <polyline points={xs.map((x, i) => `${x.toFixed(1)},${ys[i].toFixed(1)}`).join(' ')} fill="none" stroke="var(--accent)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
          {vals.length <= 40 && xs.map((x, i) => <circle key={i} cx={x} cy={ys[i]} r="4" fill="var(--accent)" />)}
        </svg>
      );
    })() : null;

  const trainCard = (
    <div className="card">
      <div className="between row">
        <h3>Training</h3>
        <span className="muted small">{done.length ? `${done.length} ${done.length === 1 ? 'Einheit' : 'Einheiten'} · ${fmtDuration(totalMs)}` : 'Noch kein Training'}</span>
      </div>
      {mode === 'week' && (
        <div style={{ display: 'flex', gap: 6, marginTop: 10 }}>
          {days.map((d, i) => {
            const on = done.some((w) => w.date === d.date);
            return (
              <div key={d.date} className={on ? 'st-e' : 'st-n'} style={{ flex: 1, height: 32, borderRadius: 10, fontSize: 12, fontWeight: 600, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                {WEEKDAYS[i]}
              </div>
            );
          })}
        </div>
      )}
      <div style={{ marginTop: 14 }}>{weightRow}</div>
    </div>
  );

  const legend = (
    <div className="legend" aria-label="Legende">
      {(['e', 'k', 'v', 'n'] as DayStatus[]).map((st) => (
        <span key={st}>
          <i className={'st-' + st} />
          {st === 'e' ? 'Erreicht' : st === 'k' ? 'Knapp' : st === 'v' ? 'Verfehlt' : 'Leer'}
        </span>
      ))}
    </div>
  );

  const summary = (title: string, big: string, unit: string) => (
    <div className="card">
      <div className="muted small">{title}</div>
      <div className="bigstat">
        <b>{big}</b>
        <span className="muted">{unit}</span>
      </div>
    </div>
  );

  // ---------- Woche ----------
  const max = Math.max(goal * 1.4, ...days.map((d) => d.kcal), 1);
  const H = 120;
  const week = (
    <>
      <div className="card">
        <div className="muted small">{offset === 0 ? 'Diese Woche' : 'Woche'}</div>
        <div className="bigstat">
          <b>
            {nE} von {tracked.length}
          </b>
          <span className="muted">{tracked.length === 1 ? 'Tag' : 'Tagen'} im Ziel</span>
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 14 }}>
          {days.map((d, i) => (
            <div key={d.date} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6 }} aria-label={`${WEEKDAYS[i]}: ${STATUS_LABEL[d.status]}`}>
              <div className={'day-dot st-' + d.status}>{d.status === 'e' && <Check />}</div>
              <div className="tiny muted">{WEEKDAYS[i]}</div>
            </div>
          ))}
        </div>
      </div>
      <div className="card">
        <div className="between row">
          <h3>Kalorien pro Tag</h3>
          <span className="muted small">- - - Ziel {fmt(goal)}</span>
        </div>
        <div style={{ position: 'relative', marginTop: 14 }}>
          <div style={{ position: 'absolute', left: 0, right: 0, top: H - (goal / max) * H, borderTop: '2px dashed var(--muted)', opacity: 0.55 }} />
          <div style={{ display: 'flex', gap: 4 }}>
            {days.map((d, i) => (
              <div key={d.date} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'flex-end', gap: 6, height: H + 22 }}>
                <div className={'st-' + d.status} style={{ width: 26, height: Math.round((d.kcal / max) * H), borderRadius: '8px 8px 4px 4px' }} title={`${fmt(d.kcal)} kcal`} />
                <div className="tiny muted">{WEEKDAYS[i]}</div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </>
  );

  // ---------- Monat ----------
  const [yy, mm] = r.from.split('-').map(Number);
  const lead = (new Date(yy, mm - 1, 1).getDay() + 6) % 7;
  const month = (
    <>
      {summary(r.label, `${nE} von ${days.filter((d) => !d.future).length}`, `Tagen im Ziel${days.some((d) => !d.future) ? ` · ${Math.round((nE / days.filter((d) => !d.future).length) * 100)} %` : ''}`)}
      <div className="card">
        <div className="cal">
          {WEEKDAYS.map((w) => (
            <div className="wd" key={w}>
              {w}
            </div>
          ))}
          {Array.from({ length: lead }).map((_, i) => (
            <div key={'b' + i} />
          ))}
          {days.map((d) => (
            <div key={d.date} className={`cell st-${d.status}${d.date === today ? ' today' : ''}`} aria-label={`${Number(d.date.slice(8))}.: ${STATUS_LABEL[d.status]}`}>
              {Number(d.date.slice(8))}
            </div>
          ))}
        </div>
      </div>
      {legend}
    </>
  );

  // ---------- Jahr ----------
  const months = Array.from({ length: 12 }, (_, i) => {
    const ds = days.filter((d) => Number(d.date.slice(5, 7)) === i + 1 && !d.future);
    const e = ds.filter((d) => d.status === 'e').length;
    return { i, pct: ds.length ? Math.round((e / ds.length) * 100) : 0, has: ds.length > 0 };
  });
  const past = days.filter((d) => !d.future).length;
  let streak = 0, best = 0;
  for (const d of days) {
    streak = d.status === 'e' ? streak + 1 : 0;
    best = Math.max(best, streak);
  }
  const year = (
    <>
      {summary(`Jahr ${r.label}`, `${nE} von ${past}`, `Tagen${past ? ` · ${Math.round((nE / past) * 100)} %` : ''}`)}
      <div className="card">
        <div className="between row">
          <h3>Ziel erreicht pro Monat</h3>
          <span className="muted small">in % der Tage</span>
        </div>
        <div style={{ display: 'flex', gap: 4, marginTop: 10 }}>
          {months.map((m) => (
            <div key={m.i} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'flex-end', gap: 4, height: 160 }}>
              <div className="tiny muted">{m.has ? m.pct : ''}</div>
              <div className={m.pct >= 60 ? 'st-e' : 'st-k'} style={{ width: 20, height: Math.max(m.has ? 4 : 0, Math.round((m.pct / 100) * 120)), borderRadius: '7px 7px 3px 3px' }} />
              <div className="tiny muted">{'JFMAMJJASOND'[m.i]}</div>
            </div>
          ))}
        </div>
        <div className="tiny muted" style={{ marginTop: 8 }}>Dunkelblau = mindestens 60 % der Tage im Ziel</div>
      </div>
    </>
  );

  return (
    <div className="screen" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div className="head" style={{ marginBottom: 0 }}>
        <h1>Statistik</h1>
      </div>
      <Seg<Mode>
        value={mode}
        options={[
          { value: 'week', label: 'Woche' },
          { value: 'month', label: 'Monat' },
          { value: 'year', label: 'Jahr' }
        ]}
        onChange={switchMode}
      />
      <div className="between row">
        <button className="icon-btn filled" onClick={() => change(-1)} aria-label="Zurück">
          <IconLeft />
        </button>
        <div style={{ fontWeight: 650 }}>{r.label}</div>
        <button className="icon-btn filled" onClick={() => change(1)} aria-label="Weiter" disabled={offset >= 0}>
          <IconRight />
        </button>
      </div>

      {mode === 'week' && week}
      {mode === 'month' && month}
      {mode === 'year' && year}

      {tracked.length === 0 && <div className="info">Noch keine Einträge in diesem Zeitraum. Sobald du Essen einträgst, siehst du hier, ob du dein Ziel erreicht hast.</div>}

      {mode !== 'week' && (
        <div className="card">
          <div className="col" style={{ gap: 12 }}>
            <div className="between row">
              <b>Ø Kalorien pro Tag</b>
              <span className="muted">{tracked.length ? `${fmt(avg('kcal'))} / ${fmt(goal)}` : '–'}</span>
            </div>
            <div className="between row">
              <b>Training</b>
              <span className="muted">{done.length} {done.length === 1 ? 'Einheit' : 'Einheiten'}{done.length ? ` · ${fmtDuration(totalMs)}` : ''}</span>
            </div>
            {mode === 'year' && (
              <div className="between row">
                <b>Beste Serie</b>
                <span className="muted">{best} {best === 1 ? 'Tag' : 'Tage'} in Folge im Ziel</span>
              </div>
            )}
            {spark && <div style={{ paddingTop: 12, borderTop: '1px solid var(--line)' }}>{spark}</div>}
            {weightRow}
          </div>
        </div>
      )}

      {mode === 'week' && (
        <>
          <div className="card">
            <div className="col" style={{ gap: 12 }}>
              <h3>Durchschnitt pro Tag</h3>
              {(
                [
                  ['Kalorien', avg('kcal'), goal, 'var(--accent)', ' kcal'],
                  ['Protein', avg('protein'), s.goals.protein, 'var(--protein)', ' g'],
                  ['Kohlenhydrate', avg('carbs'), s.goals.carbs, 'var(--carbs)', ' g'],
                  ['Fett', avg('fat'), s.goals.fat, 'var(--fat)', ' g']
                ] as [string, number, number, string, string][]
              ).map(([n, v, g, c, u]) => (
                <div key={n}>
                  <div className="between row" style={{ marginBottom: 6 }}>
                    <b>{n}</b>
                    <span className="muted small">Ø {tracked.length ? fmt(v) : '–'}{u === ' g' ? ' g' : ''} / {fmt(g)}{u === ' g' ? ' g' : ''}</span>
                  </div>
                  <Bar value={v} max={g} color={c} />
                </div>
              ))}
            </div>
          </div>
          {trainCard}
        </>
      )}

      <Photos />

      {weightOpen && (
        <Sheet title="Gewicht eintragen" onClose={() => setWeightOpen(false)}>
          <div className="field">
            <label htmlFor="kg">Gewicht heute in kg</label>
            <input id="kg" className="input" inputMode="decimal" value={kg} onChange={(e) => setKg(e.target.value)} autoFocus />
          </div>
          <button className="btn primary block" style={{ marginTop: 14 }} onClick={saveWeight}>
            Speichern
          </button>
        </Sheet>
      )}
    </div>
  );
}

export type { Day };
