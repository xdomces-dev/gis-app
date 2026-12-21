// Almacén en la nube: Firebase Auth + Firestore (plan gratis Spark) para el catálogo.
// Archivos (config.archivos):
//   'drive'   → Google Drive de César (D-17, decisión actual). Firebase no requiere pago.
//   'storage' → Cloud Storage for Firebase (requiere plan Blaze). Se conserva como alternativa.
//
// Rutas:
//   Firestore: users/{uid}/bib_<coleccion>/{id}  (firestore.rules)
//   Drive:     carpeta «Biblioteca Pedagógica (archivos de la app)», ruta «drive:<id>»
//   Storage:   biblioteca/{uid}/{recursoId}/{versionId}/{archivoId}.{ext}  (storage.rules)

import { crearArchivosDrive, SinTokenDrive } from './drive.js';
import { pedirToken, tokenGuardado, olvidarToken } from './google-token.js';

const SDK = 'https://www.gstatic.com/firebasejs/10.12.0';

export function crearAlmacenFirebase(config) {
  let fb = null; // módulos cargados
  let auth, db, storage, user = null;
  const usaDrive = config.archivos !== 'storage';

  const colRef = (n) => fb.fs.collection(db, 'users', user.uid, 'bib_' + n);
  const docRef = (n, id) => fb.fs.doc(db, 'users', user.uid, 'bib_' + n, id);
  const objRef = (ruta) => fb.st.ref(storage, `biblioteca/${user.uid}/${ruta}`);

  const drive = usaDrive ? crearArchivosDrive({
    obtenerToken: async () => { const t = tokenGuardado(); if (!t) throw new SinTokenDrive(); return t; },
  }) : null;

  const PRIVADA = 'Esta biblioteca es privada. La cuenta con la que entraste no tiene acceso.';
  function verificarDueno(u) {
    if (u && config.OWNER_UID && u.uid !== config.OWNER_UID) throw new Error(PRIVADA);
  }

  /**
   * La primera cuenta que entra queda registrada como dueña (/config/dueno). Las reglas
   * impiden cambiarlo después. Devuelve true si esta cuenta acaba de reclamar la biblioteca.
   */
  async function asegurarDueno(u) {
    const ref = fb.fs.doc(db, 'config', 'dueno');
    const snap = await fb.fs.getDoc(ref);
    if (snap.exists()) {
      if (snap.data().uid !== u.uid) throw new Error(PRIVADA);
      return false;
    }
    await fb.fs.setDoc(ref, { uid: u.uid, desde: new Date().toISOString() });
    return true;
  }

  const api = {
    tipo: 'firebase',
    descripcion: usaDrive ? 'Nube (Firebase + Google Drive)' : 'Nube (Firebase)',
    requiereLogin: true,
    loginGoogle: usaDrive && !config.emuladores,

    async cargarSDK() {
      if (fb) return;
      if (!config.emuladores && /PENDIENTE/.test(JSON.stringify(config.firebase))) {
        throw new Error('Falta la configuración del proyecto de Firebase de la biblioteca en app/js/config.js (ver biblioteca/README.md › Activar la nube).');
      }
      const mods = [import(`${SDK}/firebase-app.js`), import(`${SDK}/firebase-auth.js`), import(`${SDK}/firebase-firestore.js`)];
      if (!usaDrive) mods.push(import(`${SDK}/firebase-storage.js`));
      const [app, au, fs, st] = await Promise.all(mods);
      fb = { app, au, fs, st };
      const a = app.initializeApp(config.firebase, 'biblioteca');
      auth = au.getAuth(a);
      db = fs.initializeFirestore(a, { localCache: fs.persistentLocalCache() });
      if (!usaDrive) storage = st.getStorage(a);
      if (config.emuladores) {
        // Solo para pruebas locales (proyecto demo-*): nunca toca el proyecto real.
        au.connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
        fs.connectFirestoreEmulator(db, '127.0.0.1', 8080);
        if (!usaDrive) st.connectStorageEmulator(storage, '127.0.0.1', 9199);
      }
    },

    /** Espera la sesión. Devuelve el usuario o null si no hay sesión. */
    async iniciar() {
      await this.cargarSDK();
      user = await new Promise(res => { const off = fb.au.onAuthStateChanged(auth, u => { off(); res(u); }); });
      if (user) {
        try { verificarDueno(user); api.reclamada = await asegurarDueno(user); }
        catch (e) { await fb.au.signOut(auth); user = null; throw e; }
      }
      return user;
    },

    /** Correo y contraseña (modo Storage y pruebas con emuladores). */
    async entrar(correo, contrasena) {
      await this.cargarSDK();
      const cred = await fb.au.signInWithEmailAndPassword(auth, correo, contrasena);
      try { verificarDueno(cred.user); api.reclamada = await asegurarDueno(cred.user); } catch (e) { await fb.au.signOut(auth); throw e; }
      user = cred.user;
      return user;
    },

    /**
     * Un solo clic: Google da el permiso de Drive (drive.file) y con ese mismo token
     * se inicia la sesión en Firebase. Debe llamarse desde un clic.
     */
    async entrarConGoogle() {
      await this.cargarSDK();
      const token = await pedirToken(config.google.clientId, { prompt: 'select_account' });
      const cred = await fb.au.signInWithCredential(auth, fb.au.GoogleAuthProvider.credential(null, token));
      try { verificarDueno(cred.user); api.reclamada = await asegurarDueno(cred.user); } catch (e) { await fb.au.signOut(auth); olvidarToken(); throw e; }
      user = cred.user;
      return user;
    },

    /** ¿Falta el permiso de Drive en esta pestaña? (el token dura ~1 hora) */
    necesitaDrive() { return usaDrive && !tokenGuardado(); },

    /** Renueva el permiso de Drive sin volver a elegir cuenta. Debe llamarse desde un clic. */
    async reconectarDrive() { await pedirToken(config.google.clientId, { prompt: '', pista: user?.email || '' }); },

    async salir() { await fb.au.signOut(auth); olvidarToken(); user = null; },

    usuario() { return user ? { uid: user.uid, email: user.email } : null; },

    async listar(n) {
      const snap = await fb.fs.getDocs(colRef(n));
      return snap.docs.map(d => ({ ...d.data(), id: d.id }));
    },
    async guardar(n, obj) {
      if (!obj.id) throw new Error('Falta id');
      await fb.fs.setDoc(docRef(n, obj.id), limpiar(obj));
      return obj;
    },
    async actualizar(n, id, parche) { await fb.fs.updateDoc(docRef(n, id), limpiar(parche)); },

    async subirArchivo(ruta, blob, meta = {}) {
      if (drive) return drive.subirArchivo(ruta, blob, meta);
      const esHTML = /\.html?$/i.test(ruta) || meta.mime === 'text/html';
      await fb.st.uploadBytes(objRef(ruta), blob, {
        contentType: meta.mime || blob.type || 'application/octet-stream',
        // Un HTML nunca se abre directamente desde el almacén: se descarga.
        contentDisposition: esHTML ? 'attachment' : undefined,
        customMetadata: { recursoId: meta.recursoId || '', hash: meta.hash || '' },
      });
      return { ruta };
    },
    async urlArchivo(ruta) { return drive ? drive.urlArchivo(ruta) : fb.st.getDownloadURL(objRef(ruta)); },
    // getBlob de Storage necesita CORS en el bucket (ver biblioteca/README.md).
    async leerArchivo(ruta) { return drive ? drive.leerArchivo(ruta) : fb.st.getBlob(objRef(ruta)); },
    async existeArchivo(ruta) {
      if (drive) return drive.existeArchivo(ruta);
      try { await fb.st.getMetadata(objRef(ruta)); return true; } catch { return false; }
    },
  };
  return api;
}

// Firestore no acepta undefined.
function limpiar(o) {
  return JSON.parse(JSON.stringify(o));
}
