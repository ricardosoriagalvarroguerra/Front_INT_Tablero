import { escalaY } from './escala';
import { useMemo, useState } from 'react';
import { scaleLinear, scaleSymlog } from 'd3-scale';
import { line as d3line, area as d3area, curveLinear, curveStepAfter } from 'd3-shape';
import { Frame, Legend, useFrame } from './Frame';
import { textW } from './useSize';
import { axisFmt, n } from '../fmt';

export interface LSeries {
  name: string;
  values: (number | null)[];
  /** Color de la marca. Por defecto: tinta para la primera serie, gris para el resto. */
  color?: string;
  dash?: boolean;
}

export interface LineChartProps {
  labels: string[];
  /** Posición real de cada punto (p. ej. fecha en ms) cuando las observaciones no son equidistantes. */
  xs?: number[];
  series: LSeries[];
  fmt?: (v: number) => string;
  tickFmt?: (v: number) => string;
  /** Banda de referencia (p. ej. rango meta 3–6%). */
  band?: { from: number; to: number; label?: string };
  refs?: { value: number; label: string }[];
  /** Incluir el cero en el eje. */
  zero?: boolean;
  curve?: 'linear' | 'step';
  /** Índice desde el que los puntos son proyección (se sombrea). */
  shadeFrom?: number;
  domain?: [number, number];
  ticks?: number[];
  /** Etiqueta de valor al final de cada serie (por defecto, solo la primera). */
  endLabels?: 'first' | 'all' | 'none';
  /** Relleno suave bajo la primera serie. */
  area?: boolean;
  /** Escala logarítmica simétrica: admite cero y negativos (para inflaciones de cuatro dígitos). */
  log?: boolean;
  /** Hitos numerados sobre la primera serie (el texto va en la lista de al lado). */
  marcas?: { x: number; n: number; texto: string }[];
}

const ink = (i: number) => (i === 0 ? 'var(--fg)' : i === 1 ? 'var(--fg-3)' : 'var(--axis-cur)');

export function LineChart(props: LineChartProps) {
  const multi = props.series.length > 1;
  return (
    <div className="flex flex-col h-full min-h-0 gap-1.5">
      {multi && <Legend items={props.series.map((s, i) => ({ name: s.name, color: s.color ?? ink(i), dash: s.dash }))} />}
      <div className="relative flex-1 min-h-0">
        <Frame>{(w, h) => <LinePlot {...props} w={w} h={h} />}</Frame>
      </div>
    </div>
  );
}

