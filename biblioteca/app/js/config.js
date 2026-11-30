// Configuración de la biblioteca.
//
// backend:
//   'local'    → datos en este navegador (IndexedDB). No usa servicios en la nube (pruebas: ?backend=local).
//   'firebase' → VALOR ACTUAL. Firebase Auth + Firestore en el PROYECTO PROPIO de la biblioteca
//                (separado de GIS, D-15). Activarlo cuando exista ese proyecto y César lo autorice
//                (Storage exige el plan Blaze; ver biblioteca/README.md › Activar la nube).
//
// OWNER_UID: UID de la cuenta de César. Si se llena, cualquier otra cuenta es rechazada en la app.
//   La protección real está en las reglas (storage.rules y firestore). Este UID no es secreto.
//
// La configuración de Firebase es pública por diseño (igual que en GIS). No poner aquí
// claves privadas, cuentas de servicio ni claves de IA.

export const CONFIG = {
  backend: 'firebase',
  OWNER_UID: '',
  // Dónde van los archivos en modo nube: 'drive' (Google Drive de César, D-17; Firebase gratis)
  // o 'storage' (Cloud Storage for Firebase, requiere plan Blaze).
  archivos: 'drive',
  google: {
    // Google Cloud Console › APIs y servicios › Credenciales › ID de cliente de OAuth (aplicación web).
    // Es público por diseño. Ver biblioteca/README.md › Activar la nube.
    clientId: '681629260053-nat8hgj4c7mvmki21nff31unad0keeth.apps.googleusercontent.com',
  },
  firebase: {
    // Proyecto PROPIO de la biblioteca (no el de GIS). Copiar de Firebase Console ›
    // Configuración del proyecto › Tus apps › App web. Estos valores son públicos por diseño.
    apiKey: 'AIzaSyBc3_9An3Z3snegefmjupxDqENqxaicJVE',
    authDomain: 'biblioteca-pedagogica-5152b.firebaseapp.com',
    projectId: 'biblioteca-pedagogica-5152b',
    storageBucket: 'biblioteca-pedagogica-5152b.firebasestorage.app',
    messagingSenderId: '681629260053',
    appId: '1:681629260053:web:e16cb49dc6922414d5b11c',
  },
  // Tamaño máximo por archivo (debe coincidir con storage.rules).
  maxBytesArchivo: 200 * 1024 * 1024,
};
