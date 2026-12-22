// Paneles que no son un gráfico: hitos, noticias, agenda, riesgos, escenarios y el simulador de deuda.

import { useMemo, useState } from 'react';
import type { Iso, PaisDef } from './tipos';
import { DATOS, WEO, senda, weo, weoV } from './datos';
import { LineChart } from './viz/LineChart';
import { FitList } from './ui';
import { fechaCorta, n, sg } from './fmt';

const MES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const fecha = (f: string, corta = false) => (f.length === 10 ? fechaCorta(f, !corta) : f.length === 7 ? `${MES[Number(f.slice(5)) - 1]} ${f.slice(0, 4)}` : f);
const Enlace = ({ url, children }: { url?: string; children: React.ReactNode }) => (url ? <a href={url} target="_blank" rel="noreferrer" className="hover:underline underline-offset-4" style={{ color: 'inherit' }}>{children}</a> : <>{children}</>);

export interface PanelInfo { titulo: string; meta?: string }
export const INFO: Record<string, (iso: Iso, d: PaisDef) => PanelInfo> = {
  '@hitos': (iso) => ({ titulo: 'Hitos', meta: `${DATOS[iso].hitos.length} hechos` }),
  '@noticias': () => ({ titulo: 'Qué pasó', meta: 'diciembre de 2026' }),
  '@agenda': () => ({ titulo: 'Qué viene', meta: 'fechas confirmadas' }),
  '@riesgos': (_i, d) => ({ titulo: 'Riesgos y oportunidades', meta: `${d.riesgos.length} factores` }),
  '@escenarios': () => ({ titulo: 'Tres escenarios para 2027', meta: 'probabilidad: juicio del tablero' }),
  '@simulador': () => ({ titulo: 'Simulador de deuda pública', meta: 'mueve los supuestos · % del PIB' }),
};

function Hitos({ iso }: { iso: Iso }) {
  const h = useMemo(() => [...DATOS[iso].hitos].reverse(), [iso]);
  return <FitList items={h} rowH={52} render={(x) => (
    <div key={x.fecha + x.titulo} className="py-[7px] text-[13px] leading-snug" title={x.detalle}>
      <div className="subtle num text-[11.5px]">{fecha(x.fecha)}</div>
      <div><Enlace url={x.url}>{x.titulo}</Enlace></div>
    </div>
  )} />;
}
function Noticias({ iso }: { iso: Iso }) {
  const h = DATOS[iso].noticias;
  return <FitList items={h} rowH={44} render={(x) => (
    <div key={x.titular} className="py-[6px] text-[13px] leading-snug" title={x.resumen}>
      <Enlace url={x.url}>{x.titular}</Enlace> <span className="subtle num text-[11.5px] whitespace-nowrap">{x.fuente}, {fecha(x.fecha, true)}</span>
    </div>
  )} />;
}
function Agenda({ iso }: { iso: Iso }) {
  const hoy = new Date().toISOString();
  const h = DATOS[iso].agenda.filter((x) => x.fecha >= hoy.slice(0, x.fecha.length)); // lo vencido sale solo
  if (!h.length) return <div className="row subtle">Sin fechas confirmadas.</div>;
  return <FitList items={h} rowH={30} render={(x) => (
    <div key={x.fecha + x.evento} className="row" style={{ justifyContent: 'flex-start' }}>
      <span className="subtle num shrink-0" style={{ width: 62 }}>{x.fecha.length === 10 ? fecha(x.fecha, true) : fecha(x.fecha).replace(' 2027', '')}</span>
      <span className="min-w-0"><Enlace url={x.url}>{x.evento}</Enlace></span>
    </div>
  )} />;
}
const PESO = { alto: 3, medio: 2, bajo: 1 } as const;
function Riesgos({ d }: { d: PaisDef }) {
  const h = useMemo(() => [...d.riesgos].sort((a, b) => (a.tipo === b.tipo ? PESO[b.impacto] - PESO[a.impacto] : a.tipo === 'riesgo' ? -1 : 1)), [d]);
  return <FitList items={h} rowH={48} render={(r) => (
    <div key={r.titulo} className="py-[6px] text-[13px] leading-snug" title={r.detalle}>
      <div className="flex justify-between gap-3"><span><i className="dot mr-2" style={{ background: r.tipo === 'riesgo' ? 'var(--dn)' : 'var(--up)' }} /><span className="font-medium">{r.titulo}</span></span><span className="subtle shrink-0">{r.impacto}</span></div>
      <div className="muted text-[12.5px]">{r.detalle}</div>
    </div>
  )} />;
}
export function Escenarios({ d }: { d: PaisDef }) {
  return (
    <div className="grid gap-x-8 gap-y-4 sm:grid-cols-3">
      {d.escenarios.map((e) => (
        <div key={e.nombre} className="min-w-0">
          <div className="flex items-baseline justify-between gap-2"><span className="font-semibold text-[13.5px]">{e.nombre}</span><span className="num text-[18px] font-semibold">{e.prob}%</span></div>
          <div className="mt-1 mb-2" style={{ height: 3, background: 'var(--line)' }}><div style={{ height: 3, width: `${e.prob}%`, background: 'var(--fg)' }} /></div>
          <div className="num text-[12.5px]"><span className="subtle">PIB</span> {sg(e.pib2027, 1)}% <span className="subtle ml-2">Inflación</span> {n(e.ipc2027, 1)}%</div>
          <p className="m-0 mt-1 muted text-[12.5px] leading-snug">{e.relato}</p>
        </div>
      ))}
    </div>
  );
}

