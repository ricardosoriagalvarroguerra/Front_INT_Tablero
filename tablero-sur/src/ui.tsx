// Piezas de interfaz: rejilla de una pantalla, panel sin caja, titular, cifras y listas que muestran sólo lo que cabe.

import { createContext, useContext, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import type { Indicador, Iso, Pol } from './tipos';
import { CORTO, POL, serie, val, variacion } from './datos';
import { CHISPA } from './catalogo';
import { Sparkline } from './viz/LineChart';
import { useSize } from './viz/useSize';

const FIT = '(min-width: 1100px) and (min-height: 600px)';
export function useFitMode(): boolean {
  const [fit, setFit] = useState(() => window.matchMedia(FIT).matches);
  useEffect(() => {
    const mq = window.matchMedia(FIT);
    const on = () => setFit(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);
  return fit;
}
const FitCtx = createContext(false);

/** En escritorio la pestaña llena la ventana sin desplazarse; en pantallas chicas los paneles se apilan. */
/** `min`: alto por debajo del cual la vista se desplaza en lugar de apretar los gráficos. */
export function TabGrid({ areas, cols, rows, min, children }: { areas: string[]; cols: string; rows: string; min?: number; children: ReactNode }) {
  const fit = useFitMode();
  return (
    <FitCtx.Provider value={fit}>
      <div className={`tab-grid fade${fit ? ' fit' : ''}${min ? ' alta' : ''}`} style={fit ? { gridTemplateAreas: areas.map((a) => `"${a}"`).join(' '), gridTemplateColumns: cols, gridTemplateRows: rows, minHeight: min } : undefined}>
        {children}
      </div>
    </FitCtx.Provider>
  );
}

export function Area({ area, children, className = '' }: { area: string; children: ReactNode; className?: string }) {
  const fit = useContext(FitCtx);
  return <div className={`min-w-0 min-h-0 ${className}`} style={fit ? { gridArea: area } : undefined}>{children}</div>;
}

export function Panel({ area, title, meta, foot, children, mh, onTitle }: { area?: string; title: ReactNode; meta?: ReactNode; foot?: ReactNode; children: ReactNode; mh?: number; onTitle?: () => void }) {
  const fit = useContext(FitCtx);
  return (
    <section className="panel" style={{ ...(fit && area ? { gridArea: area } : {}), ...(mh ? ({ '--mh': `${mh}px` } as CSSProperties) : {}) }}>
      <div className="panel-h">
        <h2>{onTitle ? <button onClick={onTitle} title="Ampliar">{title}</button> : title}</h2>
        {meta && <span className="meta">{meta}</span>}
      </div>
      <div className="panel-b">{children}</div>
      {foot && <div className="panel-f">{foot}</div>}
    </section>
  );
}

export function Lead({ title, children }: { title: ReactNode; children?: ReactNode }) {
  return <Area area="lead" className="lead"><h2>{title}</h2>{children && <p>{children}</p>}</Area>;
}

export const tono = (pol: Pol | undefined, d: number | undefined) => (!pol || pol === 'none' || !d ? 'var(--fg-2)' : (d > 0) === (pol === 'up') ? 'var(--up)' : 'var(--dn)');
const breve = (p = '') => p.replace(/\s*2026\b/g, '').replace('12 meses a', '12m a').replace(/^cierre /, '').trim();
function unidad(u: string): string {
  if (u.startsWith('%')) return /PIB/.test(u) ? '% PIB' : '%';
  if (/ARS por USD/.test(u)) return '$/US$';
  if (/BRL por USD/.test(u)) return 'R$/US$';
  if (/^G\. por USD/.test(u)) return 'G./US$';
  return u.replace('M USD', 'M US$');
}

/** Indicador: etiqueta, valor, variación con color según convenga o no, y serie mínima. */
export function KpiTile({ iso, k, onOpen, spark = true }: { iso: Iso; k: Indicador; onOpen?: () => void; spark?: boolean }) {
  const v = variacion(k.valor!, k.previo, k.unidad);
  const c = tono(POL[k.id], v?.d);
  const s = (CHISPA[k.id] ?? []).map((id) => serie(iso, id)).find(Boolean);
  const pts = s?.puntos.slice(-24).map((p) => p[1]) ?? [];
  return (
    <button className="kpi sm" onClick={onOpen} title={[k.nota, `${k.fuente} · ${k.periodo}`].filter(Boolean).join('\n')} style={onOpen ? undefined : { cursor: 'default' }}>
      <span className="t"><span>{CORTO[k.id] ?? k.label}</span><span>{breve(k.periodo)}</span></span>
      <span className="min-w-0">
        <span className="v num">{val(k.valor!, k.unidad)}<small>{unidad(k.unidad)}</small></span>
        <span className="s block">{v ? <><span style={{ color: c, fontWeight: 500 }}>{v.txt}</span>{k.previoPeriodo ? ` vs ${breve(k.previoPeriodo.replace('12 meses a ', ''))}` : ''}</> : '\u00a0'}</span>
      </span>
      {spark && pts.length > 5 && <Sparkline data={pts} w={52} h={20} tone={c === 'var(--fg-2)' ? 'var(--fg)' : c} />}
    </button>
  );
}
export function KpiRow({ n, children }: { n: number; children: ReactNode }) {
  return <div className="kpi-row" style={{ '--n': n } as CSSProperties}>{children}</div>;
}

/** Lista que muestra sólo las filas que caben enteras y avisa cuántas quedan. */
export function FitList<T>({ items, rowH, render, onMore }: { items: T[]; rowH: number; render: (it: T, i: number) => ReactNode; onMore?: () => void }) {
  const [ref, { h }] = useSize<HTMLDivElement>();
  const list = useRef<HTMLDivElement>(null);
  const [k, setK] = useState<number | null>(null);
  useLayoutEffect(() => setK(null), [h, items]);
  useLayoutEffect(() => {
    if (k != null || !list.current || h <= 0) return;
    const rows = Array.from(list.current.children) as HTMLElement[];
    const top = list.current.getBoundingClientRect().top;
    const caben = (lim: number) => rows.filter((r) => r.getBoundingClientRect().bottom - top <= lim + 0.5).length;
    let m = caben(h);
    if (m < items.length) m = caben(h - 18);
    setK(Math.max(1, m));
  }, [k, h, items]);
  const shown = items.slice(0, k ?? Math.max(1, Math.floor((h || 400) / rowH), items.length));
  return (
    <div ref={ref} className="absolute inset-0 pegado overflow-hidden">
      <div ref={list} className="rows">{shown.map(render)}</div>
      {k != null && items.length > k && <button className="linkbtn absolute bottom-0 right-0" style={{ background: 'var(--bg)', paddingLeft: 8, fontSize: 11.5 }} onClick={onMore} disabled={!onMore}>+{items.length - k}</button>}
    </div>
  );
}

/** Ventana superpuesta con cierre por Escape o al pinchar fuera. */
export function Hoja({ titulo, sub, acciones, ancho, onClose, children }: { titulo: ReactNode; sub?: ReactNode; acciones?: ReactNode; ancho?: number; onClose: () => void; children: ReactNode }) {
  useEffect(() => {
    const on = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.preventDefault(); onClose(); } };
    window.addEventListener('keydown', on);
    return () => window.removeEventListener('keydown', on);
  }, [onClose]);
  return (
    <div className="overlay" role="dialog" aria-modal="true" onClick={onClose}>
      <div className="sheet fade" style={ancho ? { maxWidth: ancho } : undefined} onClick={(e) => e.stopPropagation()}>
        <div className="sheet-h">
          <div className="min-w-0"><h3 className="m-0 text-[17px] font-semibold leading-snug">{titulo}</h3>{sub && <div className="subtle text-[12.5px] mt-1">{sub}</div>}</div>
          <div className="flex flex-wrap justify-end gap-x-4 gap-y-1 shrink-0">{acciones}<button className="linkbtn" onClick={onClose}>Cerrar</button></div>
        </div>
        <div className="sheet-b">{children}</div>
      </div>
    </div>
  );
}
