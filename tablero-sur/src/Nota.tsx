// Nota ejecutiva de una página, lista para imprimir o guardar en PDF.

import { useEffect } from 'react';
import type { Iso, PaisDef } from './tipos';
import { CORTO, DATOS, ind, semaforo, val, variacion } from './datos';
import { Escenarios, fecha } from './paneles';
import { fechaCorta, n } from './fmt';

const CIFRAS: Record<Iso, string[]> = {
  PRY: ['actividad', 'ipc', 'tasa_politica', 'dolar', 'resultado_fiscal', 'riesgo_pais'],
  ARG: ['pib_trim', 'ipc_mensual', 'ipc', 'reservas', 'resultado_primario', 'riesgo_pais'],
  BRA: ['pib_trim', 'ipc', 'tasa_politica', 'desempleo', 'deuda_publica', 'intereses'],
};
export function Nota({ iso, d, onClose }: { iso: Iso; d: PaisDef; onClose: () => void }) {
  useEffect(() => {
    document.documentElement.classList.add('nota-abierta');
    const on = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', on);
    return () => { document.documentElement.classList.remove('nota-abierta'); window.removeEventListener('keydown', on); };
  }, [onClose]);
  const D = DATOS[iso];
  const H = ({ children }: { children: string }) => <h3 className="m-0 mt-6 mb-2 pb-1 text-[13.5px] font-semibold" style={{ borderBottom: '1px solid var(--fg)' }}>{children}</h3>;
  return (
    <div className="nota fixed inset-0 z-50 overflow-y-auto" style={{ background: 'var(--bg)' }} role="dialog" aria-modal="true" aria-label={`Nota ejecutiva de ${d.nombre}`}>
      <article className="mx-auto px-6 py-8" style={{ maxWidth: 820 }}>
        <div className="flex justify-between gap-6 no-print mb-6"><button className="linkbtn" onClick={() => window.print()}>Imprimir o guardar PDF</button><button className="linkbtn" onClick={onClose}>Cerrar</button></div>
        <div className="subtle text-[12.5px]">Nota ejecutiva · {d.nombre} · {fechaCorta(D.corte)}</div>
        <h1 className="m-0 mt-1 text-[25px] font-semibold leading-tight" style={{ letterSpacing: '-0.015em', textWrap: 'balance' }}>{d.pestanas[0].titulo}</h1>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-6 gap-y-3 mt-6">
          {CIFRAS[iso].map((id) => ind(iso, id)).filter((k): k is NonNullable<typeof k> => !!k).map((k) => { const v = variacion(k.valor!, k.previo, k.unidad); return (
            <div key={k.id}><div className="muted text-[12px]">{CORTO[k.id]}</div><div className="num text-[20px] font-semibold leading-tight">{val(k.valor!, k.unidad)}{k.unidad.startsWith('%') ? '%' : ''}</div><div className="subtle num text-[12px]">{k.periodo}{v ? ` · ${v.txt}` : ''}</div></div>
          ); })}
        </div>
        <H>Cinco ideas</H>
        <ol className="m-0 pl-5 text-[14px] leading-relaxed" style={{ listStyle: 'decimal' }}>{d.puntos.map((p) => <li key={p} className="mb-1.5">{p}</li>)}</ol>
        <H>Semáforo macro</H>
        <div className="grid sm:grid-cols-2 gap-x-8 text-[13px]">{semaforo(iso).filter((x) => x.nota != null).map((x) => <div key={x.id} className="row" style={{ borderBottom: '1px solid var(--line)' }}><span>{x.dim} <span className="subtle num">{x.txt}</span></span><b className="num" style={{ color: x.nota! >= 4 ? 'var(--up)' : x.nota! <= 2 ? 'var(--dn)' : undefined }}>{n(x.nota, 0)}/5</b></div>)}</div>
        <H>Tres escenarios para 2027</H>
        <Escenarios d={d} />
        <H>Riesgos y oportunidades</H>
        <ul className="m-0 p-0 list-none text-[13px] leading-relaxed">{d.riesgos.map((r) => <li key={r.titulo} className="mb-1"><i className="dot mr-2" style={{ background: r.tipo === 'riesgo' ? 'var(--dn)' : 'var(--up)' }} /><b className="font-semibold">{r.titulo}.</b> {r.detalle}</li>)}</ul>
        <H>Próximas fechas</H>
        <ul className="m-0 p-0 list-none text-[13px] leading-relaxed">{D.agenda.slice(0, 6).map((e) => <li key={e.fecha + e.evento}><span className="subtle num inline-block" style={{ width: 92 }}>{fecha(e.fecha)}</span>{e.evento}</li>)}</ul>
        <p className="subtle text-[11.5px] mt-6">Las probabilidades son juicio del tablero, no una estimación estadística. Proyecciones: FMI (WEO, octubre de 2026) y fuentes nacionales citadas en cada gráfico.</p>
      </article>
    </div>
  );
}
