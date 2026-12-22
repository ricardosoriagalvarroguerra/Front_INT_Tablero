import { escalaY } from './escala';
import { useMemo, useState } from 'react';
import { scaleLinear } from 'd3-scale';
import { Frame, useFrame } from './Frame';
import { textW } from './useSize';
import { axisFmt } from '../fmt';

/** Columna/barra con 4px redondeados en el extremo del dato y recta en la base. */
function barPath(x: number, w: number, y0: number, y1: number): string {
  const hgt = Math.abs(y1 - y0);
  const r = Math.min(4, w / 2, hgt);
  if (hgt < 0.5) return '';
  if (y1 <= y0) return `M${x},${y0}V${y1 + r}Q${x},${y1} ${x + r},${y1}H${x + w - r}Q${x + w},${y1} ${x + w},${y1 + r}V${y0}Z`;
  return `M${x},${y0}V${y1 - r}Q${x},${y1} ${x + r},${y1}H${x + w - r}Q${x + w},${y1} ${x + w},${y1 - r}V${y0}Z`;
}
function hbarPath(x0: number, x1: number, y: number, t: number): string {
  const len = Math.abs(x1 - x0);
  const r = Math.min(4, t / 2, len);
  if (len < 0.5) return '';
  if (x1 >= x0) return `M${x0},${y}H${x1 - r}Q${x1},${y} ${x1},${y + r}V${y + t - r}Q${x1},${y + t} ${x1 - r},${y + t}H${x0}Z`;
  return `M${x0},${y}H${x1 + r}Q${x1},${y} ${x1},${y + r}V${y + t - r}Q${x1},${y + t} ${x1 + r},${y + t}H${x0}Z`;
}

/** Color por polaridad: lo desfavorable en naranja, lo favorable en azul, el resto en gris. */
export function toneColor(v: number, pol: 'up' | 'down' | 'none', strong = false): string {
  if (pol === 'none' || v === 0) return strong ? 'var(--fg)' : 'var(--axis-cur)';
  const good = pol === 'up' ? v > 0 : v < 0;
  return good ? (strong ? 'var(--fg)' : 'var(--axis-cur)') : 'var(--dn)';
}

export interface BarChartProps {
  labels: string[];
  values: (number | null)[];
  fmt?: (v: number) => string;
  tickFmt?: (v: number) => string;
  /** Color de cada columna; por defecto gris con la última en tinta. */
  color?: (v: number, i: number) => string;
  refs?: { value: number; label: string }[];
  /** Columnas con valor rotulado: la última (defecto), ninguna o todas (solo series cortas). */
  labelMode?: 'last' | 'none' | 'all';
  /** Índice desde el que los valores son proyección/parciales (trama tenue). */
  shadeFrom?: number;
}

export function BarChart(props: BarChartProps) {
  return <Frame>{(w, h) => <ColPlot {...props} w={w} h={h} />}</Frame>;
}

