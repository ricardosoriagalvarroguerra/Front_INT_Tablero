import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Header } from './components/Header';
import { Tabs, type TabDef } from './components/Tabs';
import { ChartModal } from './components/overlays/ChartModal';
import { FuentesModal } from './components/overlays/FuentesModal';
import { NotaEjecutiva } from './components/overlays/NotaEjecutiva';
import { buildCatalog, dia, type TabId } from './charts/catalog';
import { useDatos } from './lib/useDatos';
import { useOrigen } from './lib/useOrigen';
import { Biblioteca } from './tabs/Biblioteca';
import { Comercio, Crecimiento, Deuda, Geopolitica, Latam, Mercados, Paises, Resumen, Tasas } from './tabs/vistas';
import type { TabProps } from './tabs/common';
import type { Theme } from './types';

const TABS: (TabDef & { id: TabId })[] = [
  { id: 'resumen', label: 'Resumen' },
  { id: 'crecimiento', label: 'Crecimiento' },
  { id: 'tasas', label: 'Inflación y tasas' },
  { id: 'mercados', label: 'Mercados' },
  { id: 'deuda', label: 'Deuda y riesgo' },
  { id: 'comercio', label: 'Comercio' },
  { id: 'latam', label: 'América Latina' },
  { id: 'paises', label: 'Países' },
  { id: 'geopolitica', label: 'Geopolítica' },
  { id: 'biblioteca', label: 'Biblioteca de gráficos' },
];
const VIEWS: Record<Exclude<TabId, 'biblioteca'>, (p: TabProps) => JSX.Element> = {
  resumen: Resumen, crecimiento: Crecimiento, tasas: Tasas, mercados: Mercados, deuda: Deuda, comercio: Comercio, latam: Latam, paises: Paises, geopolitica: Geopolitica,
};
const tabInicial = (): TabId => {
  const h = window.location.hash.replace('#', '') as TabId;
  return TABS.some((t) => t.id === h) ? h : 'resumen';
};

export default function App() {
  const { d, cargando, recargar } = useDatos();
  const { origen, snapshot } = useOrigen();
  const [theme, setTheme] = useState<Theme>(() => (document.documentElement.classList.contains('dark') ? 'dark' : 'light'));
  const [tab, setTabState] = useState<TabId>(tabInicial);
  const [query, setQuery] = useState('');
  const [chart, setChart] = useState<{ id: string; list: string[] } | null>(null);
  const [nota, setNota] = useState(false);
  const [fuentes, setFuentes] = useState(false);
  const [pais, setPais] = useState('BRA');
  const searchRef = useRef<HTMLInputElement>(null);

  const setTab = useCallback((t: TabId) => {
    setTabState(t);
    history.replaceState(null, '', `#${t}`);
  }, []);
  useEffect(() => {
    const onHash = () => setTabState(tabInicial());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);
  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    try {
      localStorage.setItem('int_tema', theme);
    } catch {
      /* sin almacenamiento */
    }
  }, [theme]);
  useEffect(() => {
    document.documentElement.classList.toggle('nota-abierta', nota);
  }, [nota]);

  const charts = useMemo(() => buildCatalog(d), [d]);
  const C = useMemo(() => Object.fromEntries(charts.map((c) => [c.id, c])), [charts]);

  const hayModal = !!(chart || nota || fuentes);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (el && ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName)) {
        if (e.key === 'Escape') el.blur();
        return;
      }
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === 'Escape') {
        setChart(null);
        setNota(false);
        setFuentes(false);
        return;
      }
      if (hayModal) return;
      const k = e.key.toLowerCase();
      if (e.key === '/') {
        e.preventDefault();
        searchRef.current?.focus();
      } else if (/^[1-9]$/.test(e.key)) setTab(TABS[Number(e.key) - 1].id);
      else if (e.key === '0' || k === 'b') {
        e.preventDefault(); // la biblioteca enfoca su buscador: que la tecla no se escriba ahí
        setTab('biblioteca');
      }
      else if (k === 'd') setTheme((t) => (t === 'dark' ? 'light' : 'dark'));
      else if (k === 'n') setNota(true);
      else if (k === 'r') recargar();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [hayModal, recargar, setTab]);

  const props: TabProps = {
    d, C, pais, go: setTab,
    verPais: (iso) => {
      setPais(iso);
      setTab('paises');
    },
    openChart: (id) => setChart({ id, list: charts.filter((c) => c.tab === tab || c.id === id).map((c) => c.id) }),
  };
  const View = tab === 'biblioteca' ? null : VIEWS[tab];
  const corte = d.a?.corte.mercados ? dia(d.a.corte.mercados) : '…';

  return (
    <div className="app">
      <Header theme={theme} toggleTheme={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))} corte={corte} enVivo={origen === 'api'} cargando={cargando} query={query}
        setQuery={(q) => {
          setQuery(q);
          if (q.trim() && tab !== 'biblioteca') setTab('biblioteca');
        }}
        searchRef={searchRef} onNota={() => setNota(true)} onFuentes={() => setFuentes(true)} onRefresh={recargar} />
      <Tabs tabs={TABS} active={tab} onChange={(id) => setTab(id as TabId)} sepBefore="biblioteca" />
      <main className="view" key={tab}>
        {View ? <View {...props} /> : <Biblioteca charts={charts} query={query} setQuery={setQuery} onOpen={(id, list) => setChart({ id, list })} />}
      </main>
      <ChartModal c={chart ? C[chart.id] ?? null : null} list={chart?.list ?? []} onClose={() => setChart(null)} onNav={(id) => setChart((c) => (c ? { ...c, id } : c))}
        onGo={(t) => {
          setChart(null);
          setTab(t);
        }} />
      <FuentesModal abierta={fuentes} fuentes={d.fuentes} onClose={() => setFuentes(false)}
        origen={origen === 'api' ? 'Datos en vivo del servidor.' : snapshot ? `Copia guardada el ${dia(snapshot.generado)}: el servidor no respondió.` : 'Conectando…'} />
      {nota && <NotaEjecutiva onClose={() => setNota(false)} />}
    </div>
  );
}
