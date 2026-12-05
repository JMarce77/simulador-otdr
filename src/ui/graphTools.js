import { deadZone, yAt } from '../core/analysis.js';
import { levelAt } from '../core/model.js';
import { $, $$, clamp } from '../core/util.js';
import { S } from '../state.js';
import { selectRow } from './eventsTab.js';
import { drawAll, plotGeom, visibleMarkers } from './graph.js';
import { renderMeasButtons, renderMeasResults } from './measTab.js';
import { ensureRows } from './tabs.js';
import { canvas, curTrace, fullView, getView, toast } from './ui.js';

/* =====================================================================
   INTERACCIÓN CON EL GRÁFICO (herramientas de zoom y marcadores)
   ===================================================================== */
function geomNow() { return plotGeom(canvas.clientWidth, canvas.clientHeight, getView(), false); }
function canvasPos(e) {
  const r = canvas.getBoundingClientRect();
  return { px: (e.clientX - r.left) * canvas.clientWidth / r.width, py: (e.clientY - r.top) * canvas.clientHeight / r.height };
}
function limitView(v) {
  const tr = curTrace(); const R = tr ? tr.range : 1;
  if (v.x1 - v.x0 < 0.0004) { const c = (v.x0 + v.x1) / 2; v.x0 = c - 0.0002; v.x1 = c + 0.0002; }
  if (v.y1 - v.y0 < 0.05) { const c = (v.y0 + v.y1) / 2; v.y0 = c - 0.025; v.y1 = c + 0.025; }
  if (v.x1 - v.x0 > R * 1.6) { const c = (v.x0 + v.x1) / 2; v.x0 = c - R * 0.8; v.x1 = c + R * 0.8; }
  return v;
}
function zoomAt(x, y, f) {
  const v = { ...getView() };
  if (S.zoomDir !== 'v') { v.x0 = x - (x - v.x0) * f; v.x1 = x + (v.x1 - x) * f; }
  if (S.zoomDir !== 'h') { v.y0 = y - (y - v.y0) * f; v.y1 = y + (v.y1 - y) * f; }
  S.view = limitView(v); drawAll();
}
function zoomFull() { S.view = null; drawAll(); }
function selectedTarget() {
  const tr = curTrace(); if (!tr) return null;
  if (S.rows && S.rows[S.selRow]) { const r = S.rows[S.selRow]; return r.kind === 'section' ? { x0: r.x0, x1: r.x1 } : { x: r.ev.pos }; }
  return { x: S.markers.A };
}
export function zoomEvent() {
  const tr = curTrace(); if (!tr) return toast('No hay traza');
  const t = selectedTarget(); const dz = deadZone(tr);
  let x0, x1, c;
  if (t.x0 != null) { const len = t.x1 - t.x0; x0 = t.x0 - len * 0.08; x1 = t.x1 + len * 0.08; c = (t.x0 + t.x1) / 2; }
  else { const half = Math.max(dz * 8, tr.range * 0.004, 0.004); x0 = t.x - half; x1 = t.x + half; c = t.x; }
  let L = levelAt(tr, Math.max(0, c - 1e-7)); if (!isFinite(L)) L = yAt(tr, c);
  let ymx = -99, ymn = 99;
  for (let i = Math.max(0, Math.floor(x0 / tr.dx)); i <= Math.min(tr.N - 1, Math.ceil(x1 / tr.dx)); i++) { ymx = Math.max(ymx, tr.y[i]); ymn = Math.min(ymn, tr.y[i]); }
  const y0 = Math.max(Math.min(L - 3, ymn - 0.5), -1.5), y1 = Math.min(Math.max(L + 3, ymx + 0.8), L + 16);
  S.view = limitView({ x0, x1, y0, y1 }); drawAll();
}
function hitMarker(px) {
  const g = geomNow(); let best = null, bd = 8;
  for (const m of visibleMarkers()) { const d = Math.abs(g.X(S.markers[m]) - px); if (d < bd) { bd = d; best = m; } }
  return best;
}
function hitEvent(px) {
  const tr = curTrace(); if (!tr || !tr.analysis || !S.rows) return -1;
  const g = geomNow(); let best = -1, bd = 9;
  S.rows.forEach((r, k) => { if (r.kind !== 'event') return; const d = Math.abs(g.X(r.ev.pos) - px); if (d < bd) { bd = d; best = k; } });
  return best;
}
export function constrainMarkers(moved) {
  const tr = curTrace(); const R = tr ? tr.range : 1; const mk = S.markers;
  for (const k of ['a', 'A', 'B', 'b']) mk[k] = clamp(mk[k], 0, R);
  if (moved === 'A' || moved === 'a') { if (mk.a > mk.A) mk.a = mk.A; if (mk.A > mk.B) mk.B = mk.A; if (mk.B > mk.b) mk.b = mk.B; }
  else { if (mk.b < mk.B) mk.b = mk.B; if (mk.B < mk.A) mk.A = mk.B; if (mk.A < mk.a) mk.a = mk.A; }
}

