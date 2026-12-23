import { useState } from 'react';
import { artUrl, useArt } from '../lib/art';
import { IconInfo } from './Icons';

export default function Thumb({ id }: { id: string }) {
  const n = useArt(id);
  const [broken, setBroken] = useState(false);
  return (
    <span className="thumb">
      {n > 0 && !broken ? <img src={artUrl(id, 0)} alt="" loading="lazy" onError={() => setBroken(true)} /> : <IconInfo size={22} style={{ color: 'var(--muted)' }} />}
    </span>
  );
}
