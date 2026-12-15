export interface StorageManagerLike {
  persist?: () => Promise<boolean>;
  persisted?: () => Promise<boolean>;
}

/**
 * Ask the browser for persistent storage. Safe to call on every first-save; returns
 * false when the API is missing or denied.
 */
export async function requestPersistentStorage(
  storage?: StorageManagerLike | null,
): Promise<boolean> {
  const manager =
    storage ?? (typeof navigator !== 'undefined' ? (navigator.storage as StorageManagerLike) : null);
  if (!manager || typeof manager.persist !== 'function') return false;
  try {
    if (typeof manager.persisted === 'function' && (await manager.persisted())) return true;
    return await manager.persist();
  } catch {
    return false;
  }
}