function ColPlot({ labels, values, fmt, tickFmt, color, refs = [], labelMode = 'last', shadeFrom, w, h }: BarChartProps & { w: number; h: number }) {
  const { setTip } = useFrame();
  const [hi, setHi] = useState<number | null>(null);
  const g = useMemo(() => {
    const vals = values.filter((v): v is number => v != null);
    const all = [0, ...vals, ...refs.map((r) => r.value)];
    let min = Math.min(...all);
    let max = Math.max(...all);
    if (min === max) max = min + 1;
    const span = max - min;
    if (max > 0) max += span * 0.14;
    if (min < 0) min -= span * 0.14;
    const pt = 8;
    const pb = 20;
    const nT = Math.max(2, Math.min(5, Math.round((h - pt - pb) / 44)));
    const { y, ticks } = escalaY(min, max, [h - pb, pt], nT);
    const tf = tickFmt ?? axisFmt([...ticks, ...vals]);
    const vf = fmt ?? tf;
    const pl = Math.max(...ticks.map((t) => textW(tf(t)))) + 8;
    const N = values.length;
    const band = (w - pl - 4) / Math.max(1, N);
    const bw = Math.max(3, Math.min(24, band * 0.62));
    const cx = (i: number) => pl + band * (i + 0.5);
    const lw = Math.max(...labels.map((l) => textW(l))) + 8;
    const step = Math.max(1, Math.ceil(lw / band));
    const xl = labels.map((_, i) => (N - 1 - i) % step === 0);
    // La última etiqueta se corre hacia adentro si no entra: la anterior cede su lugar cuando quedan pegadas.
    const uw = textW(labels[N - 1] ?? '');
    const ux = Math.min(cx(N - 1), w - uw / 2 - 1) - uw / 2;
    for (let i = 0; i < N - 1; i++) if (xl[i] && cx(i) + textW(labels[i]) / 2 + 7 > ux) xl[i] = false;
    return { y, ticks, tf, vf, pl, bw, band, cx, xl, pt, pb };
  }, [labels, values, fmt, tickFmt, refs, w, h]);
  const { y } = g;
  const N = values.length;
  // El rótulo de una referencia va donde no pisa ninguna columna; si no hay lugar, se lee en la leyenda del tooltip.
  const libre = (r: { value: number; label: string }): number | null => {
    const tw = textW(r.label, 10.5);
    const arriba = y(r.value) - 15;
    const abajo = y(r.value) - 1;
    for (let i = -1; i < N; i++) {
      const x0 = i < 0 ? g.pl + 3 : g.cx(i) + g.bw / 2 + 3;
      if (x0 + tw > w) return null;
      const choca = values.some((v, j) => {
        if (v == null) return false;
        const a = g.cx(j) - g.bw / 2 - 2;
        const [t, b] = [Math.min(y(0), y(v)) - (j === N - 1 ? 16 : 0), Math.max(y(0), y(v))];
        return x0 < a + g.bw + 4 && x0 + tw > a && arriba < b && abajo > t;
      });
      if (!choca) return x0;
    }
    return null;
  };
  // El valor de una columna positiva se apoya sobre la más alta de las que tiene debajo, para no pisarlas.
  const techo = (v: number, i: number) => {
    const tw = textW(g.vf(v), 11, 600);
    const c = Math.max(g.pl + tw / 2, Math.min(g.cx(i), w - tw / 2 - 1));
    return Math.min(...values.map((u, j) => (u != null && Math.abs(g.cx(j) - c) < tw / 2 + g.bw / 2 + 1 ? y(Math.max(0, u)) : Infinity)), y(v)) - 5;
  };
  const colorOf = (v: number, i: number) => (color ? color(v, i) : i === N - 1 ? 'var(--fg)' : 'var(--axis-cur)');

  return (
    <svg width={w} height={h} className="block select-none" style={{ overflow: 'visible' }} role="img">
      {g.ticks.map((t) => (
        <g key={t}>
          <line x1={g.pl} x2={w} y1={y(t)} y2={y(t)} strokeWidth="1" style={{ stroke: t === 0 ? 'var(--axis-cur)' : 'var(--line)' }} />
          <text x={g.pl - 8} y={y(t) + 3.5} textAnchor="end" fontSize="11" className="num" style={{ fill: 'var(--fg-3)' }}>
            {g.tf(t)}
          </text>
        </g>
      ))}
      {values.map((v, i) => {
        if (v == null) return null;
        const x = g.cx(i) - g.bw / 2;
        const proj = shadeFrom != null && i >= shadeFrom;
        const show = labelMode === 'all' || (labelMode === 'last' && i === N - 1) || hi === i;
        return (
          <g key={i} opacity={hi == null || hi === i ? 1 : 0.55}>
            <path d={barPath(x, g.bw, y(0), y(v))} style={{ fill: colorOf(v, i), opacity: proj ? 0.45 : 1 }} />
            {show && hi == null && (
              <text x={Math.max(g.pl + textW(g.vf(v), 11, 600) / 2, Math.min(g.cx(i), w - textW(g.vf(v), 11, 600) / 2 - 1))} y={v >= 0 ? techo(v, i) : y(v) + 13} textAnchor="middle" fontSize="11" fontWeight="600" className="num" style={{ fill: 'var(--fg)' }}>
                {g.vf(v)}
              </text>
            )}
          </g>
        );
      })}
      {refs.map((r) => (
        <g key={r.label}>
          <line x1={g.pl} x2={w} y1={y(r.value)} y2={y(r.value)} strokeDasharray="3 3" style={{ stroke: 'var(--axis-cur)' }} />
          {libre(r) != null && (
            <text x={libre(r)!} y={y(r.value) - 4} fontSize="10.5" style={{ fill: 'var(--fg-2)' }}>
              {r.label}
            </text>
          )}
        </g>
      ))}
      {labels.map((l, i) =>
        g.xl[i] ? (
          <text key={i} x={Math.min(g.cx(i), w - textW(l) / 2 - 1)} y={h - 5} textAnchor="middle" fontSize="11" className="num" style={{ fill: i === N - 1 ? 'var(--fg-2)' : 'var(--fg-3)' }}>
            {l}
          </text>
        ) : null,
      )}
      {values.map((v, i) => (
        <rect
          key={i}
          x={g.cx(i) - g.band / 2}
          width={g.band}
          y={0}
          height={h - g.pb}
          fill="transparent"
          onMouseEnter={() => {
            setHi(i);
            if (v != null) setTip({ x: g.cx(i), y: y(Math.max(0, v)), title: labels[i] + (shadeFrom != null && i >= shadeFrom ? ' · parcial' : ''), lines: [{ v: g.vf(v) }] });
          }}
          onMouseLeave={() => {
            setHi(null);
            setTip(null);
          }}
        />
      ))}
    </svg>
  );
}

// ─── Barras horizontales (rankings, composición, variaciones) ─────────
export interface HItem {
  /** Fila que resume las que no caben. */
  hueco?: boolean;
  label: string;
  value: number | null;
  color?: string;
  /** Fila destacada (tinta y etiqueta en negrita). */
  strong?: boolean;
  note?: string;
}

