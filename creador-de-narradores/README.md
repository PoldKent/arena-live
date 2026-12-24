# Creador de Narradores

Dos audios tuyos y sale un narrador completo para [Arena Live](https://github.com/PoldKent/arena-live): 90 frases con tu voz, gratis y sin que tus audios salgan de tu PC.

## Usarlo

Abre **`Creador-de-Narradores.exe`**, o haz doble clic en **`Abrir Creador.cmd`** si tienes Node.js 20 o más nuevo.

1. **Graba o elige tus dos audios**, desde 8 segundos y sin música: uno casi gritando de emoción y otro alegre. Pueden ser largos: el creador usa el mejor tramo de cada uno.
2. **Pulsa «Crear mi narrador».** La primera vez baja 326 MB. Después dice cada frase, la escucha y repite hasta ocho veces las que no se entienden. En una PC de 4 núcleos tarda unos 15 minutos. Si lo cierras, sigue donde iba.
3. **Escucha** las marcadas para revisar y pide «Otra toma» si no te gustan.
4. **Pulsa «Guardar narrador».** Sale un archivo `narrador-….arenavoz`.

## Agregarlo a Arena Live

Sube ese archivo a la carpeta [`narrador/`](https://github.com/PoldKent/arena-live/tree/main/narrador) de Arena Live. Con eso queda como la voz de siempre en la web de PC y de celular, y en la siguiente app de Windows.

El archivo lleva también tus dos audios, para que la app de Windows diga nombres y chat con tu voz. Arena Live es un repositorio público, así que cualquiera podría descargarlos. Si no quieres, desmarca esa casilla antes de guardar.

Usa solo tu voz o la de alguien que te dio permiso por escrito.

## Para desarrollar

| Orden | Qué hace |
|---|---|
| `npm install` y `npm start` | Abre la página en el navegador |
| `npm test` | Pruebas, sin descargar modelos |
| `node linea.mjs "Nombre" emocion.wav normal.wav salida.arenavoz --tengo-permiso` | Crea un narrador sin abrir la página |
| `npm run exe` | Arma el .exe de Windows |

- `frases.json` son las frases en español de Arena Live (`ARENA_PACK_LINES`). Si cambian allá, se copian aquí; Arena Live rechaza un narrador al que le falten.
- `voz-inventada/` crea voces desde una descripción, sin copiar a nadie, con Voicebox y Qwen3-TTS. Así se hizo la voz original de Don Ulo. Solo funciona en Windows y baja varios GB.

Voz: [Pocket TTS](https://github.com/kyutai-labs/pocket-tts) de Kyutai (CC BY 4.0), [versión en español](https://huggingface.co/alejandrocordon/hushfox-pocket-tts-es). Oído: Whisper base (MIT). Los dos corren con [sherpa-onnx](https://github.com/k2-fsa/sherpa-onnx) (Apache-2.0). MP3: lamejs (LGPL-3.0).