function LinePlot({
  labels, xs, series, fmt, tickFmt, band, refs = [], zero, curve = 'linear', shadeFrom, domain, ticks: tickOverride,
  endLabels = 'first', area, log, marcas, w, h,
}: LineChartProps & { w: number; h: number }) {
  const { setTip } = useFrame();
  const [hi, setHi] = useState<number | null>(null);
  const small = w < 330 || h < 150;

  const g = useMemo(() => {
    const all: number[] = [];
    series.forEach((s) => s.values.forEach((v) => v != null && Number.isFinite(v) && all.push(v)));
    const dataVals = [...all];
    if (band) all.push(band.from, band.to);
    refs.forEach((r) => all.push(r.value));
    if (zero) all.push(0);
    let [min, max] = domain ?? [Math.min(...all), Math.max(...all)];
    if (!Number.isFinite(min)) { min = 0; max = 1; }
    if (min === max) { min -= 1; max += 1; }
    if (!domain) {
      const span = max - min;
      max += span * 0.1;
      if (!(zero && min >= 0)) min -= span * 0.08;
    }
    const pt = 8;
    const pb = 20;
    const nT = Math.max(2, Math.min(6, Math.round((h - pt - pb) / 42)));
    const auto = escalaY(min, max, [h - pb, pt], nT);
    const lineal = domain ? scaleLinear().domain([min, max]).range([h - pb, pt]) : auto.y;
    const y = log ? scaleSymlog().constant(3).domain([Math.min(0, Math.min(...all)), Math.max(...all) * 1.25]).range([h - pb, pt]) : lineal;
    const ticks = tickOverride ?? (log ? [0, 10, 100, 1000, 10000].filter((t) => t <= y.domain()[1]) : domain ? lineal.ticks(nT) : auto.ticks);
    const tf = tickFmt ?? axisFmt([...ticks, ...dataVals]);
    const vf = fmt ?? tf;
    const pl = Math.max(...ticks.map((t) => textW(tf(t)))) + 8;
    const shownEnds = series.map((_s, i) => (endLabels === 'all' || (endLabels === 'first' && i === 0)));
    const lastIdx = series.map((s) => {
      for (let i = s.values.length - 1; i >= 0; i--) if (s.values[i] != null) return i;
      return -1;
    });
    const pr = Math.max(8, ...series.map((s, i) => (shownEnds[i] && lastIdx[i] >= 0 ? textW(vf(s.values[lastIdx[i]]!), 11, 600) + 12 : 0)));
    const N = labels.length;
    const pos = xs && xs.length === N && N > 1 ? xs : labels.map((_, i) => i);
    const sx = scaleLinear().domain([pos[0], N > 1 ? pos[N - 1] : pos[0] + 1]).range(N === 1 ? [(pl + w - pr) / 2, (pl + w - pr) / 2] : [pl + 4, w - pr]);
    // Índice (también fraccionario: medio paso antes de una proyección) → píxel.
    const x = (i: number) => {
      const a = Math.max(0, Math.min(N - 1, Math.floor(i)));
      const b = Math.min(N - 1, a + 1);
      return sx(pos[a] + (pos[b] - pos[a]) * (i - a));
    };
    const cerca = (px: number) => {
      let k = 0;
      for (let i = 1; i < N; i++) if (Math.abs(x(i) - px) < Math.abs(x(k) - px)) k = i;
      return k;
    };
    const gen = d3line<[number, number | null]>()
      .defined((d) => d[1] != null && Number.isFinite(d[1]))
      .x((d) => x(d[0]))
      .y((d) => y(d[1] as number))
      .curve(curve === 'step' ? curveStepAfter : curveLinear);
    const paths = series.map((s) => gen(s.values.map((v, i) => [i, v] as [number, number | null])) ?? '');
    const base = y(Math.max(y.domain()[0], Math.min(0, y.domain()[1])));
    const areaPath = area && series[0]
      ? d3area<[number, number | null]>()
          .defined((d) => d[1] != null && Number.isFinite(d[1]))
          .x((d) => x(d[0]))
          .y0(base)
          .y1((d) => y(d[1] as number))
          .curve(curve === 'step' ? curveStepAfter : curveLinear)(series[0].values.map((v, i) => [i, v] as [number, number | null])) ?? ''
      : '';
    // Series mensuales de más de seis años: el eje marca años, no meses sueltos.
    let anios: { v: number; px: number }[] | null = null;
    if (xs && /^[a-z]{3} \d\d/.test(labels[0]) && pos[N - 1] - pos[0] > 6) {
      const paso = [1, 2, 3, 5, 10].find((k) => (sx(k) - sx(0)) >= textW('2000') + 14) ?? 10;
      anios = [];
      for (let a = Math.ceil(pos[0]); a <= pos[N - 1]; a++) if (a % paso === 0 && sx(a) >= pl + 4 && sx(a) < w - pr - 12) anios.push({ v: a, px: sx(a) });
    }
    // Etiquetas del eje X sin solaparse; la última siempre visible (pasada voraz desde el final).
    const lw = Math.max(...labels.map((l) => textW(l))) + 10;
    const cap = Math.max(1, Math.floor((w - pl - pr) / lw));
    const step = Math.max(1, Math.ceil(N / cap));
    const ext = (i: number): [number, number] => {
      const tw = textW(labels[i]);
      const cx = x(i);
      if (N === 1) return [cx - tw / 2, cx + tw / 2];
      if (i === 0) return [cx - 4, cx - 4 + tw];
      if (i === N - 1) return [cx - tw, cx];
      return [cx - tw / 2, cx + tw / 2];
    };
    const xl = labels.map(() => false);
    let edge = Infinity;
    for (let i = N - 1; i >= 0; i--) {
      if (i !== N - 1 && i % step !== 0) continue;
      const [a, b] = ext(i);
      if (b + 8 <= edge) {
        xl[i] = true;
        edge = a;
      }
    }
    // Entre dos datos separados por un hueco, un punteado tenue: el hueco se ve, pero la vista no se pierde.
    const puentes = series.map((s) => {
      const k = s.values.flatMap((v, i) => (v != null ? [i] : []));
      return k.slice(1).flatMap((b, j) => (b - k[j] > 1 ? [`M${x(k[j])},${y(s.values[k[j]]!)}L${x(b)},${y(s.values[b]!)}`] : [])).join('');
    });
    // Una referencia lleva rótulo sólo donde no pisa ninguna línea.
    const libre = refs.map((r) => {
      const tw = textW(r.label, 10.5);
      const top = y(r.value) - 15;
      const bot = y(r.value) + 1;
      if (!r.label) return null;
      for (let x0 = pl + 4; x0 + tw <= w - pr; x0 += 8) {
        const choca = series.some((s) => s.values.some((v, i) => {
          if (v == null) return false;
          const j = s.values[i + 1] == null ? i : i + 1;
          const [xa, xb] = [x(i), x(j)];
          if (xb < x0 - 4 || xa > x0 + tw + 4) return false;
          const [ya, yb] = [y(v), y(s.values[j]!)];
          return Math.max(ya, yb) > top && Math.min(ya, yb) < bot;
        }));
        if (!choca) return x0;
      }
      return null;
    });
    return { anios, puentes, libre, x, cerca, y, ticks, tf, vf, pl, pr, paths, area: areaPath, xl, lastIdx, shownEnds, pt, pb };
  }, [labels, xs, series, fmt, tickFmt, band, refs, zero, curve, domain, tickOverride, endLabels, area, log, w, h]);

  const { x, y } = g;
  // Etiquetas finales separadas al menos 12px en vertical para que no se pisen.
  const endY: Record<number, number> = {};
  {
    const items = series
      .map((_s, i) => ({ i, li: g.lastIdx[i] }))
      .filter((o) => o.li >= 0 && g.shownEnds[o.i])
      .map((o) => ({ i: o.i, y: y(series[o.i].values[o.li]!) + 4 }))
      .sort((a, b) => a.y - b.y);
    for (let k = 1; k < items.length; k++) if (items[k].y - items[k - 1].y < 12) items[k].y = items[k - 1].y + 12;
    items.forEach((o) => (endY[o.i] = o.y));
  }
  const colorOf = (i: number) => series[i].color ?? ink(i);
  const N = labels.length;

  function move(e: React.MouseEvent<SVGRectElement>) {
    const r = e.currentTarget.getBoundingClientRect();
    const px = e.clientX - r.left + g.pl;
    const i = g.cerca(px);
    setHi(i);
    setTip({
      x: x(i),
      y: Math.min(...series.map((s) => (s.values[i] != null ? y(s.values[i]!) : h))),
      title: labels[i] + (shadeFrom != null && i >= shadeFrom ? ' · proyección' : ''),
      lines: series
        .filter((s) => s.values[i] != null)
        .map((s) => ({ k: series.length > 1 ? s.name : undefined, v: g.vf(s.values[i]!), mark: series.length > 1 ? s.color ?? ink(series.indexOf(s)) : undefined })),
    });
  }

  return (
    <svg width={w} height={h} className="block select-none" style={{ overflow: 'visible' }} role="img">
      {shadeFrom != null && shadeFrom < N && (
        <g>
          <rect x={N > 1 ? x(shadeFrom - 0.5) : g.pl} y={g.pt} width={Math.max(0, w - g.pr - (N > 1 ? x(shadeFrom - 0.5) : g.pl) + 4)} height={h - g.pt - g.pb} style={{ fill: 'var(--band)' }} />
          {!small && (
            <text x={x(shadeFrom - 0.5) + 5} y={g.pt + 11} fontSize="10.5" style={{ fill: 'var(--fg-3)' }}>
              proyección
            </text>
          )}
        </g>
      )}
      {band && (
        <g>
          <rect x={g.pl} width={w - g.pl - g.pr + 4} y={y(band.to)} height={Math.max(0, y(band.from) - y(band.to))} style={{ fill: 'var(--band)' }} />
          {band.label && !small && (
            <text x={g.pl + 6} y={y(band.to) + 12} fontSize="10.5" style={{ fill: 'var(--fg-3)' }}>
              {band.label}
            </text>
          )}
        </g>
      )}
      {g.ticks.map((t) => (
        <g key={t}>
          <line x1={g.pl} x2={w - g.pr + 4} y1={y(t)} y2={y(t)} strokeWidth="1" style={{ stroke: t === 0 ? 'var(--axis-cur)' : 'var(--line)' }} />
          <text x={g.pl - 8} y={y(t) + 3.5} textAnchor="end" fontSize="11" className="num" style={{ fill: 'var(--fg-3)' }}>
            {g.tf(t)}
          </text>
        </g>
      ))}
      {refs.map((r, k) => (
        <g key={r.label}>
          <line x1={g.pl} x2={w - g.pr + 4} y1={y(r.value)} y2={y(r.value)} strokeWidth="1" strokeDasharray="3 3" style={{ stroke: 'var(--axis-cur)' }} />
          {!small && g.libre[k] != null && (
            <text x={g.libre[k]!} y={y(r.value) - 4} fontSize="10.5" style={{ fill: 'var(--fg-3)' }}>
              {r.label}
            </text>
          )}
        </g>
      ))}
      {g.anios?.map((a) => (
        <text key={a.v} x={a.px} y={h - 5} textAnchor="middle" fontSize="11" className="num" style={{ fill: 'var(--fg-3)' }}>{a.v}</text>
      ))}
      {!g.anios && labels.map((l, i) =>
        g.xl[i] ? (
          <text key={i} x={x(i)} y={h - 5} textAnchor={N === 1 ? 'middle' : i === 0 ? 'start' : i === N - 1 ? 'end' : 'middle'} dx={N > 1 && i === 0 ? -4 : 0} fontSize="11" className="num" style={{ fill: i === N - 1 ? 'var(--fg-2)' : 'var(--fg-3)' }}>
            {l}
          </text>
        ) : null,
      )}
      {hi != null && <line x1={x(hi)} x2={x(hi)} y1={g.pt} y2={h - g.pb} strokeWidth="1" style={{ stroke: 'var(--axis)' }} />}
      {area && g.area && <path d={g.area} style={{ fill: 'var(--fg)', opacity: 0.05 }} />}
      {[...series.keys()].reverse().map((i) => (
        <path key={i} d={g.paths[i]} strokeWidth={i === 0 ? 2 : 1.6} strokeDasharray={series[i].dash ? '4 3' : undefined} strokeLinejoin="round" strokeLinecap="round" style={{ fill: 'none', stroke: colorOf(i) }} />
      ))}
      {g.puentes.map((d, i) => d && <path key={`p${i}`} d={d} strokeWidth="1.2" strokeDasharray="1.5 3.5" strokeLinecap="round" style={{ fill: 'none', stroke: colorOf(i), opacity: 0.6 }} />)}
      {/* Dato aislado entre dos huecos: se marca con un punto para que no desaparezca. */}
      {series.map((s, i) => s.values.map((v, k) => (v != null && s.values[k - 1] == null && s.values[k + 1] == null && k !== g.lastIdx[i] ? <circle key={`${i}-${k}`} cx={x(k)} cy={y(v)} r="2.4" style={{ fill: colorOf(i) }} /> : null)))}
      {series.map((s, i) => {
        const li = g.lastIdx[i];
        if (li < 0) return null;
        const v = s.values[li]!;
        const ly = endY[i] ?? y(v) + 4;
        return (
          <g key={i}>
            <circle cx={x(li)} cy={y(v)} r={i === 0 ? 4 : 3} strokeWidth="2" style={{ fill: colorOf(i), stroke: 'var(--bg)' }} />
            {g.shownEnds[i] && (
              <text x={x(li) + 8} y={ly} fontSize="11" fontWeight="600" className="num" style={{ fill: 'var(--fg)' }}>
                {g.vf(v)}
              </text>
            )}
          </g>
        );
      })}
      {(marcas ?? []).map((m) => {
        // El hito se apoya en la línea: valor interpolado entre los dos puntos vecinos.
        const S = series[0].values;
        const px = (k: number) => (xs ? xs[k] : k);
        let a = -1;
        let b = -1;
        S.forEach((v, k) => { if (v == null) return; if (px(k) <= m.x) a = k; else if (b < 0) b = k; });
        if (a < 0 && b < 0) return null;
        if (a < 0) a = b;
        if (b < 0) b = a;
        const t = px(b) === px(a) ? 0 : (m.x - px(a)) / (px(b) - px(a));
        const v = S[a]! + (S[b]! - S[a]!) * Math.max(0, Math.min(1, t));
        const cx = x(a) + (x(b) - x(a)) * Math.max(0, Math.min(1, t));
        const arriba = y(v) > g.pt + 26;
        const cy = y(v) + (arriba ? -16 : 16);
        return (
          <g key={m.n} onMouseEnter={() => setTip({ x: cx, y: cy, title: undefined, lines: [{ v: m.texto }] })} onMouseLeave={() => setTip(null)}>
            <line x1={cx} x2={cx} y1={y(v)} y2={cy} style={{ stroke: 'var(--fg-3)' }} />
            <circle cx={cx} cy={cy} r="7.5" strokeWidth="1.5" style={{ fill: 'var(--bg)', stroke: 'var(--fg)' }} />
            <text x={cx} y={cy + 3.5} textAnchor="middle" fontSize="10" fontWeight="600" className="num" style={{ fill: 'var(--fg)' }}>{m.n}</text>
          </g>
        );
      })}
      {hi != null &&
        series.map((s, i) =>
          s.values[hi] != null ? <circle key={i} cx={x(hi)} cy={y(s.values[hi]!)} r="4" strokeWidth="2" style={{ fill: colorOf(i), stroke: 'var(--bg)' }} /> : null,
        )}
      <rect
        x={g.pl}
        y={0}
        width={Math.max(0, w - g.pl - g.pr + 6)}
        height={h}
        fill="transparent"
        onMouseMove={move}
        onMouseLeave={() => {
          setHi(null);
          setTip(null);
        }}
      />
    </svg>
  );
}

/** Serie mínima: tinta tenue y un punto final con el color del movimiento. */
export function Sparkline({ data, w = 64, h = 22, tone = 'var(--fg-2)' }: { data: number[]; w?: number; h?: number; tone?: string }) {
  if (!data || data.length < 2) return <svg width={w} height={h} aria-hidden />;
  const min = Math.min(...data);
  const max = Math.max(...data);
  const y = scaleLinear().domain(min === max ? [min - 1, max + 1] : [min, max]).range([h - 3, 3]);
  const x = scaleLinear().domain([0, data.length - 1]).range([2, w - 4]);
  const d = data.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join('');
  return (
    <svg width={w} height={h} className="block" aria-hidden style={{ overflow: 'visible' }}>
      <path d={d} strokeWidth="1.3" strokeLinejoin="round" style={{ fill: 'none', stroke: 'var(--fg-3)' }} />
      <circle cx={x(data.length - 1)} cy={y(data[data.length - 1])} r="2.6" style={{ fill: tone }} />
    </svg>
  );
}

export const fmtN = (d: number) => (v: number) => n(v, d);
