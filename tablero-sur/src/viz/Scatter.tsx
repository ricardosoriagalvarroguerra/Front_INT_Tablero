import { useState } from 'react';
import { scaleLinear, scaleSqrt } from 'd3-scale';
import { Frame, useFrame } from './Frame';
import { textW } from './useSize';
import { axisFmt } from '../fmt';

export interface SPoint {
  id: string;
  label: string;
  x: number;
  y: number;
  /** Tamaño relativo (área). */
  size?: number;
  /** Punto protagonista: tinta y siempre rotulado. */
  strong?: boolean;
  tone?: 'up' | 'dn';
}

export interface ScatterProps {
  points: SPoint[];
  xLabel: string;
  yLabel: string;
  xFmt?: (v: number) => string;
  yFmt?: (v: number) => string;
  /** Cruces de referencia (cuadrantes). */
  xRef?: number;
  yRef?: number;
  /** Nombre de cada esquina: [arriba-izq, arriba-der, abajo-izq, abajo-der]. */
  corners?: [string, string, string, string];
  xDomain?: [number, number];
  yDomain?: [number, number];
  /** Diagonal y = x (p. ej. tasa = inflación). */
  diagonal?: string;
  onPick?: (id: string) => void;
}

/** Dispersión con cuadrantes: posición relativa de cada economía en dos ejes a la vez. */
export function Scatter(p: ScatterProps) {
  return <Frame>{(w, h) => <Plot {...p} w={w} h={h} />}</Frame>;
}

