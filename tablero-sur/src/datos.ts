// Datos embebidos, todos con fuente y fecha. weo.json = FMI (WEO); un JSON por país = coyuntura y series nacionales;
// largo.json = historia larga descargada de las API oficiales (npm run datos), que manda sobre lo tomado de prensa.

import weoJson from './datos/weo.json';
import arg from './datos/arg.json';
import bra from './datos/bra.json';
import pry from './datos/pry.json';
import embi from './datos/embi.json';
import largo from './datos/largo.json';
import type { Iso, PaisDatos, Pol, Serie } from './tipos';
import { n, sg } from './fmt';

export const ISOS: Iso[] = ['PRY', 'ARG', 'BRA'];
export const DATOS = { ARG: arg, BRA: bra, PRY: pry } as unknown as Record<Iso, PaisDatos>;
const L = largo as unknown as { consultado: string; series: Record<Iso | 'GLOBAL', Record<string, Serie>> };
for (const iso of ISOS) Object.assign(DATOS[iso].series, L.series[iso]);
/** Precios internacionales mensuales. */
export const GLOBAL = L.series.GLOBAL;
export const NOMBRE: Record<string, string> = {
  PRY: 'Paraguay', ARG: 'Argentina', BRA: 'Brasil', URY: 'Uruguay', BOL: 'Bolivia', CHL: 'Chile', COL: 'Colombia', ECU: 'Ecuador', PER: 'Perú', LATAM: 'América Latina', MUNDO: 'Mundo', EMERG: 'Emergentes',
};
/** Color fijo por país en las comparaciones: el color sigue a la entidad, nunca al orden. */
export const COLOR: Record<Iso, string> = { BRA: 'var(--fg)', ARG: 'var(--c2)', PRY: 'var(--c3)' };
export const SUDAMERICA = ['ARG', 'BOL', 'BRA', 'CHL', 'COL', 'ECU', 'PER', 'PRY', 'URY'];

export interface IndWeo { id: string; label: string; corto: string; unidad: string; pol: Pol }
export const IND_WEO: IndWeo[] = [
  { id: 'pib', label: 'Crecimiento del PIB', corto: 'PIB', unidad: '%', pol: 'up' },
  { id: 'ipc_cierre', label: 'Inflación a diciembre', corto: 'Inflación', unidad: '%', pol: 'down' },
  { id: 'desempleo', label: 'Desempleo', corto: 'Desempleo', unidad: '%', pol: 'down' },
  { id: 'fiscal', label: 'Resultado fiscal', corto: 'Fiscal', unidad: '% PIB', pol: 'up' },
  { id: 'deuda', label: 'Deuda pública bruta', corto: 'Deuda', unidad: '% PIB', pol: 'down' },
  { id: 'cuenta_corriente', label: 'Cuenta corriente', corto: 'Cta. cte.', unidad: '% PIB', pol: 'up' },
];

const W = weoJson as unknown as { fuente: string; url: string; consultado: string; proyeccionDesde: number; series: Record<string, Record<string, [number, number][]>> };
export const WEO = { fuente: W.fuente, url: W.url, consultado: W.consultado, proy: W.proyeccionDesde };
export const weo = (iso: string, ind: string): [number, number][] => W.series[iso]?.[ind] ?? [];
export const weoV = (iso: string, ind: string, anio: number): number | null => weo(iso, ind).find((p) => p[0] === anio)?.[1] ?? null;

export const serie = (iso: Iso, id: string): Serie | undefined => {
  const s = DATOS[iso].series[id];
  return s && s.puntos.length ? s : undefined;
};
export const ind = (iso: Iso, id: string) => DATOS[iso].indicadores.find((k) => k.id === id && k.valor != null);

/** Riesgo país de la región, misma fuente y fecha para todos. */
export const EMBI = embi as unknown as { fuente: string; fecha: string; puntos: [string, number][] };

