import { useEffect, useRef } from 'react';

export interface TabDef {
  id: string;
  label: string;
}

/** Pestañas del sistema de diseño: texto gris, la activa en tinta con subrayado de 2px. */
export function Tabs({ tabs, active, onChange, sepBefore }: { tabs: TabDef[]; active: string; onChange: (id: string) => void; sepBefore?: string }) {
  // En el móvil la fila se desplaza en horizontal: la pestaña activa siempre queda a la vista.
  const fila = useRef<HTMLDivElement>(null);
  useEffect(() => { fila.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest', inline: 'center' }); }, [active]);
  return (
    <div ref={fila} className="tabs" role="tablist" aria-label="Secciones del tablero">
      {tabs.map((t, i) => (
        <span key={t.id} className="contents">
          {sepBefore === t.id && <span className="sep" aria-hidden />}
          <button role="tab" aria-selected={active === t.id} tabIndex={active === t.id ? 0 : -1} onClick={() => onChange(t.id)} title={i < 9 ? `${t.label} [${i + 1}]` : t.label}>
            {t.label}
          </button>
        </span>
      ))}
    </div>
  );
}
