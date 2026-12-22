import { useEffect, useState } from 'react';
import { Area, FitList, Lead, Panel, Stat, StatRow, TabGrid, Vacio } from '../components/ui';
import { LineChart } from '../viz/LineChart';
import { HBars } from '../viz/BarChart';
import { LivePlayer } from '../components/LivePlayer';
import { api } from '../lib/api';
import { useView } from '../lib/useView';
import { socio } from '../data/m49';
import { dia, LATAM, NOMBRE_IND } from '../charts/catalog';
import { n, sg } from '../fmt';
import type { MediaChannel } from '../types';
import type { Nivel } from '../types-analisis';
import { ChartPanel, Lecturas, ListaAlertas, type TabProps } from './common';

const NIV: Record<Nivel, { c: string; t: string }> = { verde: { c: 'var(--up)', t: 'favorable' }, ambar: { c: 'var(--fg-2)', t: 'atención' }, rojo: { c: 'var(--dn)', t: 'riesgo' }, sd: { c: 'var(--axis)', t: 's/d' } };
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export function Resumen({ d, C, openChart, go }: TabProps) {
  const a = d.a;
  if (!a) return <Vacio>Cargando análisis…</Vacio>;
  const m = a.ciclo.mundo;
  const ind = (id: string) => a.condiciones.indicadores.find((i) => i.id === id);
  const t10 = ind('UST10Y');
  const vix = ind('VIX');
  const usd = ind('USD_BROAD');
  const brent = a.commodities.filas.find((c) => c.id === 'BRENT');
  const rojos = a.semaforo.filter((s) => s.nivel === 'rojo').length;
  return (
    <TabGrid areas={['l l l', 'k k k', 's c a', 's m a']} cols="0.95fr 1.5fr 0.95fr" rows="auto auto minmax(0, 1.35fr) minmax(0, 1fr)">
      <Lead area="l" title={a.tesis.titular} />
      <StatRow area="k" n={7}>
        <Stat label={`PIB mundial ${a.ciclo.anioBase}`} value={n(m.crecimiento, 1)} unit="%" sub={`${sg((m.crecimiento ?? 0) - (m.anterior ?? 0), 1)} pp en el año`} tone={(m.crecimiento ?? 0) < (m.anterior ?? 0) ? 'neg' : 'pos'} onClick={() => go('crecimiento')} />
        <Stat label="Inflación mundial" value={n(a.inflacion.mundo, 1)} unit="%" sub={`${sg((a.inflacion.mundo ?? 0) - (a.inflacion.mundoAnterior ?? 0), 1)} pp en el año`} tone={(a.inflacion.mundo ?? 0) > (a.inflacion.mundoAnterior ?? 0) ? 'neg' : 'pos'} onClick={() => go('tasas')} />
        {t10 && <Stat label="Tesoro 10 años" value={n(t10.valor, 2)} unit="%" sub={`percentil ${t10.percentil}`} tone={(t10.percentil ?? 0) > 75 ? 'neg' : 'neutral'} spark={t10.spark} onClick={() => openChart('curva')} />}
        {vix && <Stat label="VIX" value={n(vix.valor, 1)} sub={`${sg(vix.var1m, 1)} en el mes`} tone={(vix.percentil ?? 0) > 75 ? 'neg' : 'neutral'} spark={vix.spark} onClick={() => openChart('estres')} />}
        {usd && <Stat label="Dólar amplio" value={n(usd.valor, 1)} sub={`${sg(a.condiciones.usd3m, 1)}% en 3 m`} tone={(a.condiciones.usd3m ?? 0) > 2 ? 'neg' : 'neutral'} spark={usd.spark} onClick={() => openChart('monedas')} />}
        {brent && <Stat label="Brent" value={n(brent.valor, 1)} unit="US$" sub={`${sg(brent.var1a, 0)}% en el año`} spark={brent.spark} onClick={() => openChart('commodities')} />}
        <Stat label="Estrés financiero" value={a.condiciones.indice ?? 's/d'} unit="/ 100" sub={`condiciones ${a.condiciones.estado}`} tone={(a.condiciones.indice ?? 0) >= 60 ? 'neg' : 'neutral'} onClick={() => go('mercados')} />
      </StatRow>
      <Area area="s" className="flex flex-col gap-5">
      <Panel title="Semáforo global" meta={`${rojos} de ${a.semaforo.length} en riesgo`} className="flex-[1.35]" mh={340}>
        <FitList items={a.semaforo} rowH={30} render={(s) => (
          <div key={s.id} className="row" title={s.lectura}>
            <span><i className="dot mr-2" style={{ background: NIV[s.nivel].c }} />{s.dimension}</span><b className="num font-semibold shrink-0">{cap(s.valor.replace('10A', 'a 10 años').replace('3M', '3 meses'))}</b>
          </div>
        )} />
      </Panel>
      <Lecturas title="Lectura" items={a.tesis.puntos} className="flex-1" />
      </Area>
      <ChartPanel area="c" c={C.crec_trio} openChart={openChart} />
      <ChartPanel area="m" c={C.mercados_30d} openChart={openChart} />
      <Area area="a" className="flex flex-col gap-5">
        <Panel title="Alertas" meta={`${a.alertas.length} activas`} className="flex-1" mh={220}><ListaAlertas items={a.alertas} /></Panel>
        {d.agenda.length > 0 ? (
        <Panel title="Agenda" meta="próximas publicaciones" className="flex-1" mh={180}>
          <FitList items={d.agenda} rowH={30} render={(e) => <div key={e.fecha + e.titulo} className="row"><span className="k">{e.titulo}</span><span className="subtle num shrink-0">{dia(e.fecha).slice(0, -5)}</span></div>} />
        </Panel>
        ) : (
          <Lecturas title="Balance de riesgos" items={a.riesgos.map((r) => `${r.titulo}. ${r.evidencia}`)} className="flex-1" />
        )}
      </Area>
    </TabGrid>
  );
}

