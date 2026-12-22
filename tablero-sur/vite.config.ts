import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Rutas relativas: el build funciona en la raíz de un dominio o en una subcarpeta.
export default defineConfig({ base: './', plugins: [react()], server: { port: 5190, host: true } });
