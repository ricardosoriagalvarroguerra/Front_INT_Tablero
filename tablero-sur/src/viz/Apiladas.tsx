import { escalaY } from './escala';
import { useMemo, useState } from 'react';
import { Frame, useFrame } from './Frame';
import { textW } from './useSize';
import { axisFmt } from '../fmt';

export interface ApiladasProps {
  labels: string[];
  /** Componentes que suman (con signo): los positivos se apilan hacia arriba y los negativos hacia abajo. */
  partes: { name: string; values: (number | null)[]; color: string }[];
  /** Resultado neto, dibujado como un punto en tinta. */
  total?: { name: string; values: (number | null)[] };
  fmt?: (v: number) => string;
  tickFmt?: (v: number) => string;
}

/** Columnas apiladas con signo y el neto marcado: de qué está hecho un resultado. */
export function Apiladas(p: ApiladasProps) {
  return (
    <div className="flex flex-col h-full min-h-0 gap-1.5">
      <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11.5px] muted">
        {p.partes.map((s) => (
          <span key={s.name} className="inline-flex items-center gap-1.5"><i style={{ width: 9, height: 9, borderRadius: 2, background: s.color, display: 'inline-block' }} />{s.name}</span>
        ))}
        {p.total && <span className="inline-flex items-center gap-1.5"><i style={{ width: 8, height: 8, borderRadius: 8, background: 'var(--fg)', display: 'inline-block' }} />{p.total.name}</span>}
      </div>
      <div className="relative flex-1 min-h-0"><Frame>{(w, h) => <Plot {...p} w={w} h={h} />}</Frame></div>
    </div>
  );
}

function Plot({ labels, partes, total, fmt, tickFmt, w, h }: ApiladasProps & { w: number; h: number }) {
  const { setTip } = useFrame();
  const [hi, setHi] = useState<number | null>(null);
  const g = useMemo(() => {
    const N = labels.length;
    const pos = labels.map((_, i) => partes.reduce((s, x) => s + Math.max(0, x.values[i] ?? 0), 0));
    const neg = labels.map((_, i) => partes.reduce((s, x) => s + Math.min(0, x.values[i] ?? 0), 0));
    const tot = (total?.values ?? []).filter((v): v is number => v != null);
    const hiV = Math.max(0, ...pos, ...tot);
    const loV = Math.min(0, ...neg, ...tot);
    const span = hiV - loV || 1;
    const pt = 8;
    const pb = 20;
    const nT = Math.max(2, Math.min(5, Math.round((h - pt - pb) / 44)));
    const { y, ticks } = escalaY(loV < 0 ? loV - span * 0.1 : 0, hiV > 0 ? hiV + span * 0.1 : 0, [h - pb, pt], nT);
    const tf = tickFmt ?? axisFmt(ticks);
    const pl = Math.max(...ticks.map((t) => textW(tf(t)))) + 8;
    const band = (w - pl - 4) / Math.max(1, N);
    const bw = Math.max(3, Math.min(24, band * 0.62));
    const paso = Math.max(1, Math.ceil((Math.max(...labels.map((l) => textW(l))) + 8) / band));
    return { y, ticks, tf, vf: fmt ?? tf, pl, band, bw, paso, pt, pb, N };
  }, [labels, partes, total, fmt, tickFmt, w, h]);
  const { y } = g;
  const cx = (i: number) => g.pl + g.band * (i + 0.5);
  return (
    <svg width={w} height={h} className="block select-none" role="img" style={{ overflow: 'visible' }}>
      {g.ticks.map((t) => (
        <g key={t}>
          <line x1={g.pl} x2={w} y1={y(t)} y2={y(t)} style={{ stroke: t === 0 ? 'var(--axis-cur)' : 'var(--line)' }} />
          <text x={g.pl - 8} y={y(t) + 3.5} textAnchor="end" fontSize="11" className="num" style={{ fill: 'var(--fg-3)' }}>{g.tf(t)}</text>
        </g>
      ))}
      {labels.map((l, i) => {
        let up = 0;
        let dn = 0;
        return (
          <g key={i} opacity={hi == null || hi === i ? 1 : 0.5}>
            {partes.map((s) => {
              const v = s.values[i];
              if (!v) return null;
              const a = v > 0 ? up : dn;
              if (v > 0) up += v; else dn += v;
              const y1 = y(Math.max(a, a + v));
              const y2 = y(Math.min(a, a + v));
              return <rect key={s.name} x={cx(i) - g.bw / 2} width={g.bw} y={y1 + (v > 0 ? 0 : 1)} height={Math.max(1, y2 - y1 - 1)} rx={2} style={{ fill: s.color }} />;
            })}
            {total?.values[i] != null && <circle cx={cx(i)} cy={y(total.values[i]!)} r={Math.min(4.5, g.bw / 2 + 1)} strokeWidth="2" style={{ fill: 'var(--fg)', stroke: 'var(--bg)' }} />}
            {(g.N - 1 - i) % g.paso === 0 && <text x={cx(i)} y={h - 5} textAnchor="middle" fontSize="11" className="num" style={{ fill: i === g.N - 1 ? 'var(--fg-2)' : 'var(--fg-3)' }}>{l}</text>}
            <rect x={cx(i) - g.band / 2} width={g.band} y={0} height={h - g.pb} fill="transparent"
              onMouseEnter={() => {
                setHi(i);
                setTip({ x: cx(i), y: y(Math.max(0, total?.values[i] ?? 0)), title: l, lines: [
                  ...(total?.values[i] != null ? [{ k: total.name, v: g.vf(total.values[i]!) }] : []),
                  ...partes.filter((s) => s.values[i] != null).map((s) => ({ k: s.name, v: g.vf(s.values[i]!), mark: s.color })),
                ] });
              }}
              onMouseLeave={() => { setHi(null); setTip(null); }} />
          </g>
        );
      })}
    </svg>
  );
}
