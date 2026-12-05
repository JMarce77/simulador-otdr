import { PULSE_ITEMS, PULSE_LIMITS, RANGE_ITEMS, WL, thrV } from './constants.js';
import { avgGain, buildTruth, drSingle, heightOf, levelAt } from './model.js';
import { clamp, log10, mulberry32, seededGauss } from './util.js';

/* =====================================================================
   ANÁLISIS DE EVENTOS (detección, tramo, umbrales correcto/incorrecto)
   ===================================================================== */
export function sigmaDbAt(tr, x) { const L = levelAt(tr, x); if (!isFinite(L)) return Infinity; return 2.1715 * tr.sigma / Math.pow(10, L / 5); }
export function deadZone(tr) { return Math.max(tr.w * 2 + 0.004, tr.dx * 4); }
export function noiseLimit(tr) {
  for (let i = 0; i < tr.N; i += 4) { const x = i * tr.dx; if (sigmaDbAt(tr, x) > 0.55) return x; }
  return tr.range;
}
export let EV_ID = 1;
export function nextEventId() { return EV_ID++; }
export function bumpEventId(id) { if (id >= EV_ID) EV_ID = id + 1; }

export function analyzeTrace(tr, settings, adv) {
  const det = settings.det;
  const rng = mulberry32(tr.seed);
  const rbsDelta = settings.rbs[tr.wl] - WL[tr.wl].bsCoef;
  const dz = deadZone(tr);
  const evs = [];
  const sd0 = sigmaDbAt(tr, 0);
  evs.push({ id: EV_ID++, pos: 0, type: 'launch', loss: null, refl: tr.truth.frontR + rbsDelta + seededGauss(rng) * 0.2 });
  if (!tr.truth.connected) {
    evs[0].type = 'end'; evs[0].reflective = true;
    return finishAnalysis(tr, settings, adv, evs);
  }
  const limitX = Math.min(noiseLimit(tr), tr.range);
  let ended = false;
  const sorted = tr.truth.events.slice().sort((a, b) => a.pos - b.pos);
  for (const ev of sorted) {
    if (ev.pos > tr.range * 0.998 || ev.pos > limitX) { evs.push({ id: EV_ID++, pos: Math.min(limitX, tr.range), type: 'analysisEnd', loss: null, refl: null }); ended = true; break; }
    const sdb = sigmaDbAt(tr, Math.max(0, ev.pos - dz));
    const jitter = (rng() - 0.5) * tr.dx;
    if (ev.kind === 'end' || ev.kind === 'break') {
      const reflective = ev.refl != null && ev.refl >= det.refl && heightOf(tr.BS, ev.refl) > 3 * sdb;
      evs.push({ id: EV_ID++, pos: ev.pos + jitter, type: 'end', reflective, loss: null, refl: reflective ? ev.refl + rbsDelta + seededGauss(rng) * 0.25 : null });
      ended = true; break;
    }
    if (ev.loss >= det.eof) { evs.push({ id: EV_ID++, pos: ev.pos + jitter, type: 'end', reflective: false, loss: null, refl: null }); ended = true; break; }
    if (ev.pos < dz * 1.2) continue;                                // oculto en la zona muerta inicial
    const H = ev.refl != null ? heightOf(tr.BS, ev.refl) : 0;
    const isRefl = ev.refl != null && ev.refl >= det.refl && H > 3 * sdb && H > 0.05;
    const isLoss = Math.abs(ev.loss) >= det.splice && Math.abs(ev.loss) > 2.5 * sdb;
    if (!isRefl && !isLoss) continue;
    const mLoss = ev.loss + seededGauss(rng) * Math.max(0.003, sdb * 0.35);
    const e = { id: EV_ID++, pos: ev.pos + jitter, type: isRefl ? 'reflective' : (mLoss < 0 ? 'positive' : 'nonreflective'), loss: mLoss, refl: isRefl ? ev.refl + rbsDelta + seededGauss(rng) * 0.25 : null };
    if (ev.kind === 'ghost') e.ghost = true;                       // dato interno: la tabla lo muestra como un reflexivo más
    const last = evs[evs.length - 1];
    if (last && last.type !== 'launch' && e.pos - last.pos < dz) {   // evento combinado
      last.sub = (last.sub || [{ type: last.type, pos: last.pos, loss: last.loss, refl: last.refl }]).concat([{ type: e.type, pos: e.pos, loss: e.loss, refl: e.refl }]);
      last.type = 'merged'; last.loss = (last.loss || 0) + e.loss;
      last.refl = last.refl == null ? e.refl : (e.refl == null ? last.refl : Math.max(last.refl, e.refl));
      continue;
    }
    evs.push(e);
  }
  if (!ended) evs.push({ id: EV_ID++, pos: limitX, type: 'analysisEnd', loss: null, refl: null });
  return finishAnalysis(tr, settings, adv, evs);
}

