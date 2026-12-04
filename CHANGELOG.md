# Registro de cambios

Todas las versiones de Notas de Cursos. Formato basado en [Keep a Changelog](https://keepachangelog.com/es-ES/1.1.0/); versiones `MAYOR.MENOR.PARCHE`. El número visible está en `js/core.js` (`VERSION`) y se muestra al final de Ajustes.

## [2.8.0] - 2026-12-04
### Agregado
- **Vista previa de Word, Excel y PowerPoint** (y de sus equivalentes OpenDocument .odt, .ods y .odp, más CSV y TXT), leídos dentro del celular sin subir nada:
  - **Miniatura**: la que trae el propio archivo (PowerPoint y OpenDocument casi siempre la guardan) o, si no trae, una dibujada con su contenido: la primera página de texto de un Word, las primeras celdas de un Excel o la primera diapositiva de un PowerPoint.
  - **Vista rápida**: el Word como una página con sus títulos y viñetas; el Excel como tabla con una pestaña por hoja (hasta 200 filas y 26 columnas); el PowerPoint como tarjetas, una por diapositiva, con su título y su texto.
  - Es solo el texto: sin imágenes ni formato, y la vista lo avisa. Para verlo completo, "Guardar" y abrirlo con otra app.
- Los archivos de Office adjuntados antes se completan solos al abrir su sesión (miniaturas versión 3).
- Los formatos viejos de Office (.doc, .xls, .ppt) no se pueden leer así: la vista lo explica y ofrece Guardar.

### Técnico
- `js/office.js`: lector de ZIP propio con `DecompressionStream` del navegador (sin librerías); el contenido del documento se muestra siempre como texto, nunca como HTML.
- Títulos de Word reconocidos por el nombre real del estilo (Word en español) o, si el documento no usa estilos, por párrafos cortos todo en negrita. Las diapositivas sin cuadro de título usan su primera línea.

### Seguridad (revisión ECC, probado con archivos hostiles)
- Topes contra archivos maliciosos o enormes: 8 MB por archivo interno (2 MB por diapositiva) y 40 MB por documento, aunque el ZIP mienta sobre sus tamaños; espacios repetidos de OpenDocument limitados; XML con DOCTYPE o entidades rechazado; miniaturas incrustadas que dicen medir más de 25 megapíxeles se ignoran; hasta 3000 párrafos en la vista.
- Un archivo de Office se marca como intentado antes de leerlo: si uno dañado colgara la app, no se reintenta en cada apertura de la sesión.
- Los cuadros de texto de Word ya no salen repetidos; las hojas demasiado grandes lo avisan en vez de salir vacías; las rutas internas absolutas o con "../" se resuelven bien.
- CSV: comillas dobles ("") y saltos de línea dentro de comillas; si no es UTF-8 se lee como ANSI de Windows (los CSV de Excel en español conservan las tildes).

## [2.7.0] - 2026-12-04
### Agregado
- **Miniatura de los PDF**: la primera página, recortada desde arriba para que se vea el título, con la etiqueta roja "PDF". Los PDF adjuntados antes (también en la v2.6.0) se completan solos al abrir su sesión.
- **Vista rápida** al tocar un adjunto, a pantalla completa y dentro de la app:
  - Fotos completas.
  - PDF con todas sus páginas para recorrer (se dibujan al acercarse y se liberan al alejarse, para no llenar la memoria del celular) y el número de páginas arriba.
  - Otros tipos: su ficha (tipo, tamaño, fecha y descripción); la vista previa de Word, Excel y PowerPoint llega en la v2.8.0.
  - Botones Guardar, Abrir afuera (fotos y PDF) y Eliminar (con Deshacer). Se cierra con ✕ o con el botón Atrás del celular.
- **pdf.js 4.10.38** de Mozilla (licencia Apache-2.0) dentro de la app en `lib/pdfjs/`, sin depender de otras páginas; se carga solo cuando hay un PDF y nunca ejecuta código del PDF. Se guarda con la app para funcionar sin internet.

### Corregido (revisión ECC)
- Al recorrer rápido un PDF largo, una página que salía de la pantalla mientras se dibujaba podía quedar con alto cero y hacer saltar el scroll; ahora se cancela su dibujo.
- Si pdf.js no carga (p. ej. sin internet la primera vez), el PDF queda pendiente y su miniatura se crea después, en vez de quedarse sin ella para siempre.
- Menos memoria en el celular: menos páginas dibujadas a la vez y ancho máximo de 1200 px por página.
- Un doble toque ya no abre dos vistas; si una hoja se abre encima de la vista, Atrás cierra primero la hoja y luego la vista; Escape la cierra con teclado.
- "Abrir afuera" y "Guardar" liberan su dirección temporal al minuto.

## [2.6.0] - 2026-12-04
### Agregado
- **Adjuntos en cuadrícula** de 2 columnas, ordenados por fecha y orden de subida.
- **Miniaturas de fotos**: se crean una sola vez al adjuntar (máx. 320 px, unos pocos KB) y se guardan junto al archivo. Las fotos adjuntadas antes se completan solas la primera vez que se abre su sesión.
- **Ícono de color según el tipo**: PDF rojo, Word azul, Excel verde, PowerPoint naranja, fotos sin miniatura (p. ej. HEIC) morado, ZIP marrón y el resto gris con su extensión.
- **Renombrar y describir** cada archivo (lápiz): la extensión se conserva para que el celular sepa con qué abrirlo, y la descripción (hasta 120 caracteres) aparece en cursiva bajo el nombre.
- Tamaño en KB o MB y fecha en cada tarjeta. Tocar la miniatura abre el archivo (fotos y PDF) o lo guarda en Descargas (el resto).

### Cambiado
- Las hojas que suben desde abajo aceptan varios campos (devuelven la lista de textos).

### Corregido (revisión ECC)
- Borrar o renombrar una foto mientras se creaban las miniaturas de fotos viejas ya no la resucita ni deshace el nombre nuevo (se relee el archivo antes de guardar y la generación se detiene si la vista cambia).
- Una foto que no se puede leer (p. ej. HEIC) queda marcada y no se vuelve a intentar en cada apertura.
- La extensión solo se reconoce si es real (letras y números, hasta 5): "Clase 3. Resumen" ya no toma ". Resumen" como extensión. El tipo por nombre ya no confunde, p. ej., "parar.mp3" con un ZIP.
- Las direcciones temporales de las miniaturas se liberan al salir de Adjuntos.

## [2.5.0] - 2026-11-23
### Agregado
- **Botón Aa** en la barra de abajo de la nota: seleccionas el texto, tocas Aa y se despliegan 3 filas de opciones que se quedan abiertas hasta volver a tocar Aa:
  - Tamaño de la línea: Título, Subtítulo, Normal y Pequeño (se aplica a la línea completa para que los renglones sigan alineados).
  - Negrita, cursiva, subrayado, tachado y quitar formato.
  - Sombreado amarillo, verde, rosa o celeste, y quitar sombreado.
- Los botones se marcan según el formato donde está el cursor, para saber qué está aplicado.
- Si al tocar un botón el celular quita la selección, la app usa la última selección que había en la nota.

### Corregido (revisión ECC del editor)
- Las notas con formato se guardan con un marcador interno: una nota vieja de texto plano que empiece por "<" (p. ej. apuntes de HTML) ya no se confunde con formato ni pierde texto.
- Seleccionar una línea en Android ya no cambia también el tamaño de la línea siguiente; "Quitar sombreado" solo quita el del texto seleccionado.
- Al pegar: si el contenido copiado no trae texto con formato útil, se pega el texto plano; títulos y tablas de otras páginas entran en líneas propias, y el texto de íconos SVG ya no se cuela.
- Se conservan los espacios al inicio de las líneas de las notas viejas; el editor ya no puede quedarse sin guardar si falla un comando de formato.

## [2.4.0] - 2026-11-23
### Agregado
- **Editor con formato**: la nota deja de ser texto plano y se guarda como HTML limpio (solo etiquetas permitidas; lo demás se quita, también al pegar texto de otras páginas).
- **Renglones que se adaptan al tamaño**: cada línea dibuja sus renglones según su tamaño de letra (Título 42 px, Subtítulo 36 px, normal 30 px, pequeño 24 px).
- **Sangría ⇥ / ⇤** para ordenar ideas por niveles, con una línea guía a la izquierda; en viñetas crea sub-viñetas. Con teclado de PC funciona con Tab y Shift+Tab.
- **Viñetas reales** (•) que se pueden anidar; la casilla ☐ se pone al inicio de la línea.
- El editor ya sabe mostrar y guardar títulos, negrita, cursiva, subrayado, tachado y sombreado, para que la v2.5.0 (botón Aa) pueda fallar sin romper las notas.

### Cambiado
- Las notas viejas en texto plano se convierten solas al abrirlas; la búsqueda, la vista previa y "ya tiene notas" usan el texto sin formato.
- "Guardado ✓" pasa a la fila de la fecha; los botones de abajo se reparten el ancho.

## [2.3.1] - 2026-11-23
### Agregado
- Este registro de cambios, un `README.md` y tags de git para cada versión anterior.
- El número de versión al final de Ajustes.

## [2.3.0] - 2026-11-04
### Agregado
- Botón **"+ Sesión"** en la nota, junto a la fecha: crea la siguiente sesión del curso con la fecha de hoy (para cuando la profesora adelanta una clase). Las sesiones anteriores no se renumeran, la próxima semana sigue desde la nueva y se puede deshacer.

### Corregido
- El service worker pregunta siempre al servidor si hay versión nueva; antes el navegador podía mostrar archivos viejos un tiempo después de actualizar.

## [2.2.0] - 2026-11-04
### Agregado
- **"Enviar avisos de tareas ahora"** en Ajustes → Avisos: manda en ese momento los mismos avisos del aviso diario de las 6:00 a. m., solo de las tareas del usuario.

## [2.1.0] - 2026-11-03
Revisión completa con ECC (código, seguridad, base de datos, accesibilidad) y Lighthouse (100/100/100 en móvil).

### Corregido
- La búsqueda de notas nunca funcionó (también fallaba en la v1).
- Se perdían cambios si fallaba la red al sincronizar; la sincronización podía saltarse cambios hechos en otro dispositivo.
- "Deshacer" dejaba de funcionar a los pocos segundos; "Nuevo ciclo" escondía la hoja del nombre.
- Al volver a la app otro día se abría la sesión del día anterior.

### Cambiado
- Contraste WCAG AA en tarjetas, etiquetas y botones; botones táctiles de 44 px; las hojas se cierran con Atrás o Escape.
- Importar una copia valida los datos; los adjuntos que no son foto o PDF se descargan en vez de abrirse.
- Función de avisos más estricta (solo servicios de push reales, máximo 5 dispositivos) y claves de avisos nuevas creadas en el servidor.
- El esquema de Supabase y la función de avisos quedan versionados en `supabase/`.

## [2.0.0] - 2026-11-03
### Cambiado
- Código separado en `css/` y `js/` (antes era un solo `index.html`).
- Diseño nuevo tipo cuaderno: íconos, color del curso como lomo, editor con renglones, modo oscuro, ventanas propias y avisos con "Deshacer".
- Pestaña **Hoy** como panel: curso del día, semana y tareas próximas.
- Nuevo hogar: GitHub `alexmaster113/notas-cursos` y el proyecto de Supabase `yxvdpqzpiqkkcucdyywt` (con avisos rehechos).

## [1.0.0] - 2026-11-02
Primera versión (repositorio `alexmaster11/notas-cursos`): notas por sesión con carpetas por curso, sesiones automáticas cada semana, tareas con colores y "Posponer 3 días", aviso diario a las 6:00 a. m., Nuevo ciclo, Papelera, exportar e importar, y adjuntos guardados en el celular.
