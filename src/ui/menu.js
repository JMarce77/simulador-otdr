import { DEVICE, PULSE_ITEMS, RANGE_ITEMS } from '../core/constants.js';
import { $, $$ } from '../core/util.js';
import { dlgConfigTest } from '../dialogs/configTest.js';
import { askBox, msgBox, openDialog } from '../dialogs/dialog.js';
import { dlgIdent } from '../dialogs/ident.js';
import { dlgPrefs } from '../dialogs/prefs.js';
import { generateReport } from '../dialogs/report.js';
import { S } from '../state.js';
import { closeMeasurement, deserializeMeas, dlgOpen, exportJSON, importJSON, proposedName, saveMeasurement, serializeMeas } from '../storage/files.js';
import { confirmUnsaved, cycleTrace, stopAverage, stopRT } from './acquisition.js';
import { drawAll, refreshAll, setLed } from './graph.js';
import { toast } from './ui.js';

/* =====================================================================
   MENÚ PRINCIPAL, SUBMENÚS Y BOTONES DE LA BARRA AZUL
   ===================================================================== */
export function closeSubmenu() { $('#submenu').classList.remove('open'); }
function openSubmenu(anchor, items) {
  const sm = $('#submenu'); sm.innerHTML = '';
  items.forEach(it => { const b = document.createElement('button'); b.textContent = it.label; b.disabled = !!it.disabled; b.addEventListener('click', () => { closeSubmenu(); it.fn(); }); sm.appendChild(b); });
  const lcd = $('#lcd').getBoundingClientRect(); const r = anchor.getBoundingClientRect(); const sc = lcd.width / 980;
  sm.style.right = '196px';
  sm.style.top = Math.min((r.top - lcd.top) / sc, 588 - items.length * 37 - 4) + 'px';
  sm.classList.add('open');
}
document.addEventListener('pointerdown', (e) => { if (!e.target.closest('#submenu') && !e.target.closest('.menu-item-3d')) closeSubmenu(); });
$$('.menu-item-3d').forEach(btn => btn.addEventListener('click', () => {
  $$('.menu-item-3d').forEach(b => b.classList.remove('focused-item')); btn.classList.add('focused-item');
  const k = btn.dataset.menu; closeSubmenu();
  if (k === 'Archivo') openSubmenu(btn, [
    { label: 'Abrir...', fn: () => dlgOpen(false) },
    { label: 'Guardar', fn: () => saveMeasurement(false), disabled: !S.meas },
    { label: 'Guardar como...', fn: () => saveMeasurement(false, true), disabled: !S.meas },
    { label: 'Informe...', fn: () => generateReport(false), disabled: !S.meas },
    { label: 'Exportar JSON...', fn: exportJSON, disabled: !S.meas || S.meas.rt },
    { label: 'Importar JSON...', fn: importJSON },
    { label: 'Cerrar medición', fn: closeMeasurement, disabled: !S.meas },
  ]);
  else if (k === 'Referencia') {
    if (!S.prefs.allowRef) return msgBox('Para utilizar trazas de referencia, active la casilla <b>Permitir utilizar mediciones de referencia</b> en <b>Pref. usuario... &gt; General</b>.', 'Referencia');
    openSubmenu(btn, [
      { label: 'Establecer como ref.', disabled: !S.meas || S.meas.rt, fn: () => { S.ref = deserializeMeas(serializeMeas(S.meas)); S.ref.name = S.meas.name || proposedName(); toast('Medición actual establecida como referencia'); drawAll(); } },
      { label: 'Abrir referencia...', fn: () => dlgOpen(true) },
      { label: 'Cerrar referencia', disabled: !S.ref, fn: () => { S.ref = null; if (S.cur.src === 'ref') S.cur = { src: 'main', wl: S.selWl }; toast('Referencia cerrada'); drawAll(); } },
    ]);
  }
  else if (k === 'Identificacion') dlgIdent();
  else if (k === 'ConfigPrueba') dlgConfigTest();
  else if (k === 'PrefUsuario') dlgPrefs();
}));
$$('.square-btn-3d').forEach(btn => btn.addEventListener('click', () => {
  const a = btn.dataset.action;
  if (a === 'Abrir') dlgOpen(false);
  else if (a === 'Guardar') saveMeasurement(false);
  else if (a === 'Informe') generateReport(false);
  else if (a === 'Ant.') cycleTrace(-1);
  else if (a === 'Sig.') cycleTrace(1);
  else if (a === 'Todas') { S.showAll = !S.showAll; btn.classList.toggle('active-amber', S.showAll); S.view = S.view; drawAll(); toast(S.showAll ? 'Todas las trazas' : 'Solo la traza actual'); }
}));

