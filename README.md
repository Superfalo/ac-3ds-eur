# Animal Crossing en castellano para New Nintendo 3DS

**[Descargar Animal Crossing ES 1.0 RC2](https://github.com/Superfalo/ac-3ds-eur/releases/download/v1.0-rc2/Animal-Crossing-ES-RC2.zip)** · [Notas de la versión](https://github.com/Superfalo/ac-3ds-eur/releases/tag/v1.0-rc2)

Juega al Animal Crossing de GameCube en castellano en tu New 3DS. El juego se ejecuta de forma nativa, con mapa táctil en la pantalla inferior, cámara continua y opción de texto rápido.

**El port original para Nintendo 3DS es obra de [paaime](https://github.com/paaime).** Esta adaptación de [Superfalo](https://github.com/Superfalo) parte de [paaime/ac-3ds](https://github.com/paaime/ac-3ds). Gracias a su trabajo podemos jugar en la portátil y aprovechar los textos y las voces de la edición europea.

> **Necesitas dos copias propias de GameCube.** La edición estadounidense aporta la base compatible y la europea aporta los recursos en castellano. El ZIP incluye el programa y el conversor. Cada jugador genera su propio `game.iso` en el ordenador. El juego, las partidas y el firmware DSP quedan fuera de la descarga.

## 1. Reúne lo necesario

- **Consola** · New Nintendo 3DS, New 3DS XL o New 2DS XL con [Luma3DS](https://github.com/LumaTeam/Luma3DS) y FBI o Homebrew Launcher. Los modelos originales 3DS y 2DS quedan sin validar.
- **Disco estadounidense** · Animal Crossing USA, **GAFE01 revisión 0**, en ISO original sin parches. Si lo tienes en RVZ, abre Dolphin, pulsa el botón derecho sobre el juego y elige **Convertir archivo → ISO**. Puedes comprobar la revisión en Propiedades.
- **Disco europeo** · Animal Crossing multilingüe con castellano y los archivos PAL50 inglés y español. Sirve en RVZ o ISO.
- **Ordenador** · [Node.js 20 o posterior](https://nodejs.org/es/download) y [Dolphin](https://es.dolphin-emu.org/download/) con DolphinTool. Reserva espacio para la extracción temporal y una nueva ISO de 1,46 GB. Deja unos 2 GB libres en la SD.
- **Sonido** · Si ya tienes `SD:/3ds/dspfirm.cdc`, consérvalo. Para extraerlo de tu consola, abre Rosalina con **L + abajo + SELECT** y elige **Miscellaneous options → Dump DSP firmware**.

## 2. Prepara la imagen en castellano

1. Descarga y descomprime **Animal-Crossing-ES-RC2.zip**. Los archivos automáticos «Source code» son para desarrollo.
2. En la carpeta donde está `Preparar.cjs`, abre PowerShell. Mantén tus dos imágenes originales en otra carpeta.
3. Ejecuta este comando cambiando las tres primeras rutas por las tuyas. Deja las comillas si hay espacios.

~~~powershell
node .\Preparar.cjs "C:\Dolphin\DolphinTool.exe" "D:\AC\USA.iso" "D:\AC\Europa.rvz" ".\SD\3ds\ac3ds\game.iso"
~~~

Espera a que aparezca **Verified**. El conversor escribe una imagen nueva y rechaza destinos ya existentes. Si prefieres las variantes femeninas de los textos que admiten esa elección, añade `--female` al final. La selección queda fija para esa imagen. Para verificarla por completo, repite el mismo comando añadiendo `--verify`.

## 3. Copia los archivos y elige cómo jugar

**Si ya tienes un pueblo**, guarda con el giroide y haz una copia de `SD:/3ds/ac3ds/save/` en el ordenador. Para actualizar desde RC1, vuelve a generar la ISO desde los discos originales y actualiza también el ejecutable.

Copia **el contenido de la carpeta SD** a la raíz de la tarjeta y combina las carpetas. Conserva tus ajustes y tu partida. Comprueba que tienes una sola imagen en `SD:/3ds/ac3ds/game.iso`. Debe quedarse ahí con cualquiera de los dos métodos.

| Método | Cómo arrancar |
| --- | --- |
| Menú HOME | En FBI abre **SD → cias → AnimalCrossing-ES.cia → Install CIA**. Abre **Animal Crossing ES** desde HOME. |
| Homebrew Launcher | Abre Homebrew Launcher desde un juego o el Modo descarga y elige `SD:/3ds/ac3ds.3dsx`. |

El identificador del CIA es `000400000FAC3E00`. Si ya corresponde a otra aplicación en tu consola, cancela la instalación. Si al actualizar el juego te pide crear un pueblo nuevo, sal sin guardar y revisa la carpeta de la partida.

## Qué incluye esta versión

La adaptación cubre diálogos, nombres de vecinos y objetos, inventario, correo, carteles, mapa y reloj de 24 horas. RC2 añade el instalador y 74 muestras de voz de la edición española para las letras, la eñe y los números.

Es una **versión de prueba**. El CIA se instaló en Azahar y llegó a la pantalla de título. Falta validar en consola física las voces durante el juego y el ciclo completo de guardado y carga de RC2. Pueden quedar textos en inglés, especialmente mensajes técnicos y juegos de NES. El enlace con Game Boy Advance no está disponible.

## Problemas frecuentes

- **El juego sigue en inglés o las letras suenan en inglés.** Comprueba que copiaste la ISO generada y actualizaste el CIA o el 3DSX que estás abriendo.
- **No hay sonido.** Revisa que el archivo se llame `dspfirm.cdc` y esté directamente dentro de `3ds`.
- **El conversor falla.** Comprueba las rutas, la región, la revisión USA y que el destino esté libre. Si falló a mitad de proceso, descarta solo la salida incompleta.
- **Falta memoria.** Prueba el CIA o inicia Homebrew Launcher desde el Modo descarga.

## Créditos y licencias

- [paaime](https://github.com/paaime/ac-3ds) desarrolló el port nativo para New 3DS.
- [Superfalo](https://github.com/Superfalo/ac-3ds-eur) mantiene esta adaptación al castellano.
- [ACreTeam](https://github.com/ACreTeam/ac-decomp) realizó la decompilación y [flyngmt](https://github.com/flyngmt/ACGC-PC-Port) desarrolló el port de PC.
- Gracias a Shay Green y los colaboradores de libretro por QuickNES, a devkitPro por las herramientas de desarrollo y al equipo de Azahar por el emulador.

Consulta las licencias del [proyecto base](LICENSE), [port de 3DS](platform/3ds/LICENSE) y [QuickNES](platform/3ds/lib/quicknes/LICENSE). El ZIP incluye los avisos en `LICENSES` y el código del conversor. Para desarrollo, consulta la [documentación técnica](platform/3ds/README.md).

Proyecto de aficionados sin afiliación con Nintendo. Animal Crossing pertenece a Nintendo.
