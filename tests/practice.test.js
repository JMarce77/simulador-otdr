import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { acquire, seedRandom } from './helpers.js';
import { newProgress, evaluate, answer, currentStep, levelSummary, resetLevel } from '../src/practice/engine.js';
import { LEVELS, acquiredWith } from '../src/practice/levels.js';
import { buildRows, detectMacrobends } from '../src/core/analysis.js';
import { factorySettings, factoryAdv, SCENARIOS } from '../src/core/constants.js';

beforeEach(() => { seedRandom(); });
afterEach(() => vi.restoreAllMocks());

const L = (id) => LEVELS.find(l => l.id === id);
/* Medición simulada como la que emite la aplicación al terminar una adquisición */
function acquiredEvent(scenario, wls, { prm, fiber = {}, port = 'SM', settings = factorySettings() } = {}) {
  const traces = {};
  for (const wl of wls) traces[wl] = acquire(scenario, wl, { prm, settings, fiber }).tr;
  const meas = { rt: false, traces, order: wls, settings, adv: factoryAdv(), macros: [] };
  detectMacrobends(meas);
  return { meas, fiber: { scenario, connected: true, dirty: false, live: false, ...fiber }, port, stopped: false };
}
const baseS = () => ({ powered: true, appOpen: true, tab: 'OTDR', ports: { SM: { connected: true }, SMLIVE: { connected: false } }, auto: false, view: null, cur: { src: 'main', wl: 1310 }, rows: null, selRow: -1, markers: { A: 0 }, meas: null, ref: null, adv: factoryAdv(), nextSettings: factorySettings(), measMode: 'event' });

describe('definición de los niveles', () => {
  it('hay 6 niveles con identificadores únicos, pasos y preguntas', () => {
    expect(LEVELS).toHaveLength(6);
    expect(new Set(LEVELS.map(l => l.id)).size).toBe(6);
    for (const l of LEVELS) {
      expect(l.steps.length).toBeGreaterThanOrEqual(5);
      expect(l.questions.length).toBeGreaterThanOrEqual(2);
      expect(new Set(l.steps.map(s => s.id)).size).toBe(l.steps.length);
      expect(SCENARIOS[l.setup.scenario]).toBeDefined();
      for (const q of l.questions) {
        expect(q.correct).toBeGreaterThanOrEqual(0);
        expect(q.correct).toBeLessThan(q.options.length);
        expect(q.explain.length).toBeGreaterThan(20);
      }
    }
  });
});

describe('motor de la práctica', () => {
  it('los pasos avanzan en orden y solo cuenta el paso actual', () => {
    const p = newProgress(), lv = L('n1'), S = baseS();
    S.tab = 'Eventos';                                      // paso 4, aún no toca
    expect(evaluate(p, lv, { S, type: null })).toBeNull();
    expect(evaluate(p, lv, { S, type: 'power', data: { on: false } })).toBeNull();
    expect(evaluate(p, lv, { S, type: 'power', data: { on: true } }).id).toBe('power');
    expect(currentStep(p, lv).id).toBe('app');
    expect(evaluate(p, lv, { S, type: 'save', data: {} })).toBeNull();   // evento ajeno
    expect(evaluate(p, lv, { S, type: null }).id).toBe('app');
  });

  it('un nivel se completa con todos los pasos y todas las respuestas correctas', () => {
    const p = newProgress(), lv = L('n1');
    for (const s of lv.steps) p.levels.n1 = p.levels.n1 || { steps: {}, answers: {} }, p.levels.n1.steps[s.id] = true;
    expect(levelSummary(p, lv).complete).toBe(false);
    const q = lv.questions[0];
    expect(answer(p, lv, q.id, (q.correct + 1) % q.options.length)).toBe(false);
    for (const x of lv.questions) expect(answer(p, lv, x.id, x.correct)).toBe(true);
    expect(p.levels.n1.answers[q.id].tries).toBe(2);
    expect(levelSummary(p, lv)).toMatchObject({ complete: true, done: lv.steps.length + lv.questions.length });
    resetLevel(p, 'n1');
    expect(levelSummary(p, lv).done).toBe(0);
  });

  it('una comprobación que lanza un error no completa el paso', () => {
    const p = newProgress(), lv = { id: 't', steps: [{ id: 'a', test: () => { throw new Error('x'); } }], questions: [] };
    expect(evaluate(p, lv, { S: {}, type: null })).toBeNull();
  });
});

