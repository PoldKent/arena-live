# Arena Live 0.44.0 · auditoría completa de la interfaz

Revisé la interfaz entera en un navegador real: escritorio (1920×1080, 1366×768 y 1280×720), el panel de cada ajuste, el Centro de pruebas, el menú Vista y el de Pantalla, el combate en Duelo, Smash y Arena, la pausa, el Modo Stream y las dos capturas para OBS. En el teléfono, la versión `/mobile` a 390×844, 360×640 y 844×390. En cada estado se comprobaron:

- errores de consola y de página;
- botones tapados, fuera de pantalla o con el texto cortado;
- controles sin nombre accesible;
- textos con `undefined` o `NaN`;
- los ocho idiomas.

No apareció ningún error de JavaScript. Los fallos estaban en los textos traducidos y en algunos tamaños de pantalla.

## Idiomas: textos mezclados

En inglés, francés, alemán, chino, japonés, portugués e italiano, muchos textos salían mitad en español. Por ejemplo, la tarjeta de inicio de la captura decía «¡ESTÁS A UN message DE PELEAR!». El traductor tenía tres defectos:

- **Traducía palabra por palabra** cuando una frase no estaba en la tabla.
- **Cambiaba palabras dentro de otras palabras:** "golpe" dentro de "golpear" se convertía en «Attackar».
- **Perdía las mayúsculas:** «Start fight» salía como «start fight».

Arreglado:

- Las frases solo coinciden con palabras completas y mantienen las mayúsculas originales.
- **292 frases nuevas** completas en los ocho idiomas, entre ellas:
  - la llamada a la audiencia y la tarjeta de inicio de las dos capturas;
  - la victoria y los avisos de K.O.;
  - el Centro de pruebas, el panel TikTok LIVE y el chat;
  - los ajustes de partida, combate, pantalla y audio;
  - los paneles, la calibración OBS y toda la versión móvil.
- En los demás idiomas, «¡DALE TAP TAP PARA UNIRTE!» pasa a «👉 TAP TAP TO JOIN!» y sus equivalentes.
- **El Centro de pruebas** quedaba siempre en español: estaba marcado para no traducirse.
- **Varios textos que el código escribía después del cambio de idioma** ya salen traducidos: Auto-Audiencia, el menú y los botones del teléfono, el título del TikTok en la barra, la cabecera del operador y el texto de los paneles vacíos.
- **La lista «Origen de ataques especiales»** mostraba el texto «undefined» al pasar el mouse.
- **La guía de teclado** tenía su nombre accesible en inglés también en la interfaz en español.

## Diseño

- **Pestañas de Ajustes:** en la columna estrecha del Modo Stream, las ocho pestañas cortaban el texto («Combat», «Audienc»…). En italiano, «Combattimento» no entraba ni con el panel ancho. Ahora se acomodan en tantas columnas como entren.
- **Vistas previas pequeñas:** con Ajustes abierto o en Vista dual en pantallas de 1280–1366 px, los textos de las capturas tenían un tamaño mínimo fijo y se salían de la tarjeta encima del juego. Ahora se achican junto con la tarjeta cuando es más pequeña que en Modo Stream. Las capturas de OBS a tamaño normal se ven igual que antes.
- **Miniatura 9:16 de menos de 200 px:** oculta el registro de K.O. y las etiquetas del HUD para que el juego siga a la vista.
- **Ajustes en el teléfono:** la palanca y los botones ⚔ ⚡ ↑ quedaban encima del panel de ajustes. Ahora se ocultan mientras los ajustes están abiertos.

## Pruebas

- **193** pruebas Node, con 4 nuevas en `test/i18n-audit.test.mjs`:
  - coincidencia por palabra completa y mayúsculas;
  - tabla completa en 8 idiomas y sin restos de español;
  - textos de las capturas;
  - arreglos de diseño.
- **130** pruebas de navegador de escritorio, **40** móviles y **18** controles de carga con 128 luchadores, tanto en modo normal como en modo GPU.
- Después de los arreglos, la revisión de textos en inglés no encuentra español en pantalla. Algunas palabras iguales en ambos idiomas, como «rival» o «panel», son correctas.
- Las pruebas móviles de pantalla completa fallaban de forma intermitente en Chrome sin interfaz, también con la versión 0.43 sin cambios. Ahora esperan el cuadro de animación en el que el juego reubica el cajón y los botones, y repiten la recarga si un paso del historial la interrumpe. Con esto pasaron tres veces seguidas.

## Pendiente en tu equipo

Sigue igual: Android físico, la GPU del PC que emite, TikTok LIVE real y OBS ([pasos](VALIDACION-EN-EQUIPO.md)). Además, en un idioma distinto del español, conviene revisar una vez la tarjeta de inicio y la de victoria en la captura de OBS.