function Plot({ points, xLabel, yLabel, xFmt, yFmt, xRef, yRef, corners, xDomain, yDomain, diagonal, onPick, w, h }: ScatterProps & { w: number; h: number }) {
  const { setTip } = useFrame();
  const [hi, setHi] = useState<string | null>(null);
  const small = w < 330 || h < 170;
  const ext = (vals: number[], ref?: number, k = 0.07): [number, number] => {
    const all = ref != null ? [...vals, ref] : vals;
    const a = Math.min(...all);
    const b = Math.max(...all);
    const pad = (b - a || 1) * k;
    return [a - pad, b + pad];
  };
  const xd = xDomain ?? ext(points.map((p) => p.x), xRef);
  const yd = yDomain ?? ext(points.map((p) => p.y), yRef, corners ? 0.14 : 0.07);
  const pb = small ? 20 : 34;
  const pt = small ? 8 : 20;
  const y = scaleLinear().domain(yd).range([h - pb, pt]);
  const yT = y.ticks(Math.max(2, Math.min(6, Math.round(h / 60))));
  const yf = axisFmt([...yT, 0]);
  const pl = Math.max(...yT.map((t) => textW(yf(t)))) + 8;
  const x = scaleLinear().domain(xd).range([pl + 6, w - 10]);
  const xT = x.ticks(Math.max(2, Math.min(7, Math.round(w / 90))));
  const xf = axisFmt([...xT, 0]);
  const r = scaleSqrt().domain([0, Math.max(...points.map((p) => p.size ?? 1))]).range([2.5, small ? 9 : 17]);
  const rad = (p: SPoint) => (p.size != null ? r(p.size) : p.strong ? 5.5 : 4);
  const inside = points.filter((p) => p.x >= xd[0] && p.x <= xd[1] && p.y >= yd[0] && p.y <= yd[1]);

  // Rótulos voraces: primero los protagonistas, luego los más grandes; se omite el que pise a otro.
  const boxes: [number, number, number, number][] = inside.map((p) => {
    const q = Math.min(rad(p), 7);
    return [x(p.x) - q, y(p.y) - q, x(p.x) + q, y(p.y) + q];
  });
  const esquinas = !small && corners ? corners.map((c, i) => { const tw = textW(c, 10.5); const x0 = i % 2 ? w - 4 - tw : pl + 4; const y0 = i < 2 ? pt : h - pb - 16; return { c, b: [x0, y0, x0 + tw, y0 + 14] as [number, number, number, number] }; }) : [];
  const labels: Record<string, { x: number; y: number; a: 'start' | 'end' | 'middle' }> = {};
  const hit = (b: [number, number, number, number]) => boxes.some((o) => b[0] < o[2] && b[2] > o[0] && b[1] < o[3] && b[3] > o[1]);
  if (diagonal && !small) {
    const b = Math.min(xd[1], yd[1]);
    const tw = textW(diagonal, 10.5);
    boxes.push([x(b) - 6 - tw, y(b) + 4, x(b) - 6, y(b) + 17]);
  }
  const libres = esquinas.filter((e) => !hit(e.b));
  libres.forEach((e) => boxes.push(e.b));
  if (!small || inside.some((p) => p.strong)) {
    [...inside]
      .sort((a, b) => Number(!!b.strong) - Number(!!a.strong) || (b.size ?? 0) - (a.size ?? 0))
      .filter((p) => !small || p.strong)
      .forEach((p) => {
        const tw = textW(p.label, 11, p.strong ? 600 : 400);
        const q = rad(p) + 4;
        const cx = x(p.x);
        const cy = y(p.y);
        const opts: { x: number; y: number; a: 'start' | 'end' | 'middle'; b: [number, number, number, number] }[] = [
          { x: cx + q, y: cy + 4, a: 'start', b: [cx + q, cy - 6, cx + q + tw, cy + 6] },
          { x: cx - q, y: cy + 4, a: 'end', b: [cx - q - tw, cy - 6, cx - q, cy + 6] },
          { x: cx, y: cy - q - 1, a: 'middle', b: [cx - tw / 2, cy - q - 12, cx + tw / 2, cy - q] },
          { x: cx, y: cy + q + 9, a: 'middle', b: [cx - tw / 2, cy + q, cx + tw / 2, cy + q + 12] },
        ];
        const ok = opts.find((o) => o.b[0] > pl && o.b[2] < w && o.b[1] > pt - 6 && o.b[3] < h - pb && !hit(o.b));
        if (ok) {
          labels[p.id] = ok;
          boxes.push(ok.b);
        }
      });
  }
  const fx = xFmt ?? xf;
  const fy = yFmt ?? yf;
  return (
    <svg width={w} height={h} className="block select-none" role="img" style={{ overflow: 'visible' }}>
      {yT.map((t) => (
        <g key={t}>
          <line x1={pl} x2={w} y1={y(t)} y2={y(t)} style={{ stroke: 'var(--line)' }} />
          <text x={pl - 8} y={y(t) + 3.5} textAnchor="end" fontSize="11" className="num" style={{ fill: 'var(--fg-3)' }}>{yf(t)}</text>
        </g>
      ))}
      {xT.map((t) => (
        <text key={t} x={x(t)} y={h - pb + 14} textAnchor="middle" fontSize="11" className="num" style={{ fill: 'var(--fg-3)' }}>{xf(t)}</text>
      ))}
      {xRef != null && <line x1={x(xRef)} x2={x(xRef)} y1={pt} y2={h - pb} style={{ stroke: 'var(--axis-cur)' }} />}
      {yRef != null && <line x1={pl} x2={w} y1={y(yRef)} y2={y(yRef)} style={{ stroke: 'var(--axis-cur)' }} />}
      {diagonal && (() => {
        const a = Math.max(xd[0], yd[0]);
        const b = Math.min(xd[1], yd[1]);
        return b > a ? (
          <g>
            <line x1={x(a)} y1={y(a)} x2={x(b)} y2={y(b)} strokeDasharray="3 3" style={{ stroke: 'var(--axis-cur)' }} />
            {!small && <text x={x(b) - 6} y={y(b) + 14} textAnchor="end" fontSize="10.5" paintOrder="stroke" strokeWidth="3" style={{ fill: 'var(--fg-3)', stroke: 'var(--bg)' }}>{diagonal}</text>}
          </g>
        ) : null;
      })()}
      {!small && (
        <>
          <text x={pl} y={10} fontSize="11" style={{ fill: 'var(--fg-2)' }}>↑ {yLabel}</text>
          <text x={w} y={h - 3} textAnchor="end" fontSize="11" style={{ fill: 'var(--fg-2)' }}>{xLabel} →</text>
        </>
      )}
      {libres.map((e) => <text key={e.c} x={e.b[0]} y={e.b[1] + 11} fontSize="10.5" style={{ fill: 'var(--fg-3)' }}>{e.c}</text>)}
      {[...inside].sort((a, b) => Number(!!a.strong) - Number(!!b.strong) || (b.size ?? 0) - (a.size ?? 0)).map((p) => {
        const c = p.tone === 'up' ? 'var(--up)' : p.tone === 'dn' ? 'var(--dn)' : p.strong ? 'var(--fg)' : 'var(--fg-3)';
        const l = labels[p.id];
        return (
          <g
            key={p.id}
            style={{ cursor: onPick ? 'pointer' : 'default' }}
            opacity={hi && hi !== p.id ? 0.35 : 1}
            onClick={() => onPick?.(p.id)}
            onMouseEnter={() => {
              setHi(p.id);
              setTip({ x: x(p.x), y: y(p.y), title: p.label, lines: [{ k: xLabel, v: fx(p.x) }, { k: yLabel, v: fy(p.y) }] });
            }}
            onMouseLeave={() => {
              setHi(null);
              setTip(null);
            }}
          >
            <circle cx={x(p.x)} cy={y(p.y)} r={Math.max(12, rad(p))} fill="transparent" />
            <circle cx={x(p.x)} cy={y(p.y)} r={rad(p)} strokeWidth="1.5" style={{ fill: c, fillOpacity: p.strong || p.tone ? 0.9 : 0.55, stroke: 'var(--bg)' }} />
            {l && <text x={l.x} y={l.y} textAnchor={l.a} fontSize="11" fontWeight={p.strong ? 600 : 400} paintOrder="stroke" strokeWidth="3" strokeLinejoin="round" style={{ fill: p.strong ? 'var(--fg)' : 'var(--fg-2)', stroke: 'var(--bg)' }}>{p.label}</text>}
          </g>
        );
      })}
    </svg>
  );
}
