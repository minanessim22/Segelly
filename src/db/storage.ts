import type {
  ActiveCraneTimer,
  CraneLog,
  Driver,
  FleetDatabaseSnapshot,
  FuelLog,
  OilChange,
  TruckShift,
} from '../types/fleet';
import { createSeedDatabase } from './seed';

const DB_NAME = 'madar_fleet_idb';
const DB_VERSION = 1;
const STORE_NAME = 'snapshot_store';
const RECORD_KEY = 'fleet_snapshot';

const LS_KEY = 'madar_fleet_snapshot_v1';
const LS_INIT_KEY = 'madar_fleet_initialized_v1';

export function generateUUID(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

function openIndexedDB(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function readFromIndexedDB(): Promise<FleetDatabaseSnapshot | null> {
  const db = await openIndexedDB();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(RECORD_KEY);
      req.onsuccess = () => resolve((req.result as FleetDatabaseSnapshot | undefined) ?? null);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function writeToIndexedDB(snapshot: FleetDatabaseSnapshot): Promise<void> {
  const db = await openIndexedDB();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      store.put(snapshot, RECORD_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export function readSnapshotSync(): FleetDatabaseSnapshot {
  if (typeof localStorage === 'undefined') {
    return createSeedDatabase();
  }
  try {
    const initialized = localStorage.getItem(LS_INIT_KEY);
    const raw = localStorage.getItem(LS_KEY);
    if (raw) {
      return JSON.parse(raw) as FleetDatabaseSnapshot;
    }
    if (!initialized) {
      const seed = createSeedDatabase();
      localStorage.setItem(LS_KEY, JSON.stringify(seed));
      localStorage.setItem(LS_INIT_KEY, '1');
      void writeToIndexedDB(seed);
      return seed;
    }
  } catch {
    // fallback below
  }
  return {
    crane_logs: [],
    drivers: [],
    truck_shifts: [],
    fuel_logs: [],
    oil_changes: [],
    active_crane_timer: null,
  };
}

export async function loadSnapshotAsync(): Promise<FleetDatabaseSnapshot> {
  const idbData = await readFromIndexedDB();
  if (idbData) {
    try {
      localStorage.setItem(LS_KEY, JSON.stringify(idbData));
      localStorage.setItem(LS_INIT_KEY, '1');
    } catch {
      // ignore quota errors
    }
    return idbData;
  }
  const syncData = readSnapshotSync();
  await writeToIndexedDB(syncData);
  return syncData;
}

export function persistSnapshot(snapshot: FleetDatabaseSnapshot): void {
  try {
    localStorage.setItem(LS_KEY, JSON.stringify(snapshot));
    localStorage.setItem(LS_INIT_KEY, '1');
  } catch {
    // ignore storage quota errors
  }
  void writeToIndexedDB(snapshot);
}

export function createSyncFields() {
  return {
    id: generateUUID(),
    created_at: new Date().toISOString(),
    is_synced: false,
  };
}

export type {
  ActiveCraneTimer,
  CraneLog,
  Driver,
  FuelLog,
  OilChange,
  TruckShift,
};
