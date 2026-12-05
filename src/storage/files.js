import { emit } from '../events.js';
import { TraceFileError, deserializeMeas, measFromJSON, measToJSON, serializeMeas } from '../core/traceFile.js';
import { PORTS } from '../core/constants.js';
import { esc } from '../core/util.js';
import { askBox, msgBox, openDialog, val } from '../dialogs/dialog.js';
import { generateReport } from '../dialogs/report.js';
import { S } from '../state.js';
import { LS } from './localStore.js';
import { confirmUnsaved } from '../ui/acquisition.js';
import { drawAll, refreshAll } from '../ui/graph.js';
import { autoMarkers } from '../ui/measTab.js';
import { setTab } from '../ui/tabs.js';
import { download, toast } from '../ui/ui.js';

/* =====================================================================
   ARCHIVOS: guardar, abrir, referencia
   ===================================================================== */
export function filesDB() { return LS.get('files', {}); }
export function proposedName() { const p = S.prefs; return `${p.namePrefix}${String(p.nextNum).padStart(p.digits, '0')}.${p.format}`; }
export { serializeMeas, deserializeMeas };
export async function saveMeasurement(auto, saveAs) {
  const m = S.meas;
  if (!m || !Object.keys(m.traces).length) { if (!auto) await msgBox('No hay ninguna medición para guardar.'); return false; }
  if (m.rt) { if (!auto) await msgBox('Las trazas en tiempo real no se pueden guardar. Realice una adquisición promediada.'); return false; }
  const usedAuto = !m.name;
  let name = m.name || proposedName();
  if (!auto && (saveAs || S.prefs.askName)) {
    const r = await openDialog({
      title: 'Guardar como', width: 480,
      html: `<div class="form-grid"><label>Carpeta</label><input type="text" disabled value="Mis documentos\\OTDR"><label>Nombre de archivo</label><input type="text" id="sv_name" value="${esc(name.replace(/\.(trc|sor)$/i, ''))}"><label>Tipo</label><select id="sv_fmt"><option value="trc">Nativo (.trc)</option><option value="sor">Bellcore (.sor)</option></select></div>`,
      onOpen: (box) => { box.querySelector('#sv_fmt').value = (name.match(/\.(trc|sor)$/i) || [, S.prefs.format])[1].toLowerCase(); },
      buttons: [{ label: 'Aceptar', value: 'ok', primary: true }, { label: 'Cancelar', value: 'c' }],
    });
    if (r.value !== 'ok') return false;
    const base = val(r.box, 'sv_name').trim().replace(/[\\/:*?"<>|]/g, '_'); if (!base) return false;
    name = `${base}.${val(r.box, 'sv_fmt')}`;
  }
  const db = filesDB();
  if (!auto && db[name] && name !== m.name && (await askBox(`El archivo «${esc(name)}» ya existe. ¿Desea reemplazarlo?`, ['Sí', 'No'])) !== 'Sí') return false;
  m.name = name; m.saved = true; m.savedAt = new Date().toISOString();
  db[name] = serializeMeas(m);
  if (!LS.set('files', db)) { m.saved = false; await msgBox('Memoria insuficiente: no se pudo guardar. Elimine archivos desde el cuadro Abrir.'); return false; }
  if (usedAuto && name === proposedName()) { S.prefs.nextNum++; LS.set('prefs', S.prefs); }
  toast(`Archivo guardado: ${name}`); drawAll(); emit('save', { name });
  if (S.prefs.reportOnSave) generateReport(true);
  return true;
}
export async function dlgOpen(asRef) {
  const listHTML = () => {
    const db = filesDB();
    const names = Object.keys(db).sort((a, b) => (db[b].savedAt || '').localeCompare(db[a].savedAt || ''));
    return names.map(n => { const f = db[n]; const wls = Object.keys(f.traces).join('/'); const d = (f.savedAt || f.date || '').slice(0, 16).replace('T', ' '); return `<option value="${esc(n)}">${esc(n)} — ${wls} nm — ${d}</option>`; }).join('');
  };
  const html = `<div class="form-grid" style="margin-bottom:8px;"><label>Tipo</label><select id="op_type"><option value="main">Medición OTDR (.trc, .sor)</option><option value="ref" ${S.prefs.allowRef ? '' : 'disabled'}>Arch. ref. OTDR</option></select></div>
    <select class="file-list" id="op_list" size="9">${listHTML()}</select>
    <p class="note-small" style="margin-top:6px;">Carpeta: Mis documentos\\OTDR</p>`;
  const r = await openDialog({
    title: 'Abrir', html, width: 560,
    onOpen: (box) => { box.querySelector('#op_type').value = asRef && S.prefs.allowRef ? 'ref' : 'main'; const l = box.querySelector('#op_list'); if (l.options.length) l.selectedIndex = 0; l.addEventListener('dblclick', () => box.querySelector('.dlg-btn.primary').click()); },
    buttons: [
      { label: 'Eliminar', left: true, keepOpen: true, action: async (box) => {
        const n = val(box, 'op_list'); if (!n) return;
        if ((await askBox(`¿Eliminar definitivamente el archivo «${esc(n)}»?`, ['Sí', 'No'])) !== 'Sí') return;
        const db = filesDB(); delete db[n]; LS.set('files', db);
        if (S.meas && S.meas.name === n) S.meas.saved = false;
        box.querySelector('#op_list').innerHTML = listHTML(); drawAll();
      } },
      { label: 'Abrir', value: 'ok', primary: true, action: (box) => { if (!val(box, 'op_list')) { toast('Seleccione un archivo'); return false; } } },
      { label: 'Cancelar', value: 'c' },
    ],
  });
  if (r.value !== 'ok') return;
  const name = val(r.box, 'op_list'), type = val(r.box, 'op_type');
  const db = filesDB(); if (!db[name]) return;
  const m = deserializeMeas(db[name]);
  if (type === 'ref') { S.ref = m; toast(`Referencia abierta: ${name}`); drawAll(); return; }
  if (!(await confirmUnsaved())) return;
  loadMeasurement(m); toast(`Archivo abierto: ${name}`); emit('open', { name });
}
function loadMeasurement(m) {
  S.meas = m; const wl = m.order[0] || Number(Object.keys(m.traces)[0]);
  S.cur = { src: 'main', wl }; if (PORTS[S.port].wls.includes(wl)) S.selWl = wl;
  S.view = null; S.selRow = -1; S.rows = null;
  autoMarkers(); refreshAll();
  if (S.prefs.defaultView !== 'Gráfico') setTab(S.prefs.defaultView);
}
export async function closeMeasurement() {
  if (!S.meas) return;
  if (!(await confirmUnsaved())) return;
  S.meas = null; S.selRow = -1; S.rows = null; S.view = null; refreshAll(); toast('Medición cerrada');
}


/* ---------------- Exportar / importar JSON ---------------- */
export async function exportJSON() {
  let text;
  try { text = measToJSON(S.meas); } catch (e) { if (e instanceof TraceFileError) return msgBox(esc(e.message)); throw e; }
  const name = (S.meas.name || proposedName()).replace(/.(trc|sor)$/i, '') + '.json';
  download(name, text, 'application/json');
  toast(`Medición exportada: ${name}`); emit('export', { name });
}
export function importJSON() {
  const input = document.createElement('input');
  input.type = 'file'; input.accept = '.json,application/json';
  input.addEventListener('change', async () => {
    const file = input.files[0]; if (!file) return;
    let m;
    try { m = measFromJSON(await file.text()); } catch (e) {
      await msgBox(`No se pudo importar «${esc(file.name)}».<br><br>${esc(e instanceof TraceFileError ? e.message : 'Error al leer el archivo.')}`, 'Importar JSON');
      return;
    }
    if (!(await confirmUnsaved())) return;
    m.name = file.name.replace(/.json$/i, '') + '.' + S.prefs.format;
    loadMeasurement(m); drawAll();
    toast(`Medición importada: ${file.name} (sin guardar)`);
  });
  input.click();
}
