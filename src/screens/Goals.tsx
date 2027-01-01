import { useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db';
import { useSettings } from '../lib/useSettings';
import { ACTIVITY, autoGoals, bmr, fmt, tdee, planOf, goalFor, defaultPace, PACES } from '../lib/calc';
import { exportBackup, importBackup } from '../lib/backup';
import { Seg, Stepper, useToast, Sheet } from '../components/UI';
import { IconDownload, IconUpload, IconInfo } from '../components/Icons';
import { isoDate } from '../lib/date';
import { applyWeight } from '../lib/calc';
import { getTheme, setTheme, type Theme } from '../lib/theme';
import type { DailyGoals, Settings, TrainGoal, Level, Profile } from '../types';

const TRAIN_GOALS: { value: TrainGoal; label: string; hint: string }[] = [
  { value: 'hypertrophy', label: 'Muskelaufbau', hint: '3–4 Sätze · 8–12 Wdh. · 60–90 s Pause' },
  { value: 'strength', label: 'Kraft', hint: '4–5 Sätze · 4–6 Wdh. · 2–3 min Pause' },
  { value: 'fatloss', label: 'Fettabbau', hint: '3 Sätze · 12–15 Wdh. · 30–45 s Pause' },
  { value: 'fitness', label: 'Fitness', hint: '2–3 Sätze · 10–15 Wdh. · 45–60 s Pause' }
];
const LEVELS: { value: Level; label: string }[] = [
  { value: 'beginner', label: 'Anfänger' },
  { value: 'intermediate', label: 'Fortgeschr.' },
  { value: 'advanced', label: 'Profi' }
];

type GoalRow = { key: keyof DailyGoals; label: string; unit: string; step: number; color?: string; max?: boolean };
const GOAL_ROWS: GoalRow[] = [
  { key: 'kcal', label: 'Kalorien', unit: 'kcal', step: 50, color: 'var(--accent)' },
  { key: 'protein', label: 'Protein', unit: 'g', step: 5, color: 'var(--protein)' },
  { key: 'carbs', label: 'Kohlenhydrate', unit: 'g', step: 5, color: 'var(--carbs)' },
  { key: 'fat', label: 'Fett', unit: 'g', step: 5, color: 'var(--fat)' },
  { key: 'sugar', label: 'Zucker', unit: 'g', step: 5, max: true },
  { key: 'fiber', label: 'Ballaststoffe', unit: 'g', step: 1 },
  { key: 'salt', label: 'Salz', unit: 'g', step: 0.5, max: true },
  { key: 'water', label: 'Wasser', unit: 'Gl.', step: 1, color: 'var(--protein)' }
];

export default function Goals() {
  const [s, save] = useSettings();
  const toast = useToast();
  const fileRef = useRef<HTMLInputElement>(null);
  const switched = useRef(false);
  const [importFile, setImportFile] = useState<File | null>(null);
  const [theme, setThemeState] = useState<Theme>(getTheme());
  const [tab, setTab] = useState<'ziel' | 'tag' | 'mehr'>('ziel');
  const lastBackup = useLiveQuery(() => db.kv.get('lastBackup'), []);
  const persisted = useLiveQuery(async () => (navigator.storage?.persisted ? navigator.storage.persisted() : false), []);

  if (!s) return <div className="screen" />;

  const setProfile = (patch: Partial<Profile>) => {
    const profile = { ...s.profile, ...patch };
    const next: Settings = { ...s, profile };
    if (s.mode === 'auto') next.goals = autoGoals(profile, s.goals.water);
    save(next);
  };

  /** Gewicht ändern: wird auch als Eintrag von heute gespeichert (wie in der Statistik) */
  const setWeight = async (kg: number) => {
    const { next, reached } = applyWeight(s, kg);
    await db.weights.put({ date: isoDate(), kg });
    await save(next);
    if (reached) toast('Zielgewicht erreicht! Die Kalorien sind jetzt auf Halten gestellt.');
  };

  const setGoal = (key: keyof DailyGoals, v: number) => {
    const next: Settings = { ...s, goals: { ...s.goals, [key]: v } };
    // Wasser ändert die Berechnung nicht – alle anderen Werte schalten auf "Selbst festlegen"
    if (key !== 'water' && s.mode === 'auto') {
      next.mode = 'manual';
      if (!switched.current) toast('Auf „Selbst festlegen“ umgestellt');
      switched.current = true;
    }
    save(next);
  };

  const setMode = (mode: 'auto' | 'manual') => {
    switched.current = false;
    const next: Settings = { ...s, mode };
    if (mode === 'auto') next.goals = autoGoals(s.profile, s.goals.water);
    save(next);
  };

  const doExport = async () => {
    try {
      const r = await exportBackup();
      if (r !== 'aborted') {
        await db.kv.put({ key: 'lastBackup', value: Date.now() });
        toast('Backup erstellt');
      }
    } catch (e) {
      toast('Export fehlgeschlagen: ' + (e as Error).message);
    }
  };

  const doImport = async () => {
    if (!importFile) return;
    try {
      const r = await importBackup(importFile);
      toast(`Wiederhergestellt: ${r.entries} Einträge, ${r.workouts} Trainings`);
    } catch (e) {
      toast((e as Error).message);
    }
    setImportFile(null);
  };

  const p = s.profile;
  const tg = TRAIN_GOALS.find((t) => t.value === s.trainGoal)!;

  return (
    <div className="screen">
      <div className="head">
        <h1>Ziele</h1>
      </div>

      <div style={{ marginBottom: 12 }}>
        <Seg
          value={tab}
          options={[
            { value: 'ziel', label: 'Ziel' },
            { value: 'tag', label: 'Tagesziele' },
            { value: 'mehr', label: 'Mehr' }
          ]}
          onChange={setTab}
        />
      </div>

      {tab === 'ziel' && (
        <>
      <h2 style={{ marginTop: 0 }}>Profil</h2>
      <div className="card tight">
        <div className="stepper-row">
          <span className="grow">Gewicht</span>
          <Stepper value={p.weight} step={0.5} min={30} max={300} decimals={1} unit="kg" onChange={(v) => setWeight(v)} />
        </div>
        <div className="stepper-row">
          <span className="grow">Größe</span>
          <Stepper value={p.height} step={1} min={120} max={230} unit="cm" onChange={(v) => setProfile({ height: v })} />
        </div>
        <div className="stepper-row">
          <span className="grow">Alter</span>
          <Stepper value={p.age} step={1} min={14} max={100} unit="J." onChange={(v) => setProfile({ age: v })} />
        </div>
        <div className="stepper-row">
          <span className="grow">Geschlecht</span>
          <div style={{ width: 196 }}>
            <Seg
              value={p.sex}
              options={[
                { value: 'm', label: 'Mann' },
                { value: 'w', label: 'Frau' }
              ]}
              onChange={(v) => setProfile({ sex: v })}
            />
          </div>
        </div>
        <div className="stepper-row" style={{ flexDirection: 'column', alignItems: 'stretch', gap: 6, paddingBottom: 12 }}>
          <label htmlFor="act" className="muted small">
            Aktivität
          </label>
          <select id="act" className="input" value={p.activity} onChange={(e) => setProfile({ activity: Number(e.target.value) })}>
            {ACTIVITY.map((a) => (
              <option key={a.value} value={a.value}>
                {a.label} – {a.hint}
              </option>
            ))}
          </select>
        </div>
      </div>

      <h2>Ziel</h2>
      <Seg
        value={p.goal}
        options={[
          { value: 'lose', label: 'Abnehmen' },
          { value: 'keep', label: 'Halten' },
          { value: 'gain', label: 'Aufbauen' }
        ]}
        onChange={(v) =>
          setProfile(
            v === 'keep'
              ? { goal: v, targetWeight: p.weight, pace: undefined, targetDate: undefined }
              : { goal: v, targetWeight: Math.round((p.weight + (v === 'lose' ? -5 : 3)) * 2) / 2, pace: defaultPace(v) }
          )
        }
      />

      {p.goal !== 'keep' && (
        <div className="card tight" style={{ marginTop: 12 }}>
          <div className="stepper-row">
            <span className="grow">Zielgewicht</span>
            <Stepper
              value={p.targetWeight ?? p.weight}
              step={0.5}
              min={30}
              max={300}
              decimals={1}
              unit="kg"
              onChange={(v) => {
                const g = goalFor(p.weight, v);
                setProfile({ targetWeight: v, goal: g, pace: g === 'keep' ? undefined : p.pace ?? defaultPace(g), targetDate: g === 'keep' ? undefined : p.targetDate });
              }}
            />
          </div>
          <div className="stepper-row" style={{ flexDirection: 'column', alignItems: 'stretch', gap: 6, paddingBottom: 12 }}>
            <span className="muted small">Tempo</span>
            <div style={{ opacity: p.targetDate ? 0.45 : 1 }}>
              <Seg
                value={String(p.pace ?? defaultPace(p.goal))}
                options={PACES[p.goal].map((x) => ({ value: String(x.value), label: `${x.label} · ${fmt(x.value, 2)} kg/Wo.` }))}
                onChange={(v) => setProfile({ pace: Number(v), targetDate: undefined })}
              />
            </div>
            <label htmlFor="tdate" className="muted small" style={{ marginTop: 6 }}>
              Oder: Bis wann willst du es schaffen?
            </label>
            <div className="row" style={{ gap: 8 }}>
              <input
                id="tdate"
                type="date"
                className="input grow"
                min={isoDate(new Date(Date.now() + 7 * 86400000))}
                value={p.targetDate ?? ''}
                onChange={(e) => setProfile({ targetDate: e.target.value || undefined })}
              />
              {p.targetDate && (
                <button className="btn sm" onClick={() => setProfile({ targetDate: undefined })}>
                  Zurücksetzen
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      <div className="card" style={{ marginTop: 12 }}>
        <div className="grid3">
          <div className="stat">
            <span className="v">{fmt(bmr(p))}</span>
            <span className="l">Grundumsatz</span>
          </div>
          <div className="stat">
            <span className="v">{fmt(tdee(p))}</span>
            <span className="l">Gesamtumsatz</span>
          </div>
          <div className="stat">
            <span className="v" style={{ color: 'var(--accent)' }}>
              {fmt(s.goals.kcal)}
            </span>
            <span className="l">Tagesziel</span>
          </div>
        </div>
        {(() => {
          const c = planOf(p);
          return (
            <>
              {p.goal !== 'keep' && c.weeks != null && c.date && (
                <>
                  <p style={{ margin: '12px 0 0' }}>
                    <b>
                      {fmt(p.weight, 1)} → {fmt(p.targetWeight ?? p.weight, 1)} kg
                    </b>{' '}
                    in ca. {c.weeks} Wochen, etwa bis {c.date.toLocaleDateString('de-AT', { day: 'numeric', month: 'long', year: 'numeric' })}. Dafür isst du{' '}
                    <b>
                      {fmt(Math.abs(c.delta))} kcal {c.delta < 0 ? 'weniger' : 'mehr'}
                    </b>{' '}
                    als du verbrauchst, jeden Tag.
                  </p>
                  <div className="grid3" style={{ marginTop: 12 }}>
                    <div className="stat">
                      <span className="v">{fmt(c.totalKcal)}</span>
                      <span className="l">kcal {c.delta < 0 ? 'einsparen' : 'mehr'} bis zum Ziel</span>
                    </div>
                    <div className="stat">
                      <span className="v">{fmt(Math.abs(c.delta) * 7)}</span>
                      <span className="l">kcal pro Woche {c.delta < 0 ? 'weniger' : 'mehr'}</span>
                    </div>
                    <div className="stat">
                      <span className="v">{fmt(c.pace, 2)}</span>
                      <span className="l">kg pro Woche</span>
                    </div>
                  </div>
                  {c.fromDate && !c.limited && (
                    <p className="muted small" style={{ margin: '8px 0 0' }}>
                      Für dein Zieldatum ergibt sich dieses Tempo.
                    </p>
                  )}
                </>
              )}
              {c.limited && (
                <p className="small" style={{ margin: '8px 0 0', color: 'var(--warn, #b45309)' }}>
                  {p.goal === 'lose'
                    ? 'Das gewünschte Tempo wäre zu hart. Das Defizit ist auf 25 % deines Verbrauchs begrenzt, damit du nicht zu wenig isst. Es dauert deshalb etwas länger.'
                    : 'Das gewünschte Tempo wäre zu schnell. Ich habe den Überschuss auf 700 kcal pro Tag begrenzt, sonst wird es vor allem Fett. Es dauert deshalb etwas länger.'}
                </p>
              )}
              <p className="muted small" style={{ margin: '12px 0 0' }}>
                Grundumsatz nach Mifflin-St Jeor, Gesamtumsatz = Grundumsatz × Aktivität. 1 kg Körpergewicht entspricht etwa 7.700 kcal. Das ist eine Faustregel, der Körper passt sich mit der Zeit an.
                {s.mode === 'auto' &&
                  ` Tagesziel = Gesamtumsatz ${c.delta >= 0 ? '+' : '−'} ${fmt(Math.abs(c.delta))} kcal, Protein 1,8 g pro kg, Fett 28 % der Kalorien.`}
              </p>
            </>
          );
        })()}
      </div>

        </>
      )}

      {tab === 'tag' && (
        <>
      <h2 style={{ marginTop: 0 }}>Tagesziele</h2>
      <Seg
        value={s.mode}
        options={[
          { value: 'auto', label: 'Automatisch berechnen' },
          { value: 'manual', label: 'Selbst festlegen' }
        ]}
        onChange={setMode}
      />
      <div className="card tight" style={{ marginTop: 12 }}>
        {GOAL_ROWS.map((r) => (
          <div className="stepper-row" key={r.key}>
            {r.color ? <span className="dot" style={{ background: r.color }} /> : <span className="dot" style={{ background: 'var(--line)' }} />}
            <span className="grow">
              {r.label}
              {r.max && <span className="muted small"> (max.)</span>}
            </span>
            <Stepper
              value={s.goals[r.key]}
              step={r.step}
              decimals={r.key === 'salt' ? 1 : 0}
              unit={r.unit}
              onChange={(v) => setGoal(r.key, v)}
            />
          </div>
        ))}
      </div>
      <p className="muted small" style={{ margin: '8px 4px 0' }}>
        Wasser in Gläsern à 250 ml ({fmt(s.goals.water * 0.25, 2)} l).
      </p>

        </>
      )}

      {tab === 'mehr' && (
        <>
      <h2 style={{ marginTop: 0 }}>Training</h2>
      <div className="chips">
        {TRAIN_GOALS.map((t) => (
          <button key={t.value} className={'chip' + (s.trainGoal === t.value ? ' on' : '')} onClick={() => save({ ...s, trainGoal: t.value })}>
            {t.label}
          </button>
        ))}
      </div>
      <p className="muted small" style={{ margin: '10px 4px 12px' }}>
        {tg.hint}
      </p>
      <Seg value={s.level} options={LEVELS} onChange={(v) => save({ ...s, level: v })} />

      <h2>Darstellung</h2>
      <Seg
        value={theme}
        options={[
          { value: 'dark', label: 'Dunkel' },
          { value: 'light', label: 'Hell' },
          { value: 'auto', label: 'Automatisch' }
        ]}
        onChange={(v) => (setTheme(v), setThemeState(v))}
      />

      <h2>Backup</h2>
      <div className="card">
        <p className="muted small" style={{ marginTop: 0 }}>
          Alle Daten liegen nur auf diesem Handy. Sichere sie ab und zu als Datei (z. B. in Google Drive).
          {lastBackup?.value ? ` Letztes Backup: ${new Date(lastBackup.value as number).toLocaleDateString('de-AT')}.` : ' Noch kein Backup erstellt.'}
        </p>
        <div className="grid2">
          <button className="btn" onClick={doExport}>
            <IconDownload size={20} /> Export
          </button>
          <button className="btn" onClick={() => fileRef.current?.click()}>
            <IconUpload size={20} /> Import
          </button>
        </div>
        <input
          ref={fileRef}
          type="file"
          accept="application/json,.json"
          hidden
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) setImportFile(f);
            e.target.value = '';
          }}
        />
        {persisted === false && (
          <p className="muted tiny" style={{ marginBottom: 0, display: 'flex', gap: 6 }}>
            <IconInfo size={16} /> Tipp: Installiere die App auf dem Startbildschirm – dann löscht Chrome die Daten nicht bei Speichermangel.
          </p>
        )}
      </div>

        </>
      )}

      <p className="muted tiny center" style={{ marginTop: 28 }}>
        Kraftkost · offline · ohne Konto · ohne Tracking
      </p>
      <p className="muted tiny center" style={{ marginTop: 6 }}>
        Übungsbilder: Exercise data by{' '}
        <a href="https://repdb.co" target="_blank" rel="noreferrer nofollow" style={{ color: 'inherit', textDecoration: 'underline' }}>
          RepDB (repdb.co)
        </a>
      </p>

      {importFile && (
        <Sheet title="Backup importieren?" onClose={() => setImportFile(null)}>
          <p className="muted" style={{ marginTop: 0 }}>
            „{importFile.name}“ ersetzt alle aktuellen Einträge, Trainings und Einstellungen auf diesem Handy. Mach vorher am besten einen Export.
          </p>
          <div className="grid2">
            <button className="btn" onClick={() => setImportFile(null)}>
              Abbrechen
            </button>
            <button className="btn primary" onClick={doImport}>
              Importieren
            </button>
          </div>
        </Sheet>
      )}
    </div>
  );
}
