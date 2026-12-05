import { buildRows } from '../core/analysis.js';
import { $, $$ } from '../core/util.js';
import { S } from '../state.js';
import { renderEvents, selectRow } from './eventsTab.js';
import { drawAll } from './graph.js';
import { setTab } from './tabs.js';
import { f1, f3, fmtDist, toast, unitLabel } from './ui.js';

/* ---------------- Resumen ---------------- */
export function renderSummary() {
  const wrap = $('#summaryWrap'); const m = S.meas;
  $('#sumMode').textContent = S.sumAbbrev ? 'Extendido' : 'Abreviado';
  if (!m) { wrap.innerHTML = '<div class="empty-note">No hay ninguna medición.</div>'; return; }
  if (m.rt) { wrap.innerHTML = '<div class="empty-note">Las trazas en tiempo real no se pueden analizar: el resumen no está disponible.</div>'; return; }
  const wls = Object.keys(m.traces).map(Number).sort((a, b) => a - b);
  const U = unitLabel();
  let h = `<table class="otdr-table"><thead><tr><th>Longitud de onda</th>${S.sumAbbrev ? '' : `<th>Longitud del tramo (${U})</th><th>Pérdida del tramo (dB)</th><th>ORL del tramo (dB)</th>`}<th>Estado</th></tr></thead><tbody>`;
  for (const wl of wls) {
    const tr = m.traces[wl];
    if (!tr.analysis) { h += `<tr><td class="c">${wl} nm</td>${S.sumAbbrev ? '' : '<td>—</td><td>—</td><td>—</td>'}<td class="c sum-unk">Desconocido</td></tr>`; continue; }
    const sp = buildRows(tr, m.settings).span;
    const stTxt = sp.status === 'pass' ? '<span class="sum-pass">✔ Correcto</span>' : sp.status === 'fail' ? `<span class="sum-fail" data-wl="${wl}">✖ Incorrecto</span>` : '<span class="sum-unk">? Desconocido</span>';
    h += `<tr class="${S.cur.wl === wl && S.cur.src === 'main' ? 'sel' : ''}" data-wl="${wl}"><td class="c">${wl} nm</td>${S.sumAbbrev ? '' : `<td class="${sp.fail.len ? 'fail' : ''}">${fmtDist(sp.len)}</td><td class="${sp.fail.loss ? 'fail' : ''}">${f3(sp.loss)}</td><td class="${sp.fail.orl ? 'fail' : ''}">${f1(sp.orl)}</td>`}<td class="c">${stTxt}</td></tr>`;
  }
  h += '</tbody></table>';
  if (m.settings.macro.enabled) {
    h += m.macros.length ? `<div class="macro-note"><b>Macrocurvaturas:</b> ${m.macros.map(x => `${fmtDist(x.pos)} ${U} (Δ ${x.delta.toFixed(3)} dB, ${x.wlA}/${x.wlB} nm)`).join(' · ')}</div>` : '<div class="macro-note">Ausencia de macrocurvaturas</div>';
  }
  wrap.innerHTML = h;
  $$('tr[data-wl]', wrap).forEach(r => r.addEventListener('click', (e) => {
    const wl = +r.dataset.wl;
    if (e.target.closest('.sum-fail')) return goToFirstFail(wl);
    S.cur = { src: 'main', wl }; S.selRow = -1; renderSummary(); drawAll();
  }));
}
$('#sumMode').addEventListener('click', () => { S.sumAbbrev = !S.sumAbbrev; renderSummary(); });
function goToFirstFail(wl) {
  S.cur = { src: 'main', wl }; S.selRow = -1; S.view = null;
  setTab('Eventos');
  const k = (S.rows || []).findIndex(r => !r.excluded && (r.fail.loss || r.fail.refl || r.fail.att));
  if (k >= 0) { if (S.prefs.zoomOnSelect) selectRow(k); else { S.selRow = k; renderEvents(); drawAll(); } }
  toast(`${wl} nm: primer resultado incorrecto`);
}

