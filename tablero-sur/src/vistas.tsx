// Las pestañas: las propias de cada país salen de su definición; Comparar, Análisis e Histórico son comunes.

import { useMemo, useState } from 'react';
import type { Iso, PaisDef, PestanaDef, RefPanel } from './tipos';
import type { ChartDef } from './catalogo';
import { ABRE } from './catalogo';
import { Grafico } from './spec';
import { COLOR, IND_WEO, ISOS, NOMBRE, SUDAMERICA, WEO, ind, weo, weoV } from './datos';
import { INFO, PanelEspecial } from './paneles';
import { Area, KpiRow, KpiTile, Lead, Panel, TabGrid } from './ui';
import { n } from './fmt';

export interface Ctx { iso: Iso; d: PaisDef; C: Record<string, ChartDef>; open: (id: string) => void }

export function P({ c, r, area }: { c: Ctx; r: RefPanel; area: string }) {
  const o = typeof r === 'string' ? { id: r } : r;
  const esp = o.id[0] === '@' ? INFO[o.id](c.iso, c.d) : null;
  const def = c.C[o.id];
  if (!esp && !def) return null;
  return (
    <Panel area={area} title={o.titulo ?? esp?.titulo ?? def.titulo} meta={o.meta ?? esp?.meta ?? def?.fecha} mh={o.mh} onTitle={def ? () => c.open(o.id) : undefined}>
      {esp ? <PanelEspecial id={o.id} iso={c.iso} d={c.d} /> : <div className="absolute inset-0"><Grafico s={def.spec} /></div>}
    </Panel>
  );
}

export function Pestana({ c, t }: { c: Ctx; t: PestanaDef }) {
  const ks = (t.kpis ?? []).map((id) => ind(c.iso, id)).filter((k): k is NonNullable<typeof k> => !!k);
  const w = t.areas[0].split(' ').length;
  const ancho = (x: string) => Array(w).fill(x).join(' ');
  return (
    <TabGrid areas={[ancho('lead'), ...(ks.length ? [ancho('kpis')] : []), ...t.areas]} cols={t.cols} rows={`auto ${ks.length ? 'auto ' : ''}${t.rows}`}>
      <Lead title={t.titulo}>{t.bajada}</Lead>
      {ks.length > 0 && <Area area="kpis"><KpiRow n={ks.length}>{ks.map((k) => {
        const abre = (ABRE[k.id] ?? [k.id]).find((x) => c.C[x]);
        return <KpiTile key={k.id} iso={c.iso} k={k} onOpen={abre ? () => c.open(abre) : undefined} spark={ks.length <= 7} />;
      })}</KpiRow></Area>}
      {Object.entries(t.paneles).map(([a, r]) => <P key={a} c={c} area={a} r={r} />)}
    </TabGrid>
  );
}

