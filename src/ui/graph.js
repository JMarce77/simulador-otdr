import { buildRows, globalStatus, yAt } from '../core/analysis.js';
import { MOD_ITEMS, PORTS, UNITS, fmtPulse } from '../core/constants.js';
import { levelAt, nominalL0 } from '../core/model.js';
import { $, clamp, esc, log10 } from '../core/util.js';
import { S, paramsOf } from '../state.js';
import { proposedName } from '../storage/files.js';
import { renderStart } from './acquisition.js';
import { updateToolsState } from './graphTools.js';
import { renderMeasResults } from './measTab.js';
import { refreshDials, renderWlList } from './otdrTab.js';
import { renderPanel } from './tabs.js';
import { canvas, curEntry, curTrace, fmtTime, fullView, getView, measOf, niceStep, theme, traceColor, visibleEntries } from './ui.js';

/* =====================================================================
   DIBUJO DEL GRÁFICO
   ===================================================================== */
const GP = { padL: 42, padR: 10, padT: 22, padB: 22 };
export function plotGeom(W, H, v, white) {
  const padT = white ? 10 : GP.padT;
  const pw = W - GP.padL - GP.padR, ph = H - padT - GP.padB;
  return {
    W, H, padL: GP.padL, padT, pw, ph, v,
    X: x => GP.padL + (x - v.x0) / (v.x1 - v.x0) * pw,
    Y: y => padT + ph - (y - v.y0) / (v.y1 - v.y0) * ph,
    ix: px => v.x0 + (px - GP.padL) / pw * (v.x1 - v.x0),
    iy: py => v.y0 + (padT + ph - py) / ph * (v.y1 - v.y0),
  };
}

export function drawGraph(opts = {}) {
  const cv = opts.canvas || canvas;
  const W = opts.width || cv.clientWidth, H = opts.height || cv.clientHeight;
  if (!W || !H) return null;
  const dpr = opts.canvas ? 1 : (window.devicePixelRatio || 1);
  if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
  const ctx = cv.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const th = theme(opts.white);
  const ents = opts.entries || visibleEntries();
  const cur = opts.cur || curEntry();
  const v = opts.view || (opts.entries ? fullView(ents) : getView());
  const g = plotGeom(W, H, v, opts.white);
  const { X, Y, pw, ph, padL, padT } = g;
  ctx.fillStyle = th.bg; ctx.fillRect(0, 0, W, H);
  $('#graphContainer').classList.toggle('dark', !opts.white && S.prefs.blackBg);

  // Cuadrícula y ejes
  const U = UNITS[S.prefs.unit];
  const xs = niceStep((v.x1 - v.x0) * U.f, 8);
  const xdec = Math.max(0, -Math.floor(log10(xs) + 1e-9));
  ctx.font = '11px Segoe UI, sans-serif'; ctx.lineWidth = 1;
  for (let u = Math.ceil(v.x0 * U.f / xs) * xs; u <= v.x1 * U.f + 1e-9; u += xs) {
    const px = X(u / U.f);
    if (S.prefs.grid || opts.white) { ctx.strokeStyle = th.grid; ctx.beginPath(); ctx.moveTo(px, padT); ctx.lineTo(px, padT + ph); ctx.stroke(); }
    ctx.strokeStyle = th.axis; ctx.beginPath(); ctx.moveTo(px, padT + ph); ctx.lineTo(px, padT + ph + 4); ctx.stroke();
    ctx.fillStyle = th.text; ctx.textAlign = 'center'; ctx.fillText((Math.abs(u) < 1e-9 ? 0 : u).toFixed(xdec), px, padT + ph + 15);
  }
  const ys = niceStep(v.y1 - v.y0, 6);
  const ydec = Math.max(0, -Math.floor(log10(ys) + 1e-9));
  for (let y = Math.ceil(v.y0 / ys) * ys; y <= v.y1 + 1e-9; y += ys) {
    const py = Y(y);
    if (S.prefs.grid || opts.white) { ctx.strokeStyle = th.grid; ctx.beginPath(); ctx.moveTo(padL, py); ctx.lineTo(padL + pw, py); ctx.stroke(); }
    ctx.strokeStyle = th.axis; ctx.beginPath(); ctx.moveTo(padL - 4, py); ctx.lineTo(padL, py); ctx.stroke();
    ctx.fillStyle = th.text; ctx.textAlign = 'right'; ctx.fillText((Math.abs(y) < 1e-9 ? 0 : y).toFixed(ydec), padL - 6, py + 4);
  }
  ctx.strokeStyle = th.axis; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(padL, padT); ctx.lineTo(padL, padT + ph); ctx.lineTo(padL + pw, padT + ph); ctx.stroke();
  ctx.fillStyle = th.text; ctx.textAlign = 'right'; ctx.fillText(U.label, padL + pw - 2, padT + ph - 4);
  ctx.textAlign = 'left'; ctx.fillText('dB', 4, padT + 8);

  if (!ents.length) {
    ctx.fillStyle = '#7a8796'; ctx.textAlign = 'center'; ctx.font = '600 13px Segoe UI, sans-serif';
    ctx.fillText(S.acq ? 'Adquisición en curso...' : 'Sin traza — pulse Iniciar o abra un archivo de medición', padL + pw / 2, padT + ph / 2);
    return g;
  }

  // Rectángulo verde: alcance adecuado del nivel de inyección (manual p. 100)
  if (cur && !opts.white) {
    const Ln = nominalL0(cur.wl, cur.tr.pulse);
    const y1 = Y(Ln + 1.5), y2 = Y(Ln - 1.5);
    ctx.fillStyle = '#14d914'; ctx.fillRect(padL - 5, Math.min(y1, y2), 5, Math.abs(y2 - y1));
  }

  ctx.save(); ctx.beginPath(); ctx.rect(padL + 1, padT, pw, ph); ctx.clip();
  // Sección seleccionada
  if (!opts.white && S.tab === 'Eventos' && S.rows && S.rows[S.selRow] && S.rows[S.selRow].kind === 'section') {
    const r = S.rows[S.selRow]; ctx.fillStyle = th.sel; ctx.fillRect(X(r.x0), padT, X(r.x1) - X(r.x0), ph);
  }
  const ordered = ents.slice().sort((a, b) => (cur && a.src === cur.src && a.wl === cur.wl) - (cur && b.src === cur.src && b.wl === cur.wl));
  for (const e of ordered) {
    const isCur = cur && e.src === cur.src && e.wl === cur.wl;
    drawEnvelope(ctx, e.tr, g, traceColor(e, cur, th), isCur ? 1.3 : 1.0);
  }
  if (cur && !opts.noEvents) drawEventMarks(ctx, cur, g, th);
  if (!opts.white || opts.markers) drawMarkers(ctx, g, th, opts.markers);
  if (S.drag && S.drag.type === 'box' && !opts.white) {
    const d = S.drag; ctx.setLineDash([4, 3]); ctx.strokeStyle = th.axis; ctx.lineWidth = 1;
    let x0 = d.x0, x1 = d.x1, y0 = d.y0, y1 = d.y1;
    if (S.zoomDir === 'h') { y0 = padT; y1 = padT + ph; } if (S.zoomDir === 'v') { x0 = padL; x1 = padL + pw; }
    ctx.strokeRect(Math.min(x0, x1), Math.min(y0, y1), Math.abs(x1 - x0), Math.abs(y1 - y0)); ctx.setLineDash([]);
  }
  ctx.restore();
  return g;
}

