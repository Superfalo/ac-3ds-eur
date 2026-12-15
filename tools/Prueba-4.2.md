# Prueba 4.2 para New 3DS

El ejecutable de GitHub incluye los cambios del reloj y los edificios del mapa. Para obtener también el inventario en castellano, aplica el segundo paso a la compilación original. Las dos herramientas trabajan en el equipo local.

1. Genera una imagen nueva siguiendo [Castellano.md](Castellano.md) con la versión actual de ac-es.cjs. Incluye los rótulos del mapa, la luz de la casa, el calendario y seis gráficos exteriores con y sin nieve. Repite el comando con --verify para comparar toda la imagen.
2. Descomprime el paquete de la compilación 22. Con Node.js 20 o posterior, ejecuta el comando siguiente desde la raíz del proyecto. Sustituye las rutas por las tuyas. La carpeta de destino debe existir y el archivo de salida debe ser nuevo.

```powershell
node .\tools\inventario-es.cjs "D:\AC\build\ac3ds.3dsx" "D:\AC\SD\3ds\ac3ds\ac3ds.3dsx"
```

La herramienta comprueba la firma de las 73 entradas del menú antes de escribir 68 etiquetas. Si la tabla no coincide, se detiene. Parte del ejecutable original de la compilación, pues un ejecutable previamente traducido tendrá otra firma.

3. Coloca game.iso y ac3ds.3dsx en la misma carpeta 3ds/ac3ds de la SD. El archivo de audio de tu consola va en 3ds/dspfirm.cdc.
4. Si tienes una partida, guarda con el giroide y conserva una copia de la carpeta save antes de cambiar de versión. Mantén separados los guardados de prueba. No cargues estados del emulador de otra compilación.

## Comprobaciones pendientes

Comprueba el cambio de día, la hora tras el mediodía, el mapa frente al museo y la comisaría, el tablón, las luces de casa y las acciones del inventario. Los carteles y los textos integrados en el ejecutable pueden aparecer aún en inglés. No publiques imágenes de disco, firmware ni partidas.
