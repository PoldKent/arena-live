# Creador de Narradores

Un audio tuyo y sale un narrador completo para [Arena Live](https://github.com/PoldKent/arena-live): 290 frases con tu voz, gratis y sin que tu audio salga de tu PC.

## Usarlo

Abre **`Creador-de-Narradores-v3.1.0.exe`**, o haz doble clic en **`Abrir Creador.cmd`** si tienes Node.js 20 o más nuevo.

1. **Graba o elige tu audio**, de 12 a 15 segundos y sin música, con el mismo ánimo de principio a fin: animado, sin llegar a gritar. Todas las frases copian esa voz. Si es más largo, el creador usa su mejor tramo de 15 segundos.
2. **Pulsa «Crear mi narrador».** La primera vez baja 2,9 GB (necesitas 3,5 GB libres). Después dice cada frase, la escucha y repite hasta ocho veces las que no se entienden. Usa tu tarjeta gráfica si tiene 4 GB libres; si no, el procesador, que tarda bastante más. Si lo cierras, sigue donde iba.
3. **Revisa.** Escucha las frases y marca cada una con **«Se queda»** o **«Cambiar»**; se guarda solo. Luego «Hacer otra vez las marcadas» rehace solo esas, y las tomas nuevas vuelven a «Por revisar».
4. **Pulsa «Guardar narrador».** Sale un archivo `narrador-….arenavoz`.

Todo lo que guarda queda en la carpeta `Creador de Narradores - datos`, junto al .exe. Si mueves el programa, mueve las dos cosas juntas.

Para no dejar rastro, el botón **«Borrar todos los datos»**, al final de la página, borra esa carpeta, lo que versiones anteriores dejaron en AppData y los modelos descargados. Se confirma con un segundo clic. No borra el programa ni los `.arenavoz` que ya guardaste.

## Agregarlo a Arena Live

Sube ese archivo a la carpeta [`narrador/`](https://github.com/PoldKent/arena-live/tree/main/narrador) de Arena Live. Con eso queda como la voz de siempre en la web de PC y de celular, y en la siguiente app de Windows.

El archivo lleva también tu audio, para que la app de Windows diga nombres y chat con tu voz. Arena Live es un repositorio público, así que cualquiera podría descargarlo. Si no quieres, desmarca esa casilla antes de guardar.

Usa solo tu voz o la de alguien que te dio permiso por escrito.

## Para desarrollar

| Orden | Qué hace |
|---|---|
| `npm install` y `npm start` | Abre la página en el navegador |
| `npm run motor` | Baja el motor de voz para Windows a la carpeta `motor/` |
| `npm test` | Pruebas, sin descargar modelos |
| `node linea.mjs "Nombre" audio.wav salida.arenavoz --tengo-permiso` | Crea un narrador sin abrir la página |
| `npm run exe` | Arma el .exe de Windows |

- `frases.json` es la lista que Arena Live exige a un narrador nuevo. En `derriba`, `cae`, `quedan`, `gana` y `streak` cada coma es una pausa: el Creador guarda en qué segundo está (`cortes`) y el juego separa ahí la frase para unir un nombre con lo que pasa en otra. Al cambiarlas, cada personaje debe seguir saliendo al menos dos veces al principio, una con «a» y una con «y», y cada traje una vez en medio y otra al final. Los trajes deben decirse igual que en `ARENA_LOOK_SAID` de engine/arena-game.js. `poder` lleva los 28 ultras en el orden de los personajes.
- `voz-inventada/` crea voces desde una descripción, sin copiar a nadie, con Voicebox y Qwen3-TTS. Así se hizo la voz original de Don Ulo. Solo funciona en Windows y baja varios GB.

Voz: [Qwen3-TTS](https://github.com/QwenLM/Qwen3-TTS) 1.7B de Alibaba (Apache-2.0), con [audio.cpp](https://github.com/0xShug0/audio.cpp) (Apache-2.0). Oído: Whisper base (MIT). Corre con [sherpa-onnx](https://github.com/k2-fsa/sherpa-onnx) (Apache-2.0). MP3: lamejs (LGPL-3.0).
