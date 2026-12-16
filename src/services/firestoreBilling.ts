import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { DEFAULT_DRIVE_CONFIG, INITIAL_BILLING_RECORDS } from '../data/mockBillingData';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  BillingRecord,
  DriveConfig,
  ProductionCostItem,
  SubmissionStatus,
} from '../types/billing';
import { formatTodayMalay } from '../utils/formatters';

export const SCHEMA_LIMITS = {
  OWNER_ID_MAX: 128,
  MASTER_FOLDER_NAME_MAX: 120,
  MASTER_FOLDER_URL_MAX: 500,
  CLIENT_NAME_MAX: 160,
  CAMPAIGN_NAME_MAX: 200,
  SALES_EXEC_MAX: 120,
  VENDOR_MAX: 100,
  JOB_NO_MAX: 64,
  DELIVERY_DATE_MAX: 40,
  NOTES_MAX: 500,
  DRIVE_FILE_NAME_MAX: 250,
  DRIVE_FILE_URL_MAX: 500,
  UPDATED_AT_LABEL_MAX: 32,
  PRODUCTION_ITEMS_MAX: 20,
  ITEM_ID_MAX: 80,
  ITEM_LABEL_MAX: 160,
} as const;

const ID_PATTERN = /^[a-zA-Z0-9_\-]+$/;

function clampStr(value: string, maxLen: number, fallback = ''): string {
  const trimmed = (value ?? '').trim();
  if (!trimmed) return fallback;
  return trimmed.slice(0, maxLen);
}

