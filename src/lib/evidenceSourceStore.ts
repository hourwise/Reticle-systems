import { hashBytes } from '@evidence';

export const EVIDENCE_SOURCE_STORE_NAME = 'reticle-evidence-store';
export const EVIDENCE_SOURCE_STORE_VERSION = 1;
export const EVIDENCE_SOURCE_OBJECT_STORE = 'sources';
export const EVIDENCE_SOURCE_MAX_BYTES = 10 * 1024 * 1024;

export type EvidenceSourceStatus = 'AVAILABLE' | 'MISSING' | 'CORRUPT' | 'UNSUPPORTED';

export interface EvidenceSourceMetadata {
  contentType: string;
  byteSize: number;
}

export interface StoredEvidenceSource extends EvidenceSourceMetadata {
  hash: string;
  bytes: ArrayBuffer;
}

export interface EvidenceSourceResult {
  status: EvidenceSourceStatus;
  source?: StoredEvidenceSource;
  error?: string;
}

export interface EvidenceSourceStore {
  putEvidenceSource: (
    hash: string,
    bytes: ArrayBuffer | Uint8Array,
    metadata: EvidenceSourceMetadata
  ) => Promise<EvidenceSourceResult>;
  getEvidenceSource: (hash: string) => Promise<EvidenceSourceResult>;
  hasEvidenceSource: (hash: string) => Promise<boolean>;
  deleteEvidenceSource: (hash: string) => Promise<EvidenceSourceResult>;
  verifyEvidenceSource: (hash: string) => Promise<EvidenceSourceResult>;
}

interface IndexedDbEvidenceSourceRecord extends StoredEvidenceSource {}

function normalizeHash(hash: string): string {
  return hash.trim().toLowerCase();
}

function copyBytes(bytes: ArrayBuffer | Uint8Array): ArrayBuffer {
  const view = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  return view.slice().buffer;
}

function unsupported(error: string): EvidenceSourceResult {
  return { status: 'UNSUPPORTED', error };
}

function corrupt(error: string): EvidenceSourceResult {
  return { status: 'CORRUPT', error };
}

function missing(error?: string): EvidenceSourceResult {
  return { status: 'MISSING', ...(error ? { error } : {}) };
}

function validateSourceInput(
  hash: string,
  bytes: ArrayBuffer | Uint8Array,
  metadata: EvidenceSourceMetadata
): EvidenceSourceResult | null {
  const normalized = normalizeHash(hash);
  const byteSize = bytes instanceof Uint8Array ? bytes.byteLength : bytes.byteLength;
  if (!normalized) return corrupt('An evidence source requires a content hash.');
  if (byteSize === 0) return corrupt('An evidence source cannot be empty.');
  if (byteSize > EVIDENCE_SOURCE_MAX_BYTES) {
    return unsupported('The evidence source exceeds the 10 MiB local storage limit.');
  }
  if (!metadata.contentType.trim()) return corrupt('An evidence source requires a content type.');
  if (metadata.byteSize !== byteSize) {
    return corrupt('Evidence source byte size metadata does not match the source bytes.');
  }
  return null;
}

async function verifyRecord(
  expectedHash: string,
  record: StoredEvidenceSource | undefined
): Promise<EvidenceSourceResult> {
  if (!record) return missing();
  if (
    typeof record.hash !== 'string' ||
    typeof record.contentType !== 'string' ||
    !Number.isInteger(record.byteSize) ||
    record.byteSize < 0 ||
    !(record.bytes instanceof ArrayBuffer)
  ) {
    return corrupt('Stored evidence source metadata or bytes are malformed.');
  }
  if (normalizeHash(record.hash) !== normalizeHash(expectedHash)) {
    return corrupt('Stored evidence source key does not match its record hash.');
  }
  if (record.byteSize !== record.bytes.byteLength) {
    return corrupt('Stored evidence source byte size does not match its bytes.');
  }
  const actualHash = await hashBytes(record.bytes);
  if (actualHash !== normalizeHash(expectedHash)) {
    return corrupt('Stored evidence source bytes do not match the original content hash.');
  }
  return {
    status: 'AVAILABLE',
    source: {
      hash: normalizeHash(expectedHash),
      contentType: record.contentType,
      byteSize: record.byteSize,
      bytes: copyBytes(record.bytes),
    },
  };
}

function requestResult<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('IndexedDB request failed.'));
  });
}

function transactionComplete(transaction: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onerror = () =>
      reject(transaction.error ?? new Error('IndexedDB transaction failed.'));
    transaction.onabort = () =>
      reject(transaction.error ?? new Error('IndexedDB transaction aborted.'));
  });
}

