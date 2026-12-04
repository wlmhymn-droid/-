// firebase/firebase.js
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import {
  initializeAuth,
  indexedDBLocalPersistence,
  browserLocalPersistence,
  browserPopupRedirectResolver,
  GoogleAuthProvider
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import {
  initializeFirestore,
  getFirestore,
  persistentLocalCache,
  persistentMultipleTabManager
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const defaultFirebaseConfig = {
  apiKey: "AIzaSyDxqcSLNDfHlp2ifT_uAo40NmO7aLg_SKI",
  authDomain: "battlepanic-5ce76.firebaseapp.com",
  projectId: "battlepanic-5ce76",
  storageBucket: "battlepanic-5ce76.firebasestorage.app",
  messagingSenderId: "667500049822",
  appId: "1:667500049822:web:0b786319ea0206e3efd28f"
};

const firebaseConfig =
  window.__FIREBASE_CONFIG__ ||
  window.FIREBASE_CONFIG ||
  defaultFirebaseConfig;

export const app = initializeApp(firebaseConfig);

export const auth = initializeAuth(app, {
  persistence: [indexedDBLocalPersistence, browserLocalPersistence],
  popupRedirectResolver: browserPopupRedirectResolver
});

let firestoreDb;
try {
  firestoreDb = initializeFirestore(app, {
    localCache: persistentLocalCache({
      tabManager: persistentMultipleTabManager()
    })
  });
} catch (_) {
  firestoreDb = getFirestore(app);
}

export const db = firestoreDb;

export const provider = new GoogleAuthProvider();
provider.setCustomParameters({ prompt: "select_account" });
provider.addScope("profile");
provider.addScope("email");
