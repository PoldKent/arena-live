# Conectar Arena Live con tu TikTok LIVE

El juego recibe los eventos de tu LIVE por un puente que corre en tu propia PC. Funciona igual desde la app de Windows y desde Node.js. La página web no se conecta a TikTok: es una vista previa.

## Conectar

1. Abre Arena Live en la PC:
   - **App de Windows:** elige **Hacer stream**.
   - **Node.js:** `npm.cmd start` y abre http://127.0.0.1:4173/ en Chrome o Edge.
2. Inicia tu LIVE en TikTok LIVE Studio.
3. En la cabina, abre el panel **TikTok** y pulsa **Conectar LIVE**. Solo dice **LIVE conectado** cuando TikTok lo confirma.
4. Desde otra cuenta, comenta en el LIVE y comprueba que esa persona entra a la arena.

La cuenta es `@polkent.live`. En la app se cambia en la pantalla de inicio; con Node.js, con `TIKTOK_USERNAME` en un archivo `.env` (mira `.env.example`).

## Qué llega al juego

| En TikTok | En el juego |
| --- | --- |
| Comentario | Entra a la arena, comandos, voto del lobby y burbuja de texto |
| Taps | Entra a la arena, más empuje y suma a la barra colectiva |
| Seguir, compartir, suscribirse | Energía, vida o escudo, con aviso en pantalla |
| Regalo | Poder según monedas × cantidad. Una racha cuenta una sola vez, al terminar |
| Entrar a la sala | Saludo en la cinta de avisos; no crea un luchador |

Los comandos y el valor de los regalos están en el [README](../README.md).

## Probar sin estar en vivo

El panel TikTok tiene botones para enviar un comentario, taps, compartir, seguir, regalo y suscripción de prueba. Comprueban el recorrido dentro de tu PC, no la conexión real con TikTok.

## Si algo falla

- **No conecta:** revisa que el LIVE ya haya empezado y que la cuenta sea la correcta. El panel muestra el motivo.
- **Conecta pero no pasa nada:** solo una ventana recibe los eventos. Cierra las otras o pulsa **Usar esta partida** en la que quieras usar.
- **Un regalo da siempre Furia:** TikTok no envió su valor en monedas.
- **Se corta:** el juego reintenta solo. También puedes desconectar y conectar a mano.

## Seguridad y límites

- El servidor escucha **solo en 127.0.0.1**: nadie de tu red ni de Internet puede usarlo.
- No pide contraseña, sesión ni cookies de TikTok. Nunca se conecta solo al abrir.
- No guarda registros de comentarios. El juego recuerda en tu PC el nombre y la clase de quienes jugaron.
- `tiktok-live-connector` **no es oficial**: un cambio de TikTok puede dejarlo sin funcionar. Su licencia es AGPL-3.0; revísala antes de distribuir el juego con fines comerciales.
