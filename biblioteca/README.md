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
| Respaldo | Estado de la recuperación; ZIP completo que se abre sin la app; importar respaldos, paquetes de publicación o el inventario de ChatGPT (JSON, o ZIP con `inventario.json` + `archivos/`; prompt en `docs/biblioteca/PROMPT-CHATGPT.md`) sin duplicar |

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
npm test                      # 39 pruebas: modelo, catálogo, versiones, derivadas, ZIP, respaldo, paquetes, herramientas
node tests/e2e.mjs            # flujo completo en Chromium (modo local), HTML aislado, teléfono 390 px
bash tests/nube/correr.sh     # emuladores de Firebase (requiere Java): reglas de Firestore y Storage, flujo con Storage y flujo con Drive simulado
```

## Herramientas para Claude Code

```bash
# Inventario (Fase 2): solo lectura; la salida NO puede quedar en este repo público
node herramientas/inventario.mjs --raiz "D:\Escuela\2026-2027" --salida "C:\biblioteca-inventario\laptop" --equipo laptop

# Inventario hecho en ChatGPT → catálogo (fichas con archivo pendiente; ver docs/biblioteca/FUENTES.md)
node herramientas/inventario-chatgpt.mjs inventario.json --salida <carpeta privada>

# Paquete de publicación
node herramientas/empaquetar.mjs --titulo "Juego del cuerpo humano" --tipo juego --grados 1 --salida ./paquetes juego.html portada.png:miniatura
```

## Activar la nube — Firebase gratis + archivos en Google Drive (D-15, D-17)

- **Catálogo y acceso**: proyecto de Firebase propio, en el **plan gratis (Spark)**. Sin tarjeta.
- **Archivos**: en el Google Drive de César (con Google One), en la carpeta «Biblioteca Pedagógica (archivos de la app)» que la app crea. Con el permiso `drive.file` la app **solo ve lo que ella crea**, no el resto del Drive.
- **Entrada**: botón «Entrar con Google» (un clic da la sesión y el permiso de Drive). El permiso de Drive dura ~1 hora por pestaña; después aparece «Reconectar Google Drive».

**Lo hace César** (con su cuenta de Google, 10–15 min):

1. <https://console.firebase.google.com> › *Agregar proyecto* (p. ej. «biblioteca-pedagogica»). Analytics no hace falta. **No** cambiar a Blaze.
2. *Authentication › Comenzar › Método de acceso › Google* › activar › guardar. Abrir de nuevo «Google» y copiar el **ID de cliente web** (sección «Configuración del SDK web»).
3. *Firestore Database › Crear base de datos* (modo producción).
4. *Configuración del proyecto › Tus apps › Web (</>)*: registrar la app y copiar el bloque `firebaseConfig`.
5. <https://console.cloud.google.com> (mismo proyecto):
   - *APIs y servicios › Biblioteca* › «Google Drive API» › **Habilitar**.
   - *APIs y servicios › Pantalla de consentimiento de OAuth*: tipo externo; agregarse como usuario de prueba (o publicarla: `drive.file` no requiere verificación de Google).
   - *APIs y servicios › Credenciales* › el cliente web creado por Firebase › *Orígenes autorizados de JavaScript*: agregar `https://<ID>.web.app` y `https://<ID>.firebaseapp.com`.
6. Enviar a Claude: `firebaseConfig`, el **ID de cliente web** y el ID del proyecto. Nunca contraseñas.

**Hecho (2026-11-30):** proyecto `biblioteca-pedagogica-5152b` creado; `config.js` con `backend: 'firebase'`, `archivos: 'drive'` y el ID de cliente.

**Publicar** — lo más fácil: abrir Claude Code en la computadora de César dentro de `gis-app` y decir «publica la biblioteca» (las instrucciones están en `CLAUDE.md`). A mano:

```bash
cd biblioteca
firebase login                      # solo la primera vez
firebase deploy --only firestore:rules,hosting --project biblioteca-pedagogica-5152b
```

**Primer acceso**: abrir <https://biblioteca-pedagogica-5152b.web.app> › «Entrar con Google». **La primera cuenta que entra queda registrada como dueña** (`/config/dueno`) y las reglas impiden que otra cuenta lea o escriba, o que el dueño cambie. Por eso conviene entrar justo después de publicar.

**Pasar los datos del modo local**: Respaldo › ZIP en modo local → en la nube, Respaldo › Importar (los archivos se suben a Drive y no se duplican si se repite).

> Alternativa con Cloud Storage (requiere Blaze): `archivos: 'storage'` en `config.js`, activar Storage y desplegar también `storage.rules` y `cors.json`.
