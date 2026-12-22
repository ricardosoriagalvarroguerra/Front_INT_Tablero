import { createContext, useContext, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import { Sparkline } from '../viz/LineChart';
import { useSize } from '../viz/useSize';

/** Modo «una pantalla»: en escritorio cada pestaña llena la ventana sin desplazarse. */
const FIT_QUERY = '(min-width: 1100px) and (min-height: 600px)';
export function useFitMode(): boolean {
  const [fit, setFit] = useState(() => (typeof window !== 'undefined' ? window.matchMedia(FIT_QUERY).matches : true));
  useEffect(() => {
    const mq = window.matchMedia(FIT_QUERY);
    const on = () => setFit(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);
  return fit;
}
const FitCtx = createContext(false);

/** Rejilla de una pestaña: áreas con filas en fr que reparten el alto; en pantallas chicas apila. */
export function TabGrid({ areas, cols, rows, children }: { areas: string[]; cols: string; rows: string; children: ReactNode }) {
  const fit = useFitMode();
  return (
    <FitCtx.Provider value={fit}>
      <div
        className={`tab-grid fade${fit ? ' fit' : ''}`}
        style={fit ? { gridTemplateAreas: areas.map((a) => `"${a}"`).join(' '), gridTemplateColumns: cols, gridTemplateRows: rows } : undefined}
      >
        {children}
      </div>
    </FitCtx.Provider>
  );
}

export function Area({ area, children, className = '', style }: { area: string; children: ReactNode; className?: string; style?: CSSProperties }) {
  const fit = useContext(FitCtx);
  return (
    <div className={`min-w-0 min-h-0 ${className}`} style={{ ...(fit ? { gridArea: area } : {}), ...style }}>
      {children}
    </div>
  );
}

interface PanelProps {
  area?: string;
  title: ReactNode;
  meta?: ReactNode;
  foot?: ReactNode;
  children: ReactNode;
  mh?: number;
  onTitle?: () => void;
  className?: string;
}

/** Panel sin caja: título con regla de tinta, cuerpo que llena el espacio y pie opcional. */
export function Panel({ area, title, meta, foot, children, mh, onTitle, className = '' }: PanelProps) {
  const fit = useContext(FitCtx);
  return (
    <section className={`panel ${className}`} style={{ ...(fit && area ? { gridArea: area } : {}), ...(mh ? ({ '--mh': `${mh}px` } as CSSProperties) : {}) }}>
      <div className="panel-h">
        <h2>{onTitle ? <button onClick={onTitle} title="Ampliar">{title}</button> : title}</h2>
        {meta && <span className="meta">{meta}</span>}
      </div>
      <div className="panel-b">{children}</div>
      {foot && <div className="panel-f">{foot}</div>}
    </section>
  );
}

/** Titular de la pestaña: la conclusión primero. */
export function Lead({ area, title, children }: { area: string; title: ReactNode; children?: ReactNode }) {
  return (
    <Area area={area} className="lead">
      <h2>{typeof title === 'string' ? title.replace(/\.$/, '') : title}</h2>
      {children && <p>{children}</p>}
    </Area>
  );
}

export interface StatProps {
  label: string;
  value: ReactNode;
  unit?: string;
  sub?: ReactNode;
  tone?: 'pos' | 'neg' | 'neutral';
  right?: ReactNode;
  spark?: number[];
  onClick?: () => void;
  small?: boolean;
}
const TONE = { pos: 'var(--up)', neg: 'var(--dn)', neutral: 'var(--fg-2)' } as const;

export function Stat({ label, value, unit, sub, tone = 'neutral', right, spark, onClick, small }: StatProps) {
  const body = (
    <>
      <span className="t">
        <span>{label}</span>
        <span>{right}</span>
      </span>
      <span className="min-w-0">
        <span className="v num">
          {value}
          {unit && <small>{unit}</small>}
        </span>
        {sub && <span className="s block" style={tone !== 'neutral' ? { color: TONE[tone] } : undefined}>{sub}</span>}
      </span>
      {spark && spark.length > 1 && <Sparkline data={spark} w={60} h={24} tone={tone === 'neutral' ? 'var(--fg)' : TONE[tone]} />}
    </>
  );
  return onClick ? (
    <button className={`kpi${small ? ' sm' : ''}`} onClick={onClick}>{body}</button>
  ) : (
    <div className={`kpi${small ? ' sm' : ''}`} style={{ cursor: 'default' }}>{body}</div>
  );
}

export function StatRow({ children, n, area }: { children: ReactNode; n: number; area: string }) {
  return (
    <Area area={area}>
      <div className="kpi-row" style={{ '--n': n } as CSSProperties}>{children}</div>
    </Area>
  );
}

/** Lista que muestra solo las filas que caben (nada cortado a la mitad, sin desplazamiento). */
export function FitList<T>({ items, rowH, render, empty }: { items: T[]; rowH: number; render: (it: T, i: number) => ReactNode; empty?: ReactNode }) {
  const [ref, { h }] = useSize<HTMLDivElement>();
  const list = useRef<HTMLDivElement>(null);
  const [nFit, setNFit] = useState<number | null>(null);
  useLayoutEffect(() => setNFit(null), [h, items.length]);
  useLayoutEffect(() => {
    if (nFit != null || !list.current || h <= 0) return;
    const rows = Array.from(list.current.children) as HTMLElement[];
    const top = list.current.getBoundingClientRect().top;
    const fits = (limit: number) => rows.filter((r) => r.getBoundingClientRect().bottom - top <= limit + 0.5).length;
    let k = fits(h);
    if (k < items.length) k = fits(h - 18);
    setNFit(Math.max(1, k));
  }, [nFit, h, items]);
  const est = h > 0 ? Math.max(1, Math.floor(h / rowH)) : items.length;
  const shown = items.slice(0, nFit ?? Math.max(est, items.length));
  return (
    <div ref={ref} className="absolute inset-0 pegado overflow-hidden">
      <div ref={list} className="rows">{shown.length ? shown.map(render) : empty}</div>
      {nFit != null && items.length > nFit && (
        <div className="absolute bottom-0 right-0 text-[11.5px] subtle" style={{ background: 'var(--bg)', paddingLeft: 8 }}>+{items.length - nFit}</div>
      )}
    </div>
  );
}

export const Vacio = ({ children }: { children: ReactNode }) => (
  <div className="absolute inset-0 flex items-center justify-center text-[13px] subtle text-center px-6">{children}</div>
);