export function finishAnalysis(tr, settings, adv, evs) {
  const an = { events: evs, spanStartId: evs[0].id, spanEndId: evs[evs.length - 1].id };
  applySpanFromAdv(an, adv, tr);
  return an;
}

/* Evento añadido por la aplicación donde debe haber un inicio/final de tramo (manual p. 58) */
function spanEventAt(tr, pos) {
  let loss = 0;
  if (tr) {
    const d = deadZone(tr);
    const La = levelAt(tr, Math.max(0, pos - d)), Lb = levelAt(tr, pos + d);
    if (isFinite(La) && isFinite(Lb)) loss = Math.max(0, La - Lb - tr.truth.att * 2 * d);
  }
  return { id: EV_ID++, pos, type: 'nonreflective', loss, refl: null, added: true, autoSpan: true };
}

/* Busca el evento más cercano a la posición; si no hay ninguno a menos de la tolerancia, inserta uno */
function spanEventNear(an, target, tr) {
  const evs = an.events;
  let best = null; for (const e of evs) if (!best || Math.abs(e.pos - target) < Math.abs(best.pos - target)) best = e;
  const first = evs[0].pos, last = evs[evs.length - 1].pos;
  if (tr && best && target > first && target < last) {
    const tol = Math.max(4 * deadZone(tr), 0.05);       // longitudes introducidas de forma aproximada
    if (Math.abs(best.pos - target) > tol) {
      const ev = spanEventAt(tr, target);
      evs.splice(evs.findIndex(e => e.pos > target), 0, ev);
      return ev;
    }
  }
  return best;
}

export function applySpanFromAdv(an, adv, tr = null) {
  const evs = an.events;
  // Elimina los eventos insertados automáticamente en un análisis anterior del tramo
  for (let i = evs.length - 1; i >= 0; i--) if (evs[i].autoSpan) evs.splice(i, 1);
  an.spanStartId = evs[0].id; an.spanEndId = evs[evs.length - 1].id;
  an.launchSpan = false;
  if (adv.launchOn) {
    let e = null;
    if (adv.spanMode === 'len' && adv.launchLen > 0) e = spanEventNear(an, adv.launchLen, tr);
    else if (adv.spanMode === 'event') e = evs[clamp(adv.launchEv - 1, 0, evs.length - 1)];
    if (e) { an.spanStartId = e.id; an.launchSpan = e !== evs[0]; }
  }
  if (adv.recvOn) {
    const endEv = evs[evs.length - 1];
    let e = null;
    if (adv.spanMode === 'len' && adv.recvLen > 0) e = spanEventNear(an, endEv.pos - adv.recvLen, tr);
    else if (adv.spanMode === 'event') e = evs[clamp(evs.length - 1 - adv.recvEv, 0, evs.length - 1)];
    if (e) an.spanEndId = e.id;
  }
  const si = evs.findIndex(e => e.id === an.spanStartId), ei = evs.findIndex(e => e.id === an.spanEndId);
  if (ei < si) an.spanEndId = an.spanStartId;
}

