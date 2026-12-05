// Copia dist/index.html a la raíz como "Simulador OTDR.html" para abrirlo sin servidor.
// Esa copia no lleva las etiquetas de la PWA (manifiesto e iconos), que en file:// no existen.
import { readFileSync, writeFileSync } from 'node:fs';
const html = readFileSync('dist/index.html', 'utf8')
  .replace(/<link rel="manifest"[^>]*>/g, '')
  .replace(/<link rel="(?:icon|apple-touch-icon)"[^>]*>/g, '');
writeFileSync('Simulador OTDR.html', html);
console.log('→ Simulador OTDR.html actualizado');
