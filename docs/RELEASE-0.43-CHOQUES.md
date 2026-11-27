# Arena Live 0.43.0 · el especial gana el choque

Continúa en `main`, con el mismo motor para escritorio, TikTok/OBS y el móvil autónomo. Cierra la decisión de diseño pendiente desde 0.40.7 sobre el choque entre un golpe básico y un especial, y retira código que ya no se usaba.

## Regla nueva: básico contra especial

Cuando el poder de un luchador alcanza a un rival en el mismo instante (tick) en que ese rival le lanza un golpe básico, **gana el especial**:

- El especial aplica su impacto completo, igual que antes.
- El golpe básico del rival queda **anulado entero**: no hace daño, no da energía y tampoco aplica el rebote de suelo sobre terceros.
- Sobre el rival aparece `✨ ¡ESPECIAL GANA!`.

Lo que no cambia:

- Dos básicos simultáneos entre sí siguen chocando como en 0.40.7: retroceso para ambos y cero daño.
- Un básico que llega **mientras el rival carga** su poder sigue interrumpiendo la carga. La regla solo actúa cuando el especial ya se disparó.
- Los básicos de otros luchadores contra quien lanzó el poder siguen haciendo daño.
- Los efectos de apoyo del público que hacen daño especial (por ejemplo, estrellas) no cuentan como poder de luchador y no anulan básicos.

En el código, `applyDamage` registra qué lanzador alcanzó a cada rival durante `executeFighterSkill`, y `resolveMeleeAttacks` anula al final del tick los básicos dirigidos a ese lanzador. El registro se vacía en cada tick y al empezar un combate.

## Depuración

- Eliminado `tools/publish-preview-site.mjs` y el comando `publish:preview`. Publicaba en una rama `gh-pages`, el mismo origen heredado que el 30/10 tapaba la web móvil. La única publicación es el flujo de GitHub Actions (`pages-preview.yml`).
- Eliminadas tres funciones táctiles sin ninguna llamada (`arenaMobileApplyDirection`, `arenaMobileTouchTarget` y `arenaMobileTestPanel`) y cuatro selectores CSS móviles de elementos que ya no existen.
- Corregido el WebSocket simulado de la prueba de rendimiento: no tenía `close()` y Chrome lo llama al cerrar la página, por lo que la prueba fallaba aunque los 24 controles pasaran.
- Los documentos históricos se conservan, como indica `AGENTS.md`.

## Validación

- **189** pruebas Node; **130** de escritorio; **40** móviles; **24** de rendimiento y **24** en el modo sin desactivar GPU, con Chrome 153 en Linux.
- Pruebas nuevas: un especial anula el básico lanzado contra su autor en el mismo tick sin afectar a terceros, y el registro de impactos se vacía cada tick. En el juego real, un básico solo hace 13 HP y con un Kame simultáneo hace 0, mientras el Kame aplica 39 HP.
- Descarga móvil `mobile-builds/Arena-Live-v0.43.0-movil.html` regenerada desde las fuentes: 506.314 bytes.

## Equilibrio

Se jugaron las mismas 4.800 partidas con semillas idénticas en 0.42.0 sin cambios y en 0.43.0. El porcentaje de victorias por clase pasa de 0.42 a 0.43:

| Escenario | Guerrero | Shinobi | Titán | Rayo | Espíritu |
| --- | --- | --- | --- | --- | --- |
| Duelo 1v1 | 47.75 → 47.75 | 48.25 → 48.25 | 45.75 → 45.75 | 54.5 → 54.5 | 53.75 → 53.75 |
| Arena de 5 | 26.5 → 26.5 | 24 → 24 | 15 → 15 | 22 → 22 | 12.5 → 12.5 |
| Arena de 10 | 18.5 → 20 | 21 → 21 | 16.5 → 17.5 | 23 → 22 | 21 → 19.5 |
| Arena de 25 | 11.5 → 12 | 27.5 → 27.5 | 15.5 → 15 | 26.5 → 25 | 19 → 20.5 |
| Arena de 125 | 12.5 → 10.5 | 28.5 → 28.5 | 15.5 → 18.5 | 22.5 → 21.5 | 21 → 21 |

En duelos de IA el choque básico-especial no llega a cambiar ningún resultado; en arenas concurridas mueve como máximo 3 puntos. Sin tiempos agotados ni errores, con determinismo y paridad comprobados. Datos: [0.43](balance-v0.43-summary.json) y [control 0.42](balance-v0.43-control-summary.json). El panel de equilibrio del juego sigue mostrando la evidencia de [0.41](balance-v0.41-summary.json).

## Pendiente en tu equipo

Sin cambios: Android físico, la GPU del PC que emite, TikTok LIVE real y OBS siguen pendientes. Los pasos están en [Completar las pruebas en tu equipo](VALIDACION-EN-EQUIPO.md). En un LIVE real conviene mirar además que `✨ ¡ESPECIAL GANA!` aparezca cuando un comentario lanza un poder contra quien está golpeando.

## Actualizar

Detén el servidor con Ctrl+C y, dentro de tu carpeta habitual, ejecuta:

```powershell
git switch main
git pull --ff-only origin main
npm.cmd ci
npm.cmd start
```

Conserva tus cambios locales al actualizar. La app se abre en `http://127.0.0.1:4173/`.
