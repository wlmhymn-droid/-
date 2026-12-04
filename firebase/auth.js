// firebase/auth.js
import { auth, provider } from "./firebase.js";
import { loadCloudData } from "./save.js";
import {
  signInWithPopup,
  signInWithRedirect,
  getRedirectResult,
  signInAnonymously,
  signOut,
  onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";

function callGame(methodName, payload) {
  try {
    const player = document.getElementById("gamePlayer");
    if (player && typeof player[methodName] === "function") {
      player[methodName](payload);
    }
  } catch (error) {
    console.warn(`Could not call SWF method ${methodName}`, error);
  }
}

function isCapacitorNative() {
  return !!(window.Capacitor && typeof window.Capacitor.isNativePlatform === "function" && window.Capacitor.isNativePlatform());
}

function publicUser(user) {
  return user
    ? {
        uid: user.uid,
        isAnonymous: !!user.isAnonymous,
        email: user.email || null,
        displayName: user.displayName || (user.isAnonymous ? "Guest" : null),
        photoURL: user.photoURL || null
      }
    : null;
}

// معالجة نتيجة Redirect عند العودة من صفحة جوجل على المتصفح
getRedirectResult(auth).catch((error) => {
  console.error("Google redirect sign-in failed:", error);
  callGame("onAuthError", error.message || String(error));
});

export async function loginAnonymously() {
  try {
    if (auth.currentUser) return publicUser(auth.currentUser);
    const result = await signInAnonymously(auth);
    return publicUser(result.user);
  } catch (error) {
    console.error("Anonymous sign-in failed:", error);
    callGame("onAuthError", error.message || String(error));
    return null;
  }
}

export async function loginWithGoogle() {
  if (isCapacitorNative()) {
    const msg =
      "تسجيل الدخول عبر نافذة جوجل غير مدعوم داخل WebView الأندرويد. استخدم إضافة @capacitor-firebase/authentication أو الدخول المجهول.";
    console.warn(msg);
    callGame("onAuthError", msg);
    alert(msg);
    return null;
  }

  try {
    const result = await signInWithPopup(auth, provider);
    return publicUser(result.user);
  } catch (error) {
    // إذا منع المتصفح النافذة المنبثقة، حوّل تلقائياً إلى Redirect
    if (error.code === "auth/popup-blocked" || error.code === "auth/cancelled-popup-request") {
      try {
        await signInWithRedirect(auth, provider);
        return null;
      } catch (redirectError) {
        console.error("Google redirect fallback failed:", redirectError);
        callGame("onAuthError", redirectError.message || String(redirectError));
        return null;
      }
    }

    console.error("Google sign-in failed:", error);
    callGame("onAuthError", error.message || String(error));
    alert("تعذّر تسجيل الدخول عبر جوجل: " + (error.message || String(error)));
    return null;
  }
}

export async function logout() {
  try {
    await signOut(auth);
  } catch (error) {
    console.error("Sign-out failed:", error);
    callGame("onAuthError", error.message || String(error));
  }
}

export function watchAuthState(callback = () => {}, options = { autoAnonymous: true }) {
  return onAuthStateChanged(auth, async (user) => {
    if (!user && options.autoAnonymous) {
      await loginAnonymously();
      return;
    }

    const safeUser = publicUser(user);
    callback(safeUser);
    callGame("onAuthChanged", safeUser ? JSON.stringify(safeUser) : null);

    if (user) {
      await loadCloudData("autosave");
    }
  });
}

window.loginWithGoogle = loginWithGoogle;
window.googleLogin = loginWithGoogle;
window.loginAnonymously = loginAnonymously;
window.logout = logout;
window.watchAuthState = watchAuthState;
