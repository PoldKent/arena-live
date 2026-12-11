# Arena Live 0.53 · Cada minuto activo cuenta

Objetivo: que cualquier espectador sienta que gana algo del juego por cada minuto que participa, sin gastar monedas.

## Qué cuenta como minuto activo

Un minuto cuenta si el espectador comenta, escribe una letra (`G`, `P`, `R`, `+`…) o da taps dentro de ese minuto. Su primera acción pone en marcha su reloj, y el primer premio llega un minuto después. Escribir más rápido no da más: cada espectador cobra como máximo un premio por minuto. Los regalos no suman minutos por sí solos. Los bots y el streamer no participan.

## Qué gana cada minuto

| Qué | Cómo funciona |
|---|---|
| Rango | Novato · Bronce 🥉 2 min · Plata 🥈 5 · Oro 🥇 10 · Leyenda 👑 20. Se guarda en el equipo para el próximo LIVE. Cada subida se anuncia en la cinta. |
| Racha 🔥 | Minutos activos seguidos. Se ve en la etiqueta desde 🔥2 y se apaga tras unos dos minutos sin participar. |
| Premio sorpresa | Escudo 🛡️ (25 de vida, 6 s), poder ⚡ +35 %, vida 💚 +10 % o foco ⭐ de cámara. Fuera de combate queda guardado para la siguiente ronda. |

Todos los premios son menores que el regalo más barato (vida +15 %, energía +30), así que los regalos siguen siendo lo más fuerte.

## Ajustes e informe

- Ajustes › Público › «Rangos, racha y premio por minuto activo» lo enciende o apaga.
- «Reiniciar la noche» borra las rachas; los rangos se mantienen.
- Columnas nuevas del CSV: `active_minutes_rewarded`, `rank_ups`, `surprise_rewards`, `viewers_with_streak_now`.

## Validación

- `npm test` en el entorno de desarrollo, incluida la prueba nueva `test/active-minutes.test.mjs` (reloj por minuto, racha, rangos, premios dentro y fuera de combate, etiqueta e idiomas).
- Las pruebas de navegador (`test:browser`, `test:mobile`) y la carga de 128 jugadores (`test:performance`) no se pudieron ejecutar en ese entorno. Hay que correrlas en el PC antes del LIVE.
- Qué mirar en el LIVE: si las subidas de rango se leen bien en 9:16, si la etiqueta con 🥈🔥5 queda demasiado larga con muchos jugadores, y si el público nota los premios.
