// Un gráfico en grande: lectura propia, qué mide, tabla de datos, descarga y fuente.

import { useEffect, useMemo, useState } from 'react';
import type { ChartDef } from './catalogo';
import { FORMA, Grafico, tabla } from './spec';
import { Hoja } from './ui';
import { n } from './fmt';

const csv = (d: ChartDef) => {
  const t = tabla(d.spec);
  const q = (x: string | number | null) => (x == null ? '' : typeof x === 'number' ? String(x).replace('.', ',') : /[;"\n]/.test(x) ? `"${x.replace(/"/g, '""')}"` : x);
  return '\ufeff' + [t.cols, ...t.filas].map((f) => f.map(q).join(';')).join('\n') + `\n\nFuente: ${d.fuente}`;
};
function descargar(nombre: string, texto: string) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([texto], { type: 'text/csv;charset=utf-8' }));
  a.download = `${nombre}.csv`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

export function Visor({ lista, id, pais, lectura, onClose, onNav }: { lista: ChartDef[]; id: string; pais: string; lectura?: string; onClose: () => void; onNav: (id: string) => void }) {
  const i = lista.findIndex((d) => d.id === id);
  const d = lista[i];
  const [ver, setVer] = useState<'grafico' | 'tabla'>('grafico');
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
      e.preventDefault();
      onNav(lista[(i + (e.key === 'ArrowRight' ? 1 : -1) + lista.length) % lista.length].id);
    };
    window.addEventListener('keydown', on);
    return () => window.removeEventListener('keydown', on);
  }, [i, lista, onNav]);
  const t = useMemo(() => (d ? tabla(d.spec) : null), [d]);
  if (!d || !t) return null;
  const v = d.spec.t === 'linea' ? d.spec.series[0].values : d.spec.t === 'barras' ? d.spec.values : null;
  const vals = v?.filter((x): x is number => x != null) ?? [];
  const f = d.spec.t === 'linea' || d.spec.t === 'barras' ? d.spec.fmt ?? ((x: number) => n(x, 1)) : null;
  return (
    <Hoja
      titulo={d.titulo} sub={`${pais} · ${d.cat} · ${FORMA[d.spec.t].toLowerCase()} · ${d.fecha}`} onClose={onClose}
      acciones={<>
        {lista.length > 1 && <><button className="linkbtn" onClick={() => onNav(lista[(i - 1 + lista.length) % lista.length].id)}>‹ Anterior</button><button className="linkbtn" onClick={() => onNav(lista[(i + 1) % lista.length].id)}>Siguiente ›</button></>}
        <button className="linkbtn" onClick={() => setVer((x) => (x === 'grafico' ? 'tabla' : 'grafico'))}>{ver === 'grafico' ? 'Ver tabla' : 'Ver gráfico'}</button>
        <button className="linkbtn" onClick={() => descargar(d.id, csv(d))}>CSV</button>
      </>}
    >
      {ver === 'grafico' ? <div className="relative" style={{ height: 'min(420px, 52vh)' }}><Grafico s={d.spec} /></div> : (
        <div style={{ maxHeight: 'min(420px, 52vh)', overflow: 'auto' }}>
          <table className="tbl"><thead><tr>{t.cols.map((c, k) => <th key={k}>{c}</th>)}</tr></thead>
            <tbody>{t.filas.map((r, k) => <tr key={k}>{r.map((c, j) => <td key={j}>{c == null ? 's/d' : typeof c === 'number' ? n(c, Number.isInteger(c) ? 0 : Math.abs(c) < 10 ? 2 : 1) : c}</td>)}</tr>)}</tbody></table>
        </div>
      )}
      {vals.length > 3 && f && ver === 'grafico' && (
        <div className="flex flex-wrap gap-x-8 gap-y-1 pt-3 text-[13px]">
          {([['Último', vals[vals.length - 1]], ['Mínimo', Math.min(...vals)], ['Máximo', Math.max(...vals)], ['Promedio', vals.reduce((a, b) => a + b, 0) / vals.length]] as const).map(([k, x]) => <span key={k}><span className="subtle">{k}</span> <b className="num font-semibold">{f(x)}</b></span>)}
        </div>
      )}
      <div className="grid gap-x-10 gap-y-3 pt-4 md:grid-cols-2 text-[13px] leading-relaxed">
        {lectura && <div><div className="label mb-1">Lectura</div><p className="m-0">{lectura}</p></div>}
        <div><div className="label mb-1">Qué mide</div><p className="m-0 muted">{d.nota}</p>
          <p className="m-0 mt-2 subtle">Fuente: {d.url ? <a className="linkbtn" href={d.url} target="_blank" rel="noreferrer">{d.fuente}</a> : d.fuente}</p></div>
      </div>
    </Hoja>
  );
}
