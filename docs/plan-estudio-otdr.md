# Plan de estudio y prácticas de OTDR

Recursos de FOA (Fiber U y YouTube), EXFO, Fluke Networks y VIAVI, clasificados y ordenados en un itinerario que combina teoría, el **OTDR Trainer de FOA** como referencia y el **simulador MaxTester 700B** de este proyecto.

> Revisado el 5 de diciembre de 2026. Los enlaces de Fiber U, FOA y Fluke se abrieron y comprobaron. De los vídeos de YouTube se verificaron título y canal mediante búsqueda, no su duración exacta salvo donde se indica. Los webinars de EXFO piden un formulario de registro para ver la grabación y varios están en francés.

---

## 1. Cómo leer las tablas

- **Nivel:** B = básico · I = intermedio · A = avanzado.
- **Tipo:** T = teoría · P = práctica (manejo del equipo o del software) · C = casos reales (trazas o redes reales).
- **Funciones del simulador** que ejercita el recurso:
  - **CFG** = configuración (λ, alcance, pulso, duración/promediado, IOR, fibras de lanzamiento, AUTO, tiempo real).
  - **INT** = interpretación de trazas (pendiente, escala dB, ruido, zona muerta, mediciones con marcadores y LSA, ORL).
  - **EVT** = detección y análisis de eventos (empalmes, conectores, final de fibra, ganancias aparentes, fantasmas, macrocurvaturas, umbrales correcto/incorrecto).
  - **REP** = archivos e informes (secundaria, pero presente en el MaxTester).

---

## 2. Catálogo de recursos

### 2.1 FOA — Fiber U (fiberu.org): autoestudio gratuito con certificado opcional

