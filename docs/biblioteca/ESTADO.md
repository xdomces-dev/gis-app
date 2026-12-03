# Estado actual

**Fase:** esqueleto y programación hechos por orden de César (2026-11-27). La app funciona en **modo local** (este navegador). **No** se ha activado la nube ni se han buscado archivos.
**Última actualización:** 2026-11-30 (tarde).

## Qué existe hoy

- App en `biblioteca/` (ver `biblioteca/README.md`): catálogo, búsqueda y filtros cruzados, ficha mínima, versiones con estados y evidencia, elegir versión sin borrar, correcciones, adaptaciones y propuestas derivadas, usos en clase con fecha prevista/aplicada, vista temporal, temas (con los 140 de GIS), colecciones y proyectos, criterios versionados, respaldo ZIP que se abre sin la app, importación sin duplicados, vista previa aislada de HTML, **secuencias por ciclo** (clonar para otro ciclo y reordenar según diagnóstico sin tocar el historial), **comparar versiones** con tus criterios antes de elegir, y **buscar antes de crear**.
- Herramientas para Claude Code: `inventario.mjs` (Fase 2, solo lectura) y `empaquetar.mjs` (publicación, ver `PUBLICACION.md`).
- Reglas de Storage probadas en el emulador; propuesta de reglas de Firestore (no aplicada).
- Pruebas: 29 unitarias, flujo completo en Chromium (escritorio y teléfono), modo nube contra emuladores.

## Siguiente paso concreto

César elige uno:
1. **Probar la app en modo local**: `cd biblioteca && python3 -m http.server 5180 --directory app`, abrir <http://localhost:5180>.
2. **Buscar archivos (Fase 2)**: en cada computadora, `git pull` y pedir a Claude Code el inventario con la ruta de la carpeta 2026–2027. Antes, crear el repo privado del inventario.
3. **Decidir la nube (Q3 + Blaze)** para usarla desde el teléfono y con archivos en Storage.

## Preguntas abiertas

| ID | Pregunta | Bloquea |
|---|---|---|
| Q1 | **Respondida en parte:** Leviatan: carpeta `2026-2027` en el Escritorio (sincronizado con OneDrive) (2026-11-30). **Falta:** ruta en la laptop y las exportaciones de datos de Claude y ChatGPT. | Fase 2 |
| Q2 | Los «niveles de gradualidad» no están en el código de GIS. ¿Dónde viven? (La app ya tiene un campo libre «Gradualidad o dificultad».) | Ajustar ese campo |
| Q3 | **Respondida (2026-11-30):** proyecto de Firebase **propio**, plan gratis, archivos en Google Drive (D-15, D-17). **Falta:** que César cree el proyecto (pasos en `biblioteca/README.md`). | Uso en la nube y en el teléfono |
| Q4 | **Respondida (2026-11-27):** inventario en un **repo privado nuevo**. **Falta:** que César lo cree. | Fase 2 |

## Bloqueos

- Nube: sin decisión Q3 ni autorización de Blaze. Sin acceso a la consola de Firebase (región del bucket y plan sin verificar).
- Archivos: la sesión en la nube no ve las computadoras de César; la Fase 2 se hace con Claude Code local.
- Falta el repo privado del inventario.

## Lo que NO se ha hecho (a propósito)

- No se desplegó nada ni se activaron servicios de pago.
- No se modificó GIS (`public/`) ni `firestore.rules`.
- No se buscaron ni movieron archivos de César.
- No se eligió colección piloto.

---

## Bitácora de sesiones

### Sesión 1 — 2026-11-27 (Claude Code, nube)

**Terminado**
- Revisión del repo `gis-app`: instrucciones, especificación, pendientes, reglas, configuración y materiales de clase.
- Revisión del código de Gestión Pedagógica (`GIS-CONEXION.md`).
- Verificación de requisitos y costos de Firebase en documentación oficial (`ARQUITECTURA.md`).
- Documentación de la Fase 1 en `docs/biblioteca/`.

**Comprobado**
- El repo es público (`list_repos`: visibility public).
- No hay carpetas de las computadoras de César compartidas con la sesión.
- Storage exige Blaze desde 2026-02-03 (documentación oficial).
- Gestión Pedagógica no tiene grados, gradualidad, subtemas ni proyectos en el código.
- «Exportar datos» de GIS no incluye `contenidos`.