function sanitizeId(rawId: string, prefix = 'rec'): string {
  const cleaned = (rawId ?? '').replace(/[^a-zA-Z0-9_\-]/g, '');
  if (cleaned && ID_PATTERN.test(cleaned)) {
    return cleaned.slice(0, SCHEMA_LIMITS.OWNER_ID_MAX);
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

function sanitizeProductionItems(items: ProductionCostItem[]): ProductionCostItem[] {
  return (items ?? []).slice(0, SCHEMA_LIMITS.PRODUCTION_ITEMS_MAX).map((item, idx) => ({
    id: sanitizeId(item.id || `item-${idx + 1}`, 'item').slice(0, SCHEMA_LIMITS.ITEM_ID_MAX),
    label: clampStr(item.label, SCHEMA_LIMITS.ITEM_LABEL_MAX, `Item Kos ${idx + 1}`),
    amount: Math.max(0, Number(item.amount) || 0),
  }));
}

function sanitizeRecordFields(record: BillingRecord) {
  return {
    monthKey: record.monthKey,
    clientName: clampStr(record.clientName, SCHEMA_LIMITS.CLIENT_NAME_MAX, 'Klien'),
    campaignName: clampStr(record.campaignName, SCHEMA_LIMITS.CAMPAIGN_NAME_MAX, 'Kempen'),
    salesExec: clampStr(record.salesExec, SCHEMA_LIMITS.SALES_EXEC_MAX, 'Sales'),
    vendor: clampStr(record.vendor, SCHEMA_LIMITS.VENDOR_MAX, 'MPA (Hot FM)'),
    jobNo: clampStr(record.jobNo, SCHEMA_LIMITS.JOB_NO_MAX, ''),
    deliveryDate: clampStr(record.deliveryDate, SCHEMA_LIMITS.DELIVERY_DATE_MAX, ''),
    airtimeCost: Math.max(0, Number(record.airtimeCost) || 0),
    productionItems: sanitizeProductionItems(record.productionItems),
    status: (record.status === 'submitted' ? 'submitted' : 'pending') as SubmissionStatus,
    notes: clampStr(record.notes, SCHEMA_LIMITS.NOTES_MAX, ''),
    driveFileName: clampStr(record.driveFileName, SCHEMA_LIMITS.DRIVE_FILE_NAME_MAX, ''),
    driveFileUrl: clampStr(record.driveFileUrl, SCHEMA_LIMITS.DRIVE_FILE_URL_MAX, ''),
    updatedAtLabel: clampStr(
      record.updatedAt || formatTodayMalay(),
      SCHEMA_LIMITS.UPDATED_AT_LABEL_MAX,
      formatTodayMalay()
    ),
  };
}

export interface WorkspaceState {
  driveConfig: DriveConfig;
  seededSample: boolean;
}

export async function ensureUserWorkspace(uid: string): Promise<WorkspaceState> {
  const path = `users/${uid}`;
  const ref = doc(db, 'users', uid);

  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const data = snap.data();
      return {
        driveConfig: {
          masterFolderName:
            typeof data.masterFolderName === 'string'
              ? data.masterFolderName
              : DEFAULT_DRIVE_CONFIG.masterFolderName,
          masterFolderUrl:
            typeof data.masterFolderUrl === 'string'
              ? data.masterFolderUrl
              : DEFAULT_DRIVE_CONFIG.masterFolderUrl,
        },
        seededSample: Boolean(data.seededSample),
      };
    }

    const initialPayload = {
      ownerId: uid,
      masterFolderName: clampStr(
        DEFAULT_DRIVE_CONFIG.masterFolderName,
        SCHEMA_LIMITS.MASTER_FOLDER_NAME_MAX,
        'BILLING SUMMARY 2026 (Google Drive)'
      ),
      masterFolderUrl: clampStr(
        DEFAULT_DRIVE_CONFIG.masterFolderUrl,
        SCHEMA_LIMITS.MASTER_FOLDER_URL_MAX,
        'https://drive.google.com'
      ),
      seededSample: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    await setDoc(ref, initialPayload);
    return {
      driveConfig: { ...DEFAULT_DRIVE_CONFIG },
      seededSample: false,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function updateDriveConfigInFirestore(
  uid: string,
  config: DriveConfig
): Promise<void> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      masterFolderName: clampStr(
        config.masterFolderName,
        SCHEMA_LIMITS.MASTER_FOLDER_NAME_MAX,
        DEFAULT_DRIVE_CONFIG.masterFolderName
      ),
      masterFolderUrl: clampStr(
        config.masterFolderUrl,
        SCHEMA_LIMITS.MASTER_FOLDER_URL_MAX,
        DEFAULT_DRIVE_CONFIG.masterFolderUrl
      ),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export function subscribeToBillingRecords(
  uid: string,
  onRecords: (records: BillingRecord[]) => void,
  onError: (err: Error) => void
): () => void {
  const path = `users/${uid}/records`;
  const q = query(
    collection(db, 'users', uid, 'records'),
    where('ownerId', '==', uid),
    limit(100)
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const items: BillingRecord[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          monthKey: data.monthKey,
          clientName: data.clientName ?? '',
          campaignName: data.campaignName ?? '',
          salesExec: data.salesExec ?? '',
          vendor: data.vendor ?? '',
          jobNo: data.jobNo ?? '',
          deliveryDate: data.deliveryDate ?? '',
          airtimeCost: Number(data.airtimeCost) || 0,
          productionItems: Array.isArray(data.productionItems) ? data.productionItems : [],
          status: data.status === 'submitted' ? 'submitted' : 'pending',
          notes: data.notes ?? '',
          driveFileName: data.driveFileName ?? '',
          driveFileUrl: data.driveFileUrl ?? '',
          updatedAt: data.updatedAtLabel ?? '',
        };
      });
      onRecords(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export async function saveRecordInFirestore(
  uid: string,
  record: BillingRecord,
  isExisting: boolean
): Promise<string> {
  const safeId = sanitizeId(record.id, 'rec');
  const path = `users/${uid}/records/${safeId}`;
  const fields = sanitizeRecordFields(record);

  try {
    if (isExisting) {
      await updateDoc(doc(db, 'users', uid, 'records', safeId), {
        ...fields,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(doc(db, 'users', uid, 'records', safeId), {
        ownerId: uid,
        ...fields,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return safeId;
  } catch (error) {
    handleFirestoreError(
      error,
      isExisting ? OperationType.UPDATE : OperationType.CREATE,
      path
    );
  }
}

export async function toggleStatusInFirestore(
  uid: string,
  recordId: string,
  nextStatus: SubmissionStatus
): Promise<void> {
  const safeId = sanitizeId(recordId);
  const path = `users/${uid}/records/${safeId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'records', safeId), {
      status: nextStatus,
      updatedAtLabel: formatTodayMalay(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateNotesInFirestore(
  uid: string,
  recordId: string,
  notes: string
): Promise<void> {
  const safeId = sanitizeId(recordId);
  const path = `users/${uid}/records/${safeId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'records', safeId), {
      notes: clampStr(notes, SCHEMA_LIMITS.NOTES_MAX, ''),
      updatedAtLabel: formatTodayMalay(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteRecordInFirestore(
  uid: string,
  recordId: string
): Promise<void> {
  const safeId = sanitizeId(recordId);
  const path = `users/${uid}/records/${safeId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'records', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function seedSampleRecordsInFirestore(uid: string): Promise<void> {
  const path = `users/${uid}/records`;
  const batch = writeBatch(db);
  // Seed up to 10 sample records (Jan–Mac 2026) in one atomic batch
  const sampleSubset = INITIAL_BILLING_RECORDS.slice(0, 10);

  for (const rec of sampleSubset) {
    const safeId = sanitizeId(rec.id);
    const fields = sanitizeRecordFields(rec);
    batch.set(doc(db, 'users', uid, 'records', safeId), {
      ownerId: uid,
      ...fields,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  batch.update(doc(db, 'users', uid), {
    seededSample: true,
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function batchSyncRecordsInFirestore(
  uid: string,
  recordsToSync: BillingRecord[],
  existingIds: Set<string>
): Promise<void> {
  const path = `users/${uid}/records`;
  // Firestore writeBatch supports up to 500 operations; chunk into batches of 400
  for (let i = 0; i < recordsToSync.length; i += 400) {
    const chunk = recordsToSync.slice(i, i + 400);
    const batch = writeBatch(db);

    for (const rec of chunk) {
      const safeId = sanitizeId(rec.id, 'rec');
      const fields = sanitizeRecordFields(rec);
      const ref = doc(db, 'users', uid, 'records', safeId);

      if (existingIds.has(safeId)) {
        batch.update(ref, {
          ...fields,
          updatedAt: serverTimestamp(),
        });
      } else {
        batch.set(ref, {
          ownerId: uid,
          ...fields,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    }

    try {
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  }
}
