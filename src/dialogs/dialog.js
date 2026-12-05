import { $, $$, esc } from '../core/util.js';

/* =====================================================================
   SISTEMA DE DIÁLOGOS
   ===================================================================== */
export function openDialog({ title, html, buttons, width = 520, onOpen }) {
  return new Promise(resolve => {
    const ov = document.createElement('div'); ov.className = 'dlg-overlay';
    const box = document.createElement('div'); box.className = 'dlg'; box.style.width = width + 'px';
    box.innerHTML = `<div class="dlg-title">${esc(title)}</div><div class="dlg-body">${html}</div><div class="dlg-buttons"></div>`;
    const bar = box.querySelector('.dlg-buttons');
    (buttons || [{ label: 'Aceptar', primary: true }]).forEach(b => {
      const el = document.createElement('button'); el.className = 'dlg-btn' + (b.primary ? ' primary' : ''); el.textContent = b.label;
      if (b.left) el.style.marginRight = 'auto';
      el.addEventListener('click', async () => {
        if (b.action) { const r = await b.action(box); if (r === false) return; }
        if (b.keepOpen) return;
        ov.remove(); resolve({ value: b.value ?? b.label, box });
      });
      bar.appendChild(el);
    });
    ov.appendChild(box); $('#dialogLayer').appendChild(ov);
    $$('.dlg-tab', box).forEach(t => t.addEventListener('click', () => {
      $$('.dlg-tab', box).forEach(x => x.classList.toggle('active', x === t));
      $$('.dlg-pane', box).forEach(p => p.classList.toggle('active', p.dataset.pane === t.dataset.pane));
    }));
    if (onOpen) onOpen(box);
  });
}
export async function msgBox(html, title = 'OTDR') { await openDialog({ title, html: `<p>${html}</p>`, width: 470 }); }
export async function askBox(html, labels, title = 'OTDR') { const r = await openDialog({ title, html: `<p>${html}</p>`, width: 490, buttons: labels.map((l, i) => ({ label: l, value: l, primary: i === 0 })) }); return r.value; }
export const val = (box, id) => box.querySelector('#' + id).value;
export const chk = (box, id) => box.querySelector('#' + id).checked;
export const num = (box, id, d) => { const v = parseFloat(String(val(box, id)).replace(',', '.')); return isFinite(v) ? v : d; };

