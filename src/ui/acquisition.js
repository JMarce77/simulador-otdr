import { emit } from '../events.js';
import { analyzeTrace, autoConfigure, detectMacrobends } from '../core/analysis.js';
import { DUR_ITEMS, PORTS, PULSE_ITEMS, RANGE_ITEMS } from '../core/constants.js';
import { makeModel, sampleTrace, traceFromModel } from '../core/model.js';
import { $, $$ } from '../core/util.js';
import { askBox, msgBox } from '../dialogs/dialog.js';
import { S, fiberOf, newMeasurement, paramsOf, pset } from '../state.js';
import { saveMeasurement } from '../storage/files.js';
import { drawAll, refreshAll, setLed } from './graph.js';
import { autoMarkers } from './measTab.js';
import { refreshDials, renderWlList, selectWl } from './otdrTab.js';
import { renderPanel, setTab } from './tabs.js';
import { allEntries, curEntry, toast } from './ui.js';

/* =====================================================================
   BOTONES INICIAR (Promedio / T. real) Y MOTOR DE ADQUISICIÓN
   ===================================================================== */
export function renderStart() {
  const z = $('#startZone'); z.innerHTML = '';
  const mk = (label, cls, fn, small) => { const b = document.createElement('button'); b.className = 'btn-start-3d' + (cls ? ' ' + cls : '') + (small ? ' small' : ''); b.innerHTML = label; b.disabled = S.source.on; b.addEventListener('click', fn); z.appendChild(b); return b; };
  const avg = S.acq && S.acq.mode === 'avg', rt = S.acq && S.acq.mode === 'rt';
  if (!S.rt) {
    mk(avg ? 'Detener' : 'Iniciar', avg ? 'running' : '', () => avg ? stopAverage() : startAverage());
  } else {
    mk(avg ? 'Detener' : 'Iniciar<br>Promedio', avg ? 'running' : '', () => avg ? stopAverage() : startAverage(), true);
    mk(rt ? 'Detener<br>T. real' : 'Iniciar<br>T. real', rt ? 'running' : '', () => rt ? stopRT() : startRT(), true);
  }
  const busy = !!S.acq;
  $$('.square-btn-3d[data-action="Abrir"], .square-btn-3d[data-action="Guardar"], .square-btn-3d[data-action="Informe"]').forEach(b => b.disabled = busy);
  $$('.menu-item-3d').forEach(b => b.disabled = busy && b.dataset.menu !== 'Identificacion' && b.dataset.menu !== 'PrefUsuario');
  $$('.ui-tab[data-tab="Fuente"]').forEach(b => b.disabled = busy);
  $('#btnMoreParams').disabled = busy && S.acq.mode === 'avg';
}

export async function confirmUnsaved() {
  if (S.meas && !S.meas.saved && !S.meas.rt && Object.keys(S.meas.traces).length) {
    const r = await askBox('Los resultados de la medición actual no se han guardado.<br>¿Desea guardarlos antes de continuar?', ['Sí', 'No', 'Cancelar']);
    if (r === 'Cancelar' || r == null) return false;
    if (r === 'Sí') return await saveMeasurement(false);
  }
  return true;
}
async function preflight() {
  if (S.source.on) { await msgBox('Apague la fuente de luz (pestaña Fuente) antes de iniciar una adquisición OTDR.'); return false; }
  const wls = PORTS[S.port].wls.filter(w => S.wlChecked[w]);
  if (!wls.length) { await msgBox('Seleccione al menos una longitud de onda de prueba (casilla con X).'); return false; }
  if (S.sim.live && S.port === 'SM' && S.ports.SM.connected) {
    const r = await askBox('<b>PRECAUCIÓN:</b> se ha detectado potencia óptica en la fibra conectada al puerto SM.<br>Nunca conecte una fibra activa al puerto OTDR sin una configuración adecuada; la señal afectará la adquisición y una señal &gt; 10 dBm podría dañar el módulo.<br><br>Para pruebas de fibra activa utilice el puerto <b>SM Live</b> (filtrado).<br>¿Desea continuar de todos modos?', ['Sí', 'No'], 'Advertencia');
    if (r !== 'Sí') return false;
  }
  if (S.adv.firstConn && (!S.ports[S.port].connected || S.sim.dirty)) {
    await msgBox('<b>Comprobación del primer conector</b><br>Se ha detectado una pérdida inusualmente alta en la primera conexión: es posible que no haya ninguna fibra conectada al puerto del OTDR o que el conector esté sucio.<br><br>Limpie e inspeccione el conector y verifique la conexión.', 'OTDR');
    return false;
  }
  return wls;
}
function acqOrder(wls) {
  const first = wls.includes(S.selWl) ? S.selWl : wls[0];
  return [first, ...wls.filter(w => w !== first).sort((a, b) => a - b)];
}

