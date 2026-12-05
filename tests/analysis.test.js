import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { acquire, seedRandom, trueLoss, truthEvents, PRM } from './helpers.js';
import { buildRows, detectMacrobends, measure4pt, measureSection, deadZone, autoConfigure, applySpanFromAdv } from '../src/core/analysis.js';
import { factorySettings, factoryAdv, factoryPrefs, normalizeSettings, thrV, WL, RANGE_ITEMS, SCENARIOS } from '../src/core/constants.js';
import { ghostsOf } from '../src/core/model.js';

beforeEach(() => { seedRandom(); });
afterEach(() => { vi.restoreAllMocks(); });

const lossEvents = (tr) => tr.analysis.events.filter(e => e.loss != null && !e.ghost);

describe('detección de eventos en las fibras simuladas', () => {
  for (const scenario of Object.keys(SCENARIOS)) for (const wl of [1310, 1550]) {
    it(`${scenario} @ ${wl} nm: posiciones y pérdidas coinciden con la fibra real`, () => {
      const { tr } = acquire(scenario, wl);
      const evs = tr.analysis.events;
      expect(evs[0].type).toBe('launch');
      expect(evs.at(-1).type).toBe('end');
      const truth = truthEvents(scenario);
      const truthLoss = truth.filter(e => e.kind !== 'end' && e.kind !== 'break');
      expect(lossEvents(tr)).toHaveLength(truthLoss.length);
      lossEvents(tr).forEach((ev, i) => {
        expect(Math.abs(ev.pos - truthLoss[i].d)).toBeLessThan(2 * tr.dx + 1e-4);
        expect(ev.loss).toBeCloseTo(trueLoss(truthLoss[i], wl), 1);
      });
      const end = truth.at(-1);
      expect(Math.abs(evs.at(-1).pos - end.d)).toBeLessThan(2 * tr.dx + 1e-4);
    });
  }

  it('clasifica conectores como reflexivos y la ganancia aparente como evento positivo', () => {
    const { tr } = acquire('trunk', 1310);
    const types = tr.analysis.events.map(e => e.type);
    expect(types.filter(t => t === 'reflective')).toHaveLength(1);
    expect(types).toContain('positive');
  });

  it('una rotura es un final de fibra no reflexivo', () => {
    const { tr } = acquire('break', 1550);
    const end = tr.analysis.events.at(-1);
    expect(end.type).toBe('end');
    expect(end.reflective).toBe(false);
  });

  it('un extremo abierto es un final reflexivo con reflectancia ≈ −14,6 dB', () => {
    const { tr } = acquire('feeder', 1310);
    const end = tr.analysis.events.at(-1);
    expect(end.reflective).toBe(true);
    expect(end.refl).toBeCloseTo(-14.6, 0);
  });

  it('sin latiguillo conectado solo aparece el final en el conector frontal', () => {
    const { tr } = acquire('feeder', 1310, { fiber: { connected: false } });
    expect(tr.analysis.events).toHaveLength(1);
    expect(tr.analysis.events[0].type).toBe('end');
  });

  it('el umbral de detección de empalmes oculta los eventos pequeños', () => {
    const settings = factorySettings(); settings.det.splice = 0.1;
    const { tr } = acquire('feeder', 1310, { settings });
    const losses = lossEvents(tr).map(e => e.loss);
    expect(losses.every(l => Math.abs(l) >= 0.1)).toBe(true);
    expect(losses).toHaveLength(3);
  });

  it('un conector frontal sucio aumenta la reflectancia del nivel de emisión', () => {
    const clean = acquire('macro', 1310).tr.analysis.events[0].refl;
    const dirty = acquire('macro', 1310, { fiber: { dirty: true } }).tr.analysis.events[0].refl;
    expect(clean).toBeCloseTo(-47, 0);
    expect(dirty).toBeCloseTo(-33, 0);
  });
});