describe('comprobaciones de adquisición', () => {
  it('acquiredWith filtra por fibra, longitudes de onda y pulso', () => {
    const d = acquiredEvent('feeder', [1310, 1550]);
    expect(acquiredWith(d, { scenario: 'feeder', wls: [1310, 1550] })).toBe(true);
    expect(acquiredWith(d, { scenario: 'trunk' })).toBe(false);
    expect(acquiredWith(d, { pulseMax: 100 })).toBe(false);
    expect(acquiredWith(d, { pulseMin: 275, pulseMax: 275 })).toBe(true);
    expect(acquiredWith({ ...d, stopped: true })).toBe(false);
    expect(acquiredWith({ ...d, meas: { ...d.meas, rt: true } })).toBe(false);
  });

  it('nivel 4: un pulso de 500 ns combina conector y macrocurvatura del enlace de 1,2 km', () => {
    const step = L('n4').steps.find(s => s.id === 'merged');
    const wide = acquiredEvent('macro', [1550], { prm: { range: 10, pulse: 500, dur: 15 } });
    const narrow = acquiredEvent('macro', [1550], { prm: { range: 2.5, pulse: 30, dur: 15 } });
    expect(step.test({ data: wide })).toBe(true);
    expect(step.test({ data: narrow })).toBe(false);
  });

  it('nivel 5: se detecta la macrocurvatura midiendo a 1310 y 1550 nm', () => {
    const step = L('n5').steps.find(s => s.id === 'macro');
    expect(step.test({ data: acquiredEvent('macro', [1310, 1550]) })).toBe(true);
    expect(step.test({ data: acquiredEvent('macro', [1310]) })).toBe(false);
  });

  it('nivel 5: seleccionar la reflexión fantasma (y no el conector real) completa el paso', () => {
    const step = L('n5').steps.find(s => s.id === 'ghost');
    const S = baseS(); S.meas = acquiredEvent('ghost', [1310]).meas;
    const tr = S.meas.traces[1310];
    S.rows = buildRows(tr, S.meas.settings).rows;
    S.selRow = S.rows.findIndex(r => r.kind === 'event' && r.ev.type === 'reflective' && !r.ev.ghost);
    expect(step.test({ S })).toBe(false);
    S.selRow = S.rows.findIndex(r => r.kind === 'event' && r.ev.ghost);
    expect(S.selRow).toBeGreaterThan(0);
    expect(step.test({ S })).toBe(true);
  });

  it('nivel 5: el marcador A sobre la rotura completa el paso', () => {
    const step = L('n5').steps.find(s => s.id === 'marker');
    const S = baseS(); S.meas = acquiredEvent('break', [1550]).meas;
    S.markers.A = 3.40; expect(step.test({ S })).toBe(true);
    S.markers.A = 3.0; expect(step.test({ S })).toBe(false);
  });

  it('nivel 6: con umbral de empalme de 0,10 dB el alimentador es «Incorrecto»', () => {
    const settings = factorySettings(); settings.thr.splice.v = 0.1;
    const fail = L('n6').steps.find(s => s.id === 'fail');
    expect(fail.test({ data: acquiredEvent('feeder', [1550], { settings }) })).toBe(true);
    const thr = L('n6').steps.find(s => s.id === 'thr');
    const S = baseS(); expect(thr.test({ S })).toBe(false);
    S.nextSettings.thr.splice.v = 0.1; expect(thr.test({ S })).toBe(true);
  });

  it('nivel 3: seleccionar el empalme que falla', () => {
    const step = L('n3').steps.find(s => s.id === 'splice');
    const S = baseS();
    S.rows = [{ kind: 'event', ev: { type: 'nonreflective', loss: 0.08 } }, { kind: 'event', ev: { type: 'nonreflective', loss: 0.41 } }];
    S.selRow = 0; expect(step.test({ S })).toBe(false);
    S.selRow = 1; expect(step.test({ S })).toBe(true);
  });
});
