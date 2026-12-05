# Informe de auditoría QA — Simulador OTDR MaxTester 700B

| | |
|---|---|
| **Objeto auditado** | Repositorio `simulador-otdr`, commit `9092378a` (HEAD de `main`, árbol de trabajo limpio; ver `commit.txt`) |
| **Fuente de verdad** | *Guía del usuario OTDR* v4.0.1.1 (PDF del proyecto, texto extraído; no se revisaron las figuras) |
| **Fecha** | 2026-12-05 |
| **Auditor** | Claude (auditor QA independiente). No se modificó código durante la auditoría. |
| **Resultado** | **46 de 62 requisitos verificados con evidencia** (7 parciales, 8 no verificados, 1 bloqueado; 1 requisito adicional no aplica al MAX-700B y queda fuera del total) |

> No se declara el producto «100 % funcional». La cifra anterior solo indica qué requisitos extraídos del manual tienen evidencia de cumplimiento en este entorno.

---

## 1. Alcance y método

1. **Extracción de requisitos.** Se extrajeron los requisitos funcionales verificables de los capítulos 3 a 10 del manual. Los capítulos 2 (seguridad láser), 11 (mantenimiento), 12 (solución de problemas) y 13 (garantía) describen hardware físico y quedan fuera de alcance.
2. **Trazabilidad.** Cada requisito se relaciona con su implementación (archivo/función), sus pruebas (unitarias `tests/*.test.js` y E2E `Exx`) y su evidencia.
3. **Pruebas E2E.** Se ejecutaron 68 casos en el navegador integrado (Chromium) contra el servidor de desarrollo Vite (`http://localhost:5173`), con el código del commit auditado y `localStorage` vaciado al inicio.
   - Los casos se manejan desde la interfaz: clics en botones, diales, pestañas, menús y diálogos, y los valores se leen del DOM.
   - Para registrar evidencia numérica se leyó también el estado interno (`S`) importando el mismo módulo ES.
4. **Comprobación del producto compilado.** Se hizo una prueba de humo sobre el HTML compilado (`vite preview`, `http://localhost:4173`): sin scripts ni CSS externos, carga sin errores de consola y muestra las 7 herramientas y el panel de práctica.
5. **Pruebas unitarias.** `vitest run`: 60/60 superadas (`vitest.log`).

### Estados usados

| Estado | Significado |
|---|---|
| **Verificado** | La prueba ejecutada produjo el resultado esperado según el manual. |
| **Parcial** | Una parte del requisito se cumple con evidencia; otra no se cumple o no se pudo observar. |
| **No verificado** | La prueba se ejecutó y el resultado esperado no se observó (función ausente o distinta). |
| **Bloqueado** | No se puede ejecutar en este entorno sin hardware o intervención humana. |
| **No aplica** | El manual excluye la función para la plataforma MAX-700B. |

### Evidencias adjuntas (carpeta `auditoria/`)

| Archivo | Contenido |
|---|---|
| `commit.txt` | Hash completo del commit auditado |
| `vitest.log` | Salida detallada de `npx vitest run --reporter=verbose` (60/60) |
| `build.log` | Salida de `npm run build` |
| `dist.sha256` | SHA-256 del `dist/index.html` usado en la prueba de humo |
| `INFORME-QA.md` | Este informe. La sección 4 contiene el registro completo de cada caso E2E (entrada, esperado, observado, estado) |

**Limitaciones del entorno.**
- Un solo navegador (Chromium del panel integrado) a 1400×820 y al tamaño del panel; no se probaron otros navegadores ni pantallas táctiles.
- En E42–E47 las posiciones de los marcadores se fijaron por script, lo que equivale a arrastrarlos sobre el lienzo; no se simuló el arrastre.
- `window.open` y las descargas se interceptaron para capturar el contenido de informes y archivos.
- Los scripts E2E no forman parte del repositorio, así que no se pueden reproducir en CI (ver próximos pasos).

---

## 2. Requisitos y matriz de trazabilidad

Columnas: **Req.** · **Pág.** del manual · **Requisito** · **Implementación** · **Pruebas** (U = unitaria, E = E2E) · **Estado**

### Capítulo 3 — Preparación del OTDR para una prueba

