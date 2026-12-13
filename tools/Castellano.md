# Animal Crossing en castellano para New 3DS

[ac-es.cjs](ac-es.cjs) crea una imagen experimental a partir de dos copias propias. Se ejecuta directamente sobre la ISO estadounidense original GAFE01 revisión 0 y la edición europea multilingüe con los contenedores PAL50 inglés y español. No apliques antes el parche del tren.

## Preparación

Instala Node.js 20 o posterior y localiza DolphinTool en la carpeta de Dolphin. Reserva espacio para la nueva ISO de 1,46 GB y la extracción temporal. Usa rutas fuera del repositorio para las imágenes y partidas.

Ejemplo en PowerShell desde la raíz del proyecto. Cambia las rutas por las tuyas y elige un nombre de salida que no exista.

```powershell
node .\tools\ac-es.cjs "D:\Dolphin\DolphinTool.exe" "D:\AC\USA.iso" "D:\AC\Europa.rvz" "D:\AC\game.iso"
```

Puedes añadir al final del comando cualquiera de estas opciones.

- `--check` simula la conversión sin escribir la ISO.
- `--ids` lista los índices conservados de la edición USA por motivo.
- `--female` selecciona la segunda variante de género del jugador en las instrucciones PAL compatibles. La selección por defecto es la primera (masculina). Es fija para toda la imagen.

Espera a que aparezca **Verified** al generar la copia. El programa comprueba los datos escritos. Si falla, descarta la salida incompleta y revisa el error antes de probar otra vez.

En una SD de prueba deja la nueva imagen como `/3ds/ac3ds/game.iso` y abre `ac3ds.3dsx` desde el Homebrew Launcher. Usa una partida aparte y conserva una copia de seguridad. En Azahar la ruta comienza en la raíz de la SD virtual. El aviso de falta de DSP se puede pasar con A para probar sin sonido.

## Alcance de las pruebas con las copias de referencia

| Recurso | Resultado en la ISO |
| --- | ---: |
| Mensajes procesados con éxito | 13.616 de 16.273 |
| Mensajes con bytes distintos | 13.482 |
| Mensajes del tren incluidos | 33 de 33 |
| Respuestas modificadas | 598 de 607 |
| Cadenas auxiliares modificadas, incluidos nombres y calendario | 1.289 |
| Nombres modificados en la tabla de vecinos | 210 |
| Entradas modificadas en las 18 tablas de objetos y muebles | 2.280 |

Se conservan 2.539 entradas reservadas o muy cortas de USA, 115 sin suficiente contenido PAL y 3 con diferencias en variables (5339, 10306 y 16024). Las cifras cuentan entradas de los archivos, no porcentaje de juego traducido.

De los 236 nombres de vecinos, 210 cambian y 26 coinciden entre ediciones. La tabla final se ha comparado byte a byte con la española. Se han recuperado 142 saludos de otros bloques PAL y se han adaptado a mano 25 mensajes, incluido un menú con cinco respuestas. Se admiten repeticiones distintas y algunas omisiones de nombres. Falta comprobar el resultado en partida.

El conversor compara las ediciones inglesas, adapta los códigos de control y comprueba saltos, eventos y variables seleccionados. Mantiene los identificadores de respuesta estadounidenses. Once opciones sin texto PAL usan etiquetas manuales. Reconstruye los índices sin ampliar los archivos. Para los objetos sustituye solo las tablas identificadas en el módulo USA y verifica la recompresión Yaz0 mediante descompresión.

## Límites

Queda texto en inglés. La concordancia, el formato, los colores, las animaciones y los saltos de línea pueden diferir. El port puede usar recursos integrados en el ejecutable en lugar de leer algunos datos de la ISO. Falta validar en consola los nombres del inventario, las ramificaciones de diálogos y el guardado y la recarga. Verificar los bytes no equivale a probar cada conversación.

Para informar de un error, indica personaje, acción, respuesta elegida y texto observado. No adjuntes imágenes de disco ni recursos extraídos.

