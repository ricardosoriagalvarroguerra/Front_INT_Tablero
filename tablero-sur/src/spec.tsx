// Un gráfico es un dato con forma: de la misma especificación salen el dibujo, la tabla y el CSV.

import { LineChart, type LineChartProps } from './viz/LineChart';
import { BarChart, HBars, type BarChartProps, type HBarsProps } from './viz/BarChart';
import { Apiladas, type ApiladasProps } from './viz/Apiladas';
import { DotScale, type DotScaleProps } from './viz/DotScale';
import { Scatter, type ScatterProps } from './viz/Scatter';
import { HeatGrid, type HeatGridProps } from './viz/HeatGrid';
import { Mosaico, type MosaicoProps } from './viz/Mosaico';
import { Trayectoria, type TrayectoriaProps } from './viz/Trayectoria';

export type Spec =
  | ({ t: 'linea' } & LineChartProps)
  | ({ t: 'barras' } & BarChartProps)
  | ({ t: 'apiladas' } & ApiladasProps)
  | ({ t: 'ranking' } & HBarsProps)
  | ({ t: 'escala' } & DotScaleProps)
  | ({ t: 'dispersion' } & ScatterProps)
  | ({ t: 'calor' } & HeatGridProps)
  | ({ t: 'mosaico' } & MosaicoProps)
  | ({ t: 'trayectoria' } & TrayectoriaProps);

export const FORMA: Record<Spec['t'], string> = {
  linea: 'Línea', barras: 'Barras', apiladas: 'Barras apiladas', ranking: 'Ranking', escala: 'Escala', dispersion: 'Dispersión', calor: 'Calor', mosaico: 'Mosaico', trayectoria: 'Trayectoria',
};

export function Grafico({ s }: { s: Spec }) {
  switch (s.t) {
    case 'linea': return <LineChart {...s} />;
    case 'barras': return <BarChart {...s} />;
    case 'apiladas': return <Apiladas {...s} />;
    case 'ranking': return <HBars {...s} />;
    case 'escala': return <DotScale {...s} />;
    case 'dispersion': return <Scatter {...s} />;
    case 'calor': return <HeatGrid {...s} />;
    case 'mosaico': return <Mosaico {...s} />;
    case 'trayectoria': return <Trayectoria {...s} />;
  }
}

type Celda = string | number | null;
export function tabla(s: Spec): { cols: string[]; filas: Celda[][] } {
  switch (s.t) {
    case 'linea': return { cols: ['Período', ...s.series.map((x) => x.name)], filas: s.labels.map((l, i) => [l, ...s.series.map((x) => x.values[i] ?? null)]) };
    case 'barras': return { cols: ['Período', 'Valor'], filas: s.labels.map((l, i) => [l, s.values[i]]) };
    case 'apiladas': return { cols: ['Período', ...s.partes.map((x) => x.name), ...(s.total ? [s.total.name] : [])], filas: s.labels.map((l, i) => [l, ...s.partes.map((x) => x.values[i] ?? null), ...(s.total ? [s.total.values[i] ?? null] : [])]) };
    case 'ranking': return { cols: ['', 'Valor'], filas: s.items.map((x) => [x.label, x.value]) };
    case 'escala': { const r = s.rows.some((x) => x.ref != null); return { cols: ['', 'Valor', ...(r ? [s.rows.find((x) => x.refLabel)?.refLabel ?? 'Referencia'] : [])], filas: s.rows.map((x) => [x.label, x.value, ...(r ? [x.ref ?? null] : [])]) }; }
    case 'dispersion': return { cols: ['', s.xLabel, s.yLabel], filas: s.points.map((x) => [x.label, x.x, x.y]) };
    case 'calor': return { cols: ['', ...s.cols.map((c) => c.label)], filas: s.rows.map((r) => [r.label, ...s.cols.map((c) => r.cells[c.id]?.v ?? null)]) };
    case 'mosaico': return { cols: ['', 'Participación'], filas: s.items.map((x) => [x.label, x.v]) };
    case 'trayectoria': return { cols: ['Año', s.xLabel, s.yLabel], filas: s.puntos.map((x) => [x.label + (x.proy ? ' (proy.)' : ''), x.x, x.y]) };
  }
}
