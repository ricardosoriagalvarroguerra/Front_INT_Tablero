// Todos los gráficos del país en una galería con búsqueda (sin tildes) y filtro por tema.

import { useEffect, useMemo, useRef, useState } from 'react';
import { CATS, type Cat, type ChartDef } from './catalogo';
import { FORMA, Grafico } from './spec';

export const plano = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const calza = (d: ChartDef, q: string) => { const t = plano([d.titulo, d.cat, d.fuente, FORMA[d.spec.t], ...(d.tags ?? [])].join(' ')); return plano(q).split(/\s+/).filter(Boolean).every((w) => t.includes(w)); };

export function Biblioteca({ lista, q, setQ, onOpen }: { lista: ChartDef[]; q: string; setQ: (q: string) => void; onOpen: (id: string, l: ChartDef[]) => void }) {
  const [cat, setCat] = useState<Cat | null>(null);
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => input.current?.focus({ preventScroll: true }), []);
  const vis = useMemo(() => lista.filter((d) => (!cat || d.cat === cat) && (!q.trim() || calza(d, q))), [lista, cat, q]);
  return (
    <div className="lib fade">
      <div className="lib-bar">
        <label className="search" style={{ width: 'min(420px, 100%)', height: 34 }}>
          <input ref={input} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar: inflación, reservas, soja, Selic…" aria-label="Buscar gráficos" onKeyDown={(e) => { if (e.key === 'Enter' && vis[0]) onOpen(vis[0].id, vis); if (e.key === 'Escape') { setQ(''); e.currentTarget.blur(); } }} />
          {q && <button className="linkbtn" onClick={() => setQ('')}>limpiar</button>}
        </label>
        <div className="flex flex-wrap gap-1.5">
          <button className="chip" aria-pressed={!cat} onClick={() => setCat(null)}>Todos</button>
          {CATS.filter((c) => lista.some((d) => d.cat === c)).map((c) => <button key={c} className="chip" aria-pressed={cat === c} onClick={() => setCat(cat === c ? null : c)}>{c} <span style={{ opacity: 0.6 }}>{lista.filter((d) => d.cat === c).length}</span></button>)}
        </div>
        <span className="ml-auto text-[12.5px] subtle num">{vis.length} de {lista.length}</span>
      </div>
      <div className="lib-grid">
        {vis.map((d) => (
          <button key={d.id} type="button" className="card" onClick={() => onOpen(d.id, vis)} aria-label={`${d.titulo}: ampliar`}>
            <h3 className="truncate" title={d.titulo}>{d.titulo}</h3>
            <span className="thumb block"><Grafico s={d.spec} /></span>
            <span className="m"><span className="truncate">{d.fuente}</span><span className="shrink-0">{d.fecha}</span></span>
          </button>
        ))}
        {!vis.length && <div className="subtle text-[13px] col-span-full pt-6">Sin gráficos para «{q}». Prueba con otra palabra o quita el filtro.</div>}
      </div>
    </div>
  );
}
