// Catálogo único de gráficos del tablero internacional: cada pestaña compone sus paneles con
// estas definiciones y la biblioteca las lista todas. Un gráfico se define una sola vez.
import type { ReactNode } from 'react';
import type { Datos } from '../lib/useDatos';
import type { AggPunto } from '../types-analisis';
import { LineChart } from '../viz/LineChart';
import { BarChart, HBars } from '../viz/BarChart';
import { DotScale } from '../viz/DotScale';
import { Scatter } from '../viz/Scatter';
import { Dumbbell } from '../viz/Dumbbell';
import { HeatGrid } from '../viz/HeatGrid';
import { MiniGrid } from '../viz/MiniGrid';
import { MapaMundo } from '../viz/MapaMundo';
import { n, sg } from '../fmt';

export type TabId = 'resumen' | 'crecimiento' | 'tasas' | 'mercados' | 'deuda' | 'comercio' | 'latam' | 'paises' | 'geopolitica' | 'biblioteca';
export const CATEGORIAS = ['Crecimiento', 'Inflación y tasas', 'Mercados', 'Deuda y riesgo', 'Comercio y externo', 'América Latina', 'Geopolítica'] as const;
export type Categoria = (typeof CATEGORIAS)[number];
export type Forma = 'Línea' | 'Barras' | 'Ranking' | 'Dispersión' | 'Antes y después' | 'Calor' | 'Escala' | 'Mapa';
export const FORMAS: Forma[] = ['Línea', 'Barras', 'Ranking', 'Dispersión', 'Antes y después', 'Calor', 'Escala', 'Mapa'];

export interface ChartDef {
  id: string;
  title: string;
  cat: Categoria;
  tab: TabId;
  forma: Forma;
  source: string;
  asof: string;
  note?: string;
  tags?: string[];
  render: () => ReactNode;
}

const p1 = (v: number) => `${n(v, 1)}%`;
const p2 = (v: number) => `${n(v, 2)}%`;
const s1 = (v: number) => `${sg(v, 1)}%`;
const pb = (v: number) => `${n(v, 0)} pb`;
const MES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
export const mes = (iso: string) => `${MES[Number(iso.slice(5, 7)) - 1]} ${iso.slice(0, 4)}`;
export const dia = (iso: string) => `${Number(iso.slice(8, 10))} ${MES[Number(iso.slice(5, 7)) - 1]} ${iso.slice(0, 4)}`;

export const LATAM = ['ARG', 'BOL', 'BRA', 'CHL', 'COL', 'ECU', 'MEX', 'PER', 'PRY', 'URY'];
const ISO_NUM_DEC: Record<string, number> = { policy_rate: 2, debt_gdp: 0 };
export const NOMBRE_IND: Record<string, string> = {
  gdp_growth: 'PIB', cpi_yoy: 'Inflación', unemployment: 'Desempleo', policy_rate: 'Tasa', debt_gdp: 'Deuda', fiscal_balance: 'Fiscal', current_account: 'Cta. cte.',
};

