import { useState } from 'react';
import { scaleLinear } from 'd3-scale';
import { Frame, useFrame } from './Frame';
import { textW } from './useSize';

export interface DumbRow { label: string; from: number | null; to: number | null; strong?: boolean }
export interface DumbbellProps {
  rows: DumbRow[];
  fromLabel: string;
  toLabel: string;
  fmt: (v: number) => string;
  /** Si subir es favorable ('up'), desfavorable ('down') o neutro. */
  polarity?: 'up' | 'down' | 'none';
  refs?: { value: number; label: string }[];
  domain?: [number, number];
}

/** Antes → después: anillo hueco = punto de partida, punto lleno = llegada, color = juicio del cambio. */
export function Dumbbell(p: DumbbellProps) {
  return (
    <div className="flex flex-col h-full min-h-0 gap-1">
      <div className="flex gap-4 text-[11.5px] muted">
        <span className="inline-flex items-center gap-1.5"><svg width="9" height="9"><circle cx="4.5" cy="4.5" r="3.5" style={{ fill: 'var(--bg)', stroke: 'var(--fg-3)', strokeWidth: 1.4 }} /></svg>{p.fromLabel}</span>
        <span className="inline-flex items-center gap-1.5"><svg width="9" height="9"><circle cx="4.5" cy="4.5" r="4" style={{ fill: 'var(--fg)' }} /></svg>{p.toLabel}</span>
      </div>
      <div className="relative flex-1 min-h-0"><Frame>{(w, h) => <Plot {...p} w={w} h={h} />}</Frame></div>
    </div>
  );
}

function Plot({ rows: all, fromLabel, toLabel, fmt, polarity = 'none', refs = [], domain, w, h }: DumbbellProps & { w: number; h: number }) {
  const { setTip } = useFrame();
  const [hi, setHi] = useState<number | null>(null);
  const axis = refs.length ? 16 : 0;
  const maxRows = Math.max(1, Math.floor((h - axis) / 17));
  const rows = all.slice(0, maxRows);
  const rh = Math.max(17, Math.min(32, (h - axis) / rows.length));
  const lw = Math.min(Math.max(...rows.map((r) => textW(r.label, 12, r.strong ? 600 : 400))) + 12, w * 0.4);
  const vw = Math.max(...rows.map((r) => (r.to != null ? textW(fmt(r.to), 11, 600) : 20))) + 10;
  // El valor va del lado hacia el que se movió, junto al punto lleno.
  const cortar = (s: string) => { let t = s; while (t.length > 3 && textW(t + '…', 12) > lw - 10) t = t.slice(0, -1); return textW(s, 12) <= lw - 6 ? s : t.trimEnd() + '…'; };
  const vals = rows.flatMap((r) => [r.from, r.to]).filter((v): v is number => v != null);
  const d = domain ?? [Math.min(...vals, ...refs.map((r) => r.value)), Math.max(...vals, ...refs.map((r) => r.value))];
  const baja = rows.some((r) => r.from != null && r.to != null && r.to < r.from && (r.to - d[0]) / (d[1] - d[0] || 1) < (vw + 10) / Math.max(1, w - lw - vw));
  const x = scaleLinear().domain(d).range([lw + (baja ? vw : 0) + 8, w - vw - 8]).clamp(true);
  return (
    <svg width={w} height={Math.min(h, rh * rows.length + axis)} className="block select-none" role="img">
      {refs.map((r) => (
        <g key={r.label}>
          <line x1={x(r.value)} x2={x(r.value)} y1={0} y2={rh * rows.length} strokeDasharray="3 3" style={{ stroke: 'var(--axis-cur)' }} />
          <text x={x(r.value)} y={rh * rows.length + 12} textAnchor="middle" fontSize="10.5" style={{ fill: 'var(--fg-3)' }}>{r.label}</text>
        </g>
      ))}
      {rows.map((r, i) => {
        const cy = i * rh + rh / 2;
        const dif = r.from != null && r.to != null ? r.to - r.from : 0;
        const c = polarity === 'none' || Math.abs(dif) < 1e-9 ? 'var(--fg)' : (polarity === 'up') === dif > 0 ? 'var(--up)' : 'var(--dn)';
        return (
          <g key={r.label} opacity={hi == null || hi === i ? 1 : 0.45}
            onMouseEnter={() => {
              setHi(i);
              setTip({ x: r.to != null ? x(r.to) : lw, y: cy - 10, title: r.label, lines: [{ k: fromLabel, v: r.from != null ? fmt(r.from) : 's/d' }, { k: toLabel, v: r.to != null ? fmt(r.to) : 's/d' }] });
            }}
            onMouseLeave={() => {
              setHi(null);
              setTip(null);
            }}
          >
            <rect x={0} y={i * rh} width={w} height={rh} fill="transparent" />
            <text x={0} y={cy + 4} fontSize="12" fontWeight={r.strong ? 600 : 400} style={{ fill: 'var(--fg)' }}>{cortar(r.label)}</text>
            {r.from != null && r.to != null && <line x1={x(r.from)} x2={x(r.to)} y1={cy} y2={cy} strokeWidth="2" style={{ stroke: c, opacity: 0.45 }} />}
            {r.from != null && <circle cx={x(r.from)} cy={cy} r="4" strokeWidth="1.5" style={{ fill: 'var(--bg)', stroke: 'var(--fg-3)' }} />}
            {r.to != null && <circle cx={x(r.to)} cy={cy} r="5" strokeWidth="1.5" style={{ fill: c, stroke: 'var(--bg)' }} />}
            {r.to != null && <text x={dif < 0 ? x(r.to) - 10 : x(r.to) + 10} textAnchor={dif < 0 ? 'end' : 'start'} y={cy + 4} fontSize="11" fontWeight="600" className="num" style={{ fill: 'var(--fg)' }}>{fmt(r.to)}</text>}
          </g>
        );
      })}
    </svg>
  );
}
