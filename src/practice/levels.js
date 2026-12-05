import { ALL_WLS, factorySettings, thrV } from '../core/constants.js';
import { globalStatus } from '../core/analysis.js';

/* =====================================================================
   NIVELES DE LA PRÁCTICA GUIADA (de menos a más)
   setup: fibra que prepara el botón «Preparar práctica» del panel.
   ===================================================================== */

/* ---- Utilidades para las comprobaciones ---- */
const tracesOf = (m) => (m ? Object.values(m.traces) : []);
/* Adquisición promediada completa (no interrumpida) con condiciones opcionales */
export function acquiredWith(data, { scenario, wls, pulseMin, pulseMax, durMax, dirty, live, port } = {}) {
  const m = data.meas;
  if (!m || m.rt || data.stopped) return false;
  const trs = tracesOf(m).filter(t => t.analysis);
  if (!trs.length) return false;
  if (scenario && data.fiber?.scenario !== scenario) return false;
  if (port && data.port !== port) return false;
  if (dirty != null && !!data.fiber?.dirty !== dirty) return false;
  if (live != null && !!data.fiber?.live !== live) return false;
  if (wls && !wls.every(w => m.traces[w]?.analysis)) return false;
  if (pulseMin != null && !trs.every(t => t.pulse >= pulseMin)) return false;
  if (pulseMax != null && !trs.every(t => t.pulse <= pulseMax)) return false;
  if (durMax != null && !trs.every(t => t.dur <= durMax)) return false;
  return true;
}
const selectedEvent = (S) => { const r = S.rows && S.rows[S.selRow]; return r && r.kind === 'event' ? r.ev : null; };
const settingsInUse = (S) => [S.nextSettings, S.meas && S.meas.settings].filter(Boolean);

