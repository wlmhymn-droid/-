// firebase/firebase-client.js
import "./firebase.js";
import "./save.js";
import { watchAuthState } from "./auth.js";

if (!window.__FIREBASE_AUTH_WATCHER_STARTED__) {
  window.__FIREBASE_AUTH_WATCHER_STARTED__ = true;
  watchAuthState((user) => {
    console.log("Auth state:", user ? user.uid : "signed out");
  });
}
