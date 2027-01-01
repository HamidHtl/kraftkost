import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db';
import { IconStar } from './Icons';

/** Lieblingsübung: kommt bei neuen Plänen bevorzugt vor */
export default function FavButton({ id }: { id: string }) {
  const favs = useLiveQuery(async () => ((await db.kv.get('favEx'))?.value as string[] | undefined) ?? [], []);
  if (!favs) return null;
  const on = favs.includes(id);
  const toggle = () => db.kv.put({ key: 'favEx', value: on ? favs.filter((x) => x !== id) : [...favs, id] });
  return (
    <button className={'btn block' + (on ? ' primary' : '')} style={{ marginTop: 12 }} onClick={toggle} aria-pressed={on}>
      <IconStar filled={on} size={20} /> {on ? 'Lieblingsübung (tippen zum Entfernen)' : 'Als Lieblingsübung markieren'}
    </button>
  );
}