**Pendiente:** respuestas Q1–Q4; aprobación o ajuste de las propuestas P-01 a P-08.

**Bloquea:** Q1 y Q4 (ubicación, acceso y dónde guardar el inventario).

**Siguiente paso:** con Q1 y Q4 resueltas, diseñar el script de inventario de solo lectura y ejecutarlo donde estén los archivos.

**Actualización (misma sesión):** César respondió: materiales en las computadoras; inventario con Claude Code local; inventario en repo privado nuevo. Se aprobaron P-05 y P-06 (ver `DECISIONES.md`). Faltan rutas y crear el repo privado.

### Sesión 2 — 2026-11-27 (Claude Code, nube)

César: «Haz todo el esqueleto y planeación; ya luego buscamos los archivos; haz toda la programación».

**Terminado**
- App completa en `biblioteca/` con almacén local (IndexedDB) y almacén Firebase listo (desactivado).
- Herramientas `inventario.mjs` y `empaquetar.mjs`. Formato de paquete de publicación (`PUBLICACION.md`).
- `storage.rules`, propuesta `firestore-biblioteca.rules`, `firebase.json` (sitio pendiente), `cors.json`.

**Comprobado**
- `npm test`: 27/27 (modelo, catálogo, versiones, derivadas, idempotencia y reanudación, ZIP, respaldo, paquetes, inventario).
- `tests/e2e.mjs` en Chromium: guardar con 3 archivos, HTML aislado, elegir versión, duplicados, búsqueda, temas de GIS, vista temporal, persistencia, respaldo ZIP, paquete sin duplicar, teléfono 390 px sin desbordes, sin errores de JS.
- `tests/nube/correr.sh` con emuladores: reglas de Storage 9/9 (incluye no sobrescribir, no borrar, otra cuenta rechazada) y flujo completo en modo nube.
- Las pruebas encontraron y se corrigieron: reintento que duplicaba, pantalla que no se refrescaba tras una ventana, resultado de importación que se borraba, desborde en teléfono, sobrescritura permitida en Storage, paquete que podía declararse «de César».

**No comprobado**
- El proyecto real de Firebase (no se desplegó). CORS del bucket real. Rendimiento con miles de archivos reales.

**Siguiente paso:** el que elija César en «Siguiente paso concreto».

### Sesión 3 — 2026-11-30 (Claude Code, nube)

César: «continúa». Se programó lo que no depende de sus decisiones pendientes.

**Terminado**
- Secuencias por ciclo (`#/secuencias`): pasos con recurso y versión, fecha prevista, subir/bajar, «aplicado» (registra el uso en clase con orden previsto y aplicado), cerrar ciclo (queda como historial) y clonar para el siguiente ciclo con diagnóstico; la copia muestra «antes n°» cuando un paso cambia de lugar.
- Comparar versiones lado a lado (archivos, consigna, cambios, usos en clase, criterios vigentes) y elegir con motivo; la justificación queda como evidencia y como nota de decisión.
- Buscar antes de crear: al escribir el título en «Agregar» aparecen recursos parecidos.
- Corrección: varias ventanas (p. ej. «Editar ficha») no se cerraban al guardar.

**Comprobado**
- `npm test` 29/29; `tests/e2e.mjs` 17 comprobaciones (incluye las tres funciones nuevas y teléfono); `tests/nube/correr.sh` pasa.

**Pendiente:** lo mismo que en «Siguiente paso concreto» (decisiones de César).

### Sesión 4 — 2026-11-30 (Claude Code, nube)

César: «a otro proyecto en Firebase» (responde Q3) y «buscar archivos está en la memoria de Claude-ChatGPT y en mi computadora y laptop».

**Terminado**
- Configuración preparada para un proyecto propio: `config.js` con valores PENDIENTE, `.firebaserc` sin el proyecto de GIS, `firestore.rules` propias (solo César, solo `bib_*`, sin borrar), `firebase.json` con Firestore + Storage + Hosting, pasos de activación en `biblioteca/README.md`.
- La app avisa «Sin permiso» cuando una cuenta ajena entra y ofrece «Salir»; tolera registros incompletos.
- Fuentes actualizadas (`FUENTES.md`, D-16).

