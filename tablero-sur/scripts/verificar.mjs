// Comprueba que el tablero sea coherente: paneles que existen, cifras con fuente y series que coinciden con sus indicadores.
// Uso: npm run verificar

import { build } from 'esbuild';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const raiz = new URL('..', import.meta.url).pathname;
const tmp = mkdtempSync(join(tmpdir(), 'sur-'));
const out = join(tmp, 'v.mjs');
await build({
  stdin: { contents: `export { catalogo, ABRE } from './src/catalogo'; export { PAISES } from './src/paises'; export { DATOS, ISOS, WEO, weo, semaforo } from './src/datos';`, resolveDir: raiz, loader: 'ts' },
  bundle: true, format: 'esm', platform: 'node', outfile: out, logLevel: 'silent', jsx: 'automatic',
  banner: { js: `import { createRequire } from 'node:module'; const require = createRequire(${JSON.stringify(join(raiz, 'package.json'))});` },
});
const { catalogo, ABRE, PAISES, DATOS, ISOS, WEO, weo, semaforo } = await import(pathToFileURL(out));

const fallas = [];
const avisos = [];
let hechas = 0;
const pide = (ok, msg) => { hechas++; if (!ok) fallas.push(msg); };
const ESPECIALES = ['@hitos', '@noticias', '@agenda', '@riesgos', '@escenarios', '@simulador'];
const anio = (p) => Number(String(p).slice(0, 4));
/** Series que terminan en el mismo período que su indicador y deben dar la misma cifra. */
const PARES = { ipc: 'ipc_interanual', ipc_mensual: 'ipc_mensual', actividad: 'actividad_mensual', pib_trim: 'pib_interanual', tasa_politica: 'tasa_mensual', riesgo_pais: 'riesgo_pais_mensual', reservas: 'reservas', saldo_comercial: 'saldo_comercial_anual', exportaciones: 'exportaciones', resultado_primario: 'resultado_primario', pobreza: 'pobreza_sem',
  deuda_publica: 'deuda_mensual', intereses: 'intereses_mensual', cuenta_corriente: 'cc_mensual', desempleo: 'desempleo_mensual' };