export interface HBarsProps {
  items: HItem[];
  fmt?: (v: number) => string;
  /** 'share' arranca en cero; 'diverging' centra el cero (variaciones ±). */
  mode?: 'share' | 'diverging';
  /** En diverging: si subir es favorable ('up'), desfavorable ('down') o neutro. */
  polarity?: 'up' | 'down' | 'none';
  /** Si hay fila destacada, el resto va en gris. */
  emphasis?: boolean;
}

export function HBars(props: HBarsProps) {
  return <Frame>{(w, h) => <HPlot {...props} w={w} h={h} />}</Frame>;
}

function trim(s: string, max: number, size = 12): string {
  if (textW(s, size) <= max) return s;
  let t = s;
  while (t.length > 3 && textW(t + '…', size) > max) t = t.slice(0, -1);
  return t + '…';
}

function HPlot({ items: todos, fmt = (v) => String(v), mode = 'share', polarity = 'none', emphasis, w, h }: HBarsProps & { w: number; h: number }) {
  const { setTip } = useFrame();
  const [hi, setHi] = useState<number | null>(null);
  // Si no caben todas las filas se dicen cuántas faltan: en un ranking con signo se conservan las dos puntas.
  const max = Math.max(2, Math.floor(h / 16));
  const corte = todos.length > max ? (mode === 'diverging' ? Math.ceil((max - 1) / 2) : max - 1) : -1;
  const items: HItem[] = corte < 0 ? todos : [...todos.slice(0, corte), { label: `⋯ ${todos.length - max + 1} más`, value: null, hueco: true }, ...(mode === 'diverging' && max - 1 > corte ? todos.slice(-(max - 1 - corte)) : [])];
  const N = items.length;
  const rh = Math.max(16, Math.min(46, h / Math.max(1, N)));
  const t = Math.max(6, Math.min(15, rh * 0.42));
  const fs = rh < 20 ? 11.5 : 12;
  const lw = Math.min(Math.max(...items.map((i) => textW(i.label, fs, i.strong ? 600 : 400))) + 12, w * 0.44);
  const vw = Math.max(...items.map((i) => (i.value != null ? textW(fmt(i.value), 11, 600) : 20))) + 10;
  const vals = items.map((i) => i.value ?? 0);
  const lo = mode === 'diverging' ? Math.min(0, ...vals) : 0;
  const hiV = Math.max(0, ...vals);
  const neg = mode === 'diverging' && lo < 0;
  const x = scaleLinear().domain([lo, hiV === lo ? lo + 1 : hiV]).range([lw + (neg ? vw : 0), w - vw]);
  const anyStrong = emphasis ?? items.some((i) => i.strong);
  const colorOf = (it: HItem) => {
    if (it.color) return it.color;
    if (mode === 'diverging' && polarity !== 'none' && it.value != null && it.value !== 0) {
      const good = polarity === 'up' ? it.value > 0 : it.value < 0;
      return good ? 'var(--up)' : 'var(--dn)';
    }
    if (anyStrong) return it.strong ? 'var(--fg)' : 'var(--axis)';
    return 'var(--fg-2)';
  };
  return (
    <svg width={w} height={Math.min(h, rh * N)} className="block select-none" role="img">
      {neg && <line x1={x(0)} x2={x(0)} y1={0} y2={rh * N} style={{ stroke: 'var(--axis-cur)' }} />}
      {items.map((it, i) => {
        const yy = i * rh;
        const v = it.value;
        return (
          <g
            key={it.label + i}
            opacity={hi == null || hi === i ? 1 : 0.6}
            onMouseEnter={() => {
              setHi(i);
              setTip({ x: v != null ? x(v) : lw, y: yy, title: it.label, lines: [{ v: v != null ? fmt(v) : 's/d' }, ...(it.note ? [{ v: it.note }] : [])] });
            }}
            onMouseLeave={() => {
              setHi(null);
              setTip(null);
            }}
          >
            <rect x={0} y={yy} width={w} height={rh} fill="transparent" />
            <text x={0} y={yy + rh / 2 + 4} fontSize={fs} fontWeight={it.strong ? 600 : 400} style={{ fill: it.strong || !anyStrong ? 'var(--fg)' : 'var(--fg-2)' }}>
              {trim(it.label, lw - 12, fs)}
            </text>
            {it.hueco ? null : v != null ? (
              <>
                <path d={hbarPath(x(0), x(v), yy + (rh - t) / 2, t)} style={{ fill: colorOf(it) }} />
                <text
                  x={v >= 0 ? x(v) + 6 : x(v) - 6}
                  y={yy + rh / 2 + 4}
                  textAnchor={v >= 0 ? 'start' : 'end'}
                  fontSize="11"
                  fontWeight="600"
                  className="num"
                  style={{ fill: 'var(--fg)' }}
                >
                  {fmt(v)}
                </text>
              </>
            ) : (
              <text x={x(0) + 2} y={yy + rh / 2 + 4} fontSize="11" style={{ fill: 'var(--fg-3)' }}>
                s/d
              </text>
            )}
          </g>
        );
      })}
    </svg>
  );
}