**Comprobado**
- `npm test` 30/30; `tests/e2e.mjs` pasa; `tests/nube/correr.sh`: reglas Storage 9/9, Firestore 9/9 y flujo en la nube.

**Siguiente paso:** César crea el proyecto de Firebase (pasos en `biblioteca/README.md`) y pide las exportaciones de datos de Claude y ChatGPT.

### Sesión 5 — 2026-11-30 (Claude Code, nube)

César: «tú haz todo el proyecto; tienes todas las libertades». Luego: «si no quiero que sea de pago, ¿qué puedo hacer?».

**Terminado**
- «Importar carpeta» (`#/importar`): agrupa archivos del mismo material, omite temporales, evita duplicados por huella (también copias idénticas dentro de la carpeta) y no duplica al repetir.

**Comprobado**
- `npm test` 33/33; `tests/e2e.mjs` pasa (incluye importar carpeta).

**No posible desde la sesión en la nube:** crear el proyecto de Firebase o activar facturación (sin credenciales de Google de César), leer sus equipos o sus conversaciones.

**Pregunta abierta (Q5):** sin pago — propuesta: catálogo en Firebase Spark (gratis) + archivos en el Google Drive de César mediante la app (permiso `drive.file`). Alternativas: seguir en modo local, o Blaze dentro de la cuota sin costo. Esperando respuesta.

### Sesión 6 — 2026-11-30 (Claude Code, nube)

César: «voy a pagar… son 17 pesos el mes… en Drive… ya tengo almacenamiento en Drive».

**Terminado**
- Archivos en Google Drive: `store/drive.js` (carpeta propia de la app, subida reanudable, reintentos, aviso de Drive lleno), `store/google-token.js` (permiso `drive.file` con Google Identity Services), «Entrar con Google» y barra «Reconectar Google Drive».
- Restaurar un respaldo del modo local sube los archivos a Drive y actualiza sus rutas sin duplicar al repetir.
- La pantalla «Sin permiso» muestra el UID para cerrar el acceso a la cuenta de César.
- Revisión del Drive de César a pedido suyo: sin basura relevante (sus archivos suman < 0.5 GB); duplicados exactos listados en la conversación para que él los borre (la herramienta no puede).

**Comprobado**
- `npm test` 36/36 (incluye Drive con API simulada); `tests/e2e.mjs` pasa; `tests/nube/correr.sh`: reglas 18/18, flujo Storage y flujo Drive (simulado) pasan.

**No comprobado:** Google Drive real y «Entrar con Google» real (requieren el proyecto y el ID de cliente de César).

**Siguiente paso:** César crea el proyecto (pasos en `biblioteca/README.md › Activar la nube`) y envía `firebaseConfig`, ID de cliente web e ID del proyecto.

### Sesión 7 — 2026-11-30

César creó el proyecto `biblioteca-pedagogica-5152b` (Firestore Standard, Google como método de acceso) y envió `firebaseConfig` y el ID de cliente web. La app quedó configurada (`backend: 'firebase'`, `archivos: 'drive'`).

**Siguiente paso:** César publica desde su computadora (`firebase deploy --only firestore:rules,hosting` en `biblioteca/`), entra con Google y envía el UID que muestra la pantalla «Sin permiso» para cerrar el acceso a su cuenta.

### Sesión 8 — 2026-11-30

César: «esto último está complicado» (publicar + enviar UID + volver a publicar).

**Terminado**
- Dueño automático: la primera cuenta que entra crea `/config/dueno`; las reglas lo hacen inmutable y solo el dueño accede a `bib_*`. Ya no hace falta el paso del UID ni un segundo despliegue.
- `CLAUDE.md`: instrucciones para que Claude Code local publique con la frase «publica la biblioteca».

**Comprobado:** `npm test` 36/36; emuladores: reglas de Firestore 14/14 (reclamar, no re-reclamar, no cambiar dueño, aislamiento), flujos Storage y Drive.

**Siguiente paso:** en su computadora, César abre Claude Code en `gis-app` y dice «publica la biblioteca»; luego entra con Google en https://biblioteca-pedagogica-5152b.web.app.

