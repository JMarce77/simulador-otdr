import { analyzeMeasurement, buildRows, detectMacrobends } from '../core/analysis.js';
import { ALL_WLS, THR_KEYS, UNITS, factorySettings, normalizeSettings } from '../core/constants.js';
import { clamp, clone } from '../core/util.js';
import { askBox, chk, msgBox, num, openDialog } from './dialog.js';
import { S } from '../state.js';
import { LS } from '../storage/localStore.js';
import { refreshAll } from '../ui/graph.js';
import { fmtDist, toast } from '../ui/ui.js';

/* =====================================================================
   CONFIGURACIÓN DE LA PRUEBA (manual cap. 3 y 7)
   ===================================================================== */
function rescaleTrace(tr, k) {
  tr.dx *= k; tr.range *= k; tr.w *= k;
  tr.truth.events.forEach(e => { e.pos *= k; if (e.src) e.src = e.src.map(x => x * k); });
  if (tr.truth.endPos < 1e8) tr.truth.endPos *= k;
  tr.truth.att /= k;
  if (tr.analysis) tr.analysis.events.forEach(e => e.pos *= k);
}
function applySettingsToCurrent(work) {
  const m = S.meas; const old = m.settings;
  let kCur = 1;
  for (const tr of Object.values(m.traces)) {
    const k = (old.ior[tr.wl] / work.ior[tr.wl]) * ((1 + old.helix / 100) / (1 + work.helix / 100));
    if (Math.abs(k - 1) > 1e-12) { rescaleTrace(tr, k); tr.ior = work.ior[tr.wl]; tr.helix = work.helix; if (tr.wl === S.cur.wl) kCur = k; }
  }
  if (kCur !== 1) for (const key of Object.keys(S.markers)) S.markers[key] *= kCur;
  const keep = {};
  for (const tr of Object.values(m.traces)) if (tr.analysis) { const ev = tr.analysis.events; keep[tr.wl] = { s: ev.find(e => e.id === tr.analysis.spanStartId)?.pos, e: ev.find(e => e.id === tr.analysis.spanEndId)?.pos }; }
  m.settings = clone(work);
  analyzeMeasurement(m);
  for (const tr of Object.values(m.traces)) if (tr.analysis && keep[tr.wl]) restoreSpan(tr.analysis, keep[tr.wl]);
  detectMacrobends(m);
  m.saved = false; S.view = null; S.selRow = -1;
}
export function restoreSpan(an, kp) {
  const near = (p) => { let b = null; for (const e of an.events) if (!b || Math.abs(e.pos - p) < Math.abs(b.pos - p)) b = e; return b; };
  if (kp.s != null) an.spanStartId = near(kp.s).id;
  if (kp.e != null) an.spanEndId = near(kp.e).id;
}
export async function dlgConfigTest() {
  const hasCur = S.meas && !S.meas.rt && Object.values(S.meas.traces).some(t => t.analysis);
  let target = hasCur ? 'cur' : 'next';
  const load = () => normalizeSettings(clone(target === 'cur' ? S.meas.settings : S.nextSettings));
  let work = load();
  let wl = ALL_WLS.includes(S.cur.wl) ? S.cur.wl : S.selWl;
  const U = UNITS[S.prefs.unit];
  const thrRow = (id, label, unit) => `<label class="chk-line"><input type="checkbox" id="t_${id}_on"> ${label}</label><input type="number" step="0.001" id="t_${id}"><span class="note-small">${unit}</span>`;
  const html = `
    <div class="form-grid" style="margin-bottom:10px;"><label>Se aplica a</label>
      <select id="c_target">${hasCur ? '<option value="cur">Adquisición actual</option>' : ''}<option value="next">Adquisición siguiente</option></select></div>
    <div class="dlg-tabs"><button class="dlg-tab active" data-pane="span">Definición de tramo</button><button class="dlg-tab" data-pane="det">Umbrales de detección</button><button class="dlg-tab" data-pane="pf">Umbrales de correcto/incorrecto</button></div>
    <div class="dlg-pane active" data-pane="span">
      <div class="group-box"><span class="gb-title">Características de la fibra</span>
        <div class="form-grid">
          <label>Longitud de onda</label><select id="c_wl">${ALL_WLS.map(w => `<option value="${w}">${w} nm</option>`).join('')}</select>
          <label>IOR (índice de grupo)</label><input type="number" step="0.000001" id="c_ior">
          <label>Retrodispersión (dB)</label><input type="number" step="0.01" id="c_rbs">
          <label>Factor helicoidal (%)</label><input type="number" step="0.01" id="c_helix">
        </div>
        <button class="mini-btn" id="c_iorDist" style="margin-top:8px;">Establecer IOR por distancia...</button>
      </div>
      <div class="group-box"><span class="gb-title">Umbrales de cálculo y de correcto/incorrecto</span>
        <label class="chk-line"><input type="checkbox" id="c_incS"> Incluir inicio de tramo (pérdida y reflectancia)</label>
        <label class="chk-line"><input type="checkbox" id="c_incE"> Incluir final de tramo (pérdida y reflectancia)</label>
      </div>
      <div class="group-box"><span class="gb-title">Macrocurvatura</span>
        <div class="form-grid"><label class="chk-line"><input type="checkbox" id="c_mac"> Detectar macrocurvaturas</label><span></span>
        <label>Pérdida delta (dB)</label><input type="number" step="0.01" id="c_macD"></div>
      </div>
    </div>
    <div class="dlg-pane" data-pane="det">
      <div class="form-grid">
        <label>Pérdida por empalme (dB)</label><input type="number" step="0.001" id="d_spl">
        <label>Reflectancia (dB)</label><input type="number" step="0.1" id="d_ref">
        <label>Final de fibra (dB)</label><input type="number" step="0.001" id="d_eof">
      </div>
      <p class="note-small" style="margin-top:10px;">Cambiar los umbrales de detección de la traza actual conlleva un nuevo análisis: se perderán los cambios manuales. El umbral de final de fibra también lo usa la configuración automática (AUTO).</p>
    </div>
    <div class="dlg-pane" data-pane="pf">
      <div class="form-grid" style="margin-bottom:10px;"><label>Longitud de onda</label><select id="t_wl">${ALL_WLS.map(w => `<option value="${w}">${w} nm</option>`).join('')}</select></div>
      <div class="form-grid" style="grid-template-columns: 250px 120px 1fr;">
        ${thrRow('splice', 'Pérdida por empalme', 'dB')}${thrRow('conn', 'Pérdida por conector', 'dB')}${thrRow('refl', 'Reflectancia', 'dB')}${thrRow('att', 'Atenuación de sección de fibra', 'dB/km')}
        ${thrRow('spanLoss', 'Pérdida del tramo', 'dB')}${thrRow('spanLenMin', 'Longitud del tramo mín.', U.label)}${thrRow('spanLenMax', 'Longitud del tramo máx.', U.label)}${thrRow('orl', 'ORL del tramo (mín.)', 'dB')}
      </div>
      <p class="note-small" style="margin-top:8px;">Los valores se definen para la longitud de onda seleccionada. Marcar o desmarcar una casilla afecta a todas las longitudes de onda.</p>
      <button class="mini-btn" id="t_copyWl" style="margin-top:6px;">Copiar a otras longitudes de onda...</button>
    </div>`;
  const fill = (box) => {
    box.querySelector('#c_wl').value = wl; box.querySelector('#t_wl').value = wl;
    box.querySelector('#c_ior').value = work.ior[wl].toFixed(6);
    box.querySelector('#c_rbs').value = work.rbs[wl].toFixed(2);
    box.querySelector('#c_helix').value = work.helix.toFixed(2);
    box.querySelector('#c_incS').checked = work.includeStart; box.querySelector('#c_incE').checked = work.includeEnd;
    box.querySelector('#c_mac').checked = work.macro.enabled; box.querySelector('#c_macD').value = work.macro.delta.toFixed(3);
    box.querySelector('#d_spl').value = work.det.splice.toFixed(3); box.querySelector('#d_ref').value = work.det.refl.toFixed(1); box.querySelector('#d_eof').value = work.det.eof.toFixed(3);
    for (const k of THR_KEYS) {
      const v = work.thr[k].v[wl];
      box.querySelector(`#t_${k}_on`).checked = work.thr[k].on;
      box.querySelector(`#t_${k}`).value = (k.startsWith('spanLen') ? v * U.f : v).toFixed(k === 'refl' || k === 'orl' ? 1 : 3);
    }
  };
  const read = (box) => {
    work.ior[wl] = clamp(num(box, 'c_ior', work.ior[wl]), 1.3, 1.7);
    work.rbs[wl] = clamp(num(box, 'c_rbs', work.rbs[wl]), -100, -60);
    work.helix = clamp(num(box, 'c_helix', work.helix), 0, 10);
    work.includeStart = chk(box, 'c_incS'); work.includeEnd = chk(box, 'c_incE');
    work.macro.enabled = chk(box, 'c_mac'); work.macro.delta = Math.max(0.01, num(box, 'c_macD', 0.5));
    work.det.splice = Math.max(0.01, num(box, 'd_spl', 0.02)); work.det.refl = clamp(num(box, 'd_ref', -72), -80, -11); work.det.eof = clamp(num(box, 'd_eof', 5), 1, 20);
    for (const k of THR_KEYS) {
      const t = work.thr[k], scale = k.startsWith('spanLen') ? U.f : 1;
      t.on = chk(box, `t_${k}_on`);
      let v = num(box, `t_${k}`, t.v[wl] * scale) / scale;
      if (k !== 'refl') v = Math.max(0, v);
      t.v[wl] = v;
    }
  };
  const r = await openDialog({
    title: 'Configuración de la prueba', html, width: 700,
    onOpen: (box) => {
      fill(box);
      for (const id of ['#c_wl', '#t_wl']) box.querySelector(id).addEventListener('change', (e) => { read(box); wl = +e.target.value; fill(box); });
      box.querySelector('#t_copyWl').addEventListener('click', async () => {
        read(box);
        const others = ALL_WLS.filter(w => w !== wl);
        const rr = await openDialog({
          title: 'Copiar a otras longitudes de onda', width: 380,
          html: `<p>Copiar los umbrales de <b>${wl} nm</b> a:</p>${others.map(w => `<label class="chk-line"><input type="checkbox" class="cw" value="${w}"> ${w} nm</label>`).join('')}`,
          buttons: [{ label: 'Seleccionar todo', left: true, keepOpen: true, action: (b) => b.querySelectorAll('.cw').forEach(c => { c.checked = true; }) }, { label: 'Aceptar', value: 'ok', primary: true }, { label: 'Cancelar', value: 'c' }],
        });
        if (rr.value !== 'ok') return;
        const dest = [...rr.box.querySelectorAll('.cw')].filter(c => c.checked).map(c => +c.value);
        if (!dest.length) return;
        for (const k of THR_KEYS) for (const w of dest) work.thr[k].v[w] = work.thr[k].v[wl];
        toast(`Umbrales de ${wl} nm copiados a ${dest.join(', ')} nm`);
      });
      box.querySelector('#c_target').addEventListener('change', (e) => { target = e.target.value; work = load(); fill(box); });
      box.querySelector('#c_iorDist').addEventListener('click', async () => {
        if (target !== 'cur') return msgBox('Esta función calcula el IOR a partir de la longitud del tramo de la adquisición actual. Seleccione «Adquisición actual».');
        const tr = S.meas.traces[wl]; if (!tr || !tr.analysis) return msgBox(`No hay traza analizada a ${wl} nm.`);
        read(box);
        const sp = buildRows(tr, S.meas.settings, false).span;
        const rr = await openDialog({ title: 'Establecer IOR por distancia', width: 420, html: `<p>Longitud medida del tramo: <b>${fmtDist(sp.len)} ${U.label}</b></p><div class="form-grid"><label>Distancia real (${U.label})</label><input type="number" step="0.0001" id="ior_d" value="${fmtDist(sp.len)}"></div>`, buttons: [{ label: 'Aceptar', value: 'ok', primary: true }, { label: 'Cancelar', value: 'c' }] });
        if (rr.value !== 'ok') return;
        const real = num(rr.box, 'ior_d', 0) / U.f; if (real <= 0) return;
        const physLen = sp.len * S.meas.settings.ior[wl];
        work.ior[wl] = clamp(physLen / real, 1.3, 1.7); fill(box);
      });
    },
    buttons: [
      { label: 'Volver a conf. de fábrica', left: true, keepOpen: true, action: (box) => {
        // Solo reinicia los valores de la pestaña visible (manual p. 36, 38 y 46)
        read(box);
        const f = factorySettings(), pane = box.querySelector('.dlg-tab.active')?.dataset.pane;
        if (pane === 'span') { work.ior = f.ior; work.rbs = f.rbs; work.helix = f.helix; work.includeStart = f.includeStart; work.includeEnd = f.includeEnd; work.macro = f.macro; }
        else if (pane === 'det') work.det = f.det;
        else if (pane === 'pf') work.thr = f.thr;
        fill(box);
      } },
      { label: 'Copiar a la otra adquisición', keepOpen: true, action: async (box) => {
        read(box);
        if (!hasCur) return msgBox('No hay adquisición actual a la que copiar.');
        const dest = target === 'cur' ? 'siguiente' : 'actual';
        if ((await askBox(`¿Copiar la definición de tramo y los umbrales a la adquisición ${dest}?`, ['Sí', 'No'])) !== 'Sí') return;
        if (target === 'cur') { S.nextSettings = clone(work); LS.set('nextSettings', S.nextSettings); }
        else { applySettingsToCurrent(work); refreshAll(); }
        toast(`Configuración copiada a la adquisición ${dest}`);
      } },
      { label: 'Aceptar', value: 'ok', primary: true, action: (box) => { read(box); } }, { label: 'Cancelar', value: 'cancel' },
    ],
  });
  if (r.value !== 'ok') return;
  if (target === 'next') { S.nextSettings = clone(work); LS.set('nextSettings', S.nextSettings); toast('Configuración guardada para la adquisición siguiente'); }
  else {
    const anyMod = Object.values(S.meas.traces).some(t => t.analysis && t.analysis.events.some(e => e.modified || e.added || e.comment));
    if (anyMod && (await askBox('Se volverán a analizar las trazas y se perderán los eventos modificados o insertados manualmente. ¿Continuar?', ['Sí', 'No'])) !== 'Sí') return;
    applySettingsToCurrent(work); toast('Configuración aplicada: trazas analizadas de nuevo');
  }
  refreshAll();
}

