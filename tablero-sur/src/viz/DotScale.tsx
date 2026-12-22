import { scaleLinear } from 'd3-scale';
import { useRef, useState } from 'react';
import { Desplaza, Frame, useFrame } from './Frame';
import { textW } from './useSize';

export interface DotRow {
  label: string;
  value: number | null;
  /** Texto del valor (si no, se usa fmt). */
  display?: string;
  /** Color del punto: azul (favorable), naranja (desfavorable) o tinta. */
  tone?: 'up' | 'dn' | 'ink';
  /** Referencia (anillo hueco): valor anterior, meta o promedio. */
  ref?: number | null;
  refLabel?: string;
  note?: string;
}

export interface DotScaleProps {
  rows: DotRow[];
  domain: [number, number];
  fmt: (v: number) => string;
  /** Tramo de referencia sobre la línea (p. ej. rango meta). */
  band?: { from: number; to: number; label?: string };
  /** Cortes marcados con una muesca y su etiqueta. */
  cuts?: { value: number; label?: string }[];
  ticks?: number[];
}

/**
 * Una línea fina por variable con el punto en su valor (mismo lenguaje que el
 * simulador del sistema de diseño): el tramo de referencia se marca en gris
 * oscuro, el anillo hueco es la referencia y el punto lleva el color del juicio.
 */
export function DotScale(props: DotScaleProps) {
  return <Frame>{(w, h) => <DotPlot {...props} w={w} h={h} />}</Frame>;
}

function fit(s: string, max: number): string {
  if (textW(s, 12.5) <= max) return s;
  let t = s;
  while (t.length > 3 && textW(t + '…', 12.5) > max) t = t.slice(0, -1);
  return t + '…';
}

const TONE = { up: 'var(--up)', dn: 'var(--dn)', ink: 'var(--fg)' } as const;

function DotPlot({ rows: todas, domain, fmt, band, cuts = [], ticks, w, h }: DotScaleProps & { w: number; h: number }) {
  const { setTip } = useFrame();
  const [hi, setHi] = useState<number | null>(null);
  const axisH = 18;
  const rows = todas.slice(0, Math.max(1, Math.floor((h - axisH) / 16)));
  const N = rows.length;
  const rh = Math.max(16, Math.min(58, (h - axisH) / Math.max(1, N)));
  const lw = Math.min(Math.max(...rows.map((r) => textW(r.label, 12.5))) + 14, w * 0.42);
  const vw = Math.max(...rows.map((r) => textW(r.display ?? (r.value != null ? fmt(r.value) : 's/d'), 12.5, 600))) + 18;
  const x = scaleLinear().domain(domain).range([lw + vw + 8, w - 10]).clamp(true);
  const tk0 = ticks ?? x.ticks(Math.max(2, Math.min(6, Math.floor((w - lw - vw) / 70))));
  // Marcas del eje sin solaparse ni salirse del ancho disponible.
  const tkf = (t: number) => (Number.isInteger(t) ? fmt(t).replace(/,0+(?=\D*$)/, '') : fmt(t));
  const tk: number[] = [];
  let edge = -Infinity;
  for (const t of tk0) {
    const tw = textW(tkf(t), 11);
    const a = Math.max(x(t) - tw / 2, lw + vw - 8);
    if (a >= edge + 8 && a + tw <= w) {
      tk.push(t);
      edge = a + tw;
    }
  }
  const tx = (t: number) => {
    const tw = textW(tkf(t), 11);
    return Math.min(Math.max(x(t), lw + vw - 8 + tw / 2), w - tw / 2);
  };
  const total = rh * N + axisH;
  const caja = useRef<HTMLDivElement>(null);
  return (
    <Desplaza caja={caja} w={w} h={h} ancho={w} alto={total}>
    <svg width={w} height={total} className="block select-none" role="img">
      {rows.map((r, i) => {
        const cy = i * rh + rh / 2;
        const shown = r.display ?? (r.value != null ? fmt(r.value) : 's/d');
        return (
          <g
            key={r.label}
            opacity={hi == null || hi === i ? 1 : 0.55}
            onMouseEnter={() => {
              setHi(i);
              setTip({
                x: r.value != null ? x(r.value) : lw,
                y: cy - 8 - (caja.current?.scrollTop ?? 0),
                title: r.label,
                lines: [{ v: shown }, ...(r.ref != null ? [{ k: r.refLabel ?? 'ref.', v: fmt(r.ref) }] : []), ...(r.note ? [{ v: r.note }] : [])],
              });
            }}
            onMouseLeave={() => {
              setHi(null);
              setTip(null);
            }}
          >
            <rect x={0} y={i * rh} width={w} height={rh} fill="transparent" />
            {i > 0 && <line x1={0} x2={w} y1={i * rh} y2={i * rh} style={{ stroke: 'var(--line)' }} />}
            <text x={0} y={cy + 4.5} fontSize="12.5" style={{ fill: 'var(--fg)' }}>
              {fit(r.label, lw - 12)}
            </text>
            <text x={lw + vw - 8} y={cy + 4.5} textAnchor="end" fontSize="12.5" fontWeight="600" className="num" style={{ fill: 'var(--fg)' }}>
              {shown}
            </text>
            <line x1={x(domain[0])} x2={x(domain[1])} y1={cy} y2={cy} strokeWidth="2" style={{ stroke: 'var(--axis)' }} />
            {band && <line x1={x(band.from)} x2={x(band.to)} y1={cy} y2={cy} strokeWidth="2.5" style={{ stroke: 'var(--axis-cur)' }} />}
            {cuts.map((c) => (
              <line key={c.value} x1={x(c.value)} x2={x(c.value)} y1={cy - 5} y2={cy + 5} style={{ stroke: 'var(--fg-3)' }} />
            ))}
            {r.ref != null && <circle cx={x(r.ref)} cy={cy} r="5" strokeWidth="1.5" style={{ fill: 'var(--bg)', stroke: 'var(--fg-3)' }} />}
            {r.value != null && <circle cx={x(r.value)} cy={cy} r="6" strokeWidth="2" style={{ fill: TONE[r.tone ?? 'ink'], stroke: 'var(--bg)' }} />}
          </g>
        );
      })}
      <g transform={`translate(0, ${rh * N})`}>
        {tk.map((t) => (
          <text key={t} x={tx(t)} y={13} textAnchor="middle" fontSize="11" className="num" style={{ fill: 'var(--fg-3)' }}>
            {tkf(t)}
          </text>
        ))}
      </g>
    </svg>
    </Desplaza>
  );
}
