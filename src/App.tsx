/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useMemo, useState } from 'react';
import { BillingTable } from './components/BillingTable';
import { ClientDetailDrawer } from './components/ClientDetailDrawer';
import { DocumentPreviewModal } from './components/DocumentPreviewModal';
import { DriveFolderModal } from './components/DriveFolderModal';
import { KpiStrip } from './components/KpiStrip';
import { MonthTabs } from './components/MonthTabs';
import { RecordFormModal } from './components/RecordFormModal';
import { TopNavBar } from './components/TopNavBar';
import { BillingRecord, DriveConfig, MonthKey } from './types/billing';
import { formatTodayMalay } from './utils/formatters';
import {
  loadBillingRecords,
  loadDriveConfig,
  resetBillingRecords,
  saveBillingRecords,
  saveDriveConfig,
} from './utils/storage';

export default function App() {
  const [records, setRecords] = useState<BillingRecord[]>(() => loadBillingRecords());
  const [driveConfig, setDriveConfig] = useState<DriveConfig>(() => loadDriveConfig());
  const [selectedMonth, setSelectedMonth] = useState<MonthKey>('2026-01');
  const [selectedRecordId, setSelectedRecordId] = useState<string | null>(null);

  const [isFormModalOpen, setIsFormModalOpen] = useState(false);
  const [editingRecord, setEditingRecord] = useState<BillingRecord | null>(null);
  const [isDriveModalOpen, setIsDriveModalOpen] = useState(false);
  const [docPreviewRecord, setDocPreviewRecord] = useState<BillingRecord | null>(null);

  useEffect(() => {
    saveBillingRecords(records);
  }, [records]);

  useEffect(() => {
    saveDriveConfig(driveConfig);
  }, [driveConfig]);

  const monthRecords = useMemo(() => {
    if (selectedMonth === 'all') return records;
    return records.filter((rec) => rec.monthKey === selectedMonth);
  }, [records, selectedMonth]);

  const activeRecord = useMemo(
    () => records.find((r) => r.id === selectedRecordId) ?? null,
    [records, selectedRecordId]
  );

  const handleOpenAddModal = () => {
    setEditingRecord(null);
    setIsFormModalOpen(true);
  };

  const handleEditRecord = (record: BillingRecord) => {
    setEditingRecord(record);
    setIsFormModalOpen(true);
  };

  const handleSaveRecord = (saved: BillingRecord) => {
    setRecords((prev) => {
      const exists = prev.some((r) => r.id === saved.id);
      if (exists) {
        return prev.map((r) => (r.id === saved.id ? saved : r));
      }
      return [saved, ...prev];
    });

    if (selectedMonth !== 'all' && selectedMonth !== saved.monthKey) {
      setSelectedMonth(saved.monthKey);
    }

    if (selectedRecordId === saved.id) {
      setSelectedRecordId(saved.id);
    }
  };

  const handleToggleStatus = (id: string) => {
    const today = formatTodayMalay();
    setRecords((prev) =>
      prev.map((rec) =>
        rec.id === id
          ? {
              ...rec,
              status: rec.status === 'submitted' ? 'pending' : 'submitted',
              updatedAt: today,
            }
          : rec
      )
    );
  };

  const handleUpdateNotes = (id: string, notes: string) => {
    const today = formatTodayMalay();
    setRecords((prev) =>
      prev.map((rec) =>
        rec.id === id
          ? {
              ...rec,
              notes,
              updatedAt: today,
            }
          : rec
      )
    );
  };

  const handleDeleteRecord = (id: string) => {
    setRecords((prev) => prev.filter((rec) => rec.id !== id));
    if (selectedRecordId === id) {
      setSelectedRecordId(null);
    }
  };

  const handleResetSampleData = () => {
    const fresh = resetBillingRecords();
    setRecords(fresh);
    setSelectedRecordId(null);
    setSelectedMonth('2026-01');
  };

  return (
    <div className="min-h-screen flex flex-col bg-surface text-on-surface">
      <TopNavBar
        onOpenDriveModal={() => setIsDriveModalOpen(true)}
        onOpenAddModal={handleOpenAddModal}
      />

      <main className="max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 flex-1 space-y-6">
        <MonthTabs
          selectedMonth={selectedMonth}
          onSelectMonth={setSelectedMonth}
          records={records}
        />

        <KpiStrip records={monthRecords} selectedMonth={selectedMonth} />

        <BillingTable
          records={monthRecords}
          allRecordsCount={records.length}
          selectedMonth={selectedMonth}
          selectedRecordId={selectedRecordId}
          onSelectRecord={(rec) => setSelectedRecordId(rec.id)}
          onOpenAddModal={handleOpenAddModal}
          onResetSampleData={handleResetSampleData}
        />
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
        onSaveDriveConfig={setDriveConfig}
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
