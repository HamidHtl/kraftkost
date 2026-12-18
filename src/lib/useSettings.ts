import { useLiveQuery } from 'dexie-react-hooks';
import { db, saveSettings } from '../db';
import { defaultSettings } from './calc';
import type { Settings } from '../types';

/** Einstellungen live aus IndexedDB; undefined während des Ladens */
export function useSettings(): [Settings | undefined, (s: Settings) => Promise<void>] {
  const s = useLiveQuery(async () => {
    const row = await db.kv.get('settings');
    return (row?.value as Settings) ?? defaultSettings();
  }, []);
  return [s, saveSettings];
}
