// Actualiza las series anuales con las API públicas del FMI, el Banco Mundial, el Banco Central
// do Brasil y FRED (BIS y precios del FMI).
// Uso: npm run datos            (escribe src/datos/weo.json y src/datos/largo.json)
//      npm run datos -- --ver   (sólo muestra qué cambiaría)
// Detrás de un proxy: NODE_USE_ENV_PROXY=1 npm run datos
//
// No toca la coyuntura nacional (arg.json, bra.json, pry.json), que se carga a mano con su fuente.
// Si una serie falla, se conserva la que había: nunca se rellena.

import { readFileSync, writeFileSync } from 'node:fs';

const ruta = (f) => new URL(`../src/datos/${f}`, import.meta.url);
const VER = process.argv.includes('--ver');
const hoy = new Date().toISOString().slice(0, 10);
const PAISES = ['ARG', 'BRA', 'PRY', 'URY', 'BOL', 'CHL', 'COL', 'ECU', 'PER'];
const GRUPOS = { WEOWORLD: 'MUNDO', OEMDC: 'EMERG', WE: 'LATAM' };
const DESDE = 1980;

async function pide(url, tipo = 'json', intentos = 3) {
  for (let i = 1; ; i++) {
    try {
      const r = await fetch(url, { signal: AbortSignal.timeout(30_000), headers: { accept: 'application/json', 'user-agent': 'data-updater/1.0' } });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return await r[tipo]();
    } catch (e) {
      if (i >= intentos) throw new Error(`${new URL(url).host}: ${e.cause?.code ?? e.message}`);
      await new Promise((ok) => setTimeout(ok, 1000 * i));
    }
  }
}
const json = (url) => pide(url);
const red = (v, d = 1) => Math.round(v * 10 ** d) / 10 ** d;
const fallas = [];
const intenta = async (nombre, f) => { try { return await f(); } catch (e) { fallas.push(`${nombre}: ${e.message}`); return null; } };

// ── FMI, World Economic Outlook ─────────────────────────────────────────────
const FMI = { pib: 'NGDP_RPCH', ipc: 'PCPIPCH', ipc_cierre: 'PCPIEPCH', desempleo: 'LUR', deuda: 'GGXWDG_NGDP', fiscal: 'GGXCNL_NGDP', cuenta_corriente: 'BCA_NGDPD', pib_usd: 'NGDPD', pib_pc: 'PPPPC' };
const weo = JSON.parse(readFileSync(ruta('weo.json'), 'utf8'));
let cambios = 0;
await Promise.all(Object.entries(FMI).map(([id, cod]) => intenta(`FMI ${cod}`, async () => {
  const r = (await json(`https://www.imf.org/external/datamapper/api/v1/${cod}`)).values?.[cod];
  if (!r) throw new Error('respuesta sin valores');
  // El PIB por habitante sólo interesa frente al de Estados Unidos.
  const quienes = id === 'pib_pc' ? [...PAISES, 'USA'].map((p) => [p, p]) : [...PAISES.map((p) => [p, p]), ...Object.entries(GRUPOS)];
  for (const [cod3, iso] of quienes) {
    const v = r[cod3];
    if (!v) continue;
    weo.series[iso] ??= {};
    const antes = weo.series[iso][id];
    const s = Object.entries(v).map(([a, x]) => [Number(a), red(x)]).filter((p) => p[0] >= DESDE && Number.isFinite(p[1])).sort((a, b) => a[0] - b[0]);
    if (!s.length) continue;
    if (JSON.stringify(s) !== JSON.stringify(antes)) cambios++;
    weo.series[iso][id] = s;
  }
})));

