import { useMemo, useState } from 'react';
import { EXERCISES, PARTS, partLabel } from '../lib/plan';
import { Sheet, useBackClose } from '../components/UI';
import { IconBack, IconSearch } from '../components/Icons';
import ExerciseDemo from '../components/ExerciseDemo';
import Thumb from '../components/Thumb';
import FavButton from '../components/FavButton';
import type { BodyPart } from '../types';

const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

/** Alle Übungen mit Ausführung ansehen */
export default function Library({ onClose }: { onClose: () => void }) {
  useBackClose(onClose);
  const [q, setQ] = useState('');
  const [place, setPlace] = useState<'all' | 'gym' | 'home'>('all');
  const [part, setPart] = useState<BodyPart | 'all'>('all');
  const [open, setOpen] = useState<string | null>(null);

  const list = useMemo(() => {
    const nq = norm(q.trim());
    return EXERCISES.filter((e) => {
      if (place !== 'all' && !e.place.includes(place)) return false;
      if (part !== 'all' && e.target !== part && !e.secondary.includes(part)) return false;
      return !nq || norm(e.name).includes(nq) || norm(e.equipment).includes(nq);
    }).sort((a, b) => a.name.localeCompare(b.name, 'de'));
  }, [q, place, part]);

  const cur = open ? EXERCISES.find((e) => e.id === open) : null;

  return (
    <div className="layer">
      <div className="layer-inner">
        <div className="sticky-top">
          <div className="head" style={{ marginBottom: 4 }}>
            <button className="icon-btn" onClick={onClose} aria-label="Zurück">
              <IconBack />
            </button>
            <h1 style={{ fontSize: 20 }}>Alle Übungen</h1>
            <span className="muted small">{list.length}</span>
          </div>
          <div style={{ position: 'relative' }}>
            <span style={{ position: 'absolute', left: 14, top: 15, color: 'var(--muted)' }}>
              <IconSearch size={22} />
            </span>
            <input className="input" style={{ paddingLeft: 46, borderRadius: 999 }} placeholder="Übung oder Gerät suchen" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Übung suchen" />
          </div>
          <div className="chips scroll" style={{ marginTop: 10 }}>
            {([['all', 'Alle Orte'], ['gym', 'Gym'], ['home', 'Zuhause']] as const).map(([v, l]) => (
              <button key={v} className={'chip' + (place === v ? ' on' : '')} onClick={() => setPlace(v)}>
                {l}
              </button>
            ))}
          </div>
          <div className="chips scroll" style={{ marginTop: 8 }}>
            <button className={'chip' + (part === 'all' ? ' on' : '')} onClick={() => setPart('all')}>
              Alle Körperteile
            </button>
            {PARTS.map((p) => (
              <button key={p.value} className={'chip' + (part === p.value ? ' on' : '')} onClick={() => setPart(p.value)}>
                {p.label}
              </button>
            ))}
          </div>
        </div>

        {list.length ? (
          <div className="card tight" style={{ marginTop: 8 }}>
            {list.map((e) => (
              <button key={e.id} className="list-row" onClick={() => setOpen(e.id)}>
                <Thumb id={e.id} />
                <span className="grow">
                  <span className="title" style={{ display: 'block', lineHeight: 1.3 }}>{e.name}</span>
                  <span className="meta" style={{ display: 'block' }}>
                    {partLabel(e.target)} · {e.equipment}
                  </span>
                </span>
              </button>
            ))}
          </div>
        ) : (
          <div className="empty">Keine Übung gefunden.</div>
        )}
      </div>
      {cur && (
        <Sheet title={cur.name} onClose={() => setOpen(null)}>
          <ExerciseDemo id={cur.id} />
          <FavButton id={cur.id} />
        </Sheet>
      )}
    </div>
  );
}
