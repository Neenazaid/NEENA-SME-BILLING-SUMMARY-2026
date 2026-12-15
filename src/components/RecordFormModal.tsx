import { Plus, Trash2, X } from 'lucide-react';
import React, { useEffect, useState } from 'react';
import {
  BillingRecord,
  MonthKey,
  ProductionCostItem,
  SubmissionStatus,
} from '../types/billing';
import { MONTHS_2026, formatRM, formatTodayMalay } from '../utils/formatters';

interface RecordFormModalProps {
  isOpen: boolean;
  editingRecord: BillingRecord | null;
  defaultMonth: MonthKey;
  onClose: () => void;
  onSave: (record: BillingRecord) => void;
}

const VENDOR_SUGGESTIONS = [
  'MPA (Hot FM)',
  'Fly FM',
  '8FM',
  'Kool 101',
  'Molek FM',
  'TV3',
  'Media Prima Digital',
];

const PRODUCTION_ITEM_PRESETS = [
  'Prod Cost Live Update',
  'Logistic Petrol/Tol',
  'Merchandise & Prizes',
  'Talent Token',
  'CLR Klang Valley',
  'Script & Production',
  'Talent Fee VO',
];

function createEmptyItem(label = '', amount = 0): ProductionCostItem {
  return {
    id: `item-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    label,
    amount,
  };
}

export function RecordFormModal({
  isOpen,
  editingRecord,
  defaultMonth,
  onClose,
  onSave,
}: RecordFormModalProps) {
  const fallbackMonth: Exclude<MonthKey, 'all'> =
    defaultMonth === 'all' ? '2026-01' : defaultMonth;

  const [monthKey, setMonthKey] = useState<Exclude<MonthKey, 'all'>>(fallbackMonth);
  const [clientName, setClientName] = useState('');
  const [campaignName, setCampaignName] = useState('');
  const [salesExec, setSalesExec] = useState('');
  const [vendor, setVendor] = useState('MPA (Hot FM)');
  const [jobNo, setJobNo] = useState('');
  const [deliveryDate, setDeliveryDate] = useState('');
  const [airtimeCost, setAirtimeCost] = useState('');
  const [productionItems, setProductionItems] = useState<ProductionCostItem[]>([
    createEmptyItem('Script & Production', 0),
  ]);
  const [status, setStatus] = useState<SubmissionStatus>('pending');
  const [driveFileName, setDriveFileName] = useState('');
  const [driveFileUrl, setDriveFileUrl] = useState('');
  const [notes, setNotes] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setErrorMsg('');

    if (editingRecord) {
      setMonthKey(editingRecord.monthKey);
      setClientName(editingRecord.clientName);
      setCampaignName(editingRecord.campaignName);
      setSalesExec(editingRecord.salesExec);
      setVendor(editingRecord.vendor);
      setJobNo(editingRecord.jobNo);
      setDeliveryDate(editingRecord.deliveryDate);
      setAirtimeCost(String(editingRecord.airtimeCost));
      setProductionItems(
        editingRecord.productionItems.length > 0
          ? editingRecord.productionItems.map((i) => ({ ...i }))
          : [createEmptyItem('', 0)]
      );
      setStatus(editingRecord.status);
      setDriveFileName(editingRecord.driveFileName);
      setDriveFileUrl(editingRecord.driveFileUrl);
      setNotes(editingRecord.notes);
    } else {
      setMonthKey(fallbackMonth);
      setClientName('');
      setCampaignName('');
      setSalesExec('');
      setVendor('MPA (Hot FM)');
      const monthNum = fallbackMonth.split('-')[1] || '01';
      setJobNo(`B/OMN/2026/${monthNum}/`);
      setDeliveryDate('');
      setAirtimeCost('');
      setProductionItems([
        createEmptyItem('Script & Production', 0),
        createEmptyItem('Talent Fee VO', 0),
      ]);
      setStatus('pending');
      setDriveFileName('');
      setDriveFileUrl('');
      setNotes('');
    }
  }, [isOpen, editingRecord, fallbackMonth]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const parsedAirtime = Math.max(0, Number(airtimeCost) || 0);
  const prodTotal = productionItems.reduce(
    (sum, item) => sum + Math.max(0, Number(item.amount) || 0),
    0
  );
  const grandTotal = parsedAirtime + prodTotal;

  const handleUpdateItem = (id: string, field: 'label' | 'amount', value: string) => {
    setProductionItems((prev) =>
      prev.map((item) => {
        if (item.id !== id) return item;
        if (field === 'label') return { ...item, label: value };
        return { ...item, amount: Math.max(0, Number(value) || 0) };
      })
    );
  };

  const handleRemoveItem = (id: string) => {
    setProductionItems((prev) => prev.filter((item) => item.id !== id));
  };

  const handleAddItem = (presetLabel = '') => {
    setProductionItems((prev) => [...prev, createEmptyItem(presetLabel, 0)]);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!clientName.trim() || !campaignName.trim() || !salesExec.trim()) {
      setErrorMsg('Sila lengkapkan Nama Klien, Nama Kempen, dan Eksekutif Sales.');
      return;
    }

    const cleanedItems = productionItems
      .filter((item) => item.label.trim() !== '' || item.amount > 0)
      .map((item) => ({
        id: item.id,
        label: item.label.trim() || 'Item Kos Produksi',
        amount: Math.max(0, Number(item.amount) || 0),
      }));

    const autoFileName =
      driveFileName.trim() ||
      `BILLING SUMMARY _ JUSTIFICATION ${clientName.trim().toUpperCase()} ${campaignName
        .trim()
        .toUpperCase()} RM${prodTotal}.pdf`;

    const record: BillingRecord = {
      id: editingRecord?.id ?? `rec-${Date.now()}`,
      monthKey,
      clientName: clientName.trim(),
      campaignName: campaignName.trim(),
      salesExec: salesExec.trim(),
      vendor: vendor.trim() || 'MPA (Hot FM)',
      jobNo: jobNo.trim(),
      deliveryDate: deliveryDate.trim(),
      airtimeCost: parsedAirtime,
      productionItems: cleanedItems,
      status,
      notes: notes.trim(),
      driveFileName: autoFileName,
      driveFileUrl: driveFileUrl.trim(),
      updatedAt: formatTodayMalay(),
    };

    onSave(record);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label={editingRecord ? 'Sunting Rekod Billing 2026' : 'Tambah Rekod Billing 2026'}
    >
      <div
        className="fixed inset-0 bg-surface-container-lowest/80 backdrop-blur-xs"
        onClick={onClose}
      />

      <div className="relative z-10 w-full max-w-2xl bg-surface-container border border-outline-variant rounded-xl shadow-2xl flex flex-col max-h-[90vh]">
        {/* Modal Header */}
        <div className="px-6 py-4 border-b border-outline-variant flex items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-lg font-semibold text-on-surface">
              {editingRecord ? 'Kemaskini Rekod Billing 2026' : 'Tambah Rekod Billing 2026'}
            </h2>
            <p className="text-xs text-on-surface-variant mt-0.5">
              Masukkan maklumat kempen, pecahan kos produksi, dan rujukan dokumen Drive.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup modal"
            className="p-1.5 rounded-lg text-on-surface-variant hover:bg-surface-variant hover:text-on-surface transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <form id="billing-record-form" onSubmit={handleSubmit} className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
          {errorMsg && (
            <div className="px-4 py-3 rounded-lg bg-error-container/60 border border-error/40 text-xs sm:text-sm text-on-error-container">
              {errorMsg}
            </div>
          )}

          {/* Client & Campaign Info */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-on-surface-variant mb-1.5">
                Nama Klien *
              </label>
              <input
                type="text"
                required
                value={clientName}
                onChange={(e) => setClientName(e.target.value)}
                placeholder="cth. Bank Simpanan Nasional"
                className="w-full px-3.5 py-2 rounded-lg bg-surface-container-low border border-outline-variant text-sm text-on-surface placeholder:text-outline focus:outline-none focus:border-primary"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-on-surface-variant mb-1.5">
                Nama Kempen *
              </label>
              <input
                type="text"
                required
                value={campaignName}
                onChange={(e) => setCampaignName(e.target.value)}
                placeholder="cth. BSN Open Day Putrajaya 2026"
                className="w-full px-3.5 py-2 rounded-lg bg-surface-container-low border border-outline-variant text-sm text-on-surface placeholder:text-outline focus:outline-none focus:border-primary"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-on-surface-variant mb-1.5">
                Bulan Billing *
              </label>
              <select
                value={monthKey}
                onChange={(e) => setMonthKey(e.target.value as Exclude<MonthKey, 'all'>)}
                className="w-full px-3.5 py-2 rounded-lg bg-surface-container-low border border-outline-variant text-sm text-on-surface focus:outline-none focus:border-primary cursor-pointer"
              >
                {MONTHS_2026.map((m) => (
                  <option key={m.key} value={m.key}>
                    {m.fullLabel}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-on-surface-variant mb-1.5">
                Eksekutif Sales *
              </label>
              <input
                type="text"
                required
                value={salesExec}
                onChange={(e) => setSalesExec(e.target.value)}
                placeholder="cth. Azizi Jaafar / Ariff Syafik"
                className="w-full px-3.5 py-2 rounded-lg bg-surface-container-low border border-outline-variant text-sm text-on-surface placeholder:text-outline focus:outline-none focus:border-primary"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-on-surface-variant mb-1.5">
                Vendor / Stesen
              </label>
              <input
                type="text"
                list="vendor-suggestions"
                value={vendor}
                onChange={(e) => setVendor(e.target.value)}
                placeholder="cth. MPA (Hot FM)"
                className="w-full px-3.5 py-2 rounded-lg bg-surface-container-low border border-outline-variant text-sm text-on-surface placeholder:text-outline focus:outline-none focus:border-primary"
              />
              <datalist id="vendor-suggestions">
                {VENDOR_SUGGESTIONS.map((v) => (
                  <option key={v} value={v} />
                ))}
              </datalist>
            </div>

            <div>
              <label className="block text-xs font-semibold text-on-surface-variant mb-1.5">
                No. Kerja (Job No)
              </label>
              <input
                type="text"
                value={jobNo}
                onChange={(e) => setJobNo(e.target.value)}
                placeholder="cth. B/OMN/2026/01/142"
                className="w-full px-3.5 py-2 rounded-lg bg-surface-container-low border border-outline-variant text-sm font-mono text-on-surface placeholder:text-outline focus:outline-none focus:border-primary"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-on-surface-variant mb-1.5">
                Tarikh Delivery
              </label>
              <input
                type="text"
                value={deliveryDate}
                onChange={(e) => setDeliveryDate(e.target.value)}
                placeholder="cth. 27 Jan 2026"
                className="w-full px-3.5 py-2 rounded-lg bg-surface-container-low border border-outline-variant text-sm text-on-surface placeholder:text-outline focus:outline-none focus:border-primary"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-on-surface-variant mb-1.5">
                Kos Airtime / Media (RM)
              </label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={airtimeCost}
                onChange={(e) => setAirtimeCost(e.target.value)}
                placeholder="0"
                className="w-full px-3.5 py-2 rounded-lg bg-surface-container-low border border-outline-variant text-sm text-on-surface tabular-nums placeholder:text-outline focus:outline-none focus:border-primary"
              />
            </div>
          </div>

          {/* Production Cost Breakdown */}
          <div className="bg-surface-container-low border border-outline-variant rounded-xl p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold text-on-surface">
                  Pecahan Kos Produksi
                </h3>
                <p className="text-xs text-on-surface-variant">
                  Tambah item kos produksi untuk mengira jumlah secara automatik.
                </p>
              </div>
              <button
                type="button"
                onClick={() => handleAddItem('')}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-outline-variant bg-surface-container-high text-xs font-semibold text-on-surface hover:bg-surface-variant transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5 text-primary" />
                <span>Tambah Item</span>
              </button>
            </div>

            {/* Quick Preset Buttons */}
            <div className="flex flex-wrap gap-1.5">
              {PRODUCTION_ITEM_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => handleAddItem(preset)}
                  className="px-2 py-1 rounded-md bg-surface-container border border-outline-variant/70 text-[11px] text-on-surface-variant hover:text-on-surface hover:border-primary/60 transition-colors cursor-pointer"
                >
                  + {preset}
                </button>
              ))}
            </div>

            <div className="space-y-2">
              {productionItems.map((item, idx) => (
                <div key={item.id} className="flex items-center gap-2">
                  <input
                    type="text"
                    value={item.label}
                    onChange={(e) => handleUpdateItem(item.id, 'label', e.target.value)}
                    placeholder={`Nama item kos #${idx + 1}`}
                    className="flex-1 px-3 py-1.5 rounded-lg bg-surface-container border border-outline-variant text-sm text-on-surface placeholder:text-outline focus:outline-none focus:border-primary"
                  />
                  <div className="relative w-32">
                    <span className="text-xs text-outline absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none">
                      RM
                    </span>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={item.amount || ''}
                      onChange={(e) => handleUpdateItem(item.id, 'amount', e.target.value)}
                      placeholder="0"
                      className="w-full pl-9 pr-2.5 py-1.5 rounded-lg bg-surface-container border border-outline-variant text-sm text-right text-on-surface tabular-nums focus:outline-none focus:border-primary"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => handleRemoveItem(item.id)}
                    aria-label="Buang item"
                    className="p-1.5 rounded-lg text-outline hover:text-error hover:bg-error-container/40 transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>

            {/* Live Totals Preview */}
            <div className="pt-3 border-t border-outline-variant flex flex-wrap items-center justify-between gap-3 text-xs sm:text-sm">
              <span className="text-on-surface-variant">
                Jumlah Kos Produksi:{' '}
                <strong className="text-primary tabular-nums">{formatRM(prodTotal)}</strong>
              </span>
              <span className="text-on-surface-variant">
                Total Investment:{' '}
                <strong className="text-on-surface tabular-nums">{formatRM(grandTotal)}</strong>
              </span>
            </div>
          </div>

          {/* Status & Drive Metadata */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-on-surface-variant mb-1.5">
                Status Penghantaran
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setStatus('submitted')}
                  className={`py-2 px-3 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
                    status === 'submitted'
                      ? 'bg-on-secondary-fixed border-secondary/60 text-secondary'
                      : 'bg-surface-container-low border-outline-variant text-on-surface-variant hover:text-on-surface'
                  }`}
                >
                  Dah Submit
                </button>
                <button
                  type="button"
                  onClick={() => setStatus('pending')}
                  className={`py-2 px-3 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
                    status === 'pending'
                      ? 'bg-on-tertiary-fixed border-tertiary/60 text-tertiary'
                      : 'bg-surface-container-low border-outline-variant text-on-surface-variant hover:text-on-surface'
                  }`}
                >
                  Belum Submit
                </button>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-on-surface-variant mb-1.5">
                Pautan Fail Google Drive (Pilihan)
              </label>
              <input
                type="url"
                value={driveFileUrl}
                onChange={(e) => setDriveFileUrl(e.target.value)}
                placeholder="https://drive.google.com/file/d/..."
                className="w-full px-3.5 py-2 rounded-lg bg-surface-container-low border border-outline-variant text-sm text-on-surface placeholder:text-outline focus:outline-none focus:border-primary"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-on-surface-variant mb-1.5">
                Nama Fail PDF Sokongan (Google Drive)
              </label>
              <input
                type="text"
                value={driveFileName}
                onChange={(e) => setDriveFileName(e.target.value)}
                placeholder="Dijana automatik jika dibiarkan kosong"
                className="w-full px-3.5 py-2 rounded-lg bg-surface-container-low border border-outline-variant text-sm text-on-surface placeholder:text-outline focus:outline-none focus:border-primary"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-on-surface-variant mb-1.5">
                Catatan / Nota
              </label>
              <textarea
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="cth. Rekod dikemas kini selepas cetakan fizikal & tandatangan selesai."
                className="w-full px-3.5 py-2 rounded-lg bg-surface-container-low border border-outline-variant text-sm text-on-surface placeholder:text-outline focus:outline-none focus:border-primary"
              />
            </div>
          </div>
        </form>

        {/* Modal Footer */}
        <div className="px-6 py-4 border-t border-outline-variant bg-surface-container-low flex items-center justify-end gap-3 rounded-b-xl">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg border border-outline-variant bg-surface-container text-sm font-semibold text-on-surface hover:bg-surface-variant transition-colors cursor-pointer"
          >
            Batal
          </button>
          <button
            type="submit"
            form="billing-record-form"
            className="px-5 py-2 rounded-lg bg-primary-container hover:bg-primary text-on-primary-container text-sm font-semibold transition-colors cursor-pointer"
          >
            {editingRecord ? 'Simpan Perubahan' : 'Simpan Rekod'}
          </button>
        </div>
      </div>
    </div>
  );
}
