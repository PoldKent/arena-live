# Arena Live 0.49.0 · El público se ve en el LIVE

Fase 1 de la auditoría de interactividad del LIVE. Objetivo: que cada espectador se vea, sepa qué hizo su acción y tenga menos espera entre rondas.

## Qué cambia en pantalla

| Acción en TikTok | Qué ve el público |
|---|---|
| Comentario o comando | Su luchador brilla y su nombre se agranda 2 s |
| Tap | Brillo corto sobre su luchador |
| Seguir, compartir, suscribirse | Brillo 3 s, aviso en la cinta y, en 9:16, la cámara lo enfoca |
| Regalo | Nivel según monedas × cantidad, aviso con nombre del regalo y del que regala, foco de cámara |
| Entrar a la sala | Saludo en la cinta (como mucho uno cada 6 s y solo si hay hueco) |
| Comando de poder que falla | Motivo sobre su luchador |

## Niveles de regalo

| Valor total (monedas × cantidad) | Nivel | Efecto |
|---|---|---|
| 1 a 9 | Chispa | +15 % de vida, +30 de energía y golpes con más empuje 10 s |
| 10 a 99 | Poder | Energía llena, escudo de 40 y su especial al instante |
| 100 a 999 | Furia | Vida y energía llenas, escudo de 55 y modo furia (el efecto de antes) |
| 1000 o más | Leyenda | Furia y meteoros sobre hasta 12 rivales a 300 px |

## Ajustes nuevos (Ajustes › Público › Público en pantalla)

Cinta de avisos, resaltar a quien interactúa, cámara vertical que enfoca regalos y compartidos, saludo de entrada, segundos del lobby (12) y de la pantalla de campeón (10). Se guardan en `arenaLiveEngageV1`.

## Validación

- `npm test`, `npm run test:browser` (geometría del Modo OBS idéntica), `npm run test:mobile` y `npm run test:performance` con 128 jugadores.
- Prueba nueva en el navegador: niveles de regalo, cinta con prioridad, foco de cámara, saludo, respuesta a comandos, franja por fase y botones fuera de la captura.
- Son pruebas en un navegador sin GPU y con audiencia simulada, no una sesión real de TikTok LIVE. El valor de los regalos depende de que TikTok envíe las monedas en el evento; si no llegan, el regalo da Furia como antes.
