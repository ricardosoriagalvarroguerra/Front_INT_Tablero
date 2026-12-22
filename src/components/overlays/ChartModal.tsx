import { useEffect } from 'react';
import type { ChartDef, TabId } from '../../charts/catalog';

const TAB_NOMBRE: Record<TabId, string> = {
  resumen: 'Resumen', crecimiento: 'Crecimiento', tasas: 'Inflación y tasas', mercados: 'Mercados', deuda: 'Deuda y riesgo', comercio: 'Comercio',
  latam: 'América Latina', paises: 'Países', geopolitica: 'Geopolítica', biblioteca: 'Biblioteca',
};

/** Vista ampliada de un gráfico, con navegación ← → dentro de la selección actual. */
export function ChartModal({ c, list, onClose, onNav, onGo }: { c: ChartDef | null; list: string[]; onClose: () => void; onNav: (id: string) => void; onGo: (t: TabId) => void }) {
  const i = c ? list.indexOf(c.id) : -1;
  useEffect(() => {
    if (!c) return;
    const k = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight' && i >= 0 && i < list.length - 1) onNav(list[i + 1]);
      if (e.key === 'ArrowLeft' && i > 0) onNav(list[i - 1]);
    };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [c, i, list, onNav]);
  if (!c) return null;
  return (
    <div className="overlay" onClick={onClose} role="dialog" aria-modal="true" aria-label={c.title}>
      <div className="sheet fade" onClick={(e) => e.stopPropagation()}>
        <div className="sheet-h">
          <div className="min-w-0">
            <div className="label">
              {c.cat} · {c.forma}
            </div>
            <h2 className="m-0 mt-1 text-[20px] font-semibold leading-tight">{c.title}</h2>
            {c.note && <p className="m-0 mt-1 text-[13px] muted">{c.note}</p>}
          </div>
          <div className="flex items-center gap-4 shrink-0">
            {list.length > 1 && i >= 0 && (
              <span className="flex items-center gap-3 text-[12.5px] subtle num">
                <button className="linkbtn" disabled={i <= 0} onClick={() => onNav(list[i - 1])} aria-label="Anterior">
                  ←
                </button>
                {i + 1} / {list.length}
                <button className="linkbtn" disabled={i >= list.length - 1} onClick={() => onNav(list[i + 1])} aria-label="Siguiente">
                  →
                </button>
              </span>
            )}
            <button className="linkbtn" onClick={onClose}>
              Cerrar <span className="kbd">esc</span>
            </button>
          </div>
        </div>
        <div className="sheet-b">
          <div className="relative" style={{ height: 'min(440px, 58vh)' }}>
            {c.render()}
          </div>
          <div className="mt-4 pt-3 flex flex-wrap justify-between gap-3 text-[12.5px]" style={{ borderTop: '1px solid var(--line)' }}>
            <span className="muted">
              Fuente: {c.source} · {c.asof}
            </span>
            {c.tab !== 'biblioteca' && (
              <button className="linkbtn" onClick={() => onGo(c.tab)}>
                Ver en la pestaña {TAB_NOMBRE[c.tab]}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
