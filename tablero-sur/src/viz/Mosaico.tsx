import { useState } from 'react';
import { Frame, useFrame } from './Frame';
import { textW } from './useSize';

export interface MosaicoProps {
  items: { label: string; v: number; note?: string }[];
  fmt: (v: number) => string;
}

interface Caja { i: number; x: number; y: number; w: number; h: number }

/** Reparto «squarified»: cajas lo más cuadradas posible, de mayor a menor. */
function repartir(vals: number[], W: number, H: number): Caja[] {
  const total = vals.reduce((a, b) => a + b, 0);
  const areas = vals.map((v) => (v / total) * W * H);
  const out: Caja[] = [];
  let [x, y, w, h] = [0, 0, W, H];
  let k = 0;
  const peor = (fila: number[], lado: number) => {
    const s = fila.reduce((a, b) => a + b, 0);
    return Math.max(...fila.map((a) => Math.max((lado * lado * a) / (s * s), (s * s) / (lado * lado * a))));
  };
  while (k < areas.length) {
    const lado = Math.min(w, h);
    const fila = [areas[k]];
    while (k + fila.length < areas.length && peor([...fila, areas[k + fila.length]], lado) <= peor(fila, lado)) fila.push(areas[k + fila.length]);
    const s = fila.reduce((a, b) => a + b, 0);
    const grosor = s / lado;
    let o = 0;
    fila.forEach((a, j) => {
      const largo = a / grosor;
      out.push(w >= h ? { i: k + j, x, y: y + o, w: grosor, h: largo } : { i: k + j, x: x + o, y, w: largo, h: grosor });
      o += largo;
    });
    if (w >= h) { x += grosor; w -= grosor; } else { y += grosor; h -= grosor; }
    k += fila.length;
  }
  return out;
}

/** Mosaico de participación: el tamaño es el peso; la tinta, para el principal. */
export function Mosaico({ items, fmt }: MosaicoProps) {
  const orden = [...items].filter((x) => x.v > 0).sort((a, b) => Number(a.label === 'Resto') - Number(b.label === 'Resto') || b.v - a.v);
  return <Frame>{(w, h) => <Plot items={orden} fmt={fmt} w={w} h={h} />}</Frame>;
}

function Plot({ items, fmt, w, h }: MosaicoProps & { w: number; h: number }) {
  const { setTip } = useFrame();
  const [hi, setHi] = useState<number | null>(null);
  const cajas = repartir(items.map((x) => x.v), w, h);
  const partir = (t: string, max: number) => {
    const out: string[] = [];
    for (const p of t.split(' ')) {
      const u = out[out.length - 1];
      if (u && textW(`${u} ${p}`, 12) <= max) out[out.length - 1] = `${u} ${p}`;
      else out.push(p);
    }
    return out;
  };
  return (
    <svg width={w} height={h} className="block select-none" role="img">
      {cajas.map((c) => {
        const it = items[c.i];
        const osc = c.i === 0;
        const lineas = partir(it.label, c.w - 16);
        const cabeNombre = lineas.every((l) => textW(l, 12) <= c.w - 12) && c.h >= lineas.length * 14 + 24;
        const cabeValor = textW(fmt(it.v), 12, 600) <= c.w - 10 && c.h >= 22;
        return (
          <g key={it.label} opacity={hi == null || hi === c.i ? 1 : 0.6}
            onMouseEnter={() => { setHi(c.i); setTip({ x: c.x + c.w / 2, y: c.y + c.h / 2, title: it.label, lines: [{ v: fmt(it.v) }, ...(it.note ? [{ v: it.note }] : [])] }); }}
            onMouseLeave={() => { setHi(null); setTip(null); }}>
            <rect x={c.x} y={c.y} width={Math.max(0, c.w - 2)} height={Math.max(0, c.h - 2)} rx="2"
              style={{ fill: osc ? 'var(--fg)' : it.label === 'Resto' ? 'transparent' : `color-mix(in srgb, var(--fg) ${Math.max(9, 26 - c.i * 3)}%, var(--bg))`, stroke: it.label === 'Resto' ? 'var(--axis)' : 'none' }} />
            {cabeValor && <text x={c.x + 8} y={c.y + 17} fontSize="12.5" fontWeight="600" className="num" style={{ fill: osc ? 'var(--bg)' : 'var(--fg)' }}>{fmt(it.v)}</text>}
            {cabeNombre && lineas.map((l, j) => <text key={j} x={c.x + 8} y={c.y + 33 + j * 14} fontSize="12" style={{ fill: osc ? 'var(--bg)' : 'var(--fg-2)' }}>{l}</text>)}
          </g>
        );
      })}
    </svg>
  );
}
