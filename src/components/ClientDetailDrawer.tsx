import {
  ArrowUpRight,
  Check,
  CheckCircle2,
  Clock,
  FileText,
  Pencil,
  Trash2,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { BillingRecord } from '../types/billing';
import {
  formatRM,
  getMonthOption,
  getProductionTotal,
  getRecordTotal,
} from '../utils/formatters';

interface ClientDetailDrawerProps {
  record: BillingRecord | null;
  onClose: () => void;
  onToggleStatus: (id: string) => void;
  onUpdateNotes: (id: string, notes: string) => void;
  onEditRecord: (record: BillingRecord) => void;
  onDeleteRecord: (id: string) => void;
  onOpenDocPreview: (record: BillingRecord) => void;
}

export function ClientDetailDrawer({
  record,
  onClose,
  onToggleStatus,
  onUpdateNotes,
  onEditRecord,
  onDeleteRecord,
  onOpenDocPreview,
}: ClientDetailDrawerProps) {
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [editingNote, setEditingNote] = useState(false);
  const [noteDraft, setNoteDraft] = useState('');

  useEffect(() => {
    setConfirmDelete(false);
    setEditingNote(false);
    setNoteDraft(record?.notes ?? '');
  }, [record?.id, record?.notes]);

  useEffect(() => {
    if (!record) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [record, onClose]);

  if (!record) return null;

  const monthShort = getMonthOption(record.monthKey)?.shortLabel ?? record.monthKey;
  const prodTotal = getProductionTotal(record);
  const grandTotal = getRecordTotal(record);
  const isSubmitted = record.status === 'submitted';

  const handleSaveNote = () => {
    onUpdateNotes(record.id, noteDraft.trim());
    setEditingNote(false);
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true" aria-label={`Perincian bil ${record.clientName}`}>
      {/* Dimmed Backdrop */}
      <div
        className="fixed inset-0 bg-surface-container-lowest/75 backdrop-blur-xs transition-opacity"
        onClick={onClose}
      />

      {/* Right-side Slide-over Drawer (540px wide on desktop) */}
      <aside className="relative w-full sm:w-[540px] max-w-full bg-surface-container border-l border-outline-variant z-10 flex flex-col shadow-2xl h-full">
        {/* Drawer Header */}
        <div className="px-6 py-5 border-b border-outline-variant flex items-start justify-between gap-4 bg-surface-container">
          <div className="space-y-1 min-w-0">
            <h2 className="font-display text-lg font-semibold text-on-surface leading-snug">
              {record.clientName} — {monthShort}
            </h2>
            <p className="text-xs sm:text-sm text-on-surface-variant">
              Sales: {record.salesExec} • Vendor: {record.vendor}
            </p>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => onEditRecord(record)}
              aria-label="Sunting rekod"
              title="Sunting rekod"
              className="p-2 rounded-lg text-on-surface-variant hover:bg-surface-variant hover:text-on-surface transition-colors duration-150 cursor-pointer"
            >
              <Pencil className="w-4 h-4" />
            </button>

            {!confirmDelete ? (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                aria-label="Padam rekod"
                title="Padam rekod"
                className="p-2 rounded-lg text-on-surface-variant hover:bg-error-container hover:text-on-error-container transition-colors duration-150 cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            ) : (
              <div className="flex items-center gap-1 bg-error-container/60 border border-error/40 rounded-lg px-2 py-1">
                <button
                  type="button"
                  onClick={() => onDeleteRecord(record.id)}
                  className="text-xs font-semibold text-error hover:underline px-1 cursor-pointer"
                >
                  Padam
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDelete(false)}
                  className="text-xs text-on-surface-variant hover:text-on-surface px-1 cursor-pointer"
                >
                  Batal
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup panel"
              className="p-2 rounded-lg text-on-surface-variant hover:bg-surface-variant hover:text-on-surface transition-colors duration-150 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Compact Summary Strip */}
        <div className="px-6 py-4 bg-surface-container-low border-b border-outline-variant flex flex-wrap sm:flex-nowrap items-center justify-between gap-3">
          <div className="grid grid-cols-3 gap-4 flex-1 min-w-[240px]">
            <div>
              <p className="text-[11px] font-medium tracking-wide text-on-surface-variant">
                Total Investment
              </p>
              <p className="text-sm font-semibold text-on-surface tabular-nums mt-0.5">
                {formatRM(grandTotal)}
              </p>
            </div>
            <div>
              <p className="text-[11px] font-medium tracking-wide text-on-surface-variant">
                Airtime/Media
              </p>
              <p className="text-sm font-semibold text-on-surface tabular-nums mt-0.5">
                {formatRM(record.airtimeCost)}
              </p>
            </div>
            <div>
              <p className="text-[11px] font-medium tracking-wide text-on-surface-variant">
                Production Cost
              </p>
              <p className="text-sm font-semibold text-primary tabular-nums mt-0.5">
                {formatRM(prodTotal)}
              </p>
            </div>
          </div>

          {record.driveFileUrl ? (
            <a
              href={record.driveFileUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-outline-variant bg-surface-container text-xs font-semibold text-on-surface hover:bg-surface-variant transition-colors duration-150 shrink-0 whitespace-nowrap"
            >
              <span>Buka Fail Drive</span>
              <ArrowUpRight className="w-3.5 h-3.5 text-primary" />
            </a>
          ) : (
            <button
              type="button"
              onClick={() => onOpenDocPreview(record)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-outline-variant bg-surface-container text-xs font-semibold text-on-surface hover:bg-surface-variant transition-colors duration-150 shrink-0 whitespace-nowrap cursor-pointer"
            >
              <span>Buka Fail Drive</span>
              <ArrowUpRight className="w-3.5 h-3.5 text-primary" />
            </button>
          )}
        </div>

        {/* Scrollable Drawer Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
          {/* Campaign Breakdown Card */}
          <div className="bg-surface-container-high border border-outline-variant rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-outline-variant space-y-1">
              <h3 className="text-sm font-semibold text-on-surface">{record.campaignName}</h3>
              <p className="text-xs text-on-surface-variant tabular-nums">
                Job No: <span className="font-mono">{record.jobNo || '—'}</span> | Delivery:{' '}
                {record.deliveryDate || '—'}
              </p>
            </div>

            {record.productionItems.length === 0 ? (
              <div className="px-5 py-6 text-center text-xs text-on-surface-variant">
                Tiada pecahan item kos produksi direkodkan.
              </div>
            ) : (
              <div className="px-5 py-2 divide-y divide-outline-variant/60">
                {record.productionItems.map((item) => (
                  <div
                    key={item.id}
                    className="py-2.5 flex items-center justify-between gap-4 text-xs sm:text-sm"
                  >
                    <span className="text-on-surface-variant">{item.label}</span>
                    <span className="text-on-surface font-medium tabular-nums shrink-0">
                      {formatRM(item.amount)}
                    </span>
                  </div>
                ))}
              </div>
            )}

            <div className="px-5 py-3 bg-surface-container-low border-t border-outline-variant flex items-center justify-between">
              <span className="text-xs font-semibold text-on-surface-variant">
                Jumlah Kos Produksi
              </span>
              <span className="text-sm font-semibold text-on-surface tabular-nums">
                {formatRM(prodTotal)}
              </span>
            </div>
          </div>

          {/* Status Control Section */}
          <div className="bg-surface-container-high border border-outline-variant rounded-xl p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-1.5">
                <p className="text-xs font-semibold text-on-surface-variant">
                  Status Penghantaran
                </p>
                {isSubmitted ? (
                  <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-on-secondary-fixed text-secondary text-xs font-medium">
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                    <span>Dah Submit</span>
                  </div>
                ) : (
                  <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-on-tertiary-fixed text-tertiary text-xs font-medium">
                    <Clock className="w-3.5 h-3.5 shrink-0" />
                    <span>Belum Submit</span>
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={() => onToggleStatus(record.id)}
                className="px-3.5 py-2 rounded-lg border border-outline-variant bg-surface-container text-xs font-semibold text-on-surface hover:bg-surface-variant transition-colors duration-150 cursor-pointer whitespace-nowrap"
              >
                {isSubmitted ? 'Tukar ke Belum Submit' : 'Tukar ke Dah Submit'}
              </button>
            </div>

            <div className="pt-1 border-t border-outline-variant/50">
              {!editingNote ? (
                <div className="flex items-start justify-between gap-3">
                  <p className="text-xs sm:text-sm text-on-surface-variant leading-relaxed">
                    {record.notes || 'Tiada catatan tambahan.'}
                  </p>
                  <button
                    type="button"
                    onClick={() => setEditingNote(true)}
                    className="text-xs font-semibold text-primary hover:underline shrink-0 cursor-pointer"
                  >
                    Ubah Nota
                  </button>
                </div>
              ) : (
                <div className="space-y-2">
                  <textarea
                    rows={2}
                    value={noteDraft}
                    onChange={(e) => setNoteDraft(e.target.value)}
                    placeholder="Masukkan catatan ringkas..."
                    className="w-full px-3 py-2 rounded-lg bg-surface-container border border-outline-variant text-xs sm:text-sm text-on-surface focus:outline-none focus:border-primary"
                  />
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setNoteDraft(record.notes);
                        setEditingNote(false);
                      }}
                      className="px-2.5 py-1 rounded-md text-xs text-on-surface-variant hover:text-on-surface cursor-pointer"
                    >
                      Batal
                    </button>
                    <button
                      type="button"
                      onClick={handleSaveNote}
                      className="inline-flex items-center gap-1 px-3 py-1 rounded-md bg-primary-container text-on-primary-container text-xs font-semibold cursor-pointer"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>Simpan Nota</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Direct Drive File Chip */}
          <div className="space-y-2">
            <p className="text-xs font-semibold text-on-surface-variant">
              Dokumen Sokongan (Google Drive)
            </p>
            <button
              type="button"
              onClick={() => {
                if (record.driveFileUrl) {
                  window.open(record.driveFileUrl, '_blank', 'noopener,noreferrer');
                } else {
                  onOpenDocPreview(record);
                }
              }}
              className="w-full text-left flex items-center gap-3 p-3.5 rounded-xl border border-outline-variant bg-surface-container-high hover:bg-surface-variant transition-colors duration-150 group cursor-pointer"
            >
              <div className="w-9 h-9 rounded-lg bg-surface-container flex items-center justify-center text-primary shrink-0 border border-outline-variant">
                <FileText className="w-5 h-5" />
              </div>
              <span className="text-xs sm:text-sm text-on-surface group-hover:text-primary transition-colors duration-150 break-all leading-snug flex-1">
                {record.driveFileName || `BILLING SUMMARY _ ${record.clientName.toUpperCase()}.pdf`}{' '}
                <span className="inline-block text-primary">↗</span>
              </span>
            </button>
            {!record.driveFileUrl && (
              <p className="text-[11px] text-outline">
                Klik dokumen untuk melihat paparan ringkasan bil &amp; cetak PDF, atau sunting rekod untuk memautkan URL Google Drive terus.
              </p>
            )}
          </div>
        </div>

        {/* Drawer Footer */}
        <div className="px-6 py-4 border-t border-outline-variant bg-surface-container flex items-center justify-between gap-4">
          <span className="text-xs sm:text-sm text-on-surface-variant">
            Dikemas kini: {record.updatedAt}
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg border border-outline-variant bg-surface-container-high text-xs sm:text-sm font-semibold text-on-surface hover:bg-surface-variant transition-colors duration-150 cursor-pointer"
          >
            Kembali ke Ringkasan
          </button>
        </div>
      </aside>
    </div>
  );
}
