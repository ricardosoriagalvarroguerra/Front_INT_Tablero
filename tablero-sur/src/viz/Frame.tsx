import { createContext, useContext, useState } from 'react';
import type { ReactNode, Ref } from 'react';
import { useSize } from './useSize';

export interface Tip {
  x: number;
  y: number;
  title?: string;
  lines: { k?: string; v: string; mark?: string }[];
}

interface FrameApi {
  setTip: (t: Tip | null) => void;
}
const FrameCtx = createContext<FrameApi>({ setTip: () => {} });
export const useFrame = () => useContext(FrameCtx);

/**
 * Contenedor medido: entrega ancho y alto reales al gráfico y dibuja el tooltip
 * (tinta invertida) por encima, sin salirse del cuadro.
 */
export function Frame({ children, className = '' }: { children: (w: number, h: number) => ReactNode; className?: string }) {
  const [ref, { w, h }] = useSize<HTMLDivElement>();
  const [tip, setTip] = useState<Tip | null>(null);
  const tipW = tip ? Math.max(90, ...tip.lines.map((l) => ((l.k ?? '').length + l.v.length) * 6.6 + 24), (tip.title ?? '').length * 6.6 + 18) : 0;
  const left = tip ? (tip.x + 14 + tipW > w ? Math.max(0, tip.x - tipW - 12) : tip.x + 14) : 0;
  const top = tip ? Math.max(0, Math.min(tip.y - 10, h - 18 - tip.lines.length * 17)) : 0;
  return (
    <FrameCtx.Provider value={{ setTip }}>
      <div ref={ref} className={`absolute inset-0 ${className}`}>
        {w > 0 && h > 0 && children(w, h)}
        {tip && (
          <div className="tip" style={{ left, top }}>
            {tip.title && <div className="tl">{tip.title}</div>}
            {tip.lines.map((l, i) => (
              <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                {l.mark && <i style={{ width: 10, height: 2, background: l.mark, display: 'inline-block' }} />}
                {l.k && <span className="tl">{l.k}</span>}
                <b style={{ fontWeight: 600 }}>{l.v}</b>
              </div>
            ))}
          </div>
        )}
      </div>
    </FrameCtx.Provider>
  );
}

/** Cuando el contenido no cabe, se desplaza dentro del panel: ninguna fila ni columna desaparece en silencio. */
export function Desplaza({ caja, w, h, ancho, alto, children }: { caja?: Ref<HTMLDivElement>; w: number; h: number; ancho: number; alto: number; children: ReactNode }) {
  const { setTip } = useFrame();
  return (
    <div ref={caja} onScroll={() => setTip(null)} style={{ width: w, height: h, overflowX: ancho > w + 1 ? 'auto' : 'hidden', overflowY: alto > h + 1 ? 'auto' : 'hidden' }}>
      {children}
    </div>
  );
}

/** Leyenda mínima: trazo corto + nombre (el texto va en tinta, nunca en el color de la serie). */
export function Legend({ items }: { items: { name: string; color: string; dash?: boolean }[] }) {
  return (
    <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11.5px] muted">
      {items.map((it) => (
        <span key={it.name} className="inline-flex items-center gap-1.5">
          <svg width="16" height="6" aria-hidden>
            <line x1="0" x2="16" y1="3" y2="3" strokeWidth="2" strokeDasharray={it.dash ? '3 2' : undefined} style={{ stroke: it.color }} />
          </svg>
          {it.name}
        </span>
      ))}
    </div>
  );
}
