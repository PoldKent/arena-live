# Arena Live 0.48.0 · Golpes en diagonal

## Qué cambia

| Golpe | Teclado | Móvil | Efecto |
|---|---|---|---|
| Adelante | E | deslizar a un lado | empuje horizontal (igual que antes) |
| Arriba / abajo | W o S + E | deslizar arriba/abajo | igual que antes (abajo puede rebotar en el suelo) |
| Diagonal arriba | W + A/D + E | deslizar o joystick en diagonal arriba | lanza arriba y hacia fuera |
| Diagonal abajo | S + A/D + E | deslizar o joystick en diagonal abajo | clava abajo y hacia fuera; en el suelo, arrastre corto |

- Las diagonales golpean en un carril de 45° hacia el lado al que mira el luchador. Con teclado, A o D giran al luchador antes del golpe.
- Los sectores de dirección del móvil son de 45° (22,5° a cada lado de cada eje).
- Los bots eligen diagonal cuando el rival está en ese carril del lado al que miran (solo modos de plataforma).
- El especial conserva tres direcciones; una diagonal se trata como arriba o abajo.

## Validación

- `npm test`, `npm run test:browser` (incluye la geometría del Modo OBS), `npm run test:mobile` (prueba nueva de las 4 diagonales: daño, dirección del lanzamiento, fallo si mira al otro lado y sectores de 45°) y `npm run test:performance` con 128 jugadores.
- Son pruebas en un navegador sin GPU, no una sesión real de TikTok LIVE ni el FPS de tu equipo.
