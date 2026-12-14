<p align="center">
  <img src=".github/readme/banner.svg" alt="Arena Live: combate en pixel para TikTok LIVE, OBS y celular" width="100%">
</p>

<p align="center">
  <a href="https://poldkent.github.io/arena-live/mobile.html"><img src=".github/readme/jugar-ahora.svg" alt="Jugar ahora en el celular" height="44"></a>
  &nbsp;
  <a href="https://poldkent.github.io/arena-live/desktop/"><img src=".github/readme/hacer-stream.svg" alt="Hacer stream en la PC" height="44"></a>
</p>

<p align="center">
  <b>v0.94.0</b> · Enlace único que reconoce tu equipo: <a href="https://poldkent.github.io/arena-live/">poldkent.github.io/arena-live</a>
</p>

---

# Arena Live · v0.94.0

**Arena Live es un juego de combate en pixel con dos formas de jugar: en la PC haces stream y el público de tu TikTok LIVE entra a pelear con comandos de chat, taps y regalos; en el celular juegas ahora, como cualquier juego.** Las dos usan el mismo motor y la misma física.

| | Hacer stream (PC) | Jugar ahora (celular) |
| --- | --- | --- |
| **Abrir en la web** | [Abrir la cabina](https://poldkent.github.io/arena-live/desktop/) | [Jugar ahora](https://poldkent.github.io/arena-live/mobile.html) |
| **Qué es** | Cabina del streamer con dos capturas para OBS: **16:9** y **9:16** | Juego directo: inicio, luchadores, trajes, opciones, pausa y revancha |
| **TikTok LIVE** | Sí, con el servidor local (`npm.cmd start`) | No. El **Modo espectador**, en Opciones, simula un LIVE para practicar: ves el chat y lanzas los comandos con botones |
| **Sin conexión** | Vista previa en la web | Un solo archivo HTML que funciona offline |

> La web es una vista previa: no se conecta a TikTok. Para transmitir en vivo, instala el juego en tu PC como se explica abajo.

## Cómo se juega en el LIVE

Quien comenta entra a la arena. Basta una letra, sin "!":

| Comando | Qué hace |
| --- | --- |
| `G` `S` `T` `Z` `E` | Elige clase: guerrero, shinobi, titán, rayo o espíritu |
| `P` | Lanza tu poder |
| `R` / `A` | Te une a los Rojos o a los Azules |
| `+` | Apoya desde fuera cuando te han derribado |

Los comandos con "!" también sirven: `!jugar`, `!guerrero` / `!onda`, `!shinobi` / `!esfera`, `!titan` / `!coloso`, `!rayo` / `!trueno` y `!espiritu` / `!enred`. Los taps llenan una barra colectiva que hace llover poderes.

Los regalos dan un poder según su valor y visten a quien los manda con un traje por el resto de la noche. Un regalo más grande sube de traje y uno más chico nunca lo quita.

| Regalo | Monedas | Poder | Traje |
| --- | --- | --- | --- |
| **Chispa** | menos de 10 | Golpe más fuerte | 1 |
| **Poder** | 10 a 99 | Especial al instante | 2 |
| **Furia** | 100 a 999 | Vida, escudo y furia | 3 |
| **Leyenda** | 1.000 o más | Lluvia de meteoros | 4 |

Cada minuto activo da un premio sorpresa y sube de rango (Novato, Bronce, Plata, Oro y Leyenda), y el rango elige cuál de los 4 luchadores de la clase te toca. Cada noche hay Top, temporada de 5 rondas y campeón con corona.

## Qué trae

- **Combate:** hasta 128 luchadores, cinco clases con golpes y poderes, golpe en 8 direcciones y caída al abismo.
- **Movimientos por modo:** en Smash y 1v1, escudo, esquiva, contra y remate cargado; en todos los modos, combo de 8 golpes (el rival queda aturdido y el octavo lo lanza) y el golpe cargado aguanta 3 golpes; en 1v1, súper; en isométrico, embestida, bolos y eventos de arena. Con menos vida sales volando más lejos. La guía «Cómo pelear» del juego explica cada combinación.
- **Modos y cámara:** con 9 o más vivos, arena isométrica; de 8 a 3, Smash, con una cámara que se acerca cuando pelean juntos y se aleja para no perder a quien sale volando (en el celular y en la captura vertical; la 16:9 del stream queda fija); con 2, duelo con cámara cercana de juego de pelea. Al cambiar de modo, cada luchador empieza del lado en que estaba.
- **20 luchadores:** 4 por clase, cada uno con su aspecto clásico y 4 trajes que cambian ropa y accesorios: 80 trajes en total.
- **Reglas:** duelo 1v1, reingreso libre, por vidas o por tiempo, con podio y revancha.
- **Estilo propio:** todo en pixel con paleta de piedra, oro y fuego: luchadores, golpes, especiales, escenarios con paisaje e isla de piedra, menús y letras. Sonido y música sintetizados en el juego, sin archivos de audio: golpes con cuerpo y una canción original en C♯ menor a 150 BPM con piano, coro, flauta y marcha, al estilo de las consolas de 32 bits.
- **Jugar ahora en el celular:** pantalla de inicio, elección de luchador y traje, stick con botones o control táctil, pausa y resultado con revancha.
- **Emisión:** dos capturas sincronizadas de la misma pelea, 1920×1080 y 1080×1920, más el Modo OBS.
- **8 idiomas:** español, inglés, francés, alemán, chino, japonés, portugués e italiano.

Lo nuevo de cada versión está en el [registro de cambios](CHANGELOG.md).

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

Genera **`dist/Arena-Live-v0.94.0-movil.html`**, un solo archivo de menos de 850.000 bytes. Cópialo al teléfono y ábrelo con un navegador que permita HTML local. También hay una copia lista en [`mobile-builds/`](mobile-builds/). No recibe eventos reales de TikTok. [Guía del celular y sus límites](docs/MOVIL-MONOLITICO.md).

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
| `portable/` | Adaptación offline, diseño móvil, modos y entrada táctil |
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