describe('secciones de fibra y tramo', () => {
  it('la atenuación de cada sección coincide con la de la fibra (también tras un conector)', () => {
    for (const wl of [1310, 1550]) {
      const { tr, settings } = acquire('macro', wl);
      const secs = buildRows(tr, settings).rows.filter(r => r.kind === 'section');
      expect(secs).toHaveLength(3);
      for (const s of secs) expect(Math.abs(s.att - WL[wl].att)).toBeLessThan(0.03);
    }
  });

  it('la longitud del tramo es la distancia hasta el final de fibra', () => {
    const { tr, settings } = acquire('feeder', 1550);
    expect(buildRows(tr, settings).span.len).toBeCloseTo(12.318, 2);
  });

  it('la pérdida del tramo = secciones + eventos intermedios', () => {
    const { tr, settings } = acquire('feeder', 1550);
    const { span } = buildRows(tr, settings);
    const fiber = 12.3184 * WL[1550].att;
    const events = truthEvents('feeder').filter(e => e.loss != null).reduce((s, e) => s + e.loss, 0);
    expect(span.loss).toBeCloseTo(fiber + events, 1);
  });

  it('ocultar secciones no cambia la pérdida del tramo', () => {
    const { tr, settings } = acquire('feeder', 1310);
    expect(buildRows(tr, settings, false).span.loss).toBeCloseTo(buildRows(tr, settings, true).span.loss, 6);
  });

  it('incluir la reflexión final empeora el ORL', () => {
    const settings = factorySettings();
    const { tr } = acquire('short', 1310, { settings });
    const without = buildRows(tr, settings).span.orl;
    settings.includeEnd = true;
    const withEnd = buildRows(tr, settings).span.orl;
    expect(withEnd).toBeLessThan(without);
    expect(withEnd).toBeCloseTo(14.9, 0);
  });

  it('la fibra de lanzamiento por distancia desplaza el inicio del tramo', () => {
    const adv = { ...factoryAdv(), launchOn: true, spanMode: 'len', launchLen: 1.0 };
    const { tr, settings } = acquire('macro', 1310, { adv });
    const { span } = buildRows(tr, settings);
    expect(span.startPos).toBeCloseTo(1.035, 2);
    expect(span.len).toBeCloseTo(1.2348 - 1.0352, 2);
  });

  it('con fibra de lanzamiento se incluye la pérdida del evento de inicio de tramo (manual p. 58)', () => {
    const adv = { ...factoryAdv(), launchOn: true, spanMode: 'len', launchLen: 1.0 };
    const { tr, settings } = acquire('macro', 1310, { adv });
    expect(settings.includeStart).toBe(false);
    const start = buildRows(tr, settings).rows.find(r => r.kind === 'event' && r.isStart);
    expect(start.ev.loss).toBeGreaterThan(0.3);
    expect(start.cum).toBeCloseTo(start.ev.loss, 6);
  });

  it('con fibra de lanzamiento el conector de inicio cuenta para el estado correcto/incorrecto', () => {
    const adv = { ...factoryAdv(), launchOn: true, spanMode: 'len', launchLen: 1.0 };
    const settings = factorySettings(); settings.thr.conn.v[1310] = 0.2;
    const { tr } = acquire('macro', 1310, { adv, settings });
    const start = buildRows(tr, settings).rows.find(r => r.kind === 'event' && r.isStart);
    expect(start.fail.loss).toBe(true);
    expect(buildRows(tr, settings).span.status).toBe('fail');
  });

  it('sin fibra de lanzamiento el evento de inicio sigue excluido por defecto', () => {
    const { tr, settings } = acquire('feeder', 1310);
    const adv = { ...factoryAdv(), spanMode: 'event', launchOn: true, launchEv: 2 };
    applySpanFromAdv(tr.analysis, adv, tr);
    expect(buildRows(tr, settings).rows.find(r => r.isStart).cum).toBeGreaterThan(0);
    applySpanFromAdv(tr.analysis, factoryAdv(), tr);
    expect(buildRows(tr, settings).rows.find(r => r.isStart).cum).toBe(0);
  });

  it('si no hay evento cerca del final de tramo indicado, se inserta uno (manual p. 58)', () => {
    const { tr } = acquire('feeder', 1310);
    const an = tr.analysis, n = an.events.length, endPos = an.events.at(-1).pos;
    const adv = { ...factoryAdv(), recvOn: true, spanMode: 'len', recvLen: 0.6 };
    const target = endPos - 0.6;
    expect(Math.min(...an.events.map(e => Math.abs(e.pos - target)))).toBeGreaterThan(Math.max(4 * deadZone(tr), 0.05));
    applySpanFromAdv(an, adv, tr);
    const end = an.events.find(e => e.id === an.spanEndId);
    expect(end.autoSpan).toBe(true);
    expect(end.pos).toBeCloseTo(target, 6);
    expect(an.events).toHaveLength(n + 1);
    expect(an.events.map(e => e.pos)).toEqual(an.events.map(e => e.pos).slice().sort((a, b) => a - b));
    // Volver a aplicar no duplica el evento insertado
    applySpanFromAdv(an, adv, tr);
    expect(an.events.filter(e => e.autoSpan)).toHaveLength(1);
    // Y al quitar la fibra de recepción desaparece
    applySpanFromAdv(an, factoryAdv(), tr);
    expect(an.events).toHaveLength(n);
  });

  it('si hay un evento cerca del final de tramo indicado, no se inserta ninguno', () => {
    const { tr } = acquire('feeder', 1310);
    const an = tr.analysis, n = an.events.length, endPos = an.events.at(-1).pos;
    const near = an.events.at(-2);
    applySpanFromAdv(an, { ...factoryAdv(), recvOn: true, spanMode: 'len', recvLen: endPos - near.pos - 0.003 }, tr);
    expect(an.events).toHaveLength(n);
    expect(an.spanEndId).toBe(near.id);
  });
});

