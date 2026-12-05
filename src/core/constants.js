/* ---------------- Datos del equipo ---------------- */
export const DEVICE = { model: 'MAX-715B-M1', serial: 'MX7-1067254', calib: '2026-03-14', version: '4.0.1.1', platform: 'MaxTester 700B (Mini ToolBox X)' };
export const WL = {
  1310: { att: 0.330, bsCoef: -79.44, ior: 1.467700, bsOff: 0.0, macroK: 0.12, orlInf: 31.5 },
  1550: { att: 0.190, bsCoef: -81.87, ior: 1.468200, bsOff: -1.2, macroK: 1.00, orlInf: 33.0 },
  1625: { att: 0.210, bsCoef: -82.24, ior: 1.468500, bsOff: -1.6, macroK: 1.55, orlInf: 33.5 },
};
export const ALL_WLS = [1310, 1550, 1625];
export const PORTS = {
  SM: { label: 'SM/9 µm', wls: [1310, 1550], core: '9 µm' },
  SMLIVE: { label: 'SM Live/9 µm', wls: [1625], core: '9 µm' },
};
export const RANGE_ITEMS = [
  { v: 1.25, label: '1.25', angle: -90 }, { v: 2.5, label: '2.5', angle: -45 }, { v: 5, label: '5', angle: 0 },
  { v: 10, label: '10', angle: 38 }, { v: 20, label: '20', angle: 72 }, { v: 40, label: '40', angle: 108 },
  { v: 80, label: '80', angle: 145 }, { v: 160, label: '160', angle: 180 }, { v: 260, label: '260', angle: 225 },
];
export const PULSE_ITEMS = [
  { v: 5, label: '5 ns', angle: -90 }, { v: 10, label: '10 ns', angle: -58 }, { v: 30, label: '30 ns', angle: -28 },
  { v: 50, label: '50 ns', angle: 0 }, { v: 100, label: '100 ns', angle: 32 }, { v: 275, label: '275 ns', angle: 66 },
  { v: 500, label: '500 ns', angle: 100 }, { v: 1000, label: '1 µs', angle: 134 }, { v: 2500, label: '2.5 µs', angle: 168 },
  { v: 10000, label: '10 µs', angle: 200 }, { v: 20000, label: '20 µs', angle: 234 },
];
export const DUR_ITEMS = [
  { v: 5, label: '5', angle: -90 }, { v: 10, label: '10', angle: -48 }, { v: 15, label: '15', angle: -8 },
  { v: 30, label: '30', angle: 30 }, { v: 45, label: '45', angle: 68 }, { v: 60, label: '60', angle: 108 },
  { v: 90, label: '90', angle: 148 }, { v: 120, label: '120', angle: 188 }, { v: 180, label: '180', angle: 228 },
];
/* "No todos los anchos de pulso son compatibles con todos los alcances" (manual p. 64) */
export const PULSE_LIMITS = [[0, 4], [0, 5], [0, 6], [0, 7], [1, 8], [2, 9], [4, 10], [5, 10], [7, 10]];
export const MOD_ITEMS = ['Continuo', '1 kHz', '2 kHz', '1 kHz + Parpadeo', '2 kHz + Parpadeo'];
export const UNITS = { km: { f: 1, label: 'km', dec: 4 }, m: { f: 1000, label: 'm', dec: 1 }, kft: { f: 3.28084, label: 'kft', dec: 4 }, mi: { f: 0.621371, label: 'mi', dec: 4 } };

export function fmtPulse(ns) { return ns >= 1000 ? (ns / 1000) + ' µs' : ns + ' ns'; }

