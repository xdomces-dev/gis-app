# Biblioteca Pedagógica — aplicación

App web de la biblioteca personal de materiales docentes. Visión, reglas, decisiones y estado: [`../docs/biblioteca/`](../docs/biblioteca/README.md).

Está **separada de GIS**: no toca `public/` ni el deploy de GIS. HTML + módulos JS + CSS, sin bundler ni dependencias en producción.

## Cómo probarla ya (modo local, sin servicios)

```bash
cd biblioteca
python3 -m http.server 5180 --directory app     # o: npm run servir
```

Abrir <http://localhost:5180>. Los datos se guardan **solo en ese navegador** (IndexedDB). Para no perderlos: **Respaldo › Respaldo completo (ZIP)**.

## Qué hace

| Pantalla | Qué permite |
|---|---|
| Catálogo | Buscar en título, temas, archivos, consignas, notas y usos; filtros cruzados (tipo, formato, uso, grado, asignatura, campo, tema, colección, ciclo, escuela, estado de versión, por clasificar); miniaturas; seleccionar materiales para combinarlos |
| Importar carpeta | Elegir una carpeta completa (Chrome/Edge de computadora): agrupa archivos del mismo material (p. ej. `.pptx` + `.pdf`), omite temporales, salta lo que ya está (por huella) y no duplica al repetir. Todo entra «pendiente de revisión» con tipo y etiquetas inferidos |
| Agregar | Muestra materiales parecidos al escribir el título (buscar antes de crear); ficha mínima (solo el título es obligatorio), varios archivos y enlaces por versión con su rol (final, editable, miniatura…), aviso de duplicados por huella SHA-256 antes de guardar |
| Ficha del recurso | Comparar versiones con tus criterios y elegir con motivo; datos con su procedencia (✓ confirmado por César / ? propuesto o inferido), versiones con estado y evidencia, elegir versión (la anterior queda «sustituida», nunca se borra), corregir o adaptar, vista previa, abrir, descargar, imprimir, usos en clase (fecha prevista ≠ aplicada ≠ fecha del archivo), notas y decisiones, propuestas derivadas |
| Combinar | Propuesta **derivada**: recurso nuevo que guarda sus materiales de origen, la consigna de transformación y qué cambió |
| Vista temporal | Ciclo › mes › semana, según la fecha aplicada (o prevista, marcada) |
| Secuencias | Orden de recursos por ciclo y escuela; marcar aplicado (registra el uso); cerrar ciclo; clonar para otro ciclo y reordenar según diagnóstico sin tocar el anterior |
| Temas | Árbol campo › asignatura › bloque › tema › subtema; botón para traer los 140 temas de Gestión Pedagógica (GIS) con vínculo |
| Colecciones | Colecciones, proyectos y propuestas metodológicas |
| Criterios | Criterios de diseño versionados (editar crea versión nueva) |
| Respaldo | Estado de la recuperación; ZIP completo que se abre sin la app; importar respaldos o paquetes de publicación sin duplicar |

## Seguridad de los HTML importados

- Nunca se insertan en la página de la biblioteca.
- La vista previa usa `<iframe sandbox="allow-scripts …">` **sin** `allow-same-origin`: el HTML corre en un origen opaco y no puede leer la sesión, IndexedDB, Firestore ni Storage. Probado en `tests/e2e.mjs`.
- La descarga se entrega como archivo; en Storage se guardan con `Content-Disposition: attachment`.
- Pendiente (Fase 8): publicar actividades para alumnos en un sitio aparte con otro origen.

## Estructura