export function Crecimiento({ d, C, openChart }: TabProps) {
  const c = d.a?.ciclo;
  if (!c) return <Vacio>Cargando…</Vacio>;
  return (
    <TabGrid areas={['l l l', 'a a r', 'm s e']} cols="1.4fr 1.15fr 0.95fr" rows="auto minmax(0, 1fr) minmax(0, 1.05fr)">
      <Lead area="l" title={c.lecturas[0]}>{c.lecturas.slice(1).join(' ')}</Lead>
      <ChartPanel area="a" c={C.crec_trio} openChart={openChart} />
      <ChartPanel area="r" c={C.crec_regiones} openChart={openChart} />
      <ChartPanel area="m" c={C.crec_mapa} openChart={openChart} />
      <ChartPanel area="s" c={C.crec_inflacion} openChart={openChart} />
      <ChartPanel area="e" c={C.crec_extremos} openChart={openChart} />
    </TabGrid>
  );
}

export function Tasas({ d, C, openChart }: TabProps) {
  const a = d.a;
  if (!a) return <Vacio>Cargando…</Vacio>;
  const netas = a.monetario.difusion.slice(-3).reduce((s, m) => s + m.neto, 0);
  return (
    <TabGrid areas={['l l l', 'v t r', 'i d c']} cols="repeat(3, minmax(0, 1fr))" rows="auto minmax(0, 1.1fr) minmax(0, 1fr)">
      <Lead area="l" title={`La inflación mundial ${(a.inflacion.mundo ?? 0) > (a.inflacion.mundoAnterior ?? 0) ? 'repunta' : 'cede'} de ${n(a.inflacion.mundoAnterior, 1)}% a ${n(a.inflacion.mundo, 1)}% y los bancos centrales ${netas > 0 ? 'vuelven a subir tasas' : netas < 0 ? 'siguen recortando' : 'hacen pausa'}`}>{a.monetario.lecturas[0]}</Lead>
      <ChartPanel area="v" c={C.tasa_vs_inflacion} openChart={openChart} />
      <ChartPanel area="t" c={C.tasas_clave} openChart={openChart} />
      <ChartPanel area="r" c={C.tasa_real} openChart={openChart} />
      <ChartPanel area="i" c={C.inf_trio} openChart={openChart} />
      <ChartPanel area="d" c={C.difusion} openChart={openChart} />
      <ChartPanel area="c" c={C.inf_cambio} openChart={openChart} />
    </TabGrid>
  );
}

