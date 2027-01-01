import { useEffect, useRef, useState } from 'react';
import { db } from '../db';
import { invalidateFoods } from '../lib/foods';
import { codeVariants, isValidGtin, lookupBarcode } from '../lib/online';
import { useBackClose } from './UI';
import { IconClose } from './Icons';
import type { Food } from '../types';

declare global {
  interface Window {
    BarcodeDetector?: any;
  }
}

const FORMATS = ['ean_13', 'ean_8', 'upc_a', 'upc_e'];

/**
 * Barcode-Scanner.
 * - Kamera in hoher Auflösung, Dauer-Autofokus, Zoom, Taschenlampe, Tippen = neu scharfstellen
 * - Erkennung: eingebauter BarcodeDetector von Chrome; zusätzlich (oder wenn es ihn nicht gibt) ZXing
 * - Prüfziffer wird kontrolliert, damit nichts falsch gelesen wird
 * - Nummer lässt sich auch von Hand eintippen
 * - Produktdaten: lokale Datenbank, sonst Open Food Facts (ganz Europa, braucht Internet)
 */
export default function Scanner({
  onClose,
  onFound,
  onUnknown
}: {
  onClose: () => void;
  onFound: (f: Food) => void;
  onUnknown: (code: string) => void;
}) {
  useBackClose(onClose);
  const video = useRef<HTMLVideoElement>(null);
  const track = useRef<MediaStreamTrack | null>(null);
  const done = useRef(false);
  const restart = useRef<() => void>(() => {});
  const [status, setStatus] = useState('Kamera wird gestartet …');
  const [torchAvail, setTorchAvail] = useState(false);
  const [torch, setTorch] = useState(false);
  const [zoomCaps, setZoomCaps] = useState<{ min: number; max: number; step: number } | null>(null);
  const [zoom, setZoom] = useState(1);
  const [manual, setManual] = useState('');

  useEffect(() => {
    let stream: MediaStream | null = null;
    let timer = 0;
    let stopped = false;
    let detector: any = null;
    let zx: any = null;
    let zxLoading = false;
    let startedAt = Date.now();
    let tickNo = 0;
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d', { willReadFrequently: true });

    const loadZx = async () => {
      zxLoading = true;
      try {
        const m = await import('@zxing/library');
        const reader = new m.MultiFormatReader();
        const hints = new Map<any, any>();
        hints.set(m.DecodeHintType.POSSIBLE_FORMATS, [m.BarcodeFormat.EAN_13, m.BarcodeFormat.EAN_8, m.BarcodeFormat.UPC_A]);
        hints.set(m.DecodeHintType.TRY_HARDER, true);
        reader.setHints(hints);
        zx = { m, reader };
      } catch {
        zxLoading = false;
      }
    };

    // ZXing auf dem mittleren Bildausschnitt (schneller und genauer als das ganze Bild)
    const zxDecode = (v: HTMLVideoElement): string | null => {
      if (!zx || !ctx) return null;
      const w = v.videoWidth;
      const h = v.videoHeight;
      const cw = Math.round(w * 0.92);
      const ch = Math.round(h * 0.55);
      const scale = Math.min(1, 1280 / cw);
      canvas.width = Math.round(cw * scale);
      canvas.height = Math.round(ch * scale);
      ctx.drawImage(v, (w - cw) / 2, (h - ch) / 2, cw, ch, 0, 0, canvas.width, canvas.height);
      const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const lum = new Uint8ClampedArray(canvas.width * canvas.height);
      for (let i = 0, j = 0; i < img.data.length; i += 4, j++) {
        lum[j] = (img.data[i] * 77 + img.data[i + 1] * 150 + img.data[i + 2] * 29) >> 8;
      }
      const src = new zx.m.RGBLuminanceSource(lum, canvas.width, canvas.height);
      const bmp = new zx.m.BinaryBitmap(new zx.m.HybridBinarizer(src));
      try {
        return zx.reader.decode(bmp).getText();
      } catch {
        return null;
      } finally {
        zx.reader.reset?.();
      }
    };

    const tick = async () => {
      if (stopped || done.current) return;
      const v = video.current;
      if (v && v.readyState >= 2 && v.videoWidth) {
        tickNo++;
        let code: string | null = null;
        try {
          if (detector) {
            const res = await detector.detect(v);
            const hit = res.find((r: any) => r.format === 'upc_e' || isValidGtin(String(r.rawValue)));
            if (hit) code = String(hit.rawValue);
          }
          // ZXing: als Ersatz ohne BarcodeDetector, sonst wenn es nach 2,5 s noch nichts gibt
          const useZx = !detector || Date.now() - startedAt > 2500;
          if (!code && useZx) {
            if (!zx && !zxLoading) loadZx();
            else if (zx && tickNo % 2 === 0) {
              const c = zxDecode(v);
              if (c && isValidGtin(c)) code = c;
            }
          }
        } catch {
          /* nächster Versuch */
        }
        if (code) {
          done.current = true;
          navigator.vibrate?.(60);
          lookup(code);
          return;
        }
      }
      timer = window.setTimeout(tick, 90);
    };

    restart.current = () => {
      done.current = false;
      startedAt = Date.now();
      window.clearTimeout(timer);
      setStatus('Barcode ruhig in den Rahmen halten');
      tick();
    };

    (async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } },
          audio: false
        });
      } catch (e) {
        const name = (e as Error).name;
        setStatus(
          name === 'NotAllowedError'
            ? 'Kamera blockiert. Erlaube sie in Chrome (Schloss neben der Adresse) – oder tippe die Nummer unten ein.'
            : 'Kamera nicht verfügbar – tippe die Nummer unten ein.'
        );
        return;
      }
      if (stopped) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      const t = stream.getVideoTracks()[0];
      track.current = t;
      const caps: any = t.getCapabilities?.() ?? {};
      try {
        const adv: any = {};
        if (caps.focusMode?.includes('continuous')) adv.focusMode = 'continuous';
        if (caps.exposureMode?.includes('continuous')) adv.exposureMode = 'continuous';
        if (Object.keys(adv).length) await t.applyConstraints({ advanced: [adv] } as any);
      } catch {
        /* nicht überall möglich */
      }
      if (caps.zoom) {
        const z = { min: caps.zoom.min ?? 1, max: caps.zoom.max ?? 1, step: caps.zoom.step || 0.1 };
        if (z.max > z.min) {
          setZoomCaps(z);
          const start = Math.min(z.max, Math.max(z.min, 1.6));
          setZoom(start);
          t.applyConstraints({ advanced: [{ zoom: start }] } as any).catch(() => {});
        }
      }
      if (caps.torch) setTorchAvail(true);

      if (window.BarcodeDetector) {
        try {
          const supported: string[] = (await window.BarcodeDetector.getSupportedFormats?.()) ?? FORMATS;
          const formats = FORMATS.filter((f) => supported.includes(f));
          if (formats.length) detector = new window.BarcodeDetector({ formats });
        } catch {
          detector = null;
        }
      }
      if (!detector) loadZx();
      if (!video.current) return;
      video.current.srcObject = stream;
      try {
        await video.current.play();
      } catch {
        /* Autoplay wird über muted/playsInline erlaubt */
      }
      restart.current();
    })();

    return () => {
      stopped = true;
      window.clearTimeout(timer);
      stream?.getTracks().forEach((t) => t.stop());
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const lookup = async (code: string) => {
    setStatus(`Code ${code} – suche …`);
    for (const c of codeVariants(code)) {
      const local = await db.foods.where('barcode').equals(c).first();
      if (local) return onFound(local);
    }
    try {
      const food = await lookupBarcode(code);
      if (!food) return onUnknown(code);
      await db.foods.put(food);
      invalidateFoods();
      onFound(food);
    } catch {
      setStatus(
        navigator.onLine
          ? 'Open Food Facts antwortet gerade nicht. Gleich neuer Versuch …'
          : 'Kein Internet – nur Produkte aus der eingebauten Liste werden erkannt.'
      );
      window.setTimeout(() => restart.current(), 2500);
    }
  };

  const applyAdv = (adv: Record<string, unknown>) => track.current?.applyConstraints({ advanced: [adv] } as any).catch(() => {});

  const toggleTorch = () => {
    const on = !torch;
    setTorch(on);
    applyAdv({ torch: on });
  };

  const onZoom = (v: number) => {
    setZoom(v);
    applyAdv({ zoom: v });
  };

  // Tippen auf das Bild: neu scharfstellen
  const refocus = async () => {
    const caps: any = track.current?.getCapabilities?.() ?? {};
    if (caps.focusMode?.includes('single-shot')) {
      await applyAdv({ focusMode: 'single-shot' });
      window.setTimeout(() => caps.focusMode?.includes('continuous') && applyAdv({ focusMode: 'continuous' }), 1500);
    } else if (caps.focusMode?.includes('continuous')) {
      await applyAdv({ focusMode: 'manual' });
      window.setTimeout(() => applyAdv({ focusMode: 'continuous' }), 300);
    }
  };

  const submitManual = (e: React.FormEvent) => {
    e.preventDefault();
    const code = manual.replace(/\D/g, '');
    if (code.length < 8) {
      setStatus('Bitte die ganze Nummer unter dem Strichcode eintippen (8 bis 14 Ziffern).');
      return;
    }
    done.current = true;
    lookup(code);
  };

  return (
    <div className="layer" style={{ background: '#000', zIndex: 50 }}>
      <video
        ref={video}
        playsInline
        muted
        onClick={refocus}
        style={{ width: '100%', height: '100%', objectFit: 'cover' }}
      />
      <div
        style={{
          position: 'absolute',
          left: '6%',
          right: '6%',
          top: '30%',
          height: '24%',
          border: '3px solid var(--accent)',
          borderRadius: 20,
          pointerEvents: 'none',
          boxShadow: '0 0 0 9999px rgba(0,0,0,.35)'
        }}
      />
      {torchAvail && (
        <button
          className="btn sm"
          style={{ position: 'absolute', right: 16, top: 'calc(16px + var(--safe-t, 0px))', background: torch ? 'var(--accent)' : 'rgba(23,26,33,.9)', color: torch ? 'var(--on-accent)' : 'var(--text)' }}
          onClick={toggleTorch}
          aria-pressed={torch}
        >
          Licht {torch ? 'aus' : 'an'}
        </button>
      )}
      <div style={{ position: 'absolute', left: 16, right: 16, bottom: 'calc(20px + var(--safe-b))', display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div className="info" style={{ background: 'rgba(23,26,33,.92)', color: 'var(--text)', textAlign: 'center' }}>
          {status}
          <div style={{ color: 'var(--muted)', fontSize: 13, marginTop: 4 }}>
            15 bis 25 cm Abstand · Bild antippen zum Scharfstellen
          </div>
        </div>
        {zoomCaps && (
          <label className="info" style={{ background: 'rgba(23,26,33,.92)', display: 'flex', alignItems: 'center', gap: 12, color: 'var(--text)' }}>
            <span>Zoom</span>
            <input
              type="range"
              min={zoomCaps.min}
              max={zoomCaps.max}
              step={zoomCaps.step}
              value={zoom}
              onChange={(e) => onZoom(Number(e.target.value))}
              style={{ flex: 1 }}
              aria-label="Zoom"
            />
          </label>
        )}
        <form onSubmit={submitManual} style={{ display: 'flex', gap: 8 }}>
          <input
            className="input"
            inputMode="numeric"
            pattern="[0-9]*"
            placeholder="Nummer eintippen"
            value={manual}
            onChange={(e) => setManual(e.target.value)}
            aria-label="Barcode-Nummer"
            style={{ flex: 1 }}
          />
          <button className="btn primary" type="submit">
            Suchen
          </button>
        </form>
        <button className="btn block" onClick={onClose}>
          <IconClose size={20} /> Abbrechen
        </button>
      </div>
    </div>
  );
}
