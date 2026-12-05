import { defineConfig, minimal2023Preset } from '@vite-pwa/assets-generator/config';

// Genera los iconos de la PWA a partir de public/favicon.svg (npx pwa-assets-generator)
export default defineConfig({
  preset: { ...minimal2023Preset, maskable: { ...minimal2023Preset.maskable, resizeOptions: { background: '#f2b705' } }, apple: { ...minimal2023Preset.apple, resizeOptions: { background: '#f2b705' } } },
  images: ['public/favicon.svg'],
});
