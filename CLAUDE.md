Ajusta la interfaz física y la distribución de controles del simulador para que coincida exactamente con las capturas originales del manual:

Carcasa física (MAX-700B): Quita las botoneras físicas inventadas debajo de la pantalla (el MaxTester 700B es 100 % táctil en el frontal, solo lleva el marco amarillo/gris y el botón físico POWER en el borde). En el panel superior de puertos, replica el bloque OTDR FTB-700 SERIES con el LED ACTIVE a la izquierda y los dos conectores EUI cuadrados SM y SM Live juntos a la derecha.

Proporción de pantalla (800×480): Mantén la relación de aspecto panorámica 5:3 dentro de la pantalla táctil para que los elementos no se estiren verticalmente.

Barra vertical del gráfico (entre la traza y la barra azul derecha): Coloca exactamente los 7 iconos cuadrados en columna de arriba abajo: Flecha de selección (↖), Mano de desplazamiento (✋), Lupa con recuadro, Lupa 1:1, Lupa +, Lupa - y el icono de campana gaussiana (ajuste de curva).

Pestaña OTDR (Control de parámetros):

Izquierda: desplegable Puerto/Fibra: SM/9 µm y debajo la caja blanca con las casillas cuadradas con X (1310 nm resaltada en azul marino y 1550 nm en blanco).

Centro: los 3 diales giratorios circulares (Alcance (km), Pulso, Duración (s)) con los valores alrededor del perímetro y el punto azul indicador junto al valor activo.

Derecha del área blanca: la columna con el botón de flecha azul hacia abajo (↓ expandir gráfico) arriba, y abajo juntos los botones AUTO, RT (que se ilumina en naranja al activarlo) y ....

Barra lateral derecha azul:

Arriba: etiqueta OTDR a la izquierda y el icono pequeño de enchufe/batería a la derecha.

Botón grande verde Iniciar (o dividido en dos botones verdes Iniciar Promedio e Iniciar T. real cuando se activa RT).

Fila de 3 botones cuadrados con icono y texto debajo: Abrir, Guardar, Informe.

Fila de 3 botones cuadrados de traza: Ant., Todas (en ámbar cuando está activo), Sig..

Caja Menú principal con los 5 botones apilados: Archivo ▶, Identificación..., Config. prueba..., Pref. usuario..., Referencia ▶.

Pie de barra azul: los 3 botones circulares i (azul), ? (azul) y ✕ (rojo)."

## Desarrollo (estructura del código)

- El código fuente está en `src/` (módulos ES) e `index.html`; **no edite `Simulador OTDR.html`**, que se genera con `npm run build` (Vite + vite-plugin-singlefile).
- `src/core/` es lógica pura (modelo físico y análisis) y no puede importar de `ui/`, `dialogs/`, `storage/` ni `state.js`: recibe la configuración y la fibra (`fiber = { scenario, connected, dirty, live }`) como parámetros.
- Tras cambiar el modelo o el análisis, ejecute `npm test` y añada o ajuste pruebas en `tests/`.
- Los identificadores de evento se generan con `nextEventId()` / `bumpEventId()` de `core/analysis.js`.
- La práctica guiada vive fuera del equipo (columna lateral). Sus pasos se definen en `src/practice/levels.js` y se comprueban con eventos de `src/events.js` (`emit('acquired' | 'save' | 'export' | 'report' | 'open' | 'power' | 'rt')`) o con el estado `S`.
