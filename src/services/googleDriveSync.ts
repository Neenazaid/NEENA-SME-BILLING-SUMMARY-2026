import { BillingRecord, MonthKey, SubmissionStatus } from '../types/billing';
import { formatTodayMalay } from '../utils/formatters';

export class DriveAuthExpiredError extends Error {
  constructor(message = 'Sesi Google Drive telah tamat tempoh. Sila log masuk semula.') {
    super(message);
    this.name = 'DriveAuthExpiredError';
  }
}

export interface DriveFolderItem {
  id: string;
  name: string;
  webViewLink: string;
  modifiedTime?: string;
}

export interface DriveFileItem {
  id: string;
  name: string;
  mimeType: string;
  webViewLink: string;
  modifiedTime?: string;
  size?: string;
  folderPath?: string;
  shortcutDetails?: {
    targetId?: string;
    targetMimeType?: string;
  };
}

export interface SyncCandidate {
  key: string;
  source: 'sheet' | 'pdf';
  sourceLabel: string;
  action: 'create' | 'update';
  matchedExistingId?: string;
  record: BillingRecord;
  selected: boolean;
}

export function extractFolderIdFromUrl(url: string): string | null {
  if (!url) return null;
  const folderMatch = url.match(/\/folders\/([a-zA-Z0-9_-]+)/);
  if (folderMatch?.[1]) return folderMatch[1];
  const idMatch = url.match(/[?&]id=([a-zA-Z0-9_-]+)/);
  if (idMatch?.[1]) return idMatch[1];
  return null;
}

async function driveFetch<T>(url: string, accessToken: string): Promise<T> {
  const res = await fetch(url, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });

  if (res.status === 401) {
    throw new DriveAuthExpiredError();
  }

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(
      `Ralat Google API (${res.status}): ${errText || res.statusText}`
    );
  }

  return (await res.json()) as T;
}

async function driveFetchText(url: string, accessToken: string): Promise<string> {
  const res = await fetch(url, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });

  if (res.status === 401) {
    throw new DriveAuthExpiredError();
  }

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(
      `Ralat Google API (${res.status}): ${errText || res.statusText}`
    );
  }

  return await res.text();
}

export async function getDriveFolderById(
  accessToken: string,
  folderId: string
): Promise<DriveFolderItem> {
  const params = new URLSearchParams({
    fields: 'id,name,webViewLink,modifiedTime,mimeType,shortcutDetails',
    supportsAllDrives: 'true',
  });
  const item = await driveFetch<
    DriveFolderItem & {
      mimeType?: string;
      shortcutDetails?: { targetId?: string; targetMimeType?: string };
    }
  >(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(folderId)}?${params.toString()}`,
    accessToken
  );

  if (
    item.mimeType === 'application/vnd.google-apps.shortcut' &&
    item.shortcutDetails?.targetId
  ) {
    return getDriveFolderById(accessToken, item.shortcutDetails.targetId);
  }

  return item;
}

export async function searchBillingSummaryFolders(
  accessToken: string
): Promise<DriveFolderItem[]> {
  const params = new URLSearchParams({
    q: "(mimeType = 'application/vnd.google-apps.folder' or mimeType = 'application/vnd.google-apps.shortcut') and trashed = false and (name contains 'Billing' or name contains 'BILLING' or name contains 'billing')",
    fields: 'files(id,name,mimeType,webViewLink,modifiedTime,shortcutDetails)',
    orderBy: 'modifiedTime desc',
    pageSize: '25',
    supportsAllDrives: 'true',
    includeItemsFromAllDrives: 'true',
  });

  const data = await driveFetch<{ files?: DriveFileItem[] }>(
    `https://www.googleapis.com/drive/v3/files?${params.toString()}`,
    accessToken
  );

  const folders: DriveFolderItem[] = [];
  for (const f of data.files ?? []) {
    if (f.mimeType === 'application/vnd.google-apps.shortcut') {
      if (
        f.shortcutDetails?.targetMimeType === 'application/vnd.google-apps.folder' &&
        f.shortcutDetails.targetId
      ) {
        folders.push({
          id: f.shortcutDetails.targetId,
          name: f.name,
          webViewLink: f.webViewLink,
          modifiedTime: f.modifiedTime,
        });
      }
    } else {
      folders.push({
        id: f.id,
        name: f.name,
        webViewLink: f.webViewLink,
        modifiedTime: f.modifiedTime,
      });
    }
  }

  return folders.sort((a, b) => {
    const aExact = a.name.toLowerCase().includes('billing summary') ? 0 : 1;
    const bExact = b.name.toLowerCase().includes('billing summary') ? 0 : 1;
    return aExact - bExact;
  });
}

