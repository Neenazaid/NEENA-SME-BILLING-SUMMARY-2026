import { BillingRecord, MonthKey } from '../types/billing';
import { MONTHS_2026 } from '../utils/formatters';

interface MonthTabsProps {
  selectedMonth: MonthKey;
  onSelectMonth: (month: MonthKey) => void;
  records: BillingRecord[];
}

export function MonthTabs({ selectedMonth, onSelectMonth, records }: MonthTabsProps) {
  const countByMonth = records.reduce<Record<string, number>>((acc, rec) => {
    acc[rec.monthKey] = (acc[rec.monthKey] || 0) + 1;
    return acc;
  }, {});

  return (
    <nav
      aria-label="Penapis bulan 2026"
      className="flex items-center gap-1.5 overflow-x-auto border-b border-outline-variant pb-3"
    >
      <button
        type="button"
        onClick={() => onSelectMonth('all')}
        className={`px-3.5 py-1.5 rounded-lg text-sm font-semibold transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
          selectedMonth === 'all'
            ? 'bg-primary-container text-on-primary-container'
            : 'text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high'
        }`}
      >
        Semua 2026 ({records.length})
      </button>

      {MONTHS_2026.map((month) => {
        const count = countByMonth[month.key] || 0;
        const isActive = selectedMonth === month.key;

        return (
          <button
            key={month.key}
            type="button"
            onClick={() => onSelectMonth(month.key)}
            className={`px-3.5 py-1.5 rounded-lg text-sm font-semibold transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
              isActive
                ? 'bg-primary-container text-on-primary-container'
                : 'text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high'
            }`}
          >
            {month.shortLabel}
            {count > 0 && (
              <span
                className={`ml-1.5 text-xs tabular-nums ${
                  isActive ? 'text-on-primary-container/80' : 'text-outline'
                }`}
              >
                {count}
              </span>
            )}
          </button>
        );
      })}
    </nav>
  );
}
