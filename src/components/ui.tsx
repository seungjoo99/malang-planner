import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

export function Sheet({ title, onClose, children, labelledBy }: { title?: string; onClose: () => void; children: ReactNode; labelledBy?: string }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  // rendered on <body> so it sits above the screen track, the minimap and the gear button
  return createPortal(
    // React events pass through portals: keep presses in here from reaching a long-press card that opened the sheet
    <div className="overlay" onClick={onClose} onPointerDown={(e) => e.stopPropagation()} onContextMenu={(e) => e.stopPropagation()}>
      <div className="sheet" role="dialog" aria-modal="true" aria-label={title} aria-labelledby={labelledBy} onClick={(e) => e.stopPropagation()}>
        <div className="grab" />
        {title && <h2>{title}</h2>}
        {children}
      </div>
    </div>,
    document.body,
  );
}

/** After a long press opens something, lifting the finger must not also tap what is now under it. */
function dropNextClick() {
  const drop = (e: Event) => { e.preventDefault(); e.stopPropagation(); };
  const lifted = () => {
    window.removeEventListener('pointerup', lifted, true);
    window.removeEventListener('pointercancel', lifted, true);
    window.setTimeout(() => window.removeEventListener('click', drop, true), 350);
  };
  window.addEventListener('click', drop, true);
  window.addEventListener('pointerup', lifted, true);
  window.addEventListener('pointercancel', lifted, true);
}

/** Press-and-hold. Cancels if the finger moves (so swiping between screens still works). */
export function useLongPress(onLong: () => void, ms = 500) {
  const timer = useRef<number | undefined>(undefined);
  const start = useRef<{ x: number; y: number } | null>(null);
  const fired = useRef(false);
  const clear = () => {
    window.clearTimeout(timer.current);
    start.current = null;
  };
  return {
    onPointerDown: (e: React.PointerEvent) => {
      fired.current = false;
      start.current = { x: e.clientX, y: e.clientY };
      timer.current = window.setTimeout(() => {
        fired.current = true;
        navigator.vibrate?.(15);
        dropNextClick();
        onLong();
      }, ms);
    },
    onPointerMove: (e: React.PointerEvent) => {
      if (start.current && Math.hypot(e.clientX - start.current.x, e.clientY - start.current.y) > 8) clear();
    },
    onPointerUp: clear,
    onPointerLeave: clear,
    onPointerCancel: clear,
    onContextMenu: (e: React.MouseEvent) => {
      // right-click on PC opens edit mode too
      e.preventDefault();
      if (!fired.current) onLong();
    },
    /** true right after a long-press fired, so the click that follows can be ignored */
    wasLong: () => fired.current,
  };
}

interface FxApi {
  toast: (msg: string) => void;
  coinPop: (text: string, x: number, y: number) => void;
}
const FxCtx = createContext<FxApi>({ toast: () => undefined, coinPop: () => undefined });

export function FxProvider({ children }: { children: ReactNode }) {
  const [toastMsg, setToast] = useState<string | null>(null);
  const [pops, setPops] = useState<{ id: number; text: string; x: number; y: number }[]>([]);
  const tTimer = useRef<number | undefined>(undefined);
  const toast = useCallback((msg: string) => {
    setToast(msg);
    window.clearTimeout(tTimer.current);
    tTimer.current = window.setTimeout(() => setToast(null), 2600);
  }, []);
  const coinPop = useCallback((text: string, x: number, y: number) => {
    const id = Date.now() + Math.random();
    setPops((p) => [...p, { id, text, x, y }]);
    window.setTimeout(() => setPops((p) => p.filter((q) => q.id !== id)), 1200);
  }, []);
  return (
    <FxCtx.Provider value={{ toast, coinPop }}>
      {children}
      {toastMsg && <div className="toast" role="status">{toastMsg}</div>}
      {pops.map((p) => (
        <div key={p.id} className="coin-pop" style={{ left: p.x, top: p.y }} aria-hidden="true">{p.text}</div>
      ))}
    </FxCtx.Provider>
  );
}

export const useFx = () => useContext(FxCtx);

const ICONS = {
  home: <><path d="M3 10 L12 3 L21 10 V20 H3 Z" /><path d="M9 20 V14 H15 V20" /></>,
  orders: <><rect x="5" y="3" width="14" height="18" rx="2" /><path d="M9 8 H15 M9 12 H15 M9 16 H12" /></>,
  calendar: <><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M3 10 H21 M8 3 V7 M16 3 V7" /></>,
  gear: <><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" /></>,
  plus: <path d="M12 5 V19 M5 12 H19" />,
  closet: <><path d="M9 4 Q12 7 15 4 L20 7 L18 11 L16 10 V20 H8 V10 L6 11 L4 7 Z" /></>,
  records: <><path d="M4 20 V10 M10 20 V4 M16 20 V13 M3 20 H21" /></>,
  left: <path d="M15 5 L8 12 L15 19" />,
  right: <path d="M9 5 L16 12 L9 19" />,
  close: <path d="M6 6 L18 18 M18 6 L6 18" />,
  up: <path d="M6 15 L12 9 L18 15" />,
  down: <path d="M6 9 L12 15 L18 9" />,
  eye: <><path d="M2 12 Q12 3 22 12 Q12 21 2 12 Z" /><circle cx="12" cy="12" r="3" /></>,
  eyeOff: <><path d="M2 12 Q12 3 22 12 Q12 21 2 12 Z" /><path d="M4 4 L20 20" /></>,
  trash: <><path d="M4 7 H20 M9 7 V4 H15 V7 M6 7 L7 20 H17 L18 7" /></>,
  ext: <><path d="M14 4 H20 V10 M20 4 L11 13" /><path d="M18 14 V20 H4 V6 H10" /></>,
};

export function Icon({ name, size = 24, stroke = 2 }: { name: keyof typeof ICONS; size?: number; stroke?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {ICONS[name]}
    </svg>
  );
}

export function CoinIcon({ size = 14 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 14 14" aria-hidden="true"><circle cx="7" cy="7" r="6" fill="#F2C14E" stroke="#C9822A" strokeWidth="1.5" /><path d="M7 4 L7 10" stroke="#C9822A" strokeWidth="1.5" /></svg>
  );
}

export function StarIcon({ size = 14 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 14 14" aria-hidden="true"><path d="M7 1 L8.8 5 L13 5.4 L9.8 8.2 L10.8 12.6 L7 10.3 L3.2 12.6 L4.2 8.2 L1 5.4 L5.2 5 Z" fill="#FF8FA3" /></svg>
  );
}

/** Width of an element, for sizing the fixed-size SVG scenes. */
export function useWidth<T extends HTMLElement>(): [React.RefObject<T | null>, number] {
  const ref = useRef<T | null>(null);
  const [w, setW] = useState(0);
  useEffect(() => {
    if (!ref.current) return;
    const ro = new ResizeObserver(([e]) => setW(Math.round(e.contentRect.width)));
    ro.observe(ref.current);
    return () => ro.disconnect();
  }, []);
  return [ref, w];
}
