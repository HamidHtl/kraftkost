import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { IconClose, IconMinus, IconPlus } from './Icons';

// ---------- Zurück-Taste von Android schließt offene Ebenen ----------
const layerStack: { id: string; close: () => void }[] = [];
let ignorePops = 0;
if (typeof window !== 'undefined') {
  window.addEventListener('popstate', () => {
    if (ignorePops > 0) {
      ignorePops--;
      return;
    }
    const top = layerStack.pop();
    if (top) top.close();
  });
}

export function useBackClose(onClose: () => void) {
  const ref = useRef(onClose);
  ref.current = onClose;
  useEffect(() => {
    const id = Math.random().toString(36).slice(2);
    history.pushState({ layer: id }, '');
    layerStack.push({ id, close: () => ref.current() });
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && layerStack[layerStack.length - 1]?.id === id) ref.current();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      const i = layerStack.findIndex((l) => l.id === id);
      if (i >= 0) {
        // per Button geschlossen -> eigenen History-Eintrag wieder entfernen
        layerStack.splice(i, 1);
        ignorePops++;
        history.back();
      }
    };
  }, []);
}

// ---------- Bottom Sheet ----------
export function Sheet({ title, onClose, children }: { title: ReactNode; onClose: () => void; children: ReactNode }) {
  useBackClose(onClose);
  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
        <div className="grip" />
        <div className="sheet-head">
          <h3>{title}</h3>
          <button className="icon-btn filled" onClick={onClose} aria-label="Schließen">
            <IconClose size={20} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

// ---------- Segment-Umschalter ----------
export function Seg<T extends string>({
  value,
  options,
  onChange
}: {
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
}) {
  return (
    <div className="seg" role="radiogroup">
      {options.map((o) => (
        <button
          key={o.value}
          role="radio"
          aria-checked={value === o.value}
          className={value === o.value ? 'on' : ''}
          onClick={() => onChange(o.value)}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

// ---------- Plus/Minus mit direkter Eingabe ----------
export function Stepper({
  value,
  onChange,
  step = 1,
  min = 0,
  max = 100000,
  unit,
  decimals = 0
}: {
  value: number;
  onChange: (v: number) => void;
  step?: number;
  min?: number;
  max?: number;
  unit?: string;
  decimals?: number;
}) {
  const [text, setText] = useState<string | null>(null);
  const clamp = (v: number) => Math.min(max, Math.max(min, Number(v.toFixed(decimals))));
  const timer = useRef<number | undefined>(undefined);

  // Gedrückt halten = schnell zählen
  const hold = (dir: 1 | -1) => {
    let v = value;
    const tick = () => {
      v = clamp(v + dir * step);
      onChange(v);
    };
    tick();
    let delay = 380;
    const loop = () => {
      timer.current = window.setTimeout(() => {
        tick();
        delay = Math.max(60, delay * 0.8);
        loop();
      }, delay);
    };
    loop();
  };
  const stop = () => window.clearTimeout(timer.current);
  useEffect(() => stop, []);

  return (
    <div className="stepper">
      <button
        className="icon-btn filled"
        aria-label="Weniger"
        onPointerDown={() => hold(-1)}
        onPointerUp={stop}
        onPointerLeave={stop}
        onPointerCancel={stop}
        onContextMenu={(e) => e.preventDefault()}
      >
        <IconMinus size={20} />
      </button>
      <div className="val">
        <input
          inputMode="decimal"
          aria-label="Wert"
          value={text ?? `${value.toLocaleString('de-AT', { maximumFractionDigits: decimals })}${unit ? ' ' + unit : ''}`}
          onFocus={(e) => {
            setText(String(value).replace('.', ','));
            setTimeout(() => e.target.select(), 0);
          }}
          onChange={(e) => setText(e.target.value)}
          onBlur={() => {
            const v = parseFloat((text ?? '').replace(',', '.'));
            if (Number.isFinite(v)) onChange(clamp(v));
            setText(null);
          }}
          onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
        />
      </div>
      <button
        className="icon-btn filled"
        aria-label="Mehr"
        onPointerDown={() => hold(1)}
        onPointerUp={stop}
        onPointerLeave={stop}
        onPointerCancel={stop}
        onContextMenu={(e) => e.preventDefault()}
      >
        <IconPlus size={20} />
      </button>
    </div>
  );
}

// ---------- Chip-Gruppe ----------
export function Chips<T extends string>({
  options,
  selected,
  onToggle,
  warn,
  scroll
}: {
  options: { value: T; label: string }[];
  selected: T[];
  onToggle: (v: T) => void;
  warn?: boolean;
  scroll?: boolean;
}) {
  return (
    <div className={'chips' + (scroll ? ' scroll' : '')}>
      {options.map((o) => {
        const on = selected.includes(o.value);
        return (
          <button
            key={o.value}
            className={'chip' + (on ? ' on' : '') + (warn ? ' warn' : '')}
            aria-pressed={on}
            onClick={() => onToggle(o.value)}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

// ---------- Toast ----------
const ToastCtx = createContext<(msg: string) => void>(() => {});
export const useToast = () => useContext(ToastCtx);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [msg, setMsg] = useState<string | null>(null);
  const t = useRef<number | undefined>(undefined);
  const show = useCallback((m: string) => {
    setMsg(m);
    window.clearTimeout(t.current);
    t.current = window.setTimeout(() => setMsg(null), 2600);
  }, []);
  return (
    <ToastCtx.Provider value={show}>
      {children}
      {msg && (
        <div className="toast" role="status">
          {msg}
        </div>
      )}
    </ToastCtx.Provider>
  );
}

// ---------- Fortschrittsbalken ----------
export function Bar({ value, max, color }: { value: number; max: number; color: string }) {
  const pct = max > 0 ? Math.min(100, (value / max) * 100) : 0;
  const over = max > 0 && value > max * 1.02;
  return (
    <div style={{ height: 8, borderRadius: 4, background: 'var(--line)', overflow: 'hidden' }}>
      <div
        style={{
          width: pct + '%',
          height: '100%',
          borderRadius: 4,
          background: over ? 'var(--warn)' : color,
          transition: 'width .3s ease'
        }}
      />
    </div>
  );
}
