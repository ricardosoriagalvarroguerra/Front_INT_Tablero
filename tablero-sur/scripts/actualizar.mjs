// Actualiza las series anuales con las API públicas del FMI, el Banco Mundial y el Banco Central do Brasil.
// Uso: npm run datos            (escribe src/datos/weo.json y src/datos/largo.json)
//      npm run datos -- --ver   (sólo muestra qué cambiaría)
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

async function json(url, intentos = 3) {
  for (let i = 1; ; i++) {
    try {
      const r = await fetch(url, { signal: AbortSignal.timeout(30_000), headers: { accept: 'application/json' } });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return await r.json();
    } catch (e) {
      if (i >= intentos) throw new Error(`${new URL(url).host}: ${e.cause?.code ?? e.message}`);
      await new Promise((ok) => setTimeout(ok, 1000 * i));
    }
  }
}
const red = (v, d = 1) => Math.round(v * 10 ** d) / 10 ** d;
const fallas = [];
const intenta = async (nombre, f) => { try { return await f(); } catch (e) { fallas.push(`${nombre}: ${e.message}`); return null; } };

// ── FMI, World Economic Outlook ─────────────────────────────────────────────
const FMI = { pib: 'NGDP_RPCH', ipc: 'PCPIPCH', ipc_cierre: 'PCPIEPCH', desempleo: 'LUR', deuda: 'GGXWDG_NGDP', fiscal: 'GGXCNL_NGDP', cuenta_corriente: 'BCA_NGDPD', pib_usd: 'NGDPD' };
const weo = JSON.parse(readFileSync(ruta('weo.json'), 'utf8'));
let cambios = 0;
await Promise.all(Object.entries(FMI).map(([id, cod]) => intenta(`FMI ${cod}`, async () => {
  const r = (await json(`https://www.imf.org/external/datamapper/api/v1/${cod}`)).values?.[cod];
  if (!r) throw new Error('respuesta sin valores');
  for (const [cod3, iso] of [...PAISES.map((p) => [p, p]), ...Object.entries(GRUPOS)]) {
    const v = r[cod3];
    if (!v || !weo.series[iso]) continue;
    const antes = weo.series[iso][id];
    if (!antes && id !== 'pib_usd') { /* serie nueva: se agrega */ }
    const s = Object.entries(v).map(([a, x]) => [Number(a), red(x, id === 'pib_usd' ? 1 : 1)]).filter((p) => p[0] >= DESDE && Number.isFinite(p[1])).sort((a, b) => a[0] - b[0]);
    if (!s.length) continue;
    if (JSON.stringify(s) !== JSON.stringify(antes)) cambios++;
    weo.series[iso][id] = s;
  }
})));

// ── Banco Mundial: reservas, comercio y tipo de cambio ──────────────────────
const BM = {
  reservas: ['FI.RES.TOTL.CD', 'Reservas con oro', 'M USD', 1e6, 0],
  exportaciones: ['TX.VAL.MRCH.CD.WT', 'Exportaciones de bienes', 'M USD', 1e6, 0],
  importaciones: ['TM.VAL.MRCH.CD.WT', 'Importaciones de bienes', 'M USD', 1e6, 0],
  dolar: ['PA.NUS.FCRF', 'Tipo de cambio, promedio anual', 'moneda local por USD', 1, 4],
  pobreza_685: ['SI.POV.UMIC', 'Pobreza, línea internacional de ingreso medio alto', '%', 1, 1],
};
const largo = { consultado: hoy, fuente: 'Banco Mundial, World Development Indicators', series: {} };
await Promise.all(['ARG', 'BRA', 'PRY'].flatMap((iso) => Object.entries(BM).map(([id, [cod, label, unidad, div, dec]]) => intenta(`Banco Mundial ${iso} ${cod}`, async () => {
  const r = await json(`https://api.worldbank.org/v2/country/${iso}/indicator/${cod}?format=json&per_page=200&date=${DESDE}:2100`);
  const s = (r[1] ?? []).filter((x) => x.value != null).map((x) => [x.date, red(x.value / div, dec)]).sort((a, b) => a[0].localeCompare(b[0]));
  if (s.length) (largo.series[iso] ??= {})[id] = { label, unidad, puntos: s, url: `https://data.worldbank.org/indicator/${cod}?locations=${{ ARG: 'AR', BRA: 'BR', PRY: 'PY' }[iso]}` };
}))));

// ── Banco Central do Brasil (SGS): Selic, IPCA y deuda bruta, mensuales ─────
const SGS = { selic: [432, 'Selic, meta', '% anual'], ipca: [13522, 'IPCA, 12 meses', '%'], dbgg: [13762, 'Deuda bruta del gobierno general', '% PIB'] };
await Promise.all(Object.entries(SGS).map(([id, [cod, label, unidad]]) => intenta(`BCB SGS ${cod}`, async () => {
  const fin = new Date();
  const mes = new Map();
  // La API entrega como máximo diez años por consulta en las series diarias.
  for (let a = 2000; a <= fin.getFullYear(); a += 9) {
    const r = await json(`https://api.bcb.gov.br/dados/serie/bcdata.sgs.${cod}/dados?formato=json&dataInicial=01/01/${a}&dataFinal=31/12/${Math.min(a + 8, fin.getFullYear())}`);
    for (const x of r) { const [, m, y] = x.data.split('/'); mes.set(`${y}-${m}`, red(Number(x.valor), 2)); }
  }
  const s = [...mes].filter((p) => p[0] <= hoy.slice(0, 7)).sort((a, b) => a[0].localeCompare(b[0]));
  if (s.length) (largo.series.BRA ??= {})[id] = { label, unidad, puntos: s, url: `https://www3.bcb.gov.br/sgspub/`, nota: `SGS ${cod}, último dato de cada mes.` };
})));

const n = Object.values(largo.series).reduce((s, x) => s + Object.keys(x).length, 0);
console.log(`FMI: ${cambios} series con cambios. Banco Mundial y BCB: ${n} series.`);
for (const f of fallas) console.error(`sin actualizar  ${f}`);
if (!VER) {
  if (cambios) { weo.consultado = hoy; writeFileSync(ruta('weo.json'), JSON.stringify(weo)); }
  if (n) writeFileSync(ruta('largo.json'), JSON.stringify(largo));
}
process.exit(fallas.length && !cambios && !n ? 1 : 0);
