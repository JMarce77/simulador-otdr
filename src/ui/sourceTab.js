import { MOD_ITEMS, PORTS } from '../core/constants.js';
import { $ } from '../core/util.js';
import { S } from '../state.js';
import { renderStart } from './acquisition.js';
import { drawAll, setLed } from './graph.js';
import { toast } from './ui.js';

/* ---------------- Fuente (manual cap. 10) ---------------- */
export function renderSource() {
  const wls = PORTS[S.port].wls;
  if (!wls.includes(S.source.wl)) S.source.wl = wls[0];
  const wlBox = $('#srcWlList'); wlBox.innerHTML = '';
  wls.forEach(wl => { const r = document.createElement('div'); r.className = 'radio-row' + (S.source.wl === wl ? ' selected' : ''); r.innerHTML = `<div class="radio-dot"></div>${wl} nm`; r.addEventListener('click', () => { S.source.wl = wl; renderSource(); setLed(); drawAll(); }); wlBox.appendChild(r); });
  const modBox = $('#srcModList'); modBox.innerHTML = '';
  MOD_ITEMS.forEach((m, i) => { const r = document.createElement('div'); r.className = 'radio-row' + (S.source.mod === i ? ' selected' : ''); r.innerHTML = `<div class="radio-dot"></div>${m}`; r.addEventListener('click', () => { S.source.mod = i; renderSource(); setLed(); drawAll(); }); modBox.appendChild(r); });
  const b = $('#btnSource'); b.textContent = S.source.on ? 'Apagar' : 'Encender'; b.classList.toggle('on', S.source.on); b.disabled = !!S.acq;
  const con = S.ports[S.port].connected;
  $('#srcStatus').innerHTML = S.source.on
    ? `<span class="em">● Emitiendo</span> ${S.source.wl} nm — ${MOD_ITEMS[S.source.mod]}<br>Puerto ${PORTS[S.port].label}${con ? '' : ' <span class="em">(sin fibra conectada)</span>'}<br><span class="note-small">${S.source.mod === 0 ? 'Modo CW: medición de pérdida con medidor de potencia GeX.' : 'Tono para identificación de fibra (FOT930 / FPM-300).'}</span>`
    : `Fuente apagada<br><span class="note-small">Seleccione la longitud de onda y la modulación, y pulse Encender.</span>`;
}
$('#btnSource').addEventListener('click', () => {
  if (S.acq) return toast('No disponible durante la adquisición OTDR');
  S.source.on = !S.source.on; renderSource(); renderStart(); setLed(); drawAll();
  toast(S.source.on ? `Fuente encendida: ${S.source.wl} nm, ${MOD_ITEMS[S.source.mod]}` : 'Fuente apagada');
});

