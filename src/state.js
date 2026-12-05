import { DUR_ITEMS, PULSE_ITEMS, RANGE_ITEMS, factoryAdv, factoryPrefs, factorySettings, normalizeSettings } from './core/constants.js';
import { clone } from './core/util.js';
import { LS } from './storage/localStore.js';

/* ---------------- Estado global ---------------- */
export const S = {
  powered: true, appOpen: true, tab: 'OTDR',
  port: 'SM',
  ports: { SM: { connected: true }, SMLIVE: { connected: false } },
  sim: { scenario: 'macro', dirty: false, live: false },
  wlChecked: { 1310: true, 1550: true, 1625: true },
  selWl: 1310,
  params: { common: { r: 1, p: 2, d: 2 }, perWl: {} },
  auto: false, rt: false,
  adv: Object.assign(factoryAdv(), LS.get('adv', {})),
  nextSettings: normalizeSettings(Object.assign(factorySettings(), LS.get('nextSettings', {}))),
  nextIdent: LS.get('nextIdent', {}),
  prefs: Object.assign(factoryPrefs(), LS.get('prefs', {})),
  meas: null, ref: null,
  cur: { src: 'main', wl: 1310 },
  showAll: true,
  view: null,
  tool: 'cursor', zoomDir: 'both',
  markers: { a: 0.9, A: 1.035, B: 1.12, b: 1.2 },
  mkSel: { A: true },
  measMode: 'event',
  selRow: -1,
  linear: false, tableFull: false, graphFull: false, sumAbbrev: false,
  acq: null,
  source: { on: false, wl: 1310, mod: 0 },
  drag: null,
};

/* Fibra conectada a un puerto, según el panel del instructor */
export function fiberOf(portKey) {
  return { scenario: S.sim.scenario, dirty: S.sim.dirty, live: S.sim.live, connected: S.ports[portKey].connected };
}

export function pset(wl) {
  if (S.adv.perWl) { if (!S.params.perWl[wl]) S.params.perWl[wl] = { ...S.params.common }; return S.params.perWl[wl]; }
  return S.params.common;
}
export function paramsOf(wl) { const p = pset(wl); return { range: RANGE_ITEMS[p.r].v, pulse: PULSE_ITEMS[p.p].v, dur: DUR_ITEMS[p.d].v }; }


export function newMeasurement() {
  return {
    name: null, saved: false, rt: false, date: new Date().toISOString(), port: S.port, traces: {}, order: [],
    ident: clone(S.nextIdent), settings: clone(S.nextSettings), adv: clone(S.adv), macros: [],
  };
}

