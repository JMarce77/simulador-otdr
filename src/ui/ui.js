import { UNITS } from '../core/constants.js';
import { $, log10 } from '../core/util.js';
import { S, paramsOf } from '../state.js';

/* =====================================================================
   UTILIDADES DE INTERFAZ
   ===================================================================== */
export const canvas = $('#otdrCanvas');
let toastT;
export function toast(msg) { const t = $('#telemetryToast'); t.textContent = msg; t.classList.add('visible'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('visible'), 1900); }
export function fmtDist(km, dec) { const U = UNITS[S.prefs.unit]; return (km * U.f).toFixed(dec ?? U.dec); }
export function unitLabel() { return UNITS[S.prefs.unit].label; }
export function fmtTime(s) { s = Math.max(0, Math.floor(s)); return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0'); }
/* Sin «-0.000»: los valores que se redondean a cero se muestran sin signo */
const fix = (v, d) => { const s = v.toFixed(d); return Number(s) === 0 ? (0).toFixed(d) : s; };
export function f3(v) { return v == null || !isFinite(v) ? '—' : fix(v, 3); }
export function f1(v) { return v == null || !isFinite(v) ? '—' : fix(v, 1); }
export function niceStep(range, target) { const raw = range / target; const p = Math.pow(10, Math.floor(log10(raw))); const n = raw / p; return (n < 1.5 ? 1 : n < 3 ? 2 : n < 7 ? 5 : 10) * p; }
/* Descarga un texto como archivo */
export function download(name, text, mime) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: mime })); a.download = name;
  document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
}
export function measOf(src) { return src === 'ref' ? S.ref : S.meas; }

/* ---------------- Trazas visibles / traza actual ---------------- */
export function allEntries() {
  const out = [];
  for (const src of ['main', 'ref']) {
    const m = measOf(src); if (!m) continue;
    for (const wl of Object.keys(m.traces).map(Number).sort((a, b) => a - b)) { const tr = m.traces[wl]; if (tr && tr.has) out.push({ src, wl, tr }); }
  }
  return out;
}
export function curEntry() {
  const all = allEntries();
  return all.find(e => e.src === S.cur.src && e.wl === S.cur.wl) || all.find(e => e.src === 'main') || all[0] || null;
}
export function curTrace() { const e = curEntry(); return e ? e.tr : null; }
export function curMeas() { const e = curEntry(); return e ? measOf(e.src) : null; }
export function visibleEntries() { const c = curEntry(); if (!c) return []; return S.showAll ? allEntries() : [c]; }

export function fullView(entries) {
  const ents = entries || visibleEntries();
  let range = 0, ymax = 10;
  for (const e of ents) {
    range = Math.max(range, e.tr.range);
    let m = -99; for (let i = 0; i < e.tr.N; i++) if (e.tr.y[i] > m) m = e.tr.y[i];
    ymax = Math.max(ymax, e.tr.L0 + 3, m + 1);
  }
  if (!range) range = paramsOf(S.selWl).range;
  return { x0: -range * 0.012, x1: range, y0: -1.5, y1: Math.ceil((ymax + 1) / 5) * 5 };
}
export function getView() { return S.view || fullView(); }

export function theme(white) {
  const dark = !white && S.prefs.blackBg;
  return dark
    ? { bg: '#05080c', grid: '#24303d', axis: '#cfd8e3', text: '#cfd8e3', cur: '#ffffff', same: '#9aa5b1', other: '#56616d', refCur: '#ff922b', refSame: '#e8590c', refOther: '#8a4a1c', marker: '#ff6b6b', ev: '#ffd43b', sel: 'rgba(77,171,247,.18)' }
    : { bg: '#ffffff', grid: '#d3e2f4', axis: '#222', text: '#222', cur: '#111111', same: '#555555', other: '#b8bec7', refCur: '#c2410c', refSame: '#f08c00', refOther: '#ffc078', marker: '#b01c1c', ev: '#1d4987', sel: 'rgba(29,73,135,.10)' };
}
export function traceColor(e, cur, th) {
  const isCur = cur && e.src === cur.src && e.wl === cur.wl;
  const sameWl = cur && e.wl === cur.wl;
  if (e.src === 'ref') return isCur ? th.refCur : sameWl ? th.refSame : th.refOther;
  return isCur ? th.cur : sameWl ? th.same : th.other;
}

