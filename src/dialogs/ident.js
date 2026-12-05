import { DEVICE, IDENT_FIELDS, PORTS, fmtPulse } from '../core/constants.js';
import { openDialog } from './dialog.js';
import { S, paramsOf } from '../state.js';
import { LS } from '../storage/localStore.js';
import { drawAll } from '../ui/graph.js';
import { toast } from '../ui/ui.js';

/* =====================================================================
   IDENTIFICACIÓN (manual cap. 9)
   ===================================================================== */
export async function dlgIdent() {
  const hasCur = S.meas && Object.keys(S.meas.traces).length && !S.meas.rt;
  let target = hasCur ? 'cur' : 'next';
  const roInfo = (t) => {
    if (t === 'cur') { const ts = Object.values(S.meas.traces); return { wls: ts.map(x => x.wl + ' nm').join(', '), pulses: ts.map(x => fmtPulse(x.pulse)).join(', '), dur: ts.map(x => x.dur + ' s').join(', ') }; }
    const wls = PORTS[S.port].wls.filter(w => S.wlChecked[w]);
    return { wls: wls.map(w => w + ' nm').join(', '), pulses: wls.map(w => fmtPulse(paramsOf(w).pulse)).join(', '), dur: wls.map(w => paramsOf(w).dur + ' s').join(', ') };
  };
  const fill = (box) => {
    const id = target === 'cur' ? S.meas.ident : S.nextIdent;
    for (const [k] of IDENT_FIELDS) box.querySelector('#id_' + k).value = id[k] || '';
    box.querySelector('#id_comments').value = id.comments || '';
    const ro = roInfo(target);
    box.querySelector('#id_wls').value = ro.wls; box.querySelector('#id_pulses').value = ro.pulses; box.querySelector('#id_dur').value = ro.dur;
  };
  const read = (box) => { const o = {}; for (const [k] of IDENT_FIELDS) o[k] = box.querySelector('#id_' + k).value.trim(); o.comments = box.querySelector('#id_comments').value.trim(); return o; };
  const html = `
    <div class="form-grid" style="margin-bottom:10px;"><label>Se aplica a</label>
      <select id="id_target">${hasCur ? '<option value="cur">Adquisición actual</option>' : ''}<option value="next">Adquisición siguiente</option></select></div>
    <div class="form-grid cols4">
      ${IDENT_FIELDS.map(([k, l]) => `<label>${l}</label><input type="text" id="id_${k}" maxlength="40">`).join('')}
      <label>Número de serie</label><input type="text" disabled value="${DEVICE.serial}">
      <label>Número de modelo</label><input type="text" disabled value="${DEVICE.model}">
      <label>Fecha de calibración</label><input type="text" disabled value="${DEVICE.calib}">
      <label>Longitud(es) de onda</label><input type="text" id="id_wls" disabled>
      <label>Pulso(s)</label><input type="text" id="id_pulses" disabled>
      <label>Duración</label><input type="text" id="id_dur" disabled>
    </div>
    <div style="margin-top:8px;"><label style="font-weight:600; font-size:12.5px;">Comentarios</label><textarea id="id_comments" maxlength="300"></textarea></div>`;
  const r = await openDialog({
    title: 'Identificación', html, width: 760,
    onOpen: (box) => { fill(box); box.querySelector('#id_target').addEventListener('change', (e) => { target = e.target.value; fill(box); }); },
    buttons: [
      { label: 'Borrar valores', left: true, keepOpen: true, action: (box) => { for (const [k] of IDENT_FIELDS) box.querySelector('#id_' + k).value = ''; box.querySelector('#id_comments').value = ''; } },
      { label: 'Aceptar', value: 'ok', primary: true }, { label: 'Cancelar', value: 'cancel' },
    ],
  });
  if (r.value !== 'ok') return;
  const data = read(r.box);
  if (target === 'cur') { S.meas.ident = data; S.meas.saved = false; } else { S.nextIdent = data; LS.set('nextIdent', data); }
  drawAll(); toast('Identificación actualizada');
}

