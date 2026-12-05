import './style.css';
import './core/util.js';
import './core/constants.js';
import './core/model.js';
import './storage/localStore.js';
import './state.js';
import './core/analysis.js';
import './ui/ui.js';
import './ui/graph.js';
import './ui/graphTools.js';
import './ui/otdrTab.js';
import './ui/acquisition.js';
import './ui/tabs.js';
import './ui/eventsTab.js';
import './ui/measTab.js';
import './ui/summaryTab.js';
import './ui/sourceTab.js';
import './dialogs/dialog.js';
import './dialogs/advanced.js';
import './dialogs/ident.js';
import './dialogs/configTest.js';
import './dialogs/prefs.js';
import './storage/files.js';
import './dialogs/report.js';
import './dialogs/eventEdit.js';
import './ui/menu.js';
import './ui/hardware.js';
import './practice/panel.js';
import './pwa.js';
import { analyzeMeasurement } from './core/analysis.js';
import { factoryAdv, factorySettings } from './core/constants.js';
import { makeModel, sampleTrace, traceFromModel } from './core/model.js';
import { $, clamp } from './core/util.js';
import { S, newMeasurement } from './state.js';
import { deserializeMeas, filesDB, serializeMeas } from './storage/files.js';
import { LS } from './storage/localStore.js';
import { drawAll, refreshAll } from './ui/graph.js';
import { autoMarkers } from './ui/measTab.js';
import { initDial } from './ui/otdrTab.js';
import { toast } from './ui/ui.js';

/* =====================================================================
   INICIALIZACIÓN
   ===================================================================== */
function synthesize(name, scenario, wls, prm) {
  const fiber = { scenario, connected: true, dirty: false, live: false };
  const m = newMeasurement(); m.settings = factorySettings(); m.adv = factoryAdv(); m.port = 'SM';
  m.ident = { cableId: 'CAB-0142', fiberId: 'F07', locA: 'Central Norte', locB: 'Armario FTTH 12', opA: 'Técnico de campo', opB: '', customer: 'Operador de red', company: 'Instalaciones FO', job: 'OT-2026-118', comments: 'Traza de ejemplo incluida con el simulador.' };
  for (const wl of wls) {
    const model = makeModel(wl, 'SM', prm, m.settings, fiber);
    const tr = traceFromModel(model, prm.dur, m.settings);
    tr.elapsed = prm.dur; tr.has = true; tr.sigma = sampleTrace(model, prm.dur, tr.y);
    m.traces[wl] = tr; m.order.push(wl);
  }
  analyzeMeasurement(m);
  m.name = name; m.saved = true; m.savedAt = '2026-01-01T09:00:00';
  return m;
}
function fitDevice() {
  const dev = $('#device'), sc = $('#deviceScaler');
  // Espacio fijo (sin escalar): columna lateral 300 + separación 18 + márgenes del cuerpo + botón POWER
  const s = clamp(Math.min((window.innerWidth - 380) / dev.offsetWidth, (window.innerHeight - 40) / dev.offsetHeight), 0.4, 1);
  dev.style.transformOrigin = 'top left'; dev.style.transform = `scale(${s})`;
  sc.style.width = (dev.offsetWidth * s) + 'px'; sc.style.height = (dev.offsetHeight * s) + 'px';}
function init() {
  initDial('range'); initDial('pulse'); initDial('duration');
  let db = filesDB();
  if (!db['Macrobend Merge.trc']) {
    db['Macrobend Merge.trc'] = serializeMeas(synthesize('Macrobend Merge.trc', 'macro', [1310, 1550], { range: 2.5, pulse: 30, dur: 15 }));
    db['Alimentador 12 km.trc'] = serializeMeas(synthesize('Alimentador 12 km.trc', 'feeder', [1310, 1550], { range: 20, pulse: 275, dur: 30 }));
    LS.set('files', db);
  }
  db = filesDB();
  S.meas = db['Macrobend Merge.trc'] ? deserializeMeas(db['Macrobend Merge.trc']) : synthesize('Macrobend Merge.trc', 'macro', [1310, 1550], { range: 2.5, pulse: 30, dur: 15 });
  S.cur = { src: 'main', wl: 1310 };
  $('#btnTodas').classList.toggle('active-amber', S.showAll);
  autoMarkers(); S.markers.A = S.meas.traces[1310].analysis.events.find(e => e.type !== 'launch')?.pos ?? 1.0;
  fitDevice(); window.addEventListener('resize', fitDevice);
  new ResizeObserver(() => drawAll()).observe($('#graphContainer'));
  refreshAll();
  toast('Simulador listo — Macrobend Merge.trc cargado');
}
init();
