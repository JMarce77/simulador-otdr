# Simulador OTDR — EXFO MaxTester 700B

Simulador didáctico del OTDR **EXFO MaxTester 700B (MAX-715B)**, que reproduce la interfaz y las funciones descritas en la *Guía del usuario OTDR v4.0.1.1*: adquisición promediada y en tiempo real, análisis de eventos, umbrales correcto/incorrecto, macrocurvaturas, mediciones con marcadores (LSA), archivos, informes y fuente de luz.

## Uso

Abra **`Simulador OTDR.html`** con doble clic: es un único archivo autocontenido y no necesita conexión ni servidor.

### Instalar como aplicación (PWA)

La versión publicada en GitHub Pages es una **aplicación web progresiva**: en Chrome o Edge (ordenador, Android) aparece la opción *Instalar*, y en iPhone/iPad *Compartir › Añadir a pantalla de inicio*. Una vez abierta con conexión funciona **sin internet**, a pantalla completa y en horizontal. Cuando se publica una versión nueva aparece el aviso *Hay una versión nueva del simulador* con el botón **Recargar**, para no interrumpir una práctica en curso.

Los iconos se generan desde `public/favicon.svg` con `npx pwa-assets-generator`. El archivo de doble clic no usa la PWA (los service workers no funcionan en `file://`).

El **panel del instructor**, a la derecha del equipo, permite elegir la fibra bajo prueba, ensuciar el conector frontal, simular tráfico activo y conectar o desconectar los puertos SM / SM Live.

### Práctica guiada (6 niveles)

La columna derecha incluye una **práctica guiada** de menos a más:

1. Conocer el equipo
2. Primera medición guiada
3. Interpretar la traza
4. Parámetros de adquisición
5. Diagnóstico de fallos
6. Certificación y análisis avanzado

Cada nivel tiene un botón **Preparar práctica y empezar**, que configura la fibra y los puertos. Los pasos se comprueban automáticamente a medida que el alumno usa el equipo y hay que seguirlos en orden. Al final hay preguntas de control con explicación. El progreso se guarda en el navegador y se puede reiniciar por nivel.

Para estudiar la teoría que acompaña a cada nivel, el **[plan de estudio de OTDR](docs/plan-estudio-otdr.md)** reúne recursos de FOA (Fiber U y YouTube), EXFO, Fluke Networks y VIAVI clasificados por nivel y tipo, y propone una secuencia de módulos enlazada con los niveles de la práctica guiada.

### Exportar e importar trazas

En **Menú principal › Archivo**, *Exportar JSON...* descarga la medición actual (todas sus trazas, análisis, configuración e identificación) como archivo `.json`, y *Importar JSON...* la vuelve a cargar en cualquier navegador. Así los alumnos pueden entregar sus trazas o compartirlas. El archivo lleva una cabecera `format`/`version` para que las versiones futuras del simulador sigan leyendo los archivos antiguos.

## Desarrollo

Requiere Node.js 20 o superior.

```powershell
npm install        # una vez
npm run dev        # servidor de desarrollo con recarga automática (http://localhost:5173)
npm test           # pruebas unitarias del modelo y del análisis (Vitest)
npm run build      # genera dist/index.html y lo copia como "Simulador OTDR.html"
```

## Arquitectura

```
index.html              marcado del equipo (carcasa, pantalla, panel del instructor)
src/
  main.js               arranque: carga los módulos, archivos de ejemplo e init()
  style.css
  state.js              estado global S de la interfaz, fiberOf(), newMeasurement()
  core/                 lógica pura, sin DOM (es lo que cubren las pruebas)
    constants.js        datos del equipo, longitudes de onda, diales, escenarios, valores de fábrica
    model.js            modelo físico de la traza (retrodispersión, Fresnel, ruido, promedio)
    traceFile.js        formato de archivo: exportación/importación JSON con validación
    analysis.js         detección de eventos, tramo, secciones, ORL, umbrales, macrocurvaturas, LSA, AUTO
    util.js
  ui/                   gráfico, herramientas, pestañas, adquisición, menú, hardware
  dialogs/              Config. prueba, Pref. usuario, Identificación, informes, edición de eventos
  practice/             práctica guiada: niveles (levels.js), motor puro (engine.js) y panel (panel.js)
  events.js             bus de eventos de la aplicación (medir, guardar, exportar...)
  storage/              persistencia (localStorage con respaldo en memoria) y archivos .trc
tests/                  pruebas Vitest de core/
```

Regla principal: **`src/core/` no importa nada de `ui/`, `dialogs/` ni `state.js`**. Las funciones del núcleo reciben todo por parámetro (por ejemplo, `makeModel(wl, port, prm, settings, fiber)`), lo que permite probarlas sin navegador.
