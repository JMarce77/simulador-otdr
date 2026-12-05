import { analyzeTrace, detectMacrobends, evTypeName, measure4pt, nextEventId } from '../core/analysis.js';
import { $, clone, esc } from '../core/util.js';
import { restoreSpan } from './configTest.js';
import { askBox, msgBox, num, openDialog, val } from './dialog.js';
import { S } from '../state.js';
import { renderEvents } from '../ui/eventsTab.js';
import { drawAll } from '../ui/graph.js';
import { ensureRows } from '../ui/tabs.js';
import { curEntry, f1, f3, fmtDist, toast, unitLabel } from '../ui/ui.js';

/* =====================================================================
   EVENTOS: modificar, eliminar, volver a analizar; insertar (Mediciones)
   ===================================================================== */
function editableEntry() {
  const e = curEntry(); if (!e || !e.tr.analysis) { msgBox('No hay ninguna traza analizada.'); return null; }
  if (e.src === 'ref') { msgBox('No puede editar una traza de referencia.'); return null; }
  return e;
}
function setSpanEdge(an, ev, which) {
  const idx = an.events.indexOf(ev);
  if (which === 'start') { const ei = an.events.findIndex(e => e.id === an.spanEndId); if (ei < idx) an.spanEndId = an.events[an.events.length - 1].id; an.spanStartId = ev.id; }
  else if (which === 'end') { const si = an.events.findIndex(e => e.id === an.spanStartId); if (idx < si) return false; an.spanEndId = ev.id; }
  return true;
}
async function dlgModify() {
  const e = editableEntry(); if (!e) return;
  const r = S.rows && S.rows[S.selRow];
  if (!r || r.kind !== 'event') return msgBox('Seleccione un evento en la tabla de eventos.');
  const ev = r.ev, an = e.tr.analysis, m = S.meas;
  const editable = !['analysisEnd', 'launch', 'merged', 'end'].includes(ev.type) && !r.isStart && !r.isEnd;
  const html = `<p><b>${evTypeName(ev)}</b> — ${fmtDist(r.pos)} ${unitLabel()}${editable ? '' : '<br><span class="note-small">La pérdida y la reflectancia de este tipo de evento no se pueden modificar.</span>'}</p>
    <div class="form-grid"><label>Pérdida (dB)</label><input type="number" step="0.001" id="md_loss" value="${ev.loss != null ? ev.loss.toFixed(3) : ''}" ${editable ? '' : 'disabled'}>
    <label>Reflectancia (dB)</label><input type="number" step="0.1" id="md_refl" value="${ev.refl != null ? ev.refl.toFixed(1) : ''}" ${editable && ev.refl != null ? '' : 'disabled'}>
    <label>Tramos</label><select id="md_span"><option value="none">—</option><option value="start">Inicio de tramo</option><option value="end">Final de tramo</option></select></div>
    <div style="margin-top:8px;"><label style="font-weight:600;font-size:12.5px;">Comentario</label><textarea id="md_cmt" maxlength="120">${esc(ev.comment || '')}</textarea></div>`;
  const res = await openDialog({
    title: 'Modificar evento', html, width: 500,
    onOpen: (box) => { box.querySelector('#md_span').value = r.isStart ? 'start' : r.isEnd ? 'end' : 'none'; },
    buttons: [
      { label: 'Medir con a, A, B, b', left: true, keepOpen: true, action: (box) => { if (!editable) return; const v = measure4pt(e.tr, S.markers, m.settings); if (v.loss != null) box.querySelector('#md_loss').value = v.loss.toFixed(3); if (v.refl != null && ev.refl != null) box.querySelector('#md_refl').value = v.refl.toFixed(1); toast('Valores calculados con los marcadores actuales'); } },
      { label: 'Modificar', value: 'ok', primary: true }, { label: 'Cancelar', value: 'c' },
    ],
  });
  if (res.value !== 'ok') return;
  const b = res.box;
  if (editable) {
    const nl = num(b, 'md_loss', ev.loss), nr = ev.refl != null ? num(b, 'md_refl', ev.refl) : null;
    if (Math.abs(nl - ev.loss) > 5e-4 || (nr != null && Math.abs(nr - ev.refl) > 0.05)) { ev.loss = nl; if (nr != null) ev.refl = nr; ev.modified = true; if (ev.type !== 'reflective') ev.type = nl < 0 ? 'positive' : 'nonreflective'; }
  }
  const c = b.querySelector('#md_cmt').value.trim(); if (c) ev.comment = c; else delete ev.comment;
  const sp = val(b, 'md_span');
  if (sp === 'start' || sp === 'end') { if (setSpanEdge(an, ev, sp) === false) await msgBox('El final de tramo no puede situarse antes del inicio de tramo.'); }
  else if (r.isStart) an.spanStartId = an.events[0].id;
  else if (r.isEnd) an.spanEndId = an.events[an.events.length - 1].id;
  m.saved = false; renderEvents(); drawAll(); toast('Evento modificado');
}
async function deleteEvent() {
  const e = editableEntry(); if (!e) return;
  const r = S.rows && S.rows[S.selRow];
  if (!r) return msgBox('Seleccione un evento en la tabla de eventos.');
  if (r.kind === 'section') return msgBox('No se pueden eliminar las secciones de fibra.');
  const ev = r.ev;
  if (['analysisEnd', 'launch', 'end'].includes(ev.type) || r.isStart || r.isEnd) return msgBox(`No se puede eliminar este evento (${evTypeName(ev)}${r.isStart ? ', inicio de tramo' : ''}${r.isEnd ? ', final de tramo' : ''}).`);
  if ((await askBox(`¿Desea eliminar el evento ${r.num ?? ''} (${evTypeName(ev)}, ${fmtDist(r.pos)} ${unitLabel()})?<br><span class="note-small">Solo podrá recuperarlo volviendo a analizar la traza.</span>`, ['Sí', 'No'])) !== 'Sí') return;
  const an = e.tr.analysis; an.events.splice(an.events.indexOf(ev), 1);
  S.meas.saved = false; S.selRow = -1; renderEvents(); drawAll(); toast('Evento eliminado');
}
async function dlgReanalyze() {
  const e = curEntry();
  if (!e) return msgBox('No hay ninguna traza.');
  if (e.src === 'ref') return msgBox('No puede volver a analizar una traza de referencia.');
  if (S.meas.rt) return msgBox('No puede volver a analizar una traza en modo de tiempo real.');
  const html = `<p>Seleccione cómo establecer los marcadores de inicio y final de tramo:</p>
    <label class="chk-line"><input type="radio" name="ra" value="keep" checked> Mantener posiciones actuales de delimitadores de tramo</label>
    <label class="chk-line"><input type="radio" name="ra" value="reset"> Restablecer delimitadores de tramo según los parámetros de adquisición actuales</label>
    <p class="note-small" style="margin-top:8px">Se perderán los eventos modificados, insertados o eliminados manualmente.</p>`;
  const r = await openDialog({ title: 'Volver a analizar', html, width: 560, buttons: [{ label: 'Aceptar', value: 'ok', primary: true }, { label: 'Cancelar', value: 'c' }] });
  if (r.value !== 'ok') return;
  const mode = r.box.querySelector('input[name=ra]:checked').value;
  const tr = e.tr; const old = tr.analysis;
  const kp = old ? { s: old.events.find(x => x.id === old.spanStartId)?.pos, e: old.events.find(x => x.id === old.spanEndId)?.pos } : null;
  tr.analysis = analyzeTrace(tr, S.meas.settings, mode === 'reset' ? S.adv : S.meas.adv);
  if (mode === 'reset') S.meas.adv = clone(S.adv);
  else if (kp) restoreSpan(tr.analysis, kp);
  detectMacrobends(S.meas);
  S.meas.saved = false; S.selRow = -1; renderEvents(); drawAll(); toast('Traza analizada de nuevo');
}
async function dlgInsert() {
  const e = editableEntry(); if (!e) return;
  const tr = e.tr, mk = S.markers, m = S.meas;
  const v = measure4pt(tr, mk, m.settings);
  const html = `<p>El evento se insertará en el marcador A: <b>${fmtDist(mk.A)} ${unitLabel()}</b><br><span class="note-small">Pérdida (a, A, B, b): ${f3(v.loss)} dB · Reflectancia: ${v.refl != null ? f1(v.refl) + ' dB' : '—'}</span></p>
    <div class="form-grid"><label>Tipo</label><select id="in_type"><option value="nonreflective">Evento no reflexivo</option><option value="reflective">Evento reflexivo</option><option value="positive">Evento positivo</option></select>
    <label>Tramos</label><select id="in_span"><option value="none">—</option><option value="start">Inicio de tramo</option><option value="end">Final de tramo</option></select></div>
    <div style="margin-top:8px;"><label style="font-weight:600;font-size:12.5px;">Comentario</label><textarea id="in_cmt" maxlength="120"></textarea></div>`;
  const r = await openDialog({ title: 'Insertar evento', html, width: 520, onOpen: (box) => { if (v.refl != null) box.querySelector('#in_type').value = 'reflective'; }, buttons: [{ label: 'Insertar', value: 'ok', primary: true }, { label: 'Cancelar', value: 'c' }] });
  if (r.value !== 'ok') return;
  const an = tr.analysis; const type = val(r.box, 'in_type');
  const ev = { id: nextEventId(), pos: mk.A, type, loss: v.loss != null ? (type === 'positive' ? -Math.abs(v.loss) : type === 'nonreflective' ? Math.abs(v.loss) : v.loss) : 0, refl: type === 'reflective' ? (v.refl ?? -55) : null, added: true };
  const c = r.box.querySelector('#in_cmt').value.trim(); if (c) ev.comment = c;
  let idx = an.events.findIndex(x => x.pos > ev.pos); if (idx <= 0) idx = idx === 0 ? 1 : an.events.length - 1;
  an.events.splice(idx, 0, ev);
  const sp = val(r.box, 'in_span'); if (sp !== 'none') setSpanEdge(an, ev, sp);
  m.saved = false; ensureRows(); drawAll(); toast('Evento insertado (marcado con *)');
}
$('#evModify').addEventListener('click', dlgModify);
$('#evDelete').addEventListener('click', deleteEvent);
$('#evReanalyze').addEventListener('click', dlgReanalyze);
$('#measInsert').addEventListener('click', dlgInsert);