```
biblioteca/
  app/                    lo que se publicaría (Firebase Hosting, sitio aparte)
    index.html, css/app.css
    js/config.js          backend ('local' hoy), OWNER_UID, configuración pública de Firebase
    js/modelo.js          modelo de datos (funciones puras)
    js/busqueda.js        búsqueda, filtros, vista temporal, duplicados
    js/catalogo.js        operaciones (registrar, versionar, derivar, importar, exportar)
    js/store/             almacenes con la misma interfaz: local (IndexedDB), firebase, memoria (pruebas)
    js/zip.js, respaldo.js, vista-previa.js
    js/ui/                pantallas
    js/datos/             temas de GIS (copia) y criterios v1
  herramientas/
    inventario.mjs        inventario de SOLO LECTURA de carpetas (Fase 2)
    empaquetar.mjs        crea paquetes de publicación (ver docs/biblioteca/PUBLICACION.md)
  tests/                  pruebas (node:test), e2e en Chromium, pruebas en la nube con emuladores
  firestore.rules, storage.rules   reglas del proyecto propio (UID_DE_CESAR por reemplazar), probadas en emulador
  firebase.json, .firebaserc, cors.json
```

## Pruebas

```bash
cd biblioteca
npm test                      # 33 pruebas: modelo, catálogo, versiones, derivadas, ZIP, respaldo, paquetes, herramientas
node tests/e2e.mjs            # flujo completo en Chromium (modo local), HTML aislado, teléfono 390 px
bash tests/nube/correr.sh     # modo nube contra emuladores de Firebase (requiere Java): reglas de Firestore y Storage + flujo
```

## Herramientas para Claude Code

```bash
# Inventario (Fase 2): solo lectura; la salida NO puede quedar en este repo público
node herramientas/inventario.mjs --raiz "D:\Escuela\2026-2027" --salida "C:\biblioteca-inventario\laptop" --equipo laptop

# Paquete de publicación
node herramientas/empaquetar.mjs --titulo "Juego del cuerpo humano" --tipo juego --grados 1 --salida ./paquetes juego.html portada.png:miniatura
```

## Activar la nube (proyecto propio, D-15) — NO hecho todavía

La biblioteca va en **su propio proyecto de Firebase**, separado de GIS: costos, cuentas y datos separados.
Ese proyecto tiene sus propias cuentas: tu usuario de GIS **no** existe ahí; se crea uno nuevo.

**Lo hace César** (en <https://console.firebase.google.com>, con su cuenta de Google):

1. *Agregar proyecto* (p. ej. «biblioteca-pedagogica»). Google Analytics no hace falta.
2. *Authentication › Comenzar › Correo electrónico/contraseña* (activar). En *Usuarios › Agregar usuario*, crear su cuenta y **copiar el UID**.
3. *Firestore Database › Crear base de datos*, en modo producción.
4. Cambiar al plan **Blaze** (pide tarjeta) y crear una **alerta de presupuesto** en Google Cloud. La alerta avisa por correo, pero no detiene el gasto.
5. *Storage › Comenzar*, en una región con cuota sin costo: `us-central1`, `us-east1` o `us-west1`.
6. *Configuración del proyecto › Tus apps › Web (</>)*: registrar la app y copiar el bloque `firebaseConfig`.
7. Enviar a Claude: el `firebaseConfig`, el ID del proyecto y el UID. **Nunca la contraseña.**

**Lo hace Claude** con esos datos: llenar `app/js/config.js` (`backend: 'firebase'`, `OWNER_UID`), poner el UID en `firestore.rules` y `storage.rules`, el ID en `.firebaserc` y el dominio en `cors.json`, y volver a correr las pruebas.

**Despliegue** (en la computadora de César, después de `git push`):

```bash
cd biblioteca
firebase login                                    # una vez
firebase deploy --only firestore:rules,storage,hosting
```

**CORS del bucket** (necesario para vista previa de HTML, descarga y respaldo): en la consola de Google Cloud abrir *Cloud Shell*, subir `cors.json` y ejecutar
`gcloud storage buckets update gs://<ID>.firebasestorage.app --cors-file=cors.json`.

**Pasar los datos del modo local**: Respaldo › ZIP en modo local → abrir la app en la nube → Respaldo › Importar.
