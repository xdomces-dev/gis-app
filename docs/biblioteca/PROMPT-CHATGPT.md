# Prompt para pasar materiales de ChatGPT a la biblioteca

**Cómo se usa**
1. Abrir ChatGPT (de preferencia la misma conversación donde se hizo el inventario anterior) y pegar el prompt de abajo.
2. Descargar el ZIP que entregue.
3. Abrir <https://biblioteca-pedagogica-5152b.web.app> › **Respaldo › Importar** › elegir el ZIP.
4. La biblioteca crea las fichas (todo «pendiente de revisión») y pone cada archivo en su ficha. Repetir el mismo ZIP no duplica.

ChatGPT no puede entrar a la biblioteca: solo prepara el ZIP; la subida la hace César.
También se acepta el `inventario.json` solo (sin archivos): crea las fichas con «archivo pendiente».

Cómo empareja la app cada archivo del ZIP con su ficha (del más seguro al menos): carpeta `archivos/<id>/…` → SHA-256 → mismo nombre y mismo tamaño. Lo que no empareja se informa y **no** se importa.

---

## Prompt (copiar desde aquí)

```
Necesito que prepares un paquete para importar a mi Biblioteca Pedagógica
(https://biblioteca-pedagogica-5152b.web.app). Tú no entras a la biblioteca: solo
preparas un ZIP que yo voy a subir.

ENTREGA: un ZIP descargable llamado Biblioteca_ChatGPT_lote1.zip con:
1. inventario.json en el mismo formato del inventario que ya me hiciste
   (schema_version "1.0", con bloques, archivos, miembros_zip, relaciones, pendientes).
   - Cada archivo con un id único (p. ej. GEO01-01). Si un archivo ya estaba en el
     inventario anterior, usa EXACTAMENTE el mismo id y el mismo library_file_id.
   - En cada archivo: bytes = tamaño real y sha256 del archivo.
   - archivos_binarios_incluidos: true.
2. Carpeta archivos/ con el archivo ORIGINAL de cada registro, en la ruta
   archivos/<id>/<nombre_archivo exacto>. Bytes sin modificar: no convertir, no
   recomprimir, no renombrar, no editar.

QUÉ INCLUIR: los materiales docentes que estén en mis conversaciones y en la biblioteca
de archivos de ChatGPT (presentaciones, cuadernillos, juegos HTML, imágenes, fichas,
exámenes, rúbricas, planeaciones, prompts útiles). Si para leer un archivo necesitas que
yo lo adjunte a esta conversación, dime cuáles y espera.

REGLAS:
- Nada de datos personales de alumnos (nombres, listas, calificaciones, fotos, CURP,
  datos médicos). Si un material los tiene, NO lo metas; anótalo en "pendientes" con su
  nombre y el motivo.
- No marques nada como aprobado ni como versión elegida: estado_aprobacion
  "pendiente_de_verificar". Eso lo decido yo en la biblioteca.
- No inventes fechas, grados, asignaturas ni uso en clase. Si no consta, déjalo vacío o
  null. Escuela y ciclo van solo como contexto.
- Si hay varias versiones de un material, inclúyelas todas (también borradores) y
  relaciónalas en "relaciones" con tipo "variantes_con_cambios".
- Juegos o páginas HTML: incluye el archivo completo y, si usa otros archivos (imágenes,
  .json, audio), ponlos en la misma carpeta archivos/<id>/.
- Solo archivos reales. No reconstruyas de memoria un archivo que no tienes. Si no puedes
  adjuntar uno, regístralo igual en inventario.json con su url_fuente_privada, sin
  archivo, y explícalo en "pendientes".
- Si el ZIP pasa de unos 200 MB, divídelo en varios (lote1, lote2…). Cada ZIP lleva su
  propio inventario.json con lo que contiene.

AL TERMINAR dime: cuántos archivos van en el ZIP, cuáles quedaron solo como enlace y
por qué, y qué dejaste fuera por tener datos de alumnos.
```
