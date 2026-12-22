export type Iso = 'PRY' | 'ARG' | 'BRA';
export type Pol = 'up' | 'down' | 'none';

export interface Indicador {
  id: string; label: string; valor: number | null; unidad: string; fecha: string; periodo: string;
  previo?: number | null; previoPeriodo?: string; fuente: string; url: string; nota?: string;
}
export interface Serie {
  label: string; unidad: string; frecuencia: string; puntos: [string, number][]; fuente: string; url: string; nota?: string;
}
export interface Proyeccion { fuente: string; nota?: string; pib2026: number | null; pib2027: number | null; ipc2026: number | null; ipc2027: number | null; fecha?: string; url?: string }
export interface Hito { fecha: string; titulo: string; detalle?: string; url?: string }
export interface Noticia { fecha: string; fuente: string; titular: string; resumen?: string; url?: string }
export interface Evento { fecha: string; evento: string; url?: string }
export interface Calificacion { agencia: string; nota: string; perspectiva?: string | null; desde?: string | null; url?: string }

export interface PaisDatos {
  iso: Iso; corte: string;
  indicadores: Indicador[];
  series: Record<string, Serie>;
  exportaciones?: { anio: number; total_musd: number | null; productos: { nombre: string; musd?: number | null; pct: number | null }[]; destinos: { nombre: string; pct: number }[]; fuente: string; url: string; nota?: string };
  calificaciones: Calificacion[];
  calificaciones_hist: Record<string, [string, string][]>;
  proyecciones: Proyeccion[];
  hitos: Hito[];
  noticias: Noticia[];
  agenda: Evento[];
  focus?: { fecha: string; url: string; filas: Record<string, string | number | null>[] };
  dudas?: string[];
  ueno?: { fecha: string; fuente: string; url: string; obligaciones: number; activos: number; deficit: number; transferido: number; deficit_usd: number; garantia_usd: number };
  vencimientos_2027?: { total_musd: number; alcance: string; url: string; por_mes: { mes: string; musd: number; detalle: string }[] };
}

/** Lectura propia del tablero: fechada y separada del dato. */
export interface Riesgo { tipo: 'riesgo' | 'oportunidad'; titulo: string; detalle: string; impacto: 'alto' | 'medio' | 'bajo' }
export interface Escenario { nombre: string; prob: number; pib2027: number; ipc2027: number; relato: string }

export type RefPanel = string | { id: string; titulo?: string; meta?: string; mh?: number };
export interface PestanaDef {
  id: string; label: string;
  /** Conclusión en una frase y su sustento. */
  titulo: string; bajada: string;
  kpis?: string[];
  areas: string[]; cols: string; rows?: string;
  paneles: Record<string, RefPanel>;
}
export interface PaisDef {
  iso: Iso; nombre: string; gentilicio: string;
  pestanas: PestanaDef[];
  puntos: string[];
  riesgos: Riesgo[];
  escenarios: Escenario[];
  /** Titular de las pestañas comunes. */
  comparar: { titulo: string; bajada: string };
  analisis: { titulo: string; bajada: string };
  historia: { titulo: string; bajada: string };
  /** Meta de inflación: centro y banda (si existe). */
  meta?: { centro: number; piso: number; techo: number; label: string };
  /** Punto de partida del simulador de deuda (supuestos editables). */
  deuda: { inicial?: number; tasaReal: number; crecimiento: number; primario: number; nota: string };
  /** Lectura por gráfico, visible al ampliarlo. */
  lecturas: Record<string, string>;
  /** Series propias en la pestaña Histórico, además de las del FMI. */
  historico: string[];
}