| Req. | Pág. | Requisito | Implementación | Pruebas | Estado |
|---|---|---|---|---|---|
| R01 | 20–21 | Nombre automático (prefijo + sufijo); el sufijo avanza tras guardar; si no se guarda, el nombre sugerido sigue disponible | `storage/files.js` `proposedName`, `saveMeasurement` | E29, E30 | Verificado |
| R62 | 20 | Sufijo creciente **o decreciente** entre un valor de inicio y uno final, con reinicio | `dialogs/prefs.js` (solo «Sufijo siguiente / dígitos») | E61 | No verificado |
| R02 | 21 | Formato de dígitos predeterminado «#» (1 dígito) | `core/constants.js` `factoryPrefs().digits = 3` | E08 | No verificado |
| R03 | 22 | Si se desactiva el nombre automático, se usa «Unnamed.trc» | No existe la opción | E61 | No verificado |
| R04 | 27 | IOR configurable por λ; convierte tiempo en distancia | `dialogs/configTest.js`; `core/model.js` `buildTruth` | U: «distancias se escalan con el IOR»; E09 | Verificado |
| R05 | 27 | Coeficiente RBS por λ; interviene en reflectancia y pérdida | `core/analysis.js` `analyzeTrace` (`rbsDelta`) | E10 | Verificado |
| R06 | 28 | Factor helicoidal (relación longitud de cable / longitud de fibra) | `core/model.js` `buildTruth` | U: «factor de hélice»; E11 | Verificado |
| R07 | 32 | Incluir/excluir inicio y final de tramo en pérdida, ORL y umbrales | `core/analysis.js` `buildRows`, `computeORL` | U: «incluir la reflexión final empeora el ORL»; E12 | Verificado |
| R08 | 34–39 | Umbrales de detección (empalme, reflectancia, final de fibra); cambiarlos en la traza actual la reanaliza | `core/analysis.js` `analyzeTrace`; `configTest.js` `applySettingsToCurrent` | U: «umbral de detección de empalmes»; E13 | Verificado |
| R09 | 40–43 | Macrocurvatura: mayor pérdida en la λ mayor y diferencia > delta (0,5 dB predeterminado); desactivable | `core/analysis.js` `detectMacrobends` | U: 2 casos; E06, E14 | Verificado |
| R10 | 44–48 | Umbrales correcto/incorrecto activables, **por longitud de onda**, con «Copiar a otras longitudes de onda» | `configTest.js`; `buildRows` | U: 5 casos; E15, E16 | **Parcial** |
| R11 | 36, 46 | «Volver a conf. de fábrica» restablece **los valores de la pestaña** | `configTest.js` (`work = factorySettings()`) | E17 | **Parcial** |
| R12 | 33–37 | «Copiar a Adquisición actual» con confirmación | `configTest.js` (botón «Copiar a la otra adquisición») | E18 | Verificado |

### Capítulo 4 — Prueba de fibras

| Req. | Pág. | Requisito | Implementación | Pruebas | Estado |
|---|---|---|---|---|---|
| R13 | 49 | Todas las longitudes de onda seleccionadas de forma predeterminada | `state.js` `wlChecked` | E01 | Verificado |
| R14 | 55 | Tiempo de adquisición predeterminado 15 s; la adquisición dura lo indicado | `state.js` `params.common.d`; `ui/acquisition.js` `tickAcq` | E02, E21 | Verificado |
| R15 | 55–57 | AUTO determina alcance y pulso según la fibra | `core/analysis.js` `autoConfigure` | U: 3 casos; E20 | Verificado |
| R16 | 58–60 | Fibra de lanzamiento/recepción (por longitud o evento) para la adquisición siguiente: el inicio de tramo pasa a ser el evento 1 (distancia 0); **se incluye la pérdida del evento de inicio**; si no hay evento cerca, se inserta uno | `core/analysis.js` `applySpanFromAdv`; `dialogs/advanced.js` | U: «fibra de lanzamiento por distancia»; E27 | **Parcial** |
| R17 | 61 | Comprobación del primer conector (desactivada por defecto) con aviso de pérdida alta | `ui/acquisition.js` `preflight` | E05, E25 | Verificado |
| R18 | 63 | Parámetros de adquisición por longitud de onda | `state.js` `pset`; `advanced.js` | E26 | Verificado |
| R19 | 64 | Diales Alcance/Pulso/Duración en sentido horario; no todos los pulsos son compatibles con todos los alcances | `ui/otdrTab.js`; `PULSE_LIMITS` | E19 | Verificado |
| R20 | 66 | Alta resolución (solo FTB-2 / FTB-2 Pro) | Casilla presente; `highRes` no se usa en el modelo | E68 | No aplica |
| R21 | 68–70 | Tiempo real: traza sin promediar, no reanalizable, una λ a la vez y cambio de λ durante la adquisición | `ui/acquisition.js` `startRT`, `tickRT` | E24 | Verificado |

### Capítulo 5 — Personalización

