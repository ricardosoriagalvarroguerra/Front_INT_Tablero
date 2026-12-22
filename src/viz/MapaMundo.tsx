import { WORLD, WORLD_VIEWBOX } from '../data/worldGeo';
import { Frame, useFrame } from './Frame';

interface Props { valores: Record<string, number>; centro: number; rango: number; fmt: (v: number) => string; bueno: 'alto' | 'bajo'; leyenda?: [string, string, string] }

const color = (v: number, { centro, rango, bueno }: Pick<Props, 'centro' | 'rango' | 'bueno'>) => {
  const z = Math.max(-1, Math.min(1, (v - centro) / rango));
  const good = bueno === 'alto' ? z > 0 : z < 0;
  return `color-mix(in srgb, ${good ? 'var(--up)' : 'var(--dn)'} ${Math.round(12 + Math.abs(z) * 78)}%, var(--bg-2))`;
};

/** Coroplético divergente: neutro en el valor de referencia, azul favorable, naranja desfavorable. */
export function MapaMundo(p: Props) {
  return <Frame>{(w, h) => <Plot {...p} w={w} h={h} />}</Frame>;
}

function Plot(p: Props & { w: number; h: number }) {
  const { setTip } = useFrame();
  const { w, h, valores, fmt, leyenda } = p;
  const k = Math.min(w / WORLD_VIEWBOX.w, (h - (leyenda ? 18 : 0)) / (WORLD_VIEWBOX.h - 40));
  const ox = (w - WORLD_VIEWBOX.w * k) / 2;
  return (
    <svg width={w} height={h} className="block select-none" role="img">
      <g transform={`translate(${ox} 0) scale(${k})`}>
        {WORLD.filter((c) => c.name !== 'Antarctica').map((c, i) => {
          const v = c.iso3 ? valores[c.iso3] : undefined;
          return (
            <path key={i} d={c.d} vectorEffect="non-scaling-stroke" strokeWidth="0.6" style={{ fill: v != null ? color(v, p) : 'var(--bg-2)', stroke: 'var(--bg)' }}
              onMouseEnter={v != null ? () => setTip({ x: ox + c.cx * k, y: c.cy * k, title: c.name, lines: [{ v: fmt(v) }] }) : undefined} onMouseLeave={v != null ? () => setTip(null) : undefined} />
          );
        })}
      </g>
      {leyenda && (
        <g transform={`translate(0 ${h - 12})`} fontSize="11" style={{ fill: 'var(--fg-3)' }}>
          {[-1, -0.5, 0, 0.5, 1].map((z, i) => <rect key={z} x={i * 22} width={21} height={7} style={{ fill: color(p.centro + z * p.rango, p) }} />)}
          <text x={118} y={8}>{leyenda.join(' · ')}</text>
        </g>
      )}
    </svg>
  );
}
