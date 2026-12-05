// Copia dist/index.html a la raíz como "Simulador OTDR.html" para abrirlo sin servidor.
import { copyFileSync } from 'node:fs';
copyFileSync('dist/index.html', 'Simulador OTDR.html');
console.log('→ Simulador OTDR.html actualizado');
