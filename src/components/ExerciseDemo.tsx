import { useEffect, useState } from 'react';
import withImages from '../data/exerciseImages.json';
import { byId } from '../lib/plan';
import { IconPause, IconPlay } from './Icons';

const HAS = new Set<string>(withImages);
export const exerciseImage = (id: string, frame: 0 | 1) => (HAS.has(id) ? `${import.meta.env.BASE_URL}exercises/${id}-${frame}.webp` : null);

/** Ausführung: Anfangs- und Endposition im Wechsel + Schritte in Worten */
export default function ExerciseDemo({ id }: { id: string }) {
  const e = byId.get(id);
  const [frame, setFrame] = useState<0 | 1>(0);
  const [playing, setPlaying] = useState(true);
  const has = HAS.has(id);

  useEffect(() => {
    if (!has || !playing) return;
    const t = window.setInterval(() => setFrame((f) => (f ? 0 : 1)), 1100);
    return () => window.clearInterval(t);
  }, [has, playing]);

  if (!e) return null;
  const steps = e.howto.split(/(?<=[^.\s]{3}[.)])\s+(?=[A-ZÄÖÜ])/);

  return (
    <>
      {has ? (
        <button className="demo" onClick={() => setPlaying((p) => !p)} aria-label={playing ? 'Bild anhalten' : 'Bewegung abspielen'}>
          {([0, 1] as const).map((n) => (
            <img key={n} src={exerciseImage(id, n)!} alt={`${e.name} – ${n ? 'Endposition' : 'Startposition'}`} style={{ opacity: frame === n ? 1 : 0 }} />
          ))}
          <span className="demo-badge">
            {playing ? <IconPause size={14} /> : <IconPlay size={14} />} {frame ? 'Ende' : 'Start'}
          </span>
        </button>
      ) : (
        <p className="info">Für diese Übung gibt es kein passendes Foto.</p>
      )}
      <h3 style={{ margin: '14px 0 6px' }}>So geht's</h3>
      <ol className="steps">
        {steps.map((t) => (
          <li key={t}>{t}</li>
        ))}
      </ol>
    </>
  );
}