canvas.addEventListener('pointerdown', (e) => {
  if (!curTrace()) return;
  const p = canvasPos(e); const g = geomNow();
  const x = g.ix(p.px), y = g.iy(p.py);
  canvas.setPointerCapture(e.pointerId);
  switch (S.tool) {
    case 'cursor': {
      const mk = hitMarker(p.px);
      if (mk) { S.drag = { type: 'marker', mk }; if (S.tab === 'Mediciones') { S.mkSel = { [mk]: true }; renderMeasButtons(); } return; }
      ensureRows();
      const k = hitEvent(p.px);
      if (k >= 0) { selectRow(k, true); return; }
      const target = S.tab === 'Mediciones' ? (Object.keys(S.mkSel).find(m => S.mkSel[m] && visibleMarkers().includes(m)) || 'A') : 'A';
      S.markers[target] = x; constrainMarkers(target); S.drag = { type: 'marker', mk: target }; drawAll();
      return;
    }
    case 'pan': S.drag = { type: 'pan', sx: p.px, sy: p.py, view: { ...getView() }, g }; return;
    case 'zoom-box': S.drag = { type: 'box', x0: p.px, y0: p.py, x1: p.px, y1: p.py }; return;
    case 'zoom-in': zoomAt(x, y, 0.5); return;
    case 'zoom-out': zoomAt(x, y, 2); return;
  }
});
canvas.addEventListener('pointermove', (e) => {
  const d = S.drag; if (!d) return;
  const p = canvasPos(e);
  if (d.type === 'marker') { const g = geomNow(); S.markers[d.mk] = g.ix(p.px); constrainMarkers(d.mk); drawAll(); }
  else if (d.type === 'pan') {
    const v = d.view, g = d.g;
    const dxk = (p.px - d.sx) / g.pw * (v.x1 - v.x0), dyk = (p.py - d.sy) / g.ph * (v.y1 - v.y0);
    S.view = { x0: v.x0 - dxk, x1: v.x1 - dxk, y0: v.y0 + dyk, y1: v.y1 + dyk }; drawAll();
  } else if (d.type === 'box') { d.x1 = p.px; d.y1 = p.py; drawAll(); }
});
canvas.addEventListener('pointerup', () => {
  const d = S.drag; S.drag = null;
  if (d && d.type === 'box') {
    const g = geomNow();
    if (Math.abs(d.x1 - d.x0) > 6 || Math.abs(d.y1 - d.y0) > 6) {
      const v = { ...getView() };
      if (S.zoomDir !== 'v') { v.x0 = g.ix(Math.min(d.x0, d.x1)); v.x1 = g.ix(Math.max(d.x0, d.x1)); }
      if (S.zoomDir !== 'h') { v.y0 = g.iy(Math.max(d.y0, d.y1)); v.y1 = g.iy(Math.min(d.y0, d.y1)); }
      S.view = limitView(v);
    }
    drawAll();
  }
  if (d && d.type === 'marker' && S.tab === 'Mediciones') renderMeasResults();
});
canvas.addEventListener('wheel', (e) => {
  if (!curTrace()) return; e.preventDefault();
  const p = canvasPos(e); const g = geomNow(); zoomAt(g.ix(p.px), g.iy(p.py), e.deltaY > 0 ? 1.25 : 0.8);
}, { passive: false });
$('#minimapCanvas').addEventListener('dblclick', zoomFull);
$('#minimapCanvas').addEventListener('click', (e) => {
  if (!S.view) return; const r = e.target.getBoundingClientRect();
  const fv = fullView(); const x = fv.x0 + (e.clientX - r.left) / r.width * (fv.x1 - fv.x0);
  const v = S.view; const half = (v.x1 - v.x0) / 2; S.view = { ...v, x0: x - half, x1: x + half }; drawAll();
});