const Deslizador = ({ label, v, set, min, max, step }: { label: string; v: number; set: (v: number) => void; min: number; max: number; step: number }) => (
  <label className="block text-[12.5px]">
    <span className="flex justify-between gap-2"><span className="muted">{label}</span><b className="num font-semibold">{sg(v, 1)}%</b></span>
    <input type="range" className="w-full block" min={min} max={max} step={step} value={v} onChange={(e) => set(Number(e.target.value))} aria-label={label} />
  </label>
);
/** Trayectoria de la deuda a diez años con supuestos editables, sobre la historia del FMI o nacional. */
export function Simulador({ iso, d }: { iso: Iso; d: PaisDef }) {
  const S = d.deuda;
  const [r, setR] = useState(S.tasaReal);
  const [g, setG] = useState(S.crecimiento);
  const [pb, setPb] = useState(S.primario);
  const A = WEO.proy;
  const d0 = S.inicial ?? weoV(iso, 'deuda', A)!;
  const propia = S.inicial != null;
  const hist = propia ? DATOS[iso].series.deuda_publica.puntos.filter((p) => p[0].length === 4).map((p) => [Number(p[0]), p[1]] as [number, number]) : weo(iso, 'deuda').filter((p) => p[0] >= 2015 && p[0] < A);
  const base = senda(d0, S.tasaReal, S.crecimiento, S.primario, 10);
  const sim = senda(d0, r, g, pb, 10);
  const an = [...hist.map((p) => p[0]), ...sim.map((_, k) => A + k)];
  const cambio = r !== S.tasaReal || g !== S.crecimiento || pb !== S.primario;
  const pbEst = d0 * ((1 + r / 100) / (1 + g / 100) - 1);
  const fin = sim[10];
  return (
    <div className="absolute inset-0 flex flex-col gap-3 md:flex-row md:gap-8">
      <div className="flex flex-col gap-3 md:gap-1.5 md:w-[230px] shrink-0">
        <Deslizador label="Tasa real de la deuda" v={r} set={setR} min={-2} max={10} step={0.5} />
        <Deslizador label="Crecimiento del PIB" v={g} set={setG} min={-2} max={6} step={0.2} />
        <Deslizador label="Resultado primario, % PIB" v={pb} set={setPb} min={-5} max={5} step={0.1} />
        <p className="m-0 text-[12.5px] leading-snug" title={S.nota}>
          En {A + 10}, deuda de <b className="num">{n(fin, 0)}%</b>. Para que no suba, primario de <b className="num">{sg(pbEst, 1)}%</b> del PIB.{' '}
          {cambio && <button className="linkbtn" style={{ fontSize: 12.5 }} onClick={() => { setR(S.tasaReal); setG(S.crecimiento); setPb(S.primario); }}>Volver a la base</button>}
        </p>
      </div>
      <div className="relative flex-1 min-h-0 min-w-0">
        <LineChart labels={an.map(String)} shadeFrom={hist.length} fmt={(v) => `${n(v, 0)}%`} tickFmt={(v) => n(v, 0)} endLabels="all" zero
          series={[{ name: 'Con tus supuestos', values: [...hist.map((p) => p[1]), ...sim] }, ...(cambio ? [{ name: 'Base', dash: true, values: [...hist.map(() => null), ...base] }] : [])]} />
      </div>
    </div>
  );
}

export function PanelEspecial({ id, iso, d }: { id: string; iso: Iso; d: PaisDef }) {
  switch (id) {
    case '@hitos': return <Hitos iso={iso} />;
    case '@noticias': return <Noticias iso={iso} />;
    case '@agenda': return <Agenda iso={iso} />;
    case '@riesgos': return <Riesgos d={d} />;
    case '@escenarios': return <Escenarios d={d} />;
    case '@simulador': return <Simulador key={iso} iso={iso} d={d} />;
    default: return null;
  }
}
export { fecha };