// ── Series largas: se guardan con su fuente, enlace y nota ───────────────────
// Se parte de lo ya guardado: si una fuente falla, su serie anterior queda como estaba.
const largo = JSON.parse(readFileSync(ruta('largo.json'), 'utf8'));
const fallasFmi = fallas.length;
let n = 0;
const guarda = (iso, id, label, unidad, frecuencia, puntos, fuente, url, nota = '') => {
  // Vacía es falla sólo si antes había datos: hay series que la fuente nunca publicó para un país.
  if (!puntos.length) { if (largo.series[iso][id]) throw new Error('respuesta sin valores'); return; }
  largo.series[iso][id] = { label, unidad, frecuencia, puntos, fuente, url, nota };
  n++;
};

// Banco Mundial
const ISO2 = { ARG: 'AR', BRA: 'BR', PRY: 'PY' };
const URBANA = 'Argentina: sólo población urbana.';
const BM = {
  reservas_largo: ['FI.RES.TOTL.CD', 'Reservas internacionales', 'M USD', 1e6, 0, 'Incluye oro, a precio de mercado.'],
  exportaciones_largo: ['TX.VAL.MRCH.CD.WT', 'Exportaciones de bienes', 'M USD', 1e6, 0, ''],
  deflactor: ['NY.GDP.DEFL.KD.ZG', 'Deflactor del PIB', '%', 1, 1, ''],
  pobreza_int: ['SI.POV.UMIC', 'Pobreza, menos de 8,30 dólares por día', '% de la población', 1, 1, `En dólares internacionales de 2021. ${URBANA}`],
  gini: ['SI.POV.GINI', 'Índice de Gini', 'índice', 1, 1, URBANA],
  ied: ['BX.KLT.DINV.WD.GD.ZS', 'Inversión extranjera directa', '% PIB', 1, 1, ''],
  tcr_anual: ['PX.REX.REER', 'Tipo de cambio real efectivo', 'índice', 1, 1, 'Índice 2010 = 100: más alto, moneda más cara.'],
};
await Promise.all(Object.keys(ISO2).flatMap((iso) => Object.entries(BM).map(([id, [cod, label, unidad, div, dec, nota]]) => intenta(`Banco Mundial ${iso} ${cod}`, async () => {
  const r = await json(`https://api.worldbank.org/v2/country/${iso}/indicator/${cod}?format=json&per_page=200&date=${DESDE}:2100`);
  const s = (r[1] ?? []).filter((x) => x.value != null).map((x) => [x.date, red(x.value / div, dec)]).sort((a, b) => a[0].localeCompare(b[0]));
  guarda(iso, id, label, unidad, 'anual', s, 'Banco Mundial', `https://data.worldbank.org/indicator/${cod}?locations=${ISO2[iso]}`, nota);
}))));

