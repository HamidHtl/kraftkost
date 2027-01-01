import { useState } from 'react';
import { foodIcon } from '../lib/foodicon';
import type { Food } from '../types';

/** Produktfoto, sonst ein passendes Symbol zum Lebensmittel */
export default function FoodThumb({ food, large, img }: { food: Food; large?: boolean; img?: string }) {
  const [broken, setBroken] = useState<string | null>(null);
  const src = img ?? food.img;
  const ok = src && broken !== src;
  return (
    <span className={'fthumb' + (large ? ' lg' : '') + (ok ? '' : ' icon')} aria-hidden="true">
      {ok ? <img src={src} alt="" loading="lazy" decoding="async" referrerPolicy="no-referrer" onError={() => setBroken(src!)} /> : foodIcon(food)}
    </span>
  );
}
