import { useState } from 'react';
import { byId, partLabel } from '../lib/plan';
import Figure, { hasFigure } from './Figure';
import { IconPause, IconPlay } from './Icons';

/** Ausführung: animierte Figur + Schritte in Worten */
export default function ExerciseDemo({ id }: { id: string }) {
  const e = byId.get(id);
  const [playing, setPlaying] = useState(true);
  if (!e) return null;
  const steps = e.howto.split(/(?<=[^.\s]{3}[.)])\s+(?=[A-ZÄÖÜ])/);

  return (
    <>
      {hasFigure(id) && (
        <button className="demo" onClick={() => setPlaying((p) => !p)} aria-label={playing ? 'Animation anhalten' : 'Animation abspielen'}>
          <Figure id={id} animate paused={!playing} />
          <span className="demo-badge">{playing ? <IconPause size={14} /> : <IconPlay size={14} />} {playing ? 'Läuft' : 'Pause'}</span>
        </button>
      )}
      <h3 style={{ margin: '14px 0 6px' }}>So geht's</h3>
      <ol className="steps">
        {steps.map((t) => (
          <li key={t}>{t}</li>
        ))}
      </ol>
      <p className="muted small" style={{ marginTop: 12 }}>
        Gerät: {e.equipment} · trainiert: {[e.target, ...e.secondary].map(partLabel).join(', ')}
      </p>
    </>
  );
}
