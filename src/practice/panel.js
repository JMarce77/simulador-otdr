import { $ } from '../core/util.js';
import { esc } from '../core/util.js';
import { onAppEvent } from '../events.js';
import { S } from '../state.js';
import { LS } from '../storage/localStore.js';
import { applySimSetup } from '../ui/hardware.js';
import { toast } from '../ui/ui.js';
import { answer, currentStep, evaluate, levelState, levelSummary, newProgress, resetLevel } from './engine.js';
import { LEVELS } from './levels.js';

/* =====================================================================
   PANEL DE PRÁCTICA GUIADA (columna lateral, fuera del equipo)
   ===================================================================== */
const P = Object.assign(newProgress(), LS.get('practice', {}));
if (!P.current || !LEVELS.some(l => l.id === P.current)) P.current = LEVELS[0].id;
let collapsed = !!LS.get('practiceCollapsed', false);
let flashStep = null;          // paso recién completado (animación)
const feedback = {};           // última respuesta mostrada por pregunta

const level = () => LEVELS.find(l => l.id === P.current);
const save = () => LS.set('practice', P);

function render() {
  const panel = $('#practicePanel'), body = $('#prBody');
  panel.classList.toggle('collapsed', collapsed);
  $('#prToggle').textContent = collapsed ? '▸' : '▾';
  $('#prToggle').setAttribute('aria-expanded', String(!collapsed));
  if (collapsed) return;
  const lv = level(), st = levelState(P, lv.id), sum = levelSummary(P, lv), cur = currentStep(P, lv);
  const idx = LEVELS.indexOf(lv);
  let h = `<div class="pr-levels" role="tablist">${LEVELS.map((l, i) => {
    const s = levelSummary(P, l);
    return `<button class="pr-lv ${l.id === lv.id ? 'sel' : ''} ${s.complete ? 'done' : ''}" data-lv="${l.id}" title="Nivel ${i + 1}: ${esc(l.title)} (${s.done}/${s.total})" role="tab" aria-selected="${l.id === lv.id}">${i + 1}</button>`;
  }).join('')}</div>`;
  h += `<div class="pr-title">Nivel ${idx + 1} · ${esc(lv.title)}</div><div class="pr-obj">${esc(lv.objective)}</div>`;
  h += `<div class="pr-bar"><i style="width:${(100 * sum.done / sum.total).toFixed(0)}%"></i></div>`;
  h += `<div class="pr-meta"><span>Pasos ${sum.steps}/${lv.steps.length}</span><span>Preguntas ${sum.questions}/${lv.questions.length}</span></div>`;
  h += `<button class="pr-btn primary" id="prSetup" title="Configura la fibra bajo prueba y los puertos para este nivel">${st.started ? 'Volver a preparar la fibra' : 'Preparar práctica y empezar'}</button>`;
  if (!st.started) h += `<div class="pr-obj">Pulsa el botón para configurar la fibra del nivel. Los pasos empiezan a contar a partir de ese momento.</div>`;
  if (sum.complete) {
    h += `<div class="pr-done"><b>¡Nivel completado!</b>${idx < LEVELS.length - 1 ? `<button class="pr-btn green" id="prNext">Siguiente nivel: ${esc(LEVELS[idx + 1].title)} ▸</button>` : '<span>Has completado todo el itinerario. ¡Enhorabuena!</span>'}</div>`;
  }
  h += `<div class="pr-h">Pasos</div><ol class="pr-steps">${lv.steps.map((s, i) => {
    const done = !!st.steps[s.id], isCur = cur && cur.id === s.id;
    return `<li class="${done ? 'done' : isCur && st.started ? 'cur' : ''} ${flashStep === s.id ? 'pr-flash' : ''}"><span class="ic">${done ? '✓' : isCur && st.started ? '▶' : i + 1}</span><span>${esc(s.text)}</span></li>`;
  }).join('')}</ol>`;
  h += `<div class="pr-h">Preguntas de control</div>`;
  for (const q of lv.questions) {
    const a = st.answers[q.id], fb = feedback[q.id];
    const solved = a && a.correct;
    h += `<div class="pr-q"><p>${esc(q.text)}</p>${q.options.map((o, i) => {
      const cls = solved && i === q.correct ? 'ok' : (fb && fb.option === i && !fb.correct ? 'bad' : '');
      return `<button data-q="${q.id}" data-opt="${i}" class="${cls}" ${solved ? 'disabled' : ''}>${esc(o)}</button>`;
    }).join('')}`;
    if (solved) h += `<div class="pr-fb ok">✓ Correcto. ${esc(q.explain)}</div>`;
    else if (fb && !fb.correct) h += `<div class="pr-fb bad">✗ No es correcto. Piénsalo de nuevo${fb.tries > 1 ? ' (revisa la traza o el manual)' : ''}.</div>`;
    h += `</div>`;
  }
  h += `<div class="pr-foot"><button class="pr-btn" id="prReset" title="Borra el progreso de este nivel">Reiniciar nivel</button></div>`;
  const scroll = body.scrollTop;
  body.innerHTML = h;
  body.scrollTop = scroll;
  flashStep = null;
}

function check(type, data) {
  if (collapsed) return;
  const lv = level();
  if (!levelState(P, lv.id).started) return;           // aún no se ha pulsado «Preparar práctica»
  const before = levelSummary(P, lv).complete;
  let changed = false, step;
  // Un evento puede completar un paso y dejar el siguiente (de estado) ya cumplido
  while ((step = evaluate(P, lv, { S, type, data }))) {
    changed = true; flashStep = step.id; toast(`✓ Paso completado: ${step.text.split(/[.:]/)[0]}`);
    type = null; data = undefined;
  }
  if (!changed) return;
  save(); render();
  if (!before && levelSummary(P, lv).complete) toast(`¡Nivel «${lv.title}» completado!`);
}

$('#prToggle').addEventListener('click', () => { collapsed = !collapsed; LS.set('practiceCollapsed', collapsed); render(); window.dispatchEvent(new Event('resize')); });
$('#prBody').addEventListener('click', (e) => {
  const lvBtn = e.target.closest('[data-lv]');
  if (lvBtn) { P.current = lvBtn.dataset.lv; save(); render(); return; }
  const opt = e.target.closest('[data-opt]');
  if (opt) {
    const lv = level(), qid = opt.dataset.q, option = Number(opt.dataset.opt);
    const before = levelSummary(P, lv).complete;
    const correct = answer(P, lv, qid, option);
    feedback[qid] = { option, correct, tries: levelState(P, lv.id).answers[qid].tries };
    save(); render();
    if (!before && levelSummary(P, lv).complete) toast(`¡Nivel «${lv.title}» completado!`);
    return;
  }
  if (e.target.closest('#prSetup')) {
    if (!S.powered) { toast('Encienda primero el equipo con POWER'); return; }
    applySimSetup(level().setup); levelState(P, P.current).started = true; save(); render();
    toast('Práctica preparada: fibra y puertos configurados'); return;
  }
  if (e.target.closest('#prNext')) { const i = LEVELS.indexOf(level()); P.current = LEVELS[i + 1].id; save(); render(); return; }
  if (e.target.closest('#prReset')) { resetLevel(P, P.current); for (const k of Object.keys(feedback)) delete feedback[k]; save(); render(); toast('Nivel reiniciado'); }
});

onAppEvent((type, data) => check(type, data));
setInterval(() => check(null), 400);
render();