describe('umbrales correcto / incorrecto', () => {
  it('los umbrales se definen por longitud de onda (manual p. 44)', () => {
    const settings = factorySettings();
    settings.thr.splice.v[1550] = 1.5;                 // solo 1550 nm
    const b = acquire('macro', 1550, { settings });
    expect(buildRows(b.tr, settings).span.status).toBe('pass');
    settings.thr.splice.v[1550] = 0.3; settings.thr.splice.v[1310] = 1.5;
    expect(buildRows(b.tr, settings).span.status).toBe('fail');
  });

  it('admite umbrales con un único valor (formato anterior) y los normaliza', () => {
    const settings = factorySettings();
    settings.thr.splice = { on: true, v: 1.5 };
    expect(thrV(settings.thr.splice, 1550)).toBe(1.5);
    const b = acquire('macro', 1550, { settings });
    expect(buildRows(b.tr, settings).span.status).toBe('pass');
    normalizeSettings(settings);
    expect(settings.thr.splice.v).toEqual({ 1310: 1.5, 1550: 1.5, 1625: 1.5 });
    expect(settings.thr.att.v[1550]).toBe(0.3);
  });

  it('el sufijo del nombre automático tiene un dígito por defecto (formato «#», manual p. 21)', () => {
    expect(factoryPrefs().digits).toBe(1);
  });

  it('macrocurvatura: correcto a 1310 nm, incorrecto a 1550 nm', () => {
    const a = acquire('macro', 1310); const b = acquire('macro', 1550);
    expect(buildRows(a.tr, a.settings).span.status).toBe('pass');
    expect(buildRows(b.tr, b.settings).span.status).toBe('fail');
  });

  it('marca como incorrecto el evento que supera el umbral de empalme', () => {
    const { tr, settings } = acquire('macro', 1550);
    const failed = buildRows(tr, settings).rows.filter(r => r.kind === 'event' && r.fail.loss);
    expect(failed).toHaveLength(1);
    expect(failed[0].ev.pos).toBeCloseTo(1.135, 2);
  });

  it('subir el umbral de empalme lo convierte en correcto', () => {
    const settings = factorySettings(); settings.thr.splice.v[1550] = 1.5;
    const { tr } = acquire('macro', 1550, { settings });
    expect(buildRows(tr, settings).span.status).toBe('pass');
  });

  it('sin umbrales activos el estado es desconocido', () => {
    const settings = factorySettings();
    for (const t of Object.values(settings.thr)) t.on = false;
    const { tr } = acquire('macro', 1550, { settings });
    expect(buildRows(tr, settings).span.status).toBe('unknown');
  });

  it('el umbral de pérdida del tramo se aplica a toda la fibra', () => {
    const settings = factorySettings(); settings.thr.spanLoss.on = true; settings.thr.spanLoss.v[1310] = settings.thr.spanLoss.v[1550] = 3;
    const { tr } = acquire('feeder', 1310, { settings });
    expect(buildRows(tr, settings).span.fail.loss).toBe(true);
  });
});

