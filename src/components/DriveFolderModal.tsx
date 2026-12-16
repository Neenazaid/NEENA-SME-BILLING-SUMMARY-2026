import {
  AlertCircle,
  ArrowUpRight,
  Check,
  CheckSquare,
  FileSpreadsheet,
  FileText,
  FolderOpen,
  FolderSync,
  RefreshCw,
  Search,
  Square,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  buildPdfCandidates,
  DriveAuthExpiredError,
  DriveFileItem,
  DriveFolderItem,
  extractFolderIdFromUrl,
  getDriveFolderById,
  listFolderContentsRecursive,
  parseGoogleSheetToCandidates,
  searchBillingSummaryFolders,
  SyncCandidate,
} from '../services/googleDriveSync';
import { BillingRecord, DriveConfig } from '../types/billing';
import { formatRM, getMonthOption, getProductionTotal } from '../utils/formatters';

interface DriveFolderModalProps {
  isOpen: boolean;
  records: BillingRecord[];
  driveConfig: DriveConfig;
  accessToken: string | null;
  onReauthenticate: () => Promise<string | null>;
  onSaveDriveConfig: (config: DriveConfig) => Promise<void> | void;
  onApplySyncedRecords: (recordsToSync: BillingRecord[]) => Promise<void>;
  onSelectRecord: (record: BillingRecord) => void;
  onOpenDocPreview: (record: BillingRecord) => void;
  onClose: () => void;
}

type ModalTab = 'sync' | 'files';