export const POL: Record<string, Pol> = {
  ipc: 'down', ipc_mensual: 'down', ipc_nucleo: 'down', expectativa_ipc_12m: 'down', pib_trim: 'up', actividad: 'up', desempleo: 'down', pobreza: 'down', salario_minimo: 'up',
  reservas: 'up', reservas_netas: 'up', riesgo_pais: 'down', brecha: 'down', resultado_fiscal: 'up', resultado_primario: 'up', deuda_publica: 'down', intereses: 'down',
  cuenta_corriente: 'up', exportaciones: 'up', saldo_comercial: 'up', bolsa: 'up', morosidad: 'down', credito: 'up',
};
export const CORTO: Record<string, string> = {
  ipc: 'Inflación interanual', ipc_mensual: 'Inflación mensual', ipc_nucleo: 'Inflación núcleo', tasa_politica: 'Tasa de política', pib_trim: 'PIB', actividad: 'Actividad mensual', desempleo: 'Desempleo',
  dolar: 'Dólar', reservas: 'Reservas', reservas_netas: 'Reservas netas', riesgo_pais: 'Riesgo país', resultado_fiscal: 'Resultado fiscal', resultado_primario: 'Resultado primario', deuda_publica: 'Deuda pública',
  cuenta_corriente: 'Cuenta corriente', exportaciones: 'Exportaciones', saldo_comercial: 'Saldo comercial', pobreza: 'Pobreza', salario_minimo: 'Salario mínimo', expectativa_ipc_12m: 'Inflación esperada', bolsa: 'Bolsa',
  tasa_real_exante: 'Tasa real esperada', intereses: 'Intereses', brecha: 'Brecha cambiaria', dolar_ccl: 'Dólar financiero', dolar_blue: 'Dólar informal',
  vencimientos_me_2027: 'Vence en 2027', maquila: 'Exportación de maquila', depositos: 'Depósitos, un año', credito: 'Crédito, un año', morosidad: 'Morosidad', remesas: 'Remesas familiares', saldo_energetico: 'Saldo energético', petroleo: 'Producción de petróleo',
};

/** Decimales según la magnitud. */
export const dec = (v: number, u: string) => (u === '% anual' ? 2 : u.startsWith('%') || u === 'pp' ? 1 : Math.abs(v) >= 100 ? 0 : Math.abs(v) >= 10 ? 1 : 2);
export const val = (v: number, u: string) => n(v, dec(v, u));

/** Variación frente al dato previo: en puntos si es un porcentaje, en % si es un nivel. */
export function variacion(v: number, previo: number | null | undefined, u: string): { d: number; txt: string } | null {
  if (previo == null) return null;
  if (v === previo) return { d: 0, txt: 'sin cambio' };
  if (u.startsWith('%')) { const d = v - previo; const t = Math.abs(d) < 0.05 && d !== 0 ? 2 : 1; return { d, txt: `${sg(d, t)} pp` }; }
  if (u === 'pb') return { d: v - previo, txt: `${sg(v - previo, 0)} pb` };
  if (!previo) return null;
  if (previo < 0 || v < 0) return { d: v - previo, txt: sg(v - previo, 0) };
  const d = (v / previo - 1) * 100;
  return { d, txt: `${sg(d, 1)}%` };
}

/** Completa los períodos que faltan en una serie mensual, trimestral o semestral: el hueco se ve, no se une. */
export function sinSaltos(per: string[]): string[] {
  const fin = per[per.length - 1];
  if (fin?.endsWith('*') && fin.length > 6) return sinSaltos([...per.slice(0, -1), fin.slice(0, -1)]).map((p, i, a) => (i === a.length - 1 ? fin : p));
  const f = /^\d{4}-\d{2}$/.test(per[0]) ? 12 : /^\d{4}-T\d$/.test(per[0]) ? 4 : /^\d{4}-S\d$/.test(per[0]) ? 2 : 0;
  if (!f || per.some((p) => p.length !== per[0].length)) return per;
  const k = (p: string) => Number(p.slice(0, 4)) * f + Number(p.slice(5).replace(/\D/g, '')) - 1;
  const w = (i: number) => { const a = Math.floor(i / f); const r = (i % f) + 1; return f === 12 ? `${a}-${String(r).padStart(2, '0')}` : `${a}-${f === 4 ? 'T' : 'S'}${r}`; };
  const a = k(per[0]);
  return Array.from({ length: k(per[per.length - 1]) - a + 1 }, (_, i) => w(a + i));
}

const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
/** Etiqueta y posición en el tiempo (años con fracción) de un período: 2025 · 2026-T2 · 2025-S1 · 2026-11 · 2026-09-16. */
export function periodo(p: string): { l: string; x: number } {
  if (/-\d\d\*$/.test(p)) { const q = periodo(p.slice(0, -1)); return { l: `${q.l}*`, x: q.x }; }
  const a = Number(p.slice(0, 4));
  if (!/^\d{4}-/.test(p)) return { l: p, x: a };
  const r = p.slice(5);
  if (!r) return { l: p, x: a };
  if (r[0] === 'T') return { l: `${r[1]}T${p.slice(2, 4)}`, x: a + (Number(r[1]) - 0.5) / 4 };
  if (r[0] === 'S') return { l: `${r[1]}S${p.slice(2, 4)}`, x: a + (Number(r[1]) - 0.5) / 2 };
  const [m, d] = r.split('-').map(Number);
  return { l: d ? `${d} ${MESES[m - 1]} ${p.slice(2, 4)}` : `${MESES[m - 1]} ${p.slice(2, 4)}`, x: a + (m - 1) / 12 + (d ? (d - 1) / 365 : 0.5 / 12) };
}

