import { useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db';
import { useSettings } from '../lib/useSettings';
import { alternatives, byId, generatePlan, JOINTS, PARTS, partLabel, scheme, type PlanInput } from '../lib/plan';
import { isoDate, longDate } from '../lib/date';
import { Chips, Seg, Sheet, useToast } from '../components/UI';
import { IconAlert, IconBack, IconHistory, IconPlay, IconShuffle, IconSwap, IconTrash } from '../components/Icons';
import WorkoutScreen from './Workout';
import ExerciseDemo from '../components/ExerciseDemo';
import Thumb from '../components/Thumb';
import Library from './Library';
import FavButton from '../components/FavButton';
import { nextDay, splitsFor } from '../lib/splits';
import type { BodyPart, Joint, Plan, Place, Style, Workout } from '../types';

interface Choice {
  place: Place;
  style: Style;
  parts: BodyPart[];
  duration: number;
  spare: Joint[];
  split?: string; // Programm-ID, leer = frei wählen
  splitDay?: number; // gewählter Tag im Programm
}
interface SavedPlan {
  id: number;
  name: string;
  plan: Plan;
}
const DEFAULT_CHOICE: Choice = { place: 'gym', style: 'classic', parts: ['full'], duration: 45, spare: [] };

export default function Training() {
  const [settings] = useSettings();
  const toast = useToast();
  const stored = useLiveQuery(async () => {
    const [c, p, f, sv] = await db.kv.bulkGet(['trainChoice', 'plan', 'favEx', 'savedPlans']);
    const open = await db.workouts.orderBy('startedAt').reverse().filter((w) => !w.finishedAt).first();
    return {
      choice: (c?.value as Choice) ?? DEFAULT_CHOICE,
      plan: (p?.value as { date: string; plan: Plan } | undefined) ?? null,
      favs: (f?.value as string[] | undefined) ?? [],
      saved: (sv?.value as SavedPlan[] | undefined) ?? [],
      open: open ?? null
    };
  }, []);
  const history = useLiveQuery(() => db.workouts.orderBy('startedAt').reverse().filter((w) => !!w.finishedAt).limit(60).toArray(), []);
  const [view, setView] = useState<'choose' | 'plan' | null>(null);
  const [workoutId, setWorkoutId] = useState<number | null>(null);
  const [swap, setSwap] = useState<number | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [showHistory, setShowHistory] = useState(false);
  const [showLib, setShowLib] = useState(false);
  const [detail, setDetail] = useState<Workout | null>(null);
  const [saveName, setSaveName] = useState<string | null>(null);

  const choiceRef = useRef<Choice | null>(null);
  const [, setVersion] = useState(0);

  if (!stored || !settings) return <div className="screen" />;
  const { open } = stored;
  if (!choiceRef.current) choiceRef.current = stored.choice;
  const choice = choiceRef.current;
  const plan = stored.plan && stored.plan.date === isoDate() ? stored.plan.plan : null;
  const current = view ?? (plan ? 'plan' : 'choose');

  const set = (patch: Partial<Choice>) => {
    choiceRef.current = { ...choiceRef.current!, ...patch };
    setVersion((v) => v + 1);
    db.kv.put({ key: 'trainChoice', value: choiceRef.current });
  };
  const savePlan = (p: Plan) => db.kv.put({ key: 'plan', value: { date: isoDate(), plan: p } });
  const activeSplit = (c: Choice) => (c.style === 'classic' ? splitsFor(c.place).find((x) => x.id === c.split) : undefined);
  const suggestedDay = (sp: NonNullable<ReturnType<typeof activeSplit>>) => {
    const last = (history ?? []).find((w) => w.plan.split?.id === sp.id);
    return nextDay(sp, last?.plan.split?.day);
  };
  const input = (): PlanInput => {
    const c = choiceRef.current!;
    const sp = activeSplit(c);
    const day = sp ? sp.plan[Math.min(c.splitDay ?? suggestedDay(sp), sp.plan.length - 1)] : undefined;
    return { ...c, parts: day ? day.parts : c.parts, strict: !!day, favs: stored.favs, trainGoal: settings.trainGoal, level: settings.level };
  };

  const create = async () => {
    const p = generatePlan(input());
    const sp = activeSplit(choiceRef.current!);
    if (sp) {
      const day = sp.plan[Math.min(choiceRef.current!.splitDay ?? suggestedDay(sp), sp.plan.length - 1)];
      p.split = { id: sp.id, label: sp.label, day: day.name };
    }
    if (!p.items.length) return toast('Mit dieser Auswahl gibt es keine passende Übung. Weniger schonen oder andere Körperteile wählen.');
    await savePlan(p);
    setView('plan');
    window.scrollTo(0, 0);
  };

  const togglePart = (p: BodyPart) => {
    if (p === 'full') return set({ parts: ['full'] });
    const without = choiceRef.current!.parts.filter((x) => x !== 'full');
    const next = without.includes(p) ? without.filter((x) => x !== p) : [...without, p];
    set({ parts: next.length ? next : ['full'] });
  };

  const start = async () => {
    if (!plan) return;
    if (open) await db.workouts.put({ ...open, finishedAt: Date.now() });
    const logs = plan.items.map((it) => Array.from({ length: it.sets }, () => ({ done: false })));
    const id = await db.workouts.add({ date: isoDate(), startedAt: Date.now(), plan, logs });
    setWorkoutId(id);
  };

  const doSwap = async (exId: string) => {
    if (!plan || swap == null) return;
    const e = byId.get(exId)!;
    const old = plan.items[swap];
    const item = plan.style === 'circuit' ? { ...old, exerciseId: exId } : scheme(e, { trainGoal: settings.trainGoal, level: settings.level, place: plan.place });
    const items = plan.items.slice();
    items[swap] = item;
    await savePlan({ ...plan, items });
    setSwap(null);
  };

  const storeSaved = async (list: SavedPlan[]) => db.kv.put({ key: 'savedPlans', value: list });
  const doSavePlan = async () => {
    if (!plan || !saveName?.trim()) return;
    await storeSaved([{ id: Date.now(), name: saveName.trim(), plan }, ...stored.saved]);
    setSaveName(null);
    toast('Plan gespeichert');
  };
  const useSaved = async (sp: SavedPlan) => {
    await savePlan({ ...sp.plan, createdAt: Date.now() });
    setView('plan');
    window.scrollTo(0, 0);
  };
  const defaultPlanName = () =>
    plan ? (plan.split ? `${plan.split.label}: ${plan.split.day}` : plan.style === 'circuit' ? 'Zirkel' : plan.parts.map(partLabel).join(', ')) : '';

  const openBanner = open && (
    <button className="btn primary block" style={{ marginBottom: 12 }} onClick={() => setWorkoutId(open.id!)}>
      <IconPlay size={18} /> Laufendes Training fortsetzen
    </button>
  );

  return (
    <div className={'screen with-footer'}>
      {current === 'choose' && (
        <>
          <div className="head">
            <h1>Training</h1>
            <button className="icon-btn filled" onClick={() => setShowHistory(true)} aria-label="Verlauf">
              <IconHistory size={20} />
            </button>
          </div>
          {openBanner}
          {plan && (
            <button className="btn block" style={{ marginBottom: 8 }} onClick={() => setView('plan')}>
              Heutigen Plan ansehen
            </button>
          )}

          {stored.saved.length > 0 && (
            <>
              <h2 style={{ marginTop: 8 }}>Meine Pläne</h2>
              <div className="card tight">
                {stored.saved.map((sp) => (
                  <div className="list-row" key={sp.id} style={{ paddingRight: 8 }}>
                    <button className="grow" style={{ textAlign: 'left', minHeight: 44 }} onClick={() => useSaved(sp)}>
                      <div className="title">{sp.name}</div>
                      <div className="meta">
                        {sp.plan.place === 'gym' ? 'Gym' : 'Zuhause'} · {sp.plan.items.length} Übungen · {sp.plan.duration} Min.
                      </div>
                    </button>
                    <button
                      className="icon-btn filled"
                      aria-label={`${sp.name} löschen`}
                      onClick={async () => {
                        await storeSaved(stored.saved.filter((x) => x.id !== sp.id));
                        toast('Plan gelöscht');
                      }}
                    >
                      <IconTrash size={20} />
                    </button>
                  </div>
                ))}
              </div>
            </>
          )}

          <h2 style={{ marginTop: 8 }}>Wo und wie</h2>
          <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <Seg value={choice.place} options={[{ value: 'gym', label: 'Gym' }, { value: 'home', label: 'Zuhause' }]} onChange={(v) => set({ place: v })} />
            <Seg value={choice.style} options={[{ value: 'classic', label: 'Klassisch' }, { value: 'circuit', label: 'Zirkeltraining' }]} onChange={(v) => set({ style: v })} />
            <p className="muted small" style={{ margin: '0 2px' }}>
              {choice.place === 'home' ? 'Nur Körpergewicht und Boden, keine Geräte. ' : ''}
              {choice.style === 'classic' ? 'Sätze und Wiederholungen.' : 'Stationen mit Zeit und Pause, inklusive Boxübungen ohne Gerät.'}
            </p>
          </div>

          {choice.style === 'classic' && (
            <>
              <h2>Programm</h2>
              <div className="chips">
                <button className={'chip' + (!activeSplit(choice) ? ' on' : '')} onClick={() => set({ split: undefined, splitDay: undefined })}>
                  Frei wählen
                </button>
                {splitsFor(choice.place).map((x) => (
                  <button key={x.id} className={'chip' + (choice.split === x.id ? ' on' : '')} onClick={() => set({ split: x.id, splitDay: undefined })}>
                    {x.label}
                  </button>
                ))}
              </div>
              {(() => {
                const sp = activeSplit(choice);
                if (!sp) return null;
                const sel = Math.min(choice.splitDay ?? suggestedDay(sp), sp.plan.length - 1);
                const sug = suggestedDay(sp);
                return (
                  <div className="card" style={{ marginTop: 12 }}>
                    <p style={{ margin: '0 0 4px' }}>
                      <b>{sp.label}</b> <span className="muted small">· {sp.days} pro Woche</span>
                    </p>
                    <p className="muted small" style={{ margin: '0 0 12px' }}>
                      {sp.info}
                      {choice.place === 'home' && sp.id === 'ppl' ? ' Ohne Klimmzugstange ist das Rückentraining zuhause begrenzt.' : ''}
                    </p>
                    {sp.plan.length > 1 ? (
                      <>
                        <div className="chips">
                          {sp.plan.map((d, i) => (
                            <button key={d.name} className={'chip' + (sel === i ? ' on' : '')} onClick={() => set({ splitDay: i })}>
                              {d.name}
                            </button>
                          ))}
                        </div>
                        <p className="muted small" style={{ margin: '10px 0 0' }}>
                          Heute dran: <b>{sp.plan[sug].name}</b> (nach deinem letzten Training). Trainiert wird: {sp.plan[sel].parts.map(partLabel).join(', ')}.
                        </p>
                      </>
                    ) : (
                      <p className="muted small" style={{ margin: 0 }}>Trainiert wird der ganze Körper.</p>
                    )}
                  </div>
                );
              })()}
            </>
          )}

          {!activeSplit(choice) && (
            <>
              <h2>Körperteile</h2>
              <Chips options={PARTS} selected={choice.parts} onToggle={togglePart} />
            </>
          )}

          <details className="card" style={{ marginTop: 16 }} open={choice.spare.length > 0}>
            <summary style={{ cursor: 'pointer', fontWeight: 650, minHeight: 32, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
              <span>Dauer und Schonen</span>
              <span className="muted small" style={{ fontWeight: 500 }}>
                {choice.duration} Min.{choice.spare.length ? ` · schont ${choice.spare.map((j) => JOINTS.find((x) => x.value === j)!.label).join(', ')}` : ''}
              </span>
            </summary>
            <h3 style={{ margin: '14px 0 8px' }}>Dauer</h3>
            <Seg
              value={String(choice.duration)}
              options={['30', '45', '60', '90'].map((d) => ({ value: d, label: `${d} Min.` }))}
              onChange={(v) => set({ duration: Number(v) })}
            />
            <h3 style={{ margin: '14px 0 8px' }}>Schonen</h3>
            <Chips
              warn
              options={JOINTS}
              selected={choice.spare}
              onToggle={(j) => {
                const cur = choiceRef.current!.spare;
                set({ spare: cur.includes(j) ? cur.filter((x) => x !== j) : [...cur, j] });
              }}
            />
            <p className="muted small" style={{ margin: '8px 2px 0' }}>
              Gewählte Bereiche werden im Plan nicht belastet.
            </p>
          </details>

          <button className="btn block" style={{ marginTop: 14 }} onClick={() => setShowLib(true)}>
            Alle Übungen ansehen
          </button>

          <div className="footer-bar">
            <div className="footer-bar-inner">
              <button className="btn primary grow" onClick={create}>
                Plan erstellen
              </button>
            </div>
          </div>
        </>
      )}

      {current === 'plan' && plan && (
        <>
          <div className="head">
            <button className="icon-btn" onClick={() => setView('choose')} aria-label="Zurück zur Auswahl">
              <IconBack />
            </button>
            <h1>Plan für heute</h1>
            <button className="icon-btn filled" onClick={() => setShowHistory(true)} aria-label="Verlauf">
              <IconHistory size={20} />
            </button>
          </div>
          {openBanner}
          <div className="chips" style={{ marginBottom: 12 }}>
            {[
              plan.place === 'gym' ? 'Gym' : 'Zuhause',
              plan.style === 'classic' ? (plan.split ? `${plan.split.label}: ${plan.split.day}` : 'Klassisch') : `Zirkel · ${plan.rounds} Runden`,
              ...(plan.split && plan.split.day === 'Ganzkörper' ? [] : plan.parts.map(partLabel)),
              `${plan.duration} Min.`
            ].map((t) => (
              <span className="tag" key={t} style={{ fontSize: 13, padding: '5px 12px' }}>
                {t}
              </span>
            ))}
          </div>
          {plan.spare.length > 0 && (
            <div className="note" style={{ marginBottom: 12 }}>
              <IconAlert size={20} style={{ flex: '0 0 20px' }} />
              <div>
                <b>Schonen: {plan.spare.map((j) => JOINTS.find((x) => x.value === j)!.label).join(', ')}.</b>
                {plan.skipped.length > 0 && (
                  <>
                    {' '}
                    Ausgelassen: {plan.skipped.slice(0, 5).join(', ')}
                    {plan.skipped.length > 5 ? ` und ${plan.skipped.length - 5} weitere` : ''}.
                  </>
                )}
              </div>
            </div>
          )}

          {!!plan.emptyParts?.length && (
            <div className="note" style={{ marginBottom: 12 }}>
              <IconAlert size={20} style={{ flex: '0 0 20px' }} />
              <div>Für {plan.emptyParts.map(partLabel).join(', ')} gibt es mit dieser Auswahl keine passende Übung.</div>
            </div>
          )}

          <div className="card">
            <h3 style={{ marginBottom: 6 }}>Aufwärmen</h3>
            <ul className="muted small" style={{ margin: 0, paddingLeft: 18 }}>
              {plan.warmup.map((x) => (
                <li key={x}>{x}</li>
              ))}
            </ul>
          </div>

          <div className="card tight" style={{ marginTop: 12 }}>
            {plan.items.map((it, i) => {
              const e = byId.get(it.exerciseId);
              if (!e) return null;
              return (
                <div className="list-row" key={it.exerciseId} style={{ paddingRight: 8, paddingLeft: 12, gap: 10 }}>
                  <button onClick={() => setInfo(it.exerciseId)} aria-label={`Ausführung von ${e.name} ansehen`}>
                    <Thumb id={it.exerciseId} />
                  </button>
                  <button className="grow" style={{ textAlign: 'left', minHeight: 44 }} onClick={() => setInfo(it.exerciseId)}>
                    <div className="title" style={{ lineHeight: 1.3 }}>
                      {i + 1}. {e.name}
                    </div>
                    <div className="meta" style={{ marginTop: 2 }}>
                      {e.boxing ? 'Boxen/Kondition' : partLabel(e.target)}
                    </div>
                    <div className="meta" style={{ color: 'var(--text)' }}>
                      {plan.style === 'circuit'
                        ? `${it.seconds} s Arbeit · ${it.rest} s Pause`
                        : `${it.sets} × ${it.seconds ? it.seconds + ' s' : it.reps} · ${it.rest} s Pause`}
                    </div>
                    {it.effort && plan.style === 'classic' && (
                      <div className="meta" style={{ marginTop: 2 }}>
                        Anstrengung: {it.effort}
                      </div>
                    )}
                  </button>
                  <button className="icon-btn filled" onClick={() => setSwap(i)} aria-label={`${e.name} tauschen`}>
                    <IconSwap size={20} />
                  </button>
                </div>
              );
            })}
          </div>
          {!!plan.tips?.length && (
            <div className="card" style={{ marginTop: 12 }}>
              <h3 style={{ marginBottom: 6 }}>So trainierst du richtig{plan.estMinutes ? ` · ca. ${plan.estMinutes} Min.` : ''}</h3>
              <ul className="muted small" style={{ margin: 0, paddingLeft: 18, display: 'flex', flexDirection: 'column', gap: 6 }}>
                {plan.tips.map((x) => (
                  <li key={x}>{x}</li>
                ))}
              </ul>
            </div>
          )}
          <button className="btn block" style={{ marginTop: 12 }} onClick={() => setSaveName(defaultPlanName())}>
            Plan speichern und später wiederverwenden
          </button>
          {plan.style === 'circuit' && (
            <p className="muted small center">
              {plan.rounds} Runden, {plan.roundRest} s Pause zwischen den Runden.
            </p>
          )}

          <div className="footer-bar">
            <div className="footer-bar-inner">
              <button className="btn" onClick={create}>
                <IconShuffle size={20} /> Neu würfeln
              </button>
              <button className="btn primary grow" onClick={start}>
                <IconPlay size={18} /> Training starten
              </button>
            </div>
          </div>
        </>
      )}

      {swap != null && plan && (
        <Sheet title="Übung tauschen" onClose={() => setSwap(null)}>
          <div className="card tight">
            {alternatives(plan, swap, settings.level).map((e) => (
              <button className="list-row" key={e.id} onClick={() => doSwap(e.id)}>
                <div className="grow">
                  <div className="title">{e.name}</div>
                  <div className="meta">
                    {partLabel(e.target)} · {e.equipment}
                  </div>
                </div>
              </button>
            ))}
            {!alternatives(plan, swap, settings.level).length && <div className="empty">Keine passende Alternative mit dieser Auswahl.</div>}
          </div>
        </Sheet>
      )}

      {info && (
        <Sheet title={byId.get(info)?.name} onClose={() => setInfo(null)}>
          <ExerciseDemo id={info} />
          <FavButton id={info} />
        </Sheet>
      )}

      {saveName != null && (
        <Sheet title="Plan speichern" onClose={() => setSaveName(null)}>
          <input className="input" value={saveName} onChange={(e) => setSaveName(e.target.value)} aria-label="Name des Plans" placeholder="Name, z. B. Push-Tag" />
          <p className="muted small">Der Plan erscheint dann unter „Meine Pläne“ und kann jederzeit wieder gestartet werden.</p>
          <button className="btn primary block" onClick={doSavePlan} disabled={!saveName.trim()}>
            Speichern
          </button>
        </Sheet>
      )}

      {showLib && <Library onClose={() => setShowLib(false)} />}

      {showHistory && (
        <Sheet title="Verlauf" onClose={() => (setShowHistory(false), setDetail(null))}>
          {detail ? (
            <>
              <p className="muted" style={{ marginTop: 0 }}>
                {longDate(detail.date)} · {detail.plan.parts.map(partLabel).join(', ')}
              </p>
              {detail.plan.items.map((it, i) => {
                const done = detail.logs[i]?.filter((s) => s.done) ?? [];
                if (!done.length) return null;
                return (
                  <div className="card" key={i} style={{ marginBottom: 8, padding: 12 }}>
                    <h3>{byId.get(it.exerciseId)?.name}</h3>
                    <div className="muted small">
                      {it.seconds
                        ? `${done.length} × ${it.seconds} s`
                        : done.map((s) => (s.weight != null ? `${s.weight.toLocaleString('de-AT')} kg × ${s.reps ?? '–'}` : `${s.reps ?? '✓'} Wdh.`)).join(', ')}
                    </div>
                  </div>
                );
              })}
              <div className="row">
                <button className="btn grow" onClick={() => setDetail(null)}>
                  Zurück
                </button>
                <button
                  className="btn danger"
                  aria-label="Training löschen"
                  onClick={async () => {
                    await db.workouts.delete(detail.id!);
                    setDetail(null);
                    toast('Training gelöscht');
                  }}
                >
                  <IconTrash size={20} />
                </button>
              </div>
            </>
          ) : history?.length ? (
            <div className="card tight">
              {history.map((h) => (
                <button className="list-row" key={h.id} onClick={() => setDetail(h)}>
                  <div className="grow">
                    <div className="title">{longDate(h.date)}</div>
                    <div className="meta">
                      {h.plan.place === 'gym' ? 'Gym' : 'Zuhause'} · {h.plan.parts.map(partLabel).join(', ')} ·{' '}
                      {Math.max(1, Math.round((h.finishedAt! - h.startedAt) / 60000))} Min. · {h.logs.flat().filter((s) => s.done).length} Sätze
                    </div>
                  </div>
                </button>
              ))}
            </div>
          ) : (
            <div className="empty">Noch keine Trainings.</div>
          )}
        </Sheet>
      )}

      {workoutId != null && <WorkoutScreen id={workoutId} onClose={() => setWorkoutId(null)} />}
    </div>
  );
}
