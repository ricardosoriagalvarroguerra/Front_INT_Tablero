// Tableros PRY, ARG y BRA: un mismo código, un despliegue por país (VITE_PAIS).
// Sin VITE_PAIS se ven los tres juntos con un selector: es el modo de trabajo. Una pantalla por pestaña, sin scroll de página en escritorio.

import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Iso } from './tipos';
import { DATOS, ISOS, NOMBRE } from './datos';
import { PAISES } from './paises';
import { catalogo, type ChartDef } from './catalogo';
import { Visor } from './Visor';
import { Biblioteca } from './Biblioteca';
import { Nota } from './Nota';
import { Fuentes } from './Fuentes';
import { Analisis, Comparar, Historico, Pestana, type Ctx } from './vistas';
import { fechaCorta } from './fmt';

const COMUNES = [
  { id: 'comparar', label: 'Comparar', key: '7' },
  { id: 'analisis', label: 'Análisis', key: '8' },
  { id: 'historico', label: 'Histórico', key: 'h' },
  { id: 'biblioteca', label: 'Biblioteca de gráficos', key: '0' },
];
/** País de este despliegue; nulo en el modo de trabajo. */
const UNICO: Iso | null = ISOS.find((x) => x === import.meta.env.VITE_PAIS) ?? null;
const TECLA: Record<string, Iso> = { p: 'PRY', a: 'ARG', b: 'BRA' };

/** Enlace directo: #fiscal en el tablero de un país, #arg-fiscal en el modo de trabajo. */
function deHash(): { iso: Iso; tab: string } {
  const h = window.location.hash.replace('#', '').split(/[-/]/);
  const t = h[h.length - 1];
  const iso = UNICO ?? ISOS.find((x) => x.toLowerCase() === h[0]) ?? 'PRY';
  const ids = [...PAISES[iso].pestanas.map((x) => x.id), ...COMUNES.map((x) => x.id)];
  return { iso, tab: ids.includes(t) ? t : 'resumen' };
}

