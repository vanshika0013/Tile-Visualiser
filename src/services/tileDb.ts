import type { SavedDesign, TileAsset } from '../types';
import { getSavedDesigns } from './storage';

const DB_NAME = 'smh_tile_visualizer_db';
const DB_VERSION = 2;
const USER_TILES_STORE = 'user_tiles';
const SAVED_DESIGNS_STORE = 'saved_designs';
const MIGRATED_KEY = 'smh_designs_migrated_idb_v1';

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(USER_TILES_STORE)) {
        db.createObjectStore(USER_TILES_STORE, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(SAVED_DESIGNS_STORE)) {
        db.createObjectStore(SAVED_DESIGNS_STORE, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('Could not open IndexedDB.'));
  });
}

/** Loads all customer-uploaded tiles persisted in IndexedDB (survives refresh & restart!). */
export async function loadPersistedUserTiles(): Promise<TileAsset[]> {
  try {
    const db = await openDb();
    return await new Promise<TileAsset[]>((resolve, reject) => {
      const tx = db.transaction(USER_TILES_STORE, 'readonly');
      const req = tx.objectStore(USER_TILES_STORE).getAll();
      req.onsuccess = () => {
        const items = (req.result || []) as TileAsset[];
        items.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
        resolve(items);
      };
      req.onerror = () => reject(req.error);
    });
  } catch {
    return [];
  }
}

export async function savePersistedUserTile(tile: TileAsset): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(USER_TILES_STORE, 'readwrite');
      tx.objectStore(USER_TILES_STORE).put({ ...tile, isUserUpload: true });
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Non-fatal: tile stays usable in memory for current session
  }
}

export async function deletePersistedUserTile(id: string): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(USER_TILES_STORE, 'readwrite');
      tx.objectStore(USER_TILES_STORE).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // ignore
  }
}

/** One-time seamless migration of any legacy localStorage Saved Designs into IndexedDB. */
async function migrateLegacySavedDesigns(db: IDBDatabase): Promise<void> {
  try {
    if (localStorage.getItem(MIGRATED_KEY) === '1') return;
    const legacy = getSavedDesigns();
    if (legacy.length > 0) {
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(SAVED_DESIGNS_STORE, 'readwrite');
        const store = tx.objectStore(SAVED_DESIGNS_STORE);
        for (const item of legacy) store.put(item);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
      localStorage.removeItem('tilevision_saved_designs_v1');
    }
    localStorage.setItem(MIGRATED_KEY, '1');
  } catch {
    // ignore migration failure
  }
}

/** Loads all Saved Designs from IndexedDB (supports dozens of HD designs — no 5 MB cap!). */
export async function loadSavedDesignsDb(): Promise<SavedDesign[]> {
  try {
    const db = await openDb();
    await migrateLegacySavedDesigns(db);
    return await new Promise<SavedDesign[]>((resolve, reject) => {
      const tx = db.transaction(SAVED_DESIGNS_STORE, 'readonly');
      const req = tx.objectStore(SAVED_DESIGNS_STORE).getAll();
      req.onsuccess = () => {
        const items = (req.result || []) as SavedDesign[];
        items.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
        resolve(items);
      };
      req.onerror = () => reject(req.error);
    });
  } catch {
    return getSavedDesigns();
  }
}

export async function saveDesignDb(design: SavedDesign): Promise<{ ok: boolean; error?: string }> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(SAVED_DESIGNS_STORE, 'readwrite');
      tx.objectStore(SAVED_DESIGNS_STORE).put(design);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    return { ok: true };
  } catch {
    return {
      ok: false,
      error: 'Could not save design in this browser (private/incognito mode may limit storage).',
    };
  }
}

export async function deleteDesignDb(id: string): Promise<SavedDesign[]> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(SAVED_DESIGNS_STORE, 'readwrite');
      tx.objectStore(SAVED_DESIGNS_STORE).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // ignore
  }
  return loadSavedDesignsDb();
}
