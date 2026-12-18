import { useEffect, useRef, useState } from 'react';
import { db } from '../db';
import { invalidateFoods } from '../lib/foods';
import { isoDate } from '../lib/date';
import { useBackClose } from './UI';
import { IconClose } from './Icons';
import type { Food } from '../types';

declare global {
  interface Window {
    BarcodeDetector?: any;
  }
}

/** Barcode-Scanner: BarcodeDetector-API + Open Food Facts (nur online) */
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
  const [status, setStatus] = useState('Kamera wird gestartet …');
  const done = useRef(false);

  useEffect(() => {
    let stream: MediaStream | null = null;
    let timer = 0;
    (async () => {
      try {
        const detector = new window.BarcodeDetector({ formats: ['ean_13', 'ean_8', 'upc_a', 'upc_e'] });
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false });
        if (!video.current) return;
        video.current.srcObject = stream;
        await video.current.play();
        setStatus('Barcode in den Rahmen halten');
        const tick = async () => {
          if (done.current || !video.current) return;
          try {
            const codes = await detector.detect(video.current);
            if (codes.length) {
              done.current = true;
              navigator.vibrate?.(60);
              await lookup(codes[0].rawValue);
              return;
            }
          } catch {
            /* nächster Versuch */
          }
          timer = window.setTimeout(tick, 250);
        };
        tick();
      } catch (e) {
        setStatus('Kamera nicht verfügbar: ' + (e as Error).message);
      }
    })();
    return () => {
      window.clearTimeout(timer);
      stream?.getTracks().forEach((t) => t.stop());
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const lookup = async (code: string) => {
    setStatus(`Code ${code} – suche …`);
    const local = await db.foods.where('barcode').equals(code).first();
    if (local) return onFound(local);
    if (!navigator.onLine) {
      setStatus('Offline – Produkt nicht in der lokalen Datenbank');
      return onUnknown(code);
    }
    try {
      const res = await fetch(
        `https://world.openfoodfacts.org/api/v2/product/${code}?fields=product_name,product_name_de,brands,nutriments,serving_quantity,quantity`
      );
      const data = await res.json();
      const p = data?.product;
      const n = p?.nutriments;
      const kcal = n?.['energy-kcal_100g'] ?? (n?.energy_100g != null ? n.energy_100g / 4.184 : null);
      if (!p || kcal == null) return onUnknown(code);
      const num = (k: string) => (n[k] == null || n[k] === '' ? null : Math.round(Number(n[k]) * 10) / 10);
      const food: Food = {
        id: 'scan-' + code,
        name: p.product_name_de || p.product_name || 'Produkt ' + code,
        brand: (p.brands || '').split(',')[0].trim() || undefined,
        category: 'Gescannt',
        ref: '100g',
        refG: 100,
        portionG: Number(p.serving_quantity) > 0 ? Math.round(Number(p.serving_quantity)) : undefined,
        portionLabel: Number(p.serving_quantity) > 0 ? '1 Portion' : undefined,
        kcal: Math.round(kcal),
        protein: num('proteins_100g'),
        carbs: num('carbohydrates_100g'),
        sugar: num('sugars_100g'),
        fat: num('fat_100g'),
        satFat: num('saturated-fat_100g'),
        fiber: num('fiber_100g'),
        salt: num('salt_100g'),
        source: 'Open Food Facts (Scan)',
        sourceUrl: `https://world.openfoodfacts.org/product/${code}`,
        fetched: isoDate(),
        approx: n?.['sugars_100g'] == null || n?.['salt_100g'] == null,
        barcode: code,
        custom: 1
      };
      await db.foods.put(food);
      invalidateFoods();
      onFound(food);
    } catch {
      onUnknown(code);
    }
  };

  return (
    <div className="layer" style={{ background: '#000', zIndex: 50 }}>
      <video ref={video} playsInline muted style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
      <div
        style={{
          position: 'absolute',
          left: '10%',
          right: '10%',
          top: '38%',
          height: '22%',
          border: '3px solid var(--accent)',
          borderRadius: 20
        }}
      />
      <div style={{ position: 'absolute', left: 16, right: 16, bottom: 'calc(32px + var(--safe-b))', textAlign: 'center' }}>
        <div className="info" style={{ background: 'rgba(23,26,33,.9)', color: 'var(--text)', marginBottom: 12 }}>
          {status}
        </div>
        <button className="btn block" onClick={onClose}>
          <IconClose size={20} /> Abbrechen
        </button>
      </div>
    </div>
  );
}