| Req. | Pág. | Requisito | Implementación | Pruebas | Estado |
|---|---|---|---|---|---|
| R22 | 71–72 | Secciones (y columna At.), cuadrícula (visible por defecto), fondo blanco o negro, vista general | `dialogs/prefs.js`; `ui/graph.js`; `ui/eventsTab.js` | E04, E54, E67 | Verificado |
| R23 | 73 | Unidades de distancia (km por defecto); la atenuación **siempre en dB/km** | `ui/ui.js` `fmtDist`; `UNITS` | E03, E53 | **Parcial** |
| R24 | 75 | Personalizar los valores del dial Alcance | No implementado | E62 | No verificado |
| R25 | 77 | Personalizar los valores del dial Duración | No implementado | E63 | No verificado |
| R26 | 79 | Modo de visualización de la traza: «Completar la traza» / «Tramo» | No implementado | E64 | No verificado |
| R27 | 80–81 | Vista predeterminada tras la adquisición y al abrir un archivo | `ui/acquisition.js` `completeAcquisition`; `files.js` `loadMeasurement` | E22, E34, E35 | Verificado |
| R28 | 82 | Carpeta de almacenamiento predeterminada configurable | Texto fijo «Mis documentos\OTDR» (`files.js:30`) | E65 | No verificado |
| R29 | 83 | Formato predeterminado .trc, configurable a .sor | `prefs.js` `p_fmt`; `factoryPrefs` | E07, E61 | Verificado |
| R30 | 85 | Guardado automático al terminar la adquisición | `completeAcquisition` → `saveMeasurement(true)` | E32 | Verificado |

### Capítulo 6 — Análisis manual

| Req. | Pág. | Requisito | Implementación | Pruebas | Estado |
|---|---|---|---|---|---|
| R31 | 87–89 | Marcadores a, A, B, b y su desplazamiento | `ui/measTab.js` | E42 | Verificado |
| R32 | 90–91 | Distancia del evento y potencia relativa | `measTab.js` `renderMeasResults` | E44 | Verificado |
| R33 | 92–95 | Pérdida de evento en 4 puntos (LSA) y reflectancia máxima | `core/analysis.js` `measure4pt` | U: «pérdida en 4 puntos»; E43 | Verificado |
| R34 | 96–97 | Pérdida y atenuación de sección (LSA A–B) | `core/analysis.js` `measureSection` | U: «pérdida y atenuación de una sección»; E45 | Verificado |
| R35 | 98 | ORL entre marcadores | `measTab.js`; `computeORL` | E46 | Verificado |

### Capítulo 7 — Análisis de trazas y eventos

| Req. | Pág. | Requisito | Implementación | Pruebas | Estado |
|---|---|---|---|---|---|
| R36 | 100–101 | Gráfico con vista general | `ui/graph.js` `drawGraph`, `drawMinimap` | E51, E67 | Verificado |
| R37 | 102–104 | Pestaña Resumen: estado, longitud, pérdida y ORL del tramo por λ; macrocurvaturas | `ui/summaryTab.js` | E23, E12 | Verificado |
| R38 | 105–107 | Pestaña Eventos: tabla con sus columnas | `ui/eventsTab.js` `renderEvents` | E36 | Verificado |
| R39 | 108 | Pestaña Mediciones | `ui/measTab.js` | E42–E46 | Verificado |
| R40 | 109–112 | Vista lineal | `eventsTab.js` `renderLinear` | E48 | Verificado |
| R41 | 113–114 | Gráfico en pantalla completa | `ui/acquisition.js` `setGraphFull` | E50 | Verificado |
| R42 | 115–118 | Controles de zoom | `ui/graphTools.js` | E51 | Verificado |
| R43 | 119–120 | Inicio y final de tramo visibles en la tabla | `buildRows` (`isStart`/`isEnd`); `eventsTab.js` | E28, E27 | Verificado |
| R44 | 121 | Tres modos de tabla: estándar, **abreviado** (gráfico + una fila) y tabla completa | `eventsTab.js` (`tableFull`) | E49 | **Parcial** |
| R45 | 122–123 | Selección de la longitud de onda mostrada (Ant./Sig./Todas) | `ui/acquisition.js` `cycleTrace`; `ui/menu.js` | E52 | Verificado |
| R46 | 124–126 | Traza de referencia | `ui/menu.js` (Referencia); `files.js` `dlgOpen(true)` | E55 | Verificado |
| R47 | 127–131 | Ver y modificar la configuración de la medición actual | `configTest.js` («Adquisición actual») | E09–E13 | Verificado |
| R48 | 132–134 | Modificar eventos | `dialogs/eventEdit.js` `dlgModify` | E37 | Verificado |
| R49 | 135–137 | Insertar eventos | `eventEdit.js` `dlgInsert` | E47 | Verificado |
| R50 | 138–139 | Eliminar eventos | `eventEdit.js` `deleteEvent` | E39 | Verificado |
| R51 | 140–141 | Comentarios de eventos | `eventEdit.js` (`md_cmt`) | E38 | Verificado |
| R52 | 142–143 | Analizar / volver a analizar (se pierden los cambios manuales) | `eventEdit.js` `dlgReanalyze` | E40 | Verificado |
| R53 | 144–146 | Análisis en un tramo de fibra específico | `eventEdit.js` (`md_span`); `buildRows` | E41 | Verificado |
| R54 | 147–150 | Detección opcional de finales reflexivos en la zona ruidosa | No implementado | E66 | No verificado |
| R55 | p. 5470 del texto (Efecto del estado de evento) | Estado de traza Desconocido por defecto; un evento incorrecto hace incorrecta la traza | `buildRows` (`status`); `globalStatus` | U: «sin umbrales activos…», «marca como incorrecto…»; E15 | Verificado |

