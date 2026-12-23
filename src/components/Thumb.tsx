import Figure from './Figure';

export default function Thumb({ id }: { id: string }) {
  return (
    <span className="thumb">
      <Figure id={id} />
    </span>
  );
}