export function Comparar({ c }: { c: Ctx }) {
  const [id, setId] = useState('pib');
  const [anio, setAnio] = useState<number>(WEO.proy);
  const [larga, setLarga] = useState(false);
  const I = IND_WEO.find((i) => i.id === id)!;
  const def = c.C[`cmp_${id}${larga ? '_l' : ''}`];
  const anios = useMemo(() => [...new Set(SUDAMERICA.flatMap((p) => weo(p, id).filter((x) => x[0] >= 2015 && x[0] <= WEO.proy + 5).map((x) => x[0])))].sort(), [id]);
  const filas = SUDAMERICA.flatMap((p) => { const v = weoV(p, id, anio); return v == null ? [] : [{ label: NOMBRE[p], value: v, strong: p === c.iso, color: (ISOS as string[]).includes(p) ? COLOR[p as Iso] : 'var(--axis)' }]; }).sort((a, b) => (I.pol === 'up' ? b.value - a.value : a.value - b.value));
  const neg = filas.some((f) => f.value < 0);
  return (
    <TabGrid areas={['lead lead lead', 'a a b', 'c d e']} cols="minmax(0, 1.1fr) minmax(0, 1fr) minmax(0, 1fr)" rows="auto minmax(0, 1.15fr) minmax(0, 1fr)">
      <Lead title={c.d.comparar.titulo}>{c.d.comparar.bajada}</Lead>
      <Panel area="a" title={I.label} meta={def?.fecha} mh={320} onTitle={def ? () => c.open(def.id) : undefined}>
        <div className="absolute inset-0 flex flex-col gap-2">
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Indicador">{IND_WEO.map((i) => <button key={i.id} className="chip" aria-pressed={i.id === id} onClick={() => setId(i.id)}>{i.corto}</button>)}<span className="flex-1" /><button className="chip" aria-pressed={larga} onClick={() => setLarga((x) => !x)}>Desde 1980</button></div>
          <div className="relative flex-1 min-h-0">{def && <Grafico s={def.spec} />}</div>
        </div>
      </Panel>
      <Panel area="b" mh={300} title={`${I.corto} en Sudamérica`} meta={<label>año <select value={anio} onChange={(e) => setAnio(Number(e.target.value))} aria-label="Año" className="num" style={{ background: 'transparent', border: 0, borderBottom: '1px solid var(--axis)', color: 'var(--fg)', cursor: 'pointer' }}>{anios.map((a) => <option key={a} value={a}>{a}{a >= WEO.proy ? ' (proy.)' : ''}</option>)}</select></label>}>
        <div className="absolute inset-0"><Grafico s={{ t: 'ranking', mode: neg ? 'diverging' : 'share', polarity: neg ? I.pol : 'none', items: neg ? filas.map((f) => ({ ...f, color: undefined })) : filas, fmt: (v) => `${n(v, 1)}%` }} /></div>
      </Panel>
      <P c={c} area="c" r={{ id: 'cmp_panorama', mh: 280 }} />
      <P c={c} area="d" r={{ id: 'cmp_semaforo', meta: '1 frágil · 5 holgado', mh: 280 }} />
      <P c={c} area="e" r="cmp_riesgo" />
    </TabGrid>
  );
}

export function Analisis({ c }: { c: Ctx }) {
  return (
    <TabGrid areas={['lead lead lead', 'h p r', 'h i r', 'e e e']} cols="minmax(0, 1.05fr) minmax(0, 1fr) minmax(0, 1.1fr)" rows="auto minmax(0, 1fr) minmax(0, 1fr) auto">
      <Lead title={c.d.analisis.titulo}>{c.d.analisis.bajada}</Lead>
      <P c={c} area="h" r={{ id: 'trayectoria', mh: 380 }} />
      <P c={c} area="p" r={{ id: 'proy_pib', meta: 'punto 2026 · anillo 2027', mh: 220 }} />
      <P c={c} area="i" r={{ id: 'historia', meta: 'desvíos frente a 2015–2025', mh: 240 }} />
      <P c={c} area="r" r={{ id: '@riesgos', mh: 480 }} />
      <Area area="e"><div className="panel-h mb-3"><h2>{INFO['@escenarios'](c.iso, c.d).titulo}</h2><span className="meta">{INFO['@escenarios'](c.iso, c.d).meta}</span></div><PanelEspecial id="@escenarios" iso={c.iso} d={c.d} /></Area>
    </TabGrid>
  );
}

/** Títulos cortos para los paneles chicos. */
const TITULO: Record<string, string> = { convergencia: 'Ingreso, % del de EE. UU.', cmp_pobreza: 'Pobreza, US$ 8,30 por día', fiscal_largo: 'Resultado fiscal', deuda_larga: 'Deuda pública', tcr: 'Tipo de cambio real', ipc_largo: 'Inflación, escala log' };
export function Historico({ c }: { c: Ctx }) {
  const A = ['a', 'b', 'd', 'e', 'f', 'g', 'i', 'j', 'k'];
  return (
    <TabGrid areas={['lead lead lead lead', 'z a b d', 'r e f g', 'r i j k']} cols="minmax(0, 1.3fr) repeat(3, minmax(0, 1fr))" rows="auto minmax(0, 0.92fr) repeat(2, minmax(0, 1fr))" min={740}>
      <Lead title={c.d.historia.titulo}>{c.d.historia.bajada}</Lead>
      <P c={c} area="z" r={{ id: 'decadas', titulo: 'Década por década', meta: 'promedios, %', mh: 220 }} />
      <P c={c} area="r" r={{ id: 'radiografia', titulo: 'Año por año', meta: '% · * proyección', mh: 360 }} />
      {c.d.historico.slice(0, 9).map((id, i) => <P key={id} c={c} area={A[i]} r={{ id, mh: 220, titulo: TITULO[id] }} />)}
    </TabGrid>
  );
}
