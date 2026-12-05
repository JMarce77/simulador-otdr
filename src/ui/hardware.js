import { emit } from '../events.js';
import { SCENARIOS } from '../core/constants.js';
import { makeModel, traceFromModel } from '../core/model.js';
import { $, $$ } from '../core/util.js';
import { askBox } from '../dialogs/dialog.js';
import { S, fiberOf, paramsOf } from '../state.js';
import { LS } from '../storage/localStore.js';
import { drawAll, refreshAll, setLed } from './graph.js';
import { closeSubmenu } from './menu.js';
import { renderSource } from './sourceTab.js';
import { toast } from './ui.js';

/* =====================================================================
   HARDWARE: POWER, puertos EUI, panel del instructor
   ===================================================================== */
function hardStop() { if (S.acq) { clearInterval(S.acq.timer); if (S.acq.mode === 'avg' && S.meas) { S.meas = null; } S.acq = null; } S.source.on = false; }
$('#hwPower').addEventListener('click', () => {
  if (S.powered) {
    hardStop(); S.powered = false; $('#dialogLayer').innerHTML = ''; closeSubmenu();
    $('#offScreen').classList.add('show'); $('#hwPower').classList.remove('on'); setLed(); emit('power', { on: false });
  } else {
    S.powered = true; $('#hwPower').classList.add('on'); $('#offScreen').classList.remove('show');
    const boot = $('#bootScreen'), bar = $('#bootBar'); boot.classList.add('show'); bar.style.width = '0';
    requestAnimationFrame(() => requestAnimationFrame(() => { bar.style.width = '100%'; }));
    setTimeout(() => { boot.classList.remove('show'); S.appOpen = false; $('#homeScreen').classList.add('show'); refreshAll(); emit('power', { on: true }); }, 1500);
  }
});
$$('.eui-port').forEach(p => p.addEventListener('click', () => {
  const k = p.dataset.port; S.ports[k].connected = !S.ports[k].connected; p.classList.toggle('connected', S.ports[k].connected);
  toast(`Latiguillo ${S.ports[k].connected ? 'conectado al' : 'desconectado del'} puerto ${k === 'SM' ? 'SM' : 'SM Live'}`);
  simChanged();
}));
function simChanged() {
  if (S.acq) {
    const a = S.acq; const prm = paramsOf(a.wl);
    a.model = makeModel(a.wl, S.port, prm, S.meas.settings, fiberOf(S.port));
    if (a.mode === 'avg') { S.meas.traces[a.wl] = traceFromModel(a.model, prm.dur, S.meas.settings); a.elapsed = 0; }
    else S.meas.traces[a.wl].truth = a.model.truth;
  }
  drawAll(); if (S.tab === 'Fuente') renderSource();
}
(function initSimPanel() {
  const sel = $('#simScenario');
  sel.innerHTML = Object.entries(SCENARIOS).map(([k, s]) => `<option value="${k}">${s.name}</option>`).join('');
  sel.value = S.sim.scenario;
  sel.addEventListener('change', () => { S.sim.scenario = sel.value; simChanged(); toast('Fibra bajo prueba cambiada (afecta a las próximas adquisiciones)'); });
  $('#simDirty').addEventListener('change', (e) => { S.sim.dirty = e.target.checked; simChanged(); });
  $('#simLive').addEventListener('change', (e) => { S.sim.live = e.target.checked; simChanged(); });
  $('#simReset').addEventListener('click', async () => {
    if ((await askBox('¿Borrar todos los archivos guardados y restablecer las preferencias del simulador?', ['Sí', 'No'])) !== 'Sí') return;
    ['files', 'prefs', 'adv', 'nextSettings', 'nextIdent', 'practice', 'practiceCollapsed'].forEach(k => LS.remove(k));
    location.reload();
  });
})();


/* Prepara la fibra bajo prueba (lo usa la práctica guiada) */
export function applySimSetup(setup) {
  if (setup.scenario) { S.sim.scenario = setup.scenario; $('#simScenario').value = setup.scenario; }
  if (setup.dirty != null) { S.sim.dirty = setup.dirty; $('#simDirty').checked = setup.dirty; }
  if (setup.live != null) { S.sim.live = setup.live; $('#simLive').checked = setup.live; }
  for (const [k, on] of Object.entries(setup.connected || {})) {
    S.ports[k].connected = on; $(`.eui-port[data-port="${k}"]`).classList.toggle('connected', on);
  }
  simChanged();
}
