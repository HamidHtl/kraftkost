import { lazy, Suspense, useEffect, useState } from 'react';
import { IconDumbbell, IconFood, IconStats, IconTarget } from './components/Icons';
import Nutrition from './screens/Nutrition';
import { ensureFoodDb } from './lib/foods';
import { useToast } from './components/UI';

const Training = lazy(() => import('./screens/Training'));
const Goals = lazy(() => import('./screens/Goals'));
const Stats = lazy(() => import('./screens/Stats'));

type Tab = 'food' | 'train' | 'stats' | 'goals';
const TABS: { id: Tab; label: string; Icon: typeof IconFood }[] = [
  { id: 'food', label: 'Ernährung', Icon: IconFood },
  { id: 'train', label: 'Training', Icon: IconDumbbell },
  { id: 'stats', label: 'Statistik', Icon: IconStats },
  { id: 'goals', label: 'Ziele', Icon: IconTarget }
];

export default function App() {
  const [tab, setTab] = useState<Tab>(() => (sessionStorage.getItem('tab') as Tab) || 'food');
  const toast = useToast();

  useEffect(() => {
    sessionStorage.setItem('tab', tab);
    window.scrollTo(0, 0);
  }, [tab]);

  useEffect(() => {
    ensureFoodDb().catch((e) => toast('Lebensmitteldatenbank: ' + (e as Error).message));
    const off = () => toast('Offline – alles funktioniert weiter');
    window.addEventListener('offline', off);
    return () => window.removeEventListener('offline', off);
  }, [toast]);

  return (
    <div className="app">
      <Suspense fallback={<div className="screen" />}>
        {tab === 'food' && <Nutrition />}
        {tab === 'train' && <Training />}
        {tab === 'stats' && <Stats />}
        {tab === 'goals' && <Goals />}
      </Suspense>
      <nav className="tabbar" aria-label="Hauptnavigation">
        <div className="tabbar-inner">
          {TABS.map(({ id, label, Icon }) => (
            <button key={id} className={tab === id ? 'on' : ''} aria-current={tab === id ? 'page' : undefined} onClick={() => setTab(id)}>
              <Icon size={24} strokeWidth={tab === id ? 2.2 : 1.8} />
              {label}
            </button>
          ))}
        </div>
      </nav>
    </div>
  );
}