async function startAverage() {
  if (S.acq && S.acq.mode === 'rt') stopRT(true);
  const wls = await preflight(); if (!wls) return;
  if (!(await confirmUnsaved())) return;
  const meas = newMeasurement();
  S.meas = meas; S.view = null; S.selRow = -1; S.rows = null;
  const order = acqOrder(wls);
  S.cur = { src: 'main', wl: order[0] };
  S.acq = { mode: 'avg', queue: order, qi: 0, elapsed: 0, model: null, timer: null, wl: order[0] };
  beginWl();
  renderStart(); setLed(); renderPanel(S.tab);
}
function beginWl() {
  const a = S.acq; const wl = a.queue[a.qi];
  a.wl = wl; a.elapsed = 0;
  if (S.auto) { const p = pset(wl); const cfg = autoConfigure(wl, DUR_ITEMS[p.d].v, S.nextSettings, fiberOf(S.port), S.adv.optRange); p.r = cfg.r; p.p = cfg.p; toast(`AUTO ${wl} nm: ${RANGE_ITEMS[cfg.r].v} km, ${PULSE_ITEMS[cfg.p].label}`); }
  S.selWl = wl; S.cur = { src: 'main', wl };
  const prm = paramsOf(wl);
  a.model = makeModel(wl, S.port, prm, S.meas.settings, fiberOf(S.port));
  S.meas.traces[wl] = traceFromModel(a.model, prm.dur, S.meas.settings);
  S.view = null;
  renderWlList(); refreshDials();
  if (!a.timer) a.timer = setInterval(tickAcq, 200);
}
function tickAcq() {
  const a = S.acq; if (!a || a.mode !== 'avg') return;
  const prm = paramsOf(a.wl);
  if (prm.range !== a.model.range || prm.pulse !== a.model.pulse) {
    a.model = makeModel(a.wl, S.port, prm, S.meas.settings, fiberOf(S.port));
    S.meas.traces[a.wl] = traceFromModel(a.model, prm.dur, S.meas.settings);
    a.elapsed = 0; S.view = null; toast('Parámetros modificados: se restablece el promedio');
  }
  a.elapsed += 0.2;
  const tr = S.meas.traces[a.wl];
  tr.dur = prm.dur; tr.elapsed = a.elapsed; tr.has = true;
  tr.sigma = sampleTrace(a.model, a.elapsed, tr.y);
  if (a.elapsed >= prm.dur - 1e-6) finishWl();
  drawAll();
}
function finishWl() {
  const a = S.acq; const tr = S.meas.traces[a.wl];
  tr.analysis = analyzeTrace(tr, S.meas.settings, S.meas.adv);
  if (!S.meas.order.includes(a.wl)) S.meas.order.push(a.wl);
  a.qi++;
  if (a.qi < a.queue.length) beginWl(); else completeAcquisition(false);
}
export function stopAverage() {
  const a = S.acq; if (!a) return;
  const tr = S.meas.traces[a.wl];
  if (tr && a.elapsed >= 0.6) { tr.analysis = analyzeTrace(tr, S.meas.settings, S.meas.adv); if (!S.meas.order.includes(a.wl)) S.meas.order.push(a.wl); }
  else if (tr) delete S.meas.traces[a.wl];
  completeAcquisition(true);
}
function completeAcquisition(stopped) {
  const a = S.acq; clearInterval(a.timer); S.acq = null;
  const meas = S.meas;
  if (!Object.keys(meas.traces).length) { S.meas = null; refreshAll(); toast('Adquisición detenida'); return; }
  detectMacrobends(meas);
  if (S.auto && !S.adv.keepAuto) { S.auto = false; $('#btnAuto').classList.remove('active-orange'); }
  S.cur = { src: 'main', wl: meas.order[0] || Number(Object.keys(meas.traces)[0]) };
  S.selWl = S.cur.wl; S.selRow = -1; S.rows = null; S.view = null;
  autoMarkers();
  refreshAll();
  toast(stopped ? 'Adquisición interrumpida: se muestra la información adquirida' : 'Adquisición y análisis finalizados');
  const dv = S.prefs.defaultView;
  if (dv !== 'Gráfico') setTab(dv); else if (!S.graphFull) setGraphFull(true);
  if (S.prefs.autoSave) saveMeasurement(true);
  emit('acquired', { meas, fiber: fiberOf(S.port), port: S.port, stopped: !!stopped });
}

