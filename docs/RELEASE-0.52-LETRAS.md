# Arena Live 0.52.0 · Comandos de una letra

Objetivo: que participar desde el teléfono cueste un solo toque. El "!" obliga a cambiar al teclado de símbolos, así que los comandos pasan a ser una sola letra sin "!". Solo cuenta un mensaje que sea exactamente esa letra, en mayúscula o minúscula; los comandos con "!" siguen funcionando.

| Escribe | Qué hace |
|---|---|
| cualquier comentario o un tap | Entra a la arena (igual que antes) |
| `G` `S` `T` `Z` `E` | Clase: Guerrero, Shinobi, Titán, Rayo, Espíritu |
| `P` (o `PP`, `PPP`) | Lanza el poder de tu clase |
| `R` / `A` | Bando Rojos / Azules |
| `+` | Si caíste, apoyas al luchador vivo con menos vida (de tu bando, si hay bandos) |
| `1` / `2` | Votar en el lobby (igual que antes) |

`Z` es Rayo porque `R` es el bando Rojo. Con los bandos apagados, "r" o "a" cuentan como un comentario normal.

## Validación

- `npm test`, con una prueba nueva que ejecuta el analizador real de comandos del motor: cada letra, mayúsculas, `PP`, mensajes que no deben contar ("gg", "hola", "es") y los comandos con "!".
- Las pruebas de navegador (`npm run test:browser`, `test:mobile`, `test:performance`) no se pudieron ejecutar en el entorno donde se preparó la entrega, porque no permite descargar el navegador de pruebas. Hay que ejecutarlas en el PC antes del LIVE.
- No es una sesión real de TikTok LIVE.
