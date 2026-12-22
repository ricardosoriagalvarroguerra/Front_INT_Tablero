import { useState } from 'react';
import { Frame, useFrame } from './Frame';
import { textW } from './useSize';

export interface HeatCol { id: string; label: string; polarity?: 'up' | 'down' | 'none' }
export interface HeatRow { id: string; label: string; strong?: boolean; cells: Record<string, { v: number | null; z?: number | null } | undefined> }
export interface HeatGridProps {
  cols: HeatCol[];
  rows: HeatRow[];
  fmt: (v: number, col: string) => string;
  onPick?: (row: string) => void;
}

/**
 * Tabla de calor: el número siempre visible; el fondo sólo aparece cuando el valor se aleja
 * de lo normal (|z| ≥ 0,5). Naranja = desfavorable, azul = favorable, según el indicador.
 */
export function HeatGrid(p: HeatGridProps) {
  return <Frame>{(w, h) => <Grid {...p} w={w} h={h} />}</Frame>;
}

function Grid({ cols: todas, rows: all, fmt, onPick, w, h }: HeatGridProps & { w: number; h: number }) {
  const { setTip } = useFrame();
  const [hi, setHi] = useState<string | null>(null);
  const head = 22;
  const rows = all.slice(0, Math.max(1, Math.floor((h - head) / 17)));
  const rh = Math.max(17, Math.min(46, (h - head) / rows.length));
  const lw = Math.min(Math.max(...rows.map((r) => textW(r.label, 12, r.strong ? 600 : 400))) + 12, w * 0.34);
  const cols = todas.slice(0, Math.max(1, Math.min(todas.length, Math.floor((w - lw) / 38))));
  const cw = (w - lw) / cols.length;
  const bg = (z: number | null | undefined, pol: HeatCol['polarity']) => {
    if (z == null || pol === 'none' || !pol || Math.abs(z) < 0.5) return 'transparent';
    const good = pol === 'up' ? z > 0 : z < 0;
    const a = Math.round(Math.min(1, (Math.abs(z) - 0.3) / 2) * 62) + 8;
    return `color-mix(in srgb, ${good ? 'var(--up)' : 'var(--dn)'} ${a}%, transparent)`;
  };
  const cut = (s: string, max: number, size = 11) => {
    let t = s;
    while (t.length > 3 && textW(t, size) > max) t = t.slice(0, -1);
    return t === s ? s : t.slice(0, -1) + '…';
  };
  return (
    <svg width={w} height={head + rh * rows.length} className="block select-none" role="img">
      {cols.map((c, j) => (
        <text key={c.id} x={lw + cw * (j + 1) - (textW(c.label, 11) > cw - 12 ? 2 : 8)} y={12} textAnchor="end" fontSize="11" style={{ fill: 'var(--fg-3)' }}>{cut(c.label, cw - 1)}</text>
      ))}
      {rows.map((r, i) => (
        <g key={r.id} transform={`translate(0 ${head + i * rh})`} opacity={hi && hi !== r.id ? 0.5 : 1} style={{ cursor: onPick ? 'pointer' : 'default' }} onClick={() => onPick?.(r.id)}
          onMouseEnter={() => setHi(r.id)} onMouseLeave={() => { setHi(null); setTip(null); }}>
          <rect width={w} height={rh} fill="transparent" />
          <text x={0} y={rh / 2 + 4} fontSize="12" fontWeight={r.strong ? 600 : 400} style={{ fill: 'var(--fg)' }}>{cut(r.label, lw - 8, 12)}</text>
          {cols.map((c, j) => {
            const cell = r.cells[c.id];
            return (
              <g key={c.id} onMouseEnter={() => setTip({ x: lw + cw * (j + 0.5), y: head + i * rh, title: `${r.label} · ${c.label}`, lines: [{ v: cell?.v != null ? fmt(cell.v, c.id) : 's/d' }] })}>
                <rect x={lw + cw * j + 1} y={1} width={cw - 2} height={rh - 2} rx="2" style={{ fill: bg(cell?.z, c.polarity) }} />
                <text x={lw + cw * (j + 1) - 8} y={rh / 2 + 4} textAnchor="end" fontSize="11.5" className="num" style={{ fill: cell?.v != null ? 'var(--fg)' : 'var(--fg-3)' }}>{cell?.v != null ? fmt(cell.v, c.id) : '·'}</text>
              </g>
            );
          })}
        </g>
      ))}
    </svg>
  );
}
