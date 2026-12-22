// Una sola carga para todo el tablero: cada ruta llega por su lado y lo que falte queda en null (s/d).
import { useCallback, useEffect, useMemo, useState } from 'react';
import { api } from './api';
import { pulirTodo } from './pulir';
import { invalidarAnalisis, useAnalisis } from './useAnalisis';
import type { CalendarEvent, ComercioRow, ConflictoRanking, Country, Fuente, FxCommoditiesData, HeatmapData, PulsoItem, RiesgoSoberano } from '../types';
import type { Agregado, Analisis } from '../types-analisis';

export interface Datos {
  a: Analisis | null;
  paises: Country[];
  heat: HeatmapData | null;
  riesgo: RiesgoSoberano[];
  fx: FxCommoditiesData | null;
  comercio: ComercioRow[];
  conflictos: ConflictoRanking[];
  agenda: CalendarEvent[];
  fuentes: Fuente[];
  agregados: Agregado[];
  pulso: PulsoItem[];
}
const VACIO: Omit<Datos, 'a'> = { paises: [], heat: null, riesgo: [], fx: null, comercio: [], conflictos: [], agenda: [], fuentes: [], agregados: [], pulso: [] };

export function useDatos(): { d: Datos; cargando: boolean; recargar: () => void } {
  const { data: a, estado } = useAnalisis();
  const [d, setD] = useState(VACIO);
  const [tick, setTick] = useState(0);
  useEffect(() => {
    const c = new AbortController();
    const put = <K extends keyof typeof VACIO>(k: K, p: Promise<(typeof VACIO)[K]>) =>
      p.then((v) => !c.signal.aborted && setD((o) => ({ ...o, [k]: v }))).catch(() => undefined);
    put('paises', api.paises(c.signal));
    put('heat', api.heatmap(c.signal));
    put('riesgo', api.riesgo(c.signal));
    put('fx', api.fx(c.signal));
    put('comercio', api.comercio(c.signal));
    put('conflictos', api.conflictos(c.signal));
    // El API incluye los últimos siete días; la agenda sólo muestra lo que viene.
    const hoy = new Date().toISOString().slice(0, 10);
    put('agenda', api.calendario(c.signal).then((x) => x.filter((e) => e.fecha.slice(0, 10) >= hoy)));
    put('fuentes', api.fuentes(c.signal));
    put('agregados', api.agregados(c.signal));
    put('pulso', api.pulso(c.signal));
    return () => c.abort();
  }, [tick]);
  const recargar = useCallback(() => {
    invalidarAnalisis();
    setTick((t) => t + 1);
  }, []);
  const datos = useMemo<Datos>(() => pulirTodo({ a, ...d }), [a, d]);
  return { d: datos, cargando: estado === 'loading', recargar };
}