### Capítulos 8–10 — Archivos, informes y fuente de luz

| Req. | Pág. | Requisito | Implementación | Pruebas | Estado |
|---|---|---|---|---|---|
| R56 | 151–154 | Abrir archivos de medición | `files.js` `dlgOpen` | E35 | Verificado |
| R57 | 22, 155 | Guardar en otro formato; **.sor = un archivo por longitud de onda** (Bellcore) | `files.js` `saveMeasurement` (entrada única en `localStorage`) | E31 | **Parcial** |
| R58 | 157–158 | Añadir información (identificación) a los resultados | `dialogs/ident.js` | E56 | Verificado |
| R59 | 159–163 | Generar informes (PDF/XML) y generar el informe al guardar | `dialogs/report.js` | E33, E57, E58 | **Parcial** |
| R60 | 165–168 | Fuente: λ, modulación, Encender/Apagar | `ui/sourceTab.js` | E59 | Verificado |
| R61 | 166 | Con una sola λ disponible, queda seleccionada | `sourceTab.js` | E60 | Verificado |
| R63 | 168 | Tono detectable por un medidor de potencia (FOT930 / FPM-300) | Indicación en pantalla | — | Bloqueado (requiere hardware) |

### Resumen de cobertura

| Estado | N.º | Requisitos |
|---|---|---|
| Verificado | 46 | R01, R04–R09, R12–R15, R17–R19, R21, R22, R27, R29–R43, R45–R53, R55, R56, R58, R60, R61 |
| Parcial | 7 | R10, R11, R16, R23, R44, R57, R59 |
| No verificado | 8 | R02, R03, R24, R25, R26, R28, R54, R62 |
| Bloqueado | 1 | R63 |
| No aplica (fuera del total) | 1 | R20 |
| **Total evaluable** | **62** | **46 de 62 verificados con evidencia (74 %)** |

---

## 3. Requisitos ambiguos, no implementados o no verificables

### 3.1 No implementados (función ausente)

| Req. | Hallazgo |
|---|---|
| R24, R25 | No se pueden personalizar los valores de los diales Alcance y Duración: el diálogo «…» no tiene «Parámetros personalizados». |
| R26 | No existe el «Modo de visualización de la traza» (Completar la traza / Tramo) en Pref. usuario. |
| R28 | La carpeta de almacenamiento no es configurable: aparece fija y deshabilitada. Los archivos viven en el `localStorage` del navegador. |
| R03, R62 | No se puede desactivar el nombre automático («Unnamed.trc») ni definir sufijos decrecientes con valores de inicio y final. |
| R54 | No existe la detección de finales reflexivos en la zona ruidosa. |

### 3.2 Desviaciones respecto al manual

| Req. | Esperado (manual) | Observado |
|---|---|---|
| R02 | Formato de sufijo predeterminado «#» | `###` (Fibra001.trc) |
| R10 | Umbrales de empalme, conector, reflectancia, tramo y ORL por longitud de onda, y botón «Copiar a otras longitudes de onda» | Solo la atenuación es por λ; el resto es común a todas; no existe el botón |
| R11 | «Volver a conf. de fábrica» reinicia la pestaña activa | El código restablece todas las pestañas (`work = factorySettings()`) |
| R16 | Con fibra de lanzamiento se incluye la pérdida del evento de inicio de tramo; si no hay evento en la posición indicada, se inserta uno | La pérdida del evento 1 (0,071 dB) no se suma al acumulado (0,000) salvo que se marque «Incluir inicio de tramo»; se elige el evento más próximo y no se inserta ninguno |
| R44 | Modo abreviado: gráfico a pantalla completa con una fila de la tabla | La barra de pantalla completa muestra λ y parámetros, no una fila de eventos |
| R57 | .sor genera un archivo por λ (TRACE001_1310.sor…) y es un formato Bellcore real | Una sola entrada «Prueba_SOR.sor» con ambas λ; el contenido es el formato interno, no Bellcore SR-4731 |
| R59 | Informe PDF | Se abre un HTML para «Imprimir / Guardar como PDF»; obtener el archivo .pdf requiere intervención humana |