async function listDirectChildren(
  accessToken: string,
  folderId: string
): Promise<DriveFileItem[]> {
  const params = new URLSearchParams({
    q: `'${folderId}' in parents and trashed = false`,
    fields: 'files(id,name,mimeType,webViewLink,modifiedTime,size,shortcutDetails)',
    orderBy: 'modifiedTime desc',
    pageSize: '100',
    supportsAllDrives: 'true',
    includeItemsFromAllDrives: 'true',
  });

  const data = await driveFetch<{ files?: DriveFileItem[] }>(
    `https://www.googleapis.com/drive/v3/files?${params.toString()}`,
    accessToken
  );

  return (data.files ?? []).map((item) => {
    if (
      item.mimeType === 'application/vnd.google-apps.shortcut' &&
      item.shortcutDetails?.targetId
    ) {
      return {
        ...item,
        id: item.shortcutDetails.targetId,
        mimeType: item.shortcutDetails.targetMimeType || item.mimeType,
      };
    }
    return item;
  });
}

export async function listFolderContentsRecursive(
  accessToken: string,
  rootFolderId: string
): Promise<DriveFileItem[]> {
  const topLevel = await listDirectChildren(accessToken, rootFolderId);
  const files: DriveFileItem[] = [];
  const subfolders: DriveFileItem[] = [];

  for (const item of topLevel) {
    if (item.mimeType === 'application/vnd.google-apps.folder') {
      subfolders.push(item);
    } else {
      files.push({ ...item, folderPath: '' });
    }
  }

  // Scan up to 12 monthly subfolders (e.g. Jan 2026, Feb 2026)
  for (const sub of subfolders.slice(0, 12)) {
    const subChildren = await listDirectChildren(accessToken, sub.id);
    for (const child of subChildren) {
      if (child.mimeType !== 'application/vnd.google-apps.folder') {
        files.push({ ...child, folderPath: sub.name });
      }
    }
  }

  return files;
}

const MONTH_ALIASES: Array<{ key: Exclude<MonthKey, 'all'>; tokens: string[] }> = [
  { key: '2026-01', tokens: ['januari', 'january', 'jan', '01'] },
  { key: '2026-02', tokens: ['februari', 'february', 'feb', '02'] },
  { key: '2026-03', tokens: ['march', 'mac', 'mar', '03'] },
  { key: '2026-04', tokens: ['april', 'apr', '04'] },
  { key: '2026-05', tokens: ['mei', 'may', '05'] },
  { key: '2026-06', tokens: ['june', 'jun', '06'] },
  { key: '2026-07', tokens: ['julai', 'july', 'jul', '07'] },
  { key: '2026-08', tokens: ['ogos', 'august', 'aug', 'ogo', '08'] },
  { key: '2026-09', tokens: ['september', 'sept', 'sep', '09'] },
  { key: '2026-10', tokens: ['oktober', 'october', 'okt', 'oct', '10'] },
  { key: '2026-11', tokens: ['november', 'nov', '11'] },
  { key: '2026-12', tokens: ['disember', 'december', 'dis', 'dec', '12'] },
];

