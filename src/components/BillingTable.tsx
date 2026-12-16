import {
  ArrowDownUp,
  CheckCircle2,
  Clock,
  Download,
  FolderSync,
  Plus,
  RotateCcw,
  Search,
  X,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { BillingRecord, MonthKey, SubmissionStatus } from '../types/billing';
import {
  exportRecordsToCsv,
  formatNumeric,
  formatRM,
  getMonthOption,
  getProductionTotal,
  getRecordTotal,
} from '../utils/formatters';

interface BillingTableProps {
  records: BillingRecord[];
  allRecordsCount: number;
  selectedMonth: MonthKey;
  selectedRecordId: string | null;
  onSelectRecord: (record: BillingRecord) => void;
  onOpenAddModal: () => void;
  onOpenDriveModal?: () => void;
  onResetSampleData: () => void;
  canSeedSample?: boolean;
  isSeeding?: boolean;
}

type StatusFilter = 'all' | SubmissionStatus;
type SortField = 'client' | 'airtime' | 'production' | 'total';
type SortDirection = 'asc' | 'desc';

export function BillingTable({
  records,
  allRecordsCount,
  selectedMonth,
  selectedRecordId,
  onSelectRecord,
  onOpenAddModal,
  onOpenDriveModal,
  onResetSampleData,
  canSeedSample = false,
  isSeeding = false,
}: BillingTableProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [vendorFilter, setVendorFilter] = useState<string>('all');
  const [sortField, setSortField] = useState<SortField>('client');
  const [sortDir, setSortDir] = useState<SortDirection>('asc');
  const [confirmReset, setConfirmReset] = useState(false);

  const vendors = useMemo(() => {
    const unique = Array.from(new Set(records.map((r) => r.vendor).filter(Boolean)));
    return unique.sort((a, b) => a.localeCompare(b));
  }, [records]);

  const filteredRecords = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = records.filter((rec) => {
      if (statusFilter !== 'all' && rec.status !== statusFilter) return false;
      if (vendorFilter !== 'all' && rec.vendor !== vendorFilter) return false;
      if (!q) return true;
      return (
        rec.clientName.toLowerCase().includes(q) ||
        rec.campaignName.toLowerCase().includes(q) ||
        rec.salesExec.toLowerCase().includes(q) ||
        rec.vendor.toLowerCase().includes(q) ||
        rec.jobNo.toLowerCase().includes(q)
      );
    });

    return [...list].sort((a, b) => {
      let cmp = 0;
      if (sortField === 'client') {
        cmp = a.clientName.localeCompare(b.clientName);
      } else if (sortField === 'airtime') {
        cmp = a.airtimeCost - b.airtimeCost;
      } else if (sortField === 'production') {
        cmp = getProductionTotal(a) - getProductionTotal(b);
      } else {
        cmp = getRecordTotal(a) - getRecordTotal(b);
      }
      return sortDir === 'asc' ? cmp : -cmp;
    });
  }, [records, searchQuery, statusFilter, vendorFilter, sortField, sortDir]);

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDir(field === 'client' ? 'asc' : 'desc');
    }
  };

  const hasActiveFilters =
    searchQuery.trim() !== '' || statusFilter !== 'all' || vendorFilter !== 'all';

  const clearFilters = () => {
    setSearchQuery('');
    setStatusFilter('all');
    setVendorFilter('all');
  };

  const monthTitle =
    selectedMonth === 'all'
      ? 'Semua Bulan 2026'
      : (getMonthOption(selectedMonth)?.fullLabel ?? '2026');

  const filteredAirtime = filteredRecords.reduce((s, r) => s + (Number(r.airtimeCost) || 0), 0);
  const filteredProd = filteredRecords.reduce((s, r) => s + getProductionTotal(r), 0);
  const filteredTotal = filteredRecords.reduce((s, r) => s + getRecordTotal(r), 0);

  const handleExport = () => {
    const slug = selectedMonth === 'all' ? 'semua-2026' : selectedMonth;
    exportRecordsToCsv(filteredRecords, `billing-tracker-${slug}.csv`);
  };

  return (
    <section className="bg-surface-container border border-outline-variant rounded-xl overflow-hidden">
      {/* Table Header & Controls */}
      <div className="px-4 sm:px-6 py-4 border-b border-outline-variant flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h1 className="font-display text-lg font-semibold text-on-surface">
              Rekod Bil &amp; Kempen — {monthTitle}
            </h1>
            <p className="text-xs text-on-surface-variant mt-0.5">
              Klik mana-mana baris untuk semak pecahan kos produksi dan dokumen Drive.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Search Input */}
          <div className="relative flex-1 sm:flex-initial min-w-[210px]">
            <Search className="w-4 h-4 text-outline absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari klien, kempen, job no..."
              aria-label="Cari rekod bil"
              className="w-full sm:w-56 pl-9 pr-8 py-1.5 rounded-lg bg-surface-container-low border border-outline-variant text-sm text-on-surface placeholder:text-outline focus:outline-none focus:border-primary"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Padam carian"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-outline hover:text-on-surface cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Segmented Status Filter */}
          <div className="flex items-center p-1 rounded-lg bg-surface-container-low border border-outline-variant">
            {(
              [
                { value: 'all', label: 'Semua' },
                { value: 'submitted', label: 'Dah Submit' },
                { value: 'pending', label: 'Belum Submit' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => setStatusFilter(opt.value)}
                className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  statusFilter === opt.value
                    ? 'bg-surface-container-high text-on-surface'
                    : 'text-on-surface-variant hover:text-on-surface'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {/* Vendor Filter */}
          <select
            value={vendorFilter}
            onChange={(e) => setVendorFilter(e.target.value)}
            aria-label="Tapis mengikut vendor"
            className="px-3 py-1.5 rounded-lg bg-surface-container-low border border-outline-variant text-xs font-medium text-on-surface focus:outline-none focus:border-primary cursor-pointer"
          >
            <option value="all">Semua Vendor</option>
            {vendors.map((v) => (
              <option key={v} value={v}>
                {v}
              </option>
            ))}
          </select>

          {/* Export CSV */}
          <button
            type="button"
            onClick={handleExport}
            disabled={filteredRecords.length === 0}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-outline-variant bg-surface-container-low text-xs font-semibold text-on-surface hover:bg-surface-variant disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-primary" />
            <span>Eksport CSV</span>
          </button>
        </div>
      </div>

      {/* Table Content */}
      {filteredRecords.length === 0 ? (
        <div className="px-6 py-16 text-center space-y-3">
          <p className="font-display text-base font-semibold text-on-surface">
            {hasActiveFilters
              ? 'Tiada rekod sepadan dengan penapis anda'
              : `Belum ada rekod bil untuk ${monthTitle}`}
          </p>
          <p className="text-sm text-on-surface-variant max-w-md mx-auto">
            {hasActiveFilters
              ? 'Cuba tukar kata kunci carian, vendor, atau status penghantaran.'
              : 'Tambah rekod kempen baharu untuk mula menjejak kos airtime, produksi, dan dokumen Drive.'}
          </p>
          <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
            {hasActiveFilters ? (
              <button
                type="button"
                onClick={clearFilters}
                className="px-4 py-2 rounded-lg border border-outline-variant bg-surface-container-high text-sm font-semibold text-on-surface hover:bg-surface-variant transition-colors cursor-pointer"
              >
                Padam Semua Penapis
              </button>
            ) : (
              <>
                {onOpenDriveModal && (
                  <button
                    type="button"
                    onClick={onOpenDriveModal}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-primary-container hover:bg-primary text-on-primary-container text-sm font-semibold transition-colors cursor-pointer"
                  >
                    <FolderSync className="w-4 h-4" />
                    <span>Segerak daripada Google Drive</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={onOpenAddModal}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-outline-variant bg-surface-container-high hover:bg-surface-variant text-on-surface text-sm font-semibold transition-colors cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>Tambah Rekod</span>
                </button>
              </>
            )}
          </div>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[780px]">
            <thead>
              <tr className="border-b border-outline-variant bg-surface-container-low text-xs font-semibold text-on-surface-variant">
                <th className="px-6 py-3.5">
                  <button
                    type="button"
                    onClick={() => handleSort('client')}
                    className="inline-flex items-center gap-1.5 hover:text-on-surface cursor-pointer"
                  >
                    <span>Klien &amp; Kempen</span>
                    <ArrowDownUp className="w-3.5 h-3.5 text-outline" />
                  </button>
                </th>
                <th className="px-4 py-3.5">Sales &amp; Vendor</th>
                <th className="px-4 py-3.5 text-right">
                  <button
                    type="button"
                    onClick={() => handleSort('airtime')}
                    className="inline-flex items-center gap-1.5 hover:text-on-surface cursor-pointer ml-auto"
                  >
                    <span>Airtime (RM)</span>
                    <ArrowDownUp className="w-3.5 h-3.5 text-outline" />
                  </button>
                </th>
                <th className="px-4 py-3.5 text-right">
                  <button
                    type="button"
                    onClick={() => handleSort('production')}
                    className="inline-flex items-center gap-1.5 hover:text-on-surface cursor-pointer ml-auto"
                  >
                    <span>Produksi (RM)</span>
                    <ArrowDownUp className="w-3.5 h-3.5 text-outline" />
                  </button>
                </th>
                <th className="px-4 py-3.5 text-right">
                  <button
                    type="button"
                    onClick={() => handleSort('total')}
                    className="inline-flex items-center gap-1.5 hover:text-on-surface cursor-pointer ml-auto"
                  >
                    <span>Jumlah (RM)</span>
                    <ArrowDownUp className="w-3.5 h-3.5 text-outline" />
                  </button>
                </th>
                <th className="px-6 py-3.5 text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-variant/70 text-sm">
              {filteredRecords.map((rec) => {
                const prodTotal = getProductionTotal(rec);
                const grandTotal = getRecordTotal(rec);
                const isSelected = rec.id === selectedRecordId;
                const monthLabel = getMonthOption(rec.monthKey)?.shortLabel;

                return (
                  <tr
                    key={rec.id}
                    onClick={() => onSelectRecord(rec)}
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        onSelectRecord(rec);
                      }
                    }}
                    className={`transition-colors duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-primary ${
                      isSelected
                        ? 'bg-surface-container-high'
                        : 'hover:bg-surface-container-high/70'
                    }`}
                  >
                    <td className="px-6 py-3.5 max-w-[340px]">
                      <div className="font-semibold text-on-surface truncate">
                        {rec.clientName} — {rec.campaignName}
                      </div>
                      <div className="text-xs text-outline font-mono tabular-nums mt-0.5 flex items-center gap-2">
                        <span>{rec.jobNo || 'Tiada Job No'}</span>
                        {selectedMonth === 'all' && monthLabel && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-sans text-on-surface-variant">{monthLabel}</span>
                          </>
                        )}
                        {rec.deliveryDate && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-sans">Delivery: {rec.deliveryDate}</span>
                          </>
                        )}
                      </div>
                    </td>

                    <td className="px-4 py-3.5">
                      <div className="text-on-surface truncate max-w-[200px]">{rec.salesExec}</div>
                      <div className="text-xs text-outline mt-0.5">{rec.vendor}</div>
                    </td>

                    <td className="px-4 py-3.5 text-right tabular-nums text-on-surface-variant">
                      {formatNumeric(rec.airtimeCost)}
                    </td>

                    <td className="px-4 py-3.5 text-right tabular-nums text-primary font-medium">
                      {formatNumeric(prodTotal)}
                    </td>

                    <td className="px-4 py-3.5 text-right tabular-nums font-semibold text-on-surface">
                      {formatNumeric(grandTotal)}
                    </td>

                    <td className="px-6 py-3.5 text-right whitespace-nowrap">
                      {rec.status === 'submitted' ? (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-on-secondary-fixed text-secondary text-xs font-medium">
                          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                          <span>Dah Submit</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-on-tertiary-fixed text-tertiary text-xs font-medium">
                          <Clock className="w-3.5 h-3.5 shrink-0" />
                          <span>Belum Submit</span>
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Table Footer Summary */}
      <div className="px-4 sm:px-6 py-3.5 border-t border-outline-variant bg-surface-container-low flex flex-wrap items-center justify-between gap-3 text-xs text-on-surface-variant">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 tabular-nums">
          <span>
            Menunjukkan <strong className="text-on-surface">{filteredRecords.length}</strong>{' '}
            daripada {records.length} rekod ({allRecordsCount} jumlah tahun 2026)
          </span>
          {filteredRecords.length > 0 && (
            <>
              <span aria-hidden="true" className="text-outline-variant">
                |
              </span>
              <span>
                Airtime: <strong className="text-on-surface">{formatRM(filteredAirtime)}</strong>
              </span>
              <span>
                Produksi: <strong className="text-primary">{formatRM(filteredProd)}</strong>
              </span>
              <span>
                Jumlah: <strong className="text-on-surface">{formatRM(filteredTotal)}</strong>
              </span>
            </>
          )}
        </div>

        {canSeedSample && (
          <div className="flex items-center gap-2">
            {!confirmReset ? (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="inline-flex items-center gap-1 text-outline hover:text-on-surface transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Muat Data Contoh</span>
              </button>
            ) : (
              <div className="flex items-center gap-2">
                <span className="text-tertiary">Muat 10 rekod contoh?</span>
                <button
                  type="button"
                  disabled={isSeeding}
                  onClick={() => {
                    onResetSampleData();
                    setConfirmReset(false);
                  }}
                  className="px-2 py-0.5 rounded bg-tertiary-container text-on-tertiary-container font-semibold cursor-pointer"
                >
                  Ya, Muat
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="px-2 py-0.5 rounded border border-outline-variant text-on-surface-variant hover:text-on-surface cursor-pointer"
                >
                  Batal
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
