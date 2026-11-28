import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// TEAM 1 (UI) + TEAM 4 (deploy): Vite serves the frontend on localhost:5173.
// For serverless /api routes, use `npx vercel dev` (see README) or a deployed preview.
export default defineConfig({
  plugins: [react()],
  server: { port: 5173, strictPort: true },
});
