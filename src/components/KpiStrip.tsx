import { BillingRecord, MonthKey } from '../types/billing';
import {
  formatRM,
  getMonthOption,
  getProductionTotal,
  getRecordTotal,
} from '../utils/formatters';

interface KpiStripProps {
  records: BillingRecord[];
  selectedMonth: MonthKey;
}

export function KpiStrip({ records, selectedMonth }: KpiStripProps) {
  const totalAirtime = records.reduce((sum, r) => sum + (Number(r.airtimeCost) || 0), 0);
  const totalProduction = records.reduce((sum, r) => sum + getProductionTotal(r), 0);
  const totalInvestment = records.reduce((sum, r) => sum + getRecordTotal(r), 0);

  const submittedCount = records.filter((r) => r.status === 'submitted').length;
  const totalCount = records.length;
  const pendingCount = totalCount - submittedCount;
  const completionPct = totalCount > 0 ? Math.round((submittedCount / totalCount) * 100) : 0;

  const monthSuffix =
    selectedMonth === 'all'
      ? '2026'
      : (getMonthOption(selectedMonth)?.monthName ?? 'Bulan');

  const airtimePct =
    totalInvestment > 0 ? Math.round((totalAirtime / totalInvestment) * 100) : 0;
  const prodPct =
    totalInvestment > 0 ? 100 - airtimePct : 0;

  return (
    <section
      aria-label="Ringkasan metrik bil"
      className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4"
    >
      <div className="bg-surface-container border border-outline-variant rounded-xl p-5 sm:p-6">
        <p className="text-xs font-semibold tracking-wide text-on-surface-variant">
          Jumlah Pelaburan ({monthSuffix})
        </p>
        <p className="font-display text-2xl font-semibold text-on-surface tabular-nums mt-2">
          {formatRM(totalInvestment)}
        </p>
        <p className="text-xs text-outline tabular-nums mt-1.5">
          {totalCount} {totalCount === 1 ? 'rekod kempen' : 'rekod kempen'}
        </p>
      </div>

      <div className="bg-surface-container border border-outline-variant rounded-xl p-5 sm:p-6">
        <p className="text-xs font-semibold tracking-wide text-on-surface-variant">
          Airtime / Media
        </p>
        <p className="font-display text-2xl font-semibold text-on-surface tabular-nums mt-2">
          {formatRM(totalAirtime)}
        </p>
        <p className="text-xs text-outline tabular-nums mt-1.5">
          {airtimePct}% daripada jumlah pelaburan
        </p>
      </div>

      <div className="bg-surface-container border border-outline-variant rounded-xl p-5 sm:p-6">
        <p className="text-xs font-semibold tracking-wide text-on-surface-variant">
          Kos Produksi
        </p>
        <p className="font-display text-2xl font-semibold text-primary tabular-nums mt-2">
          {formatRM(totalProduction)}
        </p>
        <p className="text-xs text-outline tabular-nums mt-1.5">
          {prodPct}% daripada jumlah pelaburan
        </p>
      </div>

      <div className="bg-surface-container border border-outline-variant rounded-xl p-5 sm:p-6">
        <p className="text-xs font-semibold tracking-wide text-on-surface-variant">
          Status Penghantaran
        </p>
        <p className="font-display text-2xl font-semibold text-secondary tabular-nums mt-2">
          {submittedCount} / {totalCount} Dah Submit
        </p>
        <div className="mt-2.5 flex items-center gap-2.5">
          <div className="flex-1 h-1.5 rounded-full bg-surface-container-highest overflow-hidden">
            <div
              className="h-full bg-secondary transition-all duration-300"
              style={{ width: `${completionPct}%` }}
            />
          </div>
          <span className="text-xs text-outline tabular-nums shrink-0">
            {pendingCount > 0 ? `${pendingCount} belum` : 'Lengkap'}
          </span>
        </div>
      </div>
    </section>
  );
}
