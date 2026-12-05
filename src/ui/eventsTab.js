import { buildRows, evTypeName } from '../core/analysis.js';
import { $, $$, esc } from '../core/util.js';
import { S } from '../state.js';
import { drawAll } from './graph.js';
import { constrainMarkers, zoomEvent } from './graphTools.js';
import { curMeas, curTrace, f1, f3, fmtDist, toast, unitLabel } from './ui.js';

/* ---------------- Eventos ---------------- */
function evIcon(ev) {
  const t = ev.type; let p = '';
  if (t === 'launch') p = '<path d="M2 3v8M2 7h18" stroke="#1d4987" stroke-width="1.6" fill="none"/><path d="M6 4l3 3-3 3" fill="#1d4987"/>';
  else if (t === 'reflective') p = '<path d="M1 6h7l2-5 2 11 1-5h8" stroke="#111" stroke-width="1.4" fill="none"/>';
  else if (t === 'nonreflective') p = '<path d="M1 4h9v6h11" stroke="#111" stroke-width="1.5" fill="none"/>';
  else if (t === 'positive') p = '<path d="M1 10h9V4h11" stroke="#111" stroke-width="1.5" fill="none"/>';
  else if (t === 'merged') p = '<path d="M1 4h5l2-3 2 9 2-3 1 4h8" stroke="#111" stroke-width="1.4" fill="none"/><circle cx="18" cy="4" r="2" fill="#1d4987"/>';
  else if (t === 'end') p = ev.reflective ? '<path d="M1 7h7l2-6 2 12h9" stroke="#b01c1c" stroke-width="1.5" fill="none"/>' : '<path d="M1 4h8l2 9h10" stroke="#b01c1c" stroke-width="1.5" fill="none"/>';
  else if (t === 'analysisEnd') p = '<path d="M1 5h9" stroke="#111" stroke-width="1.5"/><path d="M11 2v10M14 2v10" stroke="#555" stroke-width="1.4"/>';
  return `<svg class="ev-ico" viewBox="0 0 22 14">${p}</svg>`;
}
function rowTooltip(r) {
  if (r.kind === 'section') return `Sección de fibra: ${fmtDist(r.len)} ${unitLabel()}`;
  const ev = r.ev; let s = evTypeName(ev);
  if (ev.sub) s += '\nSubeventos:\n' + ev.sub.map(x => ` · ${fmtDist(x.pos)} ${unitLabel()} — ${evTypeName(x)}${x.loss != null ? ', ' + x.loss.toFixed(3) + ' dB' : ''}`).join('\n');
  if (ev.macro) s += '\nMacrocurvatura detectada';
  if (r.isStart) s += '\nInicio de tramo'; if (r.isEnd) s += '\nFinal de tramo';
  if (ev.modified) s += '\n(*: Modificado)'; if (ev.added) s += '\n(*: Añadido)';
  if (ev.comment) s += '\nComentario: ' + ev.comment;
  return s;
}
export function renderEvents() {
  const wrap = $('#eventsTableWrap'); const lv = $('#linearView');
  const tr = curTrace(); const m = curMeas();
  wrap.style.display = S.linear ? 'none' : 'block'; lv.style.display = S.linear ? 'flex' : 'none';
  $('#evLinear').classList.toggle('on', S.linear);
  $('#evFull').textContent = S.tableFull ? '▼ Normal' : '▲ Tabla';
  if (!tr || !tr.analysis) {
    S.rows = null;
    const note = !tr ? 'No hay ninguna traza. Pulse Iniciar para adquirir o abra un archivo de medición.' : S.acq && S.acq.mode === 'avg' ? 'La tabla de eventos aparecerá al finalizar el análisis.' : 'Las trazas en tiempo real no se pueden analizar.';
    wrap.innerHTML = `<div class="empty-note">${note}</div>`; lv.innerHTML = `<div class="empty-note">${note}</div>`;
    return;
  }
  const { rows } = buildRows(tr, m.settings, S.linear ? true : S.prefs.showSections);
  S.rows = rows;
  if (S.linear) return renderLinear(rows);
  const showAtt = S.prefs.showSections;
  let h = `<table class="otdr-table"><thead><tr><th>N.º</th><th>Tipo</th><th>Pos. (${unitLabel()})</th><th>Pérdida (dB)</th><th>Reflect. (dB)</th>${showAtt ? '<th>At. (dB/km)</th>' : ''}<th>Acum. (dB)</th></tr></thead><tbody>`;
  rows.forEach((r, k) => {
    const cls = [r.kind === 'section' ? 'section' : '', r.excluded ? 'excluded' : '', k === S.selRow ? 'sel' : ''].join(' ');
    if (r.kind === 'section') {
      h += `<tr class="${cls}" data-k="${k}" title="${esc(rowTooltip(r))}"><td class="c">(${fmtDist(r.len)})</td><td class="c">—</td><td></td><td>${f3(r.loss)}</td><td></td>${showAtt ? `<td class="${r.fail.att ? 'fail' : ''}">${f3(r.att)}</td>` : ''}<td>${r.cum != null ? f3(r.cum) : ''}</td></tr>`;
    } else {
      const ev = r.ev;
      const num = (r.num != null ? r.num : '–') + (ev.added ? '*' : '') + (ev.comment ? ' <span class="cmt">▼</span>' : '');
      const span = r.isStart ? ' <b style="color:#b01c1c">⊳</b>' : r.isEnd ? ' <b style="color:#b01c1c">⊲</b>' : '';
      h += `<tr class="${cls}" data-k="${k}" title="${esc(rowTooltip(r))}"><td class="c">${num}</td><td class="l">${evIcon(ev)}${ev.modified ? '*' : ''}${ev.macro ? ' <span style="color:#e8590c">◠</span>' : ''}${span}</td><td>${fmtDist(r.pos)}</td><td class="${r.fail.loss ? 'fail' : ''}">${f3(ev.loss)}</td><td class="${r.fail.refl ? 'fail' : ''}">${ev.refl != null ? f1(ev.refl) : '—'}</td>${showAtt ? '<td></td>' : ''}<td>${r.cum != null ? f3(r.cum) : ''}</td></tr>`;
    }
  });
  h += '</tbody></table>';
  wrap.innerHTML = h;
  $$('tr[data-k]', wrap).forEach(tr => tr.addEventListener('click', () => selectRow(+tr.dataset.k)));
  const sel = $('tr.sel', wrap); if (sel) sel.scrollIntoView({ block: 'nearest' });
}
function renderLinear(rows) {
  const lv = $('#linearView'); lv.innerHTML = '';
  rows.forEach((r, k) => {
    const el = document.createElement('div'); el.className = 'lv-item';
    if (r.kind === 'event') {
      const fail = r.fail.loss || r.fail.refl; const na = r.excluded;
      el.innerHTML = `<div class="lv-box ${na ? 'na' : fail ? 'fail' : ''} ${k === S.selRow ? 'sel' : ''}" title="${esc(rowTooltip(r))}">${evIcon(r.ev)}<span>${r.num ?? '–'}${r.ev.comment ? ' <span style="color:#d61c1c">▼</span>' : ''}</span><span>${r.ev.loss != null ? r.ev.loss.toFixed(2) + ' dB' : (r.ev.refl != null ? r.ev.refl.toFixed(1) + ' dB' : '')}</span>${r.ev.macro ? '<span style="color:#e8590c">◠</span>' : ''}</div>`;
    } else {
      el.innerHTML = `<div class="lv-line ${r.excluded ? 'na' : r.fail.att ? 'fail' : ''} ${k === S.selRow ? 'sel' : ''}" title="${esc(rowTooltip(r))}">${fmtDist(r.len, 3)} ${unitLabel()}</div>`;
    }
    el.firstChild.addEventListener('click', () => selectRow(k));
    lv.appendChild(el);
  });
  const sel = $('.sel', lv); if (sel) sel.scrollIntoView({ inline: 'center', block: 'nearest' });
}
export function selectRow(k, fromGraph) {
  if (!S.rows || !S.rows[k]) return;
  S.selRow = k; const r = S.rows[k];
  if (r.kind === 'event') S.markers.A = r.ev.pos; else { S.markers.A = r.x0; S.markers.B = r.x1; }
  constrainMarkers('A');
  if (S.prefs.zoomOnSelect && S.tab === 'Eventos' && !fromGraph) zoomEvent();
  if (S.tab === 'Eventos') renderEvents();
  if (fromGraph) toast(`${r.kind === 'event' ? evTypeName(r.ev) : 'Sección'} — ${fmtDist(r.kind === 'event' ? r.pos : r.len)} ${unitLabel()}`);
  drawAll();
}
$('#evLinear').addEventListener('click', () => { S.linear = !S.linear; S.selRow = -1; renderEvents(); drawAll(); });
$('#evFull').addEventListener('click', () => { S.tableFull = !S.tableFull; $('#workspace').classList.toggle('table-full', S.tableFull); renderEvents(); drawAll(); });

