import { registerSW } from 'virtual:pwa-register';

/* =====================================================================
   PWA: registro del service worker y aviso de nueva versión.
   Solo en http/https: el archivo único abierto con doble clic (file://) no lo admite.
   ===================================================================== */
if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol) && !import.meta.env.DEV) {
  const updateSW = registerSW({
    onNeedRefresh() { showBanner(() => updateSW(true)); },
    onRegisteredSW(url, reg) {
      // Comprueba si hay versión nueva cada hora mientras la app está abierta
      if (reg) setInterval(() => { if (navigator.onLine) reg.update(); }, 60 * 60 * 1000);
    },
  });
}

function showBanner(reload) {
  if (document.getElementById('pwaUpdate')) return;
  const b = document.createElement('div');
  b.id = 'pwaUpdate';
  b.setAttribute('role', 'status');
  b.innerHTML = '<span>Hay una versión nueva del simulador.</span><button type="button" class="pr-btn green" data-act="reload">Recargar</button><button type="button" class="pr-btn" data-act="later">Más tarde</button>';
  b.addEventListener('click', (e) => {
    const act = e.target.closest('[data-act]')?.dataset.act;
    if (act === 'reload') reload();
    if (act === 'later') b.remove();
  });
  document.body.appendChild(b);
}