for (const iso of ISOS) {
  const d = PAISES[iso];
  const D = DATOS[iso];
  const lista = catalogo(iso, d);
  const ids = new Set(lista.map((c) => c.id));
  pide(ids.size === lista.length, `${iso}: hay gráficos con id repetido`);
  pide(lista.length >= 35, `${iso}: sólo ${lista.length} gráficos`);
  for (const c of lista) {
    pide(!!c.fuente && !!c.fecha && !!c.nota, `${iso}/${c.id}: falta fuente, fecha o nota`);
    const txt = JSON.stringify(c, (_k, v) => (typeof v === 'number' && !Number.isFinite(v) ? '¡NO FINITO!' : v));
    pide(!txt.includes('NO FINITO'), `${iso}/${c.id}: valor no finito`);
    pide(!/undefined|NaN/.test(`${c.titulo} ${c.nota} ${c.fecha}`), `${iso}/${c.id}: texto roto`);
  }
  for (const t of d.pestanas) {
    const areas = new Set(t.areas.join(' ').split(/\s+/));
    for (const a of areas) pide(a in t.paneles, `${iso}/${t.id}: el área ${a} no tiene panel`);
    for (const [a, r] of Object.entries(t.paneles)) {
      const id = typeof r === 'string' ? r : r.id;
      pide(areas.has(a), `${iso}/${t.id}: el panel ${a} no está en la rejilla`);
      pide(ids.has(id) || ESPECIALES.includes(id), `${iso}/${t.id}: no existe el gráfico ${id}`);
    }
    for (const k of t.kpis ?? []) {
      const x = D.indicadores.find((i) => i.id === k);
      pide(x && x.valor != null, `${iso}/${t.id}: el indicador ${k} no tiene valor`);
      if (!(ABRE[k] ?? [k]).some((c) => ids.has(c))) avisos.push(`${iso}: ${k} no abre ningún gráfico`);
    }
  }
  pide(d.historico.length === 9, `${iso}: Histórico necesita nueve gráficos`);
  for (const h of d.historico) pide(ids.has(h), `${iso}/histórico: no existe ${h}`);
  for (const l of Object.keys(d.lecturas)) if (!ids.has(l)) avisos.push(`${iso}: lectura sin gráfico (${l})`);
  pide(d.escenarios.reduce((s, e) => s + e.prob, 0) === 100, `${iso}: las probabilidades no suman 100`);

  for (const k of D.indicadores.filter((x) => x.valor != null)) pide(k.fuente && /^https:\/\//.test(k.url ?? '') && k.periodo, `${iso}/${k.id}: indicador sin fuente, enlace o período`);
  for (const [id, s] of Object.entries(D.series)) {
    pide(s.fuente && /^https:\/\//.test(s.url ?? ''), `${iso}/${id}: serie sin fuente o enlace`);
    const p = s.puntos.map((x) => x[0]);
    pide(p.every((x, i) => i === 0 || p[i - 1] < x), `${iso}/${id}: períodos desordenados o repetidos`);
    pide(s.puntos.every((x) => Number.isFinite(x[1])), `${iso}/${id}: valor no numérico`);
  }
  for (const [k, id] of Object.entries(PARES)) {
    const x = D.indicadores.find((i) => i.id === k && i.valor != null);
    const s = D.series[id];
    if (!x || !s) continue;
    const [p, v] = s.puntos[s.puntos.length - 1];
    pide(Math.abs(v - x.valor) <= Math.max(0.051, Math.abs(x.valor) * 0.0005), `${iso}: ${k} dice ${x.valor} (${x.periodo}) y su serie termina en ${v} (${p})`);
  }
  // La inflación de 12 meses tiene que salir de componer las mensuales.
  const men = new Map(D.series.ipc_mensual?.puntos ?? []);
  for (const [p, v] of D.series.ipc_interanual?.puntos ?? []) {
    const [a, m] = p.split('-').map(Number);
    const doce = Array.from({ length: 12 }, (_, i) => { const q = a * 12 + m - 1 - i; return men.get(`${Math.floor(q / 12)}-${String((q % 12) + 1).padStart(2, '0')}`); });
    if (doce.some((x) => x == null)) continue;
    const comp = (doce.reduce((s, x) => s * (1 + x / 100), 1) - 1) * 100;
    pide(Math.abs(comp - v) < 0.15 + v * 0.03, `${iso}: inflación ${p} = ${v}, pero las mensuales componen ${comp.toFixed(2)}`);
  }
  for (const id of ['pib', 'ipc_cierre', 'desempleo', 'fiscal', 'deuda', 'cuenta_corriente']) {
    const s = weo(iso, id).filter((p) => p[0] >= 2017);
    pide(s.length > 10 && s.every((p, i) => i === 0 || p[0] === s[i - 1][0] + 1), `${iso}/${id}: la serie del FMI tiene huecos`);
    pide(s.some((p) => p[0] === WEO.proy), `${iso}/${id}: el FMI no llega a ${WEO.proy}`);
  }
  pide(semaforo(iso).filter((x) => x.nota != null).length === 8, `${iso}: el semáforo no tiene ocho notas`);
  pide(D.hitos.every((h, i) => i === 0 || D.hitos[i - 1].fecha <= h.fecha), `${iso}: hitos desordenados`);
  pide(D.agenda.every((h) => anio(h.fecha) >= anio(D.corte)), `${iso}: agenda con fechas pasadas`);
  console.log(`${iso}: ${lista.length} gráficos, ${Object.keys(D.series).length} series nacionales, ${D.indicadores.filter((x) => x.valor != null).length} indicadores`);
}
rmSync(tmp, { recursive: true, force: true });
for (const a of avisos) console.log(`aviso  ${a}`);
for (const f of fallas) console.error(`FALLA  ${f}`);
console.log(`${hechas - fallas.length} de ${hechas} comprobaciones correctas`);
process.exit(fallas.length ? 1 : 0);
