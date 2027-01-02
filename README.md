<p align="center">
  <img src=".github/readme/banner.svg" alt="Arena Live: combate en pixel para TikTok LIVE, OBS y celular" width="100%">
</p>

<p align="center">
  <a href="https://poldkent.github.io/arena-live/mobile.html"><img src=".github/readme/jugar-ahora.svg" alt="Jugar ahora en el celular" height="44"></a>
  &nbsp;
  <a href="https://poldkent.github.io/arena-live/desktop/"><img src=".github/readme/hacer-stream.svg" alt="Hacer stream en la PC" height="44"></a>
</p>

<p align="center">
  <b>v1.123.0</b> · Enlace único que reconoce tu equipo: <a href="https://poldkent.github.io/arena-live/">poldkent.github.io/arena-live</a>
</p>

---

# Arena Live · v1.123.0

**Arena Live es un juego de combate en pixel con dos formas de jugar: en la PC haces stream y el público de tu TikTok LIVE entra a pelear con comandos de chat, taps y regalos; en el celular juegas ahora, como cualquier juego.** Las dos usan el mismo motor y la misma física.

| | Hacer stream (PC) | Jugar ahora (celular) |
| --- | --- | --- |
| **Abrir en la web** | [Abrir la cabina](https://poldkent.github.io/arena-live/desktop/) | [Jugar ahora](https://poldkent.github.io/arena-live/mobile.html) |
| **Qué es** | Cabina del streamer con dos capturas para OBS: **16:9** y **9:16** | Juego directo: inicio, luchadores, trajes, opciones, pausa y revancha |
| **TikTok LIVE** | Sí, con el servidor local (`npm.cmd start`) | No. El **Modo espectador**, en Opciones, simula un LIVE para practicar: ves el chat y lanzas los comandos con botones |
| **Con amigos** | No | Sí: **🔗 Invitar a un amigo** crea una sala (hasta 16 personas) y comparte su enlace; en **👥 Multijugador** eliges nombre y contraseña, y todos pelean en la misma partida, con bots en los lugares libres |
| **En la misma pantalla** | No | Sí, sin internet: en **👥 Multijugador**, «En esta pantalla» junta de 2 a 8 personas con mandos, dos en un teclado y una en el táctil |
| **Sin conexión** | Vista previa en la web | Un solo archivo HTML que funciona offline |

> La web es una vista previa: no se conecta a TikTok. Para transmitir en vivo, instala el juego en tu PC como se explica abajo.

## Cómo se juega en el LIVE

Quien comenta entra a la arena. Basta una letra, sin "!":

| Comando | Qué hace |
| --- | --- |
| `G` `S` `T` `Z` `E` `B` `C` | Elige clase: guerrero, shinobi, titán, rayo, espíritu, bushido o guardián (caballero) |
| `P` | Lanza tu poder |
| `R` / `A` | Te une a los Rojos o a los Azules |
| `+` | Apoya desde fuera cuando te han derribado |

También se elige por nombre, con cualquiera de sus trajes: `Kenji`, `Kenji Shogun` o `Kenji 4`. Si el traje ya dice quién es, basta con él: `Lobo rojo`. Da igual usar mayúsculas, tildes o "!".

Los comandos con "!" también sirven: `!jugar`, `!guerrero` / `!onda`, `!shinobi` / `!esfera`, `!titan` / `!coloso`, `!rayo` / `!trueno`, `!espiritu` / `!enred`, `!bushido` / `!katana` y `!guardian` / `!giro`. Los taps llenan una barra colectiva que hace llover poderes.

Los regalos dan un poder según su valor y visten a quien los manda con un traje por el resto de la noche. Un regalo más grande sube de traje y uno más chico nunca lo quita.

| Regalo | Monedas | Poder | Traje |
| --- | --- | --- | --- |
| **Chispa** | menos de 10 | Golpe más fuerte | 1 |
| **Poder** | 10 a 99 | Especial al instante | 2 |
| **Furia** | 100 a 999 | Vida, escudo y furia | 3 |
| **Leyenda** | 1.000 o más | Lluvia de meteoros | 4 |

Mientras alguien manda regalos seguidos, un contador grande crece en la pantalla con su nombre; el poder sale cuando la racha termina.

**Todos contra el Anfitrión:** en Partida, el botón «Todos contra el Anfitrión» prepara una ronda especial. Tú eres el jefe, más grande, con más vida y más golpe, y todo el chat pelea unido contra ti: entre ellos no se hacen daño. Tu vida depende de cuántos entren y crece si llega más gente. Caerte de la arena te quita vida, pero vuelves al centro. Si te derriban, gana el chat: se ve quién te hizo más daño y todos los que pegaron suman puntos. Cada tres lobbies el chat también puede votarla si ya estás dentro. La fuerza del jefe se ajusta en Ajustes, «Público» (50 a 200 %).

Cada minuto activo da un premio sorpresa y sube de rango (Novato, Bronce, Plata, Oro y Leyenda), y el rango elige cuál de los 4 luchadores de la clase te toca. Cada noche hay Top, temporada de 5 rondas y campeón con corona.

## Qué trae

- **Combate:** hasta 128 luchadores, siete clases con golpes y poderes, golpe en 8 direcciones con su propio dibujo, también en el aire, y zonas de golpe que coinciden con lo que se ve. En Smash y Duelo cada golpe tiene retroceso y una pausa de impacto como en Super Smash: cuanto más fuerte, más dura.
- **Movimientos por modo:** en Smash y Duelo, defensa, agarre que rompe la defensa, dash, esquiva, contra, remate cargado, salto corto (un toque rápido del salto) y colgarse del borde del escenario para salvarse, como en Smash (de las plataformas chicas no); en todos los modos, combo de 8 golpes (tres rápidos, estocada, gancho que los sube, dos en el aire y remate hacia donde apuntes; cada golpe aturde más que el anterior y el rival puede cortarlo con un bloqueo justo) y el golpe cargado aguanta 3 golpes; todo poder es un súper que gasta un tercio de la barra; en Duelo, con la barra llena sale el ultra, con su propia escena; en Arena y Smash también, pero hay que sumar 60 segundos con la barra llena sin gastarla ni caer (20 en Solo Arena y Solo Smash); en isométrico, embestida, bolos y eventos de arena. Con menos vida sales volando más lejos, de costado y hasta salir de la pantalla, que es K.O.; con la dirección apretada tuerces un poco el vuelo. Al rival caído también se le puede pegar, dos veces por caída. La guía «Cómo pelear» del juego explica cada combinación.
- **Modos y cámara:** con 9 o más vivos, Arena; de 8 a 3, Smash, con una cámara que se acerca cuando pelean juntos y se aleja para no perder a quien sale volando, también en la captura 16:9 del stream; con 2, Duelo, con cámara de juego de pelea como Marvel vs Capcom: cerca en el piso y un paso atrás fijo al saltar, sin alejarse más; sigue al que está arriba, y si un luchador queda entero fuera del cuadro una flecha de su color en el borde muestra dónde está. Al cambiar de modo, cada luchador empieza del lado en que estaba.
- **28 luchadores:** 4 por clase, altos y con movimiento propio al golpear, saltar, caer y lanzar su poder. Cada uno tiene su aspecto clásico y 4 trajes que cambian ropa y accesorios: 112 trajes en total.
- **Reglas:** Duelo, reingreso libre, por vidas o por tiempo, con podio y revancha. Quien revive cae desde arriba, al centro, y en Duelo al otro lado de la pantalla de su rival, con 2,5 segundos de inmunidad.
- **Presets:** De fábrica, Tranquilo, Fiesta, Torneo y Sala llena se eligen en una lista arriba de Ajustes y llenan Partida, Combate, Clases y Público a la vista: marca dorada en lo que puso el preset, celeste en lo que cambiaste tú, y ↺ para volver ese ajuste a fábrica. La «i» de cada ajuste explica qué hace.
- **Básicos y Avanzados (v1.105):** cada categoría de Ajustes muestra lo básico y el resto está en la categoría **Avanzados**, en grupos cerrados; también en las Opciones del Modo Juego. Un número dorado avisa cuántos no están de fábrica.
- **Estilo propio:** todo en pixel con paleta de piedra, oro y fuego: luchadores, golpes, especiales, escenarios con paisaje e isla de piedra, menús y letras. Sonido y música sintetizados en el juego, sin archivos de audio: efectos originales al estilo del chip de la Mega Drive, elegidos uno por uno por PolKent, y una canción original en C♯ menor a 150 BPM con piano, coro, flauta y marcha, al estilo de las consolas de 32 bits.
- **Jugar ahora en el celular:** pantalla de inicio con botón de pantalla completa arriba a la derecha (quita las barras del navegador), elección de luchador y traje, joystick con botones o control táctil, pausa y resultado con revancha. Con el celular de lado la pelea ocupa toda la pantalla (en Android entra sola en pantalla completa) y se puede jugar con mando.
- **Modo Juego completo:** Camino del campeón (30 peleas que se van descubriendo, con diálogos cortos, aliados, guerras de clases y jefes gigantes), un prólogo cómico en el que Gorr y Zumbo enseñan a jugar sin nombrar un botón, Entrenar con la lista de movimientos, cuatro dificultades (una con tus propios valores), y Mi progreso con victorias por clase y 13 medallas. Se guarda en tu equipo y funciona sin conexión.
- **Emisión:** dos capturas sincronizadas de la misma pelea, 1920×1080 y 1080×1920, más el Modo OBS.
- **Narrador:** Don Ulo, un búho presentador, presenta el show en el LIVE, en el modo espectador y en tus propias peleas de Jugar ahora (en el Camino del campeón, solo en las de torneo: 1, 29 y 30; se apaga en Opciones › Sonido): cuenta regresiva, cambios de modo (arena, Smash y duelo final), quién entra, quién cae, duelo, campeón y mensajes del chat. La pelea la cuenta con los nombres de los personajes (Kai, Mara…); los saludos y los mensajes del chat, con el nombre del espectador. Suena por un megáfono y con eco de arena gigante; cada efecto se apaga por separado en los ajustes de sonido. Trae su propia voz, «Anunciador», hecha por PolKent con el [Creador de Narradores](creador-de-narradores/README.md): 290 frases que el juego combina en sus pausas para contar cada caída con el nombre y el traje, sin repetirse en la misma pelea. El globo muestra palabra por palabra lo que está diciendo. En la app de Windows dice además, justo después de la frase grabada, el nombre de los espectadores que se unen, caen o ganan, y lee el chat, con la misma voz (sin ella, lo hace la voz del equipo o queda en pantalla, según «Nombres y chat»): usa los dos audios del narrador y el motor del Creador ([Qwen3-TTS](https://github.com/QwenLM/Qwen3-TTS) con [audio.cpp](https://github.com/0xShug0/audio.cpp), Apache-2.0) en la tarjeta gráfica de esa PC. Hacen falta unos 6 GB de memoria de video y una descarga única de 2,7 GB, que se ahorra si ya usaste el Creador ahí; sin eso, los nombres salen en pantalla. Habla el idioma de su voz aunque los menús estén en otro. Para cambiar su voz, sube un narrador hecho con el Creador de Narradores a la carpeta [`narrador/`](narrador/README.md).
- **Función automática:** la sala abre vacía y la pelea empieza cuando termina el contador (1 minuto y medio de fábrica). Mientras tanto, los bots se van uniendo por el chat, uno nuevo cada 30 segundos aproximadamente; con el chat simulado apagado no entra ninguno, salvo los que agregues con «+1». **Los bots juegan como un espectador más** y hacen todo escribiendo en el chat: eligen o cambian de luchador, votan, toman bando, piden su poder y su ultra con P y, si cayeron, apoyan a otro con +. Sin público y con Entrada libre, cada ronda pasa por Arena, Smash, Arena, Smash, Duelo y ganador.
- **8 idiomas:** español, inglés, francés, alemán, chino, japonés, portugués e italiano.

Lo nuevo de cada versión está en el [registro de cambios](CHANGELOG.md).

## Controles para jugar

Sirven en Jugar ahora y para el Anfitrión de la cabina. El teclado tiene dos esquemas, Clásico y Direccional; el mando funciona en Jugar ahora (celular o navegador de la PC).

| Acción | Teclado Clásico | Teclado Direccional | Mando | Celular, Joystick | Celular, Táctil |
| --- | --- | --- | --- | --- | --- |
| Mover y apuntar | WASD o flechas | WASD (W apunta arriba) | Stick izquierdo o cruceta | Joystick | Desliza el pulgar izquierdo |
| Saltar | I o Espacio | Espacio | A / ✕ | ↑ Salto | Toca con el izquierdo, o deja quieto el derecho y sube el izquierdo |
| Golpe | K o Z (con W/S apunta) | J o L hacia el rival (I arriba, K abajo) | X / □, o el stick derecho en 8 direcciones | ⚔ | Toca o desliza el pulgar derecho |
| Remate cargado | Mantén el golpe | Mantén hacia el rival | Mantén el golpe o el stick derecho | Mantén ⚔ | Desliza el derecho y deja el dedo |
| Defensa | Mantén J o C | Mantén la tecla contraria al rival | LT o RT | Mantén 🛡 | Deja quieto el izquierdo |
| Agarre (Smash y Duelo) | U o V | U | LB o RB | Mantén 🛡 y toca ⚔ | Izquierdo quieto y golpea con el derecho |
| Dash / esquiva en el aire | O, o dos toques de un lado | Dos toques de A/D | B / ○ | 🛡 con el joystick a un lado | Desliza rápido el izquierdo |
| Agacharse | S | S | Stick abajo | Joystick abajo | Baja el izquierdo |
| Especial | L o X | O | Y / △ | Especial | Deja quieto el derecho y suelta |
| Pausa | Esc o P | Esc o P | Start | ⏸ | ⏸ |

- **Teclas y botones** se cambian en Opciones › Controles, «Teclas» y «Mando».
- **Salto:** dos veces es doble salto; un toque rápido es un salto corto, a media altura.
- **Borde:** al caer junto a una esquina te cuelgas solo. Desde ahí, Salto da un salto alto, hacia el escenario o arriba subes, Golpe sube golpeando, Defensa sube rodando y abajo o hacia afuera te sueltas.
- **Con mando** los botones de la pantalla se esconden; al tocar la pantalla vuelven.
- **En los menús** (Jugar ahora) la cruceta, el stick o las flechas mueven, A / ✕ o Enter elige y B / ○ o Escape vuelve.

La guía «Cómo pelear» del juego explica cada combinación según tu esquema.

## App para Windows (sin instalar nada)

Descarga **Arena-Live-v…-Windows-portable.exe** desde [Releases](https://github.com/PoldKent/arena-live/releases/latest) y ábrelo con doble clic, sin Node.js ni Git. Al abrir eliges **Jugar ahora** (partida directa, con amigos o como espectador) o **Hacer stream** (la cabina con TikTok LIVE y las dos capturas para OBS). **F2** vuelve a esa pantalla.

- **Se actualiza sola:** al abrir mira la última versión publicada en Releases, baja en segundo plano solo los trozos que cambiaron y, al cerrar la app o con **Actualizar ahora**, pone la nueva en el lugar de la anterior. En la carpeta queda siempre un solo archivo, **Arena Live.exe**. Comprueba el tamaño y la huella SHA-256 que da GitHub antes de usarla. Los borradores de Release no llegan a nadie.
- **Todo en su carpeta:** ajustes, partidas y la voz se guardan en **Arena Live - datos**, junto al .exe, no en AppData. Si mueves la app, mueve las dos cosas juntas.
- **Borrar todos los datos:** en la cabina, **Ajustes › Sistema**. Borra esa carpeta, lo que versiones anteriores dejaron en AppData y los modelos de voz descargados, y cierra la app. Pide un segundo clic. No borra el programa ni los datos del Creador de Narradores.
- **TikTok LIVE:** en la cabina, dentro de **Regalos y poderes**, pulsa **Conectar** en vivo. La cuenta se ve y se cambia en la pantalla de inicio (por defecto @polkent.live).
- **OBS:** agrega **Captura de ventana** y elige **[Arena Live.exe]: Arena Live**. El juego sigue corriendo aunque la ventana quede detrás.
- **F11** pantalla completa · **F5** recargar · **F2** inicio. La app guarda sus propios ajustes y calibración de OBS.
- La app no tiene firma digital de pago: si Windows SmartScreen avisa, pulsa **Más información** y **Ejecutar de todas formas**.
- Se arma con `node tools/build-desktop.mjs` (Electron, carpeta `desktop/`). GitHub Actions la arma y la abre en Windows en cada subida a `main`; si pasa las pruebas, publica sola la Release de esa versión y borra la anterior. Con `[borrador]` en el mensaje del commit queda en borrador.

## Instalar en el PC (Windows / PowerShell)

Necesitas **Node.js 20 o más nuevo** (recomendado 24) y Git.

```powershell
git clone https://github.com/PoldKent/arena-live.git
cd arena-live
npm.cmd ci
npm.cmd start
```

- **Hacer stream con conexión a TikTok LIVE:** http://127.0.0.1:4173/
- **Jugar ahora en el navegador del PC:** http://127.0.0.1:4173/mobile
- El servidor escucha **solo en 127.0.0.1**: no queda abierto a tu red ni a Internet.

Para actualizar, detén el servidor y ejecuta:

```powershell
git switch main
git pull --ff-only origin main
npm.cmd ci
npm.cmd start
```

Si Git avisa de cambios locales, consérvalos y resuelve el conflicto; **no** uses `git reset --hard`.

## Llevar el juego al celular sin conexión

```powershell
npm.cmd run build:mobile
```

Genera **`dist/Arena-Live-v1.123.0-movil.html`**, un solo archivo de unos 10 MB (casi todo es la voz del narrador). Cópialo al teléfono y ábrelo con un navegador que permita HTML local. Si solo quieres jugar, abre [Jugar ahora](https://poldkent.github.io/arena-live/mobile.html): es el mismo juego, sin generar nada. No recibe eventos reales de TikTok. [Guía del celular y sus límites](docs/MOVIL-MONOLITICO.md).

## Probar y mantener

```powershell
npm.cmd test
npx.cmd playwright install chromium
npm.cmd run test:browser
npm.cmd run test:mobile
npm.cmd run test:performance
npm.cmd run verify:release
```

Cada subida a `main` pasa por estas pruebas en Windows y Linux en [GitHub Actions](https://github.com/PoldKent/arena-live/actions), y solo si todas pasan se publica la web. Las pruebas usan eventos simulados: no reemplazan un LIVE real, un Android físico ni los FPS de tu equipo. [Cómo validar en tu equipo](docs/VALIDACION-EN-EQUIPO.md) · [Cómo se publica la web](docs/PREVIEW-WEB.md).

<details>
<summary><b>Arquitectura: una sola fuente de verdad</b></summary>

| Ruta | Responsabilidad |
| --- | --- |
| `index.html` | DOM principal, paneles, cámaras y estilos integrados |
| `engine/arena-game.js` | Simulación, IA, física, combate, entrada, reglas y flujo de partida |
| `engine/arena-core.js` | Reglas puras, vida, clasificación, resultados y RNG |
| `engine/arena-render.js` | Dibujo en pixel, culling, partículas y diagnóstico de fotogramas |
| `engine/arena-audio.js` | Sonidos sintetizados con límite de voces |
| `engine/arena-settings.js` y `engine/arena-balance-evidence.js` | Preferencias y evidencia de equilibrio |
| `bridge/` | Servidor HTTP/WebSocket local, conexión con TikTok y normalización de eventos |
| `portable/` | Adaptación offline, diseño móvil, modos, entrada táctil y Modo Juego (`mobile-path.js`: elenco, peleas y sorpresas del camino; `mobile-play.js`: menús, entrenamiento, dificultad y progreso; `mobile-roster.js`: elegir luchador, con los rostros de `mobile-faces.js`; `mobile-viewer.js`: Modo espectador, con comentarios, corazón y regalos; `mobile-options.js`: Opciones) |
| `tools/` | Construcción del HTML móvil y del sitio web |
| `styles/arena-ui.css` | Utilidades CSS ya compiladas |
| `test/` | Pruebas de Node, navegador, móvil, equilibrio y rendimiento |

El celular usa la **misma lógica de daño y física**: no se copia código de combate a `portable/`. [Auditoría técnica](docs/AUDITORIA-INTEGRAL-2026-10-29.md).

</details>

## Política de desarrollo y limpieza

- **Una sola rama de desarrollo:** `main`. La web se publica con GitHub Pages desde el código actual, sin ramas extra.
- Cambiar el código canónico en lugar de añadir parches encima; borrar solo lo que está demostrado que no se usa.
- Conservar las dos capturas OBS, la interfaz táctil, las clases, los comandos, las preferencias guardadas y el equilibrio.
- Subir juntas la versión del paquete, la interfaz y la exportación móvil en cada entrega.
- Las exportaciones retiradas y las notas viejas **se conservan en el historial Git**.
- No dar por validado TikTok con pruebas simuladas, ni Android sin probarlo en un teléfono.

## Documentos

- [Registro de cambios](CHANGELOG.md)
- [Integración con TikTok LIVE](docs/TIKTOK-LIVE-MVP.md) · [Guía para OBS y operación dual](docs/DUAL-OPERADOR-TIKTOK.md)
- [Clases y equilibrio](docs/BALANCE-CLASES-v0.5.md) · [Comandos de una letra](docs/RELEASE-0.52-LETRAS.md) · [Rangos](docs/RELEASE-0.53-RANGOS.md)
- [Cabina de escritorio](docs/RELEASE-0.47-CABINA.md) · [Diseño PC y móvil 0.40](docs/RELEASE-0.40.md) · [Controles móviles](docs/RELEASE-0.41-ESTABILIDAD.md)
- [Auditoría integral](docs/AUDITORIA-INTEGRAL-2026-10-29.md) · [Auditoría de peso y CSS](docs/CODE-WEIGHT-AUDIT-2026-10-29.md)

Los documentos `docs/RELEASE-*` son históricos: si contradicen este README, manda el código y sus pruebas.
