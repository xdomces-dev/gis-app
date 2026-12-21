## Proyecto: GIS — Sistema de Registro Docente

### Qué es
GIS (antes DocenteApp) es una herramienta personal del maestro César para gestionar su aula de Telesecundaria multigrado (1°, 2° y 3°) en la escuela Teocalli. Hoy es de uso personal (ciclo 2026-2027), pero es además el **objeto de estudio de su tesis doctoral** (Doctorado en Gestión Educativa, CINADE; investigación-acción) y a futuro se busca venderla. La retroalimentación del piloto de la tesis guía el producto.

### Tesis doctoral (contexto)
- Pregunta: ¿en qué medida GIS flexibiliza los procesos administrativos de una telesecundaria multigrado rural, y en qué casos solo digitaliza su rigidez?
- Cap. I (Diagnóstico + FODA) entregado y calificado 100/100 (2026-10-18). Asesor: Dr. Jaime Domínguez Muñoz. Recomendaciones: portada CINADE y **anonimizar nombres de menores en capturas**.
- Alternativas de la tesis que tocan la app: 1) registro único con varias salidas; 2) planeación por Temas Generadores ligada a evaluación; 3) asistencia con motivo y recuperación; 4) **panel de director y vista de supervisión**; 5) continuidad (manual, respaldo, protección de datos).
- Datos de menores: nunca dar acceso a la cuenta real a terceros; usar el modo privado (👁️) o datos ficticios.

**Deploy**: https://docenteappd.web.app
**Deploy cmd**: `firebase deploy --only hosting`
**Archivo principal**: `public/index.html` (~8,500+ líneas, single-file app)

### Tecnología
- **Frontend**: Vanilla JS + HTML/CSS — single file, sin bundler
- **Backend**: Firebase Auth + Firestore v10.12.0 (CDN)
- **Hosting**: Firebase Hosting (proyecto: `docenteappd`)
- **Sin frameworks**: sin React, sin Node en producción

> Nota: La API key de Firebase en `index.html` es pública por diseño (modelo de seguridad Firebase). La seguridad real está en `firestore.rules`.

### Estado actual (2026-08-26)
Funcionalidades completadas:
- Asistencia diaria (A/F/R/J) con historial completo
- Tareas con estados (entregó / no entregó / incompleta)
- Evaluaciones: diagnóstico (lectura, comprensión, matemáticas, escritura, expresión oral), formativo, sumativo, examen, proyecto, oral, participación
- Puntos de conducta + bitácora de incidentes/logros/citatorios
- Perfil de alumno con tabs: Datos | Bitácora | Diagnóstico
- Constancias imprimibles (estudios, calificaciones, conducta, traslado, beca)
- Estadísticas del grupo: tendencia semanal, faltas por día, comparativo por grupo, diagnóstico por área
- Calendario escolar SEP 2025-2027 con eventos CTE y festivos
- Sistema multi-ciclo y multi-grupo (`cicloActivo`, `grupoActivo`, master arrays)
- Expediente familiar (padre, madre, teléfonos, NEE)
- `isPremium()` retorna `true` siempre — sin gates comerciales

### Diseño: Sistema Pizarrón Escolar
Leer siempre `DESIGN.md` antes de cualquier decisión visual. Resumen:
```css
--font-display: 'Syne'      /* headings */
--font: 'DM Sans'           /* body */
--font-mono: 'DM Mono'      /* datos numéricos */
--accent: #204b3a           /* verde pizarrón */
--gis-bg: #2a4728           /* sidebar */
--chalk: #f0c435            /* tiza amarilla — solo en fondos oscuros */
```
Regla crítica: opacidades mínimas 0.70. Serif italic rechazada.

