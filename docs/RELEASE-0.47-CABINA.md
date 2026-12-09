# Arena Live 0.47.0 · Cabina

Fecha: 09/12/2026. Rama: `main`. Decisiones y fases: [REDISENO-CABINA.md](REDISENO-CABINA.md).

## Qué cambia (escritorio, fuera del Modo OBS)
| Zona | Antes | Ahora |
|---|---|---|
| Barra | 15 botones redondos sin nombre, estadísticas, Auto-Escala | Ronda (¡A pelear! en el lobby; Revancha y Al lobby en combate), Prota + clase, Pausa, Ajustes, Sonido, TikTok y **MODO OBS**. Bajo 1680 px los secundarios quedan solo con icono (nombre al pasar el ratón) |
| Paneles | Chat a la izquierda, centro de pruebas y siete paneles a la derecha, acoplables y flotantes | Columna de iconos **Partida · Chat · Pruebas · TikTok** que abre un panel a la vez; pulsar el activo lo pliega |
| Pruebas | Aparecía en la barra, en el centro de pruebas y como lista de paneles | Un solo centro con Poderes, Público, Entrar y K.O., Arenas y Bots |
| Vista previa | Solo 16:9 al abrir; Vista y Una vista en la barra | Las dos vistas juntas; selector «Ambas / 16:9 / 9:16» y pantalla completa de una vista encima del escenario |
| Ajustes | 8 pestañas y cada una con su desplegable | Una página con índice fijo; todo abierto; el índice sigue la sección visible |
| Iconos | Emojis y símbolos que Windows mostraba mal | Iconos de línea propios (SVG dentro de la app, basados en Lucide, licencia ISC) |

Se conservan las funciones: los botones nuevos llaman a las mismas funciones (empezar, revancha, lobby, partida nueva, reglas de entrada, Prota, pruebas, TikTok, Ajustes). El acoplado y arrastre de paneles se retira a favor de la columna.

## Modo OBS
Sin cambios. `test/obs-geometry-browser.mjs` compara las capturas en Stream con 0.44 en 1280×720, 1366×768, 1536×864, 1600×900, 1920×1080 y 2560×1440, comprueba que se entra en pantalla doble y que nada tapa las capturas. Los estados de preparación tienen fixture nuevo (`ARENA_UPDATE_OBS_GEOMETRY=prep`, que falla si el Modo OBS se moviera).

## Validación
- `npm test`: 193/193.
- `npm run test:browser` (87 comprobaciones del operador reescritas para la Cabina), `npm run test:mobile`: correctos.
- `npm run test:performance` (128 luchadores, simulación sin GPU): dibujo medio 36 / 54 / 70 ms con 32 / 64 / 128.
- Ocho idiomas sin textos en español fuera del español.

Pendiente en el equipo del operador: revisar la Cabina en su pantalla y confirmar el Modo OBS en OBS.
