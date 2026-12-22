import { useLayoutEffect, useRef, useState } from 'react';

/** Mide un elemento con ResizeObserver: los gráficos dibujan en píxeles reales (texto siempre del mismo tamaño). */
export function useSize<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const set = (w: number, h: number) =>
      setSize((s) => (Math.abs(s.w - w) < 1 && Math.abs(s.h - h) < 1 ? s : { w: Math.floor(w), h: Math.floor(h) }));
    const r = el.getBoundingClientRect();
    set(r.width, r.height);
    const ro = new ResizeObserver(([e]) => set(e.contentRect.width, e.contentRect.height));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, size] as const;
}

let ctx: CanvasRenderingContext2D | null = null;
/** Ancho de un texto en Archivo (para reservar márgenes sin recortar etiquetas). */
export function textW(s: string, size = 11, weight = 400): number {
  if (typeof document === 'undefined') return s.length * size * 0.55;
  if (!ctx) ctx = document.createElement('canvas').getContext('2d');
  if (!ctx) return s.length * size * 0.55;
  ctx.font = `${weight} ${size}px Archivo, system-ui, sans-serif`;
  return ctx.measureText(s).width;
}
