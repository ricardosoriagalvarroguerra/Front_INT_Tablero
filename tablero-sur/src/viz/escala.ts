import { scaleLinear } from 'd3-scale';

/**
 * Escala lineal que redondea los extremos sólo si no desperdicia altura: con pocas marcas,
 * redondear puede duplicar el rango y aplastar los datos.
 */
export function escalaY(min: number, max: number, rango: [number, number], k: number) {
  const s = scaleLinear().domain([min, max]).range(rango);
  const r = s.copy().nice(k);
  const [a, b] = r.domain();
  if (b - a <= (max - min) * 1.3) return { y: r, ticks: r.ticks(k) };
  let t = s.ticks(k);
  for (let i = k + 1; t.length < 3 && i < k + 4; i++) t = s.ticks(i);
  return { y: s, ticks: t };
}
