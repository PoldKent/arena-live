# Arena Live 0.51.0 · Comunidad y medición

Fase 3 de la auditoría de interactividad del LIVE. Con esta entrega están hechas las 15 propuestas.

## Bandos

| Comando | Efecto |
|---|---|
| `!rojo` (`!red`, `!rouge`, `!rot`, `!vermelho`, `!rosso`, `!红`, `!赤`) | Se une a los Rojos y entra a la arena si no estaba |
| `!azul` (`!blue`, `!bleu`, `!blau`, `!blu`, `!蓝`, `!青`) | Se une a los Azules |

Sin elegir, el luchador entra al bando con menos gente. Los bandos no cambian el combate: solo suman puntos de K.O. (100), destronar (300) y victoria (500). El marcador dura toda la noche.

## Temporada

5 rondas por defecto (Ajustes › Público, de 2 a 20). La última es la gran final y duplica todos los puntos (Top y bandos). El campeón de temporada es quien más puntos sumó en ella.

## Informe del LIVE (CSV)

Se descarga desde Ajustes › Público. Cuenta lo que pasó en la arena durante la noche; el tiempo de visualización real solo lo da el panel de LIVE de TikTok. Se guarda junto al Top en `arenaLiveSessionTopV1` durante 12 horas.

## Validación

- `npm test`, `npm run test:browser` (geometría del Modo OBS idéntica), `npm run test:mobile` y `npm run test:performance` con 128 jugadores.
- Prueba nueva: bandos elegidos por chat, puntos por bando, temporada de 2 rondas con final ×2, campeón de temporada e informe.
- Pruebas en navegador sin GPU con espectadores simulados; no es una sesión real de TikTok LIVE.
