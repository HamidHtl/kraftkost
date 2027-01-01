import { useState } from 'react';
import type { Food } from '../types';

/** Produktfoto, sonst ein Platzhalter mit dem Anfangsbuchstaben */
export default function FoodThumb({ food, large }: { food: Food; large?: boolean }) {
  const [broken, setBroken] = useState(false);
  const letter = (food.brand || food.name).trim().charAt(0).toUpperCase();
  return (
    <span className={'fthumb' + (large ? ' lg' : '')} aria-hidden="true">
      {food.img && !broken ? (
        <img src={food.img} alt="" loading="lazy" decoding="async" referrerPolicy="no-referrer" onError={() => setBroken(true)} />
      ) : (
        letter
      )}
    </span>
  );
}
