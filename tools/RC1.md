# Animal Crossing en castellano · 1.0 RC1

## Preparar el juego

Usa la compilación 22 para New 3DS, Node.js 20 o posterior, DolphinTool y tus propias imágenes de los discos USA GAFE01 revisión 0 y europeo en castellano. Crea antes las carpetas de destino. Desde la raíz del repositorio, adapta estas rutas y escribe siempre en archivos nuevos.

~~~powershell
node .\tools\ac-es.cjs DolphinTool.exe USA.iso Europa.rvz SD\3ds\ac3ds\game.iso
node .\tools\ac-es.cjs DolphinTool.exe USA.iso Europa.rvz SD\3ds\ac3ds\game.iso --verify
node .\tools\inventario-es.cjs build\ac3ds.3dsx inventario.3dsx
node .\tools\avisos-es.cjs inventario.3dsx SD\3ds\ac3ds.3dsx
~~~

Para la variante femenina añade --female a los dos primeros comandos. La elección es fija para la imagen. El motor estadounidense carece de parte de la concordancia de género de la edición europea.

Coloca el volcado de audio de tu consola en SD/3ds/dspfirm.cdc. Guarda con el giroide y conserva una copia de 3ds/ac3ds/save. Copia el contenido de SD a la raíz de la tarjeta. Abre Homebrew Launcher desde un juego o el Modo descarga y elige Animal Crossing.

## Alcance y comprobaciones

Se modifican 13.531 mensajes, 598 opciones, 1.445 cadenas, 2.280 nombres de objetos y 142 recursos gráficos. Las ocho tablas de correo contienen 4.596 entradas modificadas, incluidas 931 cartas completas. De estas, 286 son adaptaciones breves propias de cartas sin texto en castellano en el disco PAL. Se reutilizan las variables del juego, los nombres europeos de los vecinos y los datos del disco local. Las cartas guardadas con anterioridad conservan su contenido.

El conversor compara las ramas y eventos de los diálogos, comprueba los límites de las tablas y verifica la recompresión. El modo --verify compara toda la imagen con una reconstrucción. Los parches del ejecutable revisan la tabla del inventario y la firma de entrada antes de escribir. El ejecutable de RC1 tiene SHA-256 5d2a5afa06c4df66c842eee55ed678fb95150c09e48ff63cee280ac7907d1cd4.

Queda por validar en consola el ajuste visual de las cartas, las concordancias, el reloj exterior, el sonido y el ciclo de guardado y carga. Algunos errores de lectura de disco, los registros técnicos y los juegos NES integrados conservan su idioma original.
