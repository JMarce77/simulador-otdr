import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { acquire, seedRandom } from './helpers.js';
import { measToJSON, measFromJSON, TraceFileError, TRACE_FORMAT, TRACE_FORMAT_VERSION } from '../src/core/traceFile.js';
import { buildRows, detectMacrobends } from '../src/core/analysis.js';
import { factorySettings, factoryAdv } from '../src/core/constants.js';

beforeEach(() => { seedRandom(); });
afterEach(() => vi.restoreAllMocks());

function measurement() {
  const settings = factorySettings();
  const m = {
    name: 'Fibra001.trc', saved: true, rt: false, date: '2026-12-05T10:00:00.000Z', port: 'SM',
    traces: { 1310: acquire('macro', 1310, { settings }).tr, 1550: acquire('macro', 1550, { settings }).tr },
    order: [1310, 1550], ident: { cableId: 'CAB-1' }, settings, adv: factoryAdv(), macros: [],
  };
  detectMacrobends(m);
  return m;
}
const docOf = (m) => JSON.parse(measToJSON(m));
const expectError = (text, re) => { expect(() => measFromJSON(text)).toThrow(TraceFileError); expect(() => measFromJSON(text)).toThrow(re); };

describe('exportar JSON', () => {
  it('incluye cabecera de formato, versión y equipo', () => {
    const doc = docOf(measurement());
    expect(doc.format).toBe(TRACE_FORMAT);
    expect(doc.version).toBe(TRACE_FORMAT_VERSION);
    expect(doc.device.model).toBe('MAX-715B-M1');
    expect(doc.measurement.traces[1310].y).toHaveLength(4000);
  });
  it('rechaza mediciones vacías o en tiempo real', () => {
    expect(() => measToJSON(null)).toThrow(TraceFileError);
    expect(() => measToJSON({ ...measurement(), rt: true })).toThrow(/tiempo real/);
  });
});

describe('importar JSON', () => {
  it('ida y vuelta: conserva trazas, eventos, resultados e identificación', () => {
    const m = measurement();
    const back = measFromJSON(measToJSON(m));
    expect(back.saved).toBe(false);
    expect(back.ident.cableId).toBe('CAB-1');
    expect(back.macros).toHaveLength(1);
    for (const wl of [1310, 1550]) {
      const a = m.traces[wl], b = back.traces[wl];
      expect(b.y).toBeInstanceOf(Float32Array);
      expect(Math.max(...Array.from(b.y, (v, i) => Math.abs(v - a.y[i])))).toBeLessThan(6e-4);
      expect(b.analysis.events.map(e => e.type)).toEqual(a.analysis.events.map(e => e.type));
      const ra = buildRows(a, m.settings).span, rb = buildRows(b, back.settings).span;
      expect(rb.loss).toBeCloseTo(ra.loss, 6);
      expect(rb.status).toBe(ra.status);
    }
  });

  it('vuelve a analizar las trazas que no traen análisis', () => {
    const doc = docOf(measurement());
    delete doc.measurement.traces[1550].analysis;
    const back = measFromJSON(JSON.stringify(doc));
    expect(back.traces[1550].analysis.events.length).toBeGreaterThan(2);
  });

  it('completa con valores de fábrica la configuración que falte', () => {
    const doc = docOf(measurement());
    delete doc.measurement.settings; delete doc.measurement.adv; delete doc.measurement.ident;
    const back = measFromJSON(JSON.stringify(doc));
    expect(back.settings.thr.splice.v).toEqual({ 1310: 0.3, 1550: 0.3, 1625: 0.3 });
    expect(back.adv.spanMode).toBe('len');
    expect(back.ident).toEqual({});
  });

  it('convierte los umbrales antiguos (un valor común) al formato por longitud de onda', () => {
    const doc = docOf(measurement());
    doc.measurement.settings.thr.splice = { on: true, v: 0.2 };
    doc.measurement.settings.thr.orl = { on: true, v: 30 };
    const back = measFromJSON(JSON.stringify(doc));
    expect(back.settings.thr.splice.v).toEqual({ 1310: 0.2, 1550: 0.2, 1625: 0.2 });
    expect(back.settings.thr.orl.v[1550]).toBe(30);
  });

  it('rechaza archivos que no son JSON o no son del simulador', () => {
    expectError('no es json', /JSON válido/);
    expectError(JSON.stringify({ hola: 1 }), /no es una medición/);
  });

  it('rechaza versiones de formato más recientes', () => {
    const doc = docOf(measurement()); doc.version = TRACE_FORMAT_VERSION + 1;
    expectError(JSON.stringify(doc), /más reciente/);
  });

  it('rechaza trazas dañadas', () => {
    const cut = docOf(measurement()); cut.measurement.traces[1310].y.length = 100;
    expectError(JSON.stringify(cut), /incompletos o dañados/);
    const nan = docOf(measurement()); nan.measurement.traces[1310].y[5] = 'x';
    expectError(JSON.stringify(nan), /incompletos o dañados/);
    const wl = docOf(measurement()); wl.measurement.traces[1310].wl = 850;
    expectError(JSON.stringify(wl), /longitud de onda/);
    const noTruth = docOf(measurement()); delete noTruth.measurement.traces[1310].truth;
    expectError(JSON.stringify(noTruth), /modelo de la fibra/);
  });
});
