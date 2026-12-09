# Arena Live 0.46.0 · Menús y textos arcade

Fecha: 09/12/2026. Rama: `main`.

## Pantalla doble para OBS
El operador informó que al entrar en pantalla completa solo veía la captura horizontal y que el formato y el ajuste fino no hacían nada. En las pruebas (Chrome, 15 resoluciones y la web de GitHub) el Modo Stream mostraba siempre las dos capturas. En cambio, el menú «⛶ Pantalla» ofrecía «⛶ 16:9», que abre **solo** la captura horizontal, y la calibración únicamente se aplica en la pantalla doble. El botón de la pantalla doble era un icono 🎛 sin nombre.

Cambios:
- El botón de la pantalla doble se llama **🎥 MODO OBS**, es el más visible de la barra y conserva su `id` (`btnFullscreenDual`).
- El menú pasa a llamarse **⛶ Una vista**. Arriba ofrece «🎥 Modo OBS · 16:9 + 9:16» y debajo «⛶ Solo 16:9» y «⛶ Solo 9:16».
- La web de GitHub añade a cada archivo del motor una huella de su contenido (`?v=<hash>`), para que el navegador no combine una página nueva con un motor guardado de antes.

La prueba `test/obs-geometry-browser.mjs` sigue comparando con 0.44 la posición de las capturas en seis resoluciones, la entrada en pantalla doble y que nada las tape.

## Textos
Unos 130 textos en tono arcade corto, aplicados en español y en los otros siete idiomas a la vez: barra, menús, paneles (Público, Poderes, Bots, Arena de prueba), Centro de pruebas, pestañas y secciones de Ajustes, ayudas largas acortadas y los carteles que ve el público en las capturas.

## Validación
- `npm test`: 193/193.
- `npm run test:browser` (incluye la prueba de OBS), `npm run test:mobile`, `npm run test:performance`: correctos.
- Revisión de idiomas: sin textos en español fuera del español.

Pendiente en el equipo del operador: pulsar **🎥 MODO OBS**, comprobar las dos capturas en OBS y, si algo no cuadra, enviar una captura de pantalla.
