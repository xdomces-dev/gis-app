// Pruebas de firestore.rules (proyecto de la biblioteca) en el emulador. Se ejecuta desde tests/nube/correr.sh.
import { initializeTestEnvironment, assertSucceeds, assertFails } from '@firebase/rules-unit-testing';
import { readFileSync } from 'node:fs';
import { doc, setDoc, getDoc, updateDoc, deleteDoc, collection, getDocs } from 'firebase/firestore';
const env = await initializeTestEnvironment({ projectId: 'demo-biblioteca', firestore: { rules: readFileSync('firestore.rules', 'utf8'), host: '127.0.0.1', port: 8080 } });
const cesar = env.authenticatedContext('cesar123').firestore();
const otro = env.authenticatedContext('otro456').firestore();
const anon = env.unauthenticatedContext().firestore();
const ref = (db, uid, col, id) => doc(db, 'users', uid, col, id);
const dueno = (db) => doc(db, 'config', 'dueno');
const casos = [
  ['antes de reclamar, nadie lee la biblioteca', () => assertFails(getDoc(ref(cesar, 'cesar123', 'bib_recursos', 'x')))],
  ['no se puede reclamar con el UID de otro', () => assertFails(setDoc(dueno(otro), { uid: 'cesar123' }))],
  ['César reclama la biblioteca (primera cuenta)', () => assertSucceeds(setDoc(dueno(cesar), { uid: 'cesar123', desde: 'hoy' }))],
  ['nadie puede volver a reclamarla', () => assertFails(setDoc(dueno(otro), { uid: 'otro456', desde: 'hoy' }))],
  ['ni César puede cambiar o borrar el dueño', async () => { await assertFails(updateDoc(dueno(cesar), { uid: 'otro456' })); await assertFails(deleteDoc(dueno(cesar))); }],
  ['César crea un recurso', () => assertSucceeds(setDoc(ref(cesar, 'cesar123', 'bib_recursos', 'rec_1'), { id: 'rec_1', titulo: 'A' }))],
  ['César lo lee y lista', async () => { await assertSucceeds(getDoc(ref(cesar, 'cesar123', 'bib_recursos', 'rec_1'))); await assertSucceeds(getDocs(collection(cesar, 'users', 'cesar123', 'bib_recursos'))); }],
  ['César lo actualiza', () => assertSucceeds(updateDoc(ref(cesar, 'cesar123', 'bib_recursos', 'rec_1'), { titulo: 'B' }))],
  ['César NO borra', () => assertFails(deleteDoc(ref(cesar, 'cesar123', 'bib_recursos', 'rec_1')))],
  ['id interno distinto del documento: rechazado', () => assertFails(setDoc(ref(cesar, 'cesar123', 'bib_recursos', 'rec_2'), { id: 'otro', titulo: 'X' }))],
  ['César NO escribe fuera de bib_*', () => assertFails(setDoc(ref(cesar, 'cesar123', 'alumnos', 'a1'), { id: 'a1' }))],
  ['Otra cuenta NO lee lo de César', () => assertFails(getDoc(ref(otro, 'cesar123', 'bib_recursos', 'rec_1')))],
  ['Otra cuenta NO escribe ni en su carpeta', () => assertFails(setDoc(ref(otro, 'otro456', 'bib_recursos', 'r'), { id: 'r' }))],
  ['Sin sesión NO lee', () => assertFails(getDoc(ref(anon, 'cesar123', 'bib_recursos', 'rec_1')))],
];
let fallas = 0;
for (const [n, f] of casos) { try { await f(); console.log('✓ firestore:', n); } catch (e) { fallas++; console.log('✗ firestore:', n, e.message); } }
await env.clearFirestore(); // no dejar datos de prueba para el flujo siguiente
await env.cleanup();
process.exit(fallas ? 1 : 0);