export function buildCatalog({ a, heat, fx, comercio, agregados, conflictos }: Datos): ChartDef[] {
  const out: ChartDef[] = [];
  const add = (c: ChartDef) => out.push(c);
  const celda = (iso: string, ind: string) => heat?.celdas.find((c) => c.iso3 === iso && c.indicador === ind);
  const pais = (iso: string) => heat?.paises.find((p) => p.iso3 === iso)?.nombreEs ?? iso;
  const heatRows = (isos: string[]) =>
    isos.map((iso) => ({ id: iso, label: pais(iso), cells: Object.fromEntries((heat?.indicadores ?? []).map((i) => { const c = celda(iso, i.codigo); return [i.codigo, c ? { v: c.valor, z: c.z } : undefined]; })) }));

  if (a) {
    const y0 = a.ciclo.anioBase;
    const weo = `FMI · WEO`;
    const ag = (c: string) => a.ciclo.agregados.find((g) => g.codigo === c);
    const anios = (ag('WEOWORLD')?.serie ?? []).map((p) => p.anio);
    const iBase = anios.indexOf(y0);
    const serie = (cod: string, k: keyof AggPunto) => anios.map((y) => (ag(cod)?.serie.find((p) => p.anio === y)?.[k] as number | null) ?? null);
    const trio = (k: keyof AggPunto) => [
      { name: 'Mundo', values: serie('WEOWORLD', k) },
      { name: 'Avanzadas', values: serie('ADVEC', k), color: 'var(--c2)' },
      { name: 'Emergentes', values: serie('OEMDC', k), color: 'var(--c3)' },
    ];

    // ── Crecimiento ──
    add({
      id: 'crec_trio', title: 'Crecimiento mundial', cat: 'Crecimiento', tab: 'crecimiento', forma: 'Línea', source: weo, asof: `${anios[0]}–${anios[anios.length - 1]}`,
      note: `Variación anual del PIB real. Desde ${y0} son estimaciones y proyecciones del FMI.`, tags: ['pib', 'mundo', 'avanzadas', 'emergentes', 'histórico'],
      render: () => <LineChart labels={anios.map(String)} series={trio('crecimiento')} fmt={p1} tickFmt={(v) => n(v, 0)} shadeFrom={iBase} endLabels="all" />,
    });
    add({
      id: 'crec_regiones', title: `Por región: ${y0} y ${y0 + 1}`, cat: 'Crecimiento', tab: 'crecimiento', forma: 'Antes y después', source: weo, asof: String(y0),
      note: 'Azul: la región acelera el año próximo. Naranja: desacelera.', tags: ['regiones', 'pib', 'proyección'],
      render: () => (
        <Dumbbell fromLabel={String(y0)} toLabel={`${y0 + 1} (proyección)`} fmt={p1} polarity="up"
          rows={a.ciclo.agregados.map((g) => ({ label: g.nombre.replace('América Latina y el Caribe', 'América Latina').replace('Emergentes y en desarrollo', 'Emergentes').replace('Medio Oriente y Asia Central', 'M. Oriente y A. Central'), from: g.serie.find((p) => p.anio === y0)?.crecimiento ?? null, to: g.serie.find((p) => p.anio === y0 + 1)?.crecimiento ?? null, strong: g.codigo === 'WEOWORLD' })).sort((x, z) => (z.to ?? 0) - (x.to ?? 0))} />
      ),
    });
    const crec = (heat?.paises ?? []).map((p) => ({ p, v: celda(p.iso3, 'gdp_growth')?.valor })).filter((x): x is { p: typeof x.p; v: number } => x.v != null).sort((x, z) => z.v - x.v);
    if (crec.length) {
      add({
        id: 'crec_mapa', title: `Crecimiento por país, ${y0}`, cat: 'Crecimiento', tab: 'crecimiento', forma: 'Mapa', source: weo, asof: String(y0), note: '42 economías del tablero; gris = sin dato.', tags: ['mapa', 'pib'],
        render: () => <MapaMundo valores={Object.fromEntries(crec.map((x) => [x.p.iso3, x.v]))} centro={a.ciclo.mundo.crecimiento ?? 3} rango={3} fmt={p1} bueno="alto" leyenda={['menos', `media mundial ${n(a.ciclo.mundo.crecimiento, 1)}%`, 'más']} />,
      });
      add({
        id: 'crec_extremos', title: 'Los que más y menos crecen', cat: 'Crecimiento', tab: 'crecimiento', forma: 'Ranking', source: weo, asof: String(y0), tags: ['ranking', 'pib'],
        render: () => <HBars mode="diverging" polarity="up" items={[...crec.slice(0, 7), ...crec.slice(-7)].map((x) => ({ label: x.p.nombreEs, value: x.v }))} fmt={s1} />,
      });
      const conInf = a.inflacion.filas.filter((f) => f.inflacion != null && f.inflacion <= 15);
      add({
        id: 'crec_inflacion', title: 'Crecimiento e inflación', cat: 'Crecimiento', tab: 'crecimiento', forma: 'Dispersión', source: weo, asof: String(y0),
        note: 'Área = PIB en dólares. No se muestran las economías con inflación mayor a 15%.', tags: ['estanflación', 'inflación', 'pib'],
        render: () => (
          <Scatter xLabel="inflación %" yLabel="crecimiento %" xFmt={p1} yFmt={p1} xRef={a.inflacion.mediana ?? undefined} yRef={a.ciclo.mundo.crecimiento ?? undefined}
            corners={['crece sin inflación', 'recalentamiento', 'estancamiento', 'estanflación']}
            points={conInf.flatMap((f) => { const g = celda(f.iso3, 'gdp_growth')?.valor; const e = a.externo.filas.find((x) => x.iso3 === f.iso3); return g != null ? [{ id: f.iso3, label: f.pais, x: f.inflacion!, y: g, size: e?.peso ?? 50 }] : []; })} />
        ),
      });
    }

    // ── Inflación y tasas ──
    add({
      id: 'inf_trio', title: 'Inflación mundial', cat: 'Inflación y tasas', tab: 'tasas', forma: 'Línea', source: weo, asof: `${anios[0]}–${anios[anios.length - 1]}`, note: 'Promedio anual. Sombreado: estimación y proyección.', tags: ['ipc', 'histórico'],
      render: () => <LineChart labels={anios.map(String)} series={trio('inflacion')} fmt={p1} tickFmt={(v) => n(v, 0)} shadeFrom={iBase} endLabels="all" zero />,
    });
    const bancos = a.monetario.filas.filter((f) => f.tasa != null && f.inflacion != null);
    add({
      id: 'tasa_vs_inflacion', title: 'Tasa de política frente a inflación', cat: 'Inflación y tasas', tab: 'tasas', forma: 'Dispersión', source: 'BIS · FMI', asof: mes(a.monetario.corte + '-01'),
      note: 'Sobre la diagonal la tasa real es positiva. Turquía y Argentina quedan fuera de escala.', tags: ['tasa real', 'bancos centrales', 'postura'],
      render: () => (
        <Scatter xLabel="inflación %" yLabel="tasa %" xFmt={p1} yFmt={p2} diagonal="tasa = inflación" xDomain={[0, 7]} yDomain={[-0.5, 15]}
          points={bancos.map((b) => ({ id: b.iso3, label: b.iso3 === 'DEU' ? 'Zona euro' : b.pais, x: b.inflacion!, y: b.tasa!, tone: b.real! < 0 ? ('dn' as const) : undefined, strong: ['USA', 'BRA'].includes(b.iso3) }))} />
      ),
    });
    add({
      id: 'difusion', title: 'Bancos centrales: subas menos recortes', cat: 'Inflación y tasas', tab: 'tasas', forma: 'Barras', source: 'BIS', asof: mes(a.monetario.corte + '-01'), note: 'Saldo mensual entre los bancos que suben y los que recortan. Naranja = domina el endurecimiento.', tags: ['ciclo monetario', 'difusión'],
      render: () => <BarChart labels={a.monetario.difusion.map((x) => mes(x.mes + '-01'))} values={a.monetario.difusion.map((x) => x.neto)} fmt={(v) => sg(v, 0)} tickFmt={(v) => n(v, 0)} color={(v) => (v > 0 ? 'var(--dn)' : 'var(--up)')} />,
    });
    const ref = ['USA', 'DEU', 'BRA', 'MEX'].map((i) => a.monetario.filas.find((f) => f.iso3 === i)).filter((x): x is NonNullable<typeof x> => !!x);
    const mm = [...new Set(ref.flatMap((f) => f.serie.map((p) => p.fecha)))].sort();
    add({
      id: 'tasas_clave', title: 'Tasas de política', cat: 'Inflación y tasas', tab: 'tasas', forma: 'Línea', source: 'BIS', asof: mes(a.monetario.corte + '-01'), tags: ['fed', 'bce', 'selic', 'banxico'],
      render: () => <LineChart curve="step" labels={mm.map((m) => mes(m + '-01'))} endLabels="all" fmt={p2} tickFmt={(v) => n(v, 0)}
        series={ref.map((f, i) => ({ name: f.iso3 === 'USA' ? 'Fed' : f.iso3 === 'DEU' ? 'BCE' : f.pais, color: ['var(--fg)', 'var(--c2)', 'var(--c3)', 'var(--fg-3)'][i], values: mm.map((m) => f.serie.find((p) => p.fecha === m)?.valor ?? null) }))} />,
    });
    add({
      id: 'tasa_real', title: 'Tasa real de política', cat: 'Inflación y tasas', tab: 'tasas', forma: 'Ranking', source: 'BIS · FMI', asof: mes(a.monetario.corte + '-01'), note: 'Tasa nominal menos inflación del año.', tags: ['tasa real', 'carry'],
      render: () => { const f = [...a.monetario.filas].filter((x) => x.real != null).sort((x, z) => z.real! - x.real!); return <HBars mode="diverging" items={[...f.slice(0, 8), ...f.slice(-6)].map((x) => ({ label: x.iso3 === 'DEU' ? 'Zona euro' : x.pais, value: x.real, color: x.real! < 0 ? 'var(--dn)' : 'var(--fg-2)' }))} fmt={(v) => `${sg(v, 1)} pp`} />; },
    });
    add({
      id: 'inf_cambio', title: `Inflación: ${y0 - 1} y ${y0}`, cat: 'Inflación y tasas', tab: 'tasas', forma: 'Antes y después', source: weo, asof: String(y0), note: 'Las economías donde más cambia la inflación, sin las de dos dígitos.', tags: ['desinflación', 'ipc'],
      render: () => <Dumbbell fromLabel={String(y0 - 1)} toLabel={String(y0)} fmt={p1} polarity="down" rows={a.inflacion.filas.filter((f) => f.inflacion != null && f.anterior != null && f.inflacion < 10 && f.anterior < 10).sort((x, z) => Math.abs(z.cambio ?? 0) - Math.abs(x.cambio ?? 0)).slice(0, 14).sort((x, z) => z.inflacion! - x.inflacion!).map((f) => ({ label: f.pais, from: f.anterior, to: f.inflacion }))} />,
    });

    // ── Mercados ──
    const cv = a.condiciones.curva.serie;
    add({
      id: 'curva', title: 'Tesoro de EE.UU. a 10 y 2 años', cat: 'Mercados', tab: 'mercados', forma: 'Línea', source: 'FRED', asof: dia(cv[cv.length - 1]?.fecha ?? a.corte.mercados ?? '2026-01-01'), tags: ['bonos', 'rendimiento', 'curva', 'tasas largas'],
      render: () => <LineChart labels={cv.map((p) => mes(p.fecha))} series={[{ name: '10 años', values: cv.map((p) => p.y10) }, { name: '2 años', values: cv.map((p) => p.y2), color: 'var(--c2)' }]} fmt={p2} tickFmt={(v) => n(v, 1)} endLabels="all" />,
    });
    add({
      id: 'pendiente', title: 'Pendiente de la curva, 10 menos 2 años', cat: 'Mercados', tab: 'mercados', forma: 'Línea', source: 'FRED', asof: dia(cv[cv.length - 1]?.fecha ?? '2026-01-01'), note: 'Bajo cero la curva está invertida, una señal que suele preceder recesiones.', tags: ['curva', 'recesión', 'inversión'],
      render: () => <LineChart labels={cv.map((p) => mes(p.fecha))} series={[{ name: 'pendiente', values: cv.map((p) => p.pend) }]} fmt={pb} tickFmt={(v) => n(v, 0)} zero area />,
    });
    const est = a.condiciones.indicadores;
    add({
      id: 'estres', title: 'Condiciones financieras', cat: 'Mercados', tab: 'mercados', forma: 'Escala', source: 'FRED · Yahoo Finance', asof: dia(a.corte.mercados ?? '2026-01-01'), note: 'Percentil de cada indicador en su historia: 100 es el máximo registrado.', tags: ['vix', 'spreads', 'estrés', 'percentil'],
      render: () => <DotScale domain={[0, 100]} ticks={[0, 25, 50, 75, 100]} fmt={(v) => n(v, 0)} cuts={[{ value: 50 }]}
        rows={est.filter((i) => i.percentil != null).map((i) => ({ label: i.nombre.replace(/ \(.*\)/, '').replace('grado de inversión', 'inv. grade').replace('Índice de condiciones financieras', 'Índice NFCI (Fed)'), value: i.percentil, display: i.unidad === 'pb' ? pb(i.valor!) : i.unidad === '%' ? p2(i.valor!) : n(i.valor, i.valor! < 5 ? 2 : 1), tone: i.altoEsEstres && i.percentil! >= 75 ? 'dn' : i.altoEsEstres && i.percentil! <= 25 ? 'up' : 'ink', note: `percentil ${i.percentil} desde ${i.desde ?? 's/d'}` }))} />,
    });
    add({
      id: 'monedas', title: 'Monedas frente al dólar, 3 meses', cat: 'Mercados', tab: 'mercados', forma: 'Ranking', source: 'Yahoo Finance', asof: dia(a.corte.mercados ?? '2026-01-01'), note: 'Naranja = la moneda se deprecia.', tags: ['fx', 'tipo de cambio', 'emergentes'],
      render: () => <HBars mode="diverging" polarity="down" items={[...a.fx.filas].filter((f) => f.var3m != null).sort((x, z) => z.var3m! - x.var3m!).map((f) => ({ label: f.pais, value: f.var3m, note: `1 mes ${s1(f.var1m ?? 0)}` }))} fmt={s1} />,
    });
    add({
      id: 'carry', title: 'Carry y volatilidad', cat: 'Mercados', tab: 'mercados', forma: 'Dispersión', source: 'BIS · Yahoo Finance', asof: dia(a.corte.mercados ?? '2026-01-01'), note: 'Diferencial de tasa con la Fed frente a la volatilidad de la moneda. Turquía y Argentina, fuera de escala.', tags: ['carry trade', 'fx', 'riesgo'],
      render: () => <Scatter xLabel="volatilidad 3 meses %" yLabel="diferencial de tasa pp" xFmt={p1} yFmt={(v) => `${sg(v, 2)} pp`} yRef={0} diagonal="carry = volatilidad"
        points={a.fx.filas.filter((f) => f.carry != null && f.vol3m != null && f.carry < 15).map((f) => ({ id: f.iso3, label: f.pais, x: f.vol3m!, y: f.carry!, strong: f.iso3 === 'BRA' }))} />,
    });
    add({
      id: 'commodities', title: 'Materias primas, último año', cat: 'Mercados', tab: 'mercados', forma: 'Línea', source: 'Yahoo Finance', asof: dia(a.corte.mercados ?? '2026-01-01'), note: 'Punto azul: sube en el año; naranja: baja.', tags: ['petróleo', 'cobre', 'oro', 'soja', 'trigo', 'gas'],
      render: () => <MiniGrid items={a.commodities.filas.map((c) => ({ id: c.id, label: c.nombre.replace('Petróleo ', '').replace(' (Henry Hub)', ''), values: c.spark, display: n(c.valor, c.valor! > 200 ? 0 : 1), sub: `${s1(c.var1a ?? 0)} en 12 meses`, tone: (c.var1a ?? 0) >= 0 ? 'up' : 'dn' }))} />,
    });
    if (fx) {
      const pick = ['SP500', 'EM_EQ', 'DXY', 'EURUSD', 'USDBRL', 'USDMXN', 'USDCNY', 'USDJPY'];
      add({
        id: 'mercados_30d', title: 'Mercados, 30 ruedas', cat: 'Mercados', tab: 'resumen', forma: 'Línea', source: 'Yahoo Finance · FRED', asof: dia(a.corte.mercados ?? '2026-01-01'), tags: ['bolsas', 'dólar', 'monedas'],
        render: () => <MiniGrid items={pick.flatMap((id) => { const s = fx.series.find((x) => x.id === id); return s && s.valor != null ? [{ id, label: s.nombre.replace(/ \(.*\)/, ''), values: s.spark, display: n(s.valor, s.valor > 1000 ? 0 : 2), sub: `día ${s1(s.varDiaria ?? 0)}` }] : []; })} />,
      });
    }

    // ── Deuda y riesgo ──
    add({
      id: 'deuda_trio', title: 'Deuda pública mundial', cat: 'Deuda y riesgo', tab: 'deuda', forma: 'Línea', source: weo, asof: `${anios[0]}–${anios[anios.length - 1]}`, note: 'Deuda bruta del gobierno general, % del PIB.', tags: ['histórico', 'fiscal'],
      render: () => <LineChart labels={anios.map(String)} series={trio('deuda')} fmt={p1} tickFmt={(v) => n(v, 0)} shadeFrom={iBase} endLabels="all" />,
    });
    const dd = a.deuda.filas.filter((f) => f.deuda != null && f.deudaHorizonte != null);
    const hz = dd[0]?.horizonte ?? y0 + 5;
    add({
      id: 'deuda_trayectoria', title: `Deuda pública: ${y0} y ${hz}`, cat: 'Deuda y riesgo', tab: 'deuda', forma: 'Antes y después', source: weo, asof: String(y0), note: 'Los mayores cambios proyectados por el FMI, % del PIB.', tags: ['trayectoria', 'sostenibilidad'],
      render: () => <Dumbbell fromLabel={String(y0)} toLabel={`${hz} (proyección)`} fmt={(v) => `${n(v, 0)}%`} polarity="down" rows={[...dd].filter((f) => f.deuda! > 40).sort((x, z) => Math.abs(z.cambio!) - Math.abs(x.cambio!)).slice(0, 16).sort((x, z) => z.deudaHorizonte! - x.deudaHorizonte!).map((f) => ({ label: f.pais, from: f.deuda, to: f.deudaHorizonte }))} />,
    });
    add({
      id: 'dinamica', title: 'Dinámica de la deuda', cat: 'Deuda y riesgo', tab: 'deuda', forma: 'Dispersión', source: 'FMI · FRED · BCE · OCDE', asof: String(y0), note: 'r − g: rendimiento a 10 años menos crecimiento nominal. Brecha: balance fiscal menos el que estabiliza la deuda.', tags: ['r-g', 'sostenibilidad', 'balance'],
      render: () => <Scatter xLabel="r − g, pp" yLabel="brecha fiscal, pp del PIB" xFmt={(v) => `${sg(v, 1)} pp`} yFmt={(v) => `${sg(v, 1)} pp`} xRef={0} yRef={0} corners={['estable', 'la salva el fiscal', 'la salva el crecimiento', 'insostenible']}
        points={a.deuda.filas.filter((f) => f.rg != null && f.brecha != null).map((f) => ({ id: f.iso3, label: f.pais, x: f.rg!, y: f.brecha!, size: f.deuda ?? 50, tone: f.rg! > 0 && f.brecha! < 0 ? ('dn' as const) : undefined }))} />,
    });
    const claves = a.vulnerabilidad.pesos;
    add({
      id: 'vulnerabilidad', title: 'Vulnerabilidad por factor', cat: 'Deuda y riesgo', tab: 'deuda', forma: 'Calor', source: 'Índice propio (FMI · mercados)', asof: String(y0), note: 'Puntaje 0–100 y desvío de cada factor frente al resto. Naranja = más vulnerable.', tags: ['ranking', 'riesgo país', 'scorecard'],
      render: () => <HeatGrid cols={[{ id: 'score', label: 'Puntaje', polarity: 'none' }, ...claves.map((c) => ({ id: c.clave, label: ({ deuda: 'Deuda', trayectoria: 'Δ deuda', fiscal: 'Fiscal', externo: 'Externo', inflacion: 'Inflación', fx: 'Moneda', crecimiento: 'PIB' } as Record<string, string>)[c.clave] ?? c.nombre, polarity: 'down' as const }))]}
        rows={a.vulnerabilidad.filas.map((f) => ({ id: f.iso3, label: f.pais, cells: { score: { v: f.score }, ...Object.fromEntries(claves.map((c) => [c.clave, { v: f.componentes[c.clave] ?? null, z: f.componentes[c.clave] }])) } }))} fmt={(v, c) => (c === 'score' ? n(v, 0) : sg(v, 1))} />,
    });

    // ── Externo ──
    add({
      id: 'gemelos', title: 'Déficits gemelos', cat: 'Comercio y externo', tab: 'comercio', forma: 'Dispersión', source: weo, asof: String(y0), note: 'Balance fiscal y cuenta corriente, % del PIB. Área = PIB en dólares.', tags: ['cuenta corriente', 'fiscal', 'externo'],
      render: () => <Scatter xLabel="balance fiscal, % PIB" yLabel="cuenta corriente, % PIB" xFmt={s1} yFmt={s1} xRef={0} yRef={0} corners={['solo déficit fiscal', 'superávits gemelos', 'déficits gemelos', 'solo déficit externo']}
        points={a.externo.filas.filter((f) => f.fiscal != null && f.cuentaCorriente != null && f.cuentaCorriente < 12).map((f) => ({ id: f.iso3, label: f.pais, x: f.fiscal!, y: f.cuentaCorriente!, size: f.peso ?? 50, tone: f.fiscal! < -3 && f.cuentaCorriente! < -3 ? ('dn' as const) : undefined }))} />,
    });
    const cc = a.externo.filas.filter((f) => f.cuentaCorriente != null).sort((x, z) => z.cuentaCorriente! - x.cuentaCorriente!);
    add({
      id: 'cuenta_corriente', title: 'Cuenta corriente, extremos', cat: 'Comercio y externo', tab: 'comercio', forma: 'Ranking', source: weo, asof: String(y0), tags: ['externo', 'financiamiento'],
      render: () => <HBars mode="diverging" polarity="up" items={[...cc.slice(0, 7), ...cc.slice(-7)].map((f) => ({ label: f.pais, value: f.cuentaCorriente }))} fmt={s1} />,
    });
    if (comercio.length) {
      add({
        id: 'balanza', title: 'Saldo comercial', cat: 'Comercio y externo', tab: 'comercio', forma: 'Ranking', source: 'ONU · Comtrade', asof: comercio[0].periodo, note: 'Exportaciones menos importaciones de bienes, miles de millones de US$.', tags: ['exportaciones', 'importaciones'],
        render: () => <HBars mode="diverging" polarity="up" items={comercio.filter((c) => c.balanza != null).sort((x, z) => z.balanza! - x.balanza!).map((c) => ({ label: c.pais, value: c.balanza! / 1e9 }))} fmt={(v) => sg(v, Math.abs(v) < 10 ? 1 : 0)} />,
      });
    }

    // ── América Latina ──
    const lat = LATAM.filter((i) => celda(i, 'gdp_growth'));
    if (heat && lat.length) {
      add({
        id: 'latam_calor', title: 'Panorama por país', cat: 'América Latina', tab: 'latam', forma: 'Calor', source: 'FMI · BIS', asof: String(y0), note: 'Color según la distancia a la media de las 42 economías.', tags: ['comparación', 'región'],
        render: () => <HeatGrid cols={heat.indicadores.map((i) => ({ id: i.codigo, label: NOMBRE_IND[i.codigo] ?? i.nombreEs, polarity: i.codigo === 'policy_rate' ? 'none' : i.polaridad }))} rows={heatRows(lat)} fmt={(v, c) => n(v, ISO_NUM_DEC[c] ?? 1)} />,
      });
      add({
        id: 'mundo_calor', title: 'Mapa de calor de 42 economías', cat: 'Crecimiento', tab: 'paises', forma: 'Calor', source: 'FMI · BIS', asof: String(y0), tags: ['heatmap', 'comparación', 'todos los países'],
        render: () => <HeatGrid cols={heat.indicadores.map((i) => ({ id: i.codigo, label: NOMBRE_IND[i.codigo] ?? i.nombreEs, polarity: i.codigo === 'policy_rate' ? 'none' : i.polaridad }))} rows={heatRows(heat.paises.map((p) => p.iso3))} fmt={(v, c) => n(v, ISO_NUM_DEC[c] ?? 1)} />,
      });
      add({
        id: 'latam_mapa_fiscal', title: 'Fiscal y crecimiento en la región', cat: 'América Latina', tab: 'latam', forma: 'Dispersión', source: weo, asof: String(y0), tags: ['fiscal', 'pib', 'región'],
        render: () => <Scatter xLabel="balance fiscal, % PIB" yLabel="crecimiento %" xFmt={s1} yFmt={p1} xRef={-3} yRef={2.3} corners={['crece con déficit', 'crece y ordena', 'débil y con déficit', 'débil, ordenada']}
          points={lat.flatMap((i) => { const f = celda(i, 'fiscal_balance')?.valor; const g = celda(i, 'gdp_growth')?.valor; return f != null && g != null ? [{ id: i, label: pais(i), x: f, y: g, size: celda(i, 'debt_gdp')?.valor ?? 40 }] : []; })} />,
      });
      const infl = a.inflacion.filas.filter((f) => lat.includes(f.iso3) && f.inflacion != null);
      add({
        id: 'latam_inflacion', title: `Inflación: ${y0 - 1} y ${y0}`, cat: 'América Latina', tab: 'latam', forma: 'Antes y después', source: weo, asof: String(y0), tags: ['ipc', 'región'],
        render: () => <Dumbbell fromLabel={String(y0 - 1)} toLabel={String(y0)} fmt={p1} polarity="down" rows={infl.sort((x, z) => z.inflacion! - x.inflacion!).map((f) => ({ label: f.pais, from: f.anterior, to: f.inflacion }))} />,
      });
      const we = agregados.find((g) => g.codigo === 'WE')?.indicadores.gdp_growth ?? [];
      const w = agregados.find((g) => g.codigo === 'WEOWORLD')?.indicadores.gdp_growth ?? [];
      if (we.length)
        add({
          id: 'latam_vs_mundo', title: 'Crecimiento de la región frente al mundo', cat: 'América Latina', tab: 'latam', forma: 'Línea', source: weo, asof: `${we[0].anio}–${we[we.length - 1].anio}`, note: 'La brecha con el mundo es el problema estructural de la región.', tags: ['pib', 'histórico', 'brecha'],
          render: () => <LineChart labels={we.map((p) => String(p.anio))} series={[{ name: 'América Latina', values: we.map((p) => p.valor) }, { name: 'Mundo', values: we.map((p) => w.find((q) => q.anio === p.anio)?.valor ?? null) }]} fmt={p1} tickFmt={(v) => n(v, 0)} shadeFrom={we.findIndex((p) => p.anio === y0)} endLabels="all" />,
        });
    }

    // ── Geopolítica ──
    if (conflictos.length)
      add({
        id: 'geo_tono', title: 'Tono de la cobertura', cat: 'Geopolítica', tab: 'geopolitica', forma: 'Ranking', source: 'GDELT', asof: dia(conflictos[0].prov.asof ?? a.corte.mercados ?? '2026-01-01'), note: 'Más negativo = noticias más tensas. Mide cobertura de prensa, no hechos.', tags: ['conflicto', 'noticias'],
        render: () => <HBars mode="diverging" polarity="up" items={[...conflictos].filter((c) => c.tono != null).sort((x, z) => x.tono! - z.tono!).map((c) => ({ label: c.pais, value: c.tono, note: `${c.intensidad} notas` }))} fmt={(v) => n(v, 1)} />,
      });
  }
  return out;
}
