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
- `--verify` comprueba una ISO existente en modo de solo lectura. Usa las mismas entradas y la misma opción de género que al crearla. Recalcula los tres archivos y compara el resto del disco byte a byte con la ISO original. Es incompatible con `--check`.
- `--ids` lista los índices conservados de la edición USA por motivo.
- `--female` selecciona la segunda variante de género del jugador en las instrucciones PAL compatibles. La selección por defecto es la primera (masculina). Es fija para toda la imagen.

Espera a que aparezca **Verified** al generar la copia. El programa comprueba los datos escritos. Si falla, descarta la salida incompleta y revisa el error antes de probar otra vez.

En una SD de prueba deja la nueva imagen como `/3ds/ac3ds/game.iso` y abre `ac3ds.3dsx` desde el Homebrew Launcher. Usa una partida aparte y conserva una copia de seguridad. En Azahar la ruta comienza en la raíz de la SD virtual. El aviso de falta de DSP se puede pasar con A para probar sin sonido.

## Alcance de las pruebas con las copias de referencia

| Recurso | Resultado en la ISO |
| --- | ---: |
| Mensajes procesados con éxito | 13.634 de 16.273 |
| Mensajes con bytes distintos | 13.531 |
| Mensajes del tren y secuencia antigua | 33 + 33 |
| Respuestas modificadas | 598 de 607 |
| Cadenas auxiliares modificadas, incluidos nombres y calendario | 1.445 |
| Nombres modificados en la tabla de vecinos | 210 |
| Entradas modificadas en las 18 tablas de objetos y muebles | 2.280 |

Los recuentos se refieren a entradas, no a porcentaje de juego traducido. De las 13.634 procesadas, 103 ya tenían los mismos bytes. Las 2.639 restantes conservan los datos de USA.

| Motivo | Entradas |
| --- | ---: |
| Reservadas o de dos bytes como máximo | 2.539 |
| Marcadores de relleno y espacios adicionales del tren | 61 + 6 |
| Diagnóstico (5068 y 14022) | 2 |
| Sin texto PAL aprovechable y con contenido sin identificar | 22 + 9 |

Los 236 nombres coinciden byte a byte con la tabla española. Hay 142 saludos recuperados de otras posiciones PAL y 90 adaptaciones manuales, entre ellas 20 despedidas, seis conversaciones con texto PAL vacío y los mensajes 5339, 10306 y 16024. La secuencia antigua del tren conserva sus propios saltos y opciones. La traducción de los textos del e-Reader no implica compatibilidad con el accesorio.

Se traducen unidades sin cambiar las medidas y se adaptan los términos de cantidad. Los créditos mantienen los nombres y el orden del disco base de USA, con encabezados en castellano. La traducción europea empleada procede del disco PAL del usuario.

## Comprobaciones

1. Ejecuta el conversor con `--check` y luego con `--check --female`. Ambos deben procesar los 142 saludos y los dos bloques de 33 mensajes del tren.
2. Genera la imagen con una ruta de salida nueva. Repite el comando con `--verify`. Espera el mensaje `Verified entire ISO`. Si cambias de versión del conversor o de género, los datos pueden diferir.
3. En una partida de prueba revisa la fecha, la hora, los nombres con tilde o ñ, los saludos, el mapa, el inventario, las cartas y las respuestas de Tom Nook. Guarda y vuelve a entrar antes de usar una partida importante.

El conversor compara las ediciones inglesas, adapta los códigos de control y comprueba saltos, eventos y variables seleccionados. Mantiene los identificadores de respuesta estadounidenses. Once opciones sin texto PAL usan etiquetas manuales. Reconstruye los índices sin ampliar los archivos. Para los objetos sustituye solo las tablas identificadas en el módulo USA y verifica la recompresión Yaz0 mediante descompresión.

## Límites

Queda texto en inglés. La concordancia, el formato, los colores, las animaciones y los saltos de línea pueden diferir. El port puede usar recursos integrados en el ejecutable en lugar de leer algunos datos de la ISO. Falta validar en consola los nombres del inventario, las ramificaciones de diálogos y el guardado y la recarga. Verificar los bytes no equivale a probar cada conversación.

Para informar de un error, indica personaje, acción, respuesta elegida y texto observado. No adjuntes imágenes de disco ni recursos extraídos.