export function Mercados({ d, C, openChart }: TabProps) {
  const a = d.a;
  if (!a) return <Vacio>Cargando…</Vacio>;
  return (
    <TabGrid areas={['l l l', 'c e m', 'p q n']} cols="repeat(3, minmax(0, 1fr))" rows="auto minmax(0, 1fr) minmax(0, 1fr)">
      <Lead area="l" title={`Condiciones ${a.condiciones.estado}: el Tesoro a 10 años en ${n(a.condiciones.indicadores.find((i) => i.id === 'UST10Y')?.valor, 2)}% y el estrés financiero en ${a.condiciones.indice}/100`}>{a.condiciones.lecturas[2]} {a.commodities.lecturas[0]}</Lead>
      <ChartPanel area="c" c={C.curva} openChart={openChart} />
      <ChartPanel area="e" c={C.estres} openChart={openChart} mh={330} />
      <ChartPanel area="m" c={C.monedas} openChart={openChart} mh={380} />
      <ChartPanel area="p" c={C.commodities} openChart={openChart} />
      <ChartPanel area="q" c={C.carry} openChart={openChart} />
      <ChartPanel area="n" c={C.pendiente} openChart={openChart} />
    </TabGrid>
  );
}

export function Deuda({ d, C, openChart }: TabProps) {
  const a = d.a;
  if (!a) return <Vacio>Cargando…</Vacio>;
  return (
    <TabGrid areas={['l l', 'd t', 'v s']} cols="1fr 1fr" rows="auto minmax(0, 1fr) minmax(0, 1.05fr)">
      <Lead area="l" title={a.deuda.lecturas[0]}>{a.deuda.lecturas[1]}</Lead>
      <ChartPanel area="d" c={C.deuda_trio} openChart={openChart} />
      <ChartPanel area="t" c={C.deuda_trayectoria} openChart={openChart} mh={340} />
      <ChartPanel area="v" c={C.vulnerabilidad} openChart={openChart} mh={340} />
      <ChartPanel area="s" c={C.dinamica} openChart={openChart} />
    </TabGrid>
  );
}

export function Comercio({ d, C, openChart }: TabProps) {
  const [iso, setIso] = useState('CHN');
  const f = d.comercio.find((c) => c.iso3 === iso) ?? d.comercio[0];
  const a = d.a;
  if (!a) return <Vacio>Cargando…</Vacio>;
  return (
    <TabGrid areas={['l l l', 'g g s', 'c c b']} cols="1fr 1fr 1fr" rows="auto minmax(0, 1.2fr) minmax(0, 1fr)">
      <Lead area="l" title={a.externo.lecturas[0]}>{a.externo.lecturas[1]}</Lead>
      <ChartPanel area="g" c={C.gemelos} openChart={openChart} mh={380} />
      <Panel area="s" title="Destinos de exportación" mh={300} meta={
        <select value={f?.iso3 ?? ''} onChange={(e) => setIso(e.target.value)} aria-label="País" style={{ background: 'var(--bg)', border: 0, borderBottom: '1px solid var(--axis)', color: 'var(--fg)' }}>
          {d.comercio.map((c) => <option key={c.iso3} value={c.iso3}>{c.pais}</option>)}
        </select>}>
        {f ? <HBars items={f.sociosTop.filter((s) => s.flujo === 'X').map((s) => ({ label: socio(s.nombre), value: s.share }))} fmt={(v) => `${n(v, 1)}%`} /> : <Vacio>s/d</Vacio>}
      </Panel>
      <ChartPanel area="b" c={C.balanza} openChart={openChart} mh={320} />
      <ChartPanel area="c" c={C.cuenta_corriente} openChart={openChart} mh={320} />
    </TabGrid>
  );
}

