# Prueba de castellano en el tren

Este conversor experimental prepara una copia de la imagen estadounidense con las opciones de respuesta y la conversación del tren en castellano. El ejecutable 3DSX por sí solo traduce los mensajes de arranque. La introducción de Totakeke, los nombres, el calendario y el resto de conversaciones siguen en la versión estadounidense.

## Preparación

Necesitas Node.js 20 o posterior, DolphinTool de Dolphin, una ISO propia GAFE01 revisión 0 y una copia europea GAFP01 que incluya el contenedor español. Reserva espacio para una nueva ISO de 1,46 GB y para la extracción temporal. Mantén las imágenes, los recursos y las partidas fuera del repositorio.

Ejemplo en PowerShell desde la raíz del proyecto, con DolphinTool en el PATH y las copias fuera del repositorio.

```powershell
node .\tools\train-es.cjs DolphinTool.exe "D:\AC\USA.iso" "D:\AC\Europa.rvz" "D:\AC\Prueba.iso"
```

El último archivo debe ser nuevo. Espera al mensaje Verified. En la SD de prueba deja una sola imagen en /3ds/ac3ds/ y abre ac3ds.3dsx. Utiliza una SD virtual independiente sin partidas previas. En Azahar, A continúa tras el aviso de audio y M suele corresponder a START.

## Qué comprobar

- En el tren, comprobar el saludo, la hora, los signos de apertura y las dos respuestas.
- Probar la confirmación y la corrección del reloj en sesiones separadas.
- Revisar el teclado, los nombres, el aspecto del personaje, la llamada y la llegada al pueblo. Las animaciones y pausas son aproximadas.
- Las 607 respuestas usan 596 entradas europeas y 11 adaptaciones para huecos de la tabla. Nueve respuestas ya coincidían. Los mensajes activos son 10950 a 10982. El otro bloque que empieza en 1124 no se utiliza para el primer saludo en la prueba de Azahar.

Las validaciones del script comprueban tamaños y lectura de tablas. No verifican por sí solas el comportamiento de cada rama ni la visualización en consola.