### Sistema por grado (colores + orden de lista) — aplicar en TODA pantalla nueva
- **Colores**: 1° azul `#2563eb`, 2° ámbar `#c9820a`, 3° morado `#7c3aed` (`GRADE_COLORS`, `gradeColorOf(g)`; `gradeColorNum('1')` para claves numéricas).
- **Orden de lista**: `ALUMNOS` ya viene ordenado desde `aplicarFiltrosCicloGrupo` (grado y luego apellido, vía `ordenLista`). No reordenar alfabéticamente por nombre.
- **Helpers**: `gridPorGrado(card,{wrap,cls})` tarjetas con encabezado por grado · `filaGrado(g,cols)` fila de grado en tablas · `gradoChip(g)` etiqueta de color junto al nombre · `subtabsGradoHTML` subpestañas Multigrado | 1° | 2° | 3° · `renderHistorial` historiales agrupados por día/semana con "Ver más".

### Firestore paths
```
/users/{uid}/perfil/datos     → escuelaData, cicloActivo, ciclos[]
/users/{uid}/alumnos/         → datos personales del alumno
/users/{uid}/asistencias/     → {alumno, fecha, estado, campo, ciclo}
/users/{uid}/tareas/          → {alumno, fecha, campo, estado, ciclo}
/users/{uid}/evaluaciones/    → {alumno, fecha, tipo, nombre, cal, subtipo?, ciclo}
/users/{uid}/puntos/          → {alumno, fecha, tipo, categoria, valor, ciclo}
/users/{uid}/bitacora/        → {alumno, fecha, tipo, texto, ciclo}
```

### Pendientes
1. **Plan Analítico** — módulo para el documento SEP que se entrega al supervisor. Bloqueado hasta que César defina la estructura con la nueva escuela Teocalli. Referencia local: `Downloads/Libro_Planeacion_Anual_Teocalli.docx`
2. ~~Diagnóstico en pantalla Inicio~~ — hecho (resumen de diagnóstico del grupo en Inicio).
3. Ajustes y bugs que surjan en el ciclo escolar real 2026-2027
4. **Respaldos automáticos** de Firestore (datos sensibles de menores: CURP, médicos, NEE). Hoy solo existe "Exportar datos" manual. — siguiente en la lista (2026-09-25)
5. **Limpiar código comercial sin uso** (planes/trial/candados, panel directivo, app supervisor): ~230 referencias.
6. A futuro: separar CSS/JS del `index.html` (~9,800 líneas) y agregar pruebas básicas.
7. **Rol observador / supervisor (solo lectura)** — ligado a la Alternativa 4 de la tesis y al piloto del Cap. IV: usuario que ve datos sin editar, reglas de Firestore que lo garanticen y nombres anonimizados. Pendiente.
8. **Cuenta demo con datos ficticios** para mostrar la app al asesor / colegas sin exponer menores. Pendiente.

### Modo privado (ojito 👁️)
Botón en la barra superior (`toggleModoAnon`). Muestra alumnos como "Alumno 01…" (número de lista) y oculta tutores, teléfonos, CURP, dirección, notas médicas y NEE. Solo cambia la vista; no toca Firestore. Preferencia por dispositivo en `localStorage['gis-anon']`. En Configuración > Alumnos bloquea la edición mientras está activo.
**En pantallas nuevas**: mostrar nombres siempre con `fmtNombre(n)` / `nomV(n)` / `initials(n)` y datos sensibles con `datoV(v)`; nunca `a.n` directo. Si la pantalla se dibuja una vez y se guarda, agregar su render a `toggleModoAnon`.

### Nota técnica
Funciones llamadas desde `onclick`/`onchange` en el HTML deben ser globales: definirlas como `window.fn=function…` o agregarlas al `Object.assign(window,{…})` al final del `<script type="module">`. Si no, fallan con ReferenceError.

