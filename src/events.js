/* =====================================================================
   Bus de eventos de la aplicación (lo usa la práctica guiada para saber
   qué acciones realiza el alumno: medir, guardar, exportar, etc.)
   ===================================================================== */
const listeners = new Set();
export function onAppEvent(fn) { listeners.add(fn); return () => listeners.delete(fn); }
export function emit(type, data = {}) { for (const fn of listeners) { try { fn(type, data); } catch (e) { console.error(e); } } }
