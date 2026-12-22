// Gráficos que sólo tienen sentido en un país: el corazón del análisis personalizado.

import type { Iso } from './tipos';
import type { ChartDef } from './catalogo';
import { DATOS, ind, periodo, serie, weoV } from './datos';
import { n, sg } from './fmt';

const p1 = (v: number) => `${n(v, 1)}%`;

function argentina(): ChartDef[] {
  const D = DATOS.ARG;
  const v = (id: string) => ind('ARG', id)?.valor ?? null;
  const [piso, techo] = [v('banda_piso')!, v('banda_techo')!];
  const V = D.vencimientos_2027!;
  const mes = (m: string) => V.por_mes.find((x) => x.mes === m)!;
  return [
    {
      id: 'banda', titulo: 'Dónde está el dólar dentro de la banda', cat: 'Mercados', fuente: 'BCRA y BYMA, vía prensa', url: ind('ARG', 'banda_techo')?.url, fecha: '21 dic 2026',
      nota: 'Pesos por dólar. El tramo oscuro es la banda cambiaria: piso y techo se ajustan cada día por la inflación de dos meses antes.', tags: ['dólar', 'banda', 'ccl', 'blue', 'mep', 'brecha'],
      spec: { t: 'escala', domain: [600, 2100], ticks: [800, 1200, 1600, 2000], band: { from: piso, to: techo }, fmt: (x) => n(x, 0), rows: [
        { label: 'Techo', value: techo, tone: 'ink', note: `el mayorista tendría que subir ${n((techo / v('dolar')! - 1) * 100, 0)}% para tocarlo` },
        { label: 'Financiero (CCL)', value: v('dolar_ccl'), tone: 'ink', note: `brecha ${n(v('brecha')!, 1)}%` },
        { label: 'Informal (blue)', value: v('dolar_blue'), tone: 'ink', note: `brecha ${n((v('dolar_blue')! / v('dolar')! - 1) * 100, 1)}%` },
        { label: 'Mayorista', value: v('dolar'), tone: 'ink', note: 'referencia oficial' },
        { label: 'Piso', value: piso, tone: 'ink' },
      ] },
    },
    {
      id: 'vencimientos', titulo: 'Lo que vence en 2027 frente a lo que hay', cat: 'Fiscal y deuda', fuente: 'BCRA, Ámbito y Examedia', url: V.url, fecha: 'dic 2026',
      nota: `Millones de dólares. Vencimientos en moneda extranjera del Tesoro y del banco central (${V.alcance}); según el alcance, las estimaciones van de 25.000 a 28.400 M. Las reservas netas salen de una sola fuente privada.`, tags: ['deuda', 'vencimientos', 'fmi', 'bonos', 'reservas'],
      spec: { t: 'ranking', fmt: (x) => n(x, 0), items: [
        { label: 'Reservas brutas', value: v('reservas')! },
        { label: 'Vence en 2027', value: V.total_musd, color: 'var(--dn)', strong: true },
        { label: 'Swap con EE. UU.', value: 20000, note: 'línea prorrogada un año en diciembre de 2026' },
        { label: 'Reservas netas', value: v('reservas_netas')!, note: ind('ARG', 'reservas_netas')?.nota },
        { label: 'Vence en julio', value: mes('2027-07').musd, color: 'var(--dn)', note: mes('2027-07').detalle },
        { label: 'Vence en enero', value: mes('2027-01').musd, color: 'var(--dn)', note: mes('2027-01').detalle },
      ] },
    },
    {
      id: 'sectores', titulo: 'Una economía a dos velocidades', cat: 'Actividad y empleo', fuente: 'INDEC (EMAE)', url: ind('ARG', 'actividad')?.url, fecha: 'oct 2026',
      nota: 'Variación interanual de octubre en los sectores que más crecieron y más cayeron, y el total.', tags: ['sectores', 'minería', 'industria', 'comercio'],
      spec: { t: 'ranking', mode: 'diverging', polarity: 'up', fmt: (x) => `${sg(x, 1)}%`, items: [
        { label: 'Minas y canteras', value: 11.5 }, { label: 'Hoteles y restaurantes', value: 8.4 }, { label: 'Total', value: v('actividad')!, strong: true }, { label: 'Industria', value: -2.6 }, { label: 'Comercio', value: -5.6 },
      ] },
    },
    {
      id: 'precio_volumen', titulo: 'Exportaciones: precio, no volumen', cat: 'Externo', fuente: 'INDEC (ICA)', url: ind('ARG', 'exportaciones')?.url, fecha: 'nov 2026',
      nota: 'Variación interanual de las exportaciones de noviembre y sus dos componentes.', tags: ['exportaciones', 'precios', 'cantidades'],
      spec: { t: 'ranking', mode: 'diverging', polarity: 'up', fmt: (x) => `${sg(x, 1)}%`, items: [{ label: 'Precios', value: 24.1 }, { label: 'Valor exportado', value: 13.1, strong: true }, { label: 'Cantidades', value: -8.8 }] },
    },
  ];
}

