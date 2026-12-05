/* =====================================================================
   MOTOR DE LA PRÁCTICA GUIADA (lógica pura, sin DOM)
   Cada nivel tiene pasos secuenciales y preguntas de control.
   - Paso con `on`: se comprueba cuando llega ese evento de la aplicación
     (test(ctx) recibe ctx.data con los datos del evento).
   - Paso sin `on`: se comprueba periódicamente sobre el estado (ctx.S).
   Solo cuenta el primer paso pendiente: hay que avanzar en orden.
   ===================================================================== */
export function newProgress() { return { current: null, levels: {} }; }

export function levelState(progress, levelId) {
  return (progress.levels[levelId] ||= { steps: {}, answers: {} });
}
export function currentStep(progress, level) {
  const st = levelState(progress, level.id);
  return level.steps.find(s => !st.steps[s.id]) || null;
}

/* Evalúa el paso actual; devuelve el paso completado o null */
export function evaluate(progress, level, ctx) {
  const step = currentStep(progress, level);
  if (!step) return null;
  if ((step.on || null) !== (ctx.type || null)) return null;
  let ok = false;
  try { ok = !!step.test(ctx); } catch (e) { ok = false; }
  if (!ok) return null;
  levelState(progress, level.id).steps[step.id] = true;
  return step;
}

/* Responde a una pregunta; devuelve true si es correcta */
export function answer(progress, level, qid, option) {
  const q = level.questions.find(x => x.id === qid);
  if (!q) throw new Error(`Pregunta desconocida: ${qid}`);
  const correct = option === q.correct;
  const a = levelState(progress, level.id).answers;
  a[qid] = { option, correct, tries: ((a[qid] && a[qid].tries) || 0) + 1 };
  return correct;
}

export function levelSummary(progress, level) {
  const st = levelState(progress, level.id);
  const steps = level.steps.filter(s => st.steps[s.id]).length;
  const questions = level.questions.filter(q => st.answers[q.id]?.correct).length;
  const total = level.steps.length + level.questions.length;
  return { steps, questions, done: steps + questions, total, complete: steps + questions === total };
}

export function resetLevel(progress, levelId) { delete progress.levels[levelId]; }
