import { describe, it, expect, afterEach, vi } from 'vitest';
import { makeModel, traceFromModel, sampleTrace, heightOf, avgGain, buildTruth } from '../src/core/model.js';
import { factorySettings, WL } from '../src/core/constants.js';
import { seedRandom } from './helpers.js';

afterEach(() => vi.restoreAllMocks());
const fiber = { scenario: 'feeder', connected: true, dirty: false, live: false };

describe('modelo físico de la traza', () => {
  it('el promedio reduce el ruido según 1/√(1+2t)', () => {
    seedRandom();
    const m = makeModel(1550, 'SM', { range: 20, pulse: 275, dur: 30 }, factorySettings(), fiber);
    const y = new Float32Array(m.N);
    const s1 = sampleTrace(m, 1, y), s30 = sampleTrace(m, 30, y);
    expect(s1 / s30).toBeCloseTo(Math.sqrt(61 / 3), 6);
    expect(avgGain(30)).toBeGreaterThan(avgGain(1));
  });

  it('la traza tiene 4000 muestras y respeta el alcance', () => {
    const m = makeModel(1310, 'SM', { range: 20, pulse: 275, dur: 30 }, factorySettings(), fiber);
    const tr = traceFromModel(m, 30, factorySettings());
    expect(tr.N).toBe(4000);
    expect(tr.dx * (tr.N - 1)).toBeCloseTo(20, 9);
  });

  it('la pendiente de retrodispersión coincide con la atenuación de la fibra', () => {
    const t = buildTruth(1550, factorySettings(), fiber);
    expect(t.att).toBeCloseTo(WL[1550].att, 9);
    expect(t.events.at(-1).pos).toBeCloseTo(12.3184, 4);
  });

  it('la altura de un pico Fresnel crece con la reflectancia', () => {
    const BS = WL[1310].bsCoef + 10 * Math.log10(100);
    expect(heightOf(BS, -14)).toBeGreaterThan(heightOf(BS, -45));
    expect(heightOf(BS, -45)).toBeGreaterThan(0);
  });

  it('el tráfico activo solo afecta al puerto SM', () => {
    const live = { ...fiber, live: true };
    expect(makeModel(1310, 'SM', { range: 20, pulse: 275, dur: 30 }, factorySettings(), live).live).toBe(true);
    expect(makeModel(1625, 'SMLIVE', { range: 20, pulse: 275, dur: 30 }, factorySettings(), live).live).toBe(false);
  });
});