function brasil(): ChartDef[] {
  return [
    {
      id: 'deuda_motores', titulo: 'Qué movió la deuda en 2026', cat: 'Fiscal y deuda', fuente: 'Banco Central do Brasil', url: 'https://ww1.portalaz.com.br/noticia/economia/100231/divida-bruta-do-brasil-chega-a-837-do-pib-em-outubro-aponta-banco-central/', fecha: 'ene–oct 2026',
      nota: 'Contribución al cambio de la deuda bruta entre diciembre y octubre, en puntos del PIB. «Crecimiento y otros» es el resto: sobre todo el aumento del PIB nominal.', tags: ['deuda', 'intereses', 'dbgg'],
      spec: { t: 'ranking', mode: 'diverging', polarity: 'down', fmt: (x) => `${sg(x, 1)} pp`, items: [{ label: 'Intereses', value: 8.1 }, { label: 'Emisión neta', value: 1.2 }, { label: 'Crecimiento y otros', value: -4.2 }, { label: 'Cambio de la deuda', value: 5.1, strong: true }] },
    },
  ];
}

function paraguay(): ChartDef[] {
  const D = DATOS.PRY;
  const u = D.ueno!;
  const pib = weoV('PRY', 'pib_usd', 2026)! * 1000;
  const f = serie('PRY', 'dolar_fechas')!;
  const x = (p: string) => periodo(p).x;
  const def = (u.deficit_usd / pib) * 100;
  return [
    {
      id: 'dolar_ueno', titulo: 'El dólar antes y después de Ueno', cat: 'Mercados', fuente: f.fuente, url: f.url, fecha: 'jun – dic 2026', nota: `Guaraníes por dólar. ${f.nota ?? ''}`, tags: ['dólar', 'guaraní', 'ueno', 'crisis'],
      spec: { t: 'linea', labels: f.puntos.map((p) => periodo(p[0]).l.slice(0, -3)), xs: f.puntos.map((p) => x(p[0])), series: [{ name: 'Guaraníes por dólar', values: f.puntos.map((p) => p[1]) }], fmt: (v) => n(v, 0), tickFmt: (v) => n(v, 0), marcas: [
        { x: x('2026-11-02'), n: 1, texto: '2 nov: el BCP abre la resolución de Ueno Bank' }, { x: x('2026-11-06'), n: 2, texto: '6 nov: el Senado destituye a Peña' }, { x: x('2026-12-14'), n: 3, texto: '14 dic: diez entidades reciben la primera parte' }] },
    },
    {
      id: 'ueno', titulo: 'El balance de Ueno Bank', cat: 'Agro, energía y banca', fuente: u.fuente, url: u.url, fecha: '17 dic 2026',
      nota: 'Billones (millones de millones) de guaraníes. Obligaciones menos activos transferibles es el déficit que queda por cubrir.', tags: ['ueno', 'banco', 'crisis', 'depósitos'],
      spec: { t: 'ranking', fmt: (v) => `G. ${n(v, 1)} bill.`, items: [{ label: 'Obligaciones', value: u.obligaciones }, { label: 'Déficit', value: u.deficit, strong: true, color: 'var(--dn)', note: `unos USD ${n(u.deficit_usd, 0)} M` }, { label: 'Activos transferibles', value: u.activos }, { label: 'Ya transferido', value: u.transferido, note: 'a diez entidades, desde el 14 de diciembre' }] },
    },
    {
      id: 'ueno_escala', titulo: 'El agujero, en su escala', cat: 'Agro, energía y banca', fuente: 'BCP, MEF y PIB del FMI', url: u.url, fecha: 'dic 2026',
      nota: 'En % del PIB de 2026. El déficit de Ueno no es deuda pública: sólo lo sería si el Estado decidiera cubrirlo.', tags: ['ueno', 'fiscal', 'riesgo', 'contingente'],
      spec: { t: 'ranking', fmt: p1, items: [{ label: 'Déficit fiscal, 2027', value: 3.9, note: 'Presupuesto sancionado' }, { label: 'Déficit de Ueno', value: Math.round(def * 10) / 10, strong: true, color: 'var(--dn)', note: `USD ${n(u.deficit_usd, 0)} M` }, { label: 'Déficit fiscal, 12 meses', value: 3.1, note: 'a noviembre de 2026' }, { label: 'Tope de la ley fiscal', value: 1.5 }, { label: 'Garantía de depósitos', value: Math.round((u.garantia_usd / pib) * 1000) / 10, note: `USD ${n(u.garantia_usd, 0)} M` }] },
    },
    {
      id: 'motores', titulo: 'Quién trae los dólares', cat: 'Agro, energía y banca', fuente: 'BCP', url: ind('PRY', 'exportaciones')?.url, fecha: 'ene–nov 2026',
      nota: 'Exportaciones de enero a noviembre, en millones de dólares, y su cambio frente a 2025. Las categorías no son excluyentes: no se suman.', tags: ['soja', 'carne', 'maquila', 'reexportación', 'agro'],
      spec: { t: 'escala', domain: [0, 5200], ticks: [0, 1500, 3000, 4500], fmt: (v) => n(v, 0), rows: [{ label: 'Reexportación', value: 4881.4 }, { label: 'Soja', value: 3392.9, tone: 'up', note: '+44,5% interanual' }, { label: 'Carne bovina', value: 1848, tone: 'dn', note: '−3,4% interanual' }, { label: 'Maquila', value: 1432.6, tone: 'up', note: '+25,8% interanual' }] },
    },
  ];
}

export const propios = (iso: Iso): ChartDef[] => (iso === 'ARG' ? argentina() : iso === 'BRA' ? brasil() : paraguay());