// Banco Central do Brasil (SGS), mensuales: [código, etiqueta, unidad, desde, signo, nota]
const M12 = 'Acumulado de 12 meses.';
const SGS = {
  selic_larga: [432, 'Selic, meta', '% anual', 1999, 1, 'Meta vigente a fin de mes.'],
  ipca_largo: [13522, 'IPCA, 12 meses', '%', 1995, 1, ''],
  deuda_mensual: [13762, 'Deuda bruta del gobierno general', '% PIB', 2006, 1, 'Definición del Banco Central.'],
  primario_mensual: [5793, 'Resultado primario', '% PIB', 2002, -1, M12],
  intereses_mensual: [5760, 'Intereses pagados', '% PIB', 2002, 1, M12],
  reservas_mensual: [3546, 'Reservas internacionales', 'M USD', 1995, 1, 'Concepto de liquidez, fin de mes.'],
  desempleo_mensual: [24369, 'Desempleo', '%', 2012, 1, 'Trimestre móvil terminado en cada mes (PNAD Contínua, IBGE).'],
  cc_mensual: [23079, 'Cuenta corriente', '% PIB', 1995, 1, M12],
  ibc: [24363, 'IBC-Br, índice', 'índice', 2003, 1, ''],
};
await Promise.all(Object.entries(SGS).map(([id, [cod, label, unidad, desde, signo, nota]]) => intenta(`BCB SGS ${cod}`, async () => {
  const fin = new Date().getFullYear();
  // La API entrega como máximo diez años por consulta en las series diarias.
  const tramos = Array.from({ length: Math.ceil((fin - desde + 1) / 9) }, (_, i) => desde + i * 9);
  const partes = await Promise.all(tramos.map((a) => json(`https://api.bcb.gov.br/dados/serie/bcdata.sgs.${cod}/dados?formato=json&dataInicial=01/01/${a}&dataFinal=31/12/${Math.min(a + 8, fin)}`)));
  const mes = new Map();
  for (const x of partes.flat()) { const [, m, y] = x.data.split('/'); mes.set(`${y}-${m}`, red(signo * Number(x.valor), 2)); }
  let s = [...mes].filter((p) => p[0] <= hoy.slice(0, 7) && !(id === 'cc_mensual' && p[0] < '1995-12')).sort((a, b) => a[0].localeCompare(b[0]));
  if (id === 'ibc') {
    // Se publica como índice: aquí interesa la variación frente al mismo mes del año anterior.
    s = s.flatMap(([p, v]) => { const q = mes.get(`${Number(p.slice(0, 4)) - 1}${p.slice(4)}`); return q ? [[p, red((v / q - 1) * 100)]] : []; });
    guarda('BRA', 'actividad_mensual', 'IBC-Br, variación interanual', '%', 'mensual', s, 'Banco Central do Brasil, SGS 24363', 'https://www3.bcb.gov.br/sgspub/', 'Variación del índice sin ajuste estacional.');
  } else guarda('BRA', id, label, unidad, 'mensual', s, `Banco Central do Brasil, SGS ${cod}`, 'https://www3.bcb.gov.br/sgspub/', nota);
})));

// FRED: tipo de cambio real del BIS y precios internacionales del FMI, mensuales
const BIS = 'Índice 2020 = 100, frente a una canasta amplia de socios: más alto, moneda más cara.';
const FRED = {
  RBARBIS: ['ARG', 'tcr', 'Tipo de cambio real efectivo', 'índice', BIS], RBBRBIS: ['BRA', 'tcr', 'Tipo de cambio real efectivo', 'índice', BIS],
  PSOYBUSDM: ['GLOBAL', 'soja', 'Soja', 'USD por tonelada', ''], PIORECRUSDM: ['GLOBAL', 'hierro', 'Mineral de hierro', 'USD por tonelada', ''],
  POILBREUSDM: ['GLOBAL', 'petroleo', 'Petróleo Brent', 'USD por barril', ''],
};
await Promise.all(Object.entries(FRED).map(([cod, [iso, id, label, unidad, nota]]) => intenta(`FRED ${cod}`, async () => {
  const s = (await pide(`https://fred.stlouisfed.org/graph/fredgraph.csv?id=${cod}`, 'text')).trim().split('\n').slice(1).map((l) => l.trim().split(',')).filter((x) => x[1] && Number.isFinite(Number(x[1]))).map(([f, v]) => [f.slice(0, 7), red(Number(v))]);
  guarda(iso, id, label, unidad, 'mensual', s, iso === 'GLOBAL' ? 'FMI, precios de productos primarios (vía FRED)' : 'BIS (vía FRED)', `https://fred.stlouisfed.org/series/${cod}`, nota);
})));

console.log(`FMI: ${cambios} series con cambios. Banco Mundial, BCB y FRED: ${n} series descargadas.`);
for (const f of fallas) console.error(`sin actualizar  ${f}`);
if (!VER) {
  if (cambios) { weo.consultado = hoy; writeFileSync(ruta('weo.json'), JSON.stringify(weo)); }
  // La fecha de consulta avanza sólo si se renovó todo.
  if (fallas.length === fallasFmi) largo.consultado = hoy;
  if (n) writeFileSync(ruta('largo.json'), JSON.stringify(largo));
}
process.exit(fallas.length && !cambios && !n ? 1 : 0);