/* Con fibra de lanzamiento, el evento de inicio de tramo cuenta en la pérdida y en el estado (manual p. 58) */
export function includesStart(an, settings) { return !!settings.includeStart || !!(an && an.launchSpan); }

export function evTypeName(ev) {
  return ({ launch: 'Nivel de emisión', reflective: 'Evento reflexivo', nonreflective: 'Evento no reflexivo', positive: 'Evento positivo (ganancia)', merged: 'Evento combinado', end: ev.reflective ? 'Final de fibra (reflexivo)' : 'Final de fibra (no reflexivo)', analysisEnd: 'Final del análisis' })[ev.type] || ev.type;
}

/* Construye las filas de la tabla de eventos, con secciones de fibra, tramo y estado */
export function buildRows(tr, settings, showSections = true) {
  const an = tr.analysis; if (!an) return { rows: [], span: null };
  const evs = an.events, thr = settings.thr, wl = tr.wl, incStart = includesStart(an, settings);
  const si = Math.max(0, evs.findIndex(e => e.id === an.spanStartId));
  let ei = evs.findIndex(e => e.id === an.spanEndId); if (ei < 0) ei = evs.length - 1;
  const startPos = evs[si].pos;
  const rows = [];
  let cum = 0;
  let spanFail = false;
  const evalEvent = (ev, i) => {
    const f = {};
    const isSpanEdge = i === si || i === ei;
    if (isSpanEdge && !((i === si && incStart) || (i === ei && settings.includeEnd))) return f;
    if (ev.type === 'nonreflective' || ev.type === 'positive' || (ev.type === 'merged' && ev.refl == null)) {
      if (thr.splice.on && ev.loss != null && Math.abs(ev.loss) > thrV(thr.splice, wl)) f.loss = true;
    } else {
      if (thr.conn.on && ev.loss != null && ev.loss > thrV(thr.conn, wl)) f.loss = true;
      if (thr.refl.on && ev.refl != null && ev.refl > thrV(thr.refl, wl)) f.refl = true;
    }
    return f;
  };
  let num = 0;
  for (let i = 0; i < evs.length; i++) {
    const ev = evs[i];
    const excluded = i < si || i > ei;
    if (i > 0) {
      const prev = evs[i - 1];
      const len = ev.pos - prev.pos;
      // Se evalúa fuera de la rampa de los eventos (posición medida ± resolución)
      const xb = Math.min(prev.pos + tr.w * 1.05 + 2 * tr.dx, ev.pos), xe = Math.max(xb, ev.pos - 2 * tr.dx);
      const Lb = levelAt(tr, xb);
      let Le = levelAt(tr, xe);
      if (!isFinite(Le)) Le = Lb - tr.truth.att * len;
      let loss = isFinite(Lb) ? (Lb - Le) * (xe > xb ? len / (xe - xb) : 1) : tr.truth.att * len;
      loss += Math.sin(tr.seed * 0.001 + prev.pos * 917.3) * 0.002;
      if (ev.type === 'analysisEnd' || !tr.truth.connected) loss = Math.max(0, loss);
      const att = len > 0 ? loss / len : 0;
      const secExcluded = (i - 1) < si || i > ei;
      const f = {};
      if (!secExcluded && thr.att.on && len > 0.002 && att > thrV(thr.att, wl)) f.att = true;
      if (!secExcluded) { cum += loss; if (f.att) spanFail = true; }
      if (showSections) rows.push({ kind: 'section', from: i - 1, to: i, len, loss, att, excluded: secExcluded, fail: f, cum: secExcluded ? null : cum, x0: prev.pos, x1: ev.pos });
    }
    const f = excluded ? {} : evalEvent(ev, i);
    if (!excluded && ev.loss != null) {
      const edgeExcluded = (i === si && !incStart) || (i === ei && !settings.includeEnd);
      if (!edgeExcluded) cum += ev.loss;
    }
    if (f.loss || f.refl) spanFail = true;
    if (!excluded) num++;
    rows.push({ kind: 'event', idx: i, ev, num: excluded ? null : num, pos: ev.pos - startPos, excluded, fail: f, cum: excluded ? null : cum, isStart: i === si, isEnd: i === ei, x0: ev.pos });
  }
  // Resultados del tramo
  const spanLen = evs[ei].pos - startPos;
  const spanLoss = rows.filter(r => !r.excluded && r.cum != null).reduce((m, r) => r.cum, 0);
  const orl = computeORL(tr, settings, startPos, evs[ei].pos + (evs[ei].type === 'end' ? tr.w * 2 : 0), si, ei);
  const sf = {};
  if (thr.spanLoss.on && spanLoss > thrV(thr.spanLoss, wl)) sf.loss = true;
  if (thr.spanLenMin.on && spanLen < thrV(thr.spanLenMin, wl)) sf.len = true;
  if (thr.spanLenMax.on && spanLen > thrV(thr.spanLenMax, wl)) sf.len = true;
  if (thr.orl.on && orl < thrV(thr.orl, wl)) sf.orl = true;
  const anyThr = thr.splice.on || thr.conn.on || thr.refl.on || thr.att.on || thr.spanLoss.on || thr.spanLenMin.on || thr.spanLenMax.on || thr.orl.on;
  const status = !anyThr ? 'unknown' : (spanFail || sf.loss || sf.len || sf.orl) ? 'fail' : 'pass';
  return { rows, span: { len: spanLen, loss: spanLoss, orl, fail: sf, status, si, ei, startPos } };
}