export function inferMonthKey(
  ...hints: Array<string | undefined>
): Exclude<MonthKey, 'all'> {
  for (const raw of hints) {
    if (!raw) continue;
    const text = raw.toLowerCase();

    const isoMatch = text.match(/2026[-\/](\d{1,2})/);
    if (isoMatch?.[1]) {
      const padded = isoMatch[1].padStart(2, '0');
      const found = MONTH_ALIASES.find((m) => m.key.endsWith(`-${padded}`));
      if (found) return found.key;
    }

    for (const entry of MONTH_ALIASES) {
      for (const token of entry.tokens) {
        if (token.length <= 2) continue;
        const regex = new RegExp(`\\b${token}\\b`, 'i');
        if (regex.test(text)) {
          return entry.key;
        }
      }
    }
  }
  return '2026-01';
}

function parseCurrency(raw: string | undefined): number {
  if (!raw) return 0;
  const cleaned = String(raw)
    .replace(/rm/gi, '')
    .replace(/myr/gi, '')
    .replace(/,/g, '')
    .replace(/[^\d.\-]/g, '');
  const val = parseFloat(cleaned);
  return Number.isFinite(val) && val >= 0 ? val : 0;
}

function parseStatus(raw: string | undefined): SubmissionStatus {
  const val = (raw ?? '').toLowerCase();
  if (
    val.includes('dah') ||
    (val.includes('submit') && !val.includes('belum') && !val.includes('not')) ||
    val.includes('done') ||
    val.includes('selesai') ||
    val.includes('yes') ||
    val.includes('ya') ||
    val.includes('complete')
  ) {
    return 'submitted';
  }
  return 'pending';
}

function findMatchingExisting(
  candidate: { jobNo: string; clientName: string; campaignName: string; monthKey: string },
  existingRecords: BillingRecord[]
): BillingRecord | undefined {
  const job = candidate.jobNo.trim().toLowerCase();
  if (job) {
    const byJob = existingRecords.find(
      (r) => r.jobNo.trim().toLowerCase() === job
    );
    if (byJob) return byJob;
  }

  const cClient = candidate.clientName.trim().toLowerCase();
  const cCamp = candidate.campaignName.trim().toLowerCase();
  return existingRecords.find(
    (r) =>
      r.monthKey === candidate.monthKey &&
      r.clientName.trim().toLowerCase() === cClient &&
      r.campaignName.trim().toLowerCase() === cCamp
  );
}

function findMatchingPdfForRecord(
  clientName: string,
  campaignName: string,
  jobNo: string,
  pdfFiles: DriveFileItem[]
): DriveFileItem | undefined {
  const cWords = clientName
    .toLowerCase()
    .split(/\s+/)
    .filter((w) => w.length >= 3);
  const campWords = campaignName
    .toLowerCase()
    .split(/\s+/)
    .filter((w) => w.length >= 3);
  const jobLower = jobNo.trim().toLowerCase();

  let best: { file: DriveFileItem; score: number } | null = null;
  for (const pdf of pdfFiles) {
    const nameLower = pdf.name.toLowerCase();
    let score = 0;
    if (jobLower && nameLower.includes(jobLower)) score += 10;
    for (const w of cWords) {
      if (nameLower.includes(w)) score += 2;
    }
    for (const w of campWords) {
      if (nameLower.includes(w)) score += 1;
    }
    if (score >= 2 && (!best || score > best.score)) {
      best = { file: pdf, score };
    }
  }
  return best?.file;
}

function parseCsvMatrix(csvText: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < csvText.length; i++) {
    const ch = csvText[i];
    const next = csvText[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        current += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        current += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(current);
      current = '';
    } else if (ch === '\r' && next === '\n') {
      row.push(current);
      rows.push(row);
      row = [];
      current = '';
      i++;
    } else if (ch === '\n' || ch === '\r') {
      row.push(current);
      rows.push(row);
      row = [];
      current = '';
    } else {
      current += ch;
    }
  }

  if (current.length > 0 || row.length > 0) {
    row.push(current);
    rows.push(row);
  }

  return rows;
}

