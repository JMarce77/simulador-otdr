import { analyzeMeasurement, bumpEventId } from './analysis.js';
import { DEVICE, WL, factoryAdv, factorySettings, normalizeSettings } from './constants.js';
import { clone } from './util.js';

/* =====================================================================
   FORMATO DE ARCHIVO: serialización interna y exportación/importación JSON
   ===================================================================== */
export const TRACE_FORMAT = 'otdr-sim/measurement';
export const TRACE_FORMAT_VERSION = 1;

export class TraceFileError extends Error {}

/* Copia serializable de una medición (Float32Array → array con 3 decimales) */
export function serializeMeas(m) {
  const o = { ...m, traces: {} };
  for (const [k, t] of Object.entries(m.traces)) o.traces[k] = { ...t, y: Array.from(t.y, v => Math.round(v * 1000) / 1000) };
  return o;
}
export function deserializeMeas(o) {
  const m = clone(o);
  if (m.settings) normalizeSettings(m.settings);
  for (const t of Object.values(m.traces)) { t.y = Float32Array.from(t.y); t.has = true; if (t.analysis) t.analysis.events.forEach(e => { bumpEventId(e.id); }); }
  return m;
}

/* Exporta una medición como texto JSON con cabecera de formato y versión */
export function measToJSON(m) {
  if (!m || !Object.keys(m.traces || {}).length) throw new TraceFileError('No hay ninguna medición para exportar.');
  if (m.rt) throw new TraceFileError('Las trazas en tiempo real no se pueden exportar. Realice una adquisición promediada.');
  const doc = {
    format: TRACE_FORMAT, version: TRACE_FORMAT_VERSION,
    exportedAt: new Date().toISOString(),
    device: { model: DEVICE.model, serial: DEVICE.serial, version: DEVICE.version },
    measurement: serializeMeas(m),
  };
  return JSON.stringify(doc, null, 1);
}

const isNum = (v) => typeof v === 'number' && Number.isFinite(v);

/* Lee y valida un archivo JSON exportado; devuelve una medición lista para usar */
export function measFromJSON(text) {
  let doc;
  try { doc = JSON.parse(text); } catch (e) { throw new TraceFileError('El archivo no es un JSON válido.'); }
  if (!doc || doc.format !== TRACE_FORMAT) throw new TraceFileError('El archivo no es una medición exportada por el simulador OTDR.');
  if (!Number.isInteger(doc.version) || doc.version < 1) throw new TraceFileError('Versión de formato no válida.');
  if (doc.version > TRACE_FORMAT_VERSION) throw new TraceFileError(`El archivo usa la versión ${doc.version} del formato, más reciente que la admitida (${TRACE_FORMAT_VERSION}). Actualice el simulador.`);
  const o = doc.measurement;
  if (!o || typeof o !== 'object' || !o.traces || typeof o.traces !== 'object') throw new TraceFileError('El archivo no contiene ninguna medición.');
  const wls = Object.keys(o.traces);
  if (!wls.length) throw new TraceFileError('La medición no contiene trazas.');
  for (const k of wls) {
    const t = o.traces[k], where = `Traza ${k} nm`;
    if (!t || !WL[t.wl] || String(t.wl) !== k) throw new TraceFileError(`${where}: longitud de onda no admitida.`);
    for (const f of ['range', 'pulse', 'N', 'dx', 'w', 'L0', 'BS', 'Ysat', 'sigma', 'ior']) if (!isNum(t[f])) throw new TraceFileError(`${where}: falta el campo numérico «${f}».`);
    if (!Array.isArray(t.y) || t.y.length !== t.N || !t.y.every(isNum)) throw new TraceFileError(`${where}: los datos de la traza están incompletos o dañados.`);
    if (!t.truth || !Array.isArray(t.truth.events) || !isNum(t.truth.att)) throw new TraceFileError(`${where}: falta el modelo de la fibra.`);
    if (t.analysis != null && !Array.isArray(t.analysis.events)) throw new TraceFileError(`${where}: análisis dañado.`);
  }
  // Completa con valores de fábrica los campos que falten (archivos de versiones anteriores)
  const base = {
    name: null, rt: false, date: new Date().toISOString(), port: 'SM', ident: {}, macros: [],
    order: wls.map(Number),
  };
  const m = deserializeMeas({ ...base, ...o, rt: false, settings: { ...factorySettings(), ...(o.settings || {}) }, adv: { ...factoryAdv(), ...(o.adv || {}) } });
  m.saved = false;
  if (Object.values(m.traces).some(t => !t.analysis)) analyzeMeasurement(m);
  return m;
}