export function computeORL(tr, settings, x1, x2, si, ei) {
  if (!tr.truth.connected) return 14.7;
  const lastFinite = (x) => { let L = levelAt(tr, x); if (!isFinite(L)) L = levelAt(tr, Math.min(x, tr.truth.endPos)); return L; };
  const l1 = tr.L0 - lastFinite(Math.max(0, x1));
  const l2 = tr.L0 - lastFinite(Math.max(x1, Math.min(x2, tr.truth.endPos - 1e-7)));
  let R = Math.pow(10, -WL[tr.wl].orlInf / 10) * Math.max(0, Math.pow(10, -2 * l1 / 10) - Math.pow(10, -2 * l2 / 10));
  const evs = tr.analysis ? tr.analysis.events : [];
  evs.forEach((ev, i) => {
    if (ev.refl == null || ev.pos < x1 - 1e-6 || ev.pos > x2 + 1e-6) return;
    if (si != null && ((i === si && !includesStart(tr.analysis, settings)) || (i === ei && !settings.includeEnd))) return;
    const lb = tr.L0 - lastFinite(Math.max(0, ev.pos - 1e-7));
    R += Math.pow(10, ev.refl / 10) * Math.pow(10, -2 * lb / 10);
  });
  return R > 0 ? -10 * log10(R) : 99;
}

/* Detección de macrocurvaturas comparando longitudes de onda (manual p. 40) */
export function detectMacrobends(meas) {
  meas.macros = [];
  const st = meas.settings;
  if (!st.macro.enabled) return;
  const wls = Object.keys(meas.traces).map(Number).filter(w => meas.traces[w].analysis).sort((a, b) => a - b);
  for (let i = 0; i < wls.length; i++) for (let j = i + 1; j < wls.length; j++) {
    const ta = meas.traces[wls[i]], tb = meas.traces[wls[j]];
    const dz = Math.max(deadZone(ta), deadZone(tb)) * 2;
    for (const eb of tb.analysis.events) {
      if (eb.loss == null) continue;
      const ea = ta.analysis.events.find(e => e.loss != null && Math.abs(e.pos - eb.pos) < dz);
      const la = ea ? ea.loss : 0;
      if (eb.loss - la > st.macro.delta) { meas.macros.push({ pos: eb.pos, delta: eb.loss - la, wlA: wls[i], wlB: wls[j] }); eb.macro = true; }
    }
  }
}
export function analyzeMeasurement(meas) {
  for (const k of Object.keys(meas.traces)) { const tr = meas.traces[k]; if (!meas.rt && tr.elapsed > 0) tr.analysis = analyzeTrace(tr, meas.settings, meas.adv); }
  detectMacrobends(meas);
}
export function traceStatus(meas, tr) { if (!tr || !tr.analysis) return 'unknown'; return buildRows(tr, meas.settings).span.status; }
export function globalStatus(meas) {
  if (!meas || meas.rt) return 'unknown';
  const sts = Object.values(meas.traces).map(t => traceStatus(meas, t));
  if (!sts.length || sts.every(s => s === 'unknown')) return 'unknown';
  if (sts.includes('fail')) return 'fail';
  return 'pass';
}