function parseRowsToCandidates(
  rows: string[][],
  sheetFile: DriveFileItem,
  tabName: string,
  pdfFiles: DriveFileItem[],
  existingRecords: BillingRecord[]
): SyncCandidate[] {
  if (rows.length < 2) return [];

  let headerIdx = -1;
  let colMap: Record<string, number> = {};

  for (let i = 0; i < Math.min(rows.length, 10); i++) {
    const row = rows[i].map((cell) => String(cell ?? '').trim().toLowerCase());
    const map: Record<string, number> = {};

    row.forEach((h, idx) => {
      if (!h) return;
      if ((h.includes('client') || h.includes('klien') || h.includes('advertiser')) && map.client === undefined) {
        map.client = idx;
      } else if ((h.includes('campaign') || h.includes('kempen') || h.includes('program')) && map.campaign === undefined) {
        map.campaign = idx;
      } else if ((h.includes('sales') || h.includes('exec') || h === 'ae') && map.sales === undefined) {
        map.sales = idx;
      } else if ((h.includes('vendor') || h.includes('stesen') || h.includes('station')) && map.vendor === undefined) {
        map.vendor = idx;
      } else if ((h.includes('job') || h.includes('no. kerja')) && map.jobNo === undefined) {
        map.jobNo = idx;
      } else if ((h.includes('delivery') || h.includes('tarikh')) && map.delivery === undefined) {
        map.delivery = idx;
      } else if ((h.includes('airtime') || h.includes('media')) && map.airtime === undefined) {
        map.airtime = idx;
      } else if ((h.includes('prod') || h.includes('produksi')) && map.production === undefined) {
        map.production = idx;
      } else if (h.includes('status') && map.status === undefined) {
        map.status = idx;
      } else if ((h.includes('month') || h.includes('bulan')) && map.month === undefined) {
        map.month = idx;
      } else if ((h.includes('note') || h.includes('catatan') || h.includes('remark')) && map.notes === undefined) {
        map.notes = idx;
      } else if ((h.includes('drive') || h.includes('file') || h.includes('pdf') || h.includes('link')) && map.drive === undefined) {
        map.drive = idx;
      }
    });

    if (map.client !== undefined || map.campaign !== undefined) {
      headerIdx = i;
      colMap = map;
      break;
    }
  }

  if (headerIdx === -1) return [];

  const candidates: SyncCandidate[] = [];

  for (let r = headerIdx + 1; r < rows.length; r++) {
    const row = rows[r];
    const clientName =
      colMap.client !== undefined ? String(row[colMap.client] ?? '').trim() : '';
    const campaignName =
      colMap.campaign !== undefined ? String(row[colMap.campaign] ?? '').trim() : '';

    if (!clientName && !campaignName) continue;
    if (clientName.toLowerCase() === 'total' || clientName.toLowerCase() === 'jumlah') {
      continue;
    }

    const finalClient = clientName || campaignName;
    const finalCampaign = campaignName || clientName;
    const salesExec =
      (colMap.sales !== undefined ? String(row[colMap.sales] ?? '').trim() : '') ||
      'Pasukan Sales';
    const vendor =
      (colMap.vendor !== undefined ? String(row[colMap.vendor] ?? '').trim() : '') ||
      'MPA (Hot FM)';
    const jobNo =
      colMap.jobNo !== undefined ? String(row[colMap.jobNo] ?? '').trim() : '';
    const deliveryDate =
      colMap.delivery !== undefined ? String(row[colMap.delivery] ?? '').trim() : '';
    const airtimeCost =
      colMap.airtime !== undefined ? parseCurrency(row[colMap.airtime]) : 0;
    const prodTotal =
      colMap.production !== undefined ? parseCurrency(row[colMap.production]) : 0;
    const status =
      colMap.status !== undefined ? parseStatus(row[colMap.status]) : 'pending';
    const notes =
      colMap.notes !== undefined ? String(row[colMap.notes] ?? '').trim() : '';
    const monthRaw =
      colMap.month !== undefined ? String(row[colMap.month] ?? '').trim() : '';
    const driveCell =
      colMap.drive !== undefined ? String(row[colMap.drive] ?? '').trim() : '';

    const monthKey = inferMonthKey(
      monthRaw,
      deliveryDate,
      tabName,
      sheetFile.folderPath,
      jobNo
    );

    const matchedExisting = findMatchingExisting(
      { jobNo, clientName: finalClient, campaignName: finalCampaign, monthKey },
      existingRecords
    );

    const matchedPdf = findMatchingPdfForRecord(
      finalClient,
      finalCampaign,
      jobNo,
      pdfFiles
    );

    const driveFileUrl = driveCell.startsWith('http')
      ? driveCell
      : matchedPdf?.webViewLink || matchedExisting?.driveFileUrl || '';
    const driveFileName =
      (!driveCell.startsWith('http') && driveCell) ||
      matchedPdf?.name ||
      matchedExisting?.driveFileName ||
      `BILLING SUMMARY _ ${finalClient.toUpperCase()}.pdf`;

    const productionItems =
      matchedExisting && matchedExisting.productionItems.length > 0 && prodTotal === 0
        ? matchedExisting.productionItems
        : prodTotal > 0
          ? matchedExisting &&
            matchedExisting.productionItems.reduce((s, i) => s + i.amount, 0) === prodTotal
            ? matchedExisting.productionItems
            : [
                {
                  id: `prod-${r}`,
                  label: 'Jumlah Kos Produksi (Google Sheet)',
                  amount: prodTotal,
                },
              ]
          : [];

    const safeSlug = `${finalClient}-${finalCampaign}`
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 32);

    const record: BillingRecord = {
      id: matchedExisting?.id ?? `drv-${monthKey}-${safeSlug || r}-${r}`,
      monthKey,
      clientName: finalClient,
      campaignName: finalCampaign,
      salesExec,
      vendor,
      jobNo,
      deliveryDate,
      airtimeCost,
      productionItems,
      status,
      notes: notes || matchedExisting?.notes || '',
      driveFileName,
      driveFileUrl,
      updatedAt: formatTodayMalay(),
    };

    candidates.push({
      key: `sheet-${sheetFile.id}-${tabName}-${r}`,
      source: 'sheet',
      sourceLabel: `${sheetFile.name} (${tabName})`,
      action: matchedExisting ? 'update' : 'create',
      matchedExistingId: matchedExisting?.id,
      record,
      selected: true,
    });
  }

  return candidates;
}

