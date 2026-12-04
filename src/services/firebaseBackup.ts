import type { Auth, Unsubscribe, User } from 'firebase/auth';
import type { Firestore } from 'firebase/firestore';
import type { FleetDatabaseSnapshot } from '../types/fleet';

export interface FirebaseWebConfig {
  apiKey: string;
  authDomain: string;
  projectId: string;
  appId: string;
  storageBucket?: string;
  messagingSenderId?: string;
}

export interface CloudUser {
  uid: string;
  email: string | null;
}

export interface CloudBackupInfo {
  backupAt: string | null;
  stats: {
    craneLogs: number;
    drivers: number;
    truckShifts: number;
    fuelLogs: number;
    oilChanges: number;
  };
}

export interface FirebaseBackupApi {
  auth: Auth;
  db: Firestore;
  onAuthStateChanged: (callback: (user: User | null) => void) => Unsubscribe;
  signIn: (email: string, password: string) => Promise<User>;
  signUp: (email: string, password: string) => Promise<User>;
  signOut: () => Promise<void>;
  uploadSnapshot: (uid: string, snapshot: FleetDatabaseSnapshot) => Promise<string>;
  fetchBackupInfo: (uid: string) => Promise<CloudBackupInfo | null>;
  restoreSnapshot: (
    uid: string
  ) => Promise<{ snapshot: FleetDatabaseSnapshot; backupAt: string | null } | null>;
}

const APP_NAME = 'madar-cloud-backup';
const BACKUP_COLLECTION = 'backups';
const BACKUP_DOCUMENT = 'current';

// Firebase web config is intentionally public. Access control lives in
// firestore.rules and Firebase Authentication, never in this object.
const DEFAULT_FIREBASE_CONFIG: FirebaseWebConfig = {
  apiKey: 'AIzaSyBBppqhJclvlu6FTZY8_ppBpzk_8pgQxgs',
  authDomain: 'segelly.firebaseapp.com',
  projectId: 'segelly',
  storageBucket: 'segelly.firebasestorage.app',
  messagingSenderId: '413654512578',
  appId: '1:413654512578:web:fe34db8681582969969c5b',
};

function normalizeSnapshot(value: unknown): FleetDatabaseSnapshot | null {
  if (!value || typeof value !== 'object') return null;
  const candidate = value as Partial<FleetDatabaseSnapshot>;
  if (
    !Array.isArray(candidate.crane_logs) ||
    !Array.isArray(candidate.drivers) ||
    !Array.isArray(candidate.truck_shifts) ||
    !Array.isArray(candidate.fuel_logs) ||
    !Array.isArray(candidate.oil_changes)
  ) {
    return null;
  }

  return {
    crane_logs: candidate.crane_logs,
    drivers: candidate.drivers,
    truck_shifts: candidate.truck_shifts,
    fuel_logs: candidate.fuel_logs,
    oil_changes: candidate.oil_changes,
    active_crane_timer: candidate.active_crane_timer ?? null,
    truck_default_driver_id: candidate.truck_default_driver_id ?? null,
    last_truck_auto_date: candidate.last_truck_auto_date ?? null,
  };
}

export async function loadFirebaseBackupApi(config: FirebaseWebConfig): Promise<FirebaseBackupApi> {
  const {
    initializeApp,
    getApps,
    deleteApp,
  } = await import('firebase/app');
  const {
    getAuth,
    onAuthStateChanged,
    signInWithEmailAndPassword,
    createUserWithEmailAndPassword,
    signOut,
  } = await import('firebase/auth');
  const {
    getFirestore,
    doc,
    getDoc,
    setDoc,
  } = await import('firebase/firestore');

  const existing = getApps().find((app) => app.name === APP_NAME);
  if (existing) {
    await deleteApp(existing);
  }
  const app = initializeApp(config, APP_NAME);
  const auth = getAuth(app);
  const db = getFirestore(app);

  const backupDoc = (uid: string) => doc(db, 'users', uid, BACKUP_COLLECTION, BACKUP_DOCUMENT);

  return {
    auth,
    db,
    onAuthStateChanged: (callback) => onAuthStateChanged(auth, callback),
    signIn: (email, password) => signInWithEmailAndPassword(auth, email, password).then((credential) => credential.user),
    signUp: (email, password) =>
      createUserWithEmailAndPassword(auth, email, password).then((credential) => credential.user),
    signOut: () => signOut(auth),
    uploadSnapshot: async (uid, snapshot) => {
      const backupAt = new Date().toISOString();
      // Firestore rejects explicit undefined values. Round-tripping through JSON
      // also keeps the uploaded document to plain JSON data.
      const payload = JSON.parse(
        JSON.stringify({
          schema_version: 1,
          backup_at: backupAt,
          stats: {
            craneLogs: snapshot.crane_logs.length,
            drivers: snapshot.drivers.length,
            truckShifts: snapshot.truck_shifts.length,
            fuelLogs: snapshot.fuel_logs.length,
            oilChanges: snapshot.oil_changes.length,
          },
          snapshot,
        })
      ) as Record<string, unknown>;

      const encodedSize = new TextEncoder().encode(JSON.stringify(payload)).length;
      if (encodedSize > 900_000) {
        throw new Error(
          'حجم البيانات أكبر من الحد المناسب لمستند Firestore واحد. صدّر نسخة JSON محلية أولاً.'
        );
      }

      await setDoc(backupDoc(uid), payload);
      return backupAt;
    },
    fetchBackupInfo: async (uid) => {
      const snapshotDoc = await getDoc(backupDoc(uid));
      if (!snapshotDoc.exists()) return null;
      const data = snapshotDoc.data();
      return {
        backupAt: typeof data.backup_at === 'string' ? data.backup_at : null,
        stats: {
          craneLogs: Number(data.stats?.craneLogs ?? 0),
          drivers: Number(data.stats?.drivers ?? 0),
          truckShifts: Number(data.stats?.truckShifts ?? 0),
          fuelLogs: Number(data.stats?.fuelLogs ?? 0),
          oilChanges: Number(data.stats?.oilChanges ?? 0),
        },
      };
    },
    restoreSnapshot: async (uid) => {
      const snapshotDoc = await getDoc(backupDoc(uid));
      if (!snapshotDoc.exists()) return null;
      const data = snapshotDoc.data();
      const restored = normalizeSnapshot(data.snapshot);
      if (!restored) {
        throw new Error('النسخة السحابية غير صالحة أو تالفة.');
      }
      return {
        snapshot: restored,
        backupAt: typeof data.backup_at === 'string' ? data.backup_at : null,
      };
    },
  };
}

export function getConfigFromEnv(): FirebaseWebConfig | null {
  const env = import.meta.env as Record<string, string | undefined>;
  const config = {
    apiKey: env.VITE_FIREBASE_API_KEY?.trim() ?? '',
    authDomain: env.VITE_FIREBASE_AUTH_DOMAIN?.trim() ?? '',
    projectId: env.VITE_FIREBASE_PROJECT_ID?.trim() ?? '',
    appId: env.VITE_FIREBASE_APP_ID?.trim() ?? '',
    storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET?.trim() || undefined,
    messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID?.trim() || undefined,
  };
  if (config.apiKey && config.authDomain && config.projectId && config.appId) {
    return config;
  }
  return DEFAULT_FIREBASE_CONFIG;
}
