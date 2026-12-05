import { vi } from 'vitest';
import { makeModel, traceFromModel, sampleTrace } from '../src/core/model.js';
import { analyzeTrace } from '../src/core/analysis.js';
import { factorySettings, factoryAdv, SCENARIOS, WL } from '../src/core/constants.js';
import { mulberry32 } from '../src/core/util.js';

/* Parámetros de adquisición razonables para cada fibra simulada */
export const PRM = {
  macro: { range: 2.5, pulse: 30, dur: 15 },
  feeder: { range: 20, pulse: 275, dur: 30 },
  trunk: { range: 80, pulse: 2500, dur: 60 },
  break: { range: 5, pulse: 100, dur: 30 },
  short: { range: 1.25, pulse: 5, dur: 15 },
  ghost: { range: 5, pulse: 30, dur: 15 },
};

/* Ruido reproducible: sustituye Math.random por un generador con semilla */
export function seedRandom(seed = 2026) {
  const rng = mulberry32(seed);
  return vi.spyOn(Math, 'random').mockImplementation(rng);
}

/* Simula una adquisición promediada completa y su análisis */
export function acquire(scenario, wl, { prm = PRM[scenario], settings = factorySettings(), adv = factoryAdv(), fiber = {} } = {}) {
  const model = makeModel(wl, 'SM', prm, settings, { scenario, connected: true, dirty: false, live: false, ...fiber });
  const tr = traceFromModel(model, prm.dur, settings);
  tr.seed = 12345; tr.elapsed = prm.dur; tr.has = true;
  tr.sigma = sampleTrace(model, prm.dur, tr.y);
  tr.analysis = analyzeTrace(tr, settings, adv);
  return { tr, settings, adv };
}

/* Pérdida "real" de un evento a una longitud de onda (incluida la macrocurvatura) */
export const trueLoss = (ev, wl) => ev.loss + (ev.macro || 0) * WL[wl].macroK;
export const truthEvents = (scenario) => SCENARIOS[scenario].events;