export async function parseGoogleSheetToCandidates(
  accessToken: string,
  sheetFile: DriveFileItem,
  pdfFiles: DriveFileItem[],
  existingRecords: BillingRecord[]
): Promise<{ tabNames: string[]; candidates: SyncCandidate[] }> {
  try {
    const meta = await driveFetch<{
      properties?: { title?: string };
      sheets?: Array<{ properties?: { title?: string; sheetType?: string } }>;
    }>(
      `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
        sheetFile.id
      )}?fields=properties.title,sheets.properties(title,sheetType)`,
      accessToken
    );

    const tabNames = (meta.sheets ?? [])
      .filter((s) => !s.properties?.sheetType || s.properties.sheetType === 'GRID')
      .map((s) => s.properties?.title)
      .filter((t): t is string => Boolean(t));

    const candidates: SyncCandidate[] = [];

    for (const tabName of tabNames) {
      try {
        const range = encodeURIComponent(`'${tabName.replace(/'/g, "''")}'!A1:Z200`);
        const valuesRes = await driveFetch<{ values?: string[][] }>(
          `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
            sheetFile.id
          )}/values/${range}`,
          accessToken
        );
        const rows = valuesRes.values ?? [];
        candidates.push(
          ...parseRowsToCandidates(rows, sheetFile, tabName, pdfFiles, existingRecords)
        );
      } catch (tabErr) {
        if (tabErr instanceof DriveAuthExpiredError) throw tabErr;
        // Skip unreadable individual tabs safely
      }
    }

    return { tabNames, candidates };
  } catch (sheetsErr) {
    if (sheetsErr instanceof DriveAuthExpiredError) throw sheetsErr;

    // Fallback: export first sheet via Drive API CSV export if Sheets API is disabled/unavailable
    const csvText = await driveFetchText(
      `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(
        sheetFile.id
      )}/export?mimeType=text/csv`,
      accessToken
    );
    const rows = parseCsvMatrix(csvText);
    return {
      tabNames: ['Sheet1'],
      candidates: parseRowsToCandidates(rows, sheetFile, 'CSV', pdfFiles, existingRecords),
    };
  }
}

