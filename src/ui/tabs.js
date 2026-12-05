import { buildRows } from '../core/analysis.js';
import { $, $$ } from '../core/util.js';
import { S } from '../state.js';
import { setGraphFull } from './acquisition.js';
import { renderEvents } from './eventsTab.js';
import { drawAll } from './graph.js';
import { renderMeasButtons, renderMeasResults } from './measTab.js';
import { renderSource } from './sourceTab.js';
import { renderSummary } from './summaryTab.js';
import { curMeas, curTrace, toast } from './ui.js';

/* =====================================================================
   PESTAÑAS
   ===================================================================== */
export function setTab(t) {
  if (S.acq && t === 'Fuente') return toast('La fuente no está disponible durante la adquisición');
  S.tab = t;
  $$('.ui-tab').forEach(b => b.classList.toggle('active', b.dataset.tab === t));
  $$('.tab-panel').forEach(p => p.classList.toggle('active', p.dataset.panel === t));
  if (t !== 'Eventos' && S.tableFull) { S.tableFull = false; $('#workspace').classList.remove('table-full'); }
  if (S.graphFull && t !== 'OTDR') setGraphFull(false);
  renderPanel(t); drawAll();
}
$$('.ui-tab').forEach(tab => tab.addEventListener('click', () => setTab(tab.dataset.tab)));
export function renderPanel(t) {
  if (t === 'Eventos') renderEvents();
  else if (t === 'Mediciones') { ensureRows(); renderMeasButtons(); renderMeasResults(); }
  else if (t === 'Resumen') renderSummary();
  else if (t === 'Fuente') renderSource();
  else ensureRows();
}
export function ensureRows() {
  const tr = curTrace(); const m = curMeas();
  if (!tr || !tr.analysis) { S.rows = null; return; }
  S.rows = buildRows(tr, m.settings, S.linear ? true : S.prefs.showSections).rows;
}

