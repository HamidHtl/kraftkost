import Dexie, { type Table } from 'dexie';
import type { Entry, Food, Settings, Workout, SetLog } from './types';
import { defaultSettings } from './lib/calc';

export interface KV {
  key: string;
  value: unknown;
}
export interface WaterDay {
  date: string;
  glasses: number;
}
export interface WeightEntry {
  date: string;
  kg: number;
}
export interface Photo {
  id?: number;
  date: string;
  data: string; // verkleinertes JPEG als Data-URL
  createdAt: number;
}
export interface FoodPhoto {
  id: string; // Lebensmittel-ID
  data: string; // verkleinertes JPEG als Data-URL
}
export interface Favorite {
  foodId: string;
  addedAt: number;
}
export interface LastSets {
  exerciseId: string;
  date: string;
  sets: SetLog[];
}

class AppDB extends Dexie {
  foods!: Table<Food, string>;
  entries!: Table<Entry, number>;
  water!: Table<WaterDay, string>;
  favorites!: Table<Favorite, string>;
  kv!: Table<KV, string>;
  workouts!: Table<Workout, number>;
  lastSets!: Table<LastSets, string>;
  weights!: Table<WeightEntry, string>;
  photos!: Table<Photo, number>;
  foodPhotos!: Table<FoodPhoto, string>;

  constructor() {
    super('kraftkost');
    this.version(1).stores({
      foods: 'id, name, store, category, custom, barcode',
      entries: '++id, date, meal, foodId, createdAt',
      water: 'date',
      favorites: 'foodId, addedAt',
      kv: 'key',
      workouts: '++id, date, startedAt',
      lastSets: 'exerciseId'
    });
    this.version(2).stores({ weights: 'date' });
    this.version(3).stores({ photos: '++id, date' });
    this.version(4).stores({ foodPhotos: 'id' });
  }
}

export const db = new AppDB();

export async function getSettings(): Promise<Settings> {
  const row = await db.kv.get('settings');
  return (row?.value as Settings) ?? defaultSettings();
}

export async function saveSettings(s: Settings) {
  await db.kv.put({ key: 'settings', value: s });
}

// Browser bitten, die Daten nicht bei Speichermangel zu löschen.
export async function requestPersistence() {
  try {
    if (navigator.storage?.persist && !(await navigator.storage.persisted())) {
      await navigator.storage.persist();
    }
  } catch {
    /* nicht kritisch */
  }
}