export function Latam({ d, C, openChart, verPais }: TabProps) {
  const a = d.a;
  if (!a) return <Vacio>Cargando…</Vacio>;
  const w = a.ciclo.agregados.find((g) => g.codigo === 'WE')?.serie.find((p) => p.anio === a.ciclo.anioBase);
  const bra = a.vulnerabilidad.filas.filter((f) => LATAM.includes(f.iso3));
  return (
    <TabGrid areas={['l l', 'h g', 'i m']} cols="1.15fr 1fr" rows="auto minmax(0, 1.1fr) minmax(0, 1fr)">
      <Lead area="l" title={`América Latina crece ${n(w?.crecimiento, 1)}% en ${a.ciclo.anioBase}, por debajo del ${n(a.ciclo.mundo.crecimiento, 1)}% del mundo`}>
        {bra.length > 0 && <>Más vulnerables en la región: {bra.slice(0, 3).map((f, i) => <span key={f.iso3}>{i ? ', ' : ''}<button className="linkbtn" onClick={() => verPais(f.iso3)}>{f.pais}</button> ({f.score})</span>)}.</>}
      </Lead>
      <ChartPanel area="h" c={C.latam_calor} openChart={openChart} mh={320} />
      <ChartPanel area="g" c={C.latam_mapa_fiscal} openChart={openChart} />
      <ChartPanel area="i" c={C.latam_vs_mundo} openChart={openChart} />
      <ChartPanel area="m" c={C.latam_inflacion} openChart={openChart} mh={300} />
    </TabGrid>
  );
}

const ORDEN = ['gdp_growth', 'cpi_yoy', 'debt_gdp', 'fiscal_balance', 'current_account', 'unemployment'];
export function Paises({ d, pais, verPais }: TabProps) {
  const { data, estado } = useView((s) => api.historico(pais, s), [pais]);
  const mundo = d.agregados.find((g) => g.codigo === 'WEOWORLD')?.indicadores;
  const lista = [...d.paises].sort((a, b) => a.nombreEs.localeCompare(b.nombreEs, 'es'));
  const deuda = d.a?.deuda.filas.find((f) => f.iso3 === pais);
  const vul = d.a?.vulnerabilidad.filas.find((f) => f.iso3 === pais);
  const val = (cod: string, y: number) => data?.indicadores.find((i) => i.codigo === cod)?.serie.find((p) => p.anio === y)?.valor;
  const y0 = data?.anioBase ?? 2026;
  const g = val('gdp_growth', y0);
  const inf = val('cpi_yoy', y0);
  return (
    <TabGrid areas={['l l l', 'a b c', 'd e f']} cols="repeat(3, minmax(0, 1fr))" rows="auto minmax(0, 1fr) minmax(0, 1fr)">
      <Area area="l" className="flex items-end justify-between gap-6 flex-wrap lg:flex-nowrap">
        <div className="lead min-w-0 flex-1">
          <h2>{data?.pais ?? '…'}: crece {n(g, 1)}% con inflación de {n(inf, 1)}% en {y0}</h2>
          <p>
            {deuda?.deuda != null && <>Deuda de {n(deuda.deuda, 0)}% del PIB, {deuda.trayectoria} hacia {deuda.horizonte}. </>}
            {vul && <>Vulnerabilidad {vul.score}/100{vul.principales.length ? `, por ${vul.principales.slice(0, 2).join(' y ').replace('Δ deuda', 'deuda').toLowerCase()}` : ''}. </>}
            Gris: promedio mundial.
          </p>
        </div>
        <select value={pais} onChange={(e) => verPais(e.target.value)} aria-label="Elegir país" className="text-[14px] shrink-0" style={{ background: 'var(--bg)', border: 0, borderBottom: '1px solid var(--fg)', padding: '4px 0', color: 'var(--fg)' }}>
          {lista.map((p) => <option key={p.iso3} value={p.iso3}>{p.nombreEs}</option>)}
        </select>
      </Area>
      {ORDEN.map((cod, i) => {
        const s = data?.indicadores.find((x) => x.codigo === cod);
        const w = mundo?.[cod];
        const conMundo = !!w?.length && !['fiscal_balance', 'current_account'].includes(cod) && !(cod === 'cpi_yoy' && Math.max(...(s?.serie.map((p) => p.valor) ?? [0])) > 60);
        const last = s?.serie.find((p) => p.anio === y0);
        return (
          <Panel key={cod} area={'abcdef'[i]} title={s?.nombre.replace(/ \(.*\)/, '') ?? NOMBRE_IND[cod]} meta={last ? `${y0}: ${n(last.valor, 1)}%` : ''}>
            {s && s.serie.length > 1 ? (
              <LineChart labels={s.serie.map((p) => String(p.anio))} fmt={(v) => `${n(v, 1)}%`} tickFmt={(v) => n(v, 0)} shadeFrom={s.serie.findIndex((p) => p.anio >= y0)}
                zero={['fiscal_balance', 'current_account', 'gdp_growth'].includes(cod)}
                series={[{ name: data!.pais, values: s.serie.map((p) => p.valor) }, ...(conMundo ? [{ name: 'Mundo', values: s.serie.map((p) => w!.find((q) => q.anio === p.anio)?.valor ?? null), color: 'var(--axis-cur)' }] : [])]} />
            ) : <Vacio>{estado === 'loading' ? 'Cargando…' : 'Sin datos del FMI'}</Vacio>}
          </Panel>
        );
      })}
    </TabGrid>
  );
}