/* Configuración automática (AUTO): alcance y pulso según el tramo conectado */
export function autoConfigure(wl, dur, settings, fiber, optRange = false) {
  const truth = buildTruth(wl, settings, fiber);
  let len = truth.connected ? (truth.endPos < 1e8 ? truth.endPos : 60) : 0.3;
  const factor = optRange ? 1.12 : 1.5;
  let ri = RANGE_ITEMS.findIndex(r => r.v >= len * factor); if (ri < 0) ri = RANGE_ITEMS.length - 1;
  let tot = truth.inj + truth.att * len;
  for (const e of truth.events) if (e.loss != null && e.pos < len) tot += Math.max(0, e.loss);
  const [pmin, pmax] = PULSE_LIMITS[ri];
  let pi = pmax;
  for (let k = pmin; k <= pmax; k++) { if (drSingle(PULSE_ITEMS[k].v) + avgGain(dur) + WL[wl].bsOff >= tot + 12) { pi = k; break; } }
  return { r: ri, p: pi };
}

/* Marcadores, LSA y mediciones manuales (capítulo 6) */
export function yAt(tr, x) { const i = clamp(Math.round(x / tr.dx), 0, tr.N - 1); let s = 0, n = 0; for (let k = i - 2; k <= i + 2; k++) if (k >= 0 && k < tr.N) { s += tr.y[k]; n++; } return s / n; }
export function lsa(tr, x1, x2) {
  if (x2 < x1) [x1, x2] = [x2, x1];
  const i1 = clamp(Math.round(x1 / tr.dx), 0, tr.N - 1), i2 = clamp(Math.round(x2 / tr.dx), 0, tr.N - 1);
  if (i2 - i1 < 3) return null;
  let sx = 0, sy = 0, sxx = 0, sxy = 0, n = 0;
  for (let i = i1; i <= i2; i++) { const x = i * tr.dx, y = tr.y[i]; sx += x; sy += y; sxx += x * x; sxy += x * y; n++; }
  const m = (n * sxy - sx * sy) / (n * sxx - sx * sx);
  return { m, c: (sy - m * sx) / n };
}
export function measure4pt(tr, mk, settings) {
  const l1 = lsa(tr, mk.a, mk.A), l2 = lsa(tr, mk.B, mk.b);
  if (!l1 || !l2) return { loss: null, refl: null };
  const loss = (l1.m * mk.A + l1.c) - (l2.m * mk.A + l2.c);
  const i1 = clamp(Math.round(mk.A / tr.dx), 0, tr.N - 1), i2 = clamp(Math.round(mk.B / tr.dx), 0, tr.N - 1);
  let peak = -99; for (let i = Math.min(i1, i2); i <= Math.max(i1, i2); i++) peak = Math.max(peak, tr.y[i]);
  const H = peak - (l1.m * mk.A + l1.c);
  const refl = H > 0.15 ? settings.rbs[tr.wl] + 10 * log10(tr.pulse) + 10 * log10(Math.pow(10, H / 5) - 1) : null;
  return { loss, refl };
}
export function measureSection(tr, mk) {
  const l = lsa(tr, mk.A, mk.B); if (!l) return { loss: null, att: null };
  const d = Math.abs(mk.B - mk.A); return { loss: -l.m * d, att: -l.m };
}

