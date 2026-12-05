import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';
import { viteSingleFile } from 'vite-plugin-singlefile';

// Genera un único HTML autocontenido (JS y CSS en línea) que se abre con doble clic,
// y además una PWA instalable (manifiesto + service worker) para la versión publicada.
export default defineConfig({
  base: './',
  plugins: [
    viteSingleFile(),
    VitePWA({
      registerType: 'prompt',          // avisa de la nueva versión en lugar de recargar a mitad de una práctica
      injectRegister: false,           // el registro lo hace src/pwa.js (solo en http/https)
      includeManifestIcons: false,     // los iconos ya entran por globPatterns (evita entradas duplicadas)
      manifest: {
        id: './',
        name: 'Simulador OTDR — EXFO MaxTester 700B',
        short_name: 'Simulador OTDR',
        description: 'Simulador didáctico del OTDR EXFO MaxTester 700B con práctica guiada.',
        lang: 'es',
        start_url: './',
        scope: './',
        display: 'standalone',
        orientation: 'landscape',
        background_color: '#1d2633',
        theme_color: '#f2b705',
        categories: ['education', 'utilities'],
        icons: [
          { src: 'pwa-64x64.png', sizes: '64x64', type: 'image/png' },
          { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
          { src: 'maskable-icon-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{html,js,css,png,svg,ico}'],   // el plugin añade él mismo manifest.webmanifest
        maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,   // el HTML único lleva todo el código en línea
        cleanupOutdatedCaches: true,
        navigateFallback: 'index.html',
        // Vite marca index.html como «ya versionado» (revision: null) y el plugin repite
        // los iconos: quita duplicados y calcula la revisión con el contenido real del archivo,
        // para que cada versión publicada actualice la caché.
        manifestTransforms: [(entries) => {
          const seen = new Map();
          for (const e of entries) {
            if (seen.has(e.url) && seen.get(e.url).revision) continue;
            const revision = e.revision || createHash('md5').update(readFileSync(`dist/${e.url}`)).digest('hex');
            seen.set(e.url, { ...e, revision });
          }
          return { manifest: [...seen.values()], warnings: [] };
        }],
      },
    }),
  ],
  build: { target: 'es2020', outDir: 'dist', emptyOutDir: true },
  test: { environment: 'node', include: ['tests/**/*.test.js'] },
});