### 3.3 Ambigüedades

- **R55 «Si una traza se establece como Incorrecto una vez, permanece con ese estado».** Puede significar «la agregación de eventos no puede rebajar un Incorrecto» (comportamiento observado y probado) o «el estado se congela aunque luego se cambien los umbrales». El simulador recalcula el estado al cambiar umbrales (E15: Incorrecto → Correcto). Debe aclararlo el responsable del producto.
- **R23.** Se verificó que las distancias pasan a metros, pero con las secciones ocultas no se observó la columna At. en metros, así que la regla «atenuación siempre en dB/km» queda sin evidencia directa en ese modo.
- **Fidelidad física.** El manual no fija valores numéricos de rango dinámico, zonas muertas ni ruido para el MAX-715B (están en la ficha técnica, no en la guía). El modelo físico no se auditó frente a especificaciones del fabricante; solo frente a su coherencia interna (pruebas unitarias).
- **Figuras del manual.** Solo se usó el texto extraído del PDF; requisitos visuales (disposición exacta de pantallas e iconos) no se contrastaron con las capturas originales.

### 3.4 No verificables sin intervención humana o hardware

- **R63:** detección del tono por un medidor de potencia real.
- **R59:** generación final del PDF (diálogo de impresión del navegador).
- **R57:** compatibilidad de .sor con visores externos (FastReporter, etc.); además, no es aplicable mientras no exista exportación Bellcore real.
- Seguridad láser, instalación de la EUI y limpieza de conectores (capítulos 2, 3 y 11): no aplican a un simulador de software.

---

## 4. Registro de pruebas E2E

Entorno: Chromium (panel integrado), `http://localhost:5173` (Vite dev, commit 9092378), `localStorage` vacío al inicio. Evidencia: valores leídos del DOM (texto visible) y del estado de la aplicación en el momento de la prueba. No hubo errores de consola durante la sesión (`read_console_messages`, solo errores: vacío).

