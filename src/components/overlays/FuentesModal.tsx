import type { Fuente } from '../../types';
import { dia } from '../../charts/catalog';

const EST = { ok: ['var(--up)', 'al día'], live: ['var(--up)', 'en vivo'], lag: ['var(--fg-2)', 'con rezago'], cold: ['var(--axis-cur)', 'sin uso'], down: ['var(--dn)', 'caída'] } as const;

export function FuentesModal({ abierta, fuentes, origen, onClose }: { abierta: boolean; fuentes: Fuente[]; origen: string; onClose: () => void }) {
  if (!abierta) return null;
  return (
    <div className="overlay" onClick={onClose} role="dialog" aria-modal="true" aria-label="Fuentes">
      <div className="sheet fade" style={{ maxWidth: 680 }} onClick={(e) => e.stopPropagation()}>
        <div className="sheet-h">
          <div><h2 className="m-0 text-[20px] font-semibold">Fuentes</h2><p className="m-0 mt-1 text-[13px] muted">{origen}</p></div>
          <button className="linkbtn" onClick={onClose}>Cerrar <span className="kbd">esc</span></button>
        </div>
        <div className="sheet-b">
          <table className="tbl">
            <thead><tr><th>Fuente</th><th>Frecuencia</th><th>Último dato</th><th>Estado</th></tr></thead>
            <tbody>
              {fuentes.map((f) => (
                <tr key={f.id}><td>{f.nombre}</td><td>{f.periodicidad ?? 's/d'}</td><td>{f.ultimoDato ? dia(f.ultimoDato) : 's/d'}</td><td><i className="dot mr-1.5" style={{ background: EST[f.estado][0] }} />{EST[f.estado][1]}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
