import { useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, type Photo } from '../db';
import { isoDate, longDate } from '../lib/date';
import { Sheet, useToast } from './UI';
import { IconPlus, IconTrash } from './Icons';

/** Foto verkleinern (längste Seite 1280 px) und als JPEG-Text speichern, damit es wenig Platz braucht */
export async function shrink(file: File, max = 1280): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((res, rej) => {
      const i = new Image();
      i.onload = () => res(i);
      i.onerror = () => rej(new Error('Das Bild konnte nicht gelesen werden.'));
      i.src = url;
    });
    const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
    const c = document.createElement('canvas');
    c.width = Math.round(img.naturalWidth * k);
    c.height = Math.round(img.naturalHeight * k);
    c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
    return c.toDataURL('image/jpeg', 0.82);
  } finally {
    URL.revokeObjectURL(url);
  }
}

async function toFile(p: Photo) {
  const blob = await (await fetch(p.data)).blob();
  return new File([blob], `kraftkost-${p.date}.jpg`, { type: 'image/jpeg' });
}

export default function Photos() {
  const toast = useToast();
  const photos = useLiveQuery(() => db.photos.orderBy('date').reverse().toArray(), []);
  const weights = useLiveQuery(() => db.weights.toArray(), []);
  const camRef = useRef<HTMLInputElement>(null);
  const galRef = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState<Photo | null>(null);
  const [all, setAll] = useState(false);
  const [pick, setPick] = useState<Photo[] | null>(null); // Vergleichsmodus
  const [cmp, setCmp] = useState<[Photo, Photo] | null>(null);

  const kgOn = (date: string) => weights?.find((w) => w.date === date)?.kg;

  const add = async (files: FileList | null) => {
    if (!files?.length) return;
    try {
      for (const f of Array.from(files)) await db.photos.add({ date: isoDate(), data: await shrink(f), createdAt: Date.now() });
      toast(files.length > 1 ? 'Fotos gespeichert' : 'Foto gespeichert');
    } catch (e) {
      toast((e as Error).message);
    }
  };

  const share = async (p: Photo) => {
    try {
      const f = await toFile(p);
      if (navigator.canShare?.({ files: [f] })) await navigator.share({ files: [f], title: 'Fortschrittsfoto' });
      else toast('Teilen wird auf diesem Gerät nicht unterstützt.');
    } catch {
      /* abgebrochen */
    }
  };

  const list = photos ?? [];
  const shown = all ? list : list.slice(0, 6);

  const onTap = (p: Photo) => {
    if (!pick) return setOpen(p);
    const next = pick.some((x) => x.id === p.id) ? pick.filter((x) => x.id !== p.id) : [...pick, p];
    if (next.length === 2) {
      const [a, b] = next.sort((x, y) => x.date.localeCompare(y.date) || x.createdAt - y.createdAt);
      setCmp([a, b]);
      setPick(null);
    } else setPick(next);
  };

  return (
    <div className="card" style={{ marginTop: 12 }}>
      <div className="row between" style={{ marginBottom: 10 }}>
        <b>Fortschrittsfotos</b>
        {list.length > 1 && (
          <button className="btn sm" onClick={() => setPick(pick ? null : [])}>
            {pick ? 'Abbrechen' : 'Vergleichen'}
          </button>
        )}
      </div>
      {pick && <p className="muted small" style={{ margin: '0 0 8px' }}>Tippe zwei Fotos an ({pick.length}/2).</p>}

      {list.length ? (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 6 }}>
          {shown.map((p) => {
            const sel = pick?.some((x) => x.id === p.id);
            return (
              <button key={p.id} onClick={() => onTap(p)} aria-label={`Foto vom ${longDate(p.date)}`} style={{ position: 'relative', padding: 0, borderRadius: 12, overflow: 'hidden', outline: sel ? '3px solid var(--accent)' : 'none' }}>
                <img src={p.data} alt="" style={{ width: '100%', aspectRatio: '3 / 4', objectFit: 'cover', display: 'block' }} />
                <span style={{ position: 'absolute', left: 0, right: 0, bottom: 0, padding: '14px 6px 4px', fontSize: 11, color: '#fff', background: 'linear-gradient(transparent, rgba(0,0,0,.6))', textAlign: 'left' }}>
                  {new Date(p.date).toLocaleDateString('de-AT', { day: 'numeric', month: 'short' })}
                </span>
              </button>
            );
          })}
        </div>
      ) : (
        <p className="muted small" style={{ margin: 0 }}>
          Mach alle paar Wochen ein Foto von dir, am besten im gleichen Licht und in der gleichen Pose. Die Fotos bleiben nur auf diesem Handy.
        </p>
      )}

      {list.length > 6 && (
        <button className="btn sm" style={{ marginTop: 10 }} onClick={() => setAll(!all)}>
          {all ? 'Weniger anzeigen' : `Alle ${list.length} anzeigen`}
        </button>
      )}

      <div className="grid2" style={{ marginTop: 12 }}>
        <button className="btn" onClick={() => camRef.current?.click()}>
          <IconPlus size={18} /> Aufnehmen
        </button>
        <button className="btn" onClick={() => galRef.current?.click()}>
          Aus Galerie
        </button>
      </div>
      <input ref={camRef} type="file" accept="image/*" capture="environment" hidden onChange={(e) => (add(e.target.files), (e.target.value = ''))} />
      <input ref={galRef} type="file" accept="image/*" multiple hidden onChange={(e) => (add(e.target.files), (e.target.value = ''))} />

      {open && (
        <Sheet title={longDate(open.date)} onClose={() => setOpen(null)}>
          <img src={open.data} alt="Fortschrittsfoto" style={{ width: '100%', borderRadius: 14, display: 'block', maxHeight: '60vh', objectFit: 'contain', background: 'var(--line)' }} />
          {kgOn(open.date) != null && <p className="muted" style={{ margin: '10px 0 0' }}>Gewicht an diesem Tag: {kgOn(open.date)!.toLocaleString('de-AT')} kg</p>}
          <div className="row" style={{ marginTop: 12 }}>
            <button className="btn primary grow" onClick={() => share(open)}>
              Teilen oder senden
            </button>
            <button
              className="btn danger"
              aria-label="Foto löschen"
              onClick={async () => {
                await db.photos.delete(open.id!);
                setOpen(null);
                toast('Foto gelöscht');
              }}
            >
              <IconTrash size={20} />
            </button>
          </div>
        </Sheet>
      )}

      {cmp && (
        <Sheet title="Vergleich" onClose={() => setCmp(null)}>
          <div className="grid2" style={{ gap: 8 }}>
            {cmp.map((p, i) => (
              <div key={p.id}>
                <img src={p.data} alt={i ? 'Später' : 'Früher'} style={{ width: '100%', aspectRatio: '3 / 4', objectFit: 'cover', borderRadius: 12, display: 'block' }} />
                <div className="small center" style={{ marginTop: 6 }}>
                  <b>{i ? 'Später' : 'Früher'}</b>
                  <br />
                  {new Date(p.date).toLocaleDateString('de-AT', { day: 'numeric', month: 'short', year: 'numeric' })}
                  {kgOn(p.date) != null && <div className="muted">{kgOn(p.date)!.toLocaleString('de-AT')} kg</div>}
                </div>
              </div>
            ))}
          </div>
        </Sheet>
      )}
    </div>
  );
}