| ID | Req. | Entrada | Resultado esperado | Resultado observado | Estado |
|---|---|---|---|---|---|
| E01 | R13 | Carga inicial | Todas las λ seleccionadas | wlChecked 1310/1550/1625 = true; DOM: 1310 y 1550 con casilla marcada | Verificado |
| E02 | R14 | Carga inicial | Duración = 15 s | 15 | Verificado |
| E03 | R23 | Carga inicial | Unidad km | km | Verificado |
| E04 | R22 | Carga inicial | Cuadrícula visible, fondo blanco | grid = true, blackBg = false | Verificado |
| E05 | R17 | Carga inicial | Comprobación del primer conector desactivada | false | Verificado |
| E06 | R09 | Carga inicial | Delta 0,5 dB, detección activa | enabled = true, delta = 0.5 | Verificado |
| E07 | R29 | Carga inicial | Formato .trc | trc | Verificado |
| E08 | R02 | Carga inicial | Sufijo «#» | digits = 3 → «Fibra001» | No verificado |
| E09 | R04 | IOR 1310: 1,4677 → 1,4877 (actual) | Distancias × 0,98656 | 1,23500 → 1,21840 km; ratio 0,986556 | Verificado |
| E10 | R05 | RBS 1310: −79,44 → −77,44 dB | Reflectancia +2 dB | −44,98 → −42,98 dB (Δ = 2,00) | Verificado |
| E11 | R06 | Hélice 0 → 2 % | Longitud × 0,98039 | 1,23458 → 1,21037 km; ratio 0,980392 | Verificado |
| E12 | R07 | Incluir final de tramo | Cambian ORL/estado | ORL 1310: 35,4 → 31,0 dB; estado 1310 Correcto → Incorrecto | Verificado |
| E13 | R08 | Umbral detección empalme 0,02 → 0,25 dB | Desaparece el evento de ≈0,18 dB | 4 → 3 eventos (launch, reflective, end) | Verificado |
| E14 | R09 | Delta 2,0; desactivar; reactivar | 1 / 0 / 0 / 1 macrocurvaturas | 1 / 0 / 0 / 1 | Verificado |
| E15 | R10/R55 | Umbral empalme 1,5 dB; luego todos desactivados | Incorrecto → Correcto → Desconocido | Incorrecto → Correcto → Desconocido | Verificado |
| E16 | R10 | Pestaña correcto/incorrecto con λ = 1550; buscar «Copiar a otras longitudes de onda» | Umbrales por λ y botón | Solo t_att cambia con la λ; botón inexistente | Parcial |
| E17 | R11 | Volver a conf. de fábrica › Aceptar | 0,300 / 0,750 / −40,0 / 27,0 / 0,020 | Valores correctos; estado Incorrecto. El restablecimiento abarca todas las pestañas (ver 3.2) | Parcial |
| E18 | R12 | Conector 0,6 dB (actual) › Copiar a la otra adquisición › Sí | Confirmación y copia | «¿Copiar la definición de tramo y los umbrales a la adquisición siguiente?»; next.conn = 0,6 | Verificado |
| E19 | R19 | Dial Alcance ×1; con 1,25 km, dial Pulso ×14 | Sentido horario; pulsos ≤ 100 ns | Índice 1 → 2; pulsos vistos: 5, 10, 30, 50, 100 ns | Verificado |
| E20 | R15 | Alimentador 12 km, AUTO, 5 s, Iniciar | 20 km y pulso adecuado, 2 λ | Aviso «AUTO 1310 nm: 20 km, 275 ns»; trazas 1310 y 1550 | Verificado |
| E21 | R14 | Duración 5 s | Promedio de 5 s | dur = 5, elapsed = 5,0 | Verificado |
| E22 | R27 | Fin de adquisición (vista de fábrica Resumen) | Pestaña Resumen | Resumen | Verificado |
| E23 | R37 | Pestaña Resumen | Longitud, pérdida, ORL y estado por λ | 1310: 12,3191 km, 5,107 dB, 31,9 dB, Incorrecto; 1550: 12,3201 km, 3,378 dB, 34,0 dB, Incorrecto; «Ausencia de macrocurvaturas» | Verificado |
| E24 | R21 | RT › Iniciar T. real › leer traza ×2 › Analizar › Sig. › Detener | Botón RT naranja; Promedio / T. real; traza viva; no reanalizable; cambio de λ | Clase active-orange; botones «Iniciar Promedio» / «Iniciar T. real»; modo rt; la traza cambia; «No puede volver a analizar una traza en modo de tiempo real»; λ 1310 → 1550; detenida | Verificado |
| E25 | R17 | Activar comprobación, desconectar SM, Iniciar | Aviso de pérdida alta | «Se ha detectado una pérdida inusualmente alta en la primera conexión: es posible que no haya ninguna fibra conectada…» | Verificado |
| E26 | R18 | Por λ: 1310 = 20 km/100 ns; 1550 = 20 km/500 ns | Cada λ con sus parámetros | 1310: 100 ns; 1550: 500 ns | Verificado |
| E27 | R16 | Lanzamiento 2,1 km, recepción 1,9 km; nueva adquisición | Inicio ≈2,10 km = evento 1 (0 km); final ≈10,42 km; pérdida de inicio incluida | Inicio 2,1064 km, final 10,4203 km, fuera de tramo sombreados; evento 1: pérdida 0,071 dB pero Acum. 0,000 | Parcial |
| E28 | R43 | Tabla con tramo | Inicio/final identificados | Filas «Inicio de tramo» y «Final de tramo» (title); excluidos con clase `excluded` | Verificado |
| E29 | R01 | Guardar sin nombre | Nombre automático y siguiente +1 | Fibra001.trc guardado; propuesto después: Fibra002.trc | Verificado |
| E30 | R01 | Medir dos veces sin guardar | El nombre se conserva | Fibra002.trc / Fibra002.trc; pregunta por resultados sin guardar | Verificado |
| E31 | R57 | Guardar como › Bellcore (.sor) | Un archivo por λ | «Prueba_SOR.sor» único con 1310 y 1550 | Parcial |
| E32 | R30 | Guardado automático; adquirir | Se guarda solo | Fibra002.trc, saved = true | Verificado |
| E33 | R59 | Informe al guardar | Informe generado | 1 informe generado al guardar | Verificado |
| E34 | R27 | Vista predeterminada = Eventos; adquirir | Pestaña Eventos | Eventos | Verificado |
| E35 | R56/R27 | Abrir «Alimentador 12 km.trc» | Carga + vista Eventos | Abierta con 1310 y 1550; pestaña Eventos | Verificado |
| E36 | R38 | Pestaña Eventos | Columnas completas | N.º, Tipo, Pos. (km), Pérdida (dB), Reflect. (dB), At. (dB/km), Acum. (dB) | Verificado |
| E37 | R48 | Modificar reflexivo (7,529 km) → 0,5 dB | 0,500 y marcado modificado | 0,3765 → 0,5; modified = true | Verificado |
| E38 | R51 | Comentario «Conector ODF bastidor 3» | Guardado y visible | Fila: «(*: Modificado) Comentario: Conector ODF bastidor 3» | Verificado |
| E39 | R50 | Eliminar empalme de 0,039 dB | Confirmación y eliminación | «¿Desea eliminar el evento 5…? Solo podrá recuperarlo volviendo a analizar»; 7 → 6 | Verificado |
| E40 | R52 | Analizar… › Aceptar | Recupera eventos, pierde cambios | 7 eventos; conector 0,377 dB, modified = false | Verificado |
| E41 | R53 | Modificar 1.er empalme › Tramos = Inicio | Inicio de tramo en ≈2,10 km | Inicio 2,1031 km (nonreflective) | Verificado |
| E42 | R31/R39 | Mediciones: marcadores; automático; flecha → | a, A, B, b; desplazamiento | Modos Evento/Sección/ORL; A 2,08305 → 2,08806 km | Verificado |
| E43 | R33 | Modo Evento sobre el conector de 7,529 km | 4 puntos ≈ 0,377 dB; reflectancia ≈ −52 dB | Pantalla: «Pérdida evento 4 puntos (dB) 0.380 · Reflectancia máx. (dB) −52.0» | Verificado |
| E44 | R32 | Marcador A | Distancia y potencia relativa | «A (km) 7.5093 · Potencia en A (dB) 19.765 · Dif. potencia A–B 0.416» | Verificado |
| E45 | R34 | Modo Sección A = 0,5, B = 2,0 km | At. ≈ 0,33 dB/km | «Pérdida A-B LSA 0.495 dB · Atenuación A-B LSA 0.330 dB/km» | Verificado |
| E46 | R35 | Modo ORL | ORL A–B | «ORL A-B (dB) 38.7 · ORL total del tramo 31.9» | Verificado |
| E47 | R49 | Insertar en A = 6,0 km, no reflexivo | Evento añadido | 7 → 8; pos 6,0; added; comentario guardado | Verificado |
| E48 | R40 | Vista lineal | Representación lineal | Visible, 64 elementos: «1 −47.1 dB 2.103 km 2 0.08 dB…» | Verificado |
| E49 | R44 | Tabla a pantalla completa | 3 modos | Pantalla completa OK (gráfico oculto); sin modo abreviado | Parcial |
| E50 | R41 | ↓ › Sig. › Restaurar | Pantalla completa con barra | Barra visible; 1310 → 1550 nm; vuelta a la vista normal | Verificado |
| E51 | R42/R36 | Ampliar (+) y clic; Vista completa | 7 herramientas; zoom y restablecer | cursor, pan, zoom-box, zoom-1-1, zoom-in, zoom-out, zoom-event; ventana 0,944 → 0,236 km; view = null | Verificado |
| E52 | R45 | Sig., Ant., Todas ×2 | Cambio de λ; Todas alterna | 1550 → 1310 → 1550; Todas: true → false (sin ámbar) → true | Verificado |
| E53 | R23 | Unidades = m | Distancias en m | «Pos. (m)», 4812,5 | Verificado (ver 3.3) |
| E54 | R22 | Ocultar secciones; fondo negro | Sin secciones ni At.; fondo negro | 0 filas de sección; sin columna At.; blackBg = true | Verificado |
| E55 | R46 | Permitir referencias › Establecer como ref. › Sig. ×2 | Referencia seleccionable | Referencia «Alimentador 12 km.trc» con 2 λ; traza actual src = ref | Verificado |
| E56 | R58 | Identificación (actual): CAB-QA-01 / F12 | Guardado en la medición | ident.cableId = CAB-QA-01, fiberId = F12, comments = «Auditoría QA» | Verificado |
| E57 | R59 | Informe › PDF | Informe completo | 1 ventana; contiene CAB-QA-01, Longitud del tramo, ORL, Reflect, MAX-715B, Umbral; es HTML para imprimir | Parcial |
| E58 | R59 | Informe › XML | XML bien formado | «Alimentador 12 km.xml»; DOMParser sin errores; raíz `<OTDRReport … status="fail">` | Verificado |
| E59 | R60 | Fuente › 1 kHz › Encender › Apagar | Emisión con LED y parada | «● Emitiendo 1310 nm — 1 kHz»; LED `on`; Apagar → LED apagado | Verificado |
| E60 | R61 | SM Live › Fuente | 1625 nm seleccionada | Lista: «1625 nm [sel]» | Verificado |
| E61 | R03/R62 | Pref. usuario › General | Opción para desactivar el nombre automático / inicio–fin | Solo «Nombre automático: prefijo» y «Sufijo siguiente / dígitos» | No verificado |
| E62 | R24 | «…» buscar Parámetros personalizados | Valores de Alcance editables | No existe la sección | No verificado |
| E63 | R25 | Ídem | Valores de Duración editables | No existe la sección | No verificado |
| E64 | R26 | Pref. usuario | Modo de visualización de la traza | No existe | No verificado |
| E65 | R28 | Guardar como / Abrir | Carpeta configurable | Campo deshabilitado «Mis documentos\OTDR» | No verificado |
| E66 | R54 | Config. prueba (todas las pestañas) | Opción de finales reflexivos en zona ruidosa | No existe | No verificado |
| E67 | R36/R22 | Ocultar vista general | Visible por defecto, ocultable | visible true → false | Verificado |
| E68 | R20 | «…» Alta resolución | No aplica al MAX-700B | Casilla presente («solo plataformas FTB-2 / FTB-2 Pro»); sin efecto en el modelo | No aplica |

