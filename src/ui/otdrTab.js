import { DUR_ITEMS, PORTS, PULSE_ITEMS, PULSE_LIMITS, RANGE_ITEMS } from '../core/constants.js';
import { $, $$, clamp } from '../core/util.js';
import { S, pset } from '../state.js';
import { drawAll } from './graph.js';
import { renderSource } from './sourceTab.js';
import { renderPanel } from './tabs.js';
import { toast } from './ui.js';

/* =====================================================================
   PESTAÑA OTDR: diales, longitudes de onda, puerto
   ===================================================================== */
const DIALS = {
  range: { stage: 'dialStageRange', knob: 'knobRange', items: RANGE_ITEMS, key: 'r', radius: 54, dot: 41, w: 168, name: 'Alcance', unit: 'km' },
  pulse: { stage: 'dialStagePulse', knob: 'knobPulse', items: PULSE_ITEMS, key: 'p', radius: 65, dot: 49, w: 206, name: 'Pulso', unit: '' },
  duration: { stage: 'dialStageDuration', knob: 'knobDuration', items: DUR_ITEMS, key: 'd', radius: 54, dot: 41, w: 168, name: 'Duración', unit: 's' },
};
function dialAllowed(name, idx) { if (name !== 'pulse') return true; const [mn, mx] = PULSE_LIMITS[pset(S.selWl).r]; return idx >= mn && idx <= mx; }
export function initDial(name) {
  const cfg = DIALS[name]; const stage = $('#' + cfg.stage); const knob = $('#' + cfg.knob);
  const cx = cfg.w / 2, cy = 84;
  cfg.items.forEach((item, idx) => {
    const rad = item.angle * Math.PI / 180;
    const dot = document.createElement('div'); dot.className = 'dial-dot'; dot.dataset.idx = idx;
    dot.style.left = `${cx + Math.cos(rad) * cfg.dot}px`; dot.style.top = `${cy + Math.sin(rad) * cfg.dot}px`; stage.appendChild(dot);
    const lbl = document.createElement('div'); lbl.className = 'dial-tick-label'; lbl.textContent = item.label; lbl.dataset.idx = idx;
    const rx = cfg.radius + Math.abs(Math.cos(rad)) * 10, ry = cfg.radius + 2;
    lbl.style.left = `${cx + Math.cos(rad) * rx}px`; lbl.style.top = `${cy + Math.sin(rad) * ry}px`;
    lbl.addEventListener('click', (e) => { e.stopPropagation(); if (!dialAllowed(name, idx)) return toast('Ancho de pulso no disponible para este alcance'); setDial(name, idx); });
    stage.appendChild(lbl);
  });
  knob.addEventListener('click', () => {
    const cur = pset(S.selWl)[cfg.key]; let n = cur;
    for (let k = 1; k <= cfg.items.length; k++) { const c = (cur + k) % cfg.items.length; if (dialAllowed(name, c)) { n = c; break; } }
    setDial(name, n);
  });
}
function setDial(name, idx) {
  const cfg = DIALS[name]; const p = pset(S.selWl);
  p[cfg.key] = idx;
  if (name === 'range') { const [mn, mx] = PULSE_LIMITS[idx]; p.p = clamp(p.p, mn, mx); }
  if ((name === 'range' || name === 'pulse') && S.auto) { S.auto = false; $('#btnAuto').classList.remove('active-orange'); toast('Configuración manual: AUTO desactivado'); }
  else toast(`${cfg.name}: ${cfg.items[idx].label} ${cfg.unit}`.trim());
  if (S.acq && S.acq.mode === 'avg' && name === 'duration') toast(`Duración: ${cfg.items[idx].label} s (no reinicia la adquisición)`);
  refreshDials(); drawAll();
}
export function refreshDials() {
  const p = pset(S.selWl);
  for (const name of Object.keys(DIALS)) {
    const cfg = DIALS[name]; const stage = $('#' + cfg.stage); const idx = p[cfg.key];
    $('#' + cfg.knob).style.transform = `rotate(${cfg.items[idx].angle + 90}deg)`;
    $('#' + cfg.knob).classList.toggle('auto-mode', S.auto && name !== 'duration');
    $$('.dial-tick-label', stage).forEach(el => { const i = +el.dataset.idx; el.classList.toggle('active-val', i === idx); el.classList.toggle('disabled', !dialAllowed(name, i)); });
    $$('.dial-dot', stage).forEach(el => { const i = +el.dataset.idx; el.classList.toggle('active-dot', i === idx); el.classList.toggle('disabled', !dialAllowed(name, i)); });
  }
}

export function renderWlList() {
  const box = $('#wavelengthList'); box.innerHTML = '';
  for (const wl of PORTS[S.port].wls) {
    const row = document.createElement('div');
    row.className = 'wl-row' + (S.selWl === wl ? ' selected' : '') + (S.acq && S.acq.wl === wl ? ' acquiring' : '');
    row.innerHTML = `<div class="chk-3d${S.wlChecked[wl] ? ' checked' : ''}"></div><span>${wl} nm</span>`;
    row.querySelector('.chk-3d').addEventListener('click', (e) => {
      e.stopPropagation();
      if (S.acq && S.acq.mode === 'avg') return toast('No se puede cambiar la selección durante la adquisición');
      S.wlChecked[wl] = !S.wlChecked[wl]; renderWlList(); toast(`${wl} nm: ${S.wlChecked[wl] ? 'seleccionada' : 'no seleccionada'}`);
    });
    row.addEventListener('click', () => selectWl(wl));
    box.appendChild(row);
  }
  $('#portFiberSelect').value = S.port;
  $('#portFiberSelect').disabled = !!S.acq;
}
export function selectWl(wl) {
  if (S.acq && S.acq.mode === 'avg') return toast('Longitud de onda en adquisición: espere o detenga la prueba');
  S.selWl = wl;
  if (S.meas && S.meas.traces[wl]) { S.cur = { src: 'main', wl }; S.selRow = -1; }
  renderWlList(); refreshDials(); renderPanel(S.tab); drawAll();
  if (S.acq && S.acq.mode === 'rt') toast(`Monitoreo en tiempo real: ${wl} nm`); else toast(`Longitud de onda resaltada: ${wl} nm`);
}
$('#portFiberSelect').addEventListener('change', (e) => {
  if (S.acq) { e.target.value = S.port; return; }
  S.port = e.target.value; S.selWl = PORTS[S.port].wls[0];
  if (!PORTS[S.port].wls.includes(S.source.wl)) S.source.wl = PORTS[S.port].wls[0];
  renderWlList(); refreshDials(); renderSource(); drawAll();
  toast(`Puerto/Fibra: ${PORTS[S.port].label}${S.ports[S.port].connected ? '' : ' — sin latiguillo conectado'}`);
});

