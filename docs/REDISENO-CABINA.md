# Rediseño «Cabina» (0.47.x)

Decisiones del operador (09/12/2026):
- Distribución **Cabina**: barra superior corta; columna de iconos a la izquierda que abre **un panel a la vez**; las dos vistas (16:9 y 9:16) visibles juntas en el centro.
- Siempre a un clic durante el directo: **mover a mi luchador (Prota)**, **leer y probar el chat**, **iniciar o reiniciar ronda**.
- Iconos de línea propios (SVG dentro de la app), con texto al lado. Sin emojis en los controles; los emojis quedan solo como contenido del juego dentro de las capturas.
- Ajustes en **una página con índice**, todo visible al bajar, sin desplegables.
- Tono de textos: arcade corto y directo.

Regla fija: **el Modo OBS no cambia** (aspecto de las capturas, posición, formato 9:16 y ajuste fino). `test/obs-geometry-browser.mjs` compara el estado Stream con 0.44 en seis resoluciones; los estados de preparación tienen su propio fixture y pueden cambiar con este rediseño.

## Arquitectura nueva (escritorio ≥ 768 px, preparación)
| Zona | Contenido |
|---|---|
| Barra | Marca · estado de la ronda (lobby/combate/pausa) · contadores (activos, toques/s, likes) · **Ronda** (¡A pelear! / Revancha / Lobby según estado) · **Prota** · Pausa · Ajustes · Sonido · **MODO OBS** |
| Riel (56 px) | Partida · Chat · Pruebas · TikTok LIVE |
| Panel (≈ 340 px) | El panel del riel elegido. Pruebas tiene sub-pestañas: Poderes · Público · Jugadores · Arenas · Bots |
| Escenario | Selector «Ambas / 16:9 / 9:16» y botones de pantalla completa de una vista, encima de las dos vistas |

Se eliminan duplicados: menú Pruebas de la barra, centro de pruebas del panel derecho, menú Chat, menús Vista y Una vista de la barra (pasan al escenario). El acoplado/arrastre de paneles se sustituye por el riel.

## Fases
1. Iconos SVG + barra + riel + panel único + escenario con dos vistas.
2. Ajustes en una página con índice.
3. Limpieza de cada panel: alineación, rejillas, iconos, textos.
4. Móvil coherente con los iconos y textos.
5. Validación completa (unidad, navegador, móvil, 128 jugadores, idiomas), documentos y publicación.
