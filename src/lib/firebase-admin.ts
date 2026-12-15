import {
  cert,
  getApp,
  getApps,
  initializeApp,
  type App,
  type ServiceAccount,
} from "firebase-admin/app";
import { getFirestore, type Firestore } from "firebase-admin/firestore";
import { getStorage, type Storage } from "firebase-admin/storage";

export const FIREBASE_PROJECT_ID =
  process.env.FIREBASE_PROJECT_ID || "sri-vetri-vinayaka-crackers";
export const FIREBASE_STORAGE_BUCKET =
  process.env.FIREBASE_STORAGE_BUCKET ||
  "sri-vetri-vinayaka-crackers.firebasestorage.app";

export const COLLECTIONS = {
  settings: "settings",
  categories: "categories",
  products: "products",
  users: "users",
  orders: "orders",
  enquiries: "enquiries",
  coupons: "coupons",
  adminActivity: "admin_activity",
} as const;

const globalForFirebase = globalThis as unknown as {
  firebaseAdminApp?: App;
  firestoreDb?: Firestore;
  firebaseStorage?: Storage;
};

function parseServiceAccount(): ServiceAccount | null {
  const raw = (process.env.FIREBASE_SERVICE_ACCOUNT_JSON || "").trim();
  if (!raw) return null;

  const jsonStr = raw.startsWith("{")
    ? raw
    : Buffer.from(raw, "base64").toString("utf8");
  return JSON.parse(jsonStr) as ServiceAccount;
}

export function getFirebaseAdminApp(): App {
  if (globalForFirebase.firebaseAdminApp) {
    return globalForFirebase.firebaseAdminApp;
  }

  if (getApps().length > 0) {
    globalForFirebase.firebaseAdminApp = getApp();
    return globalForFirebase.firebaseAdminApp;
  }

  const serviceAccount = parseServiceAccount();
  const app = serviceAccount
    ? initializeApp({
        credential: cert(serviceAccount),
        projectId: serviceAccount.projectId || FIREBASE_PROJECT_ID,
        storageBucket: FIREBASE_STORAGE_BUCKET,
      })
    : initializeApp({
        projectId: FIREBASE_PROJECT_ID,
        storageBucket: FIREBASE_STORAGE_BUCKET,
      });

  globalForFirebase.firebaseAdminApp = app;
  return app;
}

export function getDb(): Firestore {
  if (globalForFirebase.firestoreDb) {
    return globalForFirebase.firestoreDb;
  }

  const db = getFirestore(getFirebaseAdminApp());
  try {
    db.settings({ ignoreUndefinedProperties: true });
  } catch {
    // Ignore if settings were already initialized in this process
  }
  globalForFirebase.firestoreDb = db;
  return db;
}

export function getStorageBucket() {
  if (!globalForFirebase.firebaseStorage) {
    globalForFirebase.firebaseStorage = getStorage(getFirebaseAdminApp());
  }
  return globalForFirebase.firebaseStorage.bucket(FIREBASE_STORAGE_BUCKET);
}

export async function logAdminActivity(params: {
  title: string;
  by: string;
  dotColor?: string;
}) {
  const db = getDb();
  const docRef = db.collection(COLLECTIONS.adminActivity).doc();
  await docRef.set({
    id: docRef.id,
    title: params.title,
    by: params.by,
    time: "Just now",
    dotColor: params.dotColor || "bg-[#C8430A]",
    createdAtMs: Date.now(),
  });
}

export async function syncCategoryMetrics(categorySlug: string) {
  if (!categorySlug) return;
  const db = getDb();
  const catRef = db.collection(COLLECTIONS.categories).doc(categorySlug);
  const catSnap = await catRef.get();
  if (!catSnap.exists) return;
  const prodSnap = await db
    .collection(COLLECTIONS.products)
    .where("categorySlug", "==", categorySlug)
    .get();
  const published = prodSnap.docs
    .map((d) => d.data() as { status?: string; price?: number })
    .filter((p) => p.status === "Published");
  const prices = published
    .map((p) => Number(p.price || 0))
    .filter((n) => Number.isFinite(n) && n > 0);
  const patch: Record<string, unknown> = { productCount: published.length };
  if (prices.length > 0) {
    patch.startingPrice = Math.min(...prices);
  }
  await catRef.update(patch);
}