export const mediana = (v: number[]) => { const s = [...v].sort((a, b) => a - b); const m = s.length >> 1; return !s.length ? null : s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
export const media = (v: number[]) => v.reduce((a, b) => a + b, 0) / v.length;
export const desvio = (v: number[]) => { const m = media(v); return Math.sqrt(v.reduce((a, b) => a + (b - m) ** 2, 0) / (v.length - 1)); };

// ── Semáforo: ocho dimensiones con cortes explícitos e iguales para los tres países ──────
export interface Luz { id: string; dim: string; valor: number | null; txt: string; nota: number | null; cortes: string }
const nivel = (v: number | null, c: [number, number, number, number], mayorEsMejor: boolean): number | null => {
  if (v == null) return null;
  const k = c.findIndex((t) => (mayorEsMejor ? v >= t : v <= t));
  return k < 0 ? 1 : 5 - k;
};
export function semaforo(iso: Iso): Luz[] {
  const i = (id: string) => ind(iso, id)?.valor ?? null;
  const y = WEO.proy;
  const imp = serie(iso, 'importaciones');
  const impM = (imp ? imp.puntos.filter((p) => p[0].length === 4).slice(-1)[0]?.[1] : undefined) ?? (i('importaciones') != null ? (i('importaciones')! / 11) * 12 : null);
  const res = i('reservas');
  const meses = res != null && impM ? res / (impM / 12) : null;
  const f = (v: number | null, u: string, d = 1) => (v == null ? 's/d' : `${n(v, d)}${u}`);
  const D: [string, string, number | null, string, [number, number, number, number], boolean, string][] = [
    ['precios', 'Precios', i('ipc'), f(i('ipc'), '%'), [4, 6, 10, 25], false, 'inflación interanual: 4 · 6 · 10 · 25%'],
    ['actividad', 'PIB 2026 (FMI)', weoV(iso, 'pib', y), f(weoV(iso, 'pib', y), '%'), [4, 3, 2, 0], true, `PIB ${y} (FMI): 4 · 3 · 2 · 0%`],
    ['empleo', 'Empleo', i('desempleo') ?? weoV(iso, 'desempleo', y), f(i('desempleo') ?? weoV(iso, 'desempleo', y), '%'), [5, 7, 9, 12], false, 'desempleo: 5 · 7 · 9 · 12%'],
    ['fiscal', 'Fiscal (FMI)', weoV(iso, 'fiscal', y), f(weoV(iso, 'fiscal', y), '% PIB'), [0, -2, -4, -7], true, `resultado ${y} (FMI): 0 · −2 · −4 · −7% del PIB`],
    ['deuda', 'Deuda (FMI)', weoV(iso, 'deuda', y), f(weoV(iso, 'deuda', y), '% PIB', 0), [40, 60, 75, 90], false, `deuda bruta ${y} (FMI): 40 · 60 · 75 · 90% del PIB`],
    ['externo', 'Cta. cte. (FMI)', weoV(iso, 'cuenta_corriente', y), f(weoV(iso, 'cuenta_corriente', y), '% PIB'), [0, -2, -4, -6], true, `saldo ${y} (FMI): 0 · −2 · −4 · −6% del PIB`],
    ['reservas', 'Reservas', meses, f(meses, ' meses'), [12, 7, 5, 3], true, 'reservas en meses de importación: 12 · 7 · 5 · 3'],
    ['credito', 'Riesgo país', i('riesgo_pais'), f(i('riesgo_pais'), ' pb', 0), [150, 250, 450, 800], false, 'EMBI: 150 · 250 · 450 · 800 pb'],
  ];
  return D.map(([id, dim, valor, txt, c, up, cortes]) => ({ id, dim, valor, txt, nota: nivel(valor, c, up), cortes }));
}

// ── Aritmética de la deuda ─────────────────────────────────────────────────
/** Resultado global que mantiene constante la deuda/PIB con el crecimiento nominal previsto: −d·g/(1+g). */
export function estabilizador(iso: string, anio: number) {
  const d = weoV(iso, 'deuda', anio);
  const g: number[] = [];
  for (let a = anio + 1; a <= anio + 3; a++) { const r = weoV(iso, 'pib', a); const p = weoV(iso, 'ipc', a); if (r != null && p != null) g.push((1 + r / 100) * (1 + p / 100) - 1); }
  if (d == null || !g.length) return null;
  const gn = media(g);
  return { saldo: (-d * gn) / (1 + gn), gn: gn * 100 };
}
/** d(t+1) = d(t)·(1+r)/(1+g) − primario. */
export function senda(d0: number, r: number, g: number, pb: number, anios: number) {
  const out = [d0];
  for (let k = 0; k < anios; k++) out.push(out[k] * ((1 + r / 100) / (1 + g / 100)) - pb);
  return out;
}
