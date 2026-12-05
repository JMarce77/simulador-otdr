/* ---------------- Persistencia ---------------- */
/* localStorage si está disponible; si no (p. ej. origen opaco), memoria de la sesión */
const MEM_STORE = {};
const LS_OK = (() => { try { localStorage.setItem('otdrSim.test', '1'); localStorage.removeItem('otdrSim.test'); return true; } catch (e) { return false; } })();
export const LS = {
  get(k, d) {
    try { const v = LS_OK ? localStorage.getItem('otdrSim.' + k) : MEM_STORE[k]; return v ? JSON.parse(v) : d; } catch (e) { return d; }
  },
  set(k, v) {
    const s = JSON.stringify(v);
    if (!LS_OK) { MEM_STORE[k] = s; return true; }
    try { localStorage.setItem('otdrSim.' + k, s); return true; } catch (e) { return false; }
  },
  remove(k) { if (LS_OK) localStorage.removeItem('otdrSim.' + k); else delete MEM_STORE[k]; },
};

