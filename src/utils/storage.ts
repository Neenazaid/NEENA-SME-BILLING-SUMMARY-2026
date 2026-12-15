import { DEFAULT_DRIVE_CONFIG, INITIAL_BILLING_RECORDS } from '../data/mockBillingData';
import { BillingRecord, DriveConfig } from '../types/billing';

const RECORDS_STORAGE_KEY = 'billing_tracker_2026_records_v1';
const DRIVE_STORAGE_KEY = 'billing_tracker_2026_drive_v1';

export function loadBillingRecords(): BillingRecord[] {
  try {
    const raw = localStorage.getItem(RECORDS_STORAGE_KEY);
    if (!raw) {
      localStorage.setItem(RECORDS_STORAGE_KEY, JSON.stringify(INITIAL_BILLING_RECORDS));
      return INITIAL_BILLING_RECORDS;
    }
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed;
    }
    return INITIAL_BILLING_RECORDS;
  } catch {
    return INITIAL_BILLING_RECORDS;
  }
}

export function saveBillingRecords(records: BillingRecord[]): void {
  try {
    localStorage.setItem(RECORDS_STORAGE_KEY, JSON.stringify(records));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function resetBillingRecords(): BillingRecord[] {
  saveBillingRecords(INITIAL_BILLING_RECORDS);
  return INITIAL_BILLING_RECORDS;
}

export function loadDriveConfig(): DriveConfig {
  try {
    const raw = localStorage.getItem(DRIVE_STORAGE_KEY);
    if (!raw) return DEFAULT_DRIVE_CONFIG;
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed.masterFolderUrl === 'string') {
      return {
        masterFolderName: parsed.masterFolderName || DEFAULT_DRIVE_CONFIG.masterFolderName,
        masterFolderUrl: parsed.masterFolderUrl || DEFAULT_DRIVE_CONFIG.masterFolderUrl,
      };
    }
    return DEFAULT_DRIVE_CONFIG;
  } catch {
    return DEFAULT_DRIVE_CONFIG;
  }
}

export function saveDriveConfig(config: DriveConfig): void {
  try {
    localStorage.setItem(DRIVE_STORAGE_KEY, JSON.stringify(config));
  } catch {
    // Ignore storage quota errors gracefully
  }
}
