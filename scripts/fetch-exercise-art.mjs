// Lädt die Übungsbilder von RepDB (Free Tier, Namensnennung nötig) nach public/exercises/.
// Die Bilder werden NICHT ins Git-Repo eingecheckt (Lizenz: keine Weitergabe als Datensatz);
// sie werden beim Bauen/Veröffentlichen geholt. Aufruf: npm run art
// Fehlt ein Bild oder der Download, zeigt die App für diese Übung nur den Text.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const RAW = 'https://raw.githubusercontent.com/RepDB/exercise-dataset/main/';
const MAP = JSON.parse(readFileSync(new URL('../src/data/exerciseArt.json', import.meta.url), 'utf8'));
const OUT = new URL('../public/exercises/', import.meta.url);
mkdirSync(OUT, { recursive: true });

const YU = 'https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises/'; // Unlicense (gemeinfrei)
const get = async (path) => {
  const res = await fetch(RAW + path, { signal: AbortSignal.timeout(40000) });
  if (!res.ok) throw new Error('HTTP ' + res.status);
  return res;
};

let index = {};
const failed = [];
try {
  const data = await (await get('exercises.json')).json();
  const list = Array.isArray(data) ? data : data.exercises;
  const by = new Map(list.map((x) => [x.id, x.images?.flat ?? {}]));
  const jobs = Object.entries(MAP).map(([id, src]) => {
    if (src.startsWith('yu:')) return { id, yu: src.slice(3), files: [] };
    const f = by.get(src) ?? {};
    const files = f.start && f.peak ? [f.start, f.peak] : f.main ? [f.main] : [];
    return { id, files };
  });
  for (let i = 0; i < jobs.length; i += 8) {
    await Promise.all(
      jobs.slice(i, i + 8).map(async ({ id, files, yu }) => {
        try {
          if (yu) {
            for (const n of [0, 1]) {
              const res = await fetch(`${YU}${yu}/${n}.jpg`, { signal: AbortSignal.timeout(40000) });
              if (!res.ok) throw new Error('HTTP ' + res.status);
              writeFileSync(new URL(`${id}-${n}.jpg`, OUT), Buffer.from(await res.arrayBuffer()));
            }
            index[id] = '2j';
            return;
          }
          if (!files.length) throw new Error('keine Bilder in der Liste');
          for (const [n, file] of files.entries()) writeFileSync(new URL(`${id}-${n}.webp`, OUT), Buffer.from(await (await get(file)).arrayBuffer()));
          index[id] = files.length;
        } catch (e) {
          failed.push(`${id}: ${e.message}`);
        }
      })
    );
  }
} catch (e) {
  failed.push('Liste: ' + e.message);
}
writeFileSync(new URL('index.json', OUT), JSON.stringify(index));
console.log(`${Object.keys(index).length} von ${Object.keys(MAP).length} Übungen mit Bild`);
if (failed.length) console.log('Fehlgeschlagen:\n' + failed.join('\n'));
