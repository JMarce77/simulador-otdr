import { factoryPrefs } from '../core/constants.js';
import { clone, esc } from '../core/util.js';
import { chk, num, openDialog, val } from './dialog.js';
import { S } from '../state.js';
import { LS } from '../storage/localStore.js';
import { refreshAll } from '../ui/graph.js';
import { toast } from '../ui/ui.js';

/* =====================================================================
   PREFERENCIAS DEL USUARIO (manual cap. 5 y 9)
   ===================================================================== */
const REP_SECTIONS = [['global', 'Correcto/Incorrecto global'], ['general', 'Información general'], ['locations', 'Ubicaciones'], ['results', 'Resultados'], ['graph', 'Gráfico'], ['markers', 'Marcadores'], ['events', 'Tabla de eventos'], ['macro', 'Tabla de macrocurvaturas'], ['thresholds', 'Umbrales de correcto/incorrecto'], ['params', 'Parámetros de la prueba'], ['config', 'Configuración de la prueba']];
export async function dlgPrefs() {
  const p = clone(S.prefs);
  const ck = (id, v, label) => `<label class="chk-line"><input type="checkbox" id="${id}" ${v ? 'checked' : ''}> ${label}</label>`;
  const html = `
    <div class="dlg-tabs"><button class="dlg-tab active" data-pane="gen">General</button><button class="dlg-tab" data-pane="vis">Visualización</button><button class="dlg-tab" data-pane="rep">Informe</button></div>
    <div class="dlg-pane active" data-pane="gen">
      <div class="form-grid">
        <label>Unidades de distancia</label><select id="p_unit"><option value="km">km</option><option value="m">m</option><option value="kft">kft</option><option value="mi">mi</option></select>
        <label>Vista predeterminada</label><select id="p_view"><option>Gráfico</option><option>Resumen</option><option>Eventos</option><option>Mediciones</option></select>
        <label>Formato de archivo predeterminado</label><select id="p_fmt"><option value="trc">Nativo (.trc)</option><option value="sor">Bellcore (.sor)</option></select>
        <label>Nombre automático: prefijo</label><input type="text" id="p_pref" maxlength="20" value="${esc(p.namePrefix)}">
        <label>Sufijo siguiente / dígitos</label><div style="display:flex; gap:6px;"><input type="number" id="p_num" min="0" value="${p.nextNum}"><select id="p_dig"><option value="1">#</option><option value="2">##</option><option value="3">###</option><option value="4">####</option></select></div>
      </div>
      <div style="margin-top:8px;">
        ${ck('p_ref', p.allowRef, 'Permitir utilizar mediciones de referencia')}
        ${ck('p_ask', p.askName, 'Preguntar siempre el nombre al guardar (cuadro Guardar como)')}
        ${ck('p_auto', p.autoSave, 'Guardado automático de archivos al finalizar la adquisición')}
        ${ck('p_rep', p.reportOnSave, 'Generar informe al guardar')}
      </div>
    </div>
    <div class="dlg-pane" data-pane="vis">
      ${ck('p_grid', p.grid, 'Cuadrícula')}
      ${ck('p_black', p.blackBg, 'Fondo del gráfico negro (colores invertidos)')}
      ${ck('p_ov', p.overview, 'Ventana de vista general de gráficos')}
      ${ck('p_sec', p.showSections, 'Mostrar secciones de fibra en la tabla de eventos (columna At.)')}
      ${ck('p_zs', p.zoomOnSelect, 'Ampliar automáticamente el evento seleccionado')}
      ${ck('p_fn', p.showFileName, 'Mostrar el nombre de archivo en el gráfico')}
    </div>
    <div class="dlg-pane" data-pane="rep">
      <div class="form-grid"><label>Tipo de archivo</label><select id="p_rt"><option>PDF</option><option>XML</option></select>
      <label>Incluir traza(s)</label><select id="p_rtr"><option>Todas</option><option>Actual</option></select></div>
      <div class="group-box" style="margin-top:12px;"><span class="gb-title">Secciones (PDF)</span>
        <div style="display:grid; grid-template-columns: 1fr 1fr;">${REP_SECTIONS.map(([k, l]) => ck('ps_' + k, p.repSec[k], l)).join('')}</div>
      </div>
    </div>`;
  const fillSel = (box, pp) => { box.querySelector('#p_unit').value = pp.unit; box.querySelector('#p_view').value = pp.defaultView; box.querySelector('#p_fmt').value = pp.format; box.querySelector('#p_dig').value = pp.digits; box.querySelector('#p_rt').value = pp.repType; box.querySelector('#p_rtr').value = pp.repTraces; };
  const r = await openDialog({
    title: 'Preferencias del usuario', html, width: 640, onOpen: (box) => fillSel(box, p),
    buttons: [
      { label: 'Volver a conf. de fábrica', left: true, keepOpen: true, action: (box) => {
        const f = factoryPrefs(); fillSel(box, f);
        const map = { p_ref: f.allowRef, p_ask: f.askName, p_auto: f.autoSave, p_rep: f.reportOnSave, p_grid: f.grid, p_black: f.blackBg, p_ov: f.overview, p_sec: f.showSections, p_zs: f.zoomOnSelect, p_fn: f.showFileName };
        for (const [id, v] of Object.entries(map)) box.querySelector('#' + id).checked = v;
        REP_SECTIONS.forEach(([k]) => box.querySelector('#ps_' + k).checked = true);
        box.querySelector('#p_pref').value = f.namePrefix;
      } },
      { label: 'Aceptar', value: 'ok', primary: true }, { label: 'Cancelar', value: 'cancel' },
    ],
  });
  if (r.value !== 'ok') return;
  const b = r.box;
  Object.assign(S.prefs, {
    unit: val(b, 'p_unit'), defaultView: val(b, 'p_view'), format: val(b, 'p_fmt'), namePrefix: val(b, 'p_pref').trim() || 'Fibra',
    nextNum: Math.max(0, Math.round(num(b, 'p_num', 1))), digits: +val(b, 'p_dig'),
    allowRef: chk(b, 'p_ref'), askName: chk(b, 'p_ask'), autoSave: chk(b, 'p_auto'), reportOnSave: chk(b, 'p_rep'),
    grid: chk(b, 'p_grid'), blackBg: chk(b, 'p_black'), overview: chk(b, 'p_ov'), showSections: chk(b, 'p_sec'), zoomOnSelect: chk(b, 'p_zs'), showFileName: chk(b, 'p_fn'),
    repType: val(b, 'p_rt'), repTraces: val(b, 'p_rtr'),
  });
  REP_SECTIONS.forEach(([k]) => S.prefs.repSec[k] = chk(b, 'ps_' + k));
  if (!S.prefs.allowRef && S.ref) { S.ref = null; if (S.cur.src === 'ref') S.cur = { src: 'main', wl: S.selWl }; toast('Medición de referencia cerrada'); }
  LS.set('prefs', S.prefs);
  S.selRow = -1; refreshAll();
}

