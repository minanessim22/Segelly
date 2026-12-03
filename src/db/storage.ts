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
const LS_SYNC_URL_KEY = 'madar_fleet_sync_url_v1';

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

export function getSyncWebhookUrl(): string {
  try {
    return localStorage.getItem(LS_SYNC_URL_KEY) ?? '';
  } catch {
    return '';
  }
}

export function setSyncWebhookUrl(url: string): void {
  try {
    localStorage.setItem(LS_SYNC_URL_KEY, url.trim());
  } catch {
    // ignore
  }
}

export function countUnsyncedRecords(snapshot: FleetDatabaseSnapshot): number {
  return (
    snapshot.crane_logs.filter((r) => !r.is_synced).length +
    snapshot.drivers.filter((r) => !r.is_synced).length +
    snapshot.truck_shifts.filter((r) => !r.is_synced).length +
    snapshot.fuel_logs.filter((r) => !r.is_synced).length +
    snapshot.oil_changes.filter((r) => !r.is_synced).length
  );
}

/**
 * Attempts real background sync with a user-configured REST/Supabase endpoint
 * when internet connectivity is present. Never fakes sync status if no URL is configured.
 */
export async function syncWithRemoteEndpoint(
  snapshot: FleetDatabaseSnapshot,
  endpointUrl: string
): Promise<{ synced: boolean; updatedSnapshot: FleetDatabaseSnapshot; error?: string }> {
  if (!endpointUrl || !navigator.onLine) {
    return { synced: false, updatedSnapshot: snapshot };
  }

  const payload = {
    crane_logs: snapshot.crane_logs.filter((r) => !r.is_synced),
    drivers: snapshot.drivers.filter((r) => !r.is_synced),
    truck_shifts: snapshot.truck_shifts.filter((r) => !r.is_synced),
    fuel_logs: snapshot.fuel_logs.filter((r) => !r.is_synced),
    oil_changes: snapshot.oil_changes.filter((r) => !r.is_synced),
  };

  try {
    const res = await fetch(endpointUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      return {
        synced: false,
        updatedSnapshot: snapshot,
        error: `HTTP ${res.status}`,
      };
    }

    const markSynced = <T extends { is_synced: boolean }>(arr: T[]): T[] =>
      arr.map((item) => ({ ...item, is_synced: true }));

    const updatedSnapshot: FleetDatabaseSnapshot = {
      ...snapshot,
      crane_logs: markSynced(snapshot.crane_logs),
      drivers: markSynced(snapshot.drivers),
      truck_shifts: markSynced(snapshot.truck_shifts),
      fuel_logs: markSynced(snapshot.fuel_logs),
      oil_changes: markSynced(snapshot.oil_changes),
    };
    persistSnapshot(updatedSnapshot);
    return { synced: true, updatedSnapshot };
  } catch (err) {
    return {
      synced: false,
      updatedSnapshot: snapshot,
      error: err instanceof Error ? err.message : 'Network error',
    };
  }
}

export type {
  ActiveCraneTimer,
  CraneLog,
  Driver,
  FuelLog,
  OilChange,
  TruckShift,
};