export function buildPdfCandidates(
  pdfFiles: DriveFileItem[],
  existingRecords: BillingRecord[],
  alreadyLinkedFileNames: Set<string>
): SyncCandidate[] {
  const results: SyncCandidate[] = [];

  for (const pdf of pdfFiles) {
    if (alreadyLinkedFileNames.has(pdf.name.toLowerCase())) continue;

    const nameLower = pdf.name.toLowerCase();
    const matchedExisting = existingRecords.find((rec) => {
      if (rec.driveFileName.toLowerCase() === nameLower) return true;
      const clientTokens = rec.clientName
        .toLowerCase()
        .split(/\s+/)
        .filter((w) => w.length >= 3);
      if (clientTokens.length === 0) return false;
      const hits = clientTokens.filter((w) => nameLower.includes(w)).length;
      return hits >= Math.min(2, clientTokens.length);
    });

    const rmMatch = pdf.name.match(/RM\s*([\d,]+(?:\.\d{2})?)/i);
    const extractedAmount = rmMatch?.[1] ? parseCurrency(rmMatch[1]) : 0;

    const cleanedTitle = pdf.name
      .replace(/\.pdf$/i, '')
      .replace(/billing\s*summary\s*[_\-]?\s*/gi, '')
      .replace(/justification\s*[_\-]?\s*/gi, '')
      .replace(/RM\s*[\d,]+(?:\.\d{2})?/gi, '')
      .replace(/\s*-\s*SME$/i, '')
      .replace(/[_]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();

    const monthKey = inferMonthKey(
      pdf.folderPath,
      pdf.name,
      pdf.modifiedTime
    );

    const record: BillingRecord = matchedExisting
      ? {
          ...matchedExisting,
          driveFileName: pdf.name,
          driveFileUrl: pdf.webViewLink || matchedExisting.driveFileUrl,
          updatedAt: formatTodayMalay(),
        }
      : {
          id: `pdf-${pdf.id.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 40)}`,
          monthKey,
          clientName: cleanedTitle || pdf.name.replace(/\.pdf$/i, ''),
          campaignName: 'Rekod daripada Google Drive PDF',
          salesExec: 'Pasukan Sales',
          vendor: 'MPA (Hot FM)',
          jobNo: '',
          deliveryDate: '',
          airtimeCost: 0,
          productionItems:
            extractedAmount > 0
              ? [
                  {
                    id: 'pdf-prod-1',
                    label: 'Kos Produksi (Rujukan PDF)',
                    amount: extractedAmount,
                  },
                ]
              : [],
          status: 'submitted',
          notes: 'Diimport terus daripada folder Billing Summary Google Drive.',
          driveFileName: pdf.name,
          driveFileUrl: pdf.webViewLink,
          updatedAt: formatTodayMalay(),
        };

    results.push({
      key: `pdf-${pdf.id}`,
      source: 'pdf',
      sourceLabel: pdf.folderPath ? `${pdf.folderPath}/${pdf.name}` : pdf.name,
      action: matchedExisting ? 'update' : 'create',
      matchedExistingId: matchedExisting?.id,
      record,
      selected: Boolean(matchedExisting),
    });
  }

  return results;
}
