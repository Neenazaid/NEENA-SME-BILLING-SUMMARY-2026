import { ArrowUpRight, Check, FileText, FolderOpen, Search, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { BillingRecord, DriveConfig } from '../types/billing';
import { formatRM, getMonthOption, getProductionTotal } from '../utils/formatters';

interface DriveFolderModalProps {
  isOpen: boolean;
  records: BillingRecord[];
  driveConfig: DriveConfig;
  onSaveDriveConfig: (config: DriveConfig) => void;
  onSelectRecord: (record: BillingRecord) => void;
  onOpenDocPreview: (record: BillingRecord) => void;
  onClose: () => void;
}

export function DriveFolderModal({
  isOpen,
  records,
  driveConfig,
  onSaveDriveConfig,
  onSelectRecord,
  onOpenDocPreview,
  onClose,
}: DriveFolderModalProps) {
  const [query, setQuery] = useState('');
  const [folderUrlDraft, setFolderUrlDraft] = useState(driveConfig.masterFolderUrl);
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    setFolderUrlDraft(driveConfig.masterFolderUrl);
    setSavedNotice(false);
  }, [driveConfig.masterFolderUrl, isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return records;
    return records.filter(
      (r) =>
        r.driveFileName.toLowerCase().includes(q) ||
        r.clientName.toLowerCase().includes(q) ||
        r.campaignName.toLowerCase().includes(q) ||
        r.jobNo.toLowerCase().includes(q)
    );
  }, [records, query]);

  if (!isOpen) return null;

  const handleSaveUrl = () => {
    onSaveDriveConfig({
      ...driveConfig,
      masterFolderUrl: folderUrlDraft.trim() || 'https://drive.google.com',
    });
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2000);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Folder BILLING SUMMARY Google Drive"
    >
      <div
        className="fixed inset-0 bg-surface-container-lowest/80 backdrop-blur-xs"
        onClick={onClose}
      />

      <div className="relative z-10 w-full max-w-3xl bg-surface-container border border-outline-variant rounded-xl shadow-2xl flex flex-col max-h-[85vh]">
        {/* Header */}
        <div className="px-6 py-4 border-b border-outline-variant flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-surface-container-high border border-outline-variant flex items-center justify-center text-primary shrink-0">
              <FolderOpen className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-base sm:text-lg font-semibold text-on-surface truncate">
                Folder BILLING SUMMARY (Google Drive)
              </h2>
              <p className="text-xs text-on-surface-variant">
                Direktori dokumen PDF justifikasi bil &amp; pautan folder induk 2026
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup modal Drive"
            className="p-1.5 rounded-lg text-on-surface-variant hover:bg-surface-variant hover:text-on-surface transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Master Folder Link Config */}
        <div className="px-6 py-4 bg-surface-container-low border-b border-outline-variant space-y-2">
          <label className="block text-xs font-semibold text-on-surface-variant">
            Pautan Folder Induk Google Drive
          </label>
          <div className="flex flex-wrap sm:flex-nowrap items-center gap-2">
            <input
              type="url"
              value={folderUrlDraft}
              onChange={(e) => setFolderUrlDraft(e.target.value)}
              placeholder="https://drive.google.com/drive/folders/..."
              className="flex-1 min-w-[200px] px-3 py-1.5 rounded-lg bg-surface-container border border-outline-variant text-sm text-on-surface focus:outline-none focus:border-primary"
            />
            <button
              type="button"
              onClick={handleSaveUrl}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-outline-variant bg-surface-container-high text-xs font-semibold text-on-surface hover:bg-surface-variant transition-colors cursor-pointer"
            >
              {savedNotice ? (
                <>
                  <Check className="w-3.5 h-3.5 text-secondary" />
                  <span className="text-secondary">Disimpan</span>
                </>
              ) : (
                <span>Simpan Pautan</span>
              )}
            </button>
            <a
              href={driveConfig.masterFolderUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-primary-container hover:bg-primary text-on-primary-container text-xs font-semibold transition-colors whitespace-nowrap"
            >
              <span>Buka Drive</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </a>
          </div>
        </div>

        {/* Search */}
        <div className="px-6 py-3 border-b border-outline-variant">
          <div className="relative">
            <Search className="w-4 h-4 text-outline absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari fail PDF, klien, atau Job No..."
              className="w-full pl-9 pr-3 py-1.5 rounded-lg bg-surface-container-low border border-outline-variant text-sm text-on-surface placeholder:text-outline focus:outline-none focus:border-primary"
            />
          </div>
        </div>

        {/* File List */}
        <div className="flex-1 overflow-y-auto px-6 py-4 space-y-2.5">
          {filtered.length === 0 ? (
            <p className="text-sm text-on-surface-variant text-center py-8">
              Tiada dokumen dijumpai untuk carian ini.
            </p>
          ) : (
            filtered.map((rec) => {
              const monthLabel = getMonthOption(rec.monthKey)?.shortLabel ?? rec.monthKey;
              const prodTotal = getProductionTotal(rec);

              return (
                <div
                  key={rec.id}
                  className="p-3.5 rounded-xl border border-outline-variant bg-surface-container-high flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-lg bg-surface-container border border-outline-variant flex items-center justify-center text-primary shrink-0">
                      <FileText className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs sm:text-sm font-medium text-on-surface break-all leading-snug">
                        {rec.driveFileName}
                      </p>
                      <p className="text-xs text-on-surface-variant mt-1 tabular-nums">
                        {rec.clientName} · {monthLabel} · Kos Produksi {formatRM(prodTotal)}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onSelectRecord(rec);
                      }}
                      className="px-2.5 py-1.5 rounded-lg border border-outline-variant bg-surface-container text-xs font-semibold text-on-surface hover:bg-surface-variant transition-colors cursor-pointer"
                    >
                      Lihat Rekod
                    </button>
                    {rec.driveFileUrl ? (
                      <a
                        href={rec.driveFileUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-surface-container text-xs font-semibold text-primary border border-outline-variant hover:bg-surface-variant transition-colors"
                      >
                        <span>Fail</span>
                        <ArrowUpRight className="w-3.5 h-3.5" />
                      </a>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onOpenDocPreview(rec)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-surface-container text-xs font-semibold text-primary border border-outline-variant hover:bg-surface-variant transition-colors cursor-pointer"
                      >
                        <span>Pratonton PDF</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