export default function App() {
  const [{ iso, tab }, ir] = useState(deHash);
  const [oscuro, setOscuro] = useState(() => document.documentElement.classList.contains('dark'));
  const [visor, setVisor] = useState<{ id: string; lista: ChartDef[] } | null>(null);
  const [capa, setCapa] = useState<'nota' | 'fuentes' | null>(null);
  const [q, setQ] = useState('');
  const busca = useRef<HTMLInputElement>(null);
  const d = PAISES[iso];
  const lista = useMemo(() => catalogo(iso, PAISES[iso]), [iso]);
  const C = useMemo(() => Object.fromEntries(lista.map((c) => [c.id, c])) as Record<string, ChartDef>, [lista]);
  const open = useCallback((id: string) => setVisor({ id, lista }), [lista]);
  const tabs = useMemo(() => [...d.pestanas.map((t, i) => ({ id: t.id, label: t.label, key: String(i + 1) })), ...COMUNES], [d]);
  const setTab = useCallback((t: string) => ir((x) => ({ ...x, tab: t })), []);
  /** Cambiar de país conserva la pestaña común; la sexta, propia de cada uno, lleva a la sexta del otro. */
  const setPais = useCallback((p: Iso) => ir((x) => {
    const i = PAISES[x.iso].pestanas.findIndex((t) => t.id === x.tab);
    return { iso: p, tab: i < 0 ? x.tab : PAISES[p].pestanas[i]?.id ?? 'resumen' };
  }), []);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', oscuro);
    document.documentElement.style.colorScheme = oscuro ? 'dark' : 'light';
    try { localStorage.setItem('sur_tema', oscuro ? 'dark' : 'light'); } catch { /* sin almacenamiento */ }
  }, [oscuro]);
  useEffect(() => {
    const h = UNICO ? `#${tab}` : `#${iso.toLowerCase()}-${tab}`;
    if (window.location.hash !== h) { try { history.replaceState(null, '', h); } catch { /* marco sin historial */ } }
    document.title = `Tablero ${iso} · Economía de ${NOMBRE[iso]}`;
  }, [iso, tab]);
  // En el móvil las pestañas se desplazan en horizontal: la activa siempre queda a la vista.
  useEffect(() => { document.getElementById(`tab-${tab}`)?.scrollIntoView({ block: 'nearest', inline: 'center' }); }, [tab, iso]);
  useEffect(() => {
    const on = () => ir(deHash());
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (e.metaKey || e.ctrlKey || e.altKey || visor || capa || (t && /^(INPUT|SELECT|TEXTAREA)$/.test(t.tagName))) return;
      const k = e.key.toLowerCase();
      const dest = tabs.find((x) => x.key === k);
      if (dest) setTab(dest.id);
      else if (!UNICO && TECLA[k]) setPais(TECLA[k]);
      else if (k === '/') busca.current?.focus();
      else if (k === 'd') setOscuro((x) => !x);
      else if (k === 'n') setCapa('nota');
      else if (k === 'f') setCapa('fuentes');
      else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', on);
    return () => window.removeEventListener('keydown', on);
  }, [tabs, visor, capa, setTab, setPais]);

  const ctx: Ctx = { iso, d, C, open };
  const propia = d.pestanas.find((t) => t.id === tab);
  const cerrar = useCallback(() => setCapa(null), []);
  const cerrarVisor = useCallback(() => setVisor(null), []);
  const nav = useCallback((id: string) => setVisor((v) => (v ? { ...v, id } : v)), []);
  return (
    <div className="app">
      <header className="top">
        <div className="brand">
          <h1>Tablero {iso}</h1>
          <p>Economía de {NOMBRE[iso]} · datos al <b>{fechaCorta(DATOS[iso].corte)}</b></p>
        </div>
        {!UNICO && <nav className="paises" aria-label="País">
          {ISOS.map((p) => <button key={p} aria-pressed={p === iso} title={`${NOMBRE[p]} [${NOMBRE[p][0]}]`} onClick={() => setPais(p)}>{NOMBRE[p]}</button>)}
        </nav>}
        <div className="flex-1" />
        <label className="search" title="Buscar gráficos [/]">
          <svg width="13" height="13" viewBox="0 0 16 16" aria-hidden style={{ color: 'var(--fg-3)' }}><circle cx="7" cy="7" r="5" fill="none" stroke="currentColor" strokeWidth="1.5" /><line x1="11" y1="11" x2="15" y2="15" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" /></svg>
          <input ref={busca} value={q} placeholder="Buscar gráfico…" aria-label="Buscar gráficos" onChange={(e) => { setQ(e.target.value); if (e.target.value) setTab('biblioteca'); }} />
          <span className="kbd">/</span>
        </label>
        <nav className="flex items-center gap-4" aria-label="Acciones">
          <button className="linkbtn" onClick={() => setCapa('nota')} title="Nota ejecutiva imprimible [N]">Nota</button>
          <button className="linkbtn" onClick={() => setCapa('fuentes')} title="Fuentes y límites de los datos [F]">Fuentes</button>
          <button className="linkbtn" onClick={() => setOscuro((x) => !x)} title="Cambiar tema [D]">{oscuro ? 'Claro' : 'Oscuro'}</button>
        </nav>
      </header>
      <nav className="tabs" role="tablist" aria-label="Secciones">
        {tabs.map((t) => (
          <Fragment key={t.id}>
            {t.id === 'comparar' && <span className="sep" aria-hidden />}
            <button role="tab" id={`tab-${t.id}`} aria-selected={tab === t.id} aria-controls="vista" title={`${t.label} [${t.key.toUpperCase()}]`} onClick={() => setTab(t.id)}>{t.label}</button>
          </Fragment>
        ))}
      </nav>
      <main className="view" id="vista" role="tabpanel" aria-labelledby={`tab-${tab}`} key={`${iso}-${tab}`}>
        {propia && <Pestana c={ctx} t={propia} />}
        {tab === 'comparar' && <Comparar c={ctx} />}
        {tab === 'analisis' && <Analisis c={ctx} />}
        {tab === 'historico' && <Historico c={ctx} />}
        {tab === 'biblioteca' && <Biblioteca lista={lista} q={q} setQ={setQ} onOpen={(id, l) => setVisor({ id, lista: l })} />}
      </main>
      {visor && <Visor lista={visor.lista} id={visor.id} pais={d.nombre} lectura={d.lecturas[visor.id]} onClose={cerrarVisor} onNav={nav} />}
      {capa === 'nota' && <Nota iso={iso} d={d} onClose={cerrar} />}
      {capa === 'fuentes' && <Fuentes iso={iso} d={d} onClose={cerrar} />}
    </div>
  );
}
