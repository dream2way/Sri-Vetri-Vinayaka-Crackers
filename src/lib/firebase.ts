import { initializeApp, getApps, getApp, type FirebaseApp } from "firebase/app";
import { getAnalytics, isSupported, type Analytics } from "firebase/analytics";

export const firebaseConfig = {
  apiKey: "AIzaSyC_GhzNizF_6l_UyU9Uo4AHFNDRUcMBHUA",
  authDomain: "sri-vetri-vinayaka-crackers.firebaseapp.com",
  projectId: "sri-vetri-vinayaka-crackers",
  storageBucket: "sri-vetri-vinayaka-crackers.firebasestorage.app",
  messagingSenderId: "503087674473",
  appId: "1:503087674473:web:0ad68418d44b4dbdd6def8",
  measurementId: "G-5Z7MP4EG31",
};

export const firebaseApp: FirebaseApp =
  getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);

let analyticsPromise: Promise<Analytics | null> | null = null;

export function initFirebaseAnalytics(): Promise<Analytics | null> {
  if (typeof window === "undefined") {
    return Promise.resolve(null);
  }
  if (!analyticsPromise) {
    analyticsPromise = isSupported()
      .then((supported) => (supported ? getAnalytics(firebaseApp) : null))
      .catch(() => null);
  }
  return analyticsPromise;
}
