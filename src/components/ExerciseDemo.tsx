import { useEffect, useState } from 'react';
import { byId, partLabel } from '../lib/plan';
import { artUrl, useArt } from '../lib/art';
import similar from '../data/exerciseArtSimilar.json';
import { IconPause, IconPlay } from './Icons';

/** Ausführung: Bild (Start/Ende im Wechsel) + Schritte in Worten */
export default function ExerciseDemo({ id }: { id: string }) {
  const e = byId.get(id);
  const frames = useArt(id);
  const [frame, setFrame] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [broken, setBroken] = useState(false);

  useEffect(() => {
    if (frames < 2 || !playing) return;
    const t = window.setInterval(() => setFrame((f) => (f ? 0 : 1)), 1100);
    return () => window.clearInterval(t);
  }, [frames, playing]);

  if (!e) return null;
  const steps = e.howto.split(/(?<=[^.\s]{3}[.)])\s+(?=[A-ZÄÖÜ])/);
  const show = frames > 0 && !broken;

  return (
    <>
      {show && (
        <button className="demo" onClick={() => frames > 1 && setPlaying((p) => !p)} aria-label={playing ? 'Bild anhalten' : 'Bewegung abspielen'}>
          {Array.from({ length: frames }, (_, n) => (
            <img key={n} src={artUrl(id, n)} alt={`${e.name} – ${n ? 'Endposition' : 'Startposition'}`} style={{ opacity: frame === n ? 1 : 0 }} onError={() => setBroken(true)} />
          ))}
          {frames > 1 && (
            <span className="demo-badge">
              {playing ? <IconPause size={14} /> : <IconPlay size={14} />} {frame ? 'Ende' : 'Start'}
            </span>
          )}
        </button>
      )}
      {show && similar.includes(id) && (
        <p className="muted tiny" style={{ margin: '8px 4px 0', textAlign: 'center' }}>
          Das Bild zeigt eine ähnliche Übung – die genaue Ausführung steht im Text.
        </p>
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
