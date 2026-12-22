import { useState } from 'react';
import { scaleLinear, scaleSymlog } from 'd3-scale';
import { Frame, useFrame } from './Frame';
import { textW } from './useSize';
import { axisFmt } from '../fmt';

export interface TrayectoriaProps {
  puntos: { label: string; x: number; y: number; proy?: boolean }[];
  xLabel: string;
  yLabel: string;
  xFmt: (v: number) => string;
  yFmt: (v: number) => string;
  /** Eje x logarítmico simétrico. */
  xLog?: boolean;
  xRef?: number;
  yRef?: number;
}

/** Recorrido en el tiempo en dos dimensiones: cada punto es un año, unidos en orden. */
export function Trayectoria(p: TrayectoriaProps) {
  return <Frame>{(w, h) => <Plot {...p} w={w} h={h} />}</Frame>;
}

function Plot({ puntos, xLabel, yLabel, xFmt, yFmt, xLog, xRef, yRef, w, h }: TrayectoriaProps & { w: number; h: number }) {
  const { setTip } = useFrame();
  const [hi, setHi] = useState<number | null>(null);
  const small = w < 330 || h < 170;
  const X = puntos.map((q) => q.x);
  const Y = [...puntos.map((q) => q.y), ...(yRef != null ? [yRef] : [])];
  const pb = small ? 20 : 34;
  const pt = small ? 8 : 20;
  const y = scaleLinear().domain([Math.min(...Y), Math.max(...Y)]).nice(5).range([h - pb, pt]);
  const yT = y.ticks(Math.max(2, Math.min(6, Math.round(h / 60))));
  const yf = axisFmt(yT);
  const pl = Math.max(...yT.map((t) => textW(yf(t)))) + 8;
  const lineal = scaleLinear().domain([Math.min(...X, xRef ?? Infinity), Math.max(...X, xRef ?? -Infinity)]).nice(5).range([pl + 8, w - 16]);
  const x = xLog ? scaleSymlog().constant(3).domain([Math.min(0, ...X), Math.max(...X) * 1.2]).range([pl + 8, w - 16]) : lineal;
  const xT = xLog ? [0, 5, 10, 25, 50, 100, 250, 1000, 3000].filter((t) => t <= x.domain()[1]) : lineal.ticks(Math.max(2, Math.min(7, Math.round(w / 90))));
  const xf = axisFmt(xT);
  const N = puntos.length;
  const ult = puntos.reduce((a, q, i) => (q.proy ? a : i), 0);
  // Rótulos: primero el último dato, el primero y los extremos; se omite el que pise a otro.
  const orden = [ult, 0, N - 1, ...[...puntos.keys()].sort((a, b) => Math.abs(puntos[b].y) - Math.abs(puntos[a].y))].filter((v, i, a) => a.indexOf(v) === i);
  const cajas: number[][] = puntos.map((q) => [x(q.x) - 5, y(q.y) - 5, x(q.x) + 5, y(q.y) + 5]);
  const rot: Record<number, { x: number; y: number }> = {};
  for (const i of orden) {
    const tw = textW(puntos[i].label, 11, i === ult ? 600 : 400);
    const [cx, cy] = [x(puntos[i].x), y(puntos[i].y)];
    for (const [ox, oy] of [[8, 4], [-8 - tw, 4], [-tw / 2, -9], [-tw / 2, 17]]) {
      const b = [cx + ox, cy + oy - 10, cx + ox + tw, cy + oy + 2];
      if (b[0] < pl || b[2] > w || b[1] < 0 || b[3] > h - pb || cajas.some((o) => b[0] < o[2] && b[2] > o[0] && b[1] < o[3] && b[3] > o[1])) continue;
      rot[i] = { x: cx + ox, y: cy + oy };
      cajas.push(b);
      break;
    }
    if (small && Object.keys(rot).length > 2) break;
  }
  return (
    <svg width={w} height={h} className="block select-none" role="img" style={{ overflow: 'visible' }}>
      {yT.map((t) => (
        <g key={t}>
          <line x1={pl} x2={w} y1={y(t)} y2={y(t)} style={{ stroke: t === (yRef ?? 0) ? 'var(--axis-cur)' : 'var(--line)' }} />
          <text x={pl - 8} y={y(t) + 3.5} textAnchor="end" fontSize="11" className="num" style={{ fill: 'var(--fg-3)' }}>{yf(t)}</text>
        </g>
      ))}
      {xT.map((t) => <text key={t} x={x(t)} y={h - pb + 14} textAnchor="middle" fontSize="11" className="num" style={{ fill: 'var(--fg-3)' }}>{xf(t)}</text>)}
      {xRef != null && <line x1={x(xRef)} x2={x(xRef)} y1={pt} y2={h - pb} style={{ stroke: 'var(--axis-cur)' }} />}
      {!small && (
        <>
          <text x={pl} y={10} fontSize="11" style={{ fill: 'var(--fg-2)' }}>↑ {yLabel}</text>
          <text x={w} y={h - 3} textAnchor="end" fontSize="11" style={{ fill: 'var(--fg-2)' }}>{xLabel} →</text>
        </>
      )}
      {puntos.slice(1).map((q, i) => (
        <line key={i} x1={x(puntos[i].x)} y1={y(puntos[i].y)} x2={x(q.x)} y2={y(q.y)} strokeWidth="1.5" strokeDasharray={q.proy ? '3 3' : undefined}
          style={{ stroke: 'var(--fg)', opacity: q.proy ? 0.5 : 0.16 + 0.6 * ((i + 1) / N) }} />
      ))}
      {puntos.map((q, i) => (
        <g key={i} onMouseEnter={() => { setHi(i); setTip({ x: x(q.x), y: y(q.y), title: q.label + (q.proy ? ' · proyección' : ''), lines: [{ k: xLabel, v: xFmt(q.x) }, { k: yLabel, v: yFmt(q.y) }] }); }} onMouseLeave={() => { setHi(null); setTip(null); }}>
          <circle cx={x(q.x)} cy={y(q.y)} r="11" fill="transparent" />
          <circle cx={x(q.x)} cy={y(q.y)} r={i === ult ? 5.5 : hi === i ? 5 : 3.6} strokeWidth="1.5"
            style={{ fill: q.proy ? 'var(--bg)' : i === ult ? 'var(--fg)' : 'var(--fg-3)', stroke: q.proy ? 'var(--fg-3)' : 'var(--bg)' }} />
          {rot[i] && <text x={rot[i].x} y={rot[i].y} fontSize="11" fontWeight={i === ult ? 600 : 400} className="num" paintOrder="stroke" strokeWidth="3" strokeLinejoin="round" style={{ fill: i === ult ? 'var(--fg)' : 'var(--fg-2)', stroke: 'var(--bg)' }}>{q.label}</text>}
        </g>
      ))}
    </svg>
  );
}
