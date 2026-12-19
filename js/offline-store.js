const STORAGE_PREFIX = "kanye-series:offline:v1:";
const syncingByUid = new Map();
const MUTATION_TYPES = new Set([
  "cart-set",
  "cart-remove",
  "wishlist-set",
  "wishlist-remove"
]);

function storageKey(key) {
  return `${STORAGE_PREFIX}${key}`;
}

export function readOfflineSnapshot(key, fallback = null) {
  try {
    const raw = localStorage.getItem(storageKey(key));
    if (!raw) return fallback;

    const snapshot = JSON.parse(raw);
    return snapshot && Object.prototype.hasOwnProperty.call(snapshot, "value")
      ? snapshot
      : fallback;
  } catch (error) {
    console.warn("[Offline] Could not read saved data:", error);
    return fallback;
  }
}

export function readOfflineValue(key, fallback = null) {
  return readOfflineSnapshot(key, null)?.value ?? fallback;
}

export function writeOfflineSnapshot(key, value) {
  try {
    localStorage.setItem(
      storageKey(key),
      JSON.stringify({ savedAt: Date.now(), value })
    );
    return true;
  } catch (error) {
    console.warn("[Offline] Could not save data on this device:", error);
    return false;
  }
}

export function cacheProductSnapshot(product) {
  const id = String(product?.id || product?.productId || product?.key || "");
  if (!id || !product || typeof product !== "object") return false;

  const previous = readOfflineValue(`product:${id}`, {});
  return writeOfflineSnapshot(`product:${id}`, {
    ...previous,
    ...product,
    id
  });
}

export function readProductSnapshot(productId) {
  return readOfflineValue(`product:${String(productId)}`, null);
}

export function readOfflineQueue(uid) {
  if (!uid) return [];
  const queue = readOfflineValue(`mutation-queue:${uid}`, []);
  return Array.isArray(queue) ? queue : [];
}

export function applyQueuedMutations(uid, collection, data) {
  const result = { ...(data || {}) };

  for (const mutation of readOfflineQueue(uid)) {
    if (collection === "cart" && mutation.type === "cart-set") {
      result[mutation.productId] = mutation.item;
    } else if (collection === "cart" && mutation.type === "cart-remove") {
      delete result[mutation.productId];
    } else if (collection === "wishlist" && mutation.type === "wishlist-set") {
      result[mutation.productId] = mutation.value;
    } else if (collection === "wishlist" && mutation.type === "wishlist-remove") {
      delete result[mutation.productId];
    }
  }

  return result;
}

export function enqueueOfflineMutation(uid, mutation) {
  if (!uid || !mutation || !MUTATION_TYPES.has(mutation.type)) return null;

  const queue = readOfflineQueue(uid);
  const nextMutation = {
    ...mutation,
    id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
    createdAt: Date.now()
  };

  if (!writeOfflineSnapshot(`mutation-queue:${uid}`, [...queue, nextMutation])) {
    return null;
  }

  return nextMutation;
}

export function removeOfflineMutation(uid, mutationId) {
  const queue = readOfflineQueue(uid);
  return writeOfflineSnapshot(
    `mutation-queue:${uid}`,
    queue.filter((mutation) => mutation.id !== mutationId)
  );
}

export function isNetworkFailure(error) {
  const code = String(error?.code || "").toLowerCase();
  const message = String(error?.message || "").toLowerCase();

  return (
    (typeof navigator !== "undefined" && navigator.onLine === false) ||
    /network|disconnected|unavailable|timeout|offline/.test(code) ||
    /network|disconnected|unavailable|timed out|failed to fetch|offline/.test(message)
  );
}

export async function syncOfflineMutations(uid, firebase) {
  if (!uid || (typeof navigator !== "undefined" && navigator.onLine === false)) {
    return { synced: 0, remaining: readOfflineQueue(uid).length, error: null };
  }

  if (syncingByUid.has(uid)) return syncingByUid.get(uid);

  const syncPromise = (async () => {
    const { db, ref, set, remove } = firebase || {};
    if (!db || !ref || !set || !remove) {
      throw new TypeError("Firebase database helpers are required to sync offline changes.");
    }

    let synced = 0;
    for (const mutation of readOfflineQueue(uid)) {
      try {
        const productId = String(mutation.productId || "");
        if (!productId) throw new Error("Offline change is missing a product ID.");

        if (mutation.type === "cart-set") {
          await set(ref(db, `carts/${uid}/${productId}`), mutation.item);
        } else if (mutation.type === "cart-remove") {
          await remove(ref(db, `carts/${uid}/${productId}`));
        } else if (mutation.type === "wishlist-set") {
          await set(ref(db, `wishlists/${uid}/${productId}`), mutation.value);
        } else if (mutation.type === "wishlist-remove") {
          await remove(ref(db, `wishlists/${uid}/${productId}`));
        } else {
          throw new Error(`Unsupported offline change: ${mutation.type}`);
        }

        if (!removeOfflineMutation(uid, mutation.id)) {
          return {
            synced,
            remaining: readOfflineQueue(uid).length,
            error: new Error("The synced change could not be removed from local storage.")
          };
        }
        synced += 1;
      } catch (error) {
        console.warn("[Offline] A saved change is still waiting to sync:", error);
        return { synced, remaining: readOfflineQueue(uid).length, error };
      }
    }

    return { synced, remaining: 0, error: null };
  })();

  syncingByUid.set(uid, syncPromise);
  try {
    return await syncPromise;
  } finally {
    syncingByUid.delete(uid);
  }
}
