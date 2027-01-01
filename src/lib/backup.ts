import { db } from '../db';

const FORMAT = 'kraftkost-backup';

/** Exportiert alle persönlichen Daten (ohne die eingebaute Lebensmitteldatenbank) */
export async function exportBackup() {
  const data = {
    format: FORMAT,
    version: 1,
    exportedAt: new Date().toISOString(),
    kv: await db.kv.toArray(),
    entries: await db.entries.toArray(),
    water: await db.water.toArray(),
    favorites: await db.favorites.toArray(),
    customFoods: await db.foods.where('custom').equals(1).toArray(),
    workouts: await db.workouts.toArray(),
    lastSets: await db.lastSets.toArray(),
    weights: await db.weights.toArray(),
    photos: await db.photos.toArray(),
    foodPhotos: await db.foodPhotos.toArray()
  };
  const blob = new Blob([JSON.stringify(data)], { type: 'application/json' });
  const name = `kraftkost-backup-${new Date().toISOString().slice(0, 10)}.json`;

  // Android: Teilen-Dialog (z. B. in Google Drive speichern), sonst Download
  const file = new File([blob], name, { type: 'application/json' });
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: 'Kraftkost Backup' });
      return 'shared';
    } catch (e) {
      if ((e as Error).name === 'AbortError') return 'aborted';
    }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
  await db.kv.put({ key: 'lastBackup', value: Date.now() });
  return 'downloaded';
}

/** Importiert ein Backup. Bestehende Daten werden ersetzt (alles in einer Transaktion). */
export async function importBackup(file: File) {
  const text = await file.text();
  let data: any;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error('Die Datei ist kein gültiges JSON.');
  }
  if (data?.format !== FORMAT) throw new Error('Das ist kein Kraftkost-Backup.');

  await db.transaction('rw', [db.kv, db.entries, db.water, db.favorites, db.foods, db.workouts, db.lastSets, db.weights, db.photos, db.foodPhotos], async () => {
    const keepFoodVersion = await db.kv.get('foodDbVersion');
    await Promise.all([
      db.kv.clear(),
      db.entries.clear(),
      db.water.clear(),
      db.favorites.clear(),
      db.workouts.clear(),
      db.lastSets.clear(),
      db.weights.clear(),
      db.photos.clear(),
      db.foodPhotos.clear(),
      db.foods.where('custom').equals(1).delete()
    ]);
    await db.kv.bulkPut((data.kv ?? []).filter((r: any) => r.key !== 'foodDbVersion'));
    if (keepFoodVersion) await db.kv.put(keepFoodVersion);
    await db.entries.bulkAdd(data.entries ?? []);
    await db.water.bulkPut(data.water ?? []);
    await db.favorites.bulkPut(data.favorites ?? []);
    await db.foods.bulkPut(data.customFoods ?? []);
    await db.workouts.bulkAdd(data.workouts ?? []);
    await db.lastSets.bulkPut(data.lastSets ?? []);
    await db.weights.bulkPut(data.weights ?? []);
    await db.photos.bulkAdd(data.photos ?? []);
    await db.foodPhotos.bulkPut(data.foodPhotos ?? []);
  });
  return {
    entries: (data.entries ?? []).length,
    workouts: (data.workouts ?? []).length
  };
}
