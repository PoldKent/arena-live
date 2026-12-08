# Arena Live 0.45.0 · Nueva cara visual

Fecha: 08/12/2026. Rama: `main`.

## Qué cambia

### Escritorio y OBS
- Tema unificado: fondo, tarjetas, bordes, acentos cian/rosa/oro y tipografía de pantalla en botones y títulos.
- Barra superior con botones de 36 px. Desde 1500 px de ancho muestran su nombre; en pantallas más estrechas queda el icono con su descripción al pasar el ratón.
- **❔ Ayuda**: en la barra y en la cabecera de Ajustes. Oculta o muestra las explicaciones largas de Ajustes, paneles, Centro de pruebas y menú del operador. La elección se guarda (`arenaLiveShowHelp`). Los textos de estado, las reglas de la ronda y los avisos no se ocultan nunca.
- El Modo Stream (pantalla completa de las dos capturas) no usa el tema nuevo de la barra: mantiene su diseño.
- Calibración de OBS sin cambios a 1920×1080: `card-16x9 [280,191,1168,657]`, `card-9x16 [1471,37,431,1006]`, `viewport9x16 [1471,157,431,766]`.

### Móvil (juego)
- Inicio de partida como pantalla de juego: cinco tarjetas de luchador con su dibujo, nombre, poder y comando; fichas de 2, 4, 9, 32, 64 y 128 peleadores; modo jugador o streamer y tipo de control como fichas; botón grande para empezar.
- Las opciones técnicas (resolución y FPS) quedan dentro de «⚙ Gráficos y rendimiento».
- El aviso de streaming se resume en «ⓘ ¿Qué es Arena Live?» y conserva «No mostrar de nuevo».
- Los selectores originales siguen existiendo y guardan el valor: las tarjetas y fichas solo los manejan.
- En horizontal la pantalla usa dos columnas y el botón de empezar queda fijo abajo.

### Luchadores y poderes
- `ArenaRender.drawFighterArt` dibuja cada clase: Guerrero (pelo en punta), Shinobi (máscara), Titán (cuernos y ceño), Rayo (cresta y chispas), Espíritu (brote y mejillas). El luchador del streamer lleva corona.
- Se usa el mismo dibujo en la textura en caché (equipos con GPU) y en el dibujo directo.
- Efectos nuevos: rayo de energía con capas de brillo y núcleo; esfera giratoria con anillos y chispas; relámpago con ramas y destello en el impacto; onda sísmica con grietas; enredaderas de Espíritu (`thornVine`), que antes no se dibujaban.
- El dibujo no consume números aleatorios del combate: las dos capturas siguen idénticas.

## Rendimiento
Medido en Chrome sin GPU (rasterizado por software, el caso más lento), 128 luchadores, media del dibujo de las dos capturas:

| Escenario | 0.44 | 0.45 |
|---|---|---|
| 32 luchadores | 33 ms | 38 ms |
| 64 luchadores | 42 ms | 61 ms |
| 128 luchadores | 65 ms | 78 ms |

Para contenerlo: con más de 24 luchadores se omiten trazos pequeños de la cara, con más de 64 se dibuja la ficha clásica (cuerpo, cinta y ojos) y con más de 8 poderes a la vez se omiten brillos y chispas. Los selectores `:has()` del tema se sustituyeron por una clase para no recalcular estilos cada fotograma. En equipos con GPU (como una RX 9070) los cuerpos salen de texturas en caché. Estas cifras son simulaciones; el FPS real de tu equipo con OBS hay que medirlo allí.

## Validación
- `npm test`: 193/193.
- `npm run test:browser`, `npm run test:mobile`: correctos.
- `npm run test:performance` y `--gpu` (128 luchadores): correctos.
- Auditoría de interfaz en 8 idiomas: sin textos mezclados. Los avisos de «control tapado» corresponden a controles detrás de una ventana abierta.

Pendiente en tu equipo: comprobar el Modo Stream real en OBS y probar el archivo móvil en un teléfono.
