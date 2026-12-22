// Catálogo único: cada gráfico se define una vez y lo usan las pestañas, la biblioteca y el visor.
// Un gráfico sólo existe si hay datos: nada se rellena ni se estima en silencio.

import type { Iso, PaisDef, Serie } from './tipos';
import type { Spec } from './spec';
import { COLOR, CORTO, DATOS, EMBI, GLOBAL, IND_WEO, ISOS, NOMBRE, POL, SUDAMERICA, WEO, desvio, estabilizador, ind, media, mediana, periodo, semaforo, serie, sinSaltos, val, weo, weoV } from './datos';
import { fechaCorta, n, sg } from './fmt';
import { propios } from './propios';

export const CATS = ['Precios y tasas', 'Actividad y empleo', 'Fiscal y deuda', 'Externo', 'Mercados', 'Agro, energía y banca', 'Análisis', 'Comparación', 'Historia larga'] as const;
export type Cat = (typeof CATS)[number];

export interface ChartDef {
  id: string; titulo: string; cat: Cat; fuente: string; url?: string; fecha: string;
  /** Qué mide y cómo se construye. */
  nota: string;
  tags?: string[];
  spec: Spec;
}

const p1 = (v: number) => `${n(v, 1)}%`;
const p2 = (v: number) => `${n(v, 2)}%`;
const eje = (v: number) => n(v, Number.isInteger(v) ? 0 : 1);
const NEUTRO = 'var(--axis-cur)';
const TINTA = 'var(--fg)';
const FMI = { fuente: WEO.fuente, url: WEO.url };
const Y = WEO.proy;

/** Color de barra: el último en tinta; lo desfavorable en naranja si la serie cambia de signo. */
const pinta = (vals: (number | null)[], pol: 'up' | 'down' | 'none', ult: number) => {
  const mixto = vals.some((v) => (v ?? 0) > 0) && vals.some((v) => (v ?? 0) < 0);
  return (v: number, i: number) => (pol === 'up' && mixto && v < 0 ? 'var(--dn)' : i === ult ? TINTA : NEUTRO);
};
/** Años cortos ('15) si la serie es corta; completos si abarca siglos. */
const anioL = (a: number, corto: boolean) => (corto ? `’${String(a).slice(2)}` : String(a));

/** Peldaño en la escala común (S&P y su equivalente de Moody's): 10 = BB+, 11 = BBB−. */
export function escalon(nota: string): number | null {
  const SP = ['SD', 'CC', 'CCC-', 'CCC', 'CCC+', 'B-', 'B', 'B+', 'BB-', 'BB', 'BB+', 'BBB-', 'BBB', 'BBB+', 'A-'];
  const MO = ['C', 'Ca', 'Caa3', 'Caa2', 'Caa1', 'B3', 'B2', 'B1', 'Ba3', 'Ba2', 'Ba1', 'Baa3', 'Baa2', 'Baa1', 'A3'];
  const i = SP.indexOf(nota) >= 0 ? SP.indexOf(nota) : MO.indexOf(nota);
  return i < 0 ? null : i;
}