export const LEVELS = [
  {
    id: 'n1', title: 'Conocer el equipo',
    objective: 'Manejar el MaxTester 700B sin miedo: encendido, aplicación OTDR, archivos, pestañas y zoom.',
    setup: { scenario: 'macro', connected: { SM: true, SMLIVE: false }, dirty: false, live: false },
    steps: [
      { id: 'power', on: 'power', text: 'Apaga el equipo con el botón POWER del borde y vuelve a encenderlo.', test: ({ data }) => data.on === true },
      { id: 'app', text: 'En la pantalla de inicio, abre la aplicación OTDR.', test: ({ S }) => S.powered && S.appOpen },
      { id: 'open', on: 'open', text: 'Pulsa «Abrir» en la barra azul y abre el archivo «Macrobend Merge.trc».', test: ({ data }) => data.name === 'Macrobend Merge.trc' },
      { id: 'tabEv', text: 'Abre la pestaña «Eventos» y observa la tabla.', test: ({ S }) => S.tab === 'Eventos' },
      { id: 'tabSum', text: 'Abre la pestaña «Resumen»: estado global, longitud y pérdida del tramo.', test: ({ S }) => S.tab === 'Resumen' },
      { id: 'zoom', text: 'Amplía una zona del gráfico con las lupas de la barra vertical.', test: ({ S }) => S.view != null },
      { id: 'next', text: 'Pasa a la traza de 1550 nm con el botón «Sig.».', test: ({ S }) => S.cur && S.cur.src === 'main' && S.cur.wl === 1550 },
    ],
    questions: [
      { id: 'x', text: '¿Qué representa el eje horizontal de la traza?',
        options: ['El tiempo que dura la adquisición', 'La distancia a lo largo de la fibra', 'La longitud de onda del láser', 'La potencia óptica emitida'], correct: 1,
        explain: 'El OTDR mide el tiempo de ida y vuelta de la luz retrodispersada y lo convierte en distancia con el índice de refracción (IOR).' },
      { id: 'y', text: '¿Y el eje vertical?',
        options: ['El nivel relativo de la señal retrodispersada, en dB', 'La atenuación en dB/km', 'La reflectancia de cada evento', 'El número de promedios'], correct: 0,
        explain: 'Es el nivel de la potencia que vuelve al OTDR (en dB). Por eso la traza desciende con la distancia: la fibra atenúa.' },
    ],
  },
  {
    id: 'n2', title: 'Primera medición guiada',
    objective: 'Hacer una medición completa: conectar, configurar con AUTO, medir, guardar, exportar y generar el informe.',
    setup: { scenario: 'short', connected: { SM: false, SMLIVE: false }, dirty: false, live: false },
    steps: [
      { id: 'connect', text: 'Conecta el latiguillo: haz clic en el conector SM del borde superior.', test: ({ S }) => S.ports.SM.connected },
      { id: 'auto', text: 'En la pestaña OTDR, activa «AUTO» para que el equipo elija alcance y pulso.', test: ({ S }) => S.auto },
      { id: 'measure', on: 'acquired', text: 'Pulsa «Iniciar» y espera a que termine la medición del latiguillo de 85 m.', test: ({ data }) => acquiredWith(data, { scenario: 'short' }) },
      { id: 'save', on: 'save', text: 'Guarda la medición con el botón «Guardar».', test: () => true },
      { id: 'export', on: 'export', text: 'Exporta la medición: Menú principal › Archivo › Exportar JSON...', test: () => true },
      { id: 'report', on: 'report', text: 'Genera el informe con el botón «Informe».', test: () => true },
    ],
    questions: [
      { id: 'twoPeaks', text: '¿Por qué la traza del latiguillo de 85 m muestra casi solo dos picos?',
        options: ['Porque el OTDR está mal calibrado', 'Porque la fibra está rota a mitad de camino', 'Porque solo se ven el reflejo del conector frontal y el del extremo abierto, separados 85 m', 'Porque AUTO eligió un pulso demasiado ancho'], correct: 2,
        explain: 'Una fibra tan corta casi no tiene tramo de retrodispersión visible: el reflejo del conector frontal y el del extremo abierto ocupan casi toda la traza.' },
      { id: 'auto', text: '¿Qué hace la configuración automática (AUTO)?',
        options: ['Elige alcance y pulso según la longitud y la pérdida de la fibra conectada', 'Guarda la medición automáticamente', 'Elimina el ruido de la traza', 'Cambia la longitud de onda'], correct: 0,
        explain: 'AUTO mide brevemente la fibra para estimar su longitud y su pérdida, y elige el alcance y el pulso adecuados.' },
    ],
  },
  {
    id: 'n3', title: 'Interpretar la traza',
    objective: 'Reconocer cada tipo de evento: nivel de emisión, empalmes, conectores y final de fibra.',
    setup: { scenario: 'feeder', connected: { SM: true, SMLIVE: false }, dirty: false, live: false },
    steps: [
      { id: 'measure', on: 'acquired', text: 'Mide el alimentador de 12 km a 1310 y 1550 nm (ambas casillas marcadas).', test: ({ data }) => acquiredWith(data, { scenario: 'feeder', wls: [1310, 1550] }) },
      { id: 'tabEv', text: 'Abre la pestaña «Eventos».', test: ({ S }) => S.tab === 'Eventos' },
      { id: 'conn', text: 'Selecciona en la tabla el conector (evento reflexivo: pico + escalón).', test: ({ S }) => selectedEvent(S)?.type === 'reflective' },
      { id: 'splice', text: 'Selecciona el empalme que supera el umbral (pérdida ≈ 0,41 dB, marcado en rojo).', test: ({ S }) => { const e = selectedEvent(S); return e && e.type === 'nonreflective' && e.loss > 0.3; } },
      { id: 'end', text: 'Selecciona el final de fibra (extremo abierto, gran reflexión).', test: ({ S }) => selectedEvent(S)?.type === 'end' },
      { id: 'tabSum', text: 'Abre «Resumen» y compara la pérdida del tramo a 1310 y 1550 nm.', test: ({ S }) => S.tab === 'Resumen' },
    ],
    questions: [
      { id: 'calc', text: 'La fibra mide 12,3 km, atenúa 0,19 dB/km a 1550 nm y sus eventos suman ≈ 1,04 dB. ¿Qué pérdida total esperas a 1550 nm?',
        options: ['≈ 1,0 dB', '≈ 2,3 dB', '≈ 3,4 dB', '≈ 5,1 dB'], correct: 2,
        explain: '12,3 km × 0,19 dB/km ≈ 2,34 dB de fibra + 1,04 dB de eventos ≈ 3,4 dB. (A 1310 nm, con 0,33 dB/km, serían ≈ 5,1 dB.)' },
      { id: 'slope', text: '¿Por qué la pendiente de la traza es mayor a 1310 nm que a 1550 nm?',
        options: ['Porque el láser de 1310 nm es menos potente', 'Porque la atenuación de la fibra es mayor a 1310 nm, sobre todo por la dispersión de Rayleigh', 'Porque a 1310 nm el pulso es más ancho', 'Porque los empalmes pierden más a 1310 nm'], correct: 1,
        explain: 'La dispersión de Rayleigh disminuye con la longitud de onda: ≈ 0,33 dB/km a 1310 nm frente a ≈ 0,19 dB/km a 1550 nm.' },
      { id: 'connVsSplice', text: '¿Cómo distingues un conector de un empalme por fusión en la traza?',
        options: ['El conector siempre pierde menos', 'El conector produce un pico de reflexión además del escalón; el empalme solo un escalón', 'El empalme produce un pico mayor', 'No se pueden distinguir'], correct: 1,
        explain: 'Las caras del conector reflejan parte de la luz (reflexión de Fresnel): aparece un pico. El empalme por fusión no tiene interfaz aire-vidrio.' },
    ],
  },
  {
    id: 'n4', title: 'Parámetros de adquisición',
    objective: 'Entender el compromiso entre resolución (pulso estrecho) y alcance (pulso ancho y promediado).',
    setup: { scenario: 'trunk', connected: { SM: true, SMLIVE: false }, dirty: false, live: false },
    steps: [
      { id: 'narrow', on: 'acquired', text: 'Desactiva AUTO y mide la troncal de 46 km con un pulso de 100 ns o menos. ¿Llegas al final?', test: ({ data }) => acquiredWith(data, { scenario: 'trunk', pulseMax: 100 }) },
      { id: 'wide', on: 'acquired', text: 'Mide de nuevo la troncal con un pulso de 2,5 µs o más (alcance ≥ 80 km).', test: ({ data }) => acquiredWith(data, { scenario: 'trunk', pulseMin: 2500 }) },
      { id: 'short', on: 'acquired', text: 'Mide con una duración de 5 s y compara el ruido con la medición anterior.', test: ({ data }) => acquiredWith(data, { durMax: 5 }) },
      { id: 'rt', on: 'rt', text: 'Activa «RT» y pulsa «Iniciar T. real»: gira el dial de pulso y observa la traza en vivo.', test: () => true },
      { id: 'merged', on: 'acquired', text: 'En el panel del instructor elige «Enlace 1,2 km» y mídelo con alcance 10 km y pulso ≥ 500 ns: el conector y la macrocurvatura se combinan en un solo evento.', test: ({ data }) => acquiredWith(data, { scenario: 'macro', pulseMin: 500 }) && Object.values(data.meas.traces).some(t => t.analysis.events.some(e => e.type === 'merged')) },
    ],
    questions: [
      { id: 'pulse20m', text: 'Debes localizar dos empalmes separados 20 m. ¿Qué pulso eliges?',
        options: ['10 ns', '275 ns', '2,5 µs', '20 µs'], correct: 0,
        explain: 'Cada 100 ns de pulso ocupan unos 10 m de fibra. Con 10 ns (≈ 1 m) la zona muerta es de pocos metros y ambos eventos se separan.' },
      { id: 'duration', text: '¿Qué efecto tiene aumentar la duración del promedio?',
        options: ['Ensancha el pulso', 'Reduce el ruido y aumenta el rango dinámico, a costa de más tiempo', 'Aumenta la zona muerta', 'Cambia la escala de distancia'], correct: 1,
        explain: 'Promediar N adquisiciones reduce el ruido aleatorio en √N: la traza se ve más limpia y llega más lejos.' },
      { id: 'wide', text: '¿Por qué con 2,5 µs se ve el final de la troncal y con 100 ns no?',
        options: ['Porque el pulso ancho inyecta más energía (más rango dinámico), a cambio de una zona muerta mayor', 'Porque el pulso ancho reduce la atenuación de la fibra', 'Porque con 100 ns el OTDR mide otra longitud de onda', 'Porque el pulso estrecho satura el detector'], correct: 0,
        explain: 'Más energía por pulso = más señal retrodispersada sobre el ruido. El precio es peor resolución entre eventos cercanos.' },
    ],
  },
  {
    id: 'n5', title: 'Diagnóstico de fallos',
    objective: 'Pensar como un técnico de campo: roturas, macrocurvaturas, conectores sucios y fibras con tráfico.',
    setup: { scenario: 'break', connected: { SM: true, SMLIVE: false }, dirty: false, live: false },
    steps: [
      { id: 'measure', on: 'acquired', text: 'Mide la fibra con la rotura (usa AUTO si quieres).', test: ({ data }) => acquiredWith(data, { scenario: 'break' }) },
      { id: 'marker', text: 'En «Mediciones», coloca el marcador A sobre la rotura (± 30 m) para leer su distancia.', test: ({ S }) => { const trs = tracesOf(S.meas).filter(t => t.analysis); return trs.some(t => { const e = t.analysis.events.at(-1); return e.type === 'end' && !e.reflective && Math.abs(S.markers.A - e.pos) < 0.03; }); } },
      { id: 'macro', on: 'acquired', text: 'Elige «Enlace 1,2 km» en el panel del instructor y mídelo a 1310 y 1550 nm: busca la macrocurvatura detectada.', test: ({ data }) => acquiredWith(data, { scenario: 'macro', wls: [1310, 1550] }) && data.meas.macros.length > 0 },
      { id: 'ghost', text: 'Elige «Enlace 3,9 km — … reflexión fantasma» en el panel del instructor, mídelo y selecciona en la tabla el evento que no es real: un reflexivo sin pérdida al doble de distancia de un conector muy reflexivo.', test: ({ S }) => !!selectedEvent(S)?.ghost },
      { id: 'dirty', on: 'acquired', text: 'Marca «Conector frontal sucio» en el panel del instructor y vuelve a medir. Compara el nivel de emisión.', test: ({ data }) => acquiredWith(data, { dirty: true }) },
      { id: 'live', on: 'acquired', text: 'Desmarca el conector sucio, marca «Tráfico activo», conecta el puerto SM Live, selecciónalo en Puerto/Fibra y mide a 1625 nm.', test: ({ data }) => acquiredWith(data, { port: 'SMLIVE', live: true }) },
    ],
    questions: [
      { id: 'break', text: '¿Por qué la rotura no muestra un pico al final?',
        options: ['Porque el pulso era demasiado estrecho', 'Porque una rotura irregular no refleja como una cara pulida: es un final no reflexivo', 'Porque el OTDR filtra los picos', 'Porque la rotura está en la zona muerta'], correct: 1,
        explain: 'Una fractura irregular dispersa la luz en vez de reflejarla. Un conector abierto y pulido, en cambio, da un gran pico (≈ −14 dB).' },
      { id: 'macro', text: 'Un evento pierde 0,06 dB a 1310 nm y 1,04 dB a 1550 nm. ¿Qué es?',
        options: ['Un conector sucio', 'Un empalme mal hecho', 'Una macrocurvatura: la pérdida por curvatura aumenta mucho con la longitud de onda', 'El final de la fibra'], correct: 2,
        explain: 'Las curvaturas pierden más cuanto mayor es la longitud de onda. Un empalme o un conector pierden casi lo mismo a ambas.' },
      { id: 'ghost', text: 'Hay un evento reflexivo a 2,50 km sin pérdida, y un conector de −14 dB a 1,25 km. ¿Qué es lo más probable?',
        options: ['Un segundo conector en buen estado', 'Una reflexión fantasma: la luz rebota entre ese conector y el panel del OTDR y aparece al doble de distancia', 'Una macrocurvatura', 'Un empalme mecánico'], correct: 1,
        explain: 'Un fantasma no tiene pérdida (la traza sigue al mismo nivel) y cae a un múltiplo exacto de la distancia de un evento muy reflexivo. Para confirmarlo: cambia la longitud de la fibra de lanzamiento o mide desde el otro extremo; el fantasma se desplaza y el evento real no. La solución es limpiar o reparar el conector reflexivo.' },
      { id: 'dirty', text: 'El conector frontal muestra reflectancia de −33 dB y la traza arranca más baja. ¿Qué haces?',
        options: ['Aumentar el pulso', 'Inspeccionar y limpiar el conector, y repetir la medición', 'Cambiar el IOR', 'Ignorarlo: no afecta a la medición'], correct: 1,
        explain: 'La suciedad aumenta la reflexión y la pérdida de inyección: reduce el rango dinámico y puede dañar conectores. Siempre inspeccionar y limpiar.' },
      { id: 'live', text: '¿Por qué una fibra con tráfico se mide por el puerto SM Live?',
        options: ['Porque usa 1625 nm con filtro, fuera de la banda del tráfico, sin interferir ni dañar el receptor', 'Porque tiene más potencia', 'Porque mide más rápido', 'Porque no necesita conector'], correct: 0,
        explain: 'El tráfico de 1310/1550 nm cegaría el detector del OTDR. El puerto SM Live trabaja a 1625 nm y filtra esas longitudes de onda.' },
    ],
  },
  {
    id: 'n6', title: 'Certificación y análisis avanzado',
    objective: 'Aceptar o rechazar un enlace según umbrales, usar fibras de lanzamiento, mediciones manuales, IOR y trazas de referencia.',
    setup: { scenario: 'feeder', connected: { SM: true, SMLIVE: false }, dirty: false, live: false },
    steps: [
      { id: 'thr', text: 'En «Config. prueba...» › Umbrales, fija el umbral de pérdida de empalme en 0,10 dB o menos.', test: ({ S }) => settingsInUse(S).some(s => s.thr.splice.on && ALL_WLS.some(w => thrV(s.thr.splice, w) <= 0.1)) },
      { id: 'fail', on: 'acquired', text: 'Mide el alimentador de 12 km: el resultado global debe ser «Incorrecto». Busca qué eventos fallan.', test: ({ data }) => acquiredWith(data, { scenario: 'feeder' }) && globalStatus(data.meas) === 'fail' },
      { id: 'launch', text: 'Con el botón «...» de la pestaña OTDR, activa la fibra de lanzamiento.', test: ({ S }) => S.adv.launchOn || !!(S.meas && S.meas.adv && S.meas.adv.launchOn) },
      { id: 'lsa', text: 'En «Mediciones», elige el modo «Sección» y mide la atenuación entre dos marcadores (LSA).', test: ({ S }) => S.tab === 'Mediciones' && S.measMode === 'section' },
      { id: 'ior', text: 'En «Config. prueba...», cambia el IOR de 1550 nm y observa cómo cambian las distancias.', test: ({ S }) => settingsInUse(S).some(s => Math.abs(s.ior[1550] - factorySettings().ior[1550]) > 1e-6) },
      { id: 'ref', text: 'Activa las referencias en «Pref. usuario...» y fija la medición actual como referencia (Menú › Referencia).', test: ({ S }) => S.ref != null },
    ],
    questions: [
      { id: 'launch', text: '¿Para qué sirve una fibra de lanzamiento?',
        options: ['Para aumentar la potencia del láser', 'Para sacar el primer conector de la zona muerta inicial y poder medir su pérdida y reflectancia', 'Para filtrar el tráfico', 'Para reducir el ruido'], correct: 1,
        explain: 'Sin fibra de lanzamiento, el primer conector queda oculto en la zona muerta del conector frontal del OTDR.' },
      { id: 'ior', text: 'Si aumentas el IOR configurado, las distancias medidas…',
        options: ['aumentan', 'disminuyen', 'no cambian', 'se duplican'], correct: 1,
        explain: 'Distancia = c·t / (2·IOR). Con un IOR mayor, la luz «viaja más despacio» y el mismo tiempo corresponde a menos distancia.' },
      { id: 'bidir', text: '¿Por qué se recomienda medir los enlaces en ambos sentidos?',
        options: ['Para ahorrar tiempo', 'Porque las diferencias de retrodispersión entre fibras falsean la pérdida de los empalmes (ganancias aparentes); promediar ambos sentidos lo corrige', 'Porque el OTDR solo mide la mitad de la fibra', 'No hace falta'], correct: 1,
        explain: 'Un empalme entre fibras con distinto coeficiente de retrodispersión puede aparecer como ganancia en un sentido y pérdida exagerada en el otro.' },
    ],
  },
];
