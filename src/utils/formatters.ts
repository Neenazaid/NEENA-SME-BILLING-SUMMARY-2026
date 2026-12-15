import { BillingRecord, MonthKey, MonthOption } from '../types/billing';

export const MONTHS_2026: MonthOption[] = [
  { key: '2026-01', shortLabel: 'Jan 2026', fullLabel: 'Januari 2026', monthName: 'Jan' },
  { key: '2026-02', shortLabel: 'Feb 2026', fullLabel: 'Februari 2026', monthName: 'Feb' },
  { key: '2026-03', shortLabel: 'Mac 2026', fullLabel: 'Mac 2026', monthName: 'Mac' },
  { key: '2026-04', shortLabel: 'Apr 2026', fullLabel: 'April 2026', monthName: 'Apr' },
  { key: '2026-05', shortLabel: 'Mei 2026', fullLabel: 'Mei 2026', monthName: 'Mei' },
  { key: '2026-06', shortLabel: 'Jun 2026', fullLabel: 'Jun 2026', monthName: 'Jun' },
  { key: '2026-07', shortLabel: 'Jul 2026', fullLabel: 'Julai 2026', monthName: 'Jul' },
  { key: '2026-08', shortLabel: 'Ogos 2026', fullLabel: 'Ogos 2026', monthName: 'Ogos' },
  { key: '2026-09', shortLabel: 'Sep 2026', fullLabel: 'September 2026', monthName: 'Sep' },
  { key: '2026-10', shortLabel: 'Okt 2026', fullLabel: 'Oktober 2026', monthName: 'Okt' },
  { key: '2026-11', shortLabel: 'Nov 2026', fullLabel: 'November 2026', monthName: 'Nov' },
  { key: '2026-12', shortLabel: 'Dis 2026', fullLabel: 'Disember 2026', monthName: 'Dis' },
];

export function formatRM(value: number): string {
  const safe = Number.isFinite(value) ? value : 0;
  return `RM ${safe.toLocaleString('en-MY', {
    minimumFractionDigits: safe % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  })}`;
}

export function formatNumeric(value: number): string {
  const safe = Number.isFinite(value) ? value : 0;
  return safe.toLocaleString('en-MY', {
    minimumFractionDigits: safe % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  });
}

export function getProductionTotal(record: BillingRecord): number {
  return record.productionItems.reduce((sum, item) => sum + (Number(item.amount) || 0), 0);
}

export function getRecordTotal(record: BillingRecord): number {
  return (Number(record.airtimeCost) || 0) + getProductionTotal(record);
}

export function getMonthOption(key: MonthKey): MonthOption | undefined {
  if (key === 'all') return undefined;
  return MONTHS_2026.find((m) => m.key === key);
}

export function formatTodayMalay(): string {
  const months = ['Jan', 'Feb', 'Mac', 'Apr', 'Mei', 'Jun', 'Jul', 'Ogos', 'Sep', 'Okt', 'Nov', 'Dis'];
  const now = new Date();
  return `${now.getDate()} ${months[now.getMonth()]} ${now.getFullYear()}`;
}

export function exportRecordsToCsv(records: BillingRecord[], filename: string): void {
  const headers = [
    'Bulan',
    'Klien',
    'Kempen',
    'Sales',
    'Vendor',
    'Job No',
    'Tarikh Delivery',
    'Airtime (RM)',
    'Kos Produksi (RM)',
    'Jumlah Pelaburan (RM)',
    'Status',
    'Fail Drive',
    'Dikemas Kini',
  ];

  const escapeCell = (cell: string | number) => {
    const str = String(cell ?? '');
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const rows = records.map((r) => {
    const prod = getProductionTotal(r);
    const total = getRecordTotal(r);
    const monthLabel = getMonthOption(r.monthKey)?.shortLabel ?? r.monthKey;
    return [
      monthLabel,
      r.clientName,
      r.campaignName,
      r.salesExec,
      r.vendor,
      r.jobNo,
      r.deliveryDate,
      r.airtimeCost,
      prod,
      total,
      r.status === 'submitted' ? 'Dah Submit' : 'Belum Submit',
      r.driveFileName,
      r.updatedAt,
    ]
      .map(escapeCell)
      .join(',');
  });

  const csvContent = [headers.map(escapeCell).join(','), ...rows].join('\n');
  const blob = new Blob(['\uFEFF' + csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