### Materiales de clase (`materiales/`) — independientes de GIS
Páginas sueltas para el aula, fuera de `public/` (no se despliegan con Firebase). Ver `materiales/README.md`.
- `duelo-teocalli/index.html`: concurso «100 estudiantes dijeron» para proyectar; un solo archivo, offline, lo controla solo el docente. Menú «Cultura general» con temas (`TEMAS` en el código, cada uno con colores propios) y carga de temas `.json` (`temas/plantilla-tema.json`, mínimo 6 preguntas). Cada pregunta: 5 respuestas que suman 100 con sinónimos. Guardado en `localStorage['duelo-teocalli-v2']`.
- Para convertir una clase (p. ej. un .pptx) en tema: preguntas abiertas «Menciona…», solo con contenido de la clase; ejemplo en `temas/cuerpo-humano.json`.
- `retos-vs/index.html`: «100 Estudiantes · Retos VS» (antes english-verbs) — temas en `TEMAS_EN` agrupados por `materia`: parejas de 30 (`es` se muestra, `en` es la respuesta; `pista`/`evita` para ambiguas; temas no de inglés definen `rn`, `lab`, `rd` y `keepEs`) y `mate` (`math:true`, `buildMathPlan` genera 30 operaciones al azar con `RONDAS_MATE`). 4 rondas (10 ida, 10 vuelta, 5 completar, 5 final) sin repetir; puntos 10/10/15/20, robo, temporizador, personajes 1-3, opciones de colores. Guardado en `localStorage['retos-vs-100-v1']`.
- `cuadernillo-colon/index.html`: examen en video de una sola entrega por teléfono (se publica en Netlify).
- Al editar el Duelo: comprobar que ningún sinónimo choque con otra respuesta (`matchAnswer`) y que el menú quepa a 1366×768.

### Flujo multi-máquina (laptop escuela ↔ Leviatan casa)
`git pull` al empezar · commit + `git push` al terminar · `firebase deploy --only hosting` SOLO después del push (nunca publicar sin subir a GitHub).

### Skill routing
Cuando el request del usuario coincida con un skill disponible, invocarlo vía Skill tool:
- Product ideas/brainstorming → `/office-hours`
- Strategy/scope → `/plan-ceo-review`
- Arquitectura → `/plan-eng-review`
- Diseño → `/design-consultation` o `/plan-design-review`
- Review completo → `/autoplan`
- Bugs/errores → `/investigate`
- QA → `/qa` o `/qa-only`
- Code review → `/review`
- Pulido visual → `/design-review`
- Ship/deploy → `/ship` o `/land-and-deploy`
- Guardar contexto → `/context-save`
- Restaurar contexto → `/context-restore`
- Spec/issue → `/spec`

### Biblioteca Pedagógica (proyecto aparte — 2026-11-27)
Biblioteca personal de materiales docentes (nombre provisional). App en `biblioteca/` (modo local por defecto; nube sin activar). **Al retomar, leer primero `docs/biblioteca/ESTADO.md`** y luego `docs/biblioteca/README.md`.
- Pruebas: `cd biblioteca && npm test && node tests/e2e.mjs`.
- Proyecto Firebase propio: `biblioteca-pedagogica-5152b` (plan gratis; archivos en el Google Drive de César). URL: https://biblioteca-pedagogica-5152b.web.app
- **Cuando César diga «publica la biblioteca»** (en su computadora): `git fetch origin` → usar la rama donde esté `biblioteca/` (hoy `claude/biblioteca-pedagogica-fase-1-5avy80`, o `main` si ya se fusionó el PR #4) y `git pull` → `cd biblioteca` → `npm test` → `firebase login` solo si lo pide → `firebase deploy --only firestore:rules,hosting --project biblioteca-pedagogica-5152b`. Nunca desplegar `--only hosting` desde la raíz para esto (eso publica GIS). Después pedirle que abra la URL y pulse «Entrar con Google»: la primera cuenta que entra queda como dueña.
- Trabajar una fase a la vez; no avanzar sin indicación de César.
- No modificar GIS (`public/`) por la biblioteca sin autorización.
- El repo es **público**: no guardar aquí inventarios, rutas ni nombres de archivo con datos de menores.