function openEvidenceDatabase(indexedDb: IDBFactory | undefined): Promise<IDBDatabase> {
  if (!indexedDb) {
    return Promise.reject(new Error('Browser-local evidence storage is not available.'));
  }
  return new Promise((resolve, reject) => {
    const request = indexedDb.open(EVIDENCE_SOURCE_STORE_NAME, EVIDENCE_SOURCE_STORE_VERSION);
    request.onupgradeneeded = () => {
      const database = request.result;
      if (!database.objectStoreNames.contains(EVIDENCE_SOURCE_OBJECT_STORE)) {
        database.createObjectStore(EVIDENCE_SOURCE_OBJECT_STORE, { keyPath: 'hash' });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('IndexedDB could not be opened.'));
    request.onblocked = () => reject(new Error('IndexedDB evidence storage is blocked.'));
  });
}

function makeIndexedDbStore(indexedDb: IDBFactory | undefined): EvidenceSourceStore {
  async function getRecord(hash: string): Promise<EvidenceSourceResult> {
    let database: IDBDatabase | undefined;
    try {
      database = await openEvidenceDatabase(indexedDb);
      const transaction = database.transaction(EVIDENCE_SOURCE_OBJECT_STORE, 'readonly');
      const request = transaction
        .objectStore(EVIDENCE_SOURCE_OBJECT_STORE)
        .get(normalizeHash(hash));
      const [record] = await Promise.all([
        requestResult(request),
        transactionComplete(transaction),
      ]);
      return verifyRecord(hash, record as IndexedDbEvidenceSourceRecord | undefined);
    } catch (error) {
      return unsupported(error instanceof Error ? error.message : 'Evidence storage read failed.');
    } finally {
      database?.close();
    }
  }

  return {
    async putEvidenceSource(hash, bytes, metadata) {
      const validation = validateSourceInput(hash, bytes, metadata);
      if (validation) return validation;
      const normalizedHash = normalizeHash(hash);
      const sourceBytes = copyBytes(bytes);
      let database: IDBDatabase | undefined;
      try {
        const actualHash = await hashBytes(sourceBytes);
        if (actualHash !== normalizedHash) {
          return corrupt('Evidence source bytes do not match the supplied content hash.');
        }
        database = await openEvidenceDatabase(indexedDb);
        const transaction = database.transaction(EVIDENCE_SOURCE_OBJECT_STORE, 'readwrite');
        transaction.objectStore(EVIDENCE_SOURCE_OBJECT_STORE).put({
          hash: normalizedHash,
          contentType: metadata.contentType.trim(),
          byteSize: sourceBytes.byteLength,
          bytes: sourceBytes,
        } satisfies IndexedDbEvidenceSourceRecord);
        await transactionComplete(transaction);
        return getRecord(normalizedHash);
      } catch (error) {
        return unsupported(
          error instanceof Error ? error.message : 'Evidence storage write failed.'
        );
      } finally {
        database?.close();
      }
    },

    getEvidenceSource: getRecord,

    async hasEvidenceSource(hash) {
      const result = await getRecord(hash);
      return result.status === 'AVAILABLE';
    },

    async deleteEvidenceSource(hash) {
      let database: IDBDatabase | undefined;
      try {
        database = await openEvidenceDatabase(indexedDb);
        const transaction = database.transaction(EVIDENCE_SOURCE_OBJECT_STORE, 'readwrite');
        transaction.objectStore(EVIDENCE_SOURCE_OBJECT_STORE).delete(normalizeHash(hash));
        await transactionComplete(transaction);
        return missing();
      } catch (error) {
        return unsupported(
          error instanceof Error ? error.message : 'Evidence storage delete failed.'
        );
      } finally {
        database?.close();
      }
    },

    verifyEvidenceSource: getRecord,
  };
}

export function createIndexedDbEvidenceSourceStore(
  indexedDb: IDBFactory | undefined = typeof globalThis.indexedDB === 'undefined'
    ? undefined
    : globalThis.indexedDB
): EvidenceSourceStore {
  return makeIndexedDbStore(indexedDb);
}

export interface InMemoryEvidenceSourceStore extends EvidenceSourceStore {
  readonly records: Map<string, StoredEvidenceSource>;
}

export function createInMemoryEvidenceSourceStore(): InMemoryEvidenceSourceStore {
  const records = new Map<string, StoredEvidenceSource>();
  const store: InMemoryEvidenceSourceStore = {
    records,

    async putEvidenceSource(hash, bytes, metadata) {
      const validation = validateSourceInput(hash, bytes, metadata);
      if (validation) return validation;
      const normalizedHash = normalizeHash(hash);
      const sourceBytes = copyBytes(bytes);
      const actualHash = await hashBytes(sourceBytes);
      if (actualHash !== normalizedHash) {
        return corrupt('Evidence source bytes do not match the supplied content hash.');
      }
      records.set(normalizedHash, {
        hash: normalizedHash,
        contentType: metadata.contentType.trim(),
        byteSize: sourceBytes.byteLength,
        bytes: sourceBytes,
      });
      return store.verifyEvidenceSource(normalizedHash);
    },

    async getEvidenceSource(hash) {
      return verifyRecord(normalizeHash(hash), records.get(normalizeHash(hash)));
    },

    async hasEvidenceSource(hash) {
      const result = await store.getEvidenceSource(hash);
      return result.status === 'AVAILABLE';
    },

    async deleteEvidenceSource(hash) {
      records.delete(normalizeHash(hash));
      return missing();
    },

    async verifyEvidenceSource(hash) {
      return verifyRecord(normalizeHash(hash), records.get(normalizeHash(hash)));
    },
  };
  return store;
}

export const localEvidenceSourceStore = createIndexedDbEvidenceSourceStore();
