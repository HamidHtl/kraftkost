import { useEffect, useRef, useState } from 'react';
import { db } from '../db';
import { byId, partLabel } from '../lib/plan';
import { useBackClose, Sheet } from '../components/UI';
import { IconBack, IconCheck, IconSkip, IconPlus } from '../components/Icons';
import type { SetLog, Workout } from '../types';
import ExerciseDemo from '../components/ExerciseDemo';
import Thumb from '../components/Thumb';
import FavButton from '../components/FavButton';
import { suggestLoad } from '../lib/progress';
import { finished, setSoundOn, soundOn, tick, unlockAudio } from '../lib/sound';

interface Timer {
  endsAt: number;
  total: number;
  label: string;
  kind: 'rest' | 'work';
}

export default function WorkoutScreen({ id, onClose }: { id: number; onClose: () => void }) {
  useBackClose(onClose);
  const [w, setW] = useState<Workout | null>(null);
  const [last, setLast] = useState<Record<string, { date: string; sets: SetLog[] }>>({});
  const [timer, setTimer] = useState<Timer | null>(null);
  const [now, setNow] = useState(Date.now());
  const [howto, setHowto] = useState<string | null>(null);
  const wRef = useRef<Workout | null>(null);
  const [sound, setSound] = useState(soundOn());

  useEffect(() => {
    (async () => {
      const row = await db.workouts.get(id);
      if (!row) return onClose();
      const others = (await db.workouts.orderBy('startedAt').reverse().toArray()).filter((o) => o.id !== id);
      const map: typeof last = {};
      for (const { exerciseId } of row.plan.items) {
        for (const o of others) {
          const i = o.plan.items.findIndex((x) => x.exerciseId === exerciseId);
          const sets = i < 0 ? [] : o.logs[i].filter((s) => s.done);
          if (sets.length) {
            map[exerciseId] = { date: o.date, sets };
            break;
          }
        }
      }
      setLast(map);
      wRef.current = row;
      setW(row);
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  // Bildschirm während des Trainings anlassen
  useEffect(() => {
    let lock: any = null;
    const request = async () => {
      try {
        if (document.visibilityState === 'visible') lock = await (navigator as any).wakeLock?.request('screen');
      } catch {
        /* nicht unterstützt */
      }
    };
    request();
    document.addEventListener('visibilitychange', request);
    return () => {
      document.removeEventListener('visibilitychange', request);
      lock?.release?.();
    };
  }, []);

  // Timer läuft über die Uhrzeit (bleibt auch nach Hintergrund korrekt)
  useEffect(() => {
    if (!timer) return;
    const tick = () => setNow(Date.now());
    tick();
    const iv = window.setInterval(tick, 250);
    document.addEventListener('visibilitychange', tick);
    return () => {
      window.clearInterval(iv);
      document.removeEventListener('visibilitychange', tick);
    };
  }, [timer]);

  const left = timer ? Math.max(0, Math.ceil((timer.endsAt - now) / 1000)) : 0;
  useEffect(() => {
    if (timer && now >= timer.endsAt) {
      navigator.vibrate?.(timer.kind === 'rest' ? [300, 150, 300] : [600]);
      if (soundOn()) finished();
      setTimer(null);
    }
  }, [now, timer]);

  // Die letzten 3 Sekunden mit leisem Ticken
  useEffect(() => {
    if (timer && left > 0 && left <= 3 && soundOn()) tick();
  }, [left, timer]);

  if (!w) return <div className="layer" />;
  const plan = w.plan;
  const gym = plan.place === 'gym';
  const circuit = plan.style === 'circuit';
  const tipOf = (i: number) => (gym ? suggestLoad(byId.get(plan.items[i].exerciseId), plan.items[i], last[plan.items[i].exerciseId]?.sets) : null);
  const startTimer = (seconds: number, label: string, kind: Timer['kind']) => {
    unlockAudio();
    setNow(Date.now());
    setTimer({ endsAt: Date.now() + seconds * 1000, total: seconds, label, kind });
  };

  // jede Änderung sofort speichern
  const update = (i: number, s: number, patch: Partial<SetLog>) => {
    const cur = wRef.current!;
    const logs = cur.logs.map((l) => l.slice());
    logs[i][s] = { ...logs[i][s], ...patch };
    const next = { ...cur, logs };
    wRef.current = next;
    setW(next);
    db.workouts.put(next);
  };

  const toggle = (i: number, s: number) => {
    const done = !wRef.current!.logs[i][s].done;
    const prevSet = s > 0 ? wRef.current!.logs[i][s - 1] : undefined;
    const lastSet = last[plan.items[i].exerciseId]?.sets[s];
    const cur = wRef.current!.logs[i][s];
    update(i, s, {
      done,
      // leere Felder beim Abhaken mit dem letzten Wert füllen
      weight: done && gym ? cur.weight ?? prevSet?.weight ?? tipOf(i)?.weight ?? lastSet?.weight : cur.weight,
      reps: done && !plan.items[i].seconds ? cur.reps ?? prevSet?.reps ?? lastSet?.reps : cur.reps
    });
    if (!done) return;
    navigator.vibrate?.(40);
    const it = plan.items[i];
    if (circuit) {
      const lastStation = i === plan.items.length - 1;
      if (!(lastStation && s === it.sets - 1)) startTimer(lastStation ? plan.roundRest! : it.rest, lastStation ? 'Rundenpause' : 'Pause', 'rest');
    } else startTimer(it.rest, 'Pause', 'rest');
  };

  const total = w.logs.reduce((a, l) => a + l.length, 0);
  const doneCount = w.logs.reduce((a, l) => a + l.filter((x) => x.done).length, 0);

  const finish = async () => {
    if (doneCount === 0) await db.workouts.delete(id);
    else await db.workouts.put({ ...wRef.current!, finishedAt: Date.now() });
    onClose();
  };

  // Zirkel: Runde für Runde; klassisch: Übung für Übung
  const setRow = (i: number, s: number, label: string) => {
    const it = plan.items[i];
    const log = w.logs[i][s];
    const prev = last[it.exerciseId]?.sets[s];
    return (
      <div className="row" key={`${i}-${s}`} style={{ minHeight: 52, gap: 8 }}>
        <span className="muted small" style={{ width: 52, flex: '0 0 52px' }}>
          {label}
        </span>
        {it.seconds ? (
          <button className="btn sm grow" onClick={() => startTimer(it.seconds!, byId.get(it.exerciseId)?.name ?? '', 'work')}>
            {it.seconds} s Timer
          </button>
        ) : (
          <>
            {gym && (
              <NumInput label="Gewicht in kg" suffix="kg" value={log.weight} placeholder={tipOf(i)?.weight ?? prev?.weight} onChange={(v) => update(i, s, { weight: v })} />
            )}
            <NumInput label="Wiederholungen" suffix="Wdh." value={log.reps} placeholder={prev?.reps} onChange={(v) => update(i, s, { reps: v })} />
          </>
        )}
        <button
          className={'icon-btn ' + (log.done ? 'accent' : 'filled')}
          onClick={() => toggle(i, s)}
          aria-pressed={log.done}
          aria-label={log.done ? 'Satz erledigt' : 'Satz abhaken'}
        >
          <IconCheck />
        </button>
      </div>
    );
  };

  const lastText = (exId: string) => {
    const l = last[exId];
    if (!l) return null;
    const parts = l.sets
      .filter((s) => s.reps != null || s.weight != null)
      .map((s) => (s.weight != null ? `${s.weight.toLocaleString('de-AT')} kg × ${s.reps ?? '–'}` : `${s.reps}`));
    return parts.length ? `Letztes Mal: ${parts.join(', ')}` : null;
  };

  const head = (i: number) => {
    const it = plan.items[i];
    const e = byId.get(it.exerciseId);
    return (
      <div className="row" style={{ marginBottom: 6 }}>
        <div className="grow">
          <h3>{e?.name ?? it.exerciseId}</h3>
          <div className="muted small">
            {e && partLabel(e.target)} · {circuit ? `${it.seconds} s` : `${it.sets} × ${it.seconds ? it.seconds + ' s' : it.reps}`} · {it.rest} s Pause
          </div>
          {!it.seconds && lastText(it.exerciseId) && <div className="small" style={{ color: 'var(--accent)' }}>{lastText(it.exerciseId)}</div>}
          {tipOf(i) && <div className="small" style={{ fontWeight: 600 }}>{tipOf(i)!.text}</div>}
        </div>
        <button aria-label="Ausführung ansehen" onClick={() => setHowto(it.exerciseId)}>
          <Thumb id={it.exerciseId} />
        </button>
      </div>
    );
  };

  return (
    <div className="layer">
      <div className="layer-inner" style={{ paddingBottom: 180 }}>
        <div className="sticky-top">
          <div className="head" style={{ marginBottom: 0 }}>
            <button className="icon-btn" onClick={onClose} aria-label="Zurück (Training bleibt gespeichert)">
              <IconBack />
            </button>
            <h1 style={{ fontSize: 20 }}>Training</h1>
            <button
              className="btn sm"
              aria-pressed={sound}
              onClick={() => {
                const on = !sound;
                setSound(on);
                setSoundOn(on);
                if (on) unlockAudio();
              }}
            >
              Ton {sound ? 'an' : 'aus'}
            </button>
            <span className="muted small">
              {doneCount}/{total} Sätze
            </span>
          </div>
          <div style={{ height: 6, borderRadius: 3, background: 'var(--line)', overflow: 'hidden' }}>
            <div style={{ width: `${total ? (doneCount / total) * 100 : 0}%`, height: '100%', background: 'var(--accent)' }} />
          </div>
        </div>

        <div className="card" style={{ marginTop: 8 }}>
          <h3 style={{ marginBottom: 6 }}>Aufwärmen</h3>
          <ul className="muted small" style={{ margin: 0, paddingLeft: 18 }}>
            {plan.warmup.map((x) => (
              <li key={x}>{x}</li>
            ))}
          </ul>
        </div>

        {circuit ? (
          <>
            <h2>Stationen</h2>
            <div className="card tight">
              {plan.items.map((_, i) => (
                <div key={i} style={{ padding: '10px 16px', borderTop: i ? '1px solid var(--line)' : 0 }}>
                  {head(i)}
                </div>
              ))}
            </div>
            {Array.from({ length: plan.rounds! }, (_, r) => (
              <div key={r}>
                <h2>
                  Runde {r + 1} von {plan.rounds}
                </h2>
                <div className="card">{plan.items.map((_, i) => setRow(i, r, `Stat. ${i + 1}`))}</div>
              </div>
            ))}
          </>
        ) : (
          plan.items.map((it, i) => (
            <div className="card" key={it.exerciseId} style={{ marginTop: 12 }}>
              {head(i)}
              {w.logs[i].map((_, s) => setRow(i, s, `Satz ${s + 1}`))}
            </div>
          ))
        )}

        <button className="btn primary block" style={{ marginTop: 20 }} onClick={finish}>
          {doneCount ? 'Training beenden' : 'Training verwerfen'}
        </button>
      </div>

      {timer && (
        <div className="footer-bar no-tab" style={{ zIndex: 35 }}>
          <div className="footer-bar-inner">
            <div className="card grow row" style={{ padding: 10, borderColor: 'var(--accent)' }}>
              <div className="grow" style={{ paddingLeft: 6 }}>
                <div className="muted small ellipsis" style={{ maxWidth: 160 }}>
                  {timer.label}
                </div>
                <div style={{ fontSize: 34, fontWeight: 750, fontVariantNumeric: 'tabular-nums', lineHeight: 1.1 }} role="timer">
                  {Math.floor(left / 60)}:{String(left % 60).padStart(2, '0')}
                </div>
              </div>
              <button className="btn sm" onClick={() => setTimer({ ...timer, endsAt: timer.endsAt + 15000 })}>
                <IconPlus size={16} /> 15 s
              </button>
              <button className="btn sm" onClick={() => setTimer(null)}>
                <IconSkip size={16} /> Weiter
              </button>
            </div>
          </div>
        </div>
      )}

      {howto && (
        <Sheet title={byId.get(howto)?.name} onClose={() => setHowto(null)}>
          <ExerciseDemo id={howto} />
          <p className="muted small">Gerät: {byId.get(howto)?.equipment}</p>
          <FavButton id={howto} />
        </Sheet>
      )}
    </div>
  );
}

function NumInput({
  value,
  placeholder,
  onChange,
  suffix,
  label
}: {
  value?: number;
  placeholder?: number;
  onChange: (v: number | undefined) => void;
  suffix: string;
  label: string;
}) {
  const [text, setText] = useState<string | null>(null);
  return (
    <div style={{ position: 'relative', flex: 1, minWidth: 0 }}>
      <input
        className="input"
        style={{ minHeight: 44, paddingRight: 44 }}
        inputMode="decimal"
        aria-label={label}
        value={text ?? (value != null ? value.toLocaleString('de-AT') : '')}
        placeholder={placeholder != null ? String(placeholder).replace('.', ',') : ''}
        onFocus={(e) => e.target.select()}
        onChange={(e) => {
          setText(e.target.value);
          const v = parseFloat(e.target.value.replace(',', '.'));
          onChange(Number.isFinite(v) ? v : undefined);
        }}
        onBlur={() => setText(null)}
      />
      <span className="muted tiny" style={{ position: 'absolute', right: 10, top: 14 }}>
        {suffix}
      </span>
    </div>
  );
}