**Incidencias del arnés de pruebas (no son fallos del producto):**
- El primer intento de E20–E22 no arrancó porque el script no respondió al diálogo «¿Desea guardarlos antes de continuar?». Se descartó y se repitió.
- El primer intento de E27 aplicó la fibra de lanzamiento a la medición actual. El manual (p. 59) la define «para la adquisición siguiente», así que se repitió con una adquisición nueva.

**Prueba de humo del compilado** (`http://localhost:4173`, `dist/index.html`, SHA-256 en `dist.sha256`): 0 scripts externos, 0 hojas de estilo externas, estado «Incorrecto» con *Macrobend Merge.trc* cargado, 7 herramientas, panel de práctica presente y sin errores de consola.

**Pruebas unitarias** (`vitest.log`): 4 archivos, 60 pruebas, 60 superadas.

---

## 5. Riesgos

| # | Riesgo | Impacto | Probabilidad |
|---|---|---|---|
| 1 | **Datos solo en `localStorage`.** Borrar los datos del navegador, cambiar de navegador o superar unos 5 MB (≈100 trazas) pierde las mediciones; no hay carpeta real (R28). La exportación JSON mitiga, pero es manual. | Alto | Media |
| 2 | **.sor no es Bellcore real** (R57). Un alumno puede creer que obtiene un archivo intercambiable con visores profesionales. | Medio | Alta |
| 3 | **Umbrales no definidos por λ** (R10). Las prácticas de certificación con umbrales distintos por longitud de onda dan resultados distintos del equipo real. | Medio | Media |
| 4 | **Fibra de lanzamiento sin la pérdida de inicio** (R16). La pérdida del tramo y el estado correcto/incorrecto del primer conector difieren del equipo real; afecta a lo que se enseña en el nivel 6 de la práctica guiada. | Medio | Alta |
| 5 | **Valores predeterminados distintos** (R02 «###», R11 alcance del restablecimiento). Diferencias visibles al comparar con el equipo. | Bajo | Alta |
| 6 | **Sin pruebas automáticas de la interfaz.** Las 60 pruebas unitarias cubren `core/` y la práctica; la interfaz (≈70 % del código) solo tiene la verificación E2E manual de esta auditoría, no reproducible en CI. Una regresión de la interfaz se publicaría en GitHub Pages sin detectarse. | Alto | Media |
| 7 | **Modelo físico sin contrastar con especificaciones** (rango dinámico, zonas muertas). | Medio | Desconocida |
| 8 | **Un solo navegador probado.** Comportamiento no verificado en Firefox/Safari ni en pantallas táctiles. | Medio | Media |

## 6. Brechas (resumen)

- **Funciones del manual ausentes (8):** R02, R03, R24, R25, R26, R28, R54, R62.
- **Funciones incompletas (7):** R10, R11, R16, R23, R44, R57, R59.
- **Sin evidencia por entorno (1):** R63 (hardware).
- **Brechas de proceso:** sin E2E en el repositorio ni en CI; sin pruebas en varios navegadores; requisitos visuales del manual (figuras) y especificaciones técnicas (Apéndice / ficha) no auditados.

## 7. Próximos pasos recomendados

1. **Automatizar este E2E.** Convertir los 68 casos en pruebas Playwright dentro de `tests/e2e/`, ejecutarlas en GitHub Actions antes de publicar y añadir Firefox y WebKit. Es el paso de mayor impacto sobre el riesgo 6.
2. **Corregir las desviaciones de comportamiento**, en este orden:
   - R16: incluir la pérdida del evento de inicio con fibra de lanzamiento e insertar un evento si no existe;
   - R10: umbrales por λ y botón «Copiar a otras longitudes de onda»;
   - R11: restablecer solo la pestaña activa;
   - R02: dígitos predeterminados «#».
3. **Decidir el alcance de las funciones ausentes** (R24–R26, R28, R54, R62, R03): implementarlas o documentarlas como «no simuladas» en la ayuda y el README.
4. **.sor:** implementar la exportación Bellcore SR-4731 real (un archivo por λ) o renombrar la opción para no inducir a error.
5. **Persistencia:** migrar a IndexedDB y ofrecer exportar/importar todos los archivos de una vez.
6. **Aclarar con el responsable del producto** las ambigüedades de R55 y de la unidad de atenuación en R23, y contrastar el modelo físico con la ficha técnica del MAX-715B.
7. **Repetir la auditoría** sobre el commit que incorpore los cambios y comparar la cobertura (objetivo: ≥ 55 de 62).
