import { ALL_WLS, UNITS, factoryAdv } from '../core/constants.js';
import { $ } from '../core/util.js';
import { chk, num, openDialog } from './dialog.js';
import { S, pset } from '../state.js';
import { LS } from '../storage/localStore.js';
import { drawAll } from '../ui/graph.js';
import { refreshDials } from '../ui/otdrTab.js';
import { toast } from '../ui/ui.js';

/* =====================================================================
   PARÁMETROS DE ADQUISICIÓN AMPLIADA (botón …)
   ===================================================================== */
async function dlgAdvanced() {
  const a = S.adv; const U = UNITS[S.prefs.unit];
  const html = `
    <div class="group-box"><span class="gb-title">Fibra de lanzamiento y de recepción</span>
      <div class="chk-line"><label><input type="radio" name="spm" value="len" ${a.spanMode === 'len' ? 'checked' : ''}> Por longitudes de fibra</label>&nbsp;&nbsp;&nbsp;<label><input type="radio" name="spm" value="event" ${a.spanMode === 'event' ? 'checked' : ''}> Por evento</label></div>
      <div class="form-grid" style="grid-template-columns: 210px 1fr 1fr;">
        <span></span><label>Longitud (${U.label})</label><label>N.º de evento</label>
        <label class="chk-line"><input type="checkbox" id="advL" ${a.launchOn ? 'checked' : ''}> Fibra de lanzamiento</label>
        <input type="number" id="advLLen" step="0.001" min="0" value="${(a.launchLen * U.f).toFixed(4)}">
        <input type="number" id="advLEv" step="1" min="1" value="${a.launchEv}">
        <label class="chk-line"><input type="checkbox" id="advR" ${a.recvOn ? 'checked' : ''}> Fibra de recepción</label>
        <input type="number" id="advRLen" step="0.001" min="0" value="${(a.recvLen * U.f).toFixed(4)}">
        <input type="number" id="advREv" step="1" min="0" value="${a.recvEv}" title="Eventos contados desde el final">
      </div>
      <p class="note-small" style="margin-top:6px;">El inicio de tramo se convierte en el evento 1 y su distancia de referencia pasa a 0. Por evento: la fibra de recepción se cuenta en eventos desde el final.</p>
    </div>
    <div class="group-box"><span class="gb-title">Parámetros avanzados</span>
      <label class="chk-line"><input type="checkbox" id="advFC" ${a.firstConn ? 'checked' : ''}> Comprobación del primer conector</label>
      <label class="chk-line"><input type="checkbox" id="advPW" ${a.perWl ? 'checked' : ''}> Aplicar configuración por longitud de onda</label>
      <label class="chk-line disabled"><input type="checkbox" id="advHR" disabled> Adquisición de alta resolución <span class="note-small">(solo plataformas FTB-2 / FTB-2 Pro)</span></label>
      <label class="chk-line"><input type="checkbox" id="advKA" ${a.keepAuto ? 'checked' : ''}> Seguir en config. automática</label>
      <label class="chk-line"><input type="checkbox" id="advOR" ${a.optRange ? 'checked' : ''}> Usar alcance optimizado</label>
    </div>`;
  const r = await openDialog({
    title: 'Parámetros de adquisición ampliada', html, width: 600,
    buttons: [
      { label: 'Volver a conf. de fábrica', left: true, keepOpen: true, action: (box) => { const f = factoryAdv(); box.querySelector(`input[name=spm][value=${f.spanMode}]`).checked = true; box.querySelector('#advL').checked = f.launchOn; box.querySelector('#advLLen').value = '0.0000'; box.querySelector('#advLEv').value = f.launchEv; box.querySelector('#advR').checked = f.recvOn; box.querySelector('#advRLen').value = '0.0000'; box.querySelector('#advREv').value = f.recvEv; ['advFC', 'advPW', 'advKA', 'advOR'].forEach(id => box.querySelector('#' + id).checked = false); } },
      { label: 'Aceptar', value: 'ok', primary: true }, { label: 'Cancelar', value: 'cancel' },
    ],
  });
  if (r.value !== 'ok') return;
  const b = r.box;
  const wasPerWl = S.adv.perWl;
  Object.assign(S.adv, {
    spanMode: b.querySelector('input[name=spm]:checked').value,
    launchOn: chk(b, 'advL'), launchLen: Math.max(0, num(b, 'advLLen', 0) / U.f), launchEv: Math.max(1, Math.round(num(b, 'advLEv', 2))),
    recvOn: chk(b, 'advR'), recvLen: Math.max(0, num(b, 'advRLen', 0) / U.f), recvEv: Math.max(0, Math.round(num(b, 'advREv', 1))),
    firstConn: chk(b, 'advFC'), perWl: chk(b, 'advPW'), keepAuto: chk(b, 'advKA'), optRange: chk(b, 'advOR'),
  });
  if (S.adv.perWl && !wasPerWl) { S.params.perWl = {}; for (const wl of ALL_WLS) S.params.perWl[wl] = { ...S.params.common }; }
  if (!S.adv.perWl && wasPerWl) { S.params.common = { ...pset(S.selWl) }; }
  LS.set('adv', S.adv);
  refreshDials(); drawAll(); toast('Parámetros de adquisición ampliada actualizados');
}
$('#btnMoreParams').addEventListener('click', dlgAdvanced);

