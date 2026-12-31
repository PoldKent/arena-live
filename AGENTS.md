# Trabajo en Arena Live

- La entrega y el desarrollo continúan en `main`. No crear ramas, worktrees ni instalaciones separadas salvo petición explícita del usuario.
- Mantener una única versión con TikTok y equilibrio integrados, iniciada con `npm.cmd start` en el puerto 4173 por defecto.
- En cambios del juego, actualizar conjuntamente versión visible, API, servidor y paquete. Conservar los documentos que enlazan el README, el CHANGELOG, el código o las pruebas; las notas viejas que nada usa quedan en el historial de git.
- Preservar ambas capturas sincronizadas, calibración OBS, claves de almacenamiento, paneles, controles y funciones existentes.
- Sin parches: una corrección se hace en la función principal. Ningún archivo reemplaza funciones de otro ni del navegador; lo que el Modo Juego cambia de la pelea se responde con `arenaLinkUp` (ver `arenaLink` en `engine/arena-game.js`). Lo vigila `test/no-patches.test.mjs`.
- Validar con `npm test` y las pruebas de navegador; ejecutar carga con 128 jugadores cuando cambien combate, física o dibujo. Diferenciar simulaciones de una conexión LIVE real y de los FPS del equipo del usuario.
- Actualizar `main` sin forzar el historial y con comprobación de su referencia actual. Conservar cambios locales y el `package-lock.json` no rastreado del usuario al preparar actualizaciones.
- Una subida a `main` que pase las pruebas publica sola su versión en Releases y borra las anteriores: subir solo lo que el usuario ya aprobó. Si quiere verlo antes en la app, poner `[borrador]` en el mensaje del commit.
