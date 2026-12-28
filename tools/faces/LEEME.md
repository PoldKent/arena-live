# Cómo se hicieron los rostros de «Elige tu luchador»

Son 140 retratos de 80 × 80 píxeles: 28 personajes con 5 trajes cada uno. Hay que rehacerlos si cambian los personajes, sus trajes o sus colores en `engine/arena-render.js`; `test/fighter-select.test.mjs` avisa.

Dos reglas que pidió PolKent: la referencia es siempre el monigote que pelea (casco, sombrero, peinado, accesorios y ropa de cada traje), y un retrato que sale mal se pinta de nuevo entero; no se estira, no se le pega nada encima ni se le mueve la cara.

1. **El boceto:** `doll.py` y `beastdoll.py` dibujan cada pieza del traje con los datos y los colores de `engine/arena-render.js`. `turn.py` gira ese dibujo a tres cuartos; `quarter.py` lo dibuja ya girado para cascos, criaturas y máscaras. El boceto solo guía: dice dónde va cada cosa y de qué color.
2. **La pintura:** `fresh.py` pinta cada retrato de una sola vez, en tres cuartos y mirando a la derecha como los monigotes. Recibe el boceto desenfocado, la descripción del traje sacada de los datos del juego y el rostro aprobado del personaje (`face34/`), para que sea la misma persona en sus 5 trajes.
3. **Pasar a pixel art:** `pixels.py` encuadra la pintura (todas las cabezas a la misma escala), la baja a 80 × 80 con 32 colores en manchas planas y le pone un contorno oscuro. `PICK.json` guarda qué pintura se eligió para cada traje y su encuadre.
4. **Guardar:** `sheet.py` junta los 140 en una hoja y `tools/build-faces.mjs` la mete en `portable/mobile-faces.js`.

Antes de guardar, cada retrato se mira en grande al lado de su monigote.

## Desde la v1.78.0: un rostro fijo por luchador

Los pasos de arriba pintaban cada traje desde cero y la cara cambiaba de uno a otro. Los 140 actuales se hicieron así:

1. PolKent aprobó un retrato por luchador. Ese rostro, su cuello y su pose no se vuelven a pintar ni cambian de color de piel.
2. `lock.py` pinta los otros trajes sobre ese retrato: solo cambia la zona que se le abre (ropa, pelo, casco o máscara), con un boceto debajo.
3. Cada retrato se revisa en grande, uno por uno, junto al rostro fijo y al monigote, y PolKent aprueba la clase completa.
4. `tiles.py` guarda los aprobados. `OUTFITS.json` dice cuál lleva cada luchador en cada traje.

Los 5 de Cuervo están 10 píxeles más abajo que los demás: su cabeza es más alta y el recuadro angosto del celular en vertical la cortaba.

Para corregir uno solo no hace falta pintar los demás:

```
python tiles.py out /tmp/retratos      # saca los 140 de portable/mobile-faces.js
python tiles.py in /tmp/retratos       # los junta otra vez después de cambiar uno
cd ../.. && npm run build:faces -- /tmp/arena-faces/sheet.webp
```

`PICK.json` y `sheet.py` son de los retratos anteriores (v1.74.0).

## Qué hace falta

Python con `torch`, `diffusers`, `transformers`, `opencv-python`, `onnxruntime` y `pillow`, unos 16 GB de memoria y, en la carpeta de trabajo (`ARENA_FACES_DIR`, por defecto `/tmp/arena-faces`):

- `m/`: el modelo [Lykon/dreamshaper-xl-v2-turbo](https://huggingface.co/Lykon/dreamshaper-xl-v2-turbo), variante fp16 (licencia openrail++).
- `ip/`: [h94/IP-Adapter](https://huggingface.co/h94/IP-Adapter): `sdxl_models/ip-adapter-plus-face_sdxl_vit-h.safetensors` y `models/image_encoder` (licencia Apache 2.0), para repetir un mismo rostro.
- `depth-anything/`: [depth-anything/Depth-Anything-V2-Small-hf](https://huggingface.co/depth-anything/Depth-Anything-V2-Small-hf) (Apache 2.0), para girar el dibujo.
- `isnet.onnx`: IS-Net, para quitar el fondo.
- `yunet.onnx`: YuNet de OpenCV, para encontrar ojos y boca.

Sin tarjeta gráfica cada pintura tarda de 25 a 60 segundos.

```
node tools/build-faces.mjs --cast > /tmp/arena-faces/cast.json
cd tools/faces
python fresh.py kai0:1 mara2:3,4     # personaje, traje y semillas; queda en new/kai0-1.png
python pixels.py kai mara2           # los pasa a pixeles y los muestra en v.png
python sheet.py
cd ../.. && npm run build:faces -- /tmp/arena-faces/sheet.webp
```

Los bocetos y los rostros de cada personaje solo se rehacen si cambia un traje o entra un personaje nuevo:

```
python base.py 11 && python dress.py && python oni.py && python beasts.py && python heal.py   # el primer rostro de cada uno
STRENGTH=.78 OUT=d78 python doll.py                                                           # el dibujo de frente, pintado
python turn.py && python quarter.py                                                           # el boceto en tres cuartos
```
