import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

// Un despliegue por país: VITE_PAIS=PRY | ARG | BRA. Sin ella, los tres juntos (modo de trabajo).
const PAIS: Record<string, string> = { PRY: 'Paraguay', ARG: 'Argentina', BRA: 'Brasil' };

export default defineConfig(({ mode }) => {
  const iso = loadEnv(mode, '.', 'VITE_').VITE_PAIS;
  // Un código mal escrito debe frenar el despliegue, no publicar el tablero equivocado.
  if (iso && !PAIS[iso]) throw new Error(`VITE_PAIS="${iso}" no es válido: usa PRY, ARG o BRA.`);
  const titulo = iso ? `Tablero ${iso} · Economía de ${PAIS[iso]}` : 'Tableros PRY, ARG y BRA';
  return {
    // Rutas relativas: el build funciona en la raíz de un dominio o en una subcarpeta.
    base: './',
    plugins: [react(), { name: 'titulo', transformIndexHtml: (html) => html.replace(/<title>.*<\/title>/, `<title>${titulo}</title>`) }],
    server: { port: 5190, host: true },
  };
});