/* ---------------- i, ?, ✕ ---------------- */
async function dlgInfo() {
  const rows = [['Plataforma', DEVICE.platform], ['Módulo', DEVICE.model + ' (OTDR)'], ['Número de serie', DEVICE.serial], ['Fecha de calibración', DEVICE.calib], ['Versión de software', DEVICE.version],
    ['Puerto SM', '1310 / 1550 nm — monomodo'], ['Puerto SM Live', '1625 nm — monomodo activo (filtrado)'], ['Opción Fuente (SRC)', 'Instalada'], ['Opción Tiempo Real (RT)', 'Instalada'],
    ['Alcances', RANGE_ITEMS.map(r => r.label).join(', ') + ' km'], ['Pulsos', PULSE_ITEMS.map(p => p.label).join(', ')]];
  await openDialog({ title: 'Acerca de OTDR', width: 560, html: `<div class="form-grid">${rows.map(([k, v]) => `<label>${k}</label><span style="font-size:12.5px">${v}</span>`).join('')}</div>` });
}
async function dlgHelp() {
  const html = `<div class="dlg-tabs"><button class="dlg-tab active" data-pane="h1">Prueba</button><button class="dlg-tab" data-pane="h2">Gráfico</button><button class="dlg-tab" data-pane="h3">Eventos y mediciones</button><button class="dlg-tab" data-pane="h4">Archivos</button><button class="dlg-tab" data-pane="h5">Fuente</button></div>
  <div class="help-text">
  <div class="dlg-pane active" data-pane="h1"><ul>
    <li>Limpie el conector y conecte la fibra al puerto adecuado (clic en SM / SM Live en el borde superior). Para fibra activa use <b>SM Live</b>.</li>
    <li>En la pestaña OTDR elija <b>Puerto/Fibra</b> y marque las longitudes de onda (casilla con X). La resaltada en azul es la que se prueba primero; el resto, en orden ascendente.</li>
    <li>Pulse un <b>dial</b> para avanzar en sentido horario o pulse directamente un valor. No todos los pulsos están disponibles para cada alcance.</li>
    <li><b>AUTO</b>: la aplicación calcula alcance y pulso al iniciar. <b>RT</b> (naranja): aparecen <b>Iniciar Promedio</b> e <b>Iniciar T. real</b>; en tiempo real la traza no se promedia ni se analiza y puede cambiar de longitud de onda pulsando su nombre.</li>
    <li>Puede cambiar alcance o pulso durante la prueba: el promedio se reinicia. Cambiar la duración no reinicia. <b>Detener</b> conserva lo adquirido.</li>
    <li><b>•••</b>: fibra de lanzamiento/recepción, comprobación del primer conector, configuración por longitud de onda, seguir en AUTO y alcance optimizado.</li></ul></div>
  <div class="dlg-pane" data-pane="h2"><ul>
    <li>Barra vertical: selección (mover marcadores/elegir eventos), mano (desplazar), selector de zoom (arrastre un rectángulo; mantenga pulsado o clic derecho para elegir horizontal/vertical/ambos), vista completa 1:1, ampliar, reducir (pulse luego en el gráfico: factor 2) y ampliar el evento seleccionado.</li>
    <li>Doble clic en la vista general (arriba a la derecha) restablece la vista completa. La rueda del ratón también amplía.</li>
    <li>Flecha azul ↓: gráfico en pantalla completa. <b>Ant./Sig.</b> cambian de traza; <b>Todas</b> (ámbar) muestra todas las longitudes de onda; la actual se dibuja en negro y la referencia en naranja.</li>
    <li>El rectángulo verde del eje Y indica el nivel de inyección adecuado para el pulso.</li></ul></div>
  <div class="dlg-pane" data-pane="h3"><ul>
    <li><b>Eventos</b>: seleccione una fila para situar el marcador A (sección: A y B). Botones: tabla completa, vista lineal, modificar (pérdida, reflectancia, comentario, inicio/final de tramo), eliminar y volver a analizar.</li>
    <li><b>Mediciones</b>: Evento (a, A, B, b: pérdida en 4 puntos y reflectancia máxima), Sección (A–B: pérdida y atenuación LSA) y ORL. Seleccione marcadores y muévalos con ◀ ▶ o las flechas del teclado, o arrástrelos en el gráfico.</li>
    <li><b>Resumen</b>: longitud, pérdida y ORL del tramo y estado por longitud de onda. Pulse «Incorrecto» para ir al primer resultado fuera de umbral.</li>
    <li>Umbrales y parámetros de fibra (IOR, retrodispersión, factor helicoidal) en <b>Config. prueba...</b></li></ul></div>
  <div class="dlg-pane" data-pane="h4"><ul>
    <li><b>Guardar</b> usa el nombre automático (Pref. usuario). Si los resultados no se guardaron, se le preguntará antes de una nueva adquisición.</li>
    <li><b>Abrir</b> lista los archivos guardados en el equipo. <b>Informe</b> genera PDF (ventana de impresión) o XML.</li>
    <li><b>Referencia ▶</b> (requiere permitir referencias en Pref. usuario): establecer, abrir o cerrar la traza de referencia.</li>
    <li><b>Identificación...</b>: ubicaciones, operadores, cable, fibra y comentarios para la adquisición actual o la siguiente.</li></ul></div>
  <div class="dlg-pane" data-pane="h5"><ul>
    <li>Pestaña <b>Fuente</b>: elija longitud de onda y modulación (Continuo para medir pérdida con medidor de potencia; 1 kHz / 2 kHz para identificar fibras; con Parpadeo la señal se emite 1 s sí, 1 s no) y pulse Encender. El LED ACTIVE indica emisión.</li></ul></div>
  </div>`;
  await openDialog({ title: 'Ayuda — OTDR', html, width: 720 });
}
async function closeApp() {
  if (S.acq) {
    if ((await askBox('Hay una adquisición en curso. ¿Desea detenerla y cerrar la aplicación OTDR?', ['Sí', 'No'])) !== 'Sí') return;
    if (S.acq.mode === 'rt') stopRT(true); else stopAverage();
  }
  if ((await askBox('¿Desea cerrar la aplicación OTDR?', ['Sí', 'No'])) !== 'Sí') return;
  if (!(await confirmUnsaved())) return;
  S.source.on = false; S.appOpen = false; setLed(); $('#homeScreen').classList.add('show');
}
$$('.footer-circle-btn-3d').forEach(b => b.addEventListener('click', () => { const k = b.dataset.footer; if (k === 'info') dlgInfo(); else if (k === 'help') dlgHelp(); else closeApp(); }));
$('#launchOTDR').addEventListener('click', () => { S.appOpen = true; $('#homeScreen').classList.remove('show'); refreshAll(); toast('Aplicación OTDR iniciada'); });