function drawEnvelope(ctx, tr, g, color, lw) {
  const { v, pw, padL, X, Y } = g;
  ctx.strokeStyle = color; ctx.lineWidth = lw; ctx.lineJoin = 'round'; ctx.beginPath();
  const xPerPx = (v.x1 - v.x0) / pw;
  let first = true;
  if (xPerPx / tr.dx <= 1.5) {
    const i0 = Math.max(0, Math.floor(v.x0 / tr.dx) - 1), i1 = Math.min(tr.N - 1, Math.ceil(v.x1 / tr.dx) + 1);
    for (let i = i0; i <= i1; i++) { const px = X(i * tr.dx), py = Y(tr.y[i]); if (first) { ctx.moveTo(px, py); first = false; } else ctx.lineTo(px, py); }
  } else {
    for (let px = 0; px <= pw; px++) {
      const xa = v.x0 + px * xPerPx, xb = xa + xPerPx;
      const ia = Math.max(0, Math.floor(xa / tr.dx)), ib = Math.min(tr.N - 1, Math.floor(xb / tr.dx));
      if (ib < 0 || ia > tr.N - 1 || ia > ib) continue;
      let mn = 1e9, mx = -1e9;
      for (let i = ia; i <= ib; i++) { const y = tr.y[i]; if (y < mn) mn = y; if (y > mx) mx = y; }
      const sx = padL + px;
      if (first) { ctx.moveTo(sx, Y(mx)); first = false; } else ctx.lineTo(sx, Y(mx));
      ctx.lineTo(sx, Y(mn));
    }
  }
  ctx.stroke();
}

function drawFlag(ctx, x, y, right, color) {
  ctx.fillStyle = color; ctx.strokeStyle = color; ctx.lineWidth = 1.3;
  ctx.beginPath(); ctx.moveTo(x, y - 7); ctx.lineTo(x, y + 7); ctx.stroke();
  ctx.beginPath();
  if (right) { ctx.moveTo(x + 1, y - 7); ctx.lineTo(x + 9, y - 3.5); ctx.lineTo(x + 1, y); }
  else { ctx.moveTo(x - 1, y - 7); ctx.lineTo(x - 9, y - 3.5); ctx.lineTo(x - 1, y); }
  ctx.closePath(); ctx.fill();
}

