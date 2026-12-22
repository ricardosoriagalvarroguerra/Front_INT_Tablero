// De dónde sale cada cifra, y qué no se pudo confirmar.

import type { Iso, PaisDef } from './tipos';
import { CORTO, DATOS, WEO, val } from './datos';
import { Hoja } from './ui';

export function Fuentes({ iso, d, onClose }: { iso: Iso; d: PaisDef; onClose: () => void }) {
  const D = DATOS[iso];
  return (
    <Hoja titulo={`Fuentes y límites · ${d.nombre}`} sub="Cada cifra lleva su período y su fuente. Donde no hay dato confirmado, no hay cifra." onClose={onClose} ancho={900}>
      <p className="m-0 text-[13px] leading-relaxed">Las series anuales comparables son del <a className="linkbtn" href={WEO.url} target="_blank" rel="noreferrer">{WEO.fuente}</a>. La coyuntura se tomó de resúmenes de búsqueda de organismos oficiales y prensa económica: el enlace lleva a la publicación, y conviene abrirla antes de citar la cifra.</p>
      <div className="overflow-x-auto mt-4"><table className="tbl"><thead><tr><th>Indicador</th><th>Valor</th><th>Período</th><th style={{ textAlign: 'left', paddingLeft: 28 }}>Fuente</th></tr></thead>
        <tbody>{D.indicadores.filter((k) => k.valor != null).map((k) => <tr key={k.id}><td title={k.nota}>{CORTO[k.id] ?? k.label}</td><td>{val(k.valor!, k.unidad)}{k.unidad.startsWith('%') ? '%' : ''}</td><td>{k.periodo}</td><td style={{ textAlign: 'left', paddingLeft: 28 }}><a className="linkbtn" style={{ fontSize: 12.5, display: 'inline-block', maxWidth: 330, overflow: 'hidden', textOverflow: 'ellipsis', verticalAlign: 'bottom' }} href={k.url} target="_blank" rel="noreferrer">{k.fuente}</a></td></tr>)}</tbody></table></div>
      {!!D.dudas?.length && <><div className="label mt-5 mb-2">Lo que no se pudo confirmar</div><ul className="m-0 pl-5 text-[13px] leading-relaxed muted" style={{ listStyle: 'disc' }}>{D.dudas.map((x) => <li key={x} className="mb-1">{x}</li>)}</ul></>}
    </Hoja>
  );
}
