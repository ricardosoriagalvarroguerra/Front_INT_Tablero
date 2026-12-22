import type { RefObject } from 'react';
import type { Theme } from '../types';

interface HeaderProps {
  theme: Theme;
  toggleTheme: () => void;
  corte: string;
  enVivo: boolean;
  cargando: boolean;
  query: string;
  setQuery: (q: string) => void;
  searchRef: RefObject<HTMLInputElement>;
  onNota: () => void;
  onFuentes: () => void;
  onRefresh: () => void;
}

export function Header({ theme, toggleTheme, corte, enVivo, cargando, query, setQuery, searchRef, onNota, onFuentes, onRefresh }: HeaderProps) {
  return (
    <header className="top">
      <div className="brand">
        <h1>Tablero INT</h1>
        <p>
          Economía internacional · datos al <b>{corte}</b> ·{' '}
          <button className="linkbtn" style={{ fontSize: 12 }} onClick={onFuentes} title="Estado de las fuentes">
            <i className="dot" style={{ background: enVivo ? 'var(--up)' : 'var(--axis-cur)', marginRight: 5, marginTop: -2 }} />
            {cargando ? 'conectando…' : enVivo ? 'datos en vivo' : 'datos guardados'}
          </button>
        </p>
      </div>
      <div className="flex-1" />
      <label className="search" title="Buscar en la biblioteca de gráficos [/]">
        <svg width="13" height="13" viewBox="0 0 16 16" aria-hidden style={{ color: 'var(--fg-3)' }}>
          <circle cx="7" cy="7" r="5" fill="none" stroke="currentColor" strokeWidth="1.5" />
          <line x1="11" y1="11" x2="15" y2="15" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
        <input ref={searchRef} value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Buscar gráfico…" aria-label="Buscar gráficos" />
        <span className="kbd">/</span>
      </label>
      <nav className="flex items-center gap-4" aria-label="Acciones">
        <button className="linkbtn" onClick={onNota} title="Nota ejecutiva imprimible [N]">Nota</button>
        <button className="linkbtn" onClick={onRefresh} title="Volver a cargar los datos [R]">Actualizar</button>
        <button className="linkbtn" onClick={toggleTheme} title="Modo claro u oscuro [D]">{theme === 'dark' ? 'Claro' : 'Oscuro'}</button>
      </nav>
    </header>
  );
}