/* Barra de 7 herramientas */
export function updateToolsState() {
  $$('#graphTools .tool-btn-3d').forEach(b => b.classList.toggle('active-tool', b.dataset.tool === S.tool));
  $('#zoomDirBadge').textContent = S.zoomDir === 'h' ? '↔' : S.zoomDir === 'v' ? '↕' : '';
  canvas.style.cursor = S.tool === 'pan' ? 'grab' : S.tool === 'cursor' ? 'default' : 'crosshair';
}
let lpTimer = null, lpFired = false;
$$('#graphTools .tool-btn-3d').forEach(btn => {
  const tool = btn.dataset.tool;
  if (tool === 'zoom-box') {
    btn.addEventListener('pointerdown', () => { lpFired = false; lpTimer = setTimeout(() => { lpFired = true; openZoomDirMenu(btn); }, 550); });
    btn.addEventListener('pointerup', () => clearTimeout(lpTimer));
    btn.addEventListener('pointerleave', () => clearTimeout(lpTimer));
    btn.addEventListener('contextmenu', (e) => { e.preventDefault(); openZoomDirMenu(btn); });
  }
  btn.addEventListener('click', () => {
    if (tool === 'zoom-box' && lpFired) return;
    if (tool === 'zoom-1-1') { zoomFull(); toast('Vista completa'); return; }
    if (tool === 'zoom-event') { zoomEvent(); toast('Ampliar el evento seleccionado'); return; }
    S.tool = tool; updateToolsState();
    if (tool === 'zoom-in' || tool === 'zoom-out') {
      const v = getView(); const t = curTrace();
      if (t) { const mx = S.markers.A >= v.x0 && S.markers.A <= v.x1 ? S.markers.A : (v.x0 + v.x1) / 2; zoomAt(mx, (v.y0 + v.y1) / 2, tool === 'zoom-in' ? 0.5 : 2); }
      toast(tool === 'zoom-in' ? 'Ampliar: pulse sobre el gráfico para ampliar ×2 alrededor del punto' : 'Reducir: pulse sobre el gráfico para reducir ×2');
    } else toast(btn.title);
  });
});
function openZoomDirMenu(btn) {
  const menu = $('#zoomDirMenu');
  menu.style.display = 'block'; menu.style.right = '4px'; menu.style.top = (btn.offsetTop + 2) + 'px';
  $$('button', menu).forEach(b => b.classList.toggle('sel', b.dataset.dir === S.zoomDir));
}
$$('#zoomDirMenu button').forEach(b => b.addEventListener('click', () => {
  S.zoomDir = b.dataset.dir; S.tool = 'zoom-box'; $('#zoomDirMenu').style.display = 'none'; updateToolsState();
  toast('Dirección de zoom: ' + b.textContent.replace(/^[^A-Za-zÁ-ú]+/, ''));
}));
document.addEventListener('pointerdown', (e) => { if (!e.target.closest('#zoomDirMenu') && !e.target.closest('[data-tool="zoom-box"]')) $('#zoomDirMenu').style.display = 'none'; });

