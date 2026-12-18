import { exerciseImage } from './ExerciseDemo';
import { IconInfo } from './Icons';

export default function Thumb({ id }: { id: string }) {
  const src = exerciseImage(id, 0);
  return <span className="thumb">{src ? <img src={src} alt="" loading="lazy" /> : <IconInfo />}</span>;
}
