# Arena Live 0.45.0 · Estilo arcade de pelea

Fecha: 08/12/2026. Rama: `main`.

## Antecedente
Una primera 0.45 (commit `5ea1c08`) cambió la barra superior y movió la pantalla doble que el operador recorta en OBS. Se retiró (`27a8b97`) y esta entrega se rehízo sobre 0.44 con una regla: **nada de lo que OBS recorta se mueve**.

## Garantía para OBS
`test/obs-geometry-browser.mjs` (dentro de `npm run test:browser`) abre la app a 1280×720, 1366×768, 1536×864, 1600×900, 1920×1080 y 2560×1440 y comprueba, frente a `test/fixtures/obs-geometry.linux.json` (medido en 0.44):
- posición y tamaño del escenario, las columnas, las dos tarjetas, los dos visores y los dos lienzos, en el lobby y en combate;
- que el botón Modo Stream entra en pantalla completa doble y que las dos capturas quedan en el mismo sitio;
- que ningún elemento ajeno tapa las capturas en Modo Stream.

La primera 0.45 falla esta prueba; esta la pasa. El fixture solo se regenera a propósito (`ARENA_UPDATE_OBS_GEOMETRY=1`).

## Qué cambia
- **Luchadores** (`ArenaRender.drawFighterArt`): contorno de tinta, sombra plana y caras con cejas de pelea; diseño por clase y corona para el streamer. El mismo dibujo se usa en la textura en caché (equipos con GPU) y en el dibujo directo. Con más de 24 luchadores se omiten detalles pequeños; con más de 64 se dibuja la ficha básica.
- **Poderes**: rayo de energía con estrella de impacto y estelas; esfera con anillo de viento; relámpago con contorno y estallido; terremoto con ondas y rocas; enredaderas de Espíritu (`thornVine`), que antes no se dibujaban. Con más de 8 poderes a la vez se omiten capas extra. Nada usa números aleatorios del combate.
- **Escenarios**: cielo arcade al atardecer con sol y ciudad (se pinta una vez por captura), plataforma con superficie de color y franjas de peligro, repisas entintadas, ring de dos colores.
- **HUD de las capturas**: letra Bangers (licencia SIL OFL, incrustada para no depender de internet), barras de vida de juego de pelea, «VS», GO!, K.O., lobby y campeón. Solo estilos: no se añadió ningún elemento encima.
- **Escritorio**: colores morado y oro en barra, paneles y ajustes, sin cambiar tamaños, márgenes ni grosores.
- **Móvil**: pantalla de selección de luchador con retratos, fichas de 2 a 128 peleadores, modos y controles; gráficos dentro de «⚙ Gráficos y rendimiento»; botones arcade rojo, azul y oro.

## Rendimiento
Chrome sin GPU (rasterizado por software), media del dibujo de las dos capturas:

| Luchadores | 0.44 | 0.45 |
|---|---|---|
| 32 | 33 ms | 36 ms |
| 64 | 42 ms | 54 ms |
| 128 | 65 ms | 75 ms |

Son simulaciones en el caso más lento; con GPU los cuerpos salen de texturas en caché. Los FPS reales hay que medirlos en el equipo con OBS abierto.

## Validación
- `npm test`: 193/193.
- `npm run test:browser` (incluye la prueba de OBS), `npm run test:mobile`: correctos.
- `npm run test:performance` y `npm run test:gpu` con 128 luchadores: correctos.

Pendiente en el equipo del operador: abrir Modo Stream con su escena de OBS y probar el archivo móvil en el teléfono.