function drawEventMarks(ctx, ent, g, th) {
  const tr = ent.tr; if (!tr.analysis) return;
  const meas = measOf(ent.src);
  const { rows, span } = buildRows(tr, meas.settings, false);
  const { X, Y } = g;
  ctx.font = '600 11px Segoe UI, sans-serif'; ctx.textAlign = 'center';
  for (const r of rows) {
    const x = X(r.ev.pos); if (x < g.padL - 2 || x > g.padL + g.pw + 2) continue;
    let L = levelAt(tr, Math.max(0, r.ev.pos - 1e-7)); if (!isFinite(L)) L = yAt(tr, r.ev.pos);
    const py = Math.max(g.padT + 10, Y(L) - 12);
    ctx.fillStyle = r.excluded ? '#9aa5b1' : (r.fail.loss || r.fail.refl) ? '#d61c1c' : th.ev;
    if (r.num != null) ctx.fillText(String(r.num) + (r.ev.added ? '*' : ''), x, py);
    if (r.ev.comment) { ctx.fillStyle = '#d61c1c'; ctx.beginPath(); ctx.moveTo(x + 6, py - 9); ctx.lineTo(x + 11, py - 9); ctx.lineTo(x + 8.5, py - 5); ctx.fill(); }
    if (r.ev.macro) { ctx.fillStyle = '#e8590c'; ctx.fillText('◠', x, py - 11); }
  }
  // Delimitadores de tramo (inicio ▶ / final ◀)
  if (span) {
    const evs = tr.analysis.events;
    const s = evs[span.si], e = evs[span.ei];
    const lv = (p) => { let L = levelAt(tr, Math.max(0, p - 1e-7)); return isFinite(L) ? L : yAt(tr, p); };
    drawFlag(ctx, X(s.pos) + 2, Y(lv(s.pos) + 3.2), true, '#d61c1c');
    drawFlag(ctx, X(e.pos) - 2, Y(lv(e.pos) + 3.2), false, '#d61c1c');
  }
}

export function visibleMarkers() {
  if (!curTrace()) return [];
  if (S.graphFull) return ['A'];
  switch (S.tab) {
    case 'OTDR': return ['A'];
    case 'Eventos': return S.rows && S.rows[S.selRow] && S.rows[S.selRow].kind === 'section' ? ['A', 'B'] : ['A'];
    case 'Mediciones': return S.measMode === 'event' ? ['a', 'A', 'B', 'b'] : ['A', 'B'];
    default: return [];
  }
}
function drawMarkers(ctx, g, th, list) {
  const ms = list || visibleMarkers();
  const { X, padT, ph } = g;
  for (const m of ms) {
    const x = X(S.markers[m]); if (x < g.padL || x > g.padL + g.pw) continue;
    const sel = S.tab === 'Mediciones' && S.mkSel[m];
    const sub = m === 'a' || m === 'b';
    ctx.strokeStyle = th.marker; ctx.lineWidth = sel ? 2.2 : 1.2;
    if (sub) ctx.setLineDash([5, 3]);
    ctx.beginPath(); ctx.moveTo(x, sub ? padT + ph * 0.3 : padT); ctx.lineTo(x, padT + ph); ctx.stroke(); ctx.setLineDash([]);
    ctx.fillStyle = sel ? th.marker : (th.bg === '#ffffff' ? '#fff' : '#111');
    ctx.strokeStyle = th.marker; ctx.lineWidth = 1;
    const ly = padT + ph - 16;
    ctx.fillRect(x - 7, ly, 14, 14); ctx.strokeRect(x - 7, ly, 14, 14);
    ctx.fillStyle = sel ? '#fff' : th.marker; ctx.font = 'bold 11px Segoe UI, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(m, x, ly + 11);
  }
}