describe('macrocurvaturas (comparación entre longitudes de onda)', () => {
  it('detecta la macrocurvatura del escenario Macrobend Merge', () => {
    const meas = { settings: factorySettings(), traces: { 1310: acquire('macro', 1310).tr, 1550: acquire('macro', 1550).tr } };
    detectMacrobends(meas);
    expect(meas.macros).toHaveLength(1);
    expect(meas.macros[0].pos).toBeCloseTo(1.135, 2);
    expect(meas.macros[0].delta).toBeCloseTo(0.98 * (WL[1550].macroK - WL[1310].macroK), 1);
  });

  it('no detecta macrocurvaturas si la función está desactivada', () => {
    const settings = factorySettings(); settings.macro.enabled = false;
    const meas = { settings, traces: { 1310: acquire('macro', 1310).tr, 1550: acquire('macro', 1550).tr } };
    detectMacrobends(meas);
    expect(meas.macros).toHaveLength(0);
  });
});

describe('mediciones manuales con marcadores (LSA)', () => {
  it('pérdida en 4 puntos del conector ≈ 0,42 dB y nunca negativa', () => {
    const { tr, settings } = acquire('macro', 1310);
    const pos = 1.0352, dz = deadZone(tr);
    const r = measure4pt(tr, { a: pos - 0.15, A: pos - 4 * tr.dx, B: pos + 1.5 * dz, b: pos + 0.09 }, settings);
    expect(r.loss).toBeGreaterThan(0);
    expect(r.loss).toBeCloseTo(0.42, 1);
    expect(r.refl).toBeCloseTo(-44.5, 0);
  });

  it('pérdida y atenuación de una sección entre dos marcadores', () => {
    const { tr } = acquire('macro', 1310);
    const r = measureSection(tr, { A: 0.2, B: 0.9 });
    expect(r.att).toBeCloseTo(WL[1310].att, 1);
    expect(r.loss).toBeCloseTo(0.7 * WL[1310].att, 1);
  });
});

describe('índice de refracción (IOR) y factor de hélice', () => {
  it('las distancias se escalan con el IOR configurado', () => {
    const settings = factorySettings(); settings.ior[1310] = 1.48;
    const ref = acquire('feeder', 1310).tr.analysis.events.at(-1).pos;
    const scaled = acquire('feeder', 1310, { settings }).tr.analysis.events.at(-1).pos;
    expect(scaled / ref).toBeCloseTo(1.4677 / 1.48, 3);
  });

  it('el factor de hélice acorta la longitud del cable', () => {
    const settings = factorySettings(); settings.helix = 2;
    const ref = acquire('feeder', 1550).tr.analysis.events.at(-1).pos;
    const scaled = acquire('feeder', 1550, { settings }).tr.analysis.events.at(-1).pos;
    expect(scaled / ref).toBeCloseTo(1 / 1.02, 3);
  });
});