| # | Recurso | Nivel | Tipo | Funciones | Qué aporta |
|---|---|---|---|---|---|
| F1 | [Understanding OTDRs And OTDR Testing](https://fiberu.org/OTDR/index.html) (curso completo) | B → I | T + P | CFG · INT · EVT | Itinerario oficial de FOA: cómo funciona el OTDR, parámetros, incertidumbre, «gainers» y fantasmas, práctica con el OTDR Trainer. Encadena F2, F3 y F4. Prepara para la certificación CFOS/T. |
| F2 | [Fiber Optic Testing, Lesson 5: OTDR Testing](https://fiberu.org/FOtest/LP5.html) | B | T | CFG · INT | Lección base con lecturas, vídeos (Lectures 17–19), FAQ y cuestionario. Insiste en no fiarse ciegamente del botón «auto». |
| F3 | [MiniCourse: Reading An OTDR Trace](https://fiberu.org/OTDR_Trace/index.html) | I | T + C | INT · EVT | Traza esquemática con 9 elementos clicables: escala dB, escala de distancia, zona muerta, cable de lanzamiento, cable de recepción, conexión, empalme, *gainer* y final de cable. Cuestionario final. Aproximadamente 1 h. |
| F4 | [Basic Fiber Optic Skills Lab, Lesson 6: Testing](https://fiberu.org/Basic%20Skills%20Lab/LP6.html) | B → I | P | CFG · INT | Ejercicios prácticos, entre ellos la sección «OTDR Testing»: configurar parámetros, interpretar trazas e incertidumbre. Lista de equipo real (lanzamiento/recepción > 100 m). |
| F5 | [OTDR Trainer (simulador de FOA)](https://www.thefoa.org/tech/ref/testing/OTDR/OTDRsimulator.html) | B → A | P + C | CFG · INT · EVT | **Referencia práctica del plan.** Usa el software gratuito *Fiberizer* de VeEX y tres colecciones de trazas reales:<br>• *Parameter Demo Traces*: 26 trazas de la misma planta con λ, alcance, pulso, IOR y promediado distintos.<br>• *Traces*: más de 40 plantas reales, incluido un enlace de 180 km con dos tramos de ganancia.<br>• *FTTx/PON Traces*: 5 trazas de divisores PON.<br>Incluye un tutorial de medición a 2 puntos frente a LSA. |
| F6 | [Using an OTDR — Virtual Hands-On](https://foa.org/tech/ref/testing/OTDR/VHO-OTDR/VHO-OTDR.htm) | B | P | CFG · INT | Recorrido del proceso de prueba con diapositivas y notas, con experimentos sugeridos si se dispone de equipo. |
| F7 | [OTDR Testing](http://www.thefoa.org/tech/ref/testing/OTDR/OTDR.html) y [FAQ sobre OTDR](http://www.thefoa.org/tech/ref/testing/OTDR/OTDR-FAQS.html) (Guía de referencia FOA) | B → I | T | CFG · INT · EVT | Lectura de apoyo de F2. La FAQ recoge errores reales de usuarios. |
| F8 | [¿Se pueden falsificar trazas OTDR?](https://thefoa.org/tech/ref/testing/OTDR/OTDR-fake-traces.html) | A | C | INT · EVT | Cómo detectar trazas manipuladas en documentación de obra. Útil para un nivel de auditoría o certificación. |

### 2.2 FOA — canal de YouTube «thefoainc»

| # | Vídeo | Nivel | Tipo | Funciones | Qué aporta |
|---|---|---|---|---|---|
| Y1 | [Lecture 17: OTDR Testing](https://www.youtube.com/watch?v=0h_KHvl0AxI) (≈11 min) | B | T | INT | Cómo trabaja un OTDR y en qué se diferencia de la medición de pérdida de inserción con fuente y medidor. |
| Y2 | [Lecture 18: OTDR Setup](https://www.youtube.com/watch?v=mOfFXDRnObs) | B → I | T | CFG | Elección de λ, alcance, pulso y promediado antes de medir. |
| Y3 | [Lecture 19: OTDR Measurement Uncertainty](https://www.youtube.com/watch?v=HECzKriam8I) | I → A | T | INT · EVT | Límites del instrumento: IOR, longitud de fibra frente a cable, ganancias aparentes y medida bidireccional. |
| Y4 | [Using An OTDR](https://www.youtube.com/watch?v=urJ7namHVn4) (hands-on) | B | P | CFG · INT | Demostración con equipo real de cómo cambia la traza al modificar los parámetros. |
| Y5 | [Lecture 66: FTTH Network Installation and Test](https://youtu.be/EOme0pvgnoc) | I | T + C | EVT | Pruebas en redes FTTH/PON con divisores. Base para un futuro escenario PON. |
| Y6 | [Lecture 71: Reference Cables For Fiber Optic Testing](https://youtu.be/YkIfQRWj1FQ) | I | T | CFG | Cables de referencia, lanzamiento y recepción. |

### 2.3 EXFO — webinars (grabaciones con registro)

| # | Webinar | Nivel | Tipo | Funciones | Qué aporta |
|---|---|---|---|---|---|
| E1 | [Optimizing OTDR settings to reduce the need for repeat testing](https://www.exfo.com/en/resources/webinars/optimizing-settings-reduce-need-repeat-testing/) (29-03-2021, inglés) | I | T + C | CFG | Ajuste de pulso y tiempo de promediado y errores que obligan a repetir medidas (configuración incorrecta, cables de lanzamiento defectuosos, conectores sucios). Encaja directamente con los diales del MaxTester. |
| E2 | [Improving OTDR workflows with iOLM: setup and trace analysis](https://www.exfo.com/en/resources/webinars/improving-otdr-workflows-iolm-setup-trace-analysis/) (12-04-2021, inglés) | I | T + P | CFG · INT · EVT | Prueba, análisis, diagnóstico y comparación de OTDR clásico con iOLM. |
| E3 | [Improving OTDR workflows with iOLM: report generation](https://www.exfo.com/en/resources/webinars/improving-otdr-workflows-iolm-report-generation/) (19-04-2021, inglés) | I | P | REP | Informes profesionales de resultados de campo. |
| E4 | [Fondements de la réflectométrie : comment réussir ses mesures OTDR ?](https://www.exfo.com/en/resources/webinars/fondements-reflectometrie-reussir-ses-mesures-otdr-session-2/) (11-04-2022, francés) | B | T + P | CFG · INT | Para técnicos de campo: buenas prácticas de medición. Sesión 2 de 3. |
| E5 | [La théorie de la réflectométrie](https://www.exfo.com/en/resources/webinars/theorie-reflectometrie/) (20-06-2023, francés) | I | T | INT | Serie «Au cœur de la réflectométrie», parte 1: física de la retrodispersión y de la reflexión. |
| E6 | [Analyse de réflectométrie avancée](https://www.exfo.com/en/resources/webinars/reflectometrie-avancee/) (27-06-2023, francés) | A | T + C | INT · EVT | Parte 2 de la serie: análisis avanzado de eventos. |
| E7 | [Tackling the Challenges of Fiber Testing in High-Density Data Centers](https://www.exfo.com/en/resources/webinars/tackling-challenges-fiber-testing-high-density-fiber-data-centers/) (20-02-2025, inglés) | A | C | CFG · EVT | Enlaces muy cortos y muchas conexiones, donde la zona muerta y la reflectancia son críticas. |

> Como complemento, la *Guía del usuario OTDR* del propio MaxTester 700B (el PDF del proyecto) es la referencia de configuración y de pantallas.

### 2.4 Fluke Networks — webinars y vídeos

| # | Recurso | Nivel | Tipo | Funciones | Qué aporta |
|---|---|---|---|---|---|
| L1 | [Snack-Sized No-Slides OTDR Basics](https://www.flukenetworks.com/content/snack-sized-no-slides-otdr-basics-webinar-fluke-networks) ([YouTube](https://www.youtube.com/watch?v=U8NvaCrYWrk)) — 15 min + 22 min de preguntas | B | T + P | CFG · INT | Fundamentos con el equipo en la mano, centrados en las fibras de lanzamiento y recepción. |
| L2 | [OTDR Basics](https://www.flukenetworks.com/content/otdr-basics) (webcast) | B | T + P | CFG · INT | Funcionamiento básico con trucos de uso (OptiFiber Pro). |
| L3 | [Discovering Bends in Fiber Links](https://www.youtube.com/watch?v=Kjh7ebdR-4Q) | I | C | EVT | Detección de curvaturas comparando longitudes de onda. Equivale a la detección de macrocurvaturas del simulador. |
| L4 | [Using the OptiFiber Pro to create a custom OTDR limit](https://www.youtube.com/watch?v=Qa9TiTusMR8) | I | P | EVT | Umbrales personalizados de correcto/incorrecto. |
| L5 | [Detecting Splitters on PON](https://www.youtube.com/watch?v=vKKo0bqF1A4) y [Troubleshooting a Live PON](https://www.youtube.com/watch?v=ouRUST1VM8c) | A | C | CFG · EVT | Divisores de 1×2 a 2×128 y fibras con tráfico. Lo segundo corresponde al puerto *SM Live* del simulador. |
| L6 | [Introduction to OptiFiber Pro for new users](https://www.flukenetworks.com/training-events/webinars/intro-optifiber-pro-new-users) | B | P | CFG | Recorrido por el equipo, incluida la función SmartLoop. |
| L7 | Artículos de apoyo: [Attenuation and event dead zones explained](https://www.flukenetworks.com/knowledge-base/optifiber-pro/attenuation-and-event-dead-zones-explained-optifiber-pro), [Beware of ghosts and dead zones](https://www.flukenetworks.com/blog/cabling-chronicles/its-that-time-of-year-again-beware-of-ghosts-and-dead-zones), [Event types and possible causes](https://www.flukenetworks.com/knowledge-base/dtx-compact-otdr/event-types-and-its-possible-causes-dtx-compact-otdr-module) | I → A | T | INT · EVT | Diferencia entre zona muerta de evento y de atenuación, cómo identificar un fantasma (reflexión sin pérdida a múltiplos de la distancia de un conector) y tabla de causas probables por tipo de evento. |

### 2.5 VIAVI — canal de YouTube

| # | Vídeo | Nivel | Tipo | Funciones | Qué aporta |
|---|---|---|---|---|---|
| V1 | [VIAVI OTDR Basics Livestream](https://www.youtube.com/watch?v=LXcjMx-mPkU) (2020) | B | T + P | CFG · INT | Fundamentos con trazas en directo: longitud del cable de lanzamiento y análisis con *Smart Link Mapper*. |
| V2 | [Live VIAVI en español — OTDR redes punto a punto](https://www.youtube.com/watch?v=R9uZvjx3_XY) | B → I | P + C | CFG · INT · EVT | **En español.** Mediciones en enlaces punto a punto y buenas prácticas. |
| V3 | [SmartOTDR — How to use Smart Link Mapper (SLM)](https://www.youtube.com/watch?v=o8hXQv-yPh4) | I | P | EVT | Vista de eventos con iconos. Equivale a la vista lineal del MaxTester. |
| V4 | [T-BERD/MTS 5800: Expert OTDR](https://www.youtube.com/watch?v=634gp1P9w_8) | I → A | P | CFG · INT | Modo experto: configuración manual y análisis. |
| V5 | [FiberTrace 2 — Multi-trace OTDR Analysis](https://www.youtube.com/watch?v=WS6MaIt5E3I) | A | P | INT | Comparación de varias trazas, como las trazas de referencia del simulador y los tramos del Trainer de FOA. |
| V6 | [Live VIAVI — Tira-dúvidas OTDR](https://www.youtube.com/watch?v=3AYkjRqfK7s) (portugués) | I | C | INT · EVT | Preguntas reales de técnicos de campo. |

---

## 3. Mapa de cobertura: recursos frente a funciones del simulador

| Función del simulador | Básico | Intermedio | Avanzado |
|---|---|---|---|
| **Configuración** (λ, alcance, pulso, duración, AUTO, IOR, lanzamiento/recepción, RT) | Y2, Y4, L1, V1, F6 | E1, E2, F5 (Parameter Demo), Y6 | E7, L5 |
| **Interpretación de trazas** (pendiente, ruido, zona muerta, marcadores, LSA, ORL) | Y1, F2, F7 | F3, Y3, E5, L7 | E6, V5, F8 |
| **Detección de eventos** (empalme, conector, final, ganancia aparente, fantasma, macrocurvatura, umbrales) | F3 (parte básica) | F3, L3, L4, V3 | E6, F5 (180 km y PON), L5, Y5 |
| **Archivos e informes** | — | E3 | — |

---

## 4. Secuencia de estudio

Ocho módulos, de una a dos semanas cada uno. Cada módulo sigue el mismo ciclo: **teoría → referencia con el Trainer de FOA (trazas reales) → práctica en el simulador → comprobación**. Los módulos 1 a 6 se corresponden con los niveles de la práctica guiada del simulador.

### Módulo 0 — Preparación (una sesión)
- Instalar *Fiberizer Desktop Plus* y cargar las tres colecciones de FOA siguiendo la parte 1 de F5.
- Ver Y1.
- **Ejercicio:** abrir una traza de muestra en Fiberizer y otra en el simulador e identificar en ambas el eje dB, el eje de distancia y la zona de ruido.

### Módulo 1 — Qué es un OTDR y cómo se lee el gráfico (nivel 1: *Conocer el equipo*)
- **Teoría:** F2 (lecturas), Y1, L1.
- **Trainer de FOA:** desplazarse y hacer zoom con el cuadro rojo del mapa; abrir una traza simple.
- **Simulador:** completar el nivel 1. Usar las 7 herramientas de zoom, cambiar de pestaña y abrir *Macrobend Merge.trc*.
- **Comprobación:** cuestionario de F2.

### Módulo 2 — Primera medición completa (nivel 2: *Primera medición guiada*)
- **Teoría:** Y4, F6, V1 o V2.
- **Simulador:** nivel 2: conectar, AUTO, medir, guardar, exportar e informe.
- **Ejercicio comparado:** medir el alimentador de 12 km con AUTO y anotar el alcance y el pulso elegidos. Explicar por qué el alcance debe ser aproximadamente el doble de la longitud (F5, «Measurement Range»).
- **Opcional:** E3 para la parte de informes.

### Módulo 3 — Reconocer los eventos (nivel 3: *Interpretar la traza*)
- **Teoría:** F3 completo (los 9 elementos) y L7 (tabla de causas por tipo de evento).
- **Trainer de FOA:** en la colección *Traces*, localizar en tres trazas al menos un conector, un empalme y un final de fibra.
- **Simulador:** nivel 3. En la pestaña Eventos, relacionar cada fila con su forma en el gráfico y con el icono de la vista lineal (V3 muestra la idea equivalente en VIAVI).
- **Comprobación:** cuestionario final de F3.

### Módulo 4 — Parámetros de adquisición (nivel 4)
- **Teoría:** Y2, E1, artículo de zonas muertas de L7.
- **Trainer de FOA (ejercicio central):** con las *Parameter Demo Traces*, comparar pares de trazas:
  - longitud de onda (`w-850` frente a `w-1300`): comparar la pendiente y la pérdida del conector central;
  - promediado (2, 64 y 1024 promedios);
  - pulso (de estrecho a ancho);
  - IOR (1,4715 frente a 1,4915: unos 42 m de diferencia a 3 km).
- **Simulador (réplica):** repetir cada comparación en el alimentador o la troncal:
  - pulso de 30 ns frente a 1 µs, observando la zona muerta y la resolución del conector de 7,53 km;
  - duración de 5 s frente a 60 s, observando el ruido al final;
  - IOR por defecto frente a +0,02, observando el desplazamiento de eventos;
  - alcance demasiado corto.
- **Entregable:** una tabla «parámetro → efecto observado en FOA → efecto observado en el simulador». Las diferencias son material directo para calibrar el modelo físico.

### Módulo 5 — Mediciones manuales e incertidumbre
Este módulo no tiene nivel propio en el simulador. Conviene añadirlo como nivel intermedio entre el 4 y el 5.
- **Teoría:** Y3, E5.
- **Trainer de FOA:** tutorial de F5 sobre medición a 2 puntos frente a LSA. El ejemplo de FOA da 0,332 dB frente a 0,223 dB; la diferencia es la pérdida de 0,3 km de fibra.
- **Simulador:** en la pestaña Mediciones:
  - pérdida A–B de una sección y su atenuación con LSA;
  - pérdida de un empalme en 4 puntos frente a 2 puntos;
  - ORL entre marcadores;
  - comparar con el valor del análisis automático.
- **Ejercicio:** explicar por qué la medida a 2 puntos sobreestima la pérdida del empalme.

### Módulo 6 — Diagnóstico de fallos (nivel 5)
- **Teoría:** L3 (curvaturas), L7 (fantasmas), V6 o V2 (casos de campo).
- **Trainer de FOA:** buscar en *Traces* una traza con fantasma y otra con ganancia aparente (el enlace de 180 km).
- **Simulador:** nivel 5 con roturas, macrocurvaturas (comparando 1310 y 1550 nm), conectores sucios y fibra con tráfico en el puerto *SM Live*.
- **Ejercicio:** para cada fallo, redactar la «firma» en la traza y su causa probable.

### Módulo 7 — Certificación y análisis avanzado (nivel 6)
- **Teoría:** E2, E6, L4, Y6.
- **Simulador:** nivel 6:
  - umbrales correcto/incorrecto por longitud de onda;
  - fibras de lanzamiento y recepción (la pérdida del conector de inicio entra en el tramo);
  - trazas de referencia;
  - IOR por distancia.
- **Ejercicio:** certificar el alimentador con umbrales de empalme de 0,10 dB a 1310 nm y 0,15 dB a 1550 nm y justificar el estado de cada evento.
- **Caso real:** F8 (trazas falsificadas): revisar si una traza exportada por un compañero es coherente.

### Módulo 8 — Ampliación: FTTx/PON y centros de datos
Contenido no cubierto todavía por el simulador.
- **Teoría:** Y5, L5, E7.
- **Trainer de FOA:** las 5 trazas PON de F5.
- **Simulador:** solo es posible en parte (puerto *SM Live*). Sirve como especificación de los nuevos escenarios propuestos en la sección 5.

---

## 5. Lo que estos recursos sugieren mejorar en el simulador

| Hallazgo en los recursos | Estado en el simulador | Propuesta |
|---|---|---|
| Fantasmas (reflexiones sin pérdida a múltiplos de la distancia de un conector muy reflexivo), L7, F1, F5 | No existe ningún escenario con fantasma | Escenario «latiguillo con conector muy reflexivo» que genere un fantasma, y pregunta de control para distinguirlo. |
| Comparación lado a lado de trazas con distintos parámetros (*Parameter Demo Traces*) | Solo una traza de referencia | Modo «comparar» con varias trazas superpuestas y desplazamiento vertical, como en Fiberizer y en V5. |
| Medición bidireccional para anular ganancias aparentes, Y3 | La troncal de 46 km tiene una ganancia aparente pero no hay medición desde el otro extremo | Medida desde el extremo B y promedio bidireccional de la pérdida de cada empalme. |
| Redes PON con divisores, F5, Y5, L5 | Sin divisores | Escenario PON 1×8 / 1×32 con la pérdida característica del divisor. |
| Fibra multimodo 850/1300 nm (la mayoría de las *Parameter Demo Traces* de FOA) | Solo monomodo (el MAX-715B real también) | Mantenerlo fuera del alcance, pero indicarlo en la guía de estudio. |
| Medición a 2 puntos frente a LSA, F5 | Hay 4 puntos y LSA de sección | Añadir el modo «2 puntos» para poder hacer el ejercicio comparativo de FOA. |
| Ejercicios guiados de parámetros (módulo 4) | El nivel 4 cubre pulso y duración | Añadir pasos para alcance demasiado corto e IOR. |

---

## 6. Calendario orientativo

| Semana | Módulo | Horas aprox. |
|---|---|---|
| 1 | 0 y 1 | 3 |
| 2 | 2 | 3 |
| 3 | 3 | 4 |
| 4–5 | 4 | 6 |
| 6 | 5 | 4 |
| 7 | 6 | 4 |
| 8–9 | 7 | 6 |
| 10 | 8 | 4 |

Al terminar el módulo 7, el alumno puede presentarse al examen gratuito de Fiber U «Understanding OTDRs» (F1) para obtener el *Certificate of Completion*.
