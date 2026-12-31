import { sanitizeHttpsUrl } from './utils';

export type OfflineAssetKind = 'note' | 'formula' | 'audio';

export interface OfflineAssetRecord {
  id: string;
  chapterId: string;
  kind: OfflineAssetKind;
  title: string;
  hiTitle: string;
  metaLabel: string;
  mimeType: string;
  hasBinary: boolean;
  blob?: Blob;
  textSnapshot?: string;
  sourceUrl?: string;
  sizeBytes: number;
  savedAt: string;
}

export type OfflineAssetMeta = Omit<OfflineAssetRecord, 'blob'>;

const DB_NAME = 'studysphere_offline_v1';
const DB_VERSION = 1;
const STORE_NAME = 'assets';

export const makeOfflineId = (chapterId: string, kind: OfflineAssetKind) => `${chapterId}:${kind}`;

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined' || !('indexedDB' in window)) {
      reject(new Error('INDEXEDDB_UNAVAILABLE'));
      return;
    }
    const req = window.indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        const store = db.createObjectStore(STORE_NAME, { keyPath: 'id' });
        store.createIndex('kind', 'kind', { unique: false });
        store.createIndex('chapterId', 'chapterId', { unique: false });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('DB_OPEN_FAILED'));
  });
}

function estimateStringBytes(str?: string): number {
  if (!str) return 0;
  try {
    return new TextEncoder().encode(str).byteLength;
  } catch {
    return str.length * 2;
  }
}

export async function saveOfflineAsset(params: {
  chapterId: string;
  kind: OfflineAssetKind;
  title: string;
  hiTitle: string;
  metaLabel: string;
  sourceUrl?: string;
  textSnapshot?: string;
}): Promise<{
  ok: boolean;
  mode: 'binary' | 'snapshot' | 'error';
  record?: OfflineAssetMeta;
  error?: string;
}> {
  const id = makeOfflineId(params.chapterId, params.kind);
  const safeUrl = sanitizeHttpsUrl(params.sourceUrl || '');
  let blob: Blob | undefined;
  let mimeType = 'text/plain;charset=utf-8';
  let hasBinary = false;

  if (safeUrl) {
    try {
      const res = await fetch(safeUrl, { mode: 'cors' });
      if (res.ok) {
        const fetched = await res.blob();
        if (fetched.size > 0 && fetched.size < 45 * 1024 * 1024) {
          blob = fetched;
          mimeType = fetched.type || (params.kind === 'audio' ? 'audio/mpeg' : 'application/pdf');
          hasBinary = true;
        }
      }
    } catch {
      // Cross-origin servers (e.g. Google Drive viewers) often block CORS fetch; handle gracefully below
    }
  }

  if (!hasBinary && params.kind === 'audio') {
    return { ok: false, mode: 'error', error: 'CORS_BLOCKED' };
  }

  const snap = params.textSnapshot || '';
  if (!hasBinary && !snap) {
    return { ok: false, mode: 'error', error: 'NO_OFFLINE_DATA' };
  }

  const sizeBytes = hasBinary && blob ? blob.size : estimateStringBytes(snap);
  const record: OfflineAssetRecord = {
    id,
    chapterId: params.chapterId,
    kind: params.kind,
    title: params.title,
    hiTitle: params.hiTitle,
    metaLabel: params.metaLabel,
    mimeType,
    hasBinary,
    blob,
    textSnapshot: snap || undefined,
    sourceUrl: safeUrl || undefined,
    sizeBytes,
    savedAt: new Date().toISOString(),
  };

  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(record);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error || new Error('DB_WRITE_FAILED'));
    });
    db.close();
    const { blob: _ignored, ...meta } = record;
    return { ok: true, mode: hasBinary ? 'binary' : 'snapshot', record: meta };
  } catch {
    return { ok: false, mode: 'error', error: 'DB_WRITE_FAILED' };
  }
}

export async function getOfflineAsset(
  chapterId: string,
  kind: OfflineAssetKind,
): Promise<OfflineAssetRecord | null> {
  try {
    const db = await openDb();
    const rec = await new Promise<OfflineAssetRecord | null>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(makeOfflineId(chapterId, kind));
      req.onsuccess = () => resolve((req.result as OfflineAssetRecord) || null);
      req.onerror = () => reject(req.error);
    });
    db.close();
    return rec;
  } catch {
    return null;
  }
}

export async function listOfflineAssets(): Promise<OfflineAssetMeta[]> {
  try {
    const db = await openDb();
    const rows = await new Promise<OfflineAssetRecord[]>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).getAll();
      req.onsuccess = () => resolve((req.result as OfflineAssetRecord[]) || []);
      req.onerror = () => reject(req.error);
    });
    db.close();
    return rows
      .map(({ blob: _ignored, ...meta }) => meta)
      .sort((a, b) => (b.savedAt || '').localeCompare(a.savedAt || ''));
  } catch {
    return [];
  }
}

export async function deleteOfflineAsset(chapterId: string, kind: OfflineAssetKind): Promise<boolean> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(makeOfflineId(chapterId, kind));
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
    return true;
  } catch {
    return false;
  }
}

export async function clearAllOfflineAssets(): Promise<boolean> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
    return true;
  } catch {
    return false;
  }
}

export function formatStorageBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 KB';
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
