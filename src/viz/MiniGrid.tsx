import { Frame, useFrame } from './Frame';
import { scaleLinear } from 'd3-scale';
import { textW } from './useSize';

export interface MiniSerie { id: string; label: string; values: (number | null)[]; display: string; tone?: 'up' | 'dn'; sub?: string }

/** Mini-series con la misma escala de tiempo: comparar formas, no niveles. */
export function MiniGrid({ items, minW = 150, onPick }: { items: MiniSerie[]; minW?: number; onPick?: (id: string) => void }) {
  return <Frame>{(w, h) => <Plot items={items} minW={minW} onPick={onPick} w={w} h={h} />}</Frame>;
}

function Plot({ items: all, minW, onPick, w, h }: { items: MiniSerie[]; minW: number; onPick?: (id: string) => void; w: number; h: number }) {
  const { setTip } = useFrame();
  let cols = Math.max(1, Math.min(all.length, Math.floor((w + 20) / (minW + 20))));
  // Sin filas a medias: si con esas columnas queda una sola suelta, se reparte mejor con una más o una menos.
  const caben = (c: number) => Math.max(1, Math.floor((h + 10) / 56)) * c;
  if (caben(cols) < all.length && w / (cols + 1) > 96) cols += 1;
  if (all.length % cols === 1 && cols < all.length && w / (cols + 1) > 110) cols += 1;
  const items = all.slice(0, caben(cols));
  const nr = Math.ceil(items.length / cols);
  const cw = (w - (cols - 1) * 20) / cols;
  const ch = Math.min(120, (h - (nr - 1) * 10) / nr);
  return (
    <svg width={w} height={h} className="block select-none" role="img">
      {items.map((it, i) => {
        const x0 = (i % cols) * (cw + 20);
        const y0 = Math.floor(i / cols) * (ch + 10);
        const vals = it.values.filter((v): v is number => v != null);
        const y = scaleLinear().domain([Math.min(...vals), Math.max(...vals)]).range([ch - 6, 24]);
        const x = scaleLinear().domain([0, it.values.length - 1]).range([0, cw - 6]);
        let d = '';
        let pen = false;
        it.values.forEach((v, j) => {
          if (v == null) { pen = false; return; }
          d += `${pen ? 'L' : 'M'}${x(j).toFixed(1)},${y(v).toFixed(1)}`;
          pen = true;
        });
        const li = it.values.length - 1 - [...it.values].reverse().findIndex((v) => v != null);
        const c = it.tone === 'up' ? 'var(--up)' : it.tone === 'dn' ? 'var(--dn)' : 'var(--fg)';
        const room = cw - textW(it.display, 12, 600) - 10;
        let lab = it.label;
        while (lab.length > 3 && textW(lab, 12) > room) lab = lab.slice(0, -1);
        return (
          <g key={it.id} transform={`translate(${x0} ${y0})`} style={{ cursor: onPick ? 'pointer' : 'default' }} onClick={() => onPick?.(it.id)}
            onMouseEnter={() => setTip({ x: x0 + cw / 2, y: y0 + 20, title: it.label, lines: [{ v: it.display }, ...(it.sub ? [{ v: it.sub }] : [])] })} onMouseLeave={() => setTip(null)}>
            <rect width={cw} height={ch} fill="transparent" />
            <text y={12} fontSize="12" style={{ fill: 'var(--fg-2)' }}>{lab === it.label ? lab : lab.trimEnd() + '…'}</text>
            <text x={cw} y={12} textAnchor="end" fontSize="12" fontWeight="600" className="num" style={{ fill: 'var(--fg)' }}>{it.display}</text>
            <line x1={0} x2={cw} y1={ch - 1} y2={ch - 1} style={{ stroke: 'var(--line)' }} />
            <path d={d} strokeWidth="1.5" strokeLinejoin="round" style={{ fill: 'none', stroke: 'var(--fg-2)' }} />
            {it.values[li] != null && <circle cx={x(li)} cy={y(it.values[li]!)} r="2.8" style={{ fill: c }} />}
          </g>
        );
      })}
    </svg>
  );
}