function startRT() {
  if (S.acq) return;
  (async () => {
    const wls = await preflight(); if (!wls) return;
    if (!(await confirmUnsaved())) return;
    if (!wls.includes(S.selWl)) S.selWl = wls[0];
    const meas = newMeasurement(); meas.rt = true;
    S.meas = meas; S.view = null; S.selRow = -1; S.rows = null;
    S.acq = { mode: 'rt', wl: S.selWl, model: null, timer: setInterval(tickRT, 250), qi: 0, queue: [S.selWl] };
    S.cur = { src: 'main', wl: S.selWl };
    renderStart(); setLed(); renderWlList(); renderPanel(S.tab); tickRT();
    toast('Tiempo real: la traza se actualiza sin promediar');
    emit('rt', { wl: S.selWl });
  })();
}
function tickRT() {
  const a = S.acq; if (!a || a.mode !== 'rt') return;
  const wl = PORTS[S.port].wls.includes(S.selWl) ? S.selWl : a.wl;
  const prm = paramsOf(wl);
  if (!a.model || a.model.wl !== wl || a.model.range !== prm.range || a.model.pulse !== prm.pulse) {
    if (a.model && a.model.wl !== wl) { delete S.meas.traces[a.model.wl]; S.view = null; }
    if (a.model && (a.model.range !== prm.range)) S.view = null;
    a.model = makeModel(wl, S.port, prm, S.meas.settings, fiberOf(S.port));
    S.meas.traces[wl] = traceFromModel(a.model, 0, S.meas.settings);
    S.meas.order = [wl];
  }
  a.wl = wl; S.cur = { src: 'main', wl };
  const tr = S.meas.traces[wl];
  tr.sigma = sampleTrace(a.model, 0.6, tr.y); tr.elapsed = 0.6; tr.has = true;
  drawAll();
}
export function stopRT(silent) {
  const a = S.acq; if (!a || a.mode !== 'rt') return;
  clearInterval(a.timer); S.acq = null;
  refreshAll();
  if (!silent) toast('Tiempo real detenido (las trazas en tiempo real no se analizan)');
}

$('#btnAuto').addEventListener('click', () => {
  if (S.acq) return toast('No disponible durante la adquisición');
  S.auto = !S.auto; $('#btnAuto').classList.toggle('active-orange', S.auto); refreshDials(); drawAll();
  toast(S.auto ? 'AUTO: el alcance y el pulso se evaluarán al pulsar Iniciar' : 'AUTO desactivado');
});
$('#btnRT').addEventListener('click', () => {
  if (S.acq && S.acq.mode === 'rt') stopRT();
  if (S.acq && S.acq.mode === 'avg') return toast('Detenga la adquisición promediada primero');
  S.rt = !S.rt; $('#btnRT').classList.toggle('active-orange', S.rt); renderStart();
  toast(S.rt ? 'Modo tiempo real activado (RT)' : 'Modo tiempo real desactivado');
});
$('#btnExpand').addEventListener('click', () => setGraphFull(true));
$('#fsRestore').addEventListener('click', () => setGraphFull(false));
$('#fsPrevWl').addEventListener('click', () => cycleTrace(-1));
$('#fsNextWl').addEventListener('click', () => cycleTrace(1));
export function setGraphFull(on) {
  S.graphFull = on; $('#workspace').classList.toggle('graph-full', on);
  if (on) { S.tableFull = false; $('#workspace').classList.remove('table-full'); }
  drawAll();
}

/* Ant. / Todas / Sig. — selección de la traza mostrada (manual p. 122) */
export function cycleTrace(dir) {
  const all = allEntries(); if (!all.length) return toast('No hay trazas');
  if (S.acq && S.acq.mode === 'avg') return toast('Disponible al finalizar la adquisición');
  if (S.acq && S.acq.mode === 'rt') {
    const wls = PORTS[S.port].wls.filter(w => S.wlChecked[w]); const i = wls.indexOf(S.selWl);
    return selectWl(wls[(i + dir + wls.length) % wls.length]);
  }
  const c = curEntry(); let i = all.findIndex(e => e.src === c.src && e.wl === c.wl);
  i = (i + dir + all.length) % all.length;
  S.cur = { src: all[i].src, wl: all[i].wl }; S.selRow = -1; S.rows = null;
  if (all[i].src === 'main' && PORTS[S.port].wls.includes(all[i].wl)) S.selWl = all[i].wl;
  renderWlList(); refreshDials(); renderPanel(S.tab); drawAll();
  toast(`Traza ${all[i].src === 'ref' ? 'de referencia' : 'actual'}: ${all[i].wl} nm`);
}

