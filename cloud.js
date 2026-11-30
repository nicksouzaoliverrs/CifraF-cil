// Firebase (login Google + Firestore da equipe). Carrega só se firebase-config.js estiver preenchido.
import { firebaseConfig } from './firebase-config.js';

const V = '10.14.1';
export const cloudEnabled = !!(firebaseConfig && firebaseConfig.apiKey && !String(firebaseConfig.apiKey).startsWith('COLE'));
let A, Au, Fs, auth, db, unsub;

export async function initCloud({ onUser, onDocs, onError }) {
  if (!cloudEnabled) return false;
  try {
    const base = `https://www.gstatic.com/firebasejs/${V}/`;
    [A, Au, Fs] = await Promise.all([import(base + 'firebase-app.js'), import(base + 'firebase-auth.js'), import(base + 'firebase-firestore.js')]);
    const app = A.initializeApp(firebaseConfig);
    auth = Au.getAuth(app);
    try {
      db = Fs.initializeFirestore(app, { localCache: Fs.persistentLocalCache({ tabManager: Fs.persistentMultipleTabManager() }) });
    } catch { db = Fs.getFirestore(app); }
    Au.getRedirectResult(auth).catch(() => {});
    Au.onAuthStateChanged(auth, u => {
      if (unsub) { unsub(); unsub = null; }
      onUser(u ? { uid: u.uid, name: u.displayName || u.email, email: u.email } : null);
      if (u) {
        unsub = Fs.onSnapshot(Fs.collection(db, 'cifras'),
          snap => onDocs(snap.docChanges().map(d => ({ type: d.type, id: d.doc.id, data: d.doc.data() }))),
          err => onError(err));
      }
    });
    return true;
  } catch (e) { onError(e); return false; }
}

export async function login() {
  const p = new Au.GoogleAuthProvider();
  try { await Au.signInWithPopup(auth, p); }
  catch (e) {
    if (e.code === 'auth/popup-blocked' || e.code === 'auth/operation-not-supported-in-this-environment') await Au.signInWithRedirect(auth, p);
    else if (e.code !== 'auth/popup-closed-by-user' && e.code !== 'auth/cancelled-popup-request') throw e;
  }
}
export const logout = () => Au.signOut(auth);

export function pushCifra(c, user) {
  return Fs.setDoc(Fs.doc(db, 'cifras', c.id), {
    title: c.title || '', artist: c.artist || '', key: c.key || '', body: c.body || '',
    ownerUid: c.ownerUid || user.uid, ownerName: c.ownerName || user.name || '',
    updatedAt: c.updatedAt || Date.now(),
  });
}
export const removeCifra = id => Fs.deleteDoc(Fs.doc(db, 'cifras', id));