export function catalogo(iso: Iso, def: PaisDef): ChartDef[] {
  const D = DATOS[iso];
  const nom = NOMBRE[iso];
  const out: ChartDef[] = [];
  const add = (c: ChartDef) => out.push(c);
  const S = (id: string) => serie(iso, id);

  // ── constructores ──────────────────────────────────────────────────────
  /** Serie anual del FMI en columnas, con proyecciones atenuadas. */
  const anualWeo = (id: string, ind: string, titulo: string, cat: Cat, nota: string, o: { desde?: number; hasta?: number; pol?: 'up' | 'down' | 'none'; prom?: boolean; fmt?: (v: number) => string; tags?: string[] } = {}) => {
    const s = weo(iso, ind).filter((p) => p[0] >= (o.desde ?? 2015) && p[0] <= (o.hasta ?? Y + 2));
    if (s.length < 4) return;
    const corto = s.length <= 24;
    const vals = s.map((p) => p[1]);
    const ult = s.findIndex((p) => p[0] === Y - 1);
    const real = s.filter((p) => p[0] < Y).map((p) => p[1]);
    add({
      id, titulo, cat, ...FMI, fecha: `${s[0][0]}–${s[s.length - 1][0]}`, nota: `${nota} Las columnas tenues (desde ${Y}) son proyección del FMI.`, tags: [ind, ...(o.tags ?? [])],
      spec: { t: 'barras', labels: s.map((p) => anioL(p[0], corto)), values: vals, fmt: o.fmt ?? p1, tickFmt: eje, color: pinta(vals, o.pol ?? 'none', ult), labelMode: 'none', shadeFrom: s.findIndex((p) => p[0] >= Y), refs: o.prom === false ? undefined : [{ value: media(real), label: `prom. ${n(media(real), 1)}` }] },
    });
  };
  /** Serie nacional en líneas (mensual, trimestral o por decisión), situada en el tiempo real. */
  const linea = (id: string, partes: [string, string, string?][], titulo: string, cat: Cat, nota: string, o: Partial<Extract<Spec, { t: 'linea' }>> & { tags?: string[]; desde?: string } = {}) => {
    const { tags, desde, ...resto } = o;
    const ss = partes.map(([k, name, color]) => ({ s: S(k), name, color })).filter((x): x is { s: Serie; name: string; color: string | undefined } => !!x.s);
    if (!ss.length || ss[0].s.puntos.length < 3) return;
    const obs = [...new Set(ss.flatMap((x) => x.s.puntos.map((p) => p[0])))].filter((p) => !desde || p >= desde).sort((a, b) => periodo(a).x - periodo(b).x);
    const per = ss[0].s.frecuencia === 'evento' ? obs : sinSaltos(obs);
    const m = ss.map((x) => new Map(x.s.puntos));
    const f = ss[0].s;
    add({
      id, titulo, cat, fuente: [...new Set(ss.map((x) => x.s.fuente))].join(' · '), url: f.url, fecha: `${periodo(per[0]).l} – ${periodo(per[per.length - 1]).l}`, nota: [nota, f.nota].filter(Boolean).join(' '), tags,
      spec: { t: 'linea', labels: per.map((p) => periodo(p).l), xs: per.map((p) => periodo(p).x), series: ss.map((x, i) => ({ name: x.name, values: per.map((p) => m[i].get(p) ?? null), color: x.color })), fmt: (v: number) => val(v, f.unidad) + (f.unidad.startsWith('%') ? '%' : ''), endLabels: 'all', ...resto },
    });
  };
  /** Serie nacional en columnas; los períodos sin dato quedan como hueco. */
  const barras = (id: string, k: string, titulo: string, cat: Cat, nota: string, o: { fmt?: (v: number) => string; tags?: string[]; prom?: boolean; ultimos?: number; labelMode?: 'last' | 'all' | 'none' } = {}) => {
    const s = S(k);
    if (!s || s.puntos.length < 3) return;
    let pts: [string, number | null][] = s.puntos;
    if (s.frecuencia === 'anual') {
      const m = new Map(s.puntos.map((p) => [p[0].slice(0, 4), p]));
      const a0 = Number(s.puntos[0][0].slice(0, 4));
      const a1 = Number(s.puntos[s.puntos.length - 1][0].slice(0, 4));
      pts = Array.from({ length: a1 - a0 + 1 }, (_, i) => { const p = m.get(String(a0 + i)); return [p ? p[0] : String(a0 + i), p ? p[1] : null]; });
    }
    else { const m = new Map(s.puntos); pts = sinSaltos(s.puntos.map((p) => p[0])).map((p) => [p, m.get(p) ?? null]); }
    if (o.ultimos) pts = pts.slice(-o.ultimos);
    const vals = pts.map((p) => p[1]);
    const real = vals.filter((v): v is number => v != null);
    const corto = pts.length <= 24;
    add({
      id, titulo, cat, fuente: s.fuente, url: s.url, fecha: `${periodo(pts[0][0]).l} – ${periodo(pts[pts.length - 1][0]).l}`, nota: [nota, s.nota].filter(Boolean).join(' '), tags: o.tags,
      spec: { t: 'barras', labels: pts.map((p) => (/^\d{4}$/.test(p[0]) ? anioL(Number(p[0]), corto) : /^\d{4}\*/.test(p[0]) ? `’${p[0].slice(2, 4)}*` : /^\d{4} /.test(p[0]) ? `’${p[0].slice(2)}` : periodo(p[0]).l)), values: vals, fmt: o.fmt ?? ((v) => val(v, s.unidad) + (s.unidad.startsWith('%') ? '%' : '')), tickFmt: undefined, color: pinta(vals, POL[k] ?? (/saldo|resultado|cuenta/.test(k) ? 'up' : 'none'), vals.length - 1), labelMode: o.labelMode ?? 'last', refs: o.prom ? [{ value: media(real), label: `prom. ${val(media(real), s.unidad)}` }] : undefined },
    });
  };

  // ── Precios y tasas ───────────────────────────────────────────────────
  const m = def.meta;
  linea('ipc', [['ipc_interanual', 'Inflación interanual']], m ? 'Inflación interanual y meta' : 'Inflación interanual', 'Precios y tasas', m ? `Variación del IPC en 12 meses frente a la ${m.label}.` : 'Variación del IPC en 12 meses. El país no tiene meta formal de inflación.', { band: m ? { from: m.piso, to: m.techo, label: m.label } : undefined, tags: ['ipc', 'inflación', 'meta'] });
  barras('ipc_mensual', 'ipc_mensual', 'Inflación mensual', 'Precios y tasas', 'Variación del IPC en cada mes.', { fmt: p1, tags: ['ipc', 'inflación'] });
  linea('tasa', [['tasa_decisiones', 'Tasa de política']], 'Tasa de política monetaria', 'Precios y tasas', 'Nivel vigente desde cada decisión del banco central.', { curve: 'step', tags: ['tasa', 'interés', 'banco central'] });
  if ((S('tasa_mensual')?.puntos[0][0] ?? '9') < '2020') linea('tasa_larga', [['tasa_mensual', 'Tasa de política']], `Tasa de política desde ${S('tasa_mensual')?.puntos[0][0].slice(0, 4) ?? ''}`, 'Precios y tasas', 'Tasa vigente cada mes.', { curve: 'step', tags: ['tasa', 'interés', 'historia'] });
  if (S('tasa_real')) linea('tasa_ipc', [['tasa_mensual', 'Tasa de política'], ['ipc_interanual', 'Inflación interanual', 'var(--c2)']], 'Tasa de política e inflación', 'Precios y tasas', 'La distancia entre las dos líneas es la tasa real.', { desde: S('ipc_interanual')?.puntos[0][0], tags: ['tasa', 'inflación', 'real'] });
  linea('tasa_real', [['tasa_real', 'Tasa real']], 'Tasa real de política', 'Precios y tasas', 'Tasa de política menos inflación de los últimos 12 meses (ex post).', { zero: true, area: true, tags: ['tasa', 'real'] });
  anualWeo('ipc_anual', 'ipc_cierre', 'Inflación a diciembre', 'Precios y tasas', 'Variación del IPC entre diciembres.', { prom: false, pol: 'down', tags: ['ipc', 'anual'] });

  // ── Actividad ─────────────────────────────────────────────────────────
  anualWeo('pib', 'pib', 'Crecimiento del PIB', 'Actividad y empleo', 'Variación anual del PIB real.', { pol: 'up', tags: ['crecimiento', 'actividad'] });
  barras('pib_trim', 'pib_interanual', 'PIB trimestral', 'Actividad y empleo', 'Variación frente al mismo trimestre del año anterior.', { fmt: p1, tags: ['crecimiento', 'trimestre'] });
  barras('actividad', 'actividad_mensual', 'Actividad mensual', 'Actividad y empleo', 'Indicador mensual de actividad, variación interanual.', { fmt: p1, ultimos: 24, tags: ['actividad', 'emae', 'ibc-br', 'imaep'] });
  anualWeo('desempleo', 'desempleo', 'Desempleo', 'Actividad y empleo', 'Tasa de desempleo, promedio del año.', { tags: ['empleo', 'trabajo'] });
  linea('desempleo_corto', [[S('desempleo_mensual') ? 'desempleo_mensual' : 'desempleo_trim', 'Desempleo']], S('desempleo_mensual') ? 'Desempleo mensual desde 2012' : 'Desempleo reciente', 'Actividad y empleo', 'Tasa de desempleo de la encuesta oficial de hogares.', { tags: ['empleo', 'trabajo'] });
  if (S('pobreza_sem')) linea('pobreza', [['pobreza_sem', 'Pobreza']], 'Pobreza', 'Actividad y empleo', 'Personas bajo la línea de pobreza.', { tags: ['social'] });
  else barras('pobreza', 'pobreza', 'Pobreza', 'Actividad y empleo', 'Personas bajo la línea de pobreza.', { tags: ['social'] });
  {
    const pts = weo(iso, 'pib').filter((p) => p[0] >= 2015 && p[0] <= Y).flatMap(([a, g]) => { const x = weoV(iso, 'ipc_cierre', a); return x == null ? [] : [{ label: `’${String(a).slice(2)}`, x, y: g, proy: a >= Y }]; });
    if (pts.length > 5) add({ id: 'trayectoria', titulo: 'Crecimiento e inflación, año a año', cat: 'Análisis', ...FMI, fecha: `2015–${Y}`, nota: 'Cada punto es un año; la línea los une en orden. Abajo a la derecha: recesión con inflación. Arriba a la izquierda: crecimiento con estabilidad.', tags: ['ciclo', 'recorrido', 'estanflación'], spec: { t: 'trayectoria', puntos: pts, xLabel: 'inflación, %', yLabel: 'crecimiento, %', xFmt: p1, yFmt: p1, xLog: Math.max(...pts.map((p) => p.x)) > 60, yRef: 0 } });
  }

  // ── Fiscal y deuda ────────────────────────────────────────────────────
  anualWeo('fiscal', 'fiscal', 'Resultado fiscal', 'Fiscal y deuda', 'Resultado global del gobierno general, en % del PIB.', { pol: 'up', prom: true, tags: ['déficit', 'superávit'] });
  anualWeo('deuda', 'deuda', 'Deuda pública bruta', 'Fiscal y deuda', 'Deuda bruta del gobierno general, en % del PIB (definición del FMI).', { tags: ['deuda'] });
  {
    const pr = S('resultado_primario');
    const tot = S('resultado_nominal') ?? S('resultado_fiscal');
    if (pr && tot) {
      const a = pr.puntos.map((p) => p[0]).filter((x) => tot.puntos.some((q) => q[0] === x));
      const g = (s: Serie, x: string) => s.puntos.find((p) => p[0] === x)![1];
      if (a.length > 3) add({
        id: 'fiscal_partes', titulo: 'De qué está hecho el resultado fiscal', cat: 'Fiscal y deuda', fuente: pr.fuente, url: pr.url, fecha: `${a[0]}–${a[a.length - 1]}`, nota: ['Resultado primario (antes de intereses) más intereses pagados. El punto es el resultado total, en % del PIB.', pr.nota].filter(Boolean).join(' '), tags: ['primario', 'intereses', 'déficit'],
        spec: { t: 'apiladas', labels: a.map((x) => `’${x.slice(2)}`), partes: [{ name: 'Primario', values: a.map((x) => g(pr, x)), color: 'var(--c2)' }, { name: 'Intereses', values: a.map((x) => Math.round((g(tot, x) - g(pr, x)) * 100) / 100), color: 'var(--axis-cur)' }], total: { name: 'Resultado total', values: a.map((x) => g(tot, x)) }, fmt: p1, tickFmt: eje },
      });
    }
  }
  barras('primario', 'resultado_primario', 'Resultado primario', 'Fiscal y deuda', 'Ingresos menos gastos antes de intereses, en % del PIB.', { fmt: p1, tags: ['primario'] });
  {
    const e = estabilizador(iso, Y);
    const b = weoV(iso, 'fiscal', Y);
    if (e && b != null && (weoV(iso, 'ipc', Y) ?? 0) < 20) {
      const filas = SUDAMERICA.filter((c) => (weoV(c, 'ipc', Y) ?? 0) < 20).flatMap((c) => { const x = estabilizador(c, Y); const y = weoV(c, 'fiscal', Y); return x && y != null ? [{ c, brecha: y - x.saldo, y, s: x.saldo }] : []; }).sort((p, q) => q.brecha - p.brecha);
      add({ id: 'estabilizador', titulo: 'Holgura frente al déficit que estabiliza la deuda', cat: 'Fiscal y deuda', ...FMI, fecha: String(Y), nota: `Resultado fiscal de ${Y} menos el que mantendría constante la deuda/PIB con el crecimiento nominal que proyecta el FMI para ${Y + 1}–${Y + 3} (−d·g/(1+g)). Positivo: la deuda tiende a bajar. En ${nom}, el déficit que estabiliza es ${n(-e.saldo, 1)}% del PIB. Argentina queda fuera: con inflación alta y deuda en dólares la cuenta no es comparable.`, tags: ['sostenibilidad', 'deuda', 'región'], spec: { t: 'ranking', mode: 'diverging', polarity: 'up', items: filas.map((f) => ({ label: NOMBRE[f.c], value: Math.round(f.brecha * 10) / 10, strong: f.c === iso, note: `resultado ${n(f.y, 1)} · estabiliza ${n(f.s, 1)}` })), fmt: (v) => `${sg(v, 1)} pp` } });
    }
  }
  if (S('dbgg_proyeccion') && S('deuda_publica')) {
    const h = S('deuda_publica')!.puntos.filter((p) => p[0].length === 4);
    const pr = S('dbgg_proyeccion')!;
    const pts = [...h, ...pr.puntos];
    add({ id: 'deuda_proy', titulo: 'Deuda bruta y su proyección', cat: 'Fiscal y deuda', fuente: `${S('deuda_publica')!.fuente} · ${pr.fuente}`, url: pr.url, fecha: `${pts[0][0]}–${pts[pts.length - 1][0]}`, nota: ['Definición nacional, en % del PIB.', pr.nota].filter(Boolean).join(' '), tags: ['deuda', 'proyección', 'dbgg'], spec: { t: 'linea', labels: pts.map((p) => p[0]), xs: pts.map((p) => Number(p[0])), series: [{ name: 'Deuda bruta', values: pts.map((p) => p[1]) }], shadeFrom: h.length, refs: [{ value: 100, label: '100% del PIB' }], fmt: p1, tickFmt: (v) => n(v, 0) } });
  } else barras('deuda_nac', 'deuda_publica', 'Deuda pública, dato nacional', 'Fiscal y deuda', 'Definición nacional, en % del PIB.', { fmt: p1, tags: ['deuda'] });

  // ── Externo ───────────────────────────────────────────────────────────
  anualWeo('cuenta_corriente', 'cuenta_corriente', 'Cuenta corriente', 'Externo', 'Saldo de la cuenta corriente, en % del PIB.', { pol: 'up', tags: ['balanza de pagos'] });
  {
    const x = S('exportaciones');
    const i = S('importaciones');
    if (x && i) {
      const a = x.puntos.map((p) => p[0]).filter((k) => i.puntos.some((q) => q[0] === k));
      const g = (s: Serie, k: string) => s.puntos.find((p) => p[0] === k)![1];
      if (a.length > 3) add({ id: 'comercio', titulo: 'Exportaciones, importaciones y saldo', cat: 'Externo', fuente: x.fuente, url: x.url, fecha: `${a[0]}–${a[a.length - 1]}`, nota: ['Bienes, en miles de millones de dólares. El punto es el saldo.', x.nota].filter(Boolean).join(' '), tags: ['comercio', 'balanza'], spec: { t: 'apiladas', labels: a.map((k) => `’${k.slice(2)}`), partes: [{ name: 'Exportaciones', values: a.map((k) => g(x, k) / 1000), color: 'var(--c2)' }, { name: 'Importaciones', values: a.map((k) => -g(i, k) / 1000), color: 'var(--axis-cur)' }], total: { name: 'Saldo', values: a.map((k) => (g(x, k) - g(i, k)) / 1000) }, fmt: (v) => `US$ ${n(v, 1)} mil M`, tickFmt: (v) => n(v, 0) } });
    }
  }
  barras('saldo_anual', 'saldo_comercial_anual', 'Saldo comercial por año', 'Externo', 'Exportaciones menos importaciones de bienes, en millones de dólares.', { tags: ['comercio', 'balanza', 'superávit'] });
  if (!out.some((c) => c.id === 'comercio')) barras('exportaciones', 'exportaciones', 'Exportaciones de bienes', 'Externo', 'Ventas externas, en millones de dólares.', { tags: ['comercio'] });
  barras('saldo_mensual', 'saldo_comercial_mensual', 'Saldo comercial mensual', 'Externo', 'Exportaciones menos importaciones de bienes, en millones de dólares.', { tags: ['comercio', 'balanza'] });
  barras('reservas', 'reservas', 'Reservas internacionales', 'Externo', 'Reservas brutas al cierre de cada año, en millones de dólares.', { tags: ['reservas', 'banco central'] });
  linea('reservas_mensual', [['reservas_mensual', 'Reservas brutas']], 'Reservas, mes a mes', 'Externo', 'Reservas internacionales brutas, en millones de dólares.', { tags: ['reservas'] });
  barras('dolar_anual', 'dolar', 'Dólar a fin de año', 'Mercados', 'Moneda local por dólar, cierre del año.', { tags: ['tipo de cambio'] });
  linea('dolar', [['dolar_mensual', 'Dólar'], ['banda_techo_mensual', 'Techo de la banda', 'var(--axis-cur)'], ['banda_piso_mensual', 'Piso de la banda', 'var(--axis-cur)']], 'Dólar', 'Mercados', 'Moneda local por dólar, cierre de mes.', { tags: ['tipo de cambio', 'moneda'], endLabels: 'first' });
  const E = D.exportaciones;
  if (E?.productos?.some((p) => p.pct != null)) {
    const it = E.productos.filter((p) => p.pct != null).map((p) => ({ label: p.nombre, v: p.pct!, note: p.musd != null ? `US$ ${n(p.musd, 0)} M` : undefined }));
    const suma = it.reduce((a, b) => a + b.v, 0);
    if (suma < 99) it.push({ label: 'Resto', v: Math.round((100 - suma) * 10) / 10, note: undefined });
    add({ id: 'canasta', titulo: `Qué vende ${nom}`, cat: 'Externo', fuente: E.fuente, url: E.url, fecha: String(E.anio), nota: ['Participación de cada producto en las exportaciones de bienes. El tamaño es el peso.', E.nota].filter(Boolean).join(' '), tags: ['exportaciones', 'productos', 'canasta'], spec: { t: 'mosaico', items: it, fmt: p1 } });
  }
  if (E?.destinos?.length) add({ id: 'destinos', titulo: `A quién le vende ${nom}`, cat: 'Externo', fuente: E.fuente, url: E.url, fecha: String(E.anio), nota: 'Participación de cada destino en las exportaciones de bienes.', tags: ['exportaciones', 'socios', 'destinos'], spec: { t: 'ranking', items: E.destinos.map((d, i) => ({ label: d.nombre, value: d.pct, strong: i === 0 })), fmt: p1 } });

  // ── Mercados ──────────────────────────────────────────────────────────
  barras('riesgo_anual', 'riesgo_pais', 'Riesgo país a fin de año', 'Mercados', 'EMBI: puntos básicos sobre los bonos del Tesoro de EE.UU.', { tags: ['embi', 'riesgo'] });
  linea('riesgo', [['riesgo_pais_mensual', 'EMBI']], 'Riesgo país, mes a mes', 'Mercados', 'EMBI: puntos básicos sobre los bonos del Tesoro de EE.UU.', { tags: ['embi', 'riesgo'] });
  const filas = (c: Iso, pre: boolean) => DATOS[c].calificaciones.map((k) => ({ label: pre ? `${NOMBRE[c]} · ${k.agencia}` : k.agencia, value: escalon(k.nota), display: k.nota.replace('-', '−'), tone: 'ink' as const, note: [k.perspectiva && `perspectiva ${k.perspectiva.toLowerCase()}`, k.desde && `desde ${k.desde.slice(0, 7)}`].filter(Boolean).join(' · ') }));
  const esc = { domain: [3, 14] as [number, number], ticks: [3, 6, 9, 12], cuts: [{ value: 10.5, label: 'grado de inversión' }], fmt: (v: number) => ({ 3: 'CCC', 6: 'B', 9: 'BB', 12: 'BBB' } as Record<number, string>)[v] ?? '' };
  add({ id: 'calificacion', titulo: 'Calificación soberana', cat: 'Mercados', fuente: 'S&P · Moody’s · Fitch', url: D.calificaciones[0]?.url, fecha: 'vigente', nota: 'Nota en moneda extranjera sobre una escala común. A la derecha de la marca empieza el grado de inversión (BBB− o Baa3).', tags: ['rating', 'grado de inversión', 'crédito', 'moodys', 'fitch'], spec: { t: 'escala', ...esc, rows: filas(iso, false) } });

  // ── Propios de cada país ──────────────────────────────────────────────
  barras('saldo_energetico', 'saldo_energetico', 'Saldo energético', 'Externo', 'Exportaciones menos importaciones de energía, en millones de dólares.', { tags: ['energía', 'vaca muerta', 'petróleo', 'gas'] });
  out.push(...propios(iso));
  if (iso === 'PRY') { const f = S('resultado_fiscal')!; add({ id: 'regla', titulo: 'La regla fiscal, incumplida desde 2022', cat: 'Fiscal y deuda', fuente: f.fuente, url: f.url, fecha: '2022–2027', nota: `Resultado de la Administración Central, en % del PIB. La ley fija un tope de 1,5% de déficit. ${f.nota}`, tags: ['déficit', 'tope', 'ley de responsabilidad fiscal'], spec: { t: 'barras', labels: ['’22', '’23', '’24', '’25', '’26*', '’27 ppto.'], values: f.puntos.map((p) => p[1]), fmt: p1, tickFmt: eje, labelMode: 'all', shadeFrom: 5, color: (v) => (v < -1.5 ? 'var(--dn)' : TINTA), refs: [{ value: -1.5, label: 'tope legal −1,5%' }] } }); }
  barras('soja', 'soja', 'Cosecha de soja', 'Agro, energía y banca', 'Producción por zafra, en millones de toneladas.', { tags: ['agro', 'soja'], prom: true });
  if (D.focus?.filas.length) {
    const f = D.focus.filas.filter((x) => /ipca|pib|selic/i.test(String(x.variable)));
    const an = ['2026', '2027', '2028'];
    const G = [TINTA, 'var(--c2)', 'var(--c3)'];
    if (f.length) add({ id: 'focus', titulo: 'Qué espera el mercado (Focus)', cat: 'Precios y tasas', fuente: 'Banco Central do Brasil · Focus', url: D.focus.url, fecha: fechaCorta(D.focus.fecha), nota: 'Mediana de las proyecciones de las instituciones que encuesta cada semana el banco central, en %.', tags: ['expectativas', 'focus', 'selic', 'ipca'], spec: { t: 'linea', labels: an, series: f.map((x, i) => ({ name: String(x.variable), color: G[i], values: an.map((a) => (typeof x[a] === 'number' ? (x[a] as number) : null)) })), fmt: p2, tickFmt: eje, endLabels: 'all', zero: true } });
  }

  // ── Análisis ──────────────────────────────────────────────────────────
  {
    const L = semaforo(iso).filter((x) => x.nota != null);
    add({ id: 'semaforo', titulo: 'Semáforo macro', cat: 'Análisis', fuente: 'Regla del tablero sobre FMI y fuentes nacionales', fecha: D.corte, nota: `Nota de 1 (frágil) a 5 (holgado) con cortes iguales para los tres países. ${L.map((x) => `${x.dim}: ${x.cortes}`).join('. ')}.`, tags: ['resumen', 'diagnóstico'], spec: { t: 'escala', domain: [1, 5], ticks: [1, 2, 3, 4, 5], fmt: (v) => n(v, 0), rows: L.map((x) => ({ label: x.dim, value: x.nota, display: x.txt, tone: x.nota! >= 4 ? 'up' : x.nota! <= 2 ? 'dn' : 'ink', note: x.cortes })) } });
    const filas = IND_WEO.flatMap((i) => {
      const h = weo(iso, i.id).filter((p) => p[0] >= 2015 && p[0] < Y).map((p) => p[1]);
      const v = weoV(iso, i.id, Y);
      if (h.length < 6 || v == null) return [];
      const z = (v - media(h)) / desvio(h);
      return [{ label: i.label, value: Math.max(-3, Math.min(3, z)), display: `${sg(z, 1)} σ`, z, note: `${Y}: ${n(v, 1)} · promedio ${n(media(h), 1)}`, tone: (Math.abs(z) < 0.75 ? 'ink' : (i.pol === 'up') === z > 0 ? 'up' : 'dn') as 'up' | 'dn' | 'ink' }];
    }).sort((a, b) => b.z - a.z);
    if (filas.length > 3) add({ id: 'historia', titulo: `${Y} frente a su historia`, cat: 'Análisis', ...FMI, fecha: `${Y} vs 2015–${Y - 1}`, nota: `Distancia de ${Y} al promedio 2015–${Y - 1}, en desvíos estándar. El tramo oscuro es lo normal (±1). Azul: mejor que lo habitual; naranja: peor.`, tags: ['historia', 'desvíos', 'comparación'], spec: { t: 'escala', domain: [-3, 3], ticks: [-2, -1, 0, 1, 2], band: { from: -1, to: 1 }, cuts: [{ value: 0 }], fmt: (v) => sg(v, 0), rows: filas } });
    // Radiografía: años × indicadores
    const an = Array.from({ length: 12 }, (_, k) => Y - 11 + k);
    const st = Object.fromEntries(IND_WEO.map((i) => { const h = weo(iso, i.id).filter((p) => p[0] >= 2015 && p[0] < Y).map((p) => p[1]); return [i.id, h.length > 4 ? [mediana(h)!, mediana(h.map((v) => Math.abs(v - mediana(h)!)))! * 1.4826 || desvio(h)] : null]; }));
    add({ id: 'radiografia', titulo: `${nom} año por año`, cat: 'Análisis', ...FMI, fecha: `${an[0]}–${Y}`, nota: 'El color marca cuánto se aparta cada año de la mediana del período: azul, mejor; naranja, peor. El último año es proyección.', tags: ['historia', 'panorama'], spec: { t: 'calor', cols: IND_WEO.map((i) => ({ id: i.id, label: i.corto === 'Desempleo' ? 'Desemp.' : i.corto, polarity: i.pol })), fmt: (v) => n(v, 1), rows: an.map((a) => ({ id: String(a), label: a >= Y ? `${a}*` : String(a), strong: a === Y, cells: Object.fromEntries(IND_WEO.map((i) => { const v = weoV(iso, i.id, a); const s = st[i.id]; return [i.id, { v, z: v == null || !s ? null : (v - s[0]) / s[1] }]; })) })) } });
  }
  // Se omite el pronóstico ya superado por otro posterior de la misma fuente.
  const P = (D.proyecciones ?? []).filter((p) => !/superad/i.test(p.nota ?? ''));
  const casa = (f: string) => f.split(' · ')[0];
  const quien = (f: string) => (P.filter((p) => casa(p.fuente) === casa(f)).length > 1 ? `${casa(f)}, ${/\b(ene|feb|mar|abr|may|jun|jul|ago|sep|oct|nov|dic)\b/.exec(f)?.[0] ?? ''}` : casa(f));
  for (const [k, titulo, id] of [['pib', 'PIB 2026 y 2027 por fuente', 'proy_pib'], ['ipc', 'Inflación 2026 y 2027 por fuente', 'proy_ipc']] as const) {
    const f = P.filter((p) => p[`${k}2026`] != null || p[`${k}2027`] != null);
    if (f.length < 2) continue;
    const vs = f.flatMap((p) => [p[`${k}2026`], p[`${k}2027`]]).filter((v): v is number => v != null);
    const [a, b] = [Math.min(0, ...vs), Math.max(...vs)];
    add({ id, titulo, cat: 'Análisis', fuente: f.map((p) => p.fuente.split(' · ')[0]).join(', '), url: f[0].url, fecha: 'última edición de cada fuente', nota: 'Punto: 2026. Anillo: 2027.', tags: ['proyecciones', 'consenso'], spec: { t: 'escala', domain: [a - (a < 0 ? (b - a) * 0.05 : 0), b + (b - a) * 0.08], fmt: p1, cuts: a < 0 ? [{ value: 0 }] : undefined, rows: f.map((p) => ({ label: quien(p.fuente), value: p[`${k}2026`], ref: p[`${k}2027`], refLabel: '2027', note: p.fuente, tone: k === 'pib' && (p.pib2026 ?? 1) < 0 ? 'dn' : 'ink' })) } });
  }

  // ── Comparación (iguales para los tres) ───────────────────────────────
  for (const i of IND_WEO) {
    for (const desde of [2015, 1980]) {
      const ser = ISOS.map((c) => ({ name: NOMBRE[c], color: COLOR[c], s: new Map(weo(c, i.id).filter((p) => p[0] >= desde)) }));
    const lat = new Map(weo('LATAM', i.id).filter((p) => p[0] >= desde));
    const an = [...new Set(ser.flatMap((x) => [...x.s.keys()]))].sort();
    if (an.length < 5) continue;
    const log = i.id === 'ipc_cierre';
    add({ id: `cmp_${i.id}${desde < 2015 ? '_l' : ''}`, titulo: `${i.label}: tres países${desde < 2015 ? ', historia larga' : ''}`, cat: 'Comparación', ...FMI, fecha: `${an[0]}–${an[an.length - 1]}`, nota: `${i.unidad === '%' ? 'En %' : 'En % del PIB'}.${log ? ' Escala logarítmica.' : ''} Zona sombreada: proyección del FMI.`, tags: ['comparación', 'región', i.id], spec: { t: 'linea', log, labels: an.map(String), series: [...ser.map((x) => ({ name: x.name, color: x.color, values: an.map((a) => x.s.get(a) ?? null) })), ...(lat.size ? [{ name: 'América Latina', color: 'var(--axis-cur)', dash: true, values: an.map((a) => lat.get(a) ?? null) }] : [])], shadeFrom: an.indexOf(Y), fmt: p1, tickFmt: (v) => n(v, 0), endLabels: 'all', zero: i.id === 'pib' } });
    }
  }
  // ── Historia larga: desde 1980 o desde que la fuente publica ──────────
  {
    anualWeo('pib_largo', 'pib', 'Crecimiento desde 1980', 'Historia larga', 'Variación anual del PIB real.', { desde: 1980, pol: 'up', tags: ['historia', 'crecimiento'] });
    anualWeo('fiscal_largo', 'fiscal', 'Resultado fiscal, serie larga', 'Historia larga', 'Gobierno general, en % del PIB.', { desde: 1980, pol: iso === 'BRA' ? 'none' : 'up', tags: ['historia', 'déficit'] });
    anualWeo('deuda_larga', 'deuda', 'Deuda pública, serie larga', 'Historia larga', 'Deuda bruta, en % del PIB.', { desde: 1980, tags: ['historia', 'deuda'] });
    anualWeo('externo_largo', 'cuenta_corriente', 'Cuenta corriente desde 1980', 'Historia larga', 'En % del PIB.', { desde: 1980, pol: 'up', tags: ['historia', 'externo'] });
    anualWeo('desempleo_largo', 'desempleo', 'Desempleo, serie larga', 'Historia larga', 'Promedio del año.', { desde: 1980, tags: ['historia', 'empleo'] });
    barras('reservas_largo', 'reservas_largo', 'Reservas desde 1980', 'Historia larga', 'Millones de dólares.', { tags: ['historia', 'reservas'] });
    barras('exportaciones_largo', 'exportaciones_largo', 'Exportaciones de bienes desde 1980', 'Historia larga', `Millones de dólares corrientes.${iso === 'PRY' ? ' No incluye reexportaciones: por eso es menor que la cifra del BCP.' : ''}`, { tags: ['historia', 'comercio'] });
    barras('ied', 'ied', 'Inversión extranjera directa', 'Historia larga', 'Entradas netas, en % del PIB.', { prom: true, tags: ['historia', 'inversión'] });
    const tc = S('tcr') ? 'tcr' : 'tcr_anual';
    const t = S(tc);
    if (t) {
      const m = media(t.puntos.filter((p) => p[0] >= '2003').map((p) => p[1]));
      linea('tcr', [[tc, 'Tipo de cambio real']], '¿Está cara la moneda? Tipo de cambio real', 'Mercados', 'Precio de la moneda frente a las de sus socios, descontada la inflación.', { desde: '2003', refs: [{ value: m, label: `promedio desde 2003: ${n(m, 0)}` }], fmt: (v: number) => n(v, 0), tags: ['tipo de cambio', 'competitividad', 'real'] });
    }
    linea('selic_larga', [['selic_larga', 'Selic']], 'Selic desde 1999', 'Historia larga', 'Meta de la tasa básica.', { curve: 'step', zero: true, tags: ['tasa', 'historia'] });
    linea('ahorro_intereses', [['primario_mensual', 'Resultado primario', 'var(--c2)'], ['intereses_mensual', 'Intereses', 'var(--fg)']], 'Lo que ahorra y lo que paga', 'Fiscal y deuda', 'Resultado primario del sector público e intereses de la deuda, en % del PIB. Hasta 2013 el ahorro cubría una buena parte de los intereses.', { zero: true, tags: ['primario', 'intereses', 'historia'] });
    linea('deuda_mensual', [['deuda_mensual', 'Deuda bruta']], 'Deuda bruta, mes a mes', 'Fiscal y deuda', 'En % del PIB.', { tags: ['deuda', 'dbgg', 'mensual'] });

    const lineas = (id: string, titulo: string, cat: Cat, nota: string, tags: string[], fuente: Pick<ChartDef, 'fuente' | 'url'>, vals: { name: string; color?: string; dash?: boolean; m: Map<number, number> }[], extra: Partial<Extract<Spec, { t: 'linea' }>>) => {
      const an = [...new Set(vals.flatMap((v) => [...v.m.keys()]))].sort((a, b) => a - b);
      if (an.length > 5) add({ id, titulo, cat, ...fuente, fecha: `${an[0]}–${an[an.length - 1]}`, nota, tags: ['historia', 'comparación', ...tags], spec: { t: 'linea', labels: an.map(String), xs: an, series: vals.map((v) => ({ name: v.name, color: v.color, dash: v.dash, values: an.map((a) => v.m.get(a) ?? null) })), endLabels: 'all', fmt: p1, tickFmt: (v) => n(v, 0), ...extra } });
    };
    const de = (id: string) => ISOS.map((c) => ({ name: NOMBRE[c], color: COLOR[c], m: new Map((serie(c, id)?.puntos ?? []).map((p) => [Number(p[0]), p[1]] as [number, number])) }));
    const bm = (id: string) => ({ fuente: 'Banco Mundial', url: S(id)?.url });
    lineas('ipc_largo', 'Inflación desde 1980', 'Historia larga', 'Deflactor del PIB, que existe para los tres países desde 1980. Escala logarítmica: de 10% en adelante, cada marca multiplica por diez la anterior.', ['hiperinflación', 'inflación'], bm('deflactor'), de('deflactor'), { log: true, tickFmt: (v) => `${n(v, 0)}%` });
    lineas('cmp_pobreza', 'Pobreza con una misma vara', 'Historia larga', 'Personas que viven con menos de 8,30 dólares internacionales por día, en %. Es comparable entre países y distinta de las líneas nacionales. Argentina: sólo población urbana.', ['pobreza', 'social'], bm('pobreza_int'), de('pobreza_int'), { zero: true });
    lineas('cmp_gini', 'Desigualdad del ingreso', 'Historia larga', 'Índice de Gini: 0 es igualdad total y 100, desigualdad total. Argentina: sólo población urbana.', ['gini', 'desigualdad', 'social'], bm('gini'), de('gini'), {});
    const eeuu = new Map(weo('USA', 'pib_pc'));
    lineas('convergencia', 'Ingreso por habitante frente a Estados Unidos', 'Historia larga', `PIB por habitante a paridad de poder adquisitivo, en % del de Estados Unidos. ${Y} es proyección del FMI.`, ['pib per cápita', 'convergencia', 'desarrollo'], FMI, ISOS.map((c) => ({ name: NOMBRE[c], color: COLOR[c], m: new Map(weo(c, 'pib_pc').filter((p) => p[0] <= Y && eeuu.has(p[0])).map((p) => [p[0], Math.round((p[1] / eeuu.get(p[0])!) * 1000) / 10] as [number, number])) })), { zero: true });
    const cadena = (c: string) => { let v = 100; const m = new Map([[1980, 100]]); for (const [a, g] of weo(c, 'pib')) if (a > 1980 && a <= Y) { v *= 1 + g / 100; m.set(a, Math.round(v * 10) / 10); } return m; };
    lineas('indice_largo', 'PIB real, 1980 = 100', 'Historia larga', `Encadena las tasas de crecimiento desde 1980. ${Y} es proyección del FMI.`, ['crecimiento', 'pib'], FMI, [...ISOS.map((c) => ({ name: NOMBRE[c], color: COLOR[c] as string, m: cadena(c) })), { name: 'América Latina', color: 'var(--axis-cur)', dash: true, m: cadena('LATAM') }], { fmt: (v) => n(v, 0) });

    // Década por década: promedios; la inflación, en mediana, porque un solo año de hiperinflación arrastra el promedio.
    const dec10 = [[1981, 1990], [1991, 2000], [2001, 2010], [2011, 2020], [2021, Y - 1]] as const;
    const defl = new Map((S('deflactor')?.puntos ?? []).map((p) => [Number(p[0]), p[1]] as [number, number]));
    const cols: { id: string; label: string; polarity: 'up' | 'down'; f: (a: number, b: number) => number | null }[] = [
      { id: 'pib', label: 'PIB', polarity: 'up', f: (a, b) => { const g = weo(iso, 'pib').filter((p) => p[0] >= a && p[0] <= b); return g.length ? (g.reduce((x, p) => x * (1 + p[1] / 100), 1) ** (1 / g.length) - 1) * 100 : null; } },
      { id: 'inf', label: 'Inflac.', polarity: 'down', f: (a, b) => mediana([...defl].filter((p) => p[0] >= a && p[0] <= b).map((p) => p[1])) },
      ...(['desempleo', 'fiscal', 'deuda', 'cuenta_corriente'] as const).map((k) => ({ id: k, label: { desempleo: 'Desemp.', fiscal: 'Fiscal', deuda: 'Deuda', cuenta_corriente: 'Cta. cte.' }[k], polarity: (k === 'desempleo' || k === 'deuda' ? 'down' : 'up') as 'up' | 'down', f: (a: number, b: number) => { const v = weo(iso, k).filter((p) => p[0] >= a && p[0] <= b).map((p) => p[1]); return v.length >= (b - a + 1) / 2 ? media(v) : null; } })),
    ];
    const filas = dec10.map(([a, b]) => ({ a, b, v: Object.fromEntries(cols.map((c) => [c.id, c.f(a, b)])) as Record<string, number | null> }));
    const z = (id: string, v: number | null) => { const h = filas.map((f) => f.v[id]).filter((x): x is number => x != null).map((x) => (id === 'inf' ? Math.log10(Math.max(1, x)) : x)); if (v == null || h.length < 3) return null; const u = id === 'inf' ? Math.log10(Math.max(1, v)) : v; return (u - media(h)) / (desvio(h) || 1); };
    add({ id: 'decadas', titulo: `${nom}, década por década`, cat: 'Historia larga', ...FMI, fecha: `1981–${Y - 1}`, nota: 'Crecimiento medio anual; inflación mediana (deflactor del PIB, Banco Mundial); el resto, promedio de la década. «·» indica que la fuente cubre menos de la mitad de los años. El color compara cada década con las demás del mismo país.', tags: ['historia', 'décadas', 'panorama'], spec: { t: 'calor', cols: cols.map(({ id, label, polarity }) => ({ id, label, polarity })), fmt: (v) => n(v, Math.abs(v) >= 100 ? 0 : 1), rows: filas.map((f) => ({ id: String(f.a), label: `${f.a}–${String(f.b).slice(2)}`, cells: Object.fromEntries(cols.map((c) => [c.id, { v: f.v[c.id], z: z(c.id, f.v[c.id]) }])) })) } });

    // Precio internacional de lo que cada país vende
    const M: Record<Iso, string[]> = { PRY: ['soja'], ARG: ['soja', 'petroleo'], BRA: ['soja', 'petroleo', 'hierro'] };
    const mat = M[iso].map((k) => GLOBAL[k]).filter(Boolean);
    if (mat.length) {
      const per = mat[0].puntos.map((p) => p[0]).filter((p) => p >= '2015');
      const uno = mat.length === 1;
      const G = ['var(--fg)', 'var(--c2)', 'var(--c3)'];
      add({
        id: 'materias', titulo: uno ? 'Precio internacional de la soja' : `Lo que vende ${nom}: precios internacionales`, cat: 'Externo', fuente: mat[0].fuente, url: mat[0].url, fecha: `${periodo(per[0]).l} – ${periodo(per[per.length - 1]).l}`,
        nota: uno ? 'Dólares por tonelada, promedio de cada mes.' : `Promedio de cada mes, con 2015–${Y - 1} = 100 para poder compararlos.`, tags: ['soja', 'petróleo', 'hierro', 'precios', 'términos de intercambio'],
        spec: { t: 'linea', labels: per.map((p) => periodo(p).l), xs: per.map((p) => periodo(p).x), series: mat.map((x, i) => { const m = new Map(x.puntos); const b = uno ? 100 : media(x.puntos.filter((p) => p[0] >= '2015' && p[0] < String(Y)).map((p) => p[1])); return { name: x.label, color: G[i], values: per.map((p) => { const v = m.get(p); return v == null ? null : Math.round((v / b) * 1000) / 10; }) }; }), refs: uno ? undefined : [{ value: 100, label: '' }], fmt: (v) => n(v, 0), endLabels: 'all' },
      });
    }
  }
  {
    const base = 2014;
    const an = Array.from({ length: Y + 2 - base }, (_, k) => base + k);
    const idx = (c: string) => { let v = 100; return an.map((a) => { if (a === base) return 100; const g = weoV(c, 'pib', a); if (g == null) return null; v *= 1 + g / 100; return Math.round(v * 10) / 10; }); };
    add({ id: 'cmp_indice', titulo: 'PIB real acumulado, 2014 = 100', cat: 'Comparación', ...FMI, fecha: `${base}–${Y + 1}`, nota: 'Encadena las tasas de crecimiento real desde 2014: cuánto más grande (o más chica) es cada economía.', tags: ['crecimiento', 'comparación', 'década'], spec: { t: 'linea', labels: an.map(String), series: [...ISOS.map((c) => ({ name: NOMBRE[c], color: COLOR[c], values: idx(c) })), { name: 'América Latina', color: 'var(--axis-cur)', dash: true, values: idx('LATAM') }], shadeFrom: an.indexOf(Y), refs: [{ value: 100, label: '' }], fmt: (v) => n(v, 0), tickFmt: (v) => n(v, 0), endLabels: 'all' } });
    const pf = SUDAMERICA.flatMap((c) => { const x = weoV(c, 'fiscal', Y); const y = weoV(c, 'deuda', Y); return x == null || y == null ? [] : [{ id: c, label: NOMBRE[c], x, y, strong: (ISOS as string[]).includes(c) }]; });
    add({ id: 'cmp_fiscal_deuda', titulo: 'Déficit y deuda en Sudamérica', cat: 'Comparación', ...FMI, fecha: String(Y), nota: 'Cada punto es un país; las cruces marcan la mediana.', tags: ['deuda', 'déficit', 'región'], spec: { t: 'dispersion', points: pf, xLabel: 'resultado fiscal, % PIB', yLabel: 'deuda, % PIB', xFmt: p1, yFmt: p1, xRef: mediana(pf.map((p) => p.x))!, yRef: mediana(pf.map((p) => p.y))!, corners: ['más deuda y déficit', 'más deuda, menos déficit', 'menos deuda, más déficit', 'más holgura'] } });
    const st = Object.fromEntries(IND_WEO.map((i) => { const v = SUDAMERICA.map((c) => weoV(c, i.id, Y)).filter((x): x is number => x != null); const m0 = mediana(v)!; return [i.id, [m0, mediana(v.map((x) => Math.abs(x - m0)))! * 1.4826 || 1]]; }));
    add({ id: 'cmp_panorama', titulo: `Sudamérica en ${Y}`, cat: 'Comparación', ...FMI, fecha: String(Y), nota: 'Proyección del FMI. El color marca la distancia a la mediana de los nueve países: azul, mejor; naranja, peor.', tags: ['región', 'panorama'], spec: { t: 'calor', cols: IND_WEO.map((i) => ({ id: i.id, label: i.corto === 'Desempleo' ? 'Desemp.' : i.corto, polarity: i.pol })), fmt: (v) => n(v, 1), rows: [...ISOS, ...SUDAMERICA.filter((c) => !(ISOS as string[]).includes(c))].map((c) => ({ id: c, label: NOMBRE[c], strong: (ISOS as string[]).includes(c), cells: Object.fromEntries(IND_WEO.map((i) => { const v = weoV(c, i.id, Y); const s = st[i.id]; return [i.id, { v, z: v == null ? null : (v - s[0]) / s[1] }]; })) })) } });
    const tam = SUDAMERICA.map((c) => ({ label: NOMBRE[c], v: weoV(c, 'pib_usd', Y) ?? 0 })).filter((x) => x.v > 0);
    const tot = tam.reduce((a, b) => a + b.v, 0);
    add({ id: 'cmp_tamano', titulo: 'El tamaño de cada economía', cat: 'Comparación', ...FMI, fecha: String(Y), nota: `PIB en dólares corrientes de ${Y}; participación en el total de los nueve países.`, tags: ['pib', 'tamaño', 'región'], spec: { t: 'mosaico', items: tam.map((x) => ({ label: x.label, v: (x.v / tot) * 100, note: `US$ ${n(x.v, 0)} mil M` })), fmt: p1 } });
    const sem = ISOS.map((c) => ({ c, l: semaforo(c) }));
    add({ id: 'cmp_semaforo', titulo: 'Semáforo comparado', cat: 'Comparación', fuente: 'Regla del tablero sobre FMI y fuentes nacionales', fecha: D.corte, nota: 'Nota de 1 (frágil) a 5 (holgado), con los mismos cortes para los tres países.', tags: ['semáforo', 'diagnóstico'], spec: { t: 'calor', cols: ISOS.map((c) => ({ id: c, label: NOMBRE[c], polarity: 'up' as const })), fmt: (v) => `${n(v, 0)}`, rows: sem[0].l.map((d, k) => ({ id: d.id, label: d.dim, cells: Object.fromEntries(sem.map((s) => [s.c, { v: s.l[k].nota, z: s.l[k].nota == null ? null : (s.l[k].nota! - 3) * 1.1 }])) })) } });
    const tr = ISOS.flatMap((c) => { const t = ind(c, 'tasa_politica'); const i = ind(c, 'ipc'); return t && i ? [{ label: NOMBRE[c], value: t.valor, ref: i.valor, refLabel: 'inflación', display: `${sg(t.valor! - i.valor!, 1)} pp`, tone: 'ink' as const, note: `tasa ${n(t.valor!, 2)}% · inflación ${n(i.valor!, 1)}%` }] : []; });
    if (tr.length > 1) add({ id: 'cmp_tasa_real', titulo: 'Tasa de política frente a inflación', cat: 'Comparación', fuente: 'Bancos centrales e institutos de estadística', fecha: 'último dato', nota: 'Punto: tasa de política. Anillo: inflación interanual. La cifra es la diferencia: la tasa real ex post.', tags: ['tasa', 'real', 'política monetaria'], spec: { t: 'escala', domain: [0, Math.max(...tr.flatMap((r) => [r.value!, r.ref!])) * 1.1], fmt: p1, rows: tr } });
    add({ id: 'cmp_riesgo', titulo: 'Riesgo país en la región', cat: 'Comparación', fuente: EMBI.fuente, fecha: EMBI.fecha, nota: 'EMBI de cierre de noviembre, misma fuente para todos: puntos básicos sobre los bonos del Tesoro de EE.UU.', tags: ['embi', 'riesgo', 'región'], spec: { t: 'ranking', items: EMBI.puntos.map(([c, v]) => ({ label: NOMBRE[c], value: v, strong: c === iso })), fmt: (v) => `${n(v, 0)} pb` } });
    add({ id: 'cmp_calificacion', titulo: 'Tres países, nueve notas', cat: 'Comparación', fuente: 'S&P · Moody’s · Fitch', fecha: 'vigente', nota: 'Nota en moneda extranjera sobre una escala común. A la derecha de la marca empieza el grado de inversión.', tags: ['rating', 'grado de inversión'], spec: { t: 'escala', ...esc, rows: ISOS.flatMap((c) => filas(c, true)) } });
  }
  return out;
}

