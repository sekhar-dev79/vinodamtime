import type { GameId, UserPreferences } from '@vinodam/shared-types';

const DB_NAME = 'vinodamtime_offline_v1';
const DB_VERSION = 1;

export interface LocalGameHistoryRecord {
  id: string;
  gameId: GameId;
  gameName: string;
  mode: 'solo' | 'same_device' | 'offline' | 'online_private';
  outcome: string;
  score?: number;
  durationMs: number;
  playedAt: string;
  kind?: 'win' | 'loss' | 'draw' | 'done';
  variant?: string;
  /** Username of whoever was signed in. Games without one were played as a guest. */
  owner?: string;
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains('kv')) db.createObjectStore('kv');
      if (!db.objectStoreNames.contains('history')) {
        const store = db.createObjectStore('history', { keyPath: 'id' });
        store.createIndex('playedAt', 'playedAt');
      }
      if (!db.objectStoreNames.contains('offlineGames')) {
        db.createObjectStore('offlineGames', { keyPath: 'gameId' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Failed to open IndexedDB'));
  });
}

async function kvGet<T>(key: string): Promise<T | null> {
  try {
    const db = await openDb();
    return await new Promise<T | null>((resolve, reject) => {
      const tx = db.transaction('kv', 'readonly');
      const req = tx.objectStore('kv').get(key);
      req.onsuccess = () => resolve((req.result as T | undefined) ?? null);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return null;
  }
}

async function kvSet<T>(key: string, value: T): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction('kv', 'readwrite');
      tx.objectStore('kv').put(value, key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Gracefully handle quota/private-mode storage restrictions
  }
}

export async function saveLocalPreferences(prefs: UserPreferences): Promise<void> {
  await kvSet('preferences', prefs);
}

export async function loadLocalPreferences(): Promise<UserPreferences | null> {
  return kvGet<UserPreferences>('preferences');
}

export async function appendLocalGameHistory(entry: LocalGameHistoryRecord): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction('history', 'readwrite');
      tx.objectStore('history').put(entry);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // ignore storage errors
  }
}

export async function listLocalGameHistory(limit = 50): Promise<LocalGameHistoryRecord[]> {
  try {
    const db = await openDb();
    return await new Promise<LocalGameHistoryRecord[]>((resolve, reject) => {
      const tx = db.transaction('history', 'readonly');
      const req = tx.objectStore('history').getAll();
      req.onsuccess = () => {
        const items = ((req.result as LocalGameHistoryRecord[]) ?? [])
          .sort((a, b) => b.playedAt.localeCompare(a.playedAt))
          .slice(0, limit);
        resolve(items);
      };
      req.onerror = () => reject(req.error);
    });
  } catch {
    return [];
  }
}

export async function markGamePreparedOffline(gameId: GameId): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction('offlineGames', 'readwrite');
      tx.objectStore('offlineGames').put({ gameId, preparedAt: new Date().toISOString() });
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // ignore
  }
}

export async function listPreparedOfflineGames(): Promise<Array<{ gameId: GameId; preparedAt: string }>> {
  try {
    const db = await openDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction('offlineGames', 'readonly');
      const req = tx.objectStore('offlineGames').getAll();
      req.onsuccess = () => resolve((req.result as Array<{ gameId: GameId; preparedAt: string }>) ?? []);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return [];
  }
}

export async function clearAllLocalOfflineData(): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(['history', 'offlineGames', 'kv'], 'readwrite');
      tx.objectStore('history').clear();
      tx.objectStore('offlineGames').clear();
      tx.objectStore('kv').clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // ignore
  }
}