describe('configuración automática (AUTO)', () => {
  const fiber = (scenario) => ({ scenario, connected: true });
  it('elige un alcance ≥ 1,5 × la longitud de la fibra', () => {
    for (const sc of ['macro', 'feeder', 'trunk']) {
      const { r } = autoConfigure(1550, 30, factorySettings(), fiber(sc));
      const len = SCENARIOS[sc].events.at(-1).d;
      expect(RANGE_ITEMS[r].v).toBeGreaterThanOrEqual(len * 1.5);
      if (r > 0) expect(RANGE_ITEMS[r - 1].v).toBeLessThan(len * 1.5);
    }
  });
  it('el alcance optimizado usa un margen menor', () => {
    const normal = autoConfigure(1550, 30, factorySettings(), fiber('trunk'));
    const opt = autoConfigure(1550, 30, factorySettings(), fiber('trunk'), true);
    expect(opt.r).toBeLessThanOrEqual(normal.r);
  });
  it('fibras largas requieren pulsos más anchos', () => {
    const short = autoConfigure(1550, 30, factorySettings(), fiber('short'));
    const trunk = autoConfigure(1550, 30, factorySettings(), fiber('trunk'));
    expect(trunk.p).toBeGreaterThan(short.p);
  });
});

it('PRM cubre todos los escenarios', () => { expect(Object.keys(PRM).sort()).toEqual(Object.keys(SCENARIOS).sort()); });

describe('reflexiones fantasma', () => {
  it('posición 2·dj − di y reflectancia 2·Rj + Ri; se descartan las inapreciables', () => {
    const g = ghostsOf(-38, [{ pos: 1.25, refl: -14.5 }, { pos: 3.9, refl: -45 }], 3.9);
    expect(g).toHaveLength(1);
    expect(g[0].pos).toBeCloseTo(2.5, 9);
    expect(g[0].refl).toBeCloseTo(-67, 9);
    expect(g[0].loss).toBe(0);
  });

  for (const wl of [1310, 1550]) it(`escenario «ghost» @ ${wl} nm: el fantasma aparece al doble de distancia del conector, sin pérdida`, () => {
    const { tr, settings } = acquire('ghost', wl);
    const evs = tr.analysis.events;
    const conn = evs.find(e => e.type === 'reflective' && !e.ghost);
    const ghost = evs.find(e => e.ghost);
    expect(conn.pos).toBeCloseTo(1.2507, 2);
    expect(ghost.type).toBe('reflective');                 // el analizador lo toma por un reflexivo más
    expect(ghost.pos).toBeCloseTo(2 * conn.pos, 2);
    expect(Math.abs(ghost.loss)).toBeLessThan(0.02);
    expect(ghost.refl).toBeLessThan(conn.refl - 40);
    // La traza muestra un pico real en esa posición (por encima de la retrodispersión de alrededor)
    const i = Math.round(ghost.pos / tr.dx), around = Math.round(0.05 / tr.dx);
    const peak = Math.max(...tr.y.slice(i - 2, i + 6));
    expect(peak - tr.y[i - around]).toBeGreaterThan(1);
    // No altera la pérdida del tramo: el nivel es el mismo antes y después del fantasma
    expect(tr.y[i + around] - tr.y[i - around]).toBeCloseTo(-2 * 0.05 * tr.truth.att, 0);
    expect(buildRows(tr, settings).rows.find(r => r.kind === 'event' && r.ev.ghost).fail.loss).toBeUndefined();
  });

  it('el fantasma de un extremo muy reflexivo cae más allá del final y no se analiza', () => {
    const { tr } = acquire('short', 1310);
    const g = tr.truth.events.filter(e => e.kind === 'ghost');
    expect(g).toHaveLength(1);
    expect(g[0].pos).toBeCloseTo(2 * 0.0853, 3);
    expect(tr.analysis.events.some(e => e.ghost)).toBe(false);
  });
});
