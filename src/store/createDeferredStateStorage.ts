import type { StateStorage } from "zustand/middleware";

type DeferredStorageOptions = {
  /**
   * Maximum time in milliseconds to wait before forcing a flush.
   * Defaults to 250ms to stay responsive while removing synchronous
   * writes from the keyboard input path.
   */
  flushDelayMs?: number;
};

type IdleHandle = number;
type PendingWrite = {
  value: string;
  version: number;
};

const DEFAULT_FLUSH_DELAY = 250;

/**
 * Creates a StateStorage wrapper that batches localStorage writes so that
 * large payloads (like long markdown documents) do not block the main thread
 * on every keystroke. Reads still stay synchronous to keep hydration logic
 * simple, but writes are deferred to the next idle period (or the end of the
 * delay window, whichever happens first).
 */
export function createDeferredStateStorage(
  options: DeferredStorageOptions = {},
): StateStorage<Promise<void>> {
  if (typeof window === "undefined") {
    return {
      getItem: () => null,
      setItem: () => Promise.resolve(),
      removeItem: () => Promise.resolve(),
    } satisfies StateStorage<Promise<void>>;
  }

  const flushDelay = Math.max(options.flushDelayMs ?? DEFAULT_FLUSH_DELAY, 0);

  const pendingWrites = new Map<string, PendingWrite>();
  let idleHandle: IdleHandle | null = null;
  let timeoutHandle: number | null = null;
  const latestVersionByKey = new Map<string, number>();
  const pendingResolversByKey = new Map<string, Map<number, Set<() => void>>>();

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

  const getNextVersion = (name: string) => {
    const nextVersion = (latestVersionByKey.get(name) ?? 0) + 1;
    latestVersionByKey.set(name, nextVersion);
    return nextVersion;
  };

  const addPendingResolver = (
    name: string,
    version: number,
    resolve: () => void,
  ) => {
    const byVersion = pendingResolversByKey.get(name) ?? new Map();
    const resolvers = byVersion.get(version) ?? new Set<() => void>();
    resolvers.add(resolve);
    byVersion.set(version, resolvers);
    pendingResolversByKey.set(name, byVersion);
  };

  const resolvePendingUpToVersion = (name: string, version: number) => {
    const byVersion = pendingResolversByKey.get(name);
    if (!byVersion) {
      return;
    }

    for (const [currentVersion, resolvers] of Array.from(byVersion.entries())) {
      if (currentVersion > version) {
        continue;
      }

      resolvers.forEach((resolve) => {
        resolve();
      });
      byVersion.delete(currentVersion);
    }

    if (byVersion.size === 0) {
      pendingResolversByKey.delete(name);
    }
  };

  const resolveAllPending = () => {
    for (const [name, byVersion] of Array.from(
      pendingResolversByKey.entries(),
    )) {
      const highestVersion = Math.max(...Array.from(byVersion.keys()), 0);
      resolvePendingUpToVersion(name, highestVersion);
    }
  };

  const flush = () => {
    cancelIdleCallback();
    cancelTimeout();

    if (!pendingWrites.size) {
      resolveAllPending();
      return;
    }

    const writes = Array.from(pendingWrites.entries());
    pendingWrites.clear();

    for (const [name, pendingWrite] of writes) {
      try {
        window.localStorage.setItem(name, pendingWrite.value);
      } catch (error) {
        console.error("Persisted storage flush failed", error);
      } finally {
        resolvePendingUpToVersion(name, pendingWrite.version);
      }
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
          flush();
        },
        { timeout: flushDelay },
      );
    }

    if (timeoutHandle === null) {
      timeoutHandle = window.setTimeout(() => {
        cancelIdleCallback();
        flush();
      }, flushDelay);
    }
  };

  const optionsWithFallback = {
    beforeUnloadEvent: typeof window.addEventListener === "function",
  } as const;

  if (optionsWithFallback.beforeUnloadEvent) {
    const handlePageHide = () => flush();
    window.addEventListener("beforeunload", handlePageHide);
    window.addEventListener("pagehide", handlePageHide);

    if (typeof document !== "undefined") {
      document.addEventListener("visibilitychange", () => {
        if (document.visibilityState === "hidden") {
          flush();
        }
      });
    }
  }

  return {
    getItem: (name) => {
      const pending = pendingWrites.get(name);
      if (pending !== undefined) {
        return pending.value;
      }
      return window.localStorage.getItem(name);
    },
    setItem: (name, value) => {
      const version = getNextVersion(name);
      pendingWrites.set(name, { value, version });
      scheduleFlush();
      return new Promise<void>((resolve) => {
        addPendingResolver(name, version, resolve);
      });
    },
    removeItem: (name) => {
      const hadPendingWrite = pendingWrites.delete(name);
      const latestVersion = latestVersionByKey.get(name) ?? 0;
      resolvePendingUpToVersion(name, latestVersion);

      if (hadPendingWrite && pendingWrites.size === 0) {
        cancelIdleCallback();
        cancelTimeout();
      }

      window.localStorage.removeItem(name);
      return Promise.resolve();
    },
  } satisfies StateStorage<Promise<void>>;
}
