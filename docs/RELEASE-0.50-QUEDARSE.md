# Arena Live 0.50.0 · Razones para quedarse

Fase 2 de la auditoría de interactividad del LIVE. Objetivo: que valga la pena quedarse a la ronda siguiente.

## Puntos del Top de la noche

| Acción | Puntos |
|---|---|
| Jugar una ronda | 20 |
| K.O. | 100 |
| Destronar al campeón | +300 (además del K.O.) |
| Ganar la ronda | 500 |
| `!apoyo @nombre` | 10 |

Solo cuentan espectadores reales (los bots 🤖 no). Se guarda en `arenaLiveSessionTopV1` durante 12 horas.

## Barra de taps colectiva

Meta inicial de 300 taps (Ajustes › Público). Al llenarse en combate: energía llena para todos, rayos sobre el campeón o el que más K.O. lleva (le quitan 12 % de vida, nunca lo eliminan) y la meta sube 25 %. Si se llena en el lobby, se dispara al empezar el combate.

## Votación del lobby

El lobby propone 2 modificadores y el chat vota con `1` o `2` (vale el último voto de cada persona). Sin votos, la ronda es normal.

| Modificador | Efecto durante la ronda |
|---|---|
| ⚡ Poderes a tope | Energía ×2.2 y todos empiezan con 60 |
| 🌪 Empujones ×1.5 | Más empuje en los golpes |
| 💥 Golpes +60 % | Más daño |
| 💨 Turbo | Movimiento ×1.35 |

## Validación

- `npm test`, `npm run test:browser` (geometría del Modo OBS idéntica), `npm run test:mobile` y `npm run test:performance` con 128 jugadores.
- Prueba nueva: votación y modificador, Top, corona con bonus, barra con evento, `!apoyo` con espera de 8 s y guardado.
- Pruebas en navegador sin GPU con espectadores simulados; no es una sesión real de TikTok LIVE.
