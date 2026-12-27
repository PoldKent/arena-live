# Cómo se hicieron los rostros de «Elige tu luchador»

Son 140 retratos de 80 × 80 píxeles: 28 personajes con 5 trajes cada uno. Hay que rehacerlos si cambian los personajes, sus trajes o sus colores en `engine/arena-render.js`; `test/fighter-select.test.mjs` avisa.

1. **Pintar:** un modelo de imágenes abierto pinta el rostro de cada personaje (`base.py`) y después sus cinco trajes alrededor del mismo rostro (`dress.py`). Onimaru, Leo, Roca y dos trajes de Cuervo salen de una sola pintura en varios colores (`oni.py`, `beasts.py`), y Raíz cambia solo el color de su capucha.
2. **Corregir:** `heal.py` endereza la cabeza, agranda la cara hasta la proporción de su cabeza, borra los bordes duplicados y pone en los cinco trajes el mismo rostro de cejas a mentón.
3. **Igualar:** `pixels.py` pone todas las cabezas a la misma escala, con los dos ojos en la misma fila. Los humanos se miden solos; los animales y criaturas, con `heads.json`.
4. **Pasar a pixel art:** cada retrato queda en 80 × 80 con unos 17 colores, contorno oscuro y los ojos dibujados píxel a píxel. `mask.py` dibuja la máscara de zorro de Kitsu.
5. **Guardar:** `sheet.py` junta los 140 en una hoja y `tools/build-faces.mjs` la mete en `portable/mobile-faces.js`.

## Qué hace falta

Python con `torch`, `diffusers`, `transformers`, `opencv-python`, `onnxruntime` y `pillow`, unos 16 GB de memoria y, en la carpeta de trabajo (`ARENA_FACES_DIR`, por defecto `/tmp/arena-faces`):

- `m/`: el modelo [Lykon/dreamshaper-xl-v2-turbo](https://huggingface.co/Lykon/dreamshaper-xl-v2-turbo), variante fp16 (licencia openrail++).
- `isnet.onnx`: IS-Net, para quitar el fondo.
- `yunet.onnx`: YuNet de OpenCV, para encontrar ojos y boca.

Sin tarjeta gráfica cada pintura tarda de 25 a 75 segundos.

```
node tools/build-faces.mjs --cast > /tmp/arena-faces/cast.json
cd tools/faces
python base.py 11        # el número es la semilla; las elegidas están en paths.py (PICK)
python dress.py          # o solo algunos: python dress.py kai mara2
python oni.py
python beasts.py         # usa base/leo-31.png, base/roca-32.png y base/cuervo-0.png: una pintura buena de cada uno
python heal.py
python pixels.py kai0 kitsu0   # muestra en v.png
python sheet.py
cd ../.. && npm run build:faces -- /tmp/arena-faces/sheet.webp
```

`dress.py` no repite lo ya pintado: para rehacer un retrato, borra sus imágenes de `look/` y `heal/` y cambia su semilla en `SEED`.
