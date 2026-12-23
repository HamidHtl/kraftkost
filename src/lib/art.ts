import { useEffect, useState } from 'react';

// Übungsbilder von RepDB (repdb.co). Welche Bilder es gibt, steht in exercises/index.json
// (wird beim Veröffentlichen erzeugt). Ohne Bild zeigt die App nur den Text.
let index: Promise<Record<string, number>> | null = null;
const loadIndex = (): Promise<Record<string, number>> =>
  (index ??= fetch(`${import.meta.env.BASE_URL}exercises/index.json`)
    .then((r) => (r.ok ? (r.json() as Promise<Record<string, number>>) : ({} as Record<string, number>)))
    .catch(() => ({} as Record<string, number>)));

export const artUrl = (id: string, n: number) => `${import.meta.env.BASE_URL}exercises/${id}-${n}.webp`;

/** Anzahl Bilder für die Übung (0 = keins, 1 = Einzelbild, 2 = Start und Ende) */
export function useArt(id: string): number {
  const [n, setN] = useState(0);
  useEffect(() => {
    let alive = true;
    loadIndex().then((i) => alive && setN(i[id] ?? 0));
    return () => {
      alive = false;
    };
  }, [id]);
  return n;
}
