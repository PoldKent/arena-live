# Arena Live · móvil autónomo

El **móvil offline** es un archivo HTML compilado desde `main`: no es una segunda rama, otro motor de combate, una APK ni un cliente TikTok LIVE autónomo. La exportación conserva el combate de la aplicación PC y añade únicamente adaptadores de interfaz y controles.

## Estado de la distribución

- **Versión:** la de `package.json`; se ve también en la pantalla de Ajustes del juego.
- **Para jugar sin generar nada:** [Jugar ahora](https://poldkent.github.io/arena-live/mobile.html), que la web publica desde `main` en cada entrega.
- **Para tener el archivo:** `npm.cmd run build:mobile` lo deja en `dist/`. Desde la v1.98 ya no se guarda una copia de 10 MB en el repositorio.
- `npm.cmd start` o `npm.cmd run dev` también compilan el móvil durante el paso `prestart`/`predev` y lo muestran en http://127.0.0.1:4173/mobile.

La generación utiliza `index.html`, `styles/arena-ui.css`, los siete scripts `engine/` (uno es la voz grabada de Don Ulo) y `portable/mobile-*`. Incluye los scripts y CSS completos; no descarga paquetes externos. Cada compilación añade información de los archivos fuente para identificarla. Desde la v0.86 los scripts del archivo pierden los comentarios de línea completa y la sangría (el resto del código queda igual, símbolo por símbolo) y el HTML se comprime con DEFLATE escrito en JavaScript dentro del propio archivo, sin red. El exportador exige **850.000 bytes como máximo** y verifica la descompresión sin pérdida; la v0.86 pesa unos 566.000. **El límite es un contrato del generador, no una validación actual de todos los teléfonos.**

## Abrir en Android

1. Genera el archivo desde una copia actualizada de `main`.
2. Copia el HTML al teléfono.
3. Abre con Chrome u otro navegador que admita archivos HTML locales y JavaScript. Las vistas previas del gestor de archivos pueden mostrar el texto del código en vez de ejecutarlo.
4. Configura luchadores, clase, escenario y si incluir al Anfitrión; inicia la pelea.

Algunos visores `content://` no permiten pantalla completa nativa, almacenamiento persistente o la ejecución del HTML. La interfaz ofrece una vista ampliada cuando el navegador lo permite, pero **no puede ocultar las barras de Android si el sistema no concede pantalla completa**.

## Modos y controles

- **Modo Jugador:** controla al Anfitrión. Puedes utilizar Táctil total o Joystick, según lo seleccionado y disponible.
- **Modo PC (v1.50):** Opciones › Pantalla › Avanzados › Modo PC abre la cabina. En el archivo descargado no aparece.
- **Modo espectador:** simula un LIVE para practicar; ves el chat y lanzas los comandos con botones. Se conserva el identificador interno `director` para no romper preferencias guardadas.
- La arena vertical mantiene proporción **9:16**. La barra superior y las habilidades tienen espacio propio; el panel de pruebas es flotante y desplazable.
- Los botones de dirección y acción admiten ajustes de posición/tamaño. El joystick y los gestos táctiles deben probarse en el dispositivo de destino.
- **Táctil (v1.119, `arenaMobileTouchStart/Move/End` en `portable/mobile-touch.js`):** todos los movimientos sin botones; la tabla está en el README. `test/inputs-browser.mjs` prueba cada gesto, tecla y botón en los tres modos.
- **Horizontal (v0.92):** con el celular de lado en Modo Jugador, la barra superior se reduce a ⏸ y ⛶ en una esquina y la pelea ocupa toda la pantalla, sin franjas a los lados (v0.93). Desde la v0.96 vale para cualquier celular o tablet táctil de lado, también en pantalla completa, y la vista va de 800 a 1500 de ancho (de 1,48:1 a 2,78:1); fuera de eso se ve entera con bandas, sin estirarse. En Android, al empezar la partida de lado entra en pantalla completa. Desde la v1.74.1 la pelea sigue el giro del celular en pantalla completa, en los dos sentidos.
- **Mando (v0.92):** un mando Xbox, PlayStation o genérico por Bluetooth o cable. Stick o cruceta mueven y apuntan, A/✕ salta, X/□ golpea (mantener carga), Y/△ lanza el especial, B/○ hace el dash, LT y RT defienden, LB y RB agarran (v1.119), el stick derecho golpea en 8 direcciones y Start pausa. Los botones se cambian en Opciones › Controles › Mando. Mientras se usa, los botones táctiles se ocultan; al tocar la pantalla vuelven. Desde la v1.18 también recorre los menús: cruceta o stick para moverse, A/✕ elige y B/○ vuelve.
- **En esta pantalla (v1.120, `portable/mobile-local.js`):** de 2 a 8 personas sin internet, desde Multijugador. Cada mando, cada mitad del teclado (`ARENA_LOCAL_KEYS`) y el táctil mueve a su propio luchador, con sus botones en `f.netCtl` como los amigos de una sala; quien usa el táctil es el protagonista de siempre. `f.seat` lleva el nombre (P1 a P8) y el color. Chrome admite 8 mandos en las versiones recientes y 4 en las anteriores. Prueba: `test/local-browser.mjs`.
- **Elegir luchador (v1.68, `portable/mobile-roster.js`):** un recuadro por clase con los rostros de sus cuatro personajes; tocar otra vez al elegido abre sus trajes. Se abre desde «Luchadores» y con «Cambiar luchador». Desde la v1.116 «Jugar ahora» y «Modo espectador» abren un mismo menú (`arenaGameOpenSetup`) con el luchador, cuántos pelean y las reglas. Los rostros están en `portable/mobile-faces.js`; cómo rehacerlos, en `tools/faces/LEEME.md`.
- **Modo espectador (v1.114, `portable/mobile-viewer.js`):** botón en la pantalla de inicio. Eres un espectador más de un LIVE simulado: escribes los mismos comentarios que en TikTok (letra del luchador, P, 1, 2, +) y en pantalla solo están el corazón, el regalo y compartir. Desde la v1.116, tocar el cuadro abre una botonera con los comandos del momento (`arenaViewerKeys`) en vez del teclado, y en la Arena la cámara va cerca (`arenaLink.follow`). Todo entra por `window.ArenaLive`, la misma puerta del LIVE real. Las monedas son de juego y se guardan en `arenaLive.viewer`.
- **Opciones (v1.118, `portable/mobile-options.js`):** tres pestañas (Sonido, Controles, Pantalla) con sus Avanzados cerrados al entrar. Cada ajuste es una fila de la tabla `arenaOptionsRows`: etiqueta, explicación de `ARENA_SETTINGS_HELP`, valor de fábrica, cómo se lee y cómo se cambia. La explicación sale al tocar el nombre. Las reglas de pelea y el chat simulado están solo en Jugar ahora. Pantalla › Avanzados › Zoom apaga la cámara cercana de la Arena (`arenaLink.near`).
- **Acomodar botones (v1.117, `arenaGameArrangeButtons` en `portable/mobile-runtime.js`):** Opciones › Controles › Avanzados › Botones aparta los menús y abre el editor de `portable/mobile-touch.js` con tamaño y «Como venían»; ✓ los devuelve. El menú del Modo espectador ofrece los presets de Ajustes (`arenaPortableSyncPresets`).
- **Modo Juego (v1.18, `portable/mobile-play.js`):** Camino del campeón, Entrenar, Dificultad y Mi progreso. El progreso va en `arenaLivePlayProgressV1`. El camino y el entrenamiento piden prestadas las reglas y las devuelven al terminar; si el juego se cierra en medio, `arenaLivePlayRestoreV1` las devuelve al abrir. La dificultad solo cambia lo que recibe tu luchador (daño, empuje y cuántos bots te buscan) y no toca las peleas con amigos ni el LIVE. Desde la v1.42 hay una cuarta, Personalizada (`own`), con esos tres valores a elección. Las 30 peleas del camino están en `portable/mobile-path.js`: elenco, bandos, escenario (Original, Arena, Smash o Duelo), regla (vidas, tiempo o resistir) y lo que ocurre a mitad de pelea. La historia nunca se escribe en el juego y las peleas sin alcanzar salen a oscuras.

La configuración móvil conserva las preferencias de pantalla, sonido e idioma del juego principal. Desde la v1.42 guarda aparte las reglas, los presets y los ajustes de Público (las mismas claves con `Juego` al final; ver `arenaEditionKey`), que copia una sola vez de lo que ya había; los valores locales pueden no persistir cuando el navegador bloquea almacenamiento.

## Rendimiento y pruebas

Empieza en 1080p (Detalle), 60 FPS y efectos en Alta, igual en el celular y en el Modo Juego de la PC. Se puede elegir 540p, 720p o 30 FPS según el equipo. Desde la v1.100 los valores de fábrica son los mismos en el LIVE, el Modo Juego de la PC y el celular, y están en `ARENA_FACTORY` (engine/arena-game.js); solo cambia la entrada, libre en el LIVE y por vidas al jugar. La simulación conserva el paso del motor y **el límite de dibujo no garantiza FPS reales**. En teléfonos lentos prueba **540p y 30 FPS** antes de reducir el número de luchadores.

```powershell
npm.cmd test
npm.cmd run build:mobile
npx.cmd playwright install chromium
npm.cmd run test:mobile
```

Estas pruebas utilizan navegador emulado y simulación local; no sustituyen Android físico, Safari/WebKit, una emisión OBS ni un LIVE real. TikTok, sus eventos y el servidor local se prueban por separado.

[README principal](../README.md) · [Pruebas y riesgos de la auditoría](AUDITORIA-INTEGRAL-2026-10-29.md)
