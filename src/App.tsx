/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { User } from 'firebase/auth';
import { AlertCircle, X } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { AuthScreen } from './components/AuthScreen';
import { BillingTable } from './components/BillingTable';
import { ClientDetailDrawer } from './components/ClientDetailDrawer';
import { DocumentPreviewModal } from './components/DocumentPreviewModal';
import { DriveFolderModal } from './components/DriveFolderModal';
import { KpiStrip } from './components/KpiStrip';
import { MonthTabs } from './components/MonthTabs';
import { RecordFormModal } from './components/RecordFormModal';
import { TopNavBar } from './components/TopNavBar';
import { DEFAULT_DRIVE_CONFIG } from './data/mockBillingData';
import { googleSignIn, initAuth, logout } from './firebase';
import {
  batchSyncRecordsInFirestore,
  deleteRecordInFirestore,
  ensureUserWorkspace,
  saveRecordInFirestore,
  seedSampleRecordsInFirestore,
  subscribeToBillingRecords,
  toggleStatusInFirestore,
  updateDriveConfigInFirestore,
  updateNotesInFirestore,
} from './services/firestoreBilling';
import { BillingRecord, DriveConfig, MonthKey } from './types/billing';

export default function App() {
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);
  const [needsAuth, setNeedsAuth] = useState(true);
  const [user, setUser] = useState<User | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [authError, setAuthError] = useState('');

  const [records, setRecords] = useState<BillingRecord[]>([]);
  const [driveConfig, setDriveConfig] = useState<DriveConfig>(DEFAULT_DRIVE_CONFIG);
  const [dataLoading, setDataLoading] = useState(true);
  const [appError, setAppError] = useState<string | null>(null);

  const [selectedMonth, setSelectedMonth] = useState<MonthKey>('2026-01');
  const [selectedRecordId, setSelectedRecordId] = useState<string | null>(null);

  const [isFormModalOpen, setIsFormModalOpen] = useState(false);
  const [editingRecord, setEditingRecord] = useState<BillingRecord | null>(null);
  const [isDriveModalOpen, setIsDriveModalOpen] = useState(false);
  const [docPreviewRecord, setDocPreviewRecord] = useState<BillingRecord | null>(null);

  useEffect(() => {
    const unsubscribe = initAuth(
      (signedInUser, token) => {
        setUser(signedInUser);
        setAccessToken(token);
        setNeedsAuth(false);
        setIsCheckingAuth(false);
      },
      () => {
        setUser(null);
        setAccessToken(null);
        setNeedsAuth(true);
        setIsCheckingAuth(false);
        setRecords([]);
        setDriveConfig(DEFAULT_DRIVE_CONFIG);
        setSelectedRecordId(null);
        setDataLoading(false);
      }
    );
    return unsubscribe;
  }, []);

  const uid = !needsAuth ? user?.uid ?? null : null;

  useEffect(() => {
    if (isCheckingAuth || needsAuth || !uid) return;

    let isCancelled = false;
    setDataLoading(true);

    ensureUserWorkspace(uid)
      .then((ws) => {
        if (isCancelled) return;
        setDriveConfig(ws.driveConfig);
      })
      .catch((err) => {
        if (!isCancelled) {
          setAppError(err instanceof Error ? err.message : String(err));
        }
      });

    const unsubscribe = subscribeToBillingRecords(
      uid,
      (incoming) => {
        if (isCancelled) return;
        setRecords(incoming);
        setDataLoading(false);
      },
      (err) => {
        if (!isCancelled) {
          setDataLoading(false);
          setAppError(err.message);
        }
      }
    );

    return () => {
      isCancelled = true;
      unsubscribe();
    };
  }, [isCheckingAuth, needsAuth, uid]);

  const monthRecords = useMemo(() => {
    if (selectedMonth === 'all') return records;
    return records.filter((rec) => rec.monthKey === selectedMonth);
  }, [records, selectedMonth]);

  const activeRecord = useMemo(
    () => records.find((r) => r.id === selectedRecordId) ?? null,
    [records, selectedRecordId]
  );

  const handleSignIn = async () => {
    setAuthError('');
    setIsSigningIn(true);
    try {
      const res = await googleSignIn();
      setUser(res.user);
      setAccessToken(res.accessToken);
      setNeedsAuth(false);
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Gagal log masuk dengan Google.';
      if (!msg.includes('popup-closed-by-user')) {
        setAuthError(
          'Log masuk dibatalkan atau disekat oleh pelayar. Sila benarkan pop-up dan cuba semula.'
        );
      }
    } finally {
      setIsSigningIn(false);
    }
  };

  const handleReauthenticate = async (): Promise<string | null> => {
    try {
      const res = await googleSignIn();
      setUser(res.user);
      setAccessToken(res.accessToken);
      setNeedsAuth(false);
      return res.accessToken;
    } catch {
      return null;
    }
  };

  const handleSignOut = async () => {
    await logout();
  };

  const handleOpenAddModal = () => {
    setEditingRecord(null);
    setIsFormModalOpen(true);
  };

  const handleEditRecord = (record: BillingRecord) => {
    setEditingRecord(record);
    setIsFormModalOpen(true);
  };

  const handleSaveRecord = async (saved: BillingRecord) => {
    if (!uid) return;
    const isExisting = records.some((r) => r.id === saved.id);
    try {
      const savedId = await saveRecordInFirestore(uid, saved, isExisting);
      if (selectedMonth !== 'all' && selectedMonth !== saved.monthKey) {
        setSelectedMonth(saved.monthKey);
      }
      if (selectedRecordId === saved.id) {
        setSelectedRecordId(savedId);
      }
    } catch (err) {
      setAppError(err instanceof Error ? err.message : String(err));
    }
  };

  const handleApplySyncedRecords = async (recordsToSync: BillingRecord[]) => {
    if (!uid || recordsToSync.length === 0) return;
    const existingIds = new Set(records.map((r) => r.id));
    await batchSyncRecordsInFirestore(uid, recordsToSync, existingIds);
  };

  const handleToggleStatus = async (id: string) => {
    if (!uid) return;
    const target = records.find((r) => r.id === id);
    if (!target) return;
    const nextStatus = target.status === 'submitted' ? 'pending' : 'submitted';
    try {
      await toggleStatusInFirestore(uid, id, nextStatus);
    } catch (err) {
      setAppError(err instanceof Error ? err.message : String(err));
    }
  };

  const handleUpdateNotes = async (id: string, notes: string) => {
    if (!uid) return;
    try {
      await updateNotesInFirestore(uid, id, notes);
    } catch (err) {
      setAppError(err instanceof Error ? err.message : String(err));
    }
  };

  const handleDeleteRecord = async (id: string) => {
    if (!uid) return;
    try {
      await deleteRecordInFirestore(uid, id);
      if (selectedRecordId === id) {
        setSelectedRecordId(null);
      }
    } catch (err) {
      setAppError(err instanceof Error ? err.message : String(err));
    }
  };

  const handleSaveDriveConfig = useCallback(
    async (config: DriveConfig) => {
      if (!uid) return;
      setDriveConfig(config);
      try {
        await updateDriveConfigInFirestore(uid, config);
      } catch (err) {
        setAppError(err instanceof Error ? err.message : String(err));
      }
    },
    [uid]
  );

  if (isCheckingAuth) {
    return (
      <div className="min-h-screen bg-surface text-on-surface flex items-center justify-center p-6">
        <div className="text-sm text-on-surface-variant">Memeriksa sesi log masuk...</div>
      </div>
    );
  }

  if (needsAuth || !user) {
    return (
      <AuthScreen
        onSignIn={handleSignIn}
        isSigningIn={isSigningIn}
        authError={authError}
      />
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-surface text-on-surface">
      <TopNavBar
        onOpenDriveModal={() => setIsDriveModalOpen(true)}
        onOpenAddModal={handleOpenAddModal}
        userEmail={user.email}
        onSignOut={handleSignOut}
      />

      <main className="max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 flex-1 space-y-6">
        {appError && (
          <div className="px-4 py-3 rounded-xl bg-error-container/60 border border-error/40 flex items-center justify-between gap-3 text-xs sm:text-sm text-on-error-container">
            <div className="flex items-center gap-2 min-w-0">
              <AlertCircle className="w-4 h-4 text-error shrink-0" />
              <span className="truncate">{appError}</span>
            </div>
            <button
              type="button"
              onClick={() => setAppError(null)}
              aria-label="Tutup ralat"
              className="p-1 rounded-md hover:bg-surface-container/40 cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        <MonthTabs
          selectedMonth={selectedMonth}
          onSelectMonth={setSelectedMonth}
          records={records}
        />

        <KpiStrip records={monthRecords} selectedMonth={selectedMonth} />

        {dataLoading ? (
          <div className="bg-surface-container border border-outline-variant rounded-xl p-10 text-center text-sm text-on-surface-variant">
            Menyegerakkan rekod bil daripada Firestore...
          </div>
        ) : (
          <BillingTable
            records={monthRecords}
            allRecordsCount={records.length}
            selectedMonth={selectedMonth}
            selectedRecordId={selectedRecordId}
            onSelectRecord={(rec) => setSelectedRecordId(rec.id)}
            onOpenAddModal={handleOpenAddModal}
            onOpenDriveModal={() => setIsDriveModalOpen(true)}
            onResetSampleData={() => {
              if (uid) void seedSampleRecordsInFirestore(uid);
            }}
            canSeedSample={false}
          />
        )}
      </main>

      <ClientDetailDrawer
        record={activeRecord}
        onClose={() => setSelectedRecordId(null)}
        onToggleStatus={handleToggleStatus}
        onUpdateNotes={handleUpdateNotes}
        onEditRecord={handleEditRecord}
        onDeleteRecord={handleDeleteRecord}
        onOpenDocPreview={(rec) => setDocPreviewRecord(rec)}
      />

      <RecordFormModal
        isOpen={isFormModalOpen}
        editingRecord={editingRecord}
        defaultMonth={selectedMonth}
        onClose={() => {
          setIsFormModalOpen(false);
          setEditingRecord(null);
        }}
        onSave={handleSaveRecord}
      />

      <DriveFolderModal
        isOpen={isDriveModalOpen}
        records={records}
        driveConfig={driveConfig}
        accessToken={accessToken}
        onReauthenticate={handleReauthenticate}
        onSaveDriveConfig={handleSaveDriveConfig}
        onApplySyncedRecords={handleApplySyncedRecords}
        onSelectRecord={(rec) => {
          setSelectedMonth(rec.monthKey);
          setSelectedRecordId(rec.id);
        }}
        onOpenDocPreview={(rec) => setDocPreviewRecord(rec)}
        onClose={() => setIsDriveModalOpen(false)}
      />

      <DocumentPreviewModal
        record={docPreviewRecord}
        onClose={() => setDocPreviewRecord(null)}
      />
    </div>
  );
}
