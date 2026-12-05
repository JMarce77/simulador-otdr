import { buildRows, computeORL, deadZone, measure4pt, measureSection, yAt } from '../core/analysis.js';
import { $, $$ } from '../core/util.js';
import { S } from '../state.js';
import { drawAll, visibleMarkers } from './graph.js';
import { constrainMarkers } from './graphTools.js';
import { ensureRows } from './tabs.js';
import { curMeas, curTrace, f1, f3, fmtDist, getView, toast, unitLabel } from './ui.js';

/* ---------------- Mediciones ---------------- */
export function renderMeasButtons() {
  $$('[data-mmode]').forEach(b => b.classList.toggle('on', b.dataset.mmode === S.measMode));
  const vis = visibleMarkers();
  $$('#markerSelRow [data-mk]').forEach(b => { const m = b.dataset.mk; b.classList.toggle('on', !!S.mkSel[m]); b.disabled = !vis.includes(m); });
}
export function renderMeasResults() {
  const box = $('#measResults'); const tr = curTrace(); const m = curMeas();
  if (!tr) { box.innerHTML = '<div class="empty-note" style="grid-column:1/-1">Sin traza</div>'; return; }
  const mk = S.markers;
  const an = tr.analysis; const sp = an ? buildRows(tr, m.settings, false).span : null;
  const st = sp ? sp.startPos : 0;
  const cell = (k, v) => `<div class="cell"><div class="k">${k}</div><div class="v">${v}</div></div>`;
  const pA = yAt(tr, mk.A), pB = yAt(tr, mk.B);
  let h = cell(`A (${unitLabel()})`, fmtDist(mk.A - st)) + cell('Potencia en A (dB)', f3(pA)) + cell(`A–B (${unitLabel()})`, fmtDist(mk.B - mk.A));
  h += cell(`B (${unitLabel()})`, fmtDist(mk.B - st)) + cell('Potencia en B (dB)', f3(pB)) + cell('Dif. potencia A–B (dB)', f3(pA - pB));
  if (S.measMode === 'event') {
    const r = measure4pt(tr, mk, m.settings);
    h += cell(`a (${unitLabel()})`, fmtDist(mk.a - st)) + cell('Pérdida evento 4 puntos (dB)', f3(r.loss)) + cell('Reflectancia máx. (dB)', r.refl != null ? f1(r.refl) : '—');
    h += cell(`b (${unitLabel()})`, fmtDist(mk.b - st));
  } else if (S.measMode === 'section') {
    const r = measureSection(tr, mk);
    h += cell('Pérdida A-B LSA (dB)', f3(r.loss)) + cell('Atenuación A-B LSA (dB/km)', f3(r.att));
  } else {
    const orlAB = computeORL(tr, m.settings, Math.min(mk.A, mk.B), Math.max(mk.A, mk.B));
    h += cell('ORL A-B (dB)', f1(orlAB)) + cell('ORL total del tramo (dB)', sp ? f1(sp.orl) : '—');
  }
  box.innerHTML = h;
}
$$('[data-mmode]').forEach(b => b.addEventListener('click', () => {
  S.measMode = b.dataset.mmode;
  if (S.measMode !== 'event') { delete S.mkSel.a; delete S.mkSel.b; }
  if (!Object.values(S.mkSel).some(Boolean)) S.mkSel = { A: true };
  renderMeasButtons(); renderMeasResults(); drawAll();
  toast({ event: 'Evento: marcadores a, A, B y b (pérdida en 4 puntos y reflectancia)', section: 'Sección: marcadores A y B (pérdida y atenuación LSA)', orl: 'ORL: marcadores A y B' }[S.measMode]);
}));
$$('#markerSelRow [data-mk]').forEach(b => b.addEventListener('click', () => { const m = b.dataset.mk; S.mkSel[m] = !S.mkSel[m]; if (!Object.values(S.mkSel).some(Boolean)) S.mkSel[m] = true; renderMeasButtons(); drawAll(); }));
function moveMarkers(dir) {
  const tr = curTrace(); if (!tr) return;
  const v = getView(); const step = Math.max(tr.dx, (v.x1 - v.x0) / 250) * dir;
  const sel = ['a', 'A', 'B', 'b'].filter(m => S.mkSel[m] && visibleMarkers().includes(m));
  if (!sel.length) return toast('Seleccione un marcador');
  const R = tr.range; if (sel.some(m => S.markers[m] + step < 0 || S.markers[m] + step > R)) return;
  sel.forEach(m => S.markers[m] += step);
  constrainMarkers(dir < 0 ? 'A' : 'B'); drawAll();
}
function repeatBtn(btn, fn) {
  let t1, t2;
  const stop = () => { clearTimeout(t1); clearInterval(t2); };
  btn.addEventListener('pointerdown', () => { fn(); t1 = setTimeout(() => { t2 = setInterval(fn, 45); }, 350); });
  btn.addEventListener('pointerup', stop); btn.addEventListener('pointerleave', stop);
}
repeatBtn($('#mkLeft'), () => moveMarkers(-1));
repeatBtn($('#mkRight'), () => moveMarkers(1));
export function autoMarkers() {
  const tr = curTrace(); if (!tr) return;
  ensureRows();
  const evs = tr.analysis ? tr.analysis.events : [];
  let i = -1;
  if (S.rows && S.rows[S.selRow] && S.rows[S.selRow].kind === 'event') i = S.rows[S.selRow].idx;
  if (i < 0) { i = evs.findIndex(e => e.type !== 'launch' && e.loss != null); if (i < 0) i = Math.min(1, evs.length - 1); }
  const dz = deadZone(tr);
  if (!evs.length || i < 0) { S.markers = { a: tr.range * 0.1, A: tr.range * 0.3, B: tr.range * 0.35, b: tr.range * 0.55 }; return; }
  const ev = evs[i]; const prev = evs[i - 1], next = evs[i + 1];
  const L = Math.max(tr.range * 0.03, dz * 10);
  const A = Math.max(0, ev.pos - 4 * tr.dx), B = ev.pos + dz * 1.5;
  const a = Math.max(prev ? prev.pos + dz * 2 : dz * 2, A - L);
  const b = Math.min(next ? next.pos - dz * 0.5 : tr.range, B + L);
  S.markers = { a: Math.min(a, A), A, B, b: Math.max(b, B) };
}
$('#mkAll').addEventListener('click', () => { autoMarkers(); S.measMode = 'event'; S.mkSel = { A: true }; renderMeasButtons(); renderMeasResults(); drawAll(); toast('Marcadores posicionados automáticamente'); });
document.addEventListener('keydown', (e) => {
  if (e.target.closest('input, textarea, select') || $('#dialogLayer').children.length) return;
  if (S.tab === 'Mediciones' && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) { e.preventDefault(); moveMarkers(e.key === 'ArrowLeft' ? -1 : 1); }
});