### Sesión 9 — 2026-11-30

**Hecho por César en Leviatan (con Claude Code local):** publicó la biblioteca (`firebase deploy --only firestore:rules,hosting`) y entró con Google. Comprobado desde la nube: https://biblioteca-pedagogica-5152b.web.app responde 200. Su cuenta quedó como dueña.

**Pendiente de comprobar con uso real:** subir un material (archivo a Drive), verlo, descargarlo y recargar.

**Siguiente paso:** prueba real con un material; luego «Importar carpeta» con la carpeta 2026–2027 (Fase 2/5).

### Sesión 10 — 2026-12-03

César subió el inventario hecho en ChatGPT (`Inventario_Biblioteca_Pedagogica_1.zip`).

**Terminado**
- `herramientas/inventario-chatgpt.mjs`: convierte ese inventario al catálogo de la biblioteca con simulación previa. Agrupa variantes como versiones, componentes de cuadernillo en un recurso, vistas previas con su presentación (solo si no hay ambigüedad). Nada aprobado; escuela y ciclo contextuales no se vuelven «usos»; IDs estables (importar dos veces no duplica).
- Fichas con **archivo pendiente** (solo enlace a ChatGPT): «Abrir en ChatGPT» y «Adjuntar el archivo»; «Importar carpeta» reconoce el archivo descargado por nombre y tamaño y lo pone en su ficha; filtro «Archivo pendiente»; conteo en Respaldo.
- El catálogo convertido (38 recursos) se entregó a César; probado en la app en modo local sin errores.

**Comprobado:** `npm test` 39/39; `tests/e2e.mjs` pasa.

**Siguiente paso:** César vuelve a publicar («publica la biblioteca»), importa el catálogo en Respaldo › Importar, y después descarga de ChatGPT los archivos y los pasa por «Importar carpeta».

### Sesión 11 — 2026-12-03

César pidió reunir los materiales de Teocalli 2026–2027 disponibles y subir copias a su «Archivero docente - Teocalli 2026-2027» (Drive) › «09 - Pendientes de clasificar» › **«Lote Claude – Teocalli 2026–2027»**.

**Subido y comprobado en Drive (nombres y tamaños):** Duelo Teocalli (index.html + 6 temas .json), Retos VS, Examen en video «Llegada de los europeos a América», guía de materiales e `INDICE.txt`. Fuente: `materiales/` en `main`. Sin datos de alumnos.
**No se subió por ya estar en el archivero:** presentación de aparatos y sistemas, inventario ZIP de ChatGPT, versión anterior del Duelo («prueba 100 alumnos.html», mismo tamaño que el commit `accbbbd`).
**Solo mencionados (en el índice, sin archivo):** 45 archivos del inventario de ChatGPT y el libro de planeación anual.

### Sesión 12 — 2026-12-03

César aclaró que el «Archivero docente» lo creó ChatGPT y pidió una vía para que lo que tiene en ChatGPT entre a la biblioteca con un prompt.

**Terminado**
- **Respaldo › Importar** acepta ahora el inventario de ChatGPT: `inventario.json` solo (fichas con archivo pendiente) o un **ZIP con `inventario.json` + carpeta `archivos/`**. Crea las fichas sin duplicar y pone cada archivo en su ficha. Emparejamiento: carpeta `archivos/<id>/` o prefijo `<id>__` → SHA-256 declarado → mismo nombre y tamaño. Lo que no empareja se informa y no se importa.
- El convertidor vive ahora en `app/js/inventario-chatgpt.js` (navegador y Node; SHA-1 en JS puro, mismos IDs que el catálogo ya entregado). La herramienta de línea de comandos lo reutiliza.
- Prompt para ChatGPT: [`PROMPT-CHATGPT.md`](PROMPT-CHATGPT.md).

**Comprobado:** `npm test` 40/40 (incluye ZIP con carpeta raíz, repetir sin duplicar y JSON solo); `tests/e2e.mjs` pasa; el inventario real da 38 recursos / 40 versiones / 50 archivos pendientes por la vía nueva.

**Siguiente paso:** «publica la biblioteca» (la versión publicada aún no tiene esto); César pega el prompt en ChatGPT, descarga el ZIP y lo sube en Respaldo › Importar.
