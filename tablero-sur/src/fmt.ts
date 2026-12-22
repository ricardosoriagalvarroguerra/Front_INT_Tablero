// Formato numérico es-UY: coma decimal, punto de miles, signo «−» tipográfico.

export function n(v: number | null | undefined, d = 1): string {
  if (v == null || !Number.isFinite(v)) return 's/d';
  const s = Math.abs(v).toLocaleString('es-UY', { minimumFractionDigits: d, maximumFractionDigits: d });
  return (v < 0 && Math.abs(v) >= 0.5 * 10 ** -d ? '−' : '') + s;
}

/** Con signo explícito (+ / −). */
export function sg(v: number | null | undefined, d = 1): string {
  if (v == null || !Number.isFinite(v)) return 's/d';
  const s = n(v, d);
  return v > 0 && s !== n(0, d) ? '+' + s : s;
}

export const pct = (v: number | null | undefined, d = 1) => (v == null ? 's/d' : `${n(v, d)}%`);

/** Cantidad de decimales razonable para una serie (ticks y etiquetas). */
export function decimalsFor(values: number[]): number {
  const max = Math.max(...values.map((v) => Math.abs(v)), 0);
  if (max >= 1000) return 0;
  if (max >= 100) return 0;
  if (max >= 10) return 1;
  return values.some((v) => Math.abs(v * 10 - Math.round(v * 10)) > 1e-6) ? 2 : 1;
}

/** Formateador compacto para ejes: 18.216 → 18,2 mil. */
export function axisFmt(values: number[]): (v: number) => string {
  const max = Math.max(...values.map((v) => Math.abs(v)), 0);
  if (max >= 10000) return (v) => (v === 0 ? '0' : n(v / 1000, Math.abs(v) % 1000 === 0 ? 0 : 1) + ' mil');
  if (max >= 1000) return (v) => n(v, 0);
  if (max >= 20) return (v) => n(v, 0);
  return (v) => n(v, Number.isInteger(v) ? 0 : 1);
}

const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
/** 2026-12-08 → «8 dic 2026». */
export function fechaCorta(iso: string, anio = true): string {
  const d = new Date(`${iso}T12:00:00Z`);
  return `${d.getUTCDate()} ${MESES[d.getUTCMonth()]}${anio ? ' ' + d.getUTCFullYear() : ''}`;
}