/* ---------------- Fibras simuladas (panel del instructor) ---------------- */
export const SCENARIOS = {
  macro: { name: 'Enlace 1,2 km — conector + macrocurvatura (Macrobend Merge)', events: [
    { d: 1.0352, kind: 'conn', loss: 0.42, refl: -44.5 },
    { d: 1.1351, kind: 'splice', loss: 0.06, macro: 0.98 },
    { d: 1.2348, kind: 'end', refl: -31.0 },
  ] },
  feeder: { name: 'Alimentador 12 km — empalmes, conector y extremo abierto', events: [
    { d: 2.1043, kind: 'splice', loss: 0.08 },
    { d: 4.8121, kind: 'splice', loss: 0.13 },
    { d: 7.5302, kind: 'conn', loss: 0.38, refl: -52.0 },
    { d: 9.9050, kind: 'splice', loss: 0.04 },
    { d: 10.4207, kind: 'splice', loss: 0.41 },
    { d: 12.3184, kind: 'end', refl: -14.6 },
  ] },
  trunk: { name: 'Troncal 46 km — empalmes y ganancia aparente', events: [
    { d: 4.21, kind: 'splice', loss: 0.05 }, { d: 8.93, kind: 'splice', loss: 0.07 },
    { d: 13.12, kind: 'splice', loss: -0.11 }, { d: 17.64, kind: 'splice', loss: 0.04 },
    { d: 22.41, kind: 'conn', loss: 0.35, refl: -49.0 }, { d: 26.80, kind: 'splice', loss: 0.09 },
    { d: 31.32, kind: 'splice', loss: 0.06 }, { d: 35.95, kind: 'splice', loss: 0.12, macro: 0.35 },
    { d: 40.27, kind: 'splice', loss: 0.03 }, { d: 46.274, kind: 'end', refl: -40.0 },
  ] },
  break: { name: 'Rotura no reflexiva a 3,4 km', events: [
    { d: 0.8121, kind: 'conn', loss: 0.31, refl: -48.0 },
    { d: 2.0503, kind: 'splice', loss: 0.05, macro: 0.45 },
    { d: 3.4182, kind: 'break' },
  ] },
  short: { name: 'Latiguillo corto 85 m (fibra corta)', events: [
    { d: 0.0853, kind: 'end', refl: -14.7 },
  ] },
  /* Conector desacoplado (cámara de aire, ≈ −14,5 dB) a 1,25 km y conector del panel algo reflexivo (−38 dB):
     la luz rebota entre ambos y aparece un fantasma a 2 × 1,25 = 2,50 km, sin pérdida. */
  ghost: { name: 'Enlace 3,9 km — conector con cámara de aire y reflexión fantasma', frontR: -38.0, events: [
    { d: 1.2507, kind: 'conn', loss: 0.95, refl: -14.5 },
    { d: 3.1180, kind: 'splice', loss: 0.07 },
    { d: 3.9046, kind: 'end', refl: -45.0 },
  ] },
};


/* ---------------- Configuración por defecto (valores de fábrica) ---------------- */
export function factorySettings() {
  return {
    ior: { 1310: 1.467700, 1550: 1.468200, 1625: 1.468500 },
    rbs: { 1310: -79.44, 1550: -81.87, 1625: -82.24 },
    helix: 0.0,
    includeStart: false, includeEnd: false,
    macro: { enabled: true, delta: 0.50 },
    det: { splice: 0.020, refl: -72.0, eof: 5.000 },
    thr: {
      splice: { on: true, v: perWl(0.300) }, conn: { on: true, v: perWl(0.750) }, refl: { on: true, v: perWl(-40.0) },
      att: { on: true, v: { 1310: 0.400, 1550: 0.300, 1625: 0.350 } },
      spanLoss: { on: false, v: perWl(15.000) }, spanLenMin: { on: false, v: perWl(0.0) }, spanLenMax: { on: false, v: perWl(50.0) },
      orl: { on: true, v: perWl(27.0) },
    },
  };
}

/* ---------------- Umbrales de correcto/incorrecto por longitud de onda (manual p. 44) ----------------
   La casilla (on) es común a todas las longitudes de onda; el valor (v) se define para cada una. */
export const THR_KEYS = ['splice', 'conn', 'refl', 'att', 'spanLoss', 'spanLenMin', 'spanLenMax', 'orl'];
function perWl(v) { return { 1310: v, 1550: v, 1625: v }; }
/* Valor del umbral a una longitud de onda (admite el formato antiguo con un único valor) */
export function thrV(t, wl) {
  if (typeof t.v === 'number') return t.v;
  return t.v[wl] ?? t.v[1310] ?? Object.values(t.v)[0];
}
/* Convierte los umbrales de archivos y ajustes anteriores (un valor común) al formato por longitud de onda */
export function normalizeSettings(settings) {
  const f = factorySettings();
  settings.thr = { ...f.thr, ...(settings.thr || {}) };
  for (const k of THR_KEYS) {
    const t = settings.thr[k];
    if (typeof t.v === 'number') t.v = perWl(t.v);
    else t.v = { ...f.thr[k].v, ...t.v };
  }
  return settings;
}
export function factoryAdv() { return { spanMode: 'len', launchOn: false, launchLen: 0.0, launchEv: 2, recvOn: false, recvLen: 0.0, recvEv: 1, firstConn: false, perWl: false, highRes: false, keepAuto: false, optRange: false }; }
export function factoryPrefs() {
  return {
    unit: 'km', defaultView: 'Resumen', allowRef: false, reportOnSave: false, askName: false, format: 'trc', autoSave: false,
    namePrefix: 'Fibra', nextNum: 1, digits: 1,   // formato de sufijo «#» (manual p. 21)
    grid: true, blackBg: false, overview: true, showSections: true, zoomOnSelect: true, showFileName: true,
    repType: 'PDF', repTraces: 'Todas',
    repSec: { global: true, general: true, locations: true, results: true, graph: true, markers: true, events: true, macro: true, thresholds: true, params: true, config: true },
  };
}
export const IDENT_FIELDS = [
  ['cableId', 'Referencia de cable'], ['fiberId', 'Referencia de fibra'], ['locA', 'Ubicación A'], ['locB', 'Ubicación B'],
  ['opA', 'Operador A'], ['opB', 'Operador B'], ['customer', 'Cliente'], ['company', 'Empresa'], ['job', 'Referencia de trabajo'],
];

