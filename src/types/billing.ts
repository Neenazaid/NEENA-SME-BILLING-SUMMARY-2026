export type SubmissionStatus = 'submitted' | 'pending';

export type MonthKey =
  | 'all'
  | '2026-01'
  | '2026-02'
  | '2026-03'
  | '2026-04'
  | '2026-05'
  | '2026-06'
  | '2026-07'
  | '2026-08'
  | '2026-09'
  | '2026-10'
  | '2026-11'
  | '2026-12';

export interface MonthOption {
  key: Exclude<MonthKey, 'all'>;
  shortLabel: string;
  fullLabel: string;
  monthName: string;
}

export interface ProductionCostItem {
  id: string;
  label: string;
  amount: number;
}

export interface BillingRecord {
  id: string;
  monthKey: Exclude<MonthKey, 'all'>;
  clientName: string;
  campaignName: string;
  salesExec: string;
  vendor: string;
  jobNo: string;
  deliveryDate: string;
  airtimeCost: number;
  productionItems: ProductionCostItem[];
  status: SubmissionStatus;
  notes: string;
  driveFileName: string;
  driveFileUrl: string;
  updatedAt: string;
}

export interface DriveConfig {
  masterFolderName: string;
  masterFolderUrl: string;
}
