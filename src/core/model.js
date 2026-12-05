import { SCENARIOS, WL } from './constants.js';
import { gauss, log10 } from './util.js';

/* ---------------- Modelo de prestaciones del OTDR ---------------- */
export const NF0 = 6.0;                                         // ruido sin promediar (dB, eje 5·log)
export function drSingle(pulse) { return 8 + 5 * log10(pulse / 5); }
export function avgGain(t) { return 2.5 * log10(1 + 2 * t); }   // el promedio reduce el ruido
export function nominalL0(wl, pulse) { return NF0 + drSingle(pulse) + WL[wl].bsOff; }


/* =====================================================================
   MODELO FÍSICO DE LA TRAZA
   ===================================================================== */
/* fiber = { scenario, connected, dirty, live }: fibra conectada al puerto (panel del instructor) */
export function buildTruth(wl, settings, fiber) {
  const sc = SCENARIOS[fiber.scenario];
  const scale = (WL[wl].ior / settings.ior[wl]) / (1 + settings.helix / 100);
  const connected = !!fiber.connected;
  const inj = !connected ? 0 : (fiber.dirty ? 4.6 : 0.25);
  const frontR = !connected ? -14.7 : (fiber.dirty ? -33.0 : (sc.frontR ?? -47.0));
  const events = connected ? sc.events.map(e => ({
    pos: e.d * scale, kind: e.kind,
    loss: (e.kind === 'end' || e.kind === 'break') ? null : e.loss + (e.macro || 0) * WL[wl].macroK,
    refl: e.refl ?? null,
  })) : [];
  const endEv = events.find(e => e.kind === 'end' || e.kind === 'break');
  const endPos = connected ? (endEv ? endEv.pos : 1e9) : 0;
  if (connected) events.push(...ghostsOf(frontR, events, endPos));
  return { scale, connected, inj, frontR, events, endPos, att: WL[wl].att / scale };
}

/* Reflexiones fantasma (manual p. 105; FOA «ghosts»): la luz reflejada por un evento muy reflexivo (j)
   vuelve hacia el origen, se refleja otra vez en un evento anterior (i, o el conector frontal) y recorre
   de nuevo el tramo i–j. Aparece a la distancia 2·dj − di con reflectancia aparente 2·Rj + Ri y sin pérdida:
   no hay nada físico en esa posición. Solo se modelan las de primer orden que sobresalen del ruido. */
export const GHOST_MIN_R = -90;
export function ghostsOf(frontR, events, endPos) {
  const src = [{ pos: 0, refl: frontR }, ...events.filter(e => e.refl != null && e.pos <= endPos)];
  const out = [];
  for (let j = 1; j < src.length; j++) for (let i = 0; i < j; i++) {
    const R = 2 * src[j].refl + src[i].refl;
    if (R < GHOST_MIN_R) continue;
    out.push({ pos: 2 * src[j].pos - src[i].pos, kind: 'ghost', loss: 0, refl: R, src: [src[i].pos, src[j].pos] });
  }
  return out;
}

export function levelAtTruth(truth, L0, w, x) {
  if (!truth.connected || x > truth.endPos) return -Infinity;
  let L = L0 - truth.att * x;
  for (const ev of truth.events) if (ev.loss != null && x > ev.pos) L -= ev.loss * Math.min(1, (x - ev.pos) / w);
  return L;
}
export function levelAt(tr, x) { return levelAtTruth(tr.truth, tr.L0, tr.w, x); }
export function heightOf(BS, R) { return 5 * log10(1 + Math.pow(10, (R - BS) / 10)); }

export function makeModel(wl, portKey, prm, settings, fiber) {
  const truth = buildTruth(wl, settings, fiber);
  const N = 4000, range = prm.range, dx = range / (N - 1);
  const w = Math.max(prm.pulse * 1e-4, dx * 1.2);
  const L0 = nominalL0(wl, prm.pulse) - truth.inj;
  const BS = WL[wl].bsCoef + 10 * log10(prm.pulse);
  const Ysat = L0 + 13;
  const live = !!fiber.live && portKey === 'SM' && truth.connected;
  // Reflexiones (Fresnel): conector frontal + eventos reflexivos
  const refl = [];
  const addRefl = (pos, R, Lbase) => {
    const H = heightOf(BS, R);
    refl.push({ pos, amp: Math.pow(10, Lbase / 5) * (Math.pow(10, H / 5) - 1), tau: 0.12 * w + 0.0003 + (R > -30 ? 0.0004 : 0) });
  };
  addRefl(0, truth.frontR, L0 + truth.inj);
  const lvl = (x) => levelAtTruth(truth, L0, w, Math.max(0, x - 1e-9));
  for (const ev of truth.events) {
    if (ev.refl == null) continue;
    // El fantasma no recorre la fibra hasta su posición aparente: su nivel base es el del trayecto real
    // (ida hasta dj, vuelta hasta di y otra vez hasta dj), aunque caiga más allá del final de la fibra.
    if (ev.kind === 'ghost') { const [di, dj] = ev.src; addRefl(ev.pos, ev.refl, 2 * lvl(dj) - (di > 0 ? lvl(di) : L0)); }
    else addRefl(ev.pos, ev.refl, lvl(ev.pos));
  }
  const clean = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    const x = i * dx;
    let P = 0;
    if (truth.connected) {
      let L = L0 - truth.att * x;
      for (const ev of truth.events) if (ev.loss != null && x > ev.pos) L -= ev.loss * Math.min(1, (x - ev.pos) / w);
      let alive = 1;
      if (x > truth.endPos) alive = Math.max(0, 1 - (x - truth.endPos) / w);
      P = Math.pow(10, L / 5) * alive;
    }
    for (const r of refl) {
      if (x < r.pos) continue;
      const sh = x <= r.pos + w ? 1 : Math.exp(-(x - r.pos - w) / r.tau);
      if (sh > 1e-5) P += r.amp * sh;
    }
    clean[i] = P;
  }
  return { wl, port: portKey, range, pulse: prm.pulse, N, dx, w, L0, BS, Ysat, clean, truth, live, sigma0: Math.pow(10, NF0 / 5) * (live ? 80 : 1) };
}

export function sampleTrace(model, tEff, out) {
  const sig = model.sigma0 / Math.sqrt(1 + 2 * tEff);
  const floor = 0.02, yFloor = 5 * log10(floor);
  for (let i = 0; i < model.N; i++) {
    const v = model.clean[i] + sig * gauss();
    out[i] = v > floor ? Math.min(5 * log10(v), model.Ysat) : yFloor;
  }
  return sig;
}

export function traceFromModel(model, dur, settings) {
  return {
    wl: model.wl, port: model.port, range: model.range, pulse: model.pulse, dur, elapsed: 0,
    N: model.N, dx: model.dx, w: model.w, L0: model.L0, BS: model.BS, Ysat: model.Ysat, sigma: model.sigma0,
    y: new Float32Array(model.N), truth: model.truth, live: model.live,
    ior: settings.ior[model.wl], helix: settings.helix, seed: (Math.random() * 1e9) | 0, analysis: null,
  };
}
