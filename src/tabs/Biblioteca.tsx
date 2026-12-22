import { useEffect, useMemo, useRef, useState } from 'react';
import { CATEGORIAS, FORMAS, type ChartDef, type Forma } from '../charts/catalog';


const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/** Galería buscable de todos los gráficos del tablero: filtrar, elegir y ampliar. */
export function Biblioteca({ charts, query, setQuery, onOpen }: { charts: ChartDef[]; query: string; setQuery: (q: string) => void; onOpen: (id: string, list: string[]) => void }) {
  const [cat, setCat] = useState<string | null>(null);
  const [forma, setForma] = useState<Forma | null>(null);
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    input.current?.focus({ preventScroll: true });
  }, []);
  const terms = norm(query).split(/\s+/).filter(Boolean);
  const list = useMemo(
    () =>
      charts.filter((c) => {
        if (cat && c.cat !== cat) return false;
        if (forma && c.forma !== forma) return false;
        if (!terms.length) return true;
        const hay = norm([c.title, c.cat, c.forma, c.source, c.note ?? '', ...(c.tags ?? [])].join(' '));
        return terms.every((t) => hay.includes(t));
      }),
    [charts, cat, forma, terms.join(' ')],
  );
  const count = (k: string) => charts.filter((c) => c.cat === k).length;
  const ids = list.map((c) => c.id);
  return (
    <div className="lib fade">
      <div className="lib-bar">
        <label className="search" style={{ width: 'min(420px, 100%)', height: 34 }}>
          <svg width="14" height="14" viewBox="0 0 16 16" aria-hidden style={{ color: 'var(--fg-3)' }}>
            <circle cx="7" cy="7" r="5" fill="none" stroke="currentColor" strokeWidth="1.5" />
            <line x1="11" y1="11" x2="15" y2="15" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
          </svg>
          <input ref={input} value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Buscar: inflación, deuda, dólar, Brasil…" aria-label="Buscar gráficos" />
          {query && (
            <button className="linkbtn" onClick={() => setQuery('')}>
              limpiar
            </button>
          )}
        </label>
        <div className="seg" role="group" aria-label="Forma del gráfico">
          <button aria-pressed={forma == null} onClick={() => setForma(null)}>Todas</button>
          {FORMAS.map((f) => (
            <button key={f} aria-pressed={forma === f} onClick={() => setForma(forma === f ? null : f)}>
              {f}
            </button>
          ))}
        </div>
        <span className="ml-auto text-[12.5px] subtle num">
          {list.length} de {charts.length} gráficos
        </span>
        <div className="w-full flex flex-wrap gap-1.5">
          <button className="chip" aria-pressed={cat == null} onClick={() => setCat(null)}>
            Todos
          </button>
          {CATEGORIAS.filter((k) => count(k)).map((k) => (
            <button key={k} className="chip" aria-pressed={cat === k} onClick={() => setCat(cat === k ? null : k)}>
              {k} <span style={{ opacity: 0.6 }}>{count(k)}</span>
            </button>
          ))}
        </div>
      </div>
      <div className="lib-grid">
        {list.map((c) => (
          <button key={c.id} className="card" onClick={() => onOpen(c.id, ids)} aria-label={`${c.title}: ampliar`}>
            <span className="m">
              <span>{c.cat}</span>
              <span>{c.forma}</span>
            </span>
            <h3>{c.title}</h3>
            <span className="thumb">{c.render()}</span>
            <span className="m">
              <span className="truncate">{c.source}</span>
              <span className="shrink-0">{c.asof.length > 22 ? c.asof.slice(0, 22) + '…' : c.asof}</span>
            </span>
          </button>
        ))}
        {!list.length && <div className="subtle text-[13px] col-span-full pt-6">Sin gráficos para «{query}». Probá con otra palabra o quitá los filtros.</div>}
      </div>
    </div>
  );
}
