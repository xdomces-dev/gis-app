// Configuración de la biblioteca.
//
// backend:
//   'local'    → datos en este navegador (IndexedDB). No usa servicios en la nube. ES EL VALOR ACTUAL.
//   'firebase' → Firebase Auth + Firestore + Storage en el PROYECTO PROPIO de la biblioteca
//                (separado de GIS, D-15). Activarlo cuando exista ese proyecto y César lo autorice
//                (Storage exige el plan Blaze; ver biblioteca/README.md › Activar la nube).
//
// OWNER_UID: UID de la cuenta de César. Si se llena, cualquier otra cuenta es rechazada en la app.
//   La protección real está en las reglas (storage.rules y firestore). Este UID no es secreto.
//
// La configuración de Firebase es pública por diseño (igual que en GIS). No poner aquí
// claves privadas, cuentas de servicio ni claves de IA.

export const CONFIG = {
  backend: 'local',
  OWNER_UID: '',
  firebase: {
    // Proyecto PROPIO de la biblioteca (no el de GIS). Copiar de Firebase Console ›
    // Configuración del proyecto › Tus apps › App web. Estos valores son públicos por diseño.
    apiKey: 'PENDIENTE',
    authDomain: 'PROYECTO_PENDIENTE.firebaseapp.com',
    projectId: 'PROYECTO_PENDIENTE',
    storageBucket: 'PROYECTO_PENDIENTE.firebasestorage.app',
    appId: 'PENDIENTE',
  },
  // Tamaño máximo por archivo (debe coincidir con storage.rules).
  maxBytesArchivo: 200 * 1024 * 1024,
};