export function Geopolitica({ d, C, openChart }: TabProps) {
  const [canales, setCanales] = useState<MediaChannel[]>([]);
  const [sel, setSel] = useState('');
  useEffect(() => {
    fetch('/channels.json').then((r) => r.json()).then((j) => setCanales(j.channels)).catch(() => setCanales([]));
  }, []);
  const ch = canales.find((c) => c.id === sel) ?? canales[0];
  const peor = [...d.conflictos].filter((c) => c.tono != null).sort((x, z) => x.tono! - z.tono!)[0];
  return (
    <TabGrid areas={['l l', 't v', 'r v']} cols="1fr 1.5fr" rows="auto minmax(0, 0.45fr) minmax(0, 1fr)">
      <Lead area="l" title={peor ? `Primer riesgo del balance: ${(d.a?.riesgos[0]?.titulo ?? 's/d').toLowerCase()}. La cobertura más tensa es la de ${peor.pais} (${n(peor.tono, 1)})` : 'Sin cobertura cargada'}>GDELT entregó tono para {d.conflictos.length} países en este corte. Mide cómo se cuenta, no lo que ocurre, y pesa más donde hay más prensa en inglés.</Lead>
      <ChartPanel area="t" c={C.geo_tono} openChart={openChart} />
      <Lecturas area="r" title="Balance de riesgos" items={(d.a?.riesgos ?? []).map((r) => `${r.sesgo === 'bajista' ? '↓' : '↑'} ${r.titulo}. ${r.evidencia}`)} />
      <Panel area="v" title="En vivo" mh={320} meta={<span className="seg">{canales.map((c) => <button key={c.id} aria-pressed={c.id === ch?.id} onClick={() => setSel(c.id)}>{c.nombre.replace(' Television', '').replace(' English', '')}</button>)}</span>}>
        {ch && <LivePlayer channelId={ch.channelId} titulo={ch.nombre} />}
      </Panel>
    </TabGrid>
  );
}
