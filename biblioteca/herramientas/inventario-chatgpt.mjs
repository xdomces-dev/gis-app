#!/usr/bin/env node
// Convierte un inventario hecho en ChatGPT (schema_version 1.0: bloques, archivos, miembros_zip, relaciones)
// al formato de catálogo de la biblioteca (biblioteca-catalogo/1), para importarlo en la app:
// Respaldo › Importar.
//
// Reglas (de las instrucciones del propio inventario y de docs/biblioteca/BIBLIOTECARIO.md):
// - El inventario NO trae los archivos: cada archivo queda como ENLACE PRIVADO a ChatGPT con
//   «pendienteBinario: true». No se simula que estén guardados.
// - Nada queda aprobado: todas las versiones «pendiente de revisión»; todo lo clasificado, con origen «ia».
// - Fechas, grados y escuela no se inventan: lo desconocido queda vacío. La escuela y el ciclo del
//   inventario son contextuales (no prueban aplicación): van a la colección y a una nota, no a «usos».
// - IDs deterministas a partir de library_file_id → importar dos veces no duplica.
// - Las coincidencias SHA-256 solo prueban bytes idénticos.
//
// Uso:  node herramientas/inventario-chatgpt.mjs inventario.json --salida <carpeta privada>
// Genera: catalogo-<lote>.json (para importar) y simulacion.md (qué se creará y qué queda pendiente).

import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { dentroDeRepoPublico } from './inventario.mjs';
import { convertirInventario, simulacionMarkdown } from '../app/js/inventario-chatgpt.js';

export { convertirInventario, simulacionMarkdown };

const esPrincipal = process.argv[1] && resolve(process.argv[1]) === resolve(new URL(import.meta.url).pathname);
if (esPrincipal) {
  const args = process.argv.slice(2);
  const entrada = args.find(a => !a.startsWith('--'));
  const i = args.indexOf('--salida');
  const salida = i >= 0 ? args[i + 1] : '';
  if (!entrada || !salida) { console.log('Uso: node herramientas/inventario-chatgpt.mjs inventario.json --salida <carpeta privada>'); process.exit(1); }
  if (dentroDeRepoPublico(resolve(salida))) { console.error('La salida está dentro del repositorio público. Elige una carpeta privada.'); process.exit(1); }
  const inv = JSON.parse(readFileSync(entrada, 'utf8'));
  const r = convertirInventario(inv);
  mkdirSync(salida, { recursive: true });
  const archivo = join(salida, `catalogo-inventario-${r.lote}.json`);
  writeFileSync(archivo, JSON.stringify(r.catalogo, null, 2));
  writeFileSync(join(salida, 'simulacion.md'), simulacionMarkdown(r, inv));
  console.log(simulacionMarkdown(r, inv));
  console.log('Catálogo para importar:', archivo);
}