export function DriveFolderModal({
  isOpen,
  records,
  driveConfig,
  accessToken,
  onReauthenticate,
  onSaveDriveConfig,
  onApplySyncedRecords,
  onSelectRecord,
  onOpenDocPreview,
  onClose,
}: DriveFolderModalProps) {
  const [activeTab, setActiveTab] = useState<ModalTab>('sync');
  const [folderUrlDraft, setFolderUrlDraft] = useState(driveConfig.masterFolderUrl);
  const [matchedFolders, setMatchedFolders] = useState<DriveFolderItem[]>([]);
  const [activeFolder, setActiveFolder] = useState<DriveFolderItem | null>(null);
  const [driveFiles, setDriveFiles] = useState<DriveFileItem[]>([]);
  const [candidates, setCandidates] = useState<SyncCandidate[]>([]);

  const [isScanning, setIsScanning] = useState(false);
  const [isApplying, setIsApplying] = useState(false);
  const [scanError, setScanError] = useState('');
  const [needsReauth, setNeedsReauth] = useState(false);
  const [syncSuccessMsg, setSyncSuccessMsg] = useState('');
  const [query, setQuery] = useState('');
  const hasAutoScannedRef = useRef(false);

  useEffect(() => {
    setFolderUrlDraft(driveConfig.masterFolderUrl);
  }, [driveConfig.masterFolderUrl, isOpen]);

  useEffect(() => {
    if (!isOpen) {
      hasAutoScannedRef.current = false;
      return;
    }
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  const scanDriveFolder = useCallback(
    async (tokenOverride?: string, explicitFolderId?: string) => {
      const token = tokenOverride ?? accessToken;
      if (!token) {
        setNeedsReauth(true);
        setScanError('Sesi Google Drive diperlukan. Sila sambungkan akaun Google anda.');
        return;
      }

      setIsScanning(true);
      setScanError('');
      setNeedsReauth(false);
      setSyncSuccessMsg('');

      try {
        let targetFolder: DriveFolderItem | null = null;
        const urlFolderId =
          explicitFolderId || extractFolderIdFromUrl(folderUrlDraft);

        if (urlFolderId) {
          targetFolder = await getDriveFolderById(token, urlFolderId);
          setMatchedFolders([targetFolder]);
        } else {
          const folders = await searchBillingSummaryFolders(token);
          setMatchedFolders(folders);
          if (folders.length > 0) {
            targetFolder = folders[0];
          }
        }

        if (!targetFolder) {
          setActiveFolder(null);
          setDriveFiles([]);
          setCandidates([]);
          setScanError(
            'Folder "Billing Summary" tidak ditemui di Google Drive anda. Sila tampal pautan URL folder Google Drive di atas dan klik Imbas Folder.'
          );
          return;
        }

        setActiveFolder(targetFolder);
        if (targetFolder.webViewLink) {
          setFolderUrlDraft(targetFolder.webViewLink);
          if (
            targetFolder.webViewLink !== driveConfig.masterFolderUrl ||
            targetFolder.name !== driveConfig.masterFolderName
          ) {
            await onSaveDriveConfig({
              masterFolderName: targetFolder.name,
              masterFolderUrl: targetFolder.webViewLink,
            });
          }
        }

        const files = await listFolderContentsRecursive(token, targetFolder.id);
        setDriveFiles(files);

        const sheetFiles = files.filter(
          (f) => f.mimeType === 'application/vnd.google-apps.spreadsheet'
        );
        const pdfFiles = files.filter(
          (f) =>
            f.mimeType === 'application/pdf' ||
            f.name.toLowerCase().endsWith('.pdf')
        );

        const allCandidates: SyncCandidate[] = [];
        const linkedNames = new Set<string>();
        const warnings: string[] = [];

        for (const sheet of sheetFiles) {
          try {
            const parsed = await parseGoogleSheetToCandidates(
              token,
              sheet,
              pdfFiles,
              records
            );
            for (const cand of parsed.candidates) {
              allCandidates.push(cand);
              if (cand.record.driveFileName) {
                linkedNames.add(cand.record.driveFileName.toLowerCase());
              }
            }
          } catch (sheetErr) {
            if (sheetErr instanceof DriveAuthExpiredError) {
              throw sheetErr;
            }
            warnings.push(
              `Tidak dapat membaca helaian "${sheet.name}".`
            );
          }
        }

        const pdfCandidates = buildPdfCandidates(pdfFiles, records, linkedNames);
        allCandidates.push(...pdfCandidates);

        setCandidates(allCandidates);
        if (warnings.length > 0) {
          setScanError(warnings.join(' '));
        }
      } catch (err) {
        if (err instanceof DriveAuthExpiredError) {
          setNeedsReauth(true);
          setScanError(err.message);
        } else {
          setScanError(
            err instanceof Error
              ? err.message
              : 'Gagal membaca folder Google Drive.'
          );
        }
      } finally {
        setIsScanning(false);
      }
    },
    [
      accessToken,
      driveConfig.masterFolderName,
      driveConfig.masterFolderUrl,
      folderUrlDraft,
      onSaveDriveConfig,
      records,
    ]
  );

  // Auto-scan once when modal opens if we have an active token
  useEffect(() => {
    if (isOpen && accessToken && !hasAutoScannedRef.current && !isScanning) {
      hasAutoScannedRef.current = true;
      void scanDriveFolder(accessToken);
    }
  }, [isOpen, accessToken, isScanning, scanDriveFolder]);

  const handleReconnectAndScan = async () => {
    const newToken = await onReauthenticate();
    if (newToken) {
      await scanDriveFolder(newToken);
    }
  };

  const toggleCandidate = (key: string) => {
    setCandidates((prev) =>
      prev.map((c) => (c.key === key ? { ...c, selected: !c.selected } : c))
    );
  };

  const toggleSelectAll = (selectAll: boolean) => {
    setCandidates((prev) => prev.map((c) => ({ ...c, selected: selectAll })));
  };

  const selectedCandidates = useMemo(
    () => candidates.filter((c) => c.selected),
    [candidates]
  );

  const handleConfirmSync = async () => {
    if (selectedCandidates.length === 0) return;
    setIsApplying(true);
    setScanError('');
    try {
      await onApplySyncedRecords(selectedCandidates.map((c) => c.record));
      setSyncSuccessMsg(
        `${selectedCandidates.length} rekod daripada Google Drive berjaya disegerakkan ke dashboard.`
      );
    } catch (err) {
      setScanError(
        err instanceof Error ? err.message : 'Gagal menyimpan rekod ke Firestore.'
      );
    } finally {
      setIsApplying(false);
    }
  };

  const filteredFiles = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return driveFiles;
    return driveFiles.filter(
      (f) =>
        f.name.toLowerCase().includes(q) ||
        (f.folderPath ?? '').toLowerCase().includes(q)
    );
  }, [driveFiles, query]);

  if (!isOpen) return null;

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

      <div className="relative z-10 w-full max-w-4xl bg-surface-container border border-outline-variant rounded-xl shadow-2xl flex flex-col max-h-[88vh]">
        {/* Header */}
        <div className="px-6 py-4 border-b border-outline-variant flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-surface-container-high border border-outline-variant flex items-center justify-center text-primary shrink-0">
              <FolderOpen className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-base sm:text-lg font-semibold text-on-surface truncate">
                Segerak Google Drive — {activeFolder?.name ?? 'Billing Summary'}
              </h2>
              <p className="text-xs text-on-surface-variant">
                Imbas Google Sheets &amp; fail PDF dalam folder Drive anda untuk kemas kini rekod terkini.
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

        {/* Folder Target & Scan Bar */}
        <div className="px-6 py-4 bg-surface-container-low border-b border-outline-variant space-y-3">
          <div className="flex flex-wrap sm:flex-nowrap items-center gap-2">
            <input
              type="url"
              value={folderUrlDraft}
              onChange={(e) => setFolderUrlDraft(e.target.value)}
              placeholder="Tampal URL folder Google Drive atau biarkan kosong untuk carian automatik..."
              className="flex-1 min-w-[220px] px-3 py-2 rounded-lg bg-surface-container border border-outline-variant text-sm text-on-surface placeholder:text-outline focus:outline-none focus:border-primary"
            />
            <button
              type="button"
              disabled={isScanning}
              onClick={() => void scanDriveFolder()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-primary-container hover:bg-primary disabled:opacity-50 text-on-primary-container text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isScanning ? 'animate-spin' : ''}`} />
              <span>{isScanning ? 'Mengimbas...' : 'Imbas Folder Drive'}</span>
            </button>
            {activeFolder?.webViewLink && (
              <a
                href={activeFolder.webViewLink}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 px-3 py-2 rounded-lg border border-outline-variant bg-surface-container-high text-xs font-semibold text-on-surface hover:bg-surface-variant transition-colors whitespace-nowrap"
              >
                <span>Buka Drive</span>
                <ArrowUpRight className="w-3.5 h-3.5 text-primary" />
              </a>
            )}
          </div>

          {matchedFolders.length > 1 && (
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="text-on-surface-variant">Folder ditemui:</span>
              {matchedFolders.slice(0, 5).map((folder) => (
                <button
                  key={folder.id}
                  type="button"
                  onClick={() => void scanDriveFolder(undefined, folder.id)}
                  className={`px-2.5 py-1 rounded-md border transition-colors cursor-pointer ${
                    activeFolder?.id === folder.id
                      ? 'bg-primary-container/20 border-primary text-primary font-semibold'
                      : 'bg-surface-container border-outline-variant text-on-surface-variant hover:text-on-surface'
                  }`}
                >
                  {folder.name}
                </button>
              ))}
            </div>
          )}

          {scanError && (
            <div className="px-4 py-3 rounded-lg bg-error-container/50 border border-error/40 flex flex-wrap items-center justify-between gap-3 text-xs sm:text-sm text-on-error-container">
              <div className="flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 text-error" />
                <span>{scanError}</span>
              </div>
              {needsReauth && (
                <button
                  type="button"
                  onClick={() => void handleReconnectAndScan()}
                  className="px-3 py-1.5 rounded-lg bg-white text-slate-900 text-xs font-semibold hover:bg-slate-100 cursor-pointer shrink-0"
                >
                  Sambung Semula Google Drive
                </button>
              )}
            </div>
          )}

          {syncSuccessMsg && (
            <div className="px-4 py-3 rounded-lg bg-on-secondary-fixed border border-secondary/40 flex items-center gap-2 text-xs sm:text-sm text-secondary">
              <Check className="w-4 h-4 shrink-0" />
              <span>{syncSuccessMsg}</span>
            </div>
          )}
        </div>

        {/* Tabs */}
        <div className="px-6 pt-3 border-b border-outline-variant flex items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setActiveTab('sync')}
              className={`px-3.5 py-2 text-xs sm:text-sm font-semibold border-b-2 transition-colors cursor-pointer ${
                activeTab === 'sync'
                  ? 'border-primary text-on-surface'
                  : 'border-transparent text-on-surface-variant hover:text-on-surface'
              }`}
            >
              Rekod Dikesan ({candidates.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('files')}
              className={`px-3.5 py-2 text-xs sm:text-sm font-semibold border-b-2 transition-colors cursor-pointer ${
                activeTab === 'files'
                  ? 'border-primary text-on-surface'
                  : 'border-transparent text-on-surface-variant hover:text-on-surface'
              }`}
            >
              Semua Fail Drive ({driveFiles.length})
            </button>
          </div>

          {activeTab === 'sync' && candidates.length > 0 && (
            <div className="flex items-center gap-2 pb-2 text-xs">
              <button
                type="button"
                onClick={() => toggleSelectAll(true)}
                className="text-primary hover:underline cursor-pointer"
              >
                Pilih Semua
              </button>
              <span className="text-outline-variant">|</span>
              <button
                type="button"
                onClick={() => toggleSelectAll(false)}
                className="text-on-surface-variant hover:text-on-surface cursor-pointer"
              >
                Nyahpilih
              </button>
            </div>
          )}
        </div>

        {/* Tab Body */}
        <div className="flex-1 overflow-y-auto px-6 py-4 space-y-3">
          {isScanning ? (
            <div className="py-12 text-center space-y-2">
              <FolderSync className="w-8 h-8 text-primary mx-auto animate-pulse" />
              <p className="text-sm font-medium text-on-surface">
                Sedang mengimbas Google Drive &amp; helaian Google Sheets...
              </p>
              <p className="text-xs text-on-surface-variant">
                Membaca fail dan dokumen dalam folder Billing Summary anda.
              </p>
            </div>
          ) : activeTab === 'sync' ? (
            candidates.length === 0 ? (
              <div className="py-10 text-center space-y-2">
                <p className="text-sm font-semibold text-on-surface">
                  Tiada rekod baharu dikesan lagi
                </p>
                <p className="text-xs text-on-surface-variant max-w-md mx-auto">
                  Pastikan folder <strong>Billing Summary</strong> mengandungi Google Sheets atau fail PDF bil, atau tampal pautan folder Drive anda di atas dan klik <strong>Imbas Folder Drive</strong>.
                </p>
              </div>
            ) : (
              candidates.map((cand) => {
                const prodTotal = getProductionTotal(cand.record);
                const monthLabel =
                  getMonthOption(cand.record.monthKey)?.shortLabel ??
                  cand.record.monthKey;

                return (
                  <div
                    key={cand.key}
                    onClick={() => toggleCandidate(cand.key)}
                    className={`p-3.5 rounded-xl border transition-colors cursor-pointer flex items-start gap-3 ${
                      cand.selected
                        ? 'bg-surface-container-high border-primary/60'
                        : 'bg-surface-container-low border-outline-variant opacity-75 hover:opacity-100'
                    }`}
                  >
                    <button
                      type="button"
                      aria-label="Pilih rekod untuk disegerak"
                      className="mt-0.5 text-primary shrink-0 cursor-pointer"
                    >
                      {cand.selected ? (
                        <CheckSquare className="w-4 h-4" />
                      ) : (
                        <Square className="w-4 h-4 text-outline" />
                      )}
                    </button>

                    <div className="flex-1 min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-sm font-semibold text-on-surface truncate">
                          {cand.record.clientName} — {cand.record.campaignName}
                        </p>
                        <span
                          className={`text-xs font-semibold ${
                            cand.action === 'update'
                              ? 'text-tertiary'
                              : 'text-secondary'
                          }`}
                        >
                          {cand.action === 'update' ? 'Kemaskini' : 'Rekod Baharu'}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-on-surface-variant tabular-nums">
                        <span>{monthLabel}</span>
                        <span aria-hidden="true">·</span>
                        <span>Sales: {cand.record.salesExec}</span>
                        <span aria-hidden="true">·</span>
                        <span>Airtime: {formatRM(cand.record.airtimeCost)}</span>
                        <span aria-hidden="true">·</span>
                        <span className="text-primary">Produksi: {formatRM(prodTotal)}</span>
                        <span aria-hidden="true">·</span>
                        <span>
                          {cand.record.status === 'submitted'
                            ? 'Dah Submit'
                            : 'Belum Submit'}
                        </span>
                      </div>

                      <p className="text-[11px] text-outline truncate">
                        Sumber: {cand.sourceLabel}
                      </p>
                    </div>
                  </div>
                );
              })
            )
          ) : (
            <div className="space-y-3">
              <div className="relative">
                <Search className="w-4 h-4 text-outline absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Cari nama fail atau subfolder..."
                  className="w-full pl-9 pr-3 py-1.5 rounded-lg bg-surface-container-low border border-outline-variant text-sm text-on-surface placeholder:text-outline focus:outline-none focus:border-primary"
                />
              </div>

              {filteredFiles.length === 0 ? (
                <p className="text-sm text-on-surface-variant text-center py-8">
                  Tiada fail dijumpai dalam folder ini.
                </p>
              ) : (
                filteredFiles.map((file) => {
                  const isSheet =
                    file.mimeType === 'application/vnd.google-apps.spreadsheet';
                  const matchingRecord = records.find(
                    (r) =>
                      r.driveFileName.toLowerCase() === file.name.toLowerCase() ||
                      r.driveFileUrl === file.webViewLink
                  );

                  return (
                    <div
                      key={file.id}
                      className="p-3.5 rounded-xl border border-outline-variant bg-surface-container-high flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="flex items-start gap-3 min-w-0">
                        <div className="w-9 h-9 rounded-lg bg-surface-container border border-outline-variant flex items-center justify-center text-primary shrink-0">
                          {isSheet ? (
                            <FileSpreadsheet className="w-4 h-4 text-secondary" />
                          ) : (
                            <FileText className="w-4 h-4" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs sm:text-sm font-medium text-on-surface break-all leading-snug">
                            {file.name}
                          </p>
                          <p className="text-xs text-outline mt-1">
                            {file.folderPath ? `Folder: ${file.folderPath} · ` : ''}
                            {isSheet ? 'Google Sheets' : 'Dokumen Drive'}
                            {file.modifiedTime
                              ? ` · Dikemas kini ${new Date(
                                  file.modifiedTime
                                ).toLocaleDateString('ms-MY')}`
                              : ''}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                        {matchingRecord && (
                          <button
                            type="button"
                            onClick={() => {
                              onClose();
                              onSelectRecord(matchingRecord);
                            }}
                            className="px-2.5 py-1.5 rounded-lg border border-outline-variant bg-surface-container text-xs font-semibold text-on-surface hover:bg-surface-variant transition-colors cursor-pointer"
                          >
                            Lihat Rekod
                          </button>
                        )}
                        {file.webViewLink ? (
                          <a
                            href={file.webViewLink}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-surface-container text-xs font-semibold text-primary border border-outline-variant hover:bg-surface-variant transition-colors"
                          >
                            <span>Buka</span>
                            <ArrowUpRight className="w-3.5 h-3.5" />
                          </a>
                        ) : (
                          matchingRecord && (
                            <button
                              type="button"
                              onClick={() => onOpenDocPreview(matchingRecord)}
                              className="px-2.5 py-1.5 rounded-lg bg-surface-container text-xs font-semibold text-primary border border-outline-variant hover:bg-surface-variant cursor-pointer"
                            >
                              Pratonton
                            </button>
                          )
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-outline-variant bg-surface-container-low flex flex-wrap items-center justify-between gap-3 rounded-b-xl">
          <span className="text-xs text-on-surface-variant tabular-nums">
            {selectedCandidates.length} daripada {candidates.length} rekod dipilih untuk disegerakkan
          </span>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg border border-outline-variant bg-surface-container text-xs sm:text-sm font-semibold text-on-surface hover:bg-surface-variant transition-colors cursor-pointer"
            >
              Tutup
            </button>
            {candidates.length > 0 && (
              <button
                type="button"
                disabled={selectedCandidates.length === 0 || isApplying}
                onClick={() => void handleConfirmSync()}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-primary-container hover:bg-primary disabled:opacity-50 text-on-primary-container text-xs sm:text-sm font-semibold transition-colors cursor-pointer"
              >
                <FolderSync className="w-4 h-4" />
                <span>
                  {isApplying
                    ? 'Menyimpan...'
                    : `Segerak ${selectedCandidates.length} Rekod ke Dashboard`}
                </span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
