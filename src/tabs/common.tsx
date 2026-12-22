import type { ReactNode } from 'react';
import type { ChartDef, TabId } from '../charts/catalog';
import type { Datos } from '../lib/useDatos';
import type { Alerta } from '../types-analisis';
import { FitList, Panel } from '../components/ui';

export interface TabProps {
  d: Datos;
  C: Record<string, ChartDef | undefined>;
  openChart: (id: string) => void;
  go: (t: TabId) => void;
  pais: string;
  verPais: (iso3: string) => void;
}

/** Panel que dibuja un gráfico del catálogo; el título lo amplía. */
export function ChartPanel({ c, area, openChart, meta, mh, foot }: { c?: ChartDef; area: string; openChart: (id: string) => void; meta?: ReactNode; mh?: number; foot?: ReactNode }) {
  if (!c) return <Panel area={area} title="Sin datos" mh={mh}><span className="subtle text-[13px]">s/d</span></Panel>;
  return <Panel area={area} title={c.title} meta={meta ?? c.asof} onTitle={() => openChart(c.id)} mh={mh} foot={foot}>{c.render()}</Panel>;
}

export function Lecturas({ items, area, title = 'Lectura', className }: { items: string[]; area?: string; title?: string; className?: string }) {
  return (
    <Panel area={area} title={title} className={className}>
      <FitList items={items} rowH={58} render={(t) => <p key={t} className="read m-0 py-2">{t}</p>} />
    </Panel>
  );
}

export const SEV = { alta: 'var(--dn)', media: 'var(--fg-2)', info: 'var(--axis-cur)' } as const;
export function ListaAlertas({ items }: { items: Alerta[] }) {
  return (
    <FitList items={items} rowH={30} empty={<div className="row subtle">Sin alertas activas</div>}
      render={(a) => <div key={a.id} className="row" title={a.detalle}><span className="k"><i className="dot mr-2" style={{ background: SEV[a.nivel] }} />{a.titulo}</span></div>} />
  );
}