/** Gráfico que abre cada indicador. */
export const ABRE: Record<string, string[]> = {
  ipc: ['ipc', 'ipc_anual'], ipc_mensual: ['ipc_mensual'], ipc_nucleo: ['ipc'], tasa_politica: ['tasa', 'tasa_ipc'], pib_trim: ['pib_trim', 'pib'], actividad: ['actividad', 'proy_pib'], desempleo: ['desempleo_corto', 'desempleo'],
  dolar: ['dolar', 'dolar_ueno', 'dolar_anual'], reservas: ['reservas_mensual', 'reservas'], riesgo_pais: ['riesgo', 'riesgo_anual'], resultado_fiscal: ['fiscal_partes', 'fiscal'], resultado_primario: ['ahorro_intereses', 'primario', 'fiscal'], deuda_publica: ['deuda_mensual', 'deuda_nac', 'deuda'],
  cuenta_corriente: ['cuenta_corriente'], exportaciones: ['comercio', 'exportaciones'], saldo_comercial: ['saldo_mensual', 'comercio', 'exportaciones'], pobreza: ['pobreza'], intereses: ['ahorro_intereses'], tasa_real_exante: ['tasa_real', 'tasa_ipc'],
  expectativa_ipc_12m: ['focus', 'proy_ipc'], vencimientos_me_2027: ['vencimientos'], reservas_netas: ['vencimientos'], brecha: ['banda'], petroleo: ['saldo_energetico'], maquila: ['motores'], remesas: ['motores'], credito: ['ueno_escala'], depositos: ['ueno_escala'], morosidad: ['ueno_escala'],
};
/** Serie corta que acompaña a cada indicador. */
export const CHISPA: Record<string, string[]> = {
  ipc: ['ipc_interanual'], ipc_mensual: ['ipc_mensual'], tasa_politica: ['tasa_mensual', 'tasa_decisiones'], pib_trim: ['pib_interanual'], actividad: ['actividad_mensual'], desempleo: ['desempleo_mensual', 'desempleo_trim'], dolar: ['dolar_mensual'],
  reservas: ['reservas_mensual', 'reservas'], riesgo_pais: ['riesgo_pais_mensual', 'riesgo_pais'], resultado_fiscal: ['resultado_nominal', 'resultado_fiscal'], resultado_primario: ['primario_mensual', 'resultado_primario'], deuda_publica: ['deuda_mensual', 'deuda_publica'], intereses: ['intereses_mensual'], cuenta_corriente: ['cc_mensual'], saldo_comercial: ['saldo_comercial_mensual'], exportaciones: ['exportaciones'], pobreza: ['pobreza_sem', 'pobreza'],
};
export { CORTO };
