## Arena Live v{{VERSION}} para Windows

App portable: no se instala y no necesita Node.js ni Git. Al abrirla eliges **Jugar ahora** (una partida directa, con amigos o como espectador) o **Hacer stream** (la cabina con TikTok LIVE y las dos capturas para OBS).

### Cómo usarla

1. Descarga **Arena-Live-v{{VERSION}}-Windows-portable.exe** (abajo, en *Assets*) y guárdalo en una carpeta tuya, por ejemplo *Documentos*. Al abrirlo pasa a llamarse **Arena Live.exe**.
2. Ábrela con doble clic. Tarda unos segundos en abrir.
3. Elige **Jugar ahora** o **Hacer stream**. **F2** vuelve a esa pantalla.
4. Para el LIVE: en la cabina, dentro de **Regalos y poderes**, está la línea **TikTok LIVE**; pulsa **Conectar** cuando estés en vivo. La cuenta que se conecta se ve y se cambia en la pantalla de inicio.
5. En OBS agrega **Captura de ventana** y elige **[Arena Live.exe]: Arena Live**.

- **F11:** pantalla completa · **F5:** recargar · **F2:** pantalla de inicio.
- El juego sigue corriendo aunque la ventana quede detrás de OBS o de TikTok LIVE Studio.
- Tus ajustes, la calibración de OBS y la voz se guardan en la carpeta **Arena Live - datos**, junto a **Arena Live.exe**, y no en AppData. Lo que ya tenías se pasa solo la primera vez. Si mueves la app, mueve las dos cosas juntas; no se comparten con los que tenías en el navegador.
- **Borrar todos los datos** está en la cabina, en **Ajustes › Sistema**. Borra esa carpeta, lo que versiones anteriores dejaron en AppData y los modelos de voz descargados, y cierra la app. Pide un segundo clic y no se puede deshacer.
- Funciona en Windows 10 y 11 de 64 bits.

### Se actualiza sola

En tu carpeta queda siempre **un solo programa: Arena Live.exe**, con su carpeta de datos al lado. La primera vez que abres el que descargaste, toma ese nombre. Después, al abrir, la app mira si hay una versión más nueva publicada aquí y baja en segundo plano **solo lo que cambió**. Con **Actualizar ahora**, o al cerrarla, la versión nueva ocupa el lugar de la anterior con el mismo nombre. Las versiones viejas que hubiera en esa carpeta van a la Papelera. El archivo *.partes.json* de abajo lo usa la app: no hace falta bajarlo.

### Si Windows muestra un aviso

La app no tiene firma digital de pago, así que Windows SmartScreen puede mostrar **"Windows protegió tu PC"**. Pulsa **Más información** y luego **Ejecutar de todas formas**.

### Límites

La conexión real con TikTok solo se comprueba en un LIVE de verdad. La prueba automática de esta versión abre la app en Windows y revisa que la pantalla de inicio, la cabina con TikTok y Jugar ahora carguen.
