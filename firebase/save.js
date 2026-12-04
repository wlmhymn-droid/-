// firebase/save.js
import { auth, db } from "./firebase.js";
import {
  doc,
  getDoc,
  setDoc,
  collection,
  getDocs,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const LOCAL_PREFIX = "bp_save_v1_";
let lastLoadedPayload = null;

function sanitizeKey(key) {
  return String(key || "autosave").replace(/[^a-zA-Z0-9_-]/g, "_");
}

function getGamePlayer() {
  return document.getElementById("gamePlayer");
}

function callGame(methodName, payload, retries = 10) {
  try {
    const swf = getGamePlayer();
    if (swf && typeof swf[methodName] === "function") {
      swf[methodName](payload);
      return true;
    }
  } catch (error) {
    console.warn(`Could not call SWF method ${methodName}`, error);
  }

  // إذا لم يكتمل تحميل الـ SWF بعد، أعد المحاولة خلال ثوانٍ قليلة
  if (retries > 0) {
    setTimeout(() => callGame(methodName, payload, retries - 1), 500);
  }
  return false;
}

function parseJsonMaybe(value) {
  if (typeof value !== "string") {
    return value;
  }
  try {
    return JSON.parse(value);
  } catch (_) {
    return value;
  }
}

function writeLocalSave(key, data, synced = false) {
  try {
    localStorage.setItem(
      LOCAL_PREFIX + key,
      JSON.stringify({ key, data, updatedAt: Date.now(), synced })
    );
  } catch (error) {
    console.warn("Local save failed", error);
  }
}

function readLocalSave(key) {
  try {
    const raw = localStorage.getItem(LOCAL_PREFIX + key);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch (error) {
    console.warn("Local load failed", error);
    return null;
  }
}

function serializeForGame(save) {
  if (save === null || save === undefined) {
    return null;
  }
  return typeof save === "string" ? save : JSON.stringify(save);
}

export async function saveCloudData(key = "autosave", jsonData = {}) {
  const safeKey = sanitizeKey(key);
  const data = parseJsonMaybe(jsonData);

  // 1) احفظ محلياً دائماً أولاً حتى لا يضيع أي تقدم
  writeLocalSave(safeKey, data, false);

  const user = auth.currentUser;
  if (!user) {
    console.warn("Saved locally only (user not signed in yet).");
    callGame("onSaveSaved", JSON.stringify({ key: safeKey, storage: "local" }));
    return data;
  }

  // 2) ارفع الحفظ للسحابة
  const saveRef = doc(db, "users", user.uid, "saves", safeKey);
  try {
    await setDoc(
      saveRef,
      {
        key: safeKey,
        data,
        ownerUid: user.uid,
        updatedAt: serverTimestamp()
      },
      { merge: true }
    );

    writeLocalSave(safeKey, data, true);
    callGame("onSaveSaved", JSON.stringify({ key: safeKey, storage: "cloud" }));
    return data;
  } catch (error) {
    console.error("Cloud save failed (local backup kept):", error);
    callGame("onSaveError", error.message || String(error));
    return data;
  }
}

export async function loadCloudData(key = "autosave") {
  const safeKey = sanitizeKey(key);
  const user = auth.currentUser;
  const localRecord = readLocalSave(safeKey);

  // إذا لم يسجل الدخول بعد، رجّع الحفظ المحلي إن وجد
  if (!user) {
    const localData = localRecord ? localRecord.data : null;
    lastLoadedPayload = serializeForGame(localData);
    callGame("onSaveLoaded", lastLoadedPayload);
    return localData;
  }

  try {
    const snap = await getDoc(doc(db, "users", user.uid, "saves", safeKey));

    if (snap.exists() && snap.data().data !== undefined && snap.data().data !== null) {
      const cloudData = snap.data().data;
      writeLocalSave(safeKey, cloudData, true);
      lastLoadedPayload = serializeForGame(cloudData);
      callGame("onSaveLoaded", lastLoadedPayload);
      return cloudData;
    }

    // لا يوجد حفظ سحابي بعد، لكن يوجد حفظ محلي -> ارفعه للسحابة
    if (localRecord && localRecord.data !== null && localRecord.data !== undefined) {
      await saveCloudData(safeKey, localRecord.data);
      lastLoadedPayload = serializeForGame(localRecord.data);
      callGame("onSaveLoaded", lastLoadedPayload);
      return localRecord.data;
    }

    lastLoadedPayload = null;
    callGame("onSaveLoaded", null);
    return null;
  } catch (error) {
    console.error("Cloud load failed, falling back to local save:", error);
    const fallbackData = localRecord ? localRecord.data : null;
    lastLoadedPayload = serializeForGame(fallbackData);
    callGame("onSaveLoaded", lastLoadedPayload);
    callGame("onSaveError", error.message || String(error));
    return fallbackData;
  }
}

export async function getBackupList() {
  const user = auth.currentUser;
  if (!user) {
    callGame("onBackupList", "[]");
    return [];
  }

  try {
    const colRef = collection(db, "users", user.uid, "saves");
    const snapshot = await getDocs(colRef);
    const list = snapshot.docs.map((d) => ({
      key: d.id,
      updatedAt: d.data().updatedAt?.toMillis?.() || null
    }));

    callGame("onBackupList", JSON.stringify(list));
    return list;
  } catch (error) {
    console.error("Failed to fetch backup list:", error);
    callGame("onBackupList", "[]");
    return [];
  }
}

export function getLastLoadedSave() {
  return lastLoadedPayload;
}

window.saveCloudData = saveCloudData;
window.loadCloudData = loadCloudData;
window.getBackupList = getBackupList;
window.getLastLoadedSave = getLastLoadedSave;