function drawMinimap() {
  const mini = $('#minimapCanvas');
  mini.style.display = S.prefs.overview && curTrace() ? 'block' : 'none';
  if (mini.style.display === 'none') return;
  const ctx = mini.getContext('2d'); const w = mini.width, h = mini.height;
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, w, h);
  const ents = visibleEntries(); const cur = curEntry(); const fv = fullView(ents);
  const X = x => (x - fv.x0) / (fv.x1 - fv.x0) * w, Y = y => h - (y - fv.y0) / (fv.y1 - fv.y0) * h;
  const th = theme(true);
  for (const e of ents) {
    ctx.strokeStyle = traceColor(e, cur, th); ctx.lineWidth = 1; ctx.beginPath();
    for (let px = 0; px < w; px++) {
      const xa = fv.x0 + px / w * (fv.x1 - fv.x0), xb = fv.x0 + (px + 1) / w * (fv.x1 - fv.x0);
      const ia = Math.max(0, Math.floor(xa / e.tr.dx)), ib = Math.min(e.tr.N - 1, Math.floor(xb / e.tr.dx));
      if (ia > ib) continue; let mx = -1e9; for (let i = ia; i <= ib; i++) mx = Math.max(mx, e.tr.y[i]);
      if (px === 0) ctx.moveTo(px, Y(mx)); else ctx.lineTo(px, Y(mx));
    }
    ctx.stroke();
  }
  const v = getView();
  ctx.strokeStyle = '#d61c1c'; ctx.lineWidth = 1.2;
  ctx.strokeRect(clamp(X(v.x0), 0, w - 1), clamp(Y(v.y1), 0, h - 1), Math.max(2, Math.min(w, X(v.x1)) - Math.max(0, X(v.x0))), Math.max(2, Math.min(h, Y(v.y0)) - Math.max(0, Y(v.y1))));
}

function updateHeader() {
  const ent = curEntry(); let h = '';
  if (ent) h += `<span>${ent.wl} nm (${PORTS[ent.tr.port].core})</span>`;
  else h += `<span>${S.selWl} nm (9 µm)</span>`;
  if (ent && ent.src === 'ref') h += '<span class="ref-tag">Traza de referencia</span>';
  if (S.acq && S.acq.mode === 'avg') { const prm = paramsOf(S.acq.wl); h += `<span class="acq-timer">${S.acq.wl} nm — ${fmtTime(S.acq.elapsed)} / ${fmtTime(prm.dur)}</span>`; }
  if (S.acq && S.acq.mode === 'rt') h += '<span class="acq-timer">● Tiempo real</span>';
  if (S.prefs.showFileName && S.meas && ent && ent.src === 'main') h += `<span style="opacity:.65">${esc(S.meas.name || proposedName())}</span>`;
  $('#graphHeader').innerHTML = h;
}

function updateStatusBar() {
  let msg = '';
  if (S.acq && S.acq.mode === 'avg') msg = `Adquisición en curso — ${S.acq.wl} nm (${S.acq.qi + 1}/${S.acq.queue.length})${S.auto ? ' · AUTO' : ''}`;
  else if (S.acq && S.acq.mode === 'rt') msg = `Monitoreo en tiempo real — ${S.acq.wl} nm`;
  else if (S.source.on) msg = `Fuente encendida — ${S.source.wl} nm, ${MOD_ITEMS[S.source.mod]}`;
  else if (S.ref) msg = `Referencia: ${S.ref.name || 'traza'}`;
  $('#statusMsg').textContent = msg;
  $('#fileNameLabel').textContent = S.meas ? `Nombre de archivo: ${S.meas.name || proposedName()}${S.meas.saved ? '' : ' *'}` : 'Nombre de archivo: —';
}

function updateBadge() {
  const b = $('#statusBadge'), ic = $('#statusIcon'), tx = $('#statusText');
  if (S.acq || !S.meas) { b.classList.add('hidden'); return; }
  b.classList.remove('hidden');
  const st = globalStatus(S.meas);
  ic.className = 'status-icon' + (st === 'pass' ? ' pass' : st === 'unknown' ? ' unknown' : '');
  tx.className = 'status-text' + (st === 'pass' ? ' pass' : st === 'unknown' ? ' unknown' : '');
  ic.textContent = st === 'pass' ? '✔' : st === 'fail' ? '✖' : '?';
  tx.textContent = st === 'pass' ? 'Correcto' : st === 'fail' ? 'Incorrecto' : 'Desconocido';
}

export function setLed() {
  const led = $('#activeLed');
  const on = S.powered && (S.acq || S.source.on);
  led.classList.toggle('on', !!on);
  led.classList.toggle('blink', !!(on && S.source.on && MOD_ITEMS[S.source.mod].includes('Parpadeo')));
}

let drawPending = false;
export function drawAll() {
  if (drawPending) return; drawPending = true;
  requestAnimationFrame(() => {
    drawPending = false;
    drawGraph(); drawMinimap(); updateHeader(); updateStatusBar(); updateBadge();
    if (S.tab === 'Mediciones') renderMeasResults();
    $('#fsWlLabel').textContent = curEntry() ? `${curEntry().wl} nm${curEntry().src === 'ref' ? ' (ref.)' : ''}` : '—';
    const p = paramsOf(S.selWl); $('#fsParams').textContent = `Adquisición siguiente: ${p.range} km · ${fmtPulse(p.pulse)} · ${p.dur} s${S.auto ? ' · AUTO' : ''}`;
  });
}
export function refreshAll() { renderWlList(); refreshDials(); renderStart(); renderPanel(S.tab); updateToolsState(); setLed(); drawAll(); }

