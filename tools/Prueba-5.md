# Castellano para New 3DS · Prueba 5

Usa tus propios discos y la compilación 22 de la rama 3ds-port. Los archivos del juego, el firmware y las partidas se quedan en tu equipo.

1. Sigue [Castellano.md](Castellano.md) con el conversor actualizado y una ruta de salida nueva. Repite el comando con --verify para comparar la imagen completa. Si usaste --female, mantenlo al verificar.
2. Descomprime la compilación 22. Desde la raíz del proyecto, con Node.js 20 o posterior, ejecuta estos dos pasos. Crea antes las carpetas de destino y adapta las rutas. Si ya tienes el ejecutable de la prueba 4.2 con el inventario aplicado, úsalo como entrada del segundo paso.

~~~powershell
node .\tools\inventario-es.cjs "D:\AC\build\ac3ds.3dsx" "D:\AC\inventario.3dsx"
node .\tools\avisos-es.cjs "D:\AC\inventario.3dsx" "D:\AC\SD\3ds\ac3ds\ac3ds.3dsx"
~~~

3. Pon game.iso junto a ac3ds.3dsx en 3ds/ac3ds. Tu propio dspfirm.cdc va en 3ds. Guarda con el giroide y haz una copia de save antes de cambiar de versión. Evita mezclar estados de emulador entre versiones.

## Qué cambia

La v5 adapta el rótulo de inicio de la edición europea, los controles de escritura y melodías, los gráficos de Correos y el cartel de agotado. El conversor comprueba los 2048 píxeles del rótulo tras cambiar de formato. Los 116 recursos gráficos incluyen los de versiones anteriores.

El segundo parche revisa 117 campos de longitud fija del ejecutable, entre ellos compras, catálogo, cartas, diario, deuda y avisos del inventario. Verifica la firma SHA-256 de entrada y rechaza campos que excedan su espacio. Conserva los nombres de los objetos de la edición española, incluidas sus minúsculas.

## Pruebas pendientes

Comprobar el ajuste de líneas en la tienda con pocas bayas y con los bolsillos llenos, enviar una carta, abrir el diario y editar la melodía. Revisar el reloj exterior en horario de tarde, guardar y volver a cargar en New 3DS. La conversión de datos por sí sola no acredita una traducción íntegra de todos los eventos.
