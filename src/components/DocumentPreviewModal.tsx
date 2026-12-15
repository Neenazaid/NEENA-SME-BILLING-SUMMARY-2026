import { Printer, X } from 'lucide-react';
import { useEffect } from 'react';
import { BillingRecord } from '../types/billing';
import {
  formatRM,
  getMonthOption,
  getProductionTotal,
  getRecordTotal,
} from '../utils/formatters';

interface DocumentPreviewModalProps {
  record: BillingRecord | null;
  onClose: () => void;
}

export function DocumentPreviewModal({ record, onClose }: DocumentPreviewModalProps) {
  useEffect(() => {
    if (!record) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [record, onClose]);

  if (!record) return null;

  const prodTotal = getProductionTotal(record);
  const grandTotal = getRecordTotal(record);
  const monthFull = getMonthOption(record.monthKey)?.fullLabel ?? record.monthKey;

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Pratonton Ringkasan Bil"
    >
      <div
        className="fixed inset-0 bg-surface-container-lowest/85 backdrop-blur-xs"
        onClick={onClose}
      />

      <div className="relative z-10 w-full max-w-2xl bg-surface-container border border-outline-variant rounded-xl shadow-2xl flex flex-col max-h-[90vh]">
        <div className="px-6 py-4 border-b border-outline-variant flex items-center justify-between gap-4">
          <div className="min-w-0">
            <h2 className="font-display text-sm sm:text-base font-semibold text-on-surface truncate">
              {record.driveFileName}
            </h2>
            <p className="text-xs text-on-surface-variant">
              Pratonton Ringkasan &amp; Justifikasi Bil — {monthFull}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-primary-container hover:bg-primary text-on-primary-container text-xs font-semibold transition-colors cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Cetak / PDF</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup pratonton"
              className="p-1.5 rounded-lg text-on-surface-variant hover:bg-surface-variant hover:text-on-surface transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Document Sheet */}
        <div className="flex-1 overflow-y-auto p-6 bg-surface-container-low">
          <div className="bg-white text-slate-900 rounded-lg p-6 sm:p-8 shadow-sm space-y-6">
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-4">
              <div>
                <p className="text-xs font-semibold tracking-wider text-indigo-700 uppercase">
                  Billing Summary &amp; Justification
                </p>
                <h3 className="text-xl font-bold text-slate-900 mt-1">
                  {record.clientName}
                </h3>
                <p className="text-sm text-slate-600">{record.campaignName}</p>
              </div>
              <div className="text-left sm:text-right text-xs text-slate-600 space-y-0.5 tabular-nums">
                <p>
                  Job No: <span className="font-mono font-semibold text-slate-900">{record.jobNo || '—'}</span>
                </p>
                <p>Bulan: {monthFull}</p>
                <p>Delivery: {record.deliveryDate || '—'}</p>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs border-b border-slate-200 pb-4">
              <div>
                <p className="text-slate-500">Sales Executive</p>
                <p className="font-semibold text-slate-900 mt-0.5">{record.salesExec}</p>
              </div>
              <div>
                <p className="text-slate-500">Vendor / Stesen</p>
                <p className="font-semibold text-slate-900 mt-0.5">{record.vendor}</p>
              </div>
              <div>
                <p className="text-slate-500">Airtime / Media</p>
                <p className="font-semibold text-slate-900 tabular-nums mt-0.5">
                  {formatRM(record.airtimeCost)}
                </p>
              </div>
              <div>
                <p className="text-slate-500">Status</p>
                <p className="font-semibold text-slate-900 mt-0.5">
                  {record.status === 'submitted' ? 'Dah Submit' : 'Belum Submit'}
                </p>
              </div>
            </div>

            <div>
              <h4 className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">
                Pecahan Kos Produksi
              </h4>
              <table className="w-full text-sm border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 text-xs text-slate-500">
                    <th className="py-2 text-left font-semibold">Perkara / Item</th>
                    <th className="py-2 text-right font-semibold">Amaun (RM)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {record.productionItems.map((item) => (
                    <tr key={item.id}>
                      <td className="py-2 text-slate-700">{item.label}</td>
                      <td className="py-2 text-right font-medium text-slate-900 tabular-nums">
                        {formatRM(item.amount)}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="border-t border-slate-300 font-semibold">
                    <td className="py-2.5 text-slate-900">Jumlah Kos Produksi</td>
                    <td className="py-2.5 text-right text-indigo-700 tabular-nums">
                      {formatRM(prodTotal)}
                    </td>
                  </tr>
                  <tr className="border-t border-slate-200 font-bold text-base">
                    <td className="py-2.5 text-slate-900">Jumlah Pelaburan Keseluruhan</td>
                    <td className="py-2.5 text-right text-slate-900 tabular-nums">
                      {formatRM(grandTotal)}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>

            {record.notes && (
              <div className="pt-2 border-t border-slate-200 text-xs text-slate-600">
                <span className="font-semibold text-slate-800">Catatan: </span>
                {record.notes}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
