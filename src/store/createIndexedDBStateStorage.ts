import type { StateStorage } from "zustand/middleware";

import { createDeferredStateStorage } from "@/store/createDeferredStateStorage";

export const WORKSPACE_STORAGE_DB_NAME = "markdown-workspace-db";
export const WORKSPACE_STORAGE_STORE_NAME = "workspace-state";

type IndexedDBStorageOptions = {
  dbName?: string;
  storeName?: string;
  flushDelayMs?: number;
  fallbackStorage?: StateStorage<Promise<void>>;
};

type IdleHandle = number;

const DEFAULT_FLUSH_DELAY = 200;

async function openDatabase(
  dbName: string,
  storeName: string,
): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = window.indexedDB.open(dbName, 1);

    request.onupgradeneeded = () => {
      const database = request.result;
      if (!database.objectStoreNames.contains(storeName)) {
        database.createObjectStore(storeName);
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function readFromStore(
  database: IDBDatabase,
  storeName: string,
  key: string,
): Promise<string | null> {
  return new Promise((resolve, reject) => {
    const transaction = database.transaction(storeName, "readonly");
    const store = transaction.objectStore(storeName);
    const request = store.get(key);

    request.onsuccess = () => {
      const value = request.result;
      resolve(typeof value === "string" ? value : null);
    };
    request.onerror = () => reject(request.error);
  });
}

async function deleteFromStore(
  database: IDBDatabase,
  storeName: string,
  key: string,
): Promise<void> {
  return new Promise((resolve, reject) => {
    const transaction = database.transaction(storeName, "readwrite");
    const store = transaction.objectStore(storeName);
    store.delete(key);

    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error);
    transaction.onabort = () => reject(transaction.error);
  });
}

export async function hasPersistedStateKey(
  key: string,
  options?: { dbName?: string; storeName?: string },
): Promise<boolean> {
  if (typeof window === "undefined") {
    return false;
  }

  const dbName = options?.dbName ?? WORKSPACE_STORAGE_DB_NAME;
  const storeName = options?.storeName ?? WORKSPACE_STORAGE_STORE_NAME;

  if ("indexedDB" in window) {
    try {
      const database = await openDatabase(dbName, storeName);
      const value = await readFromStore(database, storeName, key);
      if (value !== null) {
        return true;
      }
    } catch {
      // Fall through to localStorage check.
    }
  }

  try {
    return window.localStorage.getItem(key) !== null;
  } catch {
    return false;
  }
}

/**
 * IndexedDB-backed storage with deferred write batching.
 * Falls back to deferred localStorage when IndexedDB is unavailable.
 */
export function createIndexedDBStateStorage(
  options: IndexedDBStorageOptions = {},
): StateStorage<Promise<void>> {
  const dbName = options.dbName ?? WORKSPACE_STORAGE_DB_NAME;
  const storeName = options.storeName ?? WORKSPACE_STORAGE_STORE_NAME;
  const flushDelay = Math.max(options.flushDelayMs ?? DEFAULT_FLUSH_DELAY, 0);
  const fallbackStorage =
    options.fallbackStorage ??
    createDeferredStateStorage({ flushDelayMs: flushDelay });

  if (typeof window === "undefined" || !("indexedDB" in window)) {
    return fallbackStorage;
  }

  const pendingWrites = new Map<string, string>();
  let idleHandle: IdleHandle | null = null;
  let timeoutHandle: number | null = null;
  const pendingResolvers = new Set<() => void>();
  let databasePromise: Promise<IDBDatabase> | null = null;

  const getDatabase = () => {
    if (!databasePromise) {
      databasePromise = openDatabase(dbName, storeName);
    }
    return databasePromise;
  };

  const cancelIdleCallback = () => {
    if (
      idleHandle !== null &&
      typeof window.cancelIdleCallback === "function"
    ) {
      window.cancelIdleCallback(idleHandle);
    }
    idleHandle = null;
  };

  const cancelTimeout = () => {
    if (timeoutHandle !== null) {
      window.clearTimeout(timeoutHandle);
    }
    timeoutHandle = null;
  };

  const resolvePending = () => {
    pendingResolvers.forEach((resolve) => {
      resolve();
    });
    pendingResolvers.clear();
  };

  const flush = async () => {
    cancelIdleCallback();
    cancelTimeout();

    if (!pendingWrites.size) {
      resolvePending();
      return;
    }

    const writes = Array.from(pendingWrites.entries());
    pendingWrites.clear();

    try {
      const database = await getDatabase();
      await new Promise<void>((resolve, reject) => {
        const transaction = database.transaction(storeName, "readwrite");
        const store = transaction.objectStore(storeName);
        for (const [name, value] of writes) {
          store.put(value, name);
        }

        transaction.oncomplete = () => resolve();
        transaction.onerror = () => reject(transaction.error);
        transaction.onabort = () => reject(transaction.error);
      });
    } catch (error) {
      console.error("Persisted IndexedDB flush failed, using fallback", error);
      await Promise.all(
        writes.map(([name, value]) => fallbackStorage.setItem(name, value)),
      );
    } finally {
      resolvePending();
    }
  };

  const scheduleFlush = () => {
    if (!pendingWrites.size) {
      cancelIdleCallback();
      cancelTimeout();
      return;
    }

    if (
      idleHandle === null &&
      typeof window.requestIdleCallback === "function"
    ) {
      idleHandle = window.requestIdleCallback(
        () => {
          idleHandle = null;
          void flush();
        },
        { timeout: flushDelay },
      );
    }

    if (timeoutHandle === null) {
      timeoutHandle = window.setTimeout(() => {
        cancelIdleCallback();
        void flush();
      }, flushDelay);
    }
  };

  const handlePageHide = () => {
    void flush();
  };

  window.addEventListener("beforeunload", handlePageHide);
  window.addEventListener("pagehide", handlePageHide);
  if (typeof document !== "undefined") {
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "hidden") {
        void flush();
      }
    });
  }

  return {
    getItem: async (name) => {
      const pending = pendingWrites.get(name);
      if (pending !== undefined) {
        return pending;
      }

      try {
        const database = await getDatabase();
        const persisted = await readFromStore(database, storeName, name);
        if (persisted !== null) {
          return persisted;
        }
      } catch (error) {
        console.error("IndexedDB read failed, using fallback", error);
      }

      const fallbackValue = await fallbackStorage.getItem(name);
      if (fallbackValue !== null) {
        pendingWrites.set(name, fallbackValue);
        scheduleFlush();
      }
      return fallbackValue;
    },
    setItem: (name, value) => {
      pendingWrites.set(name, value);
      scheduleFlush();
      return new Promise<void>((resolve) => {
        pendingResolvers.add(resolve);
      });
    },
    removeItem: async (name) => {
      pendingWrites.delete(name);

      try {
        const database = await getDatabase();
        await deleteFromStore(database, storeName, name);
      } catch (error) {
        console.error("IndexedDB remove failed, using fallback", error);
      }

      await fallbackStorage.removeItem(name);
    },
  } satisfies StateStorage<Promise<void>>;
}
