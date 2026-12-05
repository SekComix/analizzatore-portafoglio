import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as XLSX from 'xlsx';
import {
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  FileSpreadsheet,
  Upload,
  X,
} from 'lucide-react';
import { lookupEtf } from './etfDatabase';

export type ExcelAssetCategory =
  | 'Azioni'
  | 'Obbligazioni'
  | 'ETF'
  | 'Fondi'
  | 'Polizze'
  | 'Liquidità'
  | 'Altro';

export interface ExistingPortfolioRowInfo {
  id: string;
  isin: string;
  nome: string;
  quantita: number;
  pmc: number;
  investitoTotale: number;
  prezzoAttuale: number;
  costoAnnuoPct: number;
  movimentiCount: number;
}

export interface ExcelImportNewRowAction {
  isin: string;
  nome: string;
  categoria: ExcelAssetCategory;
  quantita: number;
  prezzoCarico: number;
  prezzoAttuale: number;
  costoAnnuoPct: number;
  dataCarico: string;
  markAsSeparateDuplicate: boolean;
  importValidationWarning?: string;
  terDaCompletare?: boolean;
}

export interface ExcelImportUpdateAction {
  existingRowId: string;
  nome?: string;
  categoria?: ExcelAssetCategory;
  quantita: number;
  prezzoCarico: number;
  prezzoAttuale: number;
  costoAnnuoPct: number;
  importValidationWarning?: string;
  terDaCompletare?: boolean;
}

export interface ExcelImportIntegrativeMovementAction {
  existingRowId: string;
  data: string;
  quantita: number;
  prezzo: number;
  commissioni: number;
  note: string;
}

export interface ExcelImportPriceUpdateAction {
  existingRowId: string;
  prezzoAttuale: number;
}

export interface ExcelImportResult {
  newRows: ExcelImportNewRowAction[];
  updates: ExcelImportUpdateAction[];
  priceUpdates: ExcelImportPriceUpdateAction[];
  integrativeMovements: ExcelImportIntegrativeMovementAction[];
  dataUltimoAggiornamento?: string;
  skippedDuplicatesCount: number;
  skippedConflictsCount: number;
  invalidCount: number;
}

interface ExcelImportModalProps {
  existingRows: ExistingPortfolioRowInfo[];
  validateIsin: (rawIsin: string) => 'neutral' | 'valid' | 'invalid';
  formatEuro: (value: number) => string;
  formatItalianDecimal: (absValue: number) => string;
  onCancel: () => void;
  onConfirmImport: (result: ExcelImportResult) => void;
}

type WizardStep = 1 | 2 | 3 | 4 | 5;

type ReconciliationStatus =
  | 'nuova'
  | 'duplicata'
  | 'prezzo_diverso'
  | 'conflitto'
  | 'error';

type RowImportAction =
  | 'import'
  | 'update'
  | 'update_price'
  | 'integrative'
  | 'separate'
  | 'skip';

interface IntegrativeMovementInfo {
  differenzaQuantita: number;
  differenzaInvestito: number;
  prezzoImplicito: number;
  status: 'available' | 'sale' | 'zero' | 'incoherent';
}

interface ColumnMapping {
  isin: string;
  nome: string;
  categoria: string;
  quantita: string;
  pmc: string;
  prezzoAttuale: string;
  valoreAttuale: string;
  costoTer: string;
  dataCarico: string;
  dataAggiornamentoPrezzi: string;
}

interface ManualEnrichmentEntry {
  nome?: string;
  categoria?: ExcelAssetCategory;
  categoriaTouched?: boolean;
  terStr?: string;
}

type ImportValidationStatus = 'ok' | 'incoherent' | 'unverifiable';

interface DetectedSectionHeader {
  index: number;
  label: string;
  sample: string;
}

interface DetectedSection {
  id: number;
  headerRowIndex: number;
  titleRowIndex: number | null;
  endRowIndex: number;
  title: string;
  inferredDefaultCategory: ExcelAssetCategory | null;
  headers: DetectedSectionHeader[];
  dataRowCount: number;
}

interface BaseParsedRow {
  rowIndex: number;
  isin: string;
  fileNome: string;
  fileCategory: ExcelAssetCategory;
  sectionDefaultCategory: ExcelAssetCategory | null;
  fileTer: number | null;
  fileValoreAttuale: number | null;
  fileDataCarico: string | null;
  fileDataAggiornamentoPrezzi: string | null;
  quantita: number | null;
  pmc: number | null;
  prezzoAttuale: number | null;
  isinValid: boolean;
  quantitaValid: boolean;
  pmcValid: boolean;
}

interface ParsedPositionRow {
  rowIndex: number;
  isin: string;
  nome: string;
  categoria: ExcelAssetCategory;
  quantita: number | null;
  pmc: number | null;
  prezzoAttuale: number | null;
  costoTer: number;
  terProvided: boolean;
  inLocalDb: boolean;
  nomeSource: 'file' | 'database' | 'manual' | 'missing';
  categorySource: 'file' | 'database' | 'suggested' | 'manual' | 'default';
  terSource: 'file' | 'database' | 'manual' | 'missing';
  needsNome: boolean;
  needsCategory: boolean;
  needsTer: boolean;
  hasMissingFields: boolean;
  terInputInvalid: boolean;
  valoreCalcolato: number | null;
  valoreFile: number | null;
  validationStatus: ImportValidationStatus;
  validationTooltip: string | null;
  fileDataCarico: string | null;
  fileDataAggiornamentoPrezzi: string | null;
  isinValid: boolean;
  quantitaValid: boolean;
  pmcValid: boolean;
  existingMatch: ExistingPortfolioRowInfo | null;
  integrativeMovement: IntegrativeMovementInfo | null;
  status: ReconciliationStatus;
  defaultAction: RowImportAction;
}

const EXCEL_CATEGORIES: ExcelAssetCategory[] = [
  'Azioni',
  'Obbligazioni',
  'ETF',
  'Fondi',
  'Polizze',
  'Liquidità',
  'Altro',
];

const DEFAULT_CATEGORY_SENTINEL = '__DEFAULT_ALTRO__';
const DEFAULT_PRICE_PMC_SENTINEL = '__DEFAULT_PMC__';
const DEFAULT_TER_ZERO_SENTINEL = '__DEFAULT_ZERO__';
const DEFAULT_VALORE_NONE_SENTINEL = '__VALORE_NONE__';
const DEFAULT_DATE_NONE_SENTINEL = '__DATE_NONE__';

const parseFlexibleDateToIso = (raw: unknown): string | null => {
  if (raw === null || raw === undefined || raw === '') return null;

  const toValidIso = (y: number, m: number, d: number): string | null => {
    if (!Number.isInteger(y) || !Number.isInteger(m) || !Number.isInteger(d)) {
      return null;
    }
    if (y < 1970 || y > 2100 || m < 1 || m > 12 || d < 1 || d > 31) {
      return null;
    }
    const dt = new Date(y, m - 1, d);
    if (
      dt.getFullYear() !== y ||
      dt.getMonth() !== m - 1 ||
      dt.getDate() !== d
    ) {
      return null;
    }
    return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  };

  if (raw instanceof Date) {
    if (Number.isNaN(raw.getTime())) return null;
    return toValidIso(raw.getFullYear(), raw.getMonth() + 1, raw.getDate());
  }

  // Excel serial date number (e.g. 45658)
  if (typeof raw === 'number' && Number.isFinite(raw)) {
    if (raw >= 20000 && raw <= 80000) {
      const utcMs = Date.UTC(1899, 11, 30) + Math.floor(raw) * 86_400_000;
      const dt = new Date(utcMs);
      return toValidIso(
        dt.getUTCFullYear(),
        dt.getUTCMonth() + 1,
        dt.getUTCDate()
      );
    }
    return null;
  }

  const str = String(raw).trim();
  if (!str) return null;

  // ISO format: YYYY-MM-DD or YYYY/MM/DD (with optional time suffix)
  const isoMatch = str.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/);
  if (isoMatch) {
    return toValidIso(
      Number(isoMatch[1]),
      Number(isoMatch[2]),
      Number(isoMatch[3])
    );
  }

  // Italian / European format: DD/MM/YYYY, DD-MM-YYYY, DD.MM.YYYY (or 2-digit year)
  const itMatch = str.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})/);
  if (itMatch) {
    let year = Number(itMatch[3]);
    if (year < 100) {
      year += year >= 70 ? 1900 : 2000;
    }
    return toValidIso(year, Number(itMatch[2]), Number(itMatch[1]));
  }

  // Pure numeric string representing Excel serial date
  if (/^\d{5}(\.\d+)?$/.test(str)) {
    const serial = Number(str);
    if (serial >= 20000 && serial <= 80000) {
      const utcMs = Date.UTC(1899, 11, 30) + Math.floor(serial) * 86_400_000;
      const dt = new Date(utcMs);
      return toValidIso(
        dt.getUTCFullYear(),
        dt.getUTCMonth() + 1,
        dt.getUTCDate()
      );
    }
  }

  return null;
};

const TER_SUGGESTION_BY_CATEGORY: Record<ExcelAssetCategory, string> = {
  ETF: '0,10% – 0,50% (tipico)',
  Fondi: '1,00% – 2,00% (tipico)',
  Polizze: '1,50% – 2,50% (tipico)',
  Azioni: '0% (nessun costo annuo)',
  Obbligazioni: '0% (nessun costo annuo)',
  Liquidità: '0% – 0,20%',
  Altro: 'da verificare',
};

const suggestCategoryFromName = (
  rawName: string
): { category: ExcelAssetCategory; suggested: boolean } => {
  const trimmed = rawName.trim();
  if (!trimmed) return { category: 'Altro', suggested: false };
  const norm = normalizeText(trimmed);

  // 1. ETF / ETC / ETN / UCITS ETF
  if (
    norm.includes('ucits etf') ||
    /\b(etf|etc|etn)\b/.test(norm)
  ) {
    return { category: 'ETF', suggested: true };
  }

  // 2. Obbligazioni / Titoli di Stato
  if (
    /\b(btp|bot|cct)\b/.test(norm) ||
    norm.includes('obbligazion') ||
    norm.includes('bond') ||
    norm.includes('titolo di stato')
  ) {
    return { category: 'Obbligazioni', suggested: true };
  }

  // 3. Azioni
  if (
    norm.includes('azionario') ||
    norm.includes('equity') ||
    norm.includes('azioni') ||
    norm.includes('stock')
  ) {
    return { category: 'Azioni', suggested: true };
  }

  // 4. Bilanciato / Multiasset / Allocation / Misto -> resta Altro
  if (
    norm.includes('bilanciato') ||
    norm.includes('multiasset') ||
    norm.includes('allocation') ||
    norm.includes('misto')
  ) {
    return { category: 'Altro', suggested: false };
  }

  // 5. Monetario / Liquidità / Money Market
  if (
    norm.includes('monetario') ||
    norm.includes('liquidita') ||
    norm.includes('money market')
  ) {
    return { category: 'Liquidità', suggested: true };
  }

  // 6. Polizze / Assicurazione / Unit Linked
  if (
    norm.includes('polizza') ||
    norm.includes('assicurazione') ||
    norm.includes('unit linked')
  ) {
    return { category: 'Polizze', suggested: true };
  }

  // 7. Fondi / SICAV / Case di gestione
  if (
    norm.includes('fondo') ||
    norm.includes('fund') ||
    norm.includes('sicav') ||
    norm.includes('eurizon') ||
    norm.includes('pioneer') ||
    norm.includes('anima') ||
    norm.includes('epsilon') ||
    norm.includes('blackrock') ||
    norm.includes('vanguard') ||
    norm.includes('amundi') ||
    norm.includes('ishares') ||
    norm.includes('wisdomtree')
  ) {
    return { category: 'Fondi', suggested: true };
  }

  // 8. Default
  return { category: 'Altro', suggested: false };
};

const getMorningstarSearchUrl = (isin: string, nome: string): string => {
  const cleanIsin = isin.trim().toUpperCase();
  if (cleanIsin && cleanIsin !== '[ISIN]') {
    return `https://www.morningstar.it/it/search/default.aspx?q=${encodeURIComponent(cleanIsin)}`;
  }
  const cleanNome = nome.trim();
  if (cleanNome) {
    return `https://www.morningstar.it/it/search/default.aspx?q=${encodeURIComponent(cleanNome)}`;
  }
  return 'https://www.morningstar.it/it/';
};

const getTodayIsoDate = (): string => {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

const round2 = (value: number): number =>
  Math.round((value + Number.EPSILON) * 100) / 100;

const normalizeText = (value: string): string =>
  value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
    .toLowerCase()
    .trim();

const cellToString = (cell: unknown): string => {
  if (cell === null || cell === undefined) return '';
  if (typeof cell === 'string') return cell.trim();
  if (typeof cell === 'number') {
    return Number.isFinite(cell) ? String(cell) : '';
  }
  if (typeof cell === 'boolean') return cell ? 'true' : 'false';
  if (cell instanceof Date) return cell.toISOString().slice(0, 10);
  return String(cell).trim();
};

/**
 * Parses numeric values from Excel/CSV cells using Italian-first rules while preserving
 * full decimal precision (e.g. "10.000" -> 10000, "1.234,56" -> 1234.56,
 * "10,55" -> 10.55, "1000" -> 1000, "101,93" -> 101.93).
 */
const parseFlexibleNumber = (cell: unknown): number | null => {
  if (cell === null || cell === undefined) return null;
  if (typeof cell === 'number') {
    return Number.isFinite(cell) ? cell : null;
  }
  const raw = String(cell)
    .replace(/\u00A0/g, ' ')
    .replace(/[^0-9.,+\-]/g, '')
    .trim();

  if (raw === '' || !/\d/.test(raw)) {
    return null;
  }

  const lastComma = raw.lastIndexOf(',');
  const lastDot = raw.lastIndexOf('.');
  let normalized = raw;

  if (lastComma !== -1 && lastDot !== -1) {
    if (lastComma > lastDot) {
      // Formato italiano: es. "1.234,56" -> 1234.56
      normalized = raw.replace(/\./g, '').replace(',', '.');
    } else {
      // Formato inglese: es. "1,234.56" -> 1234.56
      normalized = raw.replace(/,/g, '');
    }
  } else if (lastComma !== -1) {
    const commaCount = (raw.match(/,/g) ?? []).length;
    normalized = commaCount > 1 ? raw.replace(/,/g, '') : raw.replace(',', '.');
  } else if (lastDot !== -1) {
    const dotCount = (raw.match(/\./g) ?? []).length;
    if (dotCount > 1) {
      normalized = raw.replace(/\./g, '');
    } else {
      const beforeDot = raw.slice(0, lastDot).replace(/^[+-]/, '');
      const afterDot = raw.slice(lastDot + 1);
      // In italiano, punto seguito da esattamente 3 cifre (senza virgola e parte intera != 0) è separatore migliaia (es. "10.000" -> 10000)
      if (
        afterDot.length === 3 &&
        /^\d{3}$/.test(afterDot) &&
        beforeDot.length >= 1 &&
        beforeDot !== '0'
      ) {
        normalized = raw.replace(/\./g, '');
      }
    }
  }

  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? parsed : null;
};

const mapCategoryValue = (raw: string): ExcelAssetCategory => {
  const norm = normalizeText(raw);
  if (!norm) return 'Altro';
  if (norm.includes('etf') || norm.includes('etc') || norm.includes('etn')) {
    return 'ETF';
  }
  if (
    norm.includes('obblig') ||
    norm.includes('bond') ||
    norm.includes('btp') ||
    norm.includes('bot') ||
    norm.includes('titoli di stato')
  ) {
    return 'Obbligazioni';
  }
  if (
    norm.includes('azion') ||
    norm.includes('equity') ||
    norm.includes('stock')
  ) {
    return 'Azioni';
  }
  if (
    norm.includes('fond') ||
    norm.includes('sicav') ||
    norm.includes('oicr')
  ) {
    return 'Fondi';
  }
  if (norm.includes('polizz') || norm.includes('assicur')) {
    return 'Polizze';
  }
  if (
    norm.includes('liquid') ||
    norm.includes('cash') ||
    norm.includes('monetar')
  ) {
    return 'Liquidità';
  }
  return 'Altro';
};

const isBondPercentageRow = (
  categoria: ExcelAssetCategory,
  nome: string
): boolean => {
  if (categoria === 'Obbligazioni') return true;
  if (categoria === 'Fondi' || categoria === 'ETF') return false;
  const norm = normalizeText(nome);
  if (!norm) return false;
  return (
    /\b(btp|bot|cct)/.test(norm) ||
    norm.includes('obbligazion') ||
    norm.includes('titolo di stato')
  );
};

// Auto-detect first header row (within first 10 rows) with at least 2 distinct keyword matches
const HEADER_KEYWORDS = [
  'isin',
  'codice',
  'strumento',
  'descrizione',
  'quantita',
  'pmc',
  'prezzo',
];

// Parole chiave per rilevare una riga di intestazione di sezione (almeno 2 corrispondenze distinte su colonne distinte)
const SECTION_HEADER_KEYWORDS = [
  'isin',
  'descrizione',
  'strumento',
  'quantita',
  'prezzo',
  'pmc',
  'valore',
  'ticker',
  'codice',
  'quote',
  'nominale',
  'controvalore',
  'titolo',
  'denominazione',
  'carico',
  'fiscale',
  'mercato',
  'security',
  'name',
  'description',
  'quantity',
  'shares',
  'price',
  'value',
];

const detectHeaderRowIndex = (rows: unknown[][]): number => {
  const limit = Math.min(10, rows.length);
  for (let r = 0; r < limit; r += 1) {
    const row = rows[r] ?? [];
    const matchedKeywords = new Set<string>();
    for (const cell of row) {
      const text = normalizeText(cellToString(cell));
      if (!text) continue;
      for (const kw of HEADER_KEYWORDS) {
        if (text.includes(kw)) {
          matchedKeywords.add(kw);
        }
      }
    }
    if (matchedKeywords.size >= 2) {
      return r;
    }
  }
  return 0;
};

const extractHeadersForRange = (
  rows: unknown[][],
  headerRowIdx: number,
  endRowIdx: number
): DetectedSectionHeader[] => {
  const headerRow = rows[headerRowIdx] ?? [];
  const dataEnd = Math.min(endRowIdx, headerRowIdx + 20);
  const dataRows = rows.slice(headerRowIdx + 1, dataEnd);
  let colCount = headerRow.length;
  for (const row of dataRows) {
    if (row.length > colCount) colCount = row.length;
  }
  const headers: DetectedSectionHeader[] = [];
  for (let i = 0; i < colCount; i += 1) {
    const rawLabel = cellToString(headerRow[i]);
    const label = rawLabel || `Colonna ${i + 1}`;
    let sample = '';
    for (const row of dataRows) {
      const s = cellToString(row[i]);
      if (s !== '') {
        sample = s;
        break;
      }
    }
    headers.push({ index: i, label, sample });
  }
  return headers;
};

const isSummaryTotalRow = (rawIsin: string, rawNome: string): boolean => {
  if (rawIsin !== '') return false;
  const norm = normalizeText(rawNome);
  return (
    norm === 'totale' ||
    norm.startsWith('totale ') ||
    norm === 'subtotale' ||
    norm.startsWith('subtotale ') ||
    norm === 'total' ||
    norm.startsWith('total ')
  );
};

const inferCategoryFromSectionText = (
  text: string
): { category: ExcelAssetCategory | null; fallbackTitle: string | null } => {
  const norm = normalizeText(text);
  if (!norm) return { category: null, fallbackTitle: null };
  if (
    norm.includes('titoli di stato') ||
    norm.includes('titolo di stato') ||
    /\b(btp|bot|cct)/.test(norm) ||
    norm.includes('obbligazion') ||
    norm.includes('bond')
  ) {
    return { category: 'Obbligazioni', fallbackTitle: 'Titoli di Stato' };
  }
  if (
    norm.includes('fondi') ||
    norm.includes('fondo') ||
    norm.includes('sicav') ||
    norm.includes('oicr')
  ) {
    return { category: 'Fondi', fallbackTitle: 'Fondi e Sicav' };
  }
  if (/\b(etf|etc|etn)\b/.test(norm)) {
    return { category: 'ETF', fallbackTitle: 'ETF / ETC' };
  }
  if (norm.includes('azion') || norm.includes('equity')) {
    return { category: 'Azioni', fallbackTitle: 'Azioni' };
  }
  if (norm.includes('polizz') || norm.includes('assicur')) {
    return { category: 'Polizze', fallbackTitle: 'Polizze' };
  }
  return { category: null, fallbackTitle: null };
};

const isSectionHeaderCandidate = (
  row: unknown[],
  validateIsin: (rawIsin: string) => 'neutral' | 'valid' | 'invalid'
): boolean => {
  const nonEmptyTexts: string[] = [];
  let numericCount = 0;

  for (const cell of row) {
    const raw = cellToString(cell);
    if (!raw) continue;
    // Una riga contenente un ISIN valido è una riga dati, non un'intestazione
    if (validateIsin(raw.toUpperCase()) === 'valid') {
      return false;
    }
    nonEmptyTexts.push(raw);
    if (typeof cell === 'number' || /^[\d.,+\-€$£%\s/]+$/.test(raw)) {
      numericCount += 1;
    }
  }

  if (nonEmptyTexts.length < 2) return false;
  if (numericCount > nonEmptyTexts.length * 0.5) return false;
  if (isSummaryTotalRow('', nonEmptyTexts[0])) return false;

  const matchedKeywords = new Set<string>();
  let matchedCells = 0;

  for (const raw of nonEmptyTexts) {
    const text = normalizeText(raw);
    if (!text) continue;
    let cellMatched = false;
    for (const kw of SECTION_HEADER_KEYWORDS) {
      if (text.includes(kw)) {
        matchedKeywords.add(kw);
        cellMatched = true;
      }
    }
    if (cellMatched) {
      matchedCells += 1;
    }
  }

  return matchedKeywords.size >= 2 && matchedCells >= 2;
};

const detectSections = (
  rows: unknown[][],
  validateIsin: (rawIsin: string) => 'neutral' | 'valid' | 'invalid'
): DetectedSection[] => {
  if (rows.length === 0) return [];

  const headerIndices: number[] = [];
  for (let r = 0; r < rows.length; r += 1) {
    if (isSectionHeaderCandidate(rows[r] ?? [], validateIsin)) {
      headerIndices.push(r);
    }
  }

  if (headerIndices.length === 0) {
    const fallbackIdx = detectHeaderRowIndex(rows);
    const headers = extractHeadersForRange(rows, fallbackIdx, rows.length);
    return [
      {
        id: 0,
        headerRowIndex: fallbackIdx,
        titleRowIndex: null,
        endRowIndex: rows.length,
        title: 'Tabella principale',
        inferredDefaultCategory: null,
        headers,
        dataRowCount: Math.max(0, rows.length - fallbackIdx - 1),
      },
    ];
  }

  // First pass: detect optional title row right above each section header
  const titleInfoBySection = headerIndices.map((hIdx, idx) => {
    const minSearchRow = idx === 0 ? 0 : headerIndices[idx - 1] + 1;
    let titleRowIndex: number | null = null;
    let titleText: string | null = null;

    for (let look = hIdx - 1; look >= Math.max(minSearchRow, hIdx - 2); look -= 1) {
      const candidateRow = rows[look] ?? [];
      const nonEmpty = candidateRow
        .map((c) => cellToString(c))
        .filter((s) => s !== '');
      if (nonEmpty.length === 0 || nonEmpty.length > 2) {
        if (nonEmpty.length > 2) break;
        continue;
      }
      const joined = nonEmpty.join(' — ');
      if (nonEmpty.some((s) => validateIsin(s.toUpperCase()) === 'valid')) {
        break;
      }
      if (isSummaryTotalRow('', joined)) {
        break;
      }
      // Avoid pure numeric/date metadata rows
      if (/^[\d.,/\-:€$£%\s]+$/.test(joined)) {
        continue;
      }
      titleRowIndex = look;
      titleText = nonEmpty[0];
      break;
    }

    return { titleRowIndex, titleText };
  });

  // Second pass: assemble sections with accurate boundaries, headers, categories, and row counts
  const sections: DetectedSection[] = [];
  for (let idx = 0; idx < headerIndices.length; idx += 1) {
    const hIdx = headerIndices[idx];
    const nextStart =
      idx + 1 < headerIndices.length
        ? (titleInfoBySection[idx + 1].titleRowIndex ?? headerIndices[idx + 1])
        : rows.length;
    const endRowIndex = Math.max(hIdx + 1, nextStart);
    const headers = extractHeadersForRange(rows, hIdx, endRowIndex);
    const headerJoined = normalizeText(headers.map((h) => h.label).join(' '));
    const { titleRowIndex, titleText } = titleInfoBySection[idx];

    const fromTitle = titleText
      ? inferCategoryFromSectionText(titleText)
      : { category: null, fallbackTitle: null };

    let inferredDefaultCategory: ExcelAssetCategory | null = fromTitle.category;
    let fallbackTitle: string | null = fromTitle.fallbackTitle;

    if (inferredDefaultCategory === null) {
      if (
        headerJoined.includes('numero quote') ||
        headerJoined.includes('valore quota') ||
        headerJoined.includes('valore ultima quota')
      ) {
        inferredDefaultCategory = 'Fondi';
        fallbackTitle = 'Fondi e Sicav';
      } else if (
        headerJoined.includes('prezzo medio fiscale') ||
        headerJoined.includes('medio fiscale') ||
        headerJoined.includes('nominale') ||
        (headerJoined.includes('prezzo mercato') &&
          headerJoined.includes('quantita') &&
          !headerJoined.includes('quote'))
      ) {
        inferredDefaultCategory = 'Obbligazioni';
        fallbackTitle = 'Titoli di Stato';
      }
    }

    const autoMap = autoDetectMapping(headers.map((h) => h.label));
    const isinCol = autoMap.isin !== '' ? Number(autoMap.isin) : null;
    const nomeCol = autoMap.nome !== '' ? Number(autoMap.nome) : null;
    const qtyCol = autoMap.quantita !== '' ? Number(autoMap.quantita) : null;
    const pmcCol = autoMap.pmc !== '' ? Number(autoMap.pmc) : null;

    let dataRowCount = 0;
    let bondNameCount = 0;
    let namedRowCount = 0;

    for (let r = hIdx + 1; r < endRowIndex; r += 1) {
      const row = rows[r] ?? [];
      const nonEmptyCells = row
        .map((c) => cellToString(c))
        .filter((s) => s !== '');
      if (nonEmptyCells.length === 0) {
        continue;
      }

      const rawIsin = isinCol !== null ? cellToString(row[isinCol]) : '';
      const rawNome = nomeCol !== null ? cellToString(row[nomeCol]) : '';
      const rawQty = qtyCol !== null ? cellToString(row[qtyCol]) : '';
      const rawPmc = pmcCol !== null ? cellToString(row[pmcCol]) : '';

      if (
        isSummaryTotalRow(rawIsin, rawNome) ||
        isSummaryTotalRow('', nonEmptyCells[0])
      ) {
        continue;
      }

      const hasValidIsin = nonEmptyCells.some(
        (s) => validateIsin(s.toUpperCase()) === 'valid'
      );
      const hasNumericCell = row.some((c) => parseFlexibleNumber(c) !== null);

      if (
        hasValidIsin ||
        (rawQty !== '' && rawPmc !== '') ||
        (nonEmptyCells.length >= 2 && hasNumericCell)
      ) {
        dataRowCount += 1;
      }

      const candidateName = rawNome || nonEmptyCells[0] || '';
      if (candidateName !== '') {
        namedRowCount += 1;
        const normNome = normalizeText(candidateName);
        if (/\b(btp|bot|cct)/.test(normNome)) {
          bondNameCount += 1;
        }
      }
    }

    if (
      inferredDefaultCategory === null &&
      namedRowCount > 0 &&
      bondNameCount === namedRowCount
    ) {
      inferredDefaultCategory = 'Obbligazioni';
      fallbackTitle = 'Titoli di Stato';
    }

    const cleanTitle =
      titleText && titleText.length <= 60
        ? titleText
        : (fallbackTitle ?? `Riga ${hIdx + 1}`);

    sections.push({
      id: idx,
      headerRowIndex: hIdx,
      titleRowIndex,
      endRowIndex,
      title: cleanTitle,
      inferredDefaultCategory,
      headers,
      dataRowCount,
    });
  }

  // Filter out empty spurious header candidates (e.g. super-header row directly above the real header)
  const populatedSections = sections.filter((s) => s.dataRowCount > 0);
  if (populatedSections.length > 0 && populatedSections.length < sections.length) {
    return populatedSections.map((s, newIdx) => ({
      ...s,
      id: newIdx,
    }));
  }

  return sections;
};

const autoDetectMapping = (headers: string[]): ColumnMapping => {
  const normHeaders = headers.map((h) => normalizeText(h));

  const findCol = (
    patterns: string[],
    excludeCols: Set<number> = new Set()
  ): string => {
    for (const rawPattern of patterns) {
      const pattern = normalizeText(rawPattern);
      if (!pattern) continue;
      for (let i = 0; i < normHeaders.length; i += 1) {
        if (excludeCols.has(i)) continue;
        if (normHeaders[i].includes(pattern)) {
          return String(i);
        }
      }
    }
    return '';
  };

  const used = new Set<number>();

  const isin = findCol(['cod. isin', 'isin', 'codice', 'code'], used);
  if (isin !== '') used.add(Number(isin));

  const nome = findCol(
    [
      'nome',
      'descrizione',
      'strumento',
      'titolo',
      'denominazione',
      'security',
      'name',
      'description',
    ],
    used
  );
  if (nome !== '') used.add(Number(nome));

  const quantita = findCol(
    [
      'numero quote',
      'quantita',
      'quantità',
      'quantity',
      'shares',
      'nominale',
      'q.tà',
      'qta',
      'qty',
      'quote',
    ],
    used
  );
  if (quantita !== '') used.add(Number(quantita));

  const pmc = findCol(
    [
      'valore quota di carico',
      'prezzo medio fiscale',
      'medio fiscale',
      'prezzo fiscale',
      'prezzo medio',
      'prezzo di carico',
      'costo di carico',
      'average price',
      'cost basis',
      'book value',
      'pmc',
      'carico',
    ],
    used
  );
  if (pmc !== '') used.add(Number(pmc));

  const findPrezzoAttualeCol = (
    patterns: string[],
    excludeCols: Set<number>
  ): string => {
    const isForbiddenHeader = (header: string): boolean =>
      header.includes('valore attuale') ||
      header.includes('controvalore') ||
      header.includes('valore totale') ||
      header.includes('prezzo medio') ||
      header.includes('medio fiscale') ||
      header.includes('prezzo fiscale');

    const normalizedPatterns = patterns
      .map((raw) => normalizeText(raw))
      .filter((p) => p !== '');

    // 1. Exact match first (in pattern priority order)
    for (const pattern of normalizedPatterns) {
      for (let i = 0; i < normHeaders.length; i += 1) {
        if (excludeCols.has(i)) continue;
        const header = normHeaders[i];
        if (isForbiddenHeader(header)) continue;
        if (header === pattern) {
          return String(i);
        }
      }
    }

    // 2. Partial match next (in pattern priority order); if multiple match the same pattern, pick shortest header
    for (const pattern of normalizedPatterns) {
      const isShortWord = pattern === 'bid' || pattern === 'ask';
      const wordRegex = isShortWord ? new RegExp(`\\b${pattern}\\b`) : null;
      const matches: number[] = [];

      for (let i = 0; i < normHeaders.length; i += 1) {
        if (excludeCols.has(i)) continue;
        const header = normHeaders[i];
        if (isForbiddenHeader(header)) continue;
        const matched = wordRegex
          ? wordRegex.test(header)
          : header.includes(pattern);
        if (matched) {
          matches.push(i);
        }
      }

      if (matches.length > 0) {
        matches.sort((a, b) => normHeaders[a].length - normHeaders[b].length);
        return String(matches[0]);
      }
    }

    return '';
  };

  const prezzoAttualeRaw = findPrezzoAttualeCol(
    [
      'prezzo mercato',
      'prezzo di mercato',
      'prezzo attuale',
      'valore ultima quota',
      'ultimo prezzo',
      'ultima quotazione',
      'corso',
      'prezzo unitario',
      'prezzo',
      'quotazione',
      'last price',
      'market price',
      'current price',
      'bid',
      'ask',
    ],
    used
  );
  if (prezzoAttualeRaw !== '') used.add(Number(prezzoAttualeRaw));

  const costoTerRaw = findCol(
    ['ter', 'costo', 'commissione', 'spese', 'expense', 'fee'],
    used
  );
  if (costoTerRaw !== '') used.add(Number(costoTerRaw));

  const categoriaRaw = findCol(
    ['asset class', 'categoria', 'category', 'tipo', 'type'],
    used
  );
  if (categoriaRaw !== '') used.add(Number(categoriaRaw));

  const findValoreAttualeCol = (
    patterns: string[],
    excludeCols: Set<number>
  ): string => {
    const isCaricoHeader = (header: string): boolean =>
      header.includes('carico') ||
      header.includes('fiscale') ||
      header.includes('acquisto') ||
      header.includes('investito');

    const normalizedPatterns = patterns
      .map((raw) => normalizeText(raw))
      .filter((p) => p !== '');

    for (const pattern of normalizedPatterns) {
      const matches: number[] = [];
      for (let i = 0; i < normHeaders.length; i += 1) {
        if (excludeCols.has(i)) continue;
        const header = normHeaders[i];
        if (isCaricoHeader(header)) continue;
        if (header.includes(pattern)) {
          matches.push(i);
        }
      }
      if (matches.length > 0) {
        matches.sort((a, b) => normHeaders[a].length - normHeaders[b].length);
        return String(matches[0]);
      }
    }
    return '';
  };

  const valoreAttualeRaw = findValoreAttualeCol(
    [
      'valore attuale',
      'controvalore di mercato',
      'controvalore attuale',
      'controvalore',
      'valore totale',
      'valore di mercato',
      'market value',
      'current value',
    ],
    used
  );
  if (valoreAttualeRaw !== '') used.add(Number(valoreAttualeRaw));

  const dataCaricoRaw = findCol(
    [
      'data acquisto',
      'data di acquisto',
      'data operazione',
      'data di operazione',
      'data carico',
      'data di carico',
      'data valuta',
      'data eseguito',
      'purchase date',
      'trade date',
      'acquisition date',
    ],
    used
  );
  if (dataCaricoRaw !== '') used.add(Number(dataCaricoRaw));

  const dataAggiornamentoPrezziRaw = findCol(
    [
      'data ultima quota',
      'data ultimo prezzo',
      'data quotazione',
      'data aggiornamento prezzi',
      'data aggiornamento',
      'data prezzo',
      'data valorizzazione',
      'data riferimento',
      'data mercato',
      'price date',
      'quote date',
      'valuation date',
    ],
    used
  );

  return {
    isin,
    nome,
    categoria: categoriaRaw !== '' ? categoriaRaw : DEFAULT_CATEGORY_SENTINEL,
    quantita,
    pmc,
    prezzoAttuale:
      prezzoAttualeRaw !== '' ? prezzoAttualeRaw : DEFAULT_PRICE_PMC_SENTINEL,
    valoreAttuale:
      valoreAttualeRaw !== ''
        ? valoreAttualeRaw
        : DEFAULT_VALORE_NONE_SENTINEL,
    costoTer:
      costoTerRaw !== '' ? costoTerRaw : DEFAULT_TER_ZERO_SENTINEL,
    dataCarico:
      dataCaricoRaw !== '' ? dataCaricoRaw : DEFAULT_DATE_NONE_SENTINEL,
    dataAggiornamentoPrezzi:
      dataAggiornamentoPrezziRaw !== ''
        ? dataAggiornamentoPrezziRaw
        : DEFAULT_DATE_NONE_SENTINEL,
  };
};

const detectCsvDelimiter = (text: string): string => {
  const sampleLines = text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0)
    .slice(0, 10);

  let semicolons = 0;
  let commas = 0;
  for (const line of sampleLines) {
    semicolons += (line.match(/;/g) ?? []).length;
    commas += (line.match(/,/g) ?? []).length;
  }
  return semicolons > commas ? ';' : ',';
};

export function ExcelImportModal({
  existingRows,
  validateIsin,
  formatEuro,
  formatItalianDecimal,
  onCancel,
  onConfirmImport,
}: ExcelImportModalProps) {
  const [step, setStep] = useState<WizardStep>(1);
  const [fileName, setFileName] = useState<string | null>(null);
  const [fileSizeBytes, setFileSizeBytes] = useState<number>(0);
  const [isDragging, setIsDragging] = useState(false);
  const [parseError, setParseError] = useState<string | null>(null);

  const [workbook, setWorkbook] = useState<XLSX.WorkBook | null>(null);
  const [sheetNames, setSheetNames] = useState<string[]>([]);
  const [selectedSheet, setSelectedSheet] = useState<string>('');
  const [rawRows, setRawRows] = useState<unknown[][]>([]);
  const [headerRowIndex, setHeaderRowIndex] = useState<number>(0);
  const [detectedSections, setDetectedSections] = useState<DetectedSection[]>(
    []
  );
  const [selectedSectionIds, setSelectedSectionIds] = useState<number[]>([]);
  const [previewSectionId, setPreviewSectionId] = useState<number | null>(null);

  const [mapping, setMapping] = useState<ColumnMapping>({
    isin: '',
    nome: '',
    categoria: DEFAULT_CATEGORY_SENTINEL,
    quantita: '',
    pmc: '',
    prezzoAttuale: DEFAULT_PRICE_PMC_SENTINEL,
    valoreAttuale: DEFAULT_VALORE_NONE_SENTINEL,
    costoTer: DEFAULT_TER_ZERO_SENTINEL,
    dataCarico: DEFAULT_DATE_NONE_SENTINEL,
    dataAggiornamentoPrezzi: DEFAULT_DATE_NONE_SENTINEL,
  });
  const [sectionMappings, setSectionMappings] = useState<
    Record<number, ColumnMapping>
  >({});
  const [activeMappingSectionId, setActiveMappingSectionId] =
    useState<number>(0);
  const [rowActionOverrides, setRowActionOverrides] = useState<
    Record<number, RowImportAction>
  >({});
  const [integrativeDateByRow, setIntegrativeDateByRow] = useState<
    Record<number, string>
  >({});
  const [manualEnrichment, setManualEnrichment] = useState<
    Record<number, ManualEnrichmentEntry>
  >({});

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const pointerDownOnBackdropRef = useRef(false);

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, []);

  const existingByIsin = useMemo(() => {
    const map = new Map<string, ExistingPortfolioRowInfo>();
    for (const row of existingRows) {
      const key = row.isin.trim().toUpperCase();
      if (key !== '' && key !== '[ISIN]' && !map.has(key)) {
        map.set(key, row);
      }
    }
    return map;
  }, [existingRows]);

  const applySheetMatrix = (cleanedMatrix: unknown[][]) => {
    setRawRows(cleanedMatrix);
    const sections = detectSections(cleanedMatrix, validateIsin);
    setDetectedSections(sections);
    setSelectedSectionIds(sections.map((s) => s.id));
    setPreviewSectionId(sections[0]?.id ?? null);
    setHeaderRowIndex(
      sections[0]?.headerRowIndex ?? detectHeaderRowIndex(cleanedMatrix)
    );
    setSectionMappings({});
    setActiveMappingSectionId(sections[0]?.id ?? 0);
  };

  const loadSheetData = (wb: XLSX.WorkBook, sheetName: string) => {
    const sheet = wb.Sheets[sheetName];
    if (!sheet) {
      setRawRows([]);
      setDetectedSections([]);
      setSelectedSectionIds([]);
      setPreviewSectionId(null);
      setHeaderRowIndex(0);
      return;
    }
    const matrix = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
      header: 1,
      defval: '',
      blankrows: false,
      raw: true,
    });
    const cleanedMatrix = matrix.filter(
      (row) =>
        Array.isArray(row) &&
        row.some((cell) => cellToString(cell) !== '')
    );
    applySheetMatrix(cleanedMatrix);
  };

  const handleFileSelected = async (file: File) => {
    setParseError(null);
    const lowerName = file.name.toLowerCase();
    const isSupported =
      lowerName.endsWith('.xlsx') ||
      lowerName.endsWith('.xls') ||
      lowerName.endsWith('.csv');

    if (!isSupported) {
      setParseError(
        'Formato file non supportato. Carica un file .xlsx, .xls oppure .csv.'
      );
      setWorkbook(null);
      setFileName(null);
      setRawRows([]);
      setDetectedSections([]);
      setSelectedSectionIds([]);
      return;
    }

    try {
      let wb: XLSX.WorkBook;
      if (lowerName.endsWith('.csv')) {
        const text = (await file.text()).replace(/^\uFEFF/, '');
        const delimiter = detectCsvDelimiter(text);
        wb = XLSX.read(text, {
          type: 'string',
          FS: delimiter,
          raw: true,
        });
      } else {
        const buffer = await file.arrayBuffer();
        wb = XLSX.read(buffer, { type: 'array', raw: true });
      }

      if (!wb.SheetNames || wb.SheetNames.length === 0) {
        setParseError('Il file selezionato non contiene fogli leggibili.');
        setWorkbook(null);
        setFileName(null);
        setRawRows([]);
        setDetectedSections([]);
        setSelectedSectionIds([]);
        return;
      }

      const firstSheet = wb.SheetNames[0];
      const sheet = wb.Sheets[firstSheet];
      const matrix = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
        header: 1,
        defval: '',
        blankrows: false,
        raw: true,
      });
      const nonEmptyRows = matrix.filter(
        (row) =>
          Array.isArray(row) &&
          row.some((cell) => cellToString(cell) !== '')
      );

      if (nonEmptyRows.length === 0) {
        setParseError('Il file selezionato è vuoto.');
        setWorkbook(null);
        setFileName(null);
        setRawRows([]);
        setDetectedSections([]);
        setSelectedSectionIds([]);
        return;
      }

      setWorkbook(wb);
      setSheetNames(wb.SheetNames);
      setSelectedSheet(firstSheet);
      setFileName(file.name);
      setFileSizeBytes(file.size);
      applySheetMatrix(nonEmptyRows);
    } catch {
      setParseError(
        'Impossibile leggere il file. Verifica che non sia danneggiato o protetto da password.'
      );
      setWorkbook(null);
      setFileName(null);
      setRawRows([]);
      setDetectedSections([]);
      setSelectedSectionIds([]);
    }
  };

  const handleSheetChange = (nextSheet: string) => {
    setSelectedSheet(nextSheet);
    if (workbook) {
      loadSheetData(workbook, nextSheet);
    }
  };

  const isMultiSectionMode = detectedSections.length >= 2;

  const selectedSections = useMemo(
    () => detectedSections.filter((s) => selectedSectionIds.includes(s.id)),
    [detectedSections, selectedSectionIds]
  );

  const toggleSectionSelected = (sectionId: number) => {
    setSelectedSectionIds((prev) =>
      prev.includes(sectionId)
        ? prev.filter((id) => id !== sectionId)
        : [...prev, sectionId].sort((a, b) => a - b)
    );
  };

  const inspectedSection = useMemo(() => {
    if (!isMultiSectionMode) return null;
    return (
      detectedSections.find((s) => s.id === previewSectionId) ??
      selectedSections[0] ??
      detectedSections[0] ??
      null
    );
  }, [isMultiSectionMode, detectedSections, previewSectionId, selectedSections]);

  const previewSliceRange = useMemo(() => {
    if (isMultiSectionMode && inspectedSection) {
      const start = Math.max(
        0,
        (inspectedSection.titleRowIndex ?? inspectedSection.headerRowIndex)
      );
      const end = Math.min(inspectedSection.endRowIndex, start + 15);
      return { start, end };
    }
    return { start: 0, end: Math.min(20, rawRows.length) };
  }, [isMultiSectionMode, inspectedSection, rawRows.length]);

  const previewRawRows = useMemo(
    () => rawRows.slice(previewSliceRange.start, previewSliceRange.end),
    [rawRows, previewSliceRange]
  );

  const maxRawColumns = useMemo(() => {
    let maxCols = 0;
    for (const row of previewRawRows) {
      if (row.length > maxCols) maxCols = row.length;
    }
    return maxCols;
  }, [previewRawRows]);

  const headerOptionsCount = Math.min(10, rawRows.length);

  const detectedHeaders = useMemo(
    () => extractHeadersForRange(rawRows, headerRowIndex, rawRows.length),
    [rawRows, headerRowIndex]
  );

  const handleProceedFromStep2 = () => {
    if (isMultiSectionMode) {
      const nextMappings: Record<number, ColumnMapping> = {};
      for (const sec of detectedSections) {
        nextMappings[sec.id] = autoDetectMapping(
          sec.headers.map((h) => h.label)
        );
      }
      setSectionMappings(nextMappings);
      setActiveMappingSectionId(
        selectedSections[0]?.id ?? detectedSections[0]?.id ?? 0
      );
      setStep(3);
      return;
    }
    const auto = autoDetectMapping(detectedHeaders.map((h) => h.label));
    setMapping(auto);
    setStep(3);
  };

  const activeMappingSection = useMemo(() => {
    if (!isMultiSectionMode) return null;
    return (
      selectedSections.find((s) => s.id === activeMappingSectionId) ??
      selectedSections[0] ??
      null
    );
  }, [isMultiSectionMode, selectedSections, activeMappingSectionId]);

  const currentStep3Headers = useMemo(() => {
    if (isMultiSectionMode && activeMappingSection) {
      return activeMappingSection.headers;
    }
    return detectedHeaders;
  }, [isMultiSectionMode, activeMappingSection, detectedHeaders]);

  const currentStep3Mapping = useMemo<ColumnMapping>(() => {
    if (isMultiSectionMode && activeMappingSection) {
      return (
        sectionMappings[activeMappingSection.id] ?? {
          isin: '',
          nome: '',
          categoria: DEFAULT_CATEGORY_SENTINEL,
          quantita: '',
          pmc: '',
          prezzoAttuale: DEFAULT_PRICE_PMC_SENTINEL,
          valoreAttuale: DEFAULT_VALORE_NONE_SENTINEL,
          costoTer: DEFAULT_TER_ZERO_SENTINEL,
          dataCarico: DEFAULT_DATE_NONE_SENTINEL,
          dataAggiornamentoPrezzi: DEFAULT_DATE_NONE_SENTINEL,
        }
      );
    }
    return mapping;
  }, [isMultiSectionMode, activeMappingSection, sectionMappings, mapping]);

  const updateCurrentStep3Mapping = (
    updater: (prev: ColumnMapping) => ColumnMapping
  ) => {
    if (isMultiSectionMode && activeMappingSection) {
      const secId = activeMappingSection.id;
      setSectionMappings((prev) => ({
        ...prev,
        [secId]: updater(
          prev[secId] ?? {
            isin: '',
            nome: '',
            categoria: DEFAULT_CATEGORY_SENTINEL,
            quantita: '',
            pmc: '',
            prezzoAttuale: DEFAULT_PRICE_PMC_SENTINEL,
            valoreAttuale: DEFAULT_VALORE_NONE_SENTINEL,
            costoTer: DEFAULT_TER_ZERO_SENTINEL,
            dataCarico: DEFAULT_DATE_NONE_SENTINEL,
            dataAggiornamentoPrezzi: DEFAULT_DATE_NONE_SENTINEL,
          }
        ),
      }));
      return;
    }
    setMapping(updater);
  };

  const getMissingRequiredForMapping = (m: ColumnMapping): string[] => {
    const missing: string[] = [];
    if (m.isin === '') missing.push('ISIN');
    if (m.nome === '') missing.push('Nome');
    if (m.quantita === '') missing.push('Quantità');
    if (m.pmc === '') missing.push('PMC');
    return missing;
  };

  const sectionValidationSummary = useMemo(() => {
    if (!isMultiSectionMode) return [];
    return selectedSections.map((sec) => {
      const m = sectionMappings[sec.id];
      const missing = m
        ? getMissingRequiredForMapping(m)
        : ['ISIN', 'Nome', 'Quantità', 'PMC'];
      return {
        section: sec,
        missing,
        valid: missing.length === 0,
      };
    });
  }, [isMultiSectionMode, selectedSections, sectionMappings]);

  const missingRequiredFields = useMemo(() => {
    if (isMultiSectionMode) {
      const current = sectionValidationSummary.find(
        (s) => s.section.id === activeMappingSection?.id
      );
      return current ? current.missing : [];
    }
    return getMissingRequiredForMapping(mapping);
  }, [isMultiSectionMode, sectionValidationSummary, activeMappingSection, mapping]);

  const isMappingValid = useMemo(() => {
    if (isMultiSectionMode) {
      return (
        selectedSections.length > 0 &&
        sectionValidationSummary.every((s) => s.valid)
      );
    }
    return getMissingRequiredForMapping(mapping).length === 0;
  }, [isMultiSectionMode, selectedSections.length, sectionValidationSummary, mapping]);

  const baseParsedRows = useMemo<BaseParsedRow[]>(() => {
    if (!isMappingValid) return [];

    const specs: Array<{
      startRow: number;
      endRow: number;
      secMapping: ColumnMapping;
      sectionDefaultCategory: ExcelAssetCategory | null;
    }> = isMultiSectionMode
      ? selectedSections.map((sec) => ({
          startRow: sec.headerRowIndex + 1,
          endRow: sec.endRowIndex,
          secMapping: sectionMappings[sec.id],
          sectionDefaultCategory: sec.inferredDefaultCategory,
        }))
      : [
          {
            startRow: headerRowIndex + 1,
            endRow: rawRows.length,
            secMapping: mapping,
            sectionDefaultCategory:
              detectedSections.length === 1 &&
              detectedSections[0].headerRowIndex === headerRowIndex
                ? detectedSections[0].inferredDefaultCategory
                : null,
          },
        ];

    const rows: BaseParsedRow[] = [];

    for (const spec of specs) {
      if (!spec.secMapping) continue;
      const isinCol = Number(spec.secMapping.isin);
      const nomeCol = Number(spec.secMapping.nome);
      const qtyCol = Number(spec.secMapping.quantita);
      const pmcCol = Number(spec.secMapping.pmc);
      const catCol =
        spec.secMapping.categoria !== DEFAULT_CATEGORY_SENTINEL &&
        spec.secMapping.categoria !== ''
          ? Number(spec.secMapping.categoria)
          : null;
      const priceCol =
        spec.secMapping.prezzoAttuale !== DEFAULT_PRICE_PMC_SENTINEL &&
        spec.secMapping.prezzoAttuale !== ''
          ? Number(spec.secMapping.prezzoAttuale)
          : null;
      const valoreCol =
        spec.secMapping.valoreAttuale !== DEFAULT_VALORE_NONE_SENTINEL &&
        spec.secMapping.valoreAttuale !== ''
          ? Number(spec.secMapping.valoreAttuale)
          : null;
      const terCol =
        spec.secMapping.costoTer !== DEFAULT_TER_ZERO_SENTINEL &&
        spec.secMapping.costoTer !== ''
          ? Number(spec.secMapping.costoTer)
          : null;
      const dataCaricoCol =
        spec.secMapping.dataCarico !== DEFAULT_DATE_NONE_SENTINEL &&
        spec.secMapping.dataCarico !== ''
          ? Number(spec.secMapping.dataCarico)
          : null;
      const dataAggiornamentoCol =
        spec.secMapping.dataAggiornamentoPrezzi !==
          DEFAULT_DATE_NONE_SENTINEL &&
        spec.secMapping.dataAggiornamentoPrezzi !== ''
          ? Number(spec.secMapping.dataAggiornamentoPrezzi)
          : null;

      for (let r = spec.startRow; r < spec.endRow; r += 1) {
        const row = rawRows[r] ?? [];
        const rawIsin = cellToString(row[isinCol]);
        const rawNome = cellToString(row[nomeCol]);
        const rawQty = row[qtyCol];
        const rawPmc = row[pmcCol];

        // Skip blank rows, section headers/titles, and summary total rows
        if (
          rawIsin === '' &&
          rawNome === '' &&
          cellToString(rawQty) === '' &&
          cellToString(rawPmc) === ''
        ) {
          continue;
        }
        if (
          isSummaryTotalRow(rawIsin, rawNome) ||
          (rawIsin === '' &&
            cellToString(rawQty) === '' &&
            cellToString(rawPmc) === '')
        ) {
          continue;
        }

        const isin = rawIsin.toUpperCase();
        const isinValid = validateIsin(isin) === 'valid';
        const quantita = parseFlexibleNumber(rawQty);
        const pmc = parseFlexibleNumber(rawPmc);
        const quantitaValid = quantita !== null && quantita > 0;
        const pmcValid = pmc !== null && pmc >= 0;

        const parsedPrice =
          priceCol !== null ? parseFlexibleNumber(row[priceCol]) : null;
        const prezzoAttuale =
          parsedPrice !== null && parsedPrice >= 0 ? parsedPrice : pmc;

        const parsedValore =
          valoreCol !== null ? parseFlexibleNumber(row[valoreCol]) : null;
        const fileValoreAttuale =
          parsedValore !== null && parsedValore >= 0 ? parsedValore : null;

        const parsedTer =
          terCol !== null ? parseFlexibleNumber(row[terCol]) : null;
        const fileTer = parsedTer !== null && parsedTer >= 0 ? parsedTer : null;

        const fileDataCarico =
          dataCaricoCol !== null
            ? parseFlexibleDateToIso(row[dataCaricoCol])
            : null;
        const fileDataAggiornamentoPrezzi =
          dataAggiornamentoCol !== null
            ? parseFlexibleDateToIso(row[dataAggiornamentoCol])
            : null;

        const fileCategory: ExcelAssetCategory =
          catCol !== null
            ? mapCategoryValue(cellToString(row[catCol]))
            : 'Altro';

        rows.push({
          rowIndex: r + 1,
          isin,
          fileNome: rawNome,
          fileCategory,
          sectionDefaultCategory: spec.sectionDefaultCategory,
          fileTer,
          fileValoreAttuale,
          fileDataCarico,
          fileDataAggiornamentoPrezzi,
          quantita,
          pmc,
          prezzoAttuale,
          isinValid,
          quantitaValid,
          pmcValid,
        });
      }
    }

    return rows;
  }, [
    rawRows,
    headerRowIndex,
    mapping,
    isMappingValid,
    isMultiSectionMode,
    selectedSections,
    sectionMappings,
    detectedSections,
    validateIsin,
  ]);

  const parsedPositions = useMemo<ParsedPositionRow[]>(() => {
    const seenImportedByIsin = new Map<
      string,
      { quantita: number; pmc: number }
    >();
    const results: ParsedPositionRow[] = [];

    for (const base of baseParsedRows) {
      const dbEntry = base.isinValid ? lookupEtf(base.isin) : null;
      const inLocalDb = dbEntry !== null;
      const manual = manualEnrichment[base.rowIndex];

      // Priority: File > Database > Section/Form
      const dbName = dbEntry?.name?.trim() ?? '';
      const dbCategory =
        dbEntry?.category && dbEntry.category !== 'Altro'
          ? dbEntry.category
          : null;
      const dbTer =
        dbEntry &&
        typeof dbEntry.ter === 'number' &&
        Number.isFinite(dbEntry.ter) &&
        dbEntry.ter >= 0
          ? dbEntry.ter
          : null;

      const needsNome = base.fileNome === '' && dbName === '';
      const needsCategory =
        base.fileCategory === 'Altro' && dbCategory === null;
      const needsTer = base.fileTer === null && dbTer === null;

      let nome: string;
      let nomeSource: ParsedPositionRow['nomeSource'];
      if (base.fileNome !== '') {
        nome = base.fileNome;
        nomeSource = 'file';
      } else if (dbName !== '') {
        nome = dbName;
        nomeSource = 'database';
      } else {
        const manualNome = manual?.nome?.trim() ?? '';
        nome = manualNome;
        nomeSource = manualNome !== '' ? 'manual' : 'missing';
      }

      let categoria: ExcelAssetCategory;
      let categorySource: ParsedPositionRow['categorySource'];
      if (base.fileCategory !== 'Altro') {
        categoria = base.fileCategory;
        categorySource = 'file';
      } else if (dbCategory !== null) {
        categoria = dbCategory;
        categorySource = 'database';
      } else if (manual?.categoriaTouched && manual.categoria) {
        categoria = manual.categoria;
        categorySource = 'manual';
      } else if (base.sectionDefaultCategory === 'Fondi') {
        const normNome = normalizeText(nome);
        if (
          normNome.includes('ucits etf') ||
          /\b(etf|etc|etn)\b/.test(normNome)
        ) {
          categoria = 'ETF';
        } else {
          categoria = 'Fondi';
        }
        categorySource = 'suggested';
      } else if (
        base.sectionDefaultCategory !== null &&
        base.sectionDefaultCategory !== 'Altro'
      ) {
        categoria = base.sectionDefaultCategory;
        categorySource = 'suggested';
      } else if (!inLocalDb) {
        const heuristic = suggestCategoryFromName(nome);
        if (heuristic.suggested) {
          categoria = heuristic.category;
          categorySource = 'suggested';
        } else {
          categoria = manual?.categoria ?? 'Altro';
          categorySource = 'default';
        }
      } else {
        categoria = manual?.categoria ?? 'Altro';
        categorySource = 'default';
      }

      const isBondPct = isBondPercentageRow(categoria, nome);
      const priceFactor = isBondPct ? 0.01 : 1;

      let costoTer = 0;
      let terProvided = false;
      let terSource: ParsedPositionRow['terSource'] = 'missing';
      let terInputInvalid = false;

      if (base.fileTer !== null) {
        costoTer = base.fileTer;
        terProvided = true;
        terSource = 'file';
      } else if (dbTer !== null) {
        costoTer = dbTer;
        terProvided = true;
        terSource = 'database';
      } else {
        const manualTerRaw = (manual?.terStr ?? '').trim();
        if (manualTerRaw === '') {
          costoTer = 0;
          terProvided = false;
          terSource = 'missing';
        } else {
          const parsedManualTer = parseFlexibleNumber(manualTerRaw);
          if (parsedManualTer !== null && parsedManualTer >= 0) {
            costoTer = parsedManualTer;
            terProvided = true;
            terSource = 'manual';
          } else {
            costoTer = 0;
            terProvided = false;
            terSource = 'missing';
            terInputInvalid = true;
          }
        }
      }

      const hasErrors = !base.isinValid || !base.quantitaValid || !base.pmcValid;
      const hasMissingFields =
        !hasErrors && (needsNome || needsCategory || needsTer);

      const existingMatch = base.isinValid
        ? existingByIsin.get(base.isin) ?? null
        : null;

      let status: ReconciliationStatus;
      let defaultAction: RowImportAction;
      let integrativeMovement: IntegrativeMovementInfo | null = null;

      if (hasErrors) {
        status = 'error';
        defaultAction = 'skip';
      } else if (existingMatch !== null) {
        const quantitaFile = base.quantita as number;
        const pmcFile = base.pmc as number;
        const stessaQuantita =
          Math.abs(existingMatch.quantita - quantitaFile) < 0.01;
        const stessoPmc = Math.abs(existingMatch.pmc - pmcFile) < 0.01;

        if (stessaQuantita && stessoPmc) {
          const effectiveFilePrice =
            isBondPct &&
            base.fileValoreAttuale !== null &&
            base.fileValoreAttuale > 0 &&
            quantitaFile > 0
              ? (base.fileValoreAttuale / quantitaFile) * 100
              : base.prezzoAttuale;
          const prezzoDiverso =
            effectiveFilePrice !== null &&
            Math.abs(existingMatch.prezzoAttuale - effectiveFilePrice) >= 0.001;

          if (prezzoDiverso) {
            status = 'prezzo_diverso';
            defaultAction = 'update_price';
          } else {
            status = 'duplicata';
            defaultAction = 'skip';
          }
        } else {
          status = 'conflitto';
          if (existingMatch.movimentiCount > 0) {
            const rawDiffQuantita = quantitaFile - existingMatch.quantita;
            const differenzaQuantita =
              Math.abs(rawDiffQuantita) < 0.01 ? 0 : round2(rawDiffQuantita);
            const investitoFile = round2(quantitaFile * pmcFile * priceFactor);
            const investitoMovimenti = round2(existingMatch.investitoTotale);
            const differenzaInvestito = round2(
              investitoFile - investitoMovimenti
            );
            const prezzoImplicito =
              differenzaQuantita !== 0
                ? round2(
                    differenzaInvestito / differenzaQuantita / priceFactor
                  )
                : 0;

            let integrativeStatus: IntegrativeMovementInfo['status'];
            if (differenzaQuantita === 0) {
              integrativeStatus = 'zero';
            } else if (differenzaQuantita < 0) {
              integrativeStatus = 'sale';
            } else if (
              !Number.isFinite(prezzoImplicito) ||
              prezzoImplicito <= 0
            ) {
              integrativeStatus = 'incoherent';
            } else {
              integrativeStatus = 'available';
            }

            integrativeMovement = {
              differenzaQuantita,
              differenzaInvestito,
              prezzoImplicito,
              status: integrativeStatus,
            };

            defaultAction =
              integrativeStatus === 'available' ? 'integrative' : 'skip';
          } else {
            defaultAction = 'update';
          }
        }
      } else {
        const prevInFile = seenImportedByIsin.get(base.isin);
        if (prevInFile) {
          const stessaQuantita =
            Math.abs(prevInFile.quantita - (base.quantita as number)) < 0.01;
          const stessoPmc =
            Math.abs(prevInFile.pmc - (base.pmc as number)) < 0.01;
          status = stessaQuantita && stessoPmc ? 'duplicata' : 'conflitto';
          defaultAction = 'skip';
        } else {
          status = 'nuova';
          defaultAction = 'import';
          seenImportedByIsin.set(base.isin, {
            quantita: base.quantita as number,
            pmc: base.pmc as number,
          });
        }
      }

      // Validazione coerenza: quantità × prezzo (o prezzo/100 per BTP/Obbligazioni) vs Valore attuale dal file (tolleranza 5%)
      const prezzoPerValidazione = base.prezzoAttuale ?? base.pmc;
      const valoreCalcolato =
        base.quantita !== null && prezzoPerValidazione !== null
          ? base.quantita * prezzoPerValidazione * priceFactor
          : null;
      const valoreFile = base.fileValoreAttuale;
      let validationStatus: ImportValidationStatus = 'unverifiable';
      let validationTooltip: string | null = null;
      if (valoreFile !== null && valoreCalcolato !== null) {
        const diff = Math.abs(valoreCalcolato - valoreFile);
        const isIncoherent =
          valoreFile === 0
            ? diff > 0.01
            : diff > Math.abs(valoreFile) * 0.05;
        if (isIncoherent) {
          validationStatus = 'incoherent';
          validationTooltip = isBondPct
            ? `Quantità × (Prezzo / 100) = ${formatEuro(valoreCalcolato)}, ma il file dice ${formatEuro(valoreFile)}. Verifica i dati.`
            : `Quantità × Prezzo = ${formatEuro(valoreCalcolato)}, ma il file dice ${formatEuro(valoreFile)}. Verifica i dati.`;
        } else {
          validationStatus = 'ok';
        }
      }

      results.push({
        rowIndex: base.rowIndex,
        isin: base.isin,
        nome,
        categoria,
        quantita: base.quantita,
        pmc: base.pmc,
        prezzoAttuale: base.prezzoAttuale,
        costoTer,
        terProvided,
        inLocalDb,
        nomeSource,
        categorySource,
        terSource,
        needsNome,
        needsCategory,
        needsTer,
        hasMissingFields,
        terInputInvalid,
        valoreCalcolato,
        valoreFile,
        validationStatus,
        validationTooltip,
        fileDataCarico: base.fileDataCarico,
        fileDataAggiornamentoPrezzi: base.fileDataAggiornamentoPrezzi,
        isinValid: base.isinValid,
        quantitaValid: base.quantitaValid,
        pmcValid: base.pmcValid,
        existingMatch,
        integrativeMovement,
        status,
        defaultAction,
      });
    }

    return results;
  }, [baseParsedRows, manualEnrichment, existingByIsin, formatEuro]);

  const localDbSummary = useMemo(() => {
    let found = 0;
    let total = 0;
    for (const row of parsedPositions) {
      if (row.status === 'error') continue;
      total += 1;
      if (row.inLocalDb) found += 1;
    }
    return { found, total };
  }, [parsedPositions]);

  const rowsWithMissingFields = useMemo(
    () => parsedPositions.filter((row) => row.hasMissingFields),
    [parsedPositions]
  );

  const missingFormColumns = useMemo(
    () => ({
      showNome: rowsWithMissingFields.some((r) => r.needsNome),
      showCategory: rowsWithMissingFields.some((r) => r.needsCategory),
      showTer: rowsWithMissingFields.some((r) => r.needsTer),
    }),
    [rowsWithMissingFields]
  );

  const enrichmentValidation = useMemo(() => {
    const hasInvalidTer = rowsWithMissingFields.some((r) => r.terInputInvalid);
    return {
      hasInvalidTer,
      canProceed: !hasInvalidTer,
    };
  }, [rowsWithMissingFields]);

  const handleUpdateManualEnrichment = (
    rowIndex: number,
    patch: Partial<ManualEnrichmentEntry>
  ) => {
    setManualEnrichment((prev) => ({
      ...prev,
      [rowIndex]: {
        ...prev[rowIndex],
        ...patch,
      },
    }));
  };

  const handleFillAllMissingWithDefaults = () => {
    setManualEnrichment((prev) => {
      const next = { ...prev };
      for (const row of rowsWithMissingFields) {
        const current = next[row.rowIndex] ?? {};
        const updated: ManualEnrichmentEntry = { ...current };
        if (row.needsTer && (current.terStr ?? '').trim() === '') {
          updated.terStr = '0';
        }
        if (row.needsNome && (current.nome ?? '').trim() === '') {
          updated.nome = 'Altro';
        }
        if (row.needsCategory && !current.categoriaTouched) {
          updated.categoria =
            current.categoria ??
            (row.categorySource === 'suggested' ? row.categoria : 'Altro');
          updated.categoriaTouched = true;
        }
        next[row.rowIndex] = updated;
      }
      return next;
    });
  };

  const getRowAction = (item: ParsedPositionRow): RowImportAction => {
    const override = rowActionOverrides[item.rowIndex];
    if (!override) return item.defaultAction;
    // Guard: never allow 'update' if row has movements or no existing match
    if (
      override === 'update' &&
      (!item.existingMatch || item.existingMatch.movimentiCount > 0)
    ) {
      return item.defaultAction;
    }
    // Guard: only allow 'integrative' when available on a row with movements
    if (
      override === 'integrative' &&
      (!item.existingMatch ||
        item.existingMatch.movimentiCount === 0 ||
        item.integrativeMovement?.status !== 'available')
    ) {
      return item.defaultAction;
    }
    // Guard: only allow 'update_price' when an existing match is present
    if (override === 'update_price' && !item.existingMatch) {
      return item.defaultAction;
    }
    return override;
  };

  const setRowAction = (rowIndex: number, action: RowImportAction) => {
    setRowActionOverrides((prev) => ({
      ...prev,
      [rowIndex]: action,
    }));
  };

  const handleSelectAllNew = () => {
    setRowActionOverrides((prev) => {
      const next = { ...prev };
      for (const row of parsedPositions) {
        if (row.status === 'nuova') {
          next[row.rowIndex] = 'import';
        }
      }
      return next;
    });
  };

  const handleDeselectAllDuplicates = () => {
    setRowActionOverrides((prev) => {
      const next = { ...prev };
      for (const row of parsedPositions) {
        if (row.status === 'duplicata') {
          next[row.rowIndex] = 'skip';
        }
      }
      return next;
    });
  };

  const summaryCounts = useMemo(() => {
    let nuove = 0;
    let duplicati = 0;
    let prezzoDiverso = 0;
    let conflitti = 0;
    let errori = 0;

    let willImportNew = 0;
    let willUpdate = 0;
    let willUpdatePrice = 0;
    let willAddIntegrative = 0;
    let willSkipDuplicates = 0;
    let willSkipConflicts = 0;

    for (const row of parsedPositions) {
      if (row.status === 'nuova') nuove += 1;
      else if (row.status === 'duplicata') duplicati += 1;
      else if (row.status === 'prezzo_diverso') prezzoDiverso += 1;
      else if (row.status === 'conflitto') conflitti += 1;
      else errori += 1;

      const action = getRowAction(row);
      if (row.status === 'error') {
        continue;
      }
      if (action === 'import' || action === 'separate') {
        willImportNew += 1;
      } else if (action === 'update') {
        willUpdate += 1;
      } else if (action === 'update_price') {
        willUpdatePrice += 1;
      } else if (action === 'integrative') {
        willAddIntegrative += 1;
      } else if (row.status === 'duplicata' || row.status === 'prezzo_diverso') {
        willSkipDuplicates += 1;
      } else if (row.status === 'conflitto') {
        willSkipConflicts += 1;
      } else if (row.status === 'nuova') {
        willSkipDuplicates += 0;
      }
    }

    return {
      nuove,
      duplicati,
      prezzoDiverso,
      conflitti,
      errori,
      willImportNew,
      willUpdate,
      willUpdatePrice,
      willAddIntegrative,
      willSkipDuplicates,
      willSkipConflicts,
      totalActionable:
        willImportNew + willUpdate + willUpdatePrice + willAddIntegrative,
    };
  }, [parsedPositions, rowActionOverrides]);

  const handleConfirm = () => {
    const newRows: ExcelImportNewRowAction[] = [];
    const updates: ExcelImportUpdateAction[] = [];
    const priceUpdates: ExcelImportPriceUpdateAction[] = [];
    const integrativeMovements: ExcelImportIntegrativeMovementAction[] = [];
    let skippedDuplicatesCount = 0;
    let skippedConflictsCount = 0;
    let invalidCount = 0;

    const todayIso = getTodayIsoDate();
    const collectedPriceDates: string[] = [];

    for (const row of parsedPositions) {
      if (row.status === 'error') {
        invalidCount += 1;
        continue;
      }

      if (row.fileDataAggiornamentoPrezzi) {
        collectedPriceDates.push(row.fileDataAggiornamentoPrezzi);
      }

      const action = getRowAction(row);
      const importValidationWarning =
        row.validationStatus === 'incoherent'
          ? (row.validationTooltip ?? undefined)
          : undefined;
      const terDaCompletare = !row.terProvided ? true : undefined;
      const isBondPct = isBondPercentageRow(row.categoria, row.nome);
      const effectivePrezzoAttuale =
        isBondPct &&
        row.valoreFile !== null &&
        row.valoreFile > 0 &&
        row.quantita !== null &&
        row.quantita > 0
          ? (row.valoreFile / row.quantita) * 100
          : (row.prezzoAttuale ?? row.pmc ?? 0);
      const effectiveDataCarico = row.fileDataCarico ?? todayIso;

      if (action === 'import') {
        newRows.push({
          isin: row.isin,
          nome: row.nome.trim() || row.isin || 'Altro',
          categoria: row.categoria,
          quantita: row.quantita ?? 0,
          prezzoCarico: row.pmc ?? 0,
          prezzoAttuale: effectivePrezzoAttuale,
          costoAnnuoPct: row.costoTer,
          dataCarico: effectiveDataCarico,
          markAsSeparateDuplicate: false,
          importValidationWarning,
          terDaCompletare,
        });
      } else if (action === 'separate') {
        newRows.push({
          isin: row.isin,
          nome: row.nome.trim() || row.isin || 'Altro',
          categoria: row.categoria,
          quantita: row.quantita ?? 0,
          prezzoCarico: row.pmc ?? 0,
          prezzoAttuale: effectivePrezzoAttuale,
          costoAnnuoPct: row.costoTer,
          dataCarico: effectiveDataCarico,
          markAsSeparateDuplicate: true,
          importValidationWarning,
          terDaCompletare,
        });
      } else if (action === 'update_price' && row.existingMatch) {
        priceUpdates.push({
          existingRowId: row.existingMatch.id,
          prezzoAttuale: effectivePrezzoAttuale,
        });
      } else if (
        action === 'update' &&
        row.existingMatch &&
        row.existingMatch.movimentiCount === 0
      ) {
        updates.push({
          existingRowId: row.existingMatch.id,
          nome: row.nome.trim(),
          categoria: row.categoria,
          quantita: row.quantita ?? 0,
          prezzoCarico: row.pmc ?? 0,
          prezzoAttuale: effectivePrezzoAttuale,
          costoAnnuoPct: row.costoTer,
          importValidationWarning,
          terDaCompletare,
        });
      } else if (
        action === 'integrative' &&
        row.existingMatch &&
        row.existingMatch.movimentiCount > 0 &&
        row.integrativeMovement?.status === 'available'
      ) {
        const chosenDate =
          integrativeDateByRow[row.rowIndex]?.trim() || todayIso;
        integrativeMovements.push({
          existingRowId: row.existingMatch.id,
          data: chosenDate,
          quantita: row.integrativeMovement.differenzaQuantita,
          prezzo: row.integrativeMovement.prezzoImplicito,
          commissioni: 0,
          note: 'Movimento integrativo da import file',
        });
      } else if (
        row.status === 'duplicata' ||
        row.status === 'prezzo_diverso'
      ) {
        skippedDuplicatesCount += 1;
      } else if (row.status === 'conflitto') {
        skippedConflictsCount += 1;
      } else {
        skippedDuplicatesCount += 1;
      }
    }

    const latestPriceDate =
      collectedPriceDates.length > 0
        ? [...collectedPriceDates].sort()[collectedPriceDates.length - 1]
        : undefined;

    onConfirmImport({
      newRows,
      updates,
      priceUpdates,
      integrativeMovements,
      dataUltimoAggiornamento: latestPriceDate,
      skippedDuplicatesCount,
      skippedConflictsCount,
      invalidCount,
    });
  };

  const formatFileSize = (bytes: number): string => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  const stepLabels: Array<{ num: WizardStep; label: string }> = [
    { num: 1, label: '1. File' },
    { num: 2, label: '2. Intestazione' },
    { num: 3, label: '3. Colonne' },
    { num: 4, label: '4. Arricchimento' },
    { num: 5, label: '5. Anteprima' },
  ];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="excel-import-modal-title"
      onPointerDown={(e) => {
        if (e.target === e.currentTarget) {
          pointerDownOnBackdropRef.current = true;
        }
      }}
      onPointerUp={(e) => {
        if (e.target === e.currentTarget && pointerDownOnBackdropRef.current) {
          onCancel();
        }
        pointerDownOnBackdropRef.current = false;
      }}
      onPointerLeave={() => {
        pointerDownOnBackdropRef.current = false;
      }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[1px] dark:bg-black/70"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[92vh] w-full max-w-4xl flex-col rounded-xl border border-slate-200 bg-white shadow-xl dark:border-slate-700 dark:bg-slate-800"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-6 py-4 dark:border-slate-700">
          <div className="min-w-0 flex-1">
            <h3
              id="excel-import-modal-title"
              className="text-lg font-semibold text-slate-900 dark:text-slate-100"
            >
              Importa posizioni da Excel/CSV
            </h3>
            <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
              {stepLabels.map((item) => {
                const isActive = step === item.num;
                const isDone = step > item.num;
                return (
                  <span
                    key={item.num}
                    className={`inline-flex items-center rounded px-2 py-0.5 font-medium ${
                      isActive
                        ? 'bg-blue-50 text-blue-700 ring-1 ring-blue-200 dark:bg-[#C4A55A]/20 dark:text-[#C4A55A] dark:ring-[#C4A55A]/40'
                        : isDone
                          ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-green-400'
                          : 'bg-slate-100 text-slate-500 dark:bg-slate-700 dark:text-slate-400'
                    }`}
                  >
                    {item.label}
                  </span>
                );
              })}
            </div>
          </div>

          <button
            type="button"
            onClick={onCancel}
            aria-label="Chiudi modale importazione Excel"
            className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-700 dark:hover:text-slate-200"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5">
          {/* PASSO 1: Upload */}
          {step === 1 && (
            <div className="space-y-4">
              <input
                ref={fileInputRef}
                type="file"
                accept=".xlsx,.xls,.csv"
                className="sr-only"
                onChange={(e) => {
                  const selected = e.target.files?.[0];
                  if (selected) {
                    void handleFileSelected(selected);
                  }
                  e.target.value = '';
                }}
              />

              <div
                role="button"
                tabIndex={0}
                onClick={() => fileInputRef.current?.click()}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    fileInputRef.current?.click();
                  }
                }}
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragging(true);
                }}
                onDragLeave={(e) => {
                  e.preventDefault();
                  setIsDragging(false);
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  setIsDragging(false);
                  const dropped = e.dataTransfer.files?.[0];
                  if (dropped) {
                    void handleFileSelected(dropped);
                  }
                }}
                className={`cursor-pointer rounded-lg border-2 border-dashed p-8 text-center transition-colors ${
                  isDragging
                    ? 'border-blue-500 bg-blue-50/70 dark:border-[#C4A55A] dark:bg-[#C4A55A]/15'
                    : 'border-slate-300 bg-slate-50/50 hover:border-blue-400 hover:bg-slate-50 dark:border-slate-600 dark:bg-slate-900/40 dark:hover:border-[#C4A55A]/70 dark:hover:bg-slate-900/60'
                }`}
              >
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-blue-50 text-blue-600 dark:bg-[#C4A55A]/15 dark:text-[#C4A55A]">
                  <Upload className="h-6 w-6" aria-hidden="true" />
                </div>
                <p className="mt-3 text-sm font-medium text-slate-800 dark:text-slate-200">
                  Trascina qui il file o clicca per selezionare
                </p>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Formati supportati: .xlsx, .xls, .csv
                </p>
              </div>

              {fileName && workbook && (
                <div className="flex items-center justify-between gap-3 rounded-lg border border-emerald-200 bg-emerald-50/70 px-4 py-3 text-sm dark:border-emerald-800/60 dark:bg-emerald-950/30">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <FileSpreadsheet
                      className="h-5 w-5 shrink-0 text-emerald-700 dark:text-green-400"
                      aria-hidden="true"
                    />
                    <div className="min-w-0">
                      <p className="truncate font-medium text-slate-900 dark:text-slate-100">
                        {fileName}
                      </p>
                      <p className="text-xs text-slate-600 dark:text-slate-400">
                        {formatFileSize(fileSizeBytes)} · {rawRows.length}{' '}
                        {rawRows.length === 1 ? 'riga rilevata' : 'righe rilevate'}
                        {sheetNames.length > 1
                          ? ` · ${sheetNames.length} fogli`
                          : ''}
                      </p>
                    </div>
                  </div>
                  <CheckCircle2
                    className="h-5 w-5 shrink-0 text-emerald-600 dark:text-green-400"
                    aria-hidden="true"
                  />
                </div>
              )}

              {parseError && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700 dark:border-red-800/60 dark:bg-red-950/40 dark:text-red-300"
                >
                  <AlertTriangle
                    className="mt-0.5 h-4 w-4 shrink-0 text-red-600 dark:text-red-400"
                    aria-hidden="true"
                  />
                  <span>{parseError}</span>
                </div>
              )}
            </div>
          )}

          {/* PASSO 2: Selezione foglio e sezioni / riga intestazione */}
          {step === 2 && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-4">
                {sheetNames.length > 1 && (
                  <div className="flex items-center gap-2">
                    <label
                      htmlFor="excel-sheet-select"
                      className="text-sm font-medium text-slate-700 dark:text-slate-300"
                    >
                      Foglio:
                    </label>
                    <select
                      id="excel-sheet-select"
                      value={selectedSheet}
                      onChange={(e) => handleSheetChange(e.target.value)}
                      className="cursor-pointer rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 focus:border-slate-900 focus:outline-none dark:border-slate-600 dark:bg-slate-700 dark:text-slate-100 dark:focus:border-[#C4A55A]"
                    >
                      {sheetNames.map((name) => (
                        <option key={name} value={name}>
                          {name}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {!isMultiSectionMode && (
                  <div className="flex items-center gap-2">
                    <label
                      htmlFor="excel-header-row-select"
                      className="text-sm font-medium text-slate-700 dark:text-slate-300"
                    >
                      Riga di intestazione:
                    </label>
                    <select
                      id="excel-header-row-select"
                      value={headerRowIndex}
                      onChange={(e) => setHeaderRowIndex(Number(e.target.value))}
                      className="cursor-pointer rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 focus:border-slate-900 focus:outline-none dark:border-slate-600 dark:bg-slate-700 dark:text-slate-100 dark:focus:border-[#C4A55A]"
                    >
                      {Array.from({ length: headerOptionsCount }, (_, idx) => (
                        <option key={idx} value={idx}>
                          Riga {idx + 1}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              {isMultiSectionMode && (
                <div className="rounded-lg border border-blue-200 bg-blue-50/50 p-3.5 dark:border-[#C4A55A]/40 dark:bg-[#C4A55A]/10">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      Sezioni rilevate nel file ({detectedSections.length})
                    </p>
                    <span className="text-xs text-slate-600 dark:text-slate-400">
                      Seleziona quali sezioni importare (tutte attive di default)
                    </span>
                  </div>
                  <div className="mt-2.5 space-y-2">
                    {detectedSections.map((sec, idx) => {
                      const isChecked = selectedSectionIds.includes(sec.id);
                      const isInspected = inspectedSection?.id === sec.id;
                      const rowLabel =
                        sec.dataRowCount === 1
                          ? '1 riga'
                          : `${sec.dataRowCount} righe`;
                      return (
                        <div
                          key={sec.id}
                          className={`flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3 py-2 text-sm transition-colors ${
                            isInspected
                              ? 'border-blue-400 bg-white shadow-xs dark:border-[#C4A55A] dark:bg-slate-800'
                              : 'border-slate-200 bg-white/80 hover:bg-white dark:border-slate-700 dark:bg-slate-800/70 dark:hover:bg-slate-800'
                          }`}
                        >
                          <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-2.5">
                            <input
                              type="checkbox"
                              checked={isChecked}
                              onChange={() => toggleSectionSelected(sec.id)}
                              className="h-4 w-4 shrink-0 cursor-pointer accent-blue-600 dark:accent-[#C4A55A]"
                            />
                            <span className="truncate font-medium text-slate-900 dark:text-slate-100">
                              Sezione {idx + 1}: {sec.title} ({rowLabel})
                            </span>
                            {sec.inferredDefaultCategory && (
                              <span className="shrink-0 rounded bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600 dark:bg-slate-700 dark:text-slate-300">
                                {sec.inferredDefaultCategory === 'Fondi'
                                  ? 'Fondi / ETF'
                                  : sec.inferredDefaultCategory}
                              </span>
                            )}
                          </label>
                          <button
                            type="button"
                            onClick={() => setPreviewSectionId(sec.id)}
                            className={`shrink-0 cursor-pointer rounded px-2 py-1 text-xs font-medium transition-colors ${
                              isInspected
                                ? 'bg-blue-100 text-blue-800 dark:bg-[#C4A55A]/20 dark:text-[#C4A55A]'
                                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-700 dark:hover:text-slate-100'
                            }`}
                          >
                            {isInspected
                              ? `Anteprima (riga ${sec.headerRowIndex + 1})`
                              : `Vedi riga ${sec.headerRowIndex + 1}`}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                  {selectedSections.length === 0 && (
                    <p className="mt-2 text-xs font-medium text-amber-700 dark:text-amber-400">
                      Seleziona almeno una sezione per procedere con
                      l&apos;importazione.
                    </p>
                  )}
                </div>
              )}

              <p className="text-xs text-slate-500 dark:text-slate-400">
                {isMultiSectionMode && inspectedSection
                  ? `Anteprima di "${inspectedSection.title}" (righe ${previewSliceRange.start + 1}–${previewSliceRange.end}). La riga evidenziata in blu è l'intestazione rilevata per questa sezione.`
                  : `Anteprima delle prime ${previewRawRows.length} righe del file. La riga evidenziata in blu verrà usata come intestazione delle colonne.`}
              </p>

              <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-700">
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 font-semibold text-slate-600 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-300">
                      <th className="w-12 border-r border-slate-200 px-2.5 py-2 text-center dark:border-slate-600">
                        #
                      </th>
                      {Array.from({ length: maxRawColumns }, (_, colIdx) => (
                        <th
                          key={colIdx}
                          className="whitespace-nowrap px-2.5 py-2"
                        >
                          {colIdx + 1}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-700">
                    {previewRawRows.map((row, localIdx) => {
                      const rIdx = previewSliceRange.start + localIdx;
                      const isHeader = isMultiSectionMode
                        ? detectedSections.some(
                            (s) => s.headerRowIndex === rIdx
                          )
                        : rIdx === headerRowIndex;
                      const canPickHeader =
                        !isMultiSectionMode && rIdx < headerOptionsCount;
                      return (
                        <tr
                          key={rIdx}
                          onClick={() => {
                            if (canPickHeader) {
                              setHeaderRowIndex(rIdx);
                            }
                          }}
                          className={
                            isHeader
                              ? 'bg-blue-50 font-semibold text-blue-900 dark:bg-[#C4A55A]/20 dark:text-[#C4A55A]'
                              : canPickHeader
                                ? 'cursor-pointer text-slate-700 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-slate-700/50'
                                : 'text-slate-700 dark:text-slate-300'
                          }
                        >
                          <td className="border-r border-slate-200 px-2.5 py-1.5 text-center font-mono text-slate-500 dark:border-slate-700 dark:text-slate-400">
                            {rIdx + 1}
                          </td>
                          {Array.from(
                            { length: maxRawColumns },
                            (_, colIdx) => (
                              <td
                                key={colIdx}
                                className="max-w-[180px] truncate whitespace-nowrap px-2.5 py-1.5"
                                title={cellToString(row[colIdx])}
                              >
                                {cellToString(row[colIdx]) || (
                                  <span className="text-slate-300 dark:text-slate-600">—</span>
                                )}
                              </td>
                            )
                          )}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {!isMultiSectionMode && rawRows.length <= headerRowIndex + 1 && (
                <p className="text-xs font-medium text-amber-700 dark:text-amber-400">
                  Nessuna riga di dati trovata sotto la riga di intestazione
                  selezionata. Scegli una riga di intestazione più in alto.
                </p>
              )}
            </div>
          )}

          {/* PASSO 3: Mappatura colonne */}
          {step === 3 && (
            <div className="space-y-4">
              {isMultiSectionMode && selectedSections.length >= 2 && (
                <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 pb-3 dark:border-slate-700">
                  {sectionValidationSummary.map((entry, idx) => {
                    const isActive =
                      entry.section.id === activeMappingSection?.id;
                    return (
                      <button
                        key={entry.section.id}
                        type="button"
                        onClick={() =>
                          setActiveMappingSectionId(entry.section.id)
                        }
                        className={`inline-flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
                          isActive
                            ? 'border-blue-600 bg-blue-50 text-blue-700 dark:border-[#C4A55A] dark:bg-[#C4A55A]/20 dark:text-[#C4A55A]'
                            : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-300 dark:hover:bg-slate-600 dark:hover:text-slate-100'
                        }`}
                      >
                        <span
                          className={`h-2 w-2 rounded-full ${
                            entry.valid ? 'bg-emerald-500' : 'bg-red-500'
                          }`}
                          aria-hidden="true"
                        />
                        <span>
                          Sezione {idx + 1}: {entry.section.title} (
                          {entry.section.dataRowCount})
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}

              <p className="text-sm text-slate-600 dark:text-slate-400">
                {isMultiSectionMode && activeMappingSection
                  ? `Mappatura colonne per "${activeMappingSection.title}" (rilevata automaticamente). `
                  : 'Associa le colonne del tuo file ai campi del portafoglio. '}
                I campi contrassegnati con{' '}
                <span className="font-semibold text-red-600 dark:text-red-400">*</span> sono
                obbligatori.
              </p>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                {/* ISIN */}
                <div>
                  <label
                    htmlFor="map-isin"
                    className={`block text-sm font-medium ${
                      currentStep3Mapping.isin === ''
                        ? 'text-red-700 dark:text-red-400'
                        : 'text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    ISIN <span className="text-red-600 dark:text-red-400">*</span>
                  </label>
                  <select
                    id="map-isin"
                    value={currentStep3Mapping.isin}
                    aria-invalid={currentStep3Mapping.isin === ''}
                    onChange={(e) =>
                      updateCurrentStep3Mapping((prev) => ({
                        ...prev,
                        isin: e.target.value,
                      }))
                    }
                    className={`mt-1.5 w-full cursor-pointer rounded-lg border px-3 py-2 text-sm text-slate-900 focus:outline-none dark:text-slate-100 ${
                      currentStep3Mapping.isin === ''
                        ? 'border-red-400 bg-red-50/40 focus:border-red-600 dark:border-red-500/70 dark:bg-red-950/30'
                        : 'border-slate-300 bg-white focus:border-slate-900 dark:border-slate-600 dark:bg-slate-700 dark:focus:border-[#C4A55A]'
                    }`}
                  >
                    <option value="">— Seleziona colonna —</option>
                    {currentStep3Headers.map((col) => (
                      <option key={col.index} value={String(col.index)}>
                        {col.label}
                        {col.sample ? ` (es. ${col.sample})` : ''}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Nome */}
                <div>
                  <label
                    htmlFor="map-nome"
                    className={`block text-sm font-medium ${
                      currentStep3Mapping.nome === ''
                        ? 'text-red-700 dark:text-red-400'
                        : 'text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    Nome <span className="text-red-600 dark:text-red-400">*</span>
                  </label>
                  <select
                    id="map-nome"
                    value={currentStep3Mapping.nome}
                    aria-invalid={currentStep3Mapping.nome === ''}
                    onChange={(e) =>
                      updateCurrentStep3Mapping((prev) => ({
                        ...prev,
                        nome: e.target.value,
                      }))
                    }
                    className={`mt-1.5 w-full cursor-pointer rounded-lg border px-3 py-2 text-sm text-slate-900 focus:outline-none dark:text-slate-100 ${
                      currentStep3Mapping.nome === ''
                        ? 'border-red-400 bg-red-50/40 focus:border-red-600 dark:border-red-500/70 dark:bg-red-950/30'
                        : 'border-slate-300 bg-white focus:border-slate-900 dark:border-slate-600 dark:bg-slate-700 dark:focus:border-[#C4A55A]'
                    }`}
                  >
                    <option value="">— Seleziona colonna —</option>
                    {currentStep3Headers.map((col) => (
                      <option key={col.index} value={String(col.index)}>
                        {col.label}
                        {col.sample ? ` (es. ${col.sample})` : ''}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Categoria */}
                <div>
                  <label
                    htmlFor="map-categoria"
                    className="block text-sm font-medium text-slate-700 dark:text-slate-300"
                  >
                    Categoria <span className="text-red-600 dark:text-red-400">*</span>
                  </label>
                  <select
                    id="map-categoria"
                    value={currentStep3Mapping.categoria}
                    onChange={(e) =>
                      updateCurrentStep3Mapping((prev) => ({
                        ...prev,
                        categoria: e.target.value,
                      }))
                    }
                    className="mt-1.5 w-full cursor-pointer rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none dark:border-slate-600 dark:bg-slate-700 dark:text-slate-100 dark:focus:border-[#C4A55A]"
                  >
                    <option value={DEFAULT_CATEGORY_SENTINEL}>
                      {activeMappingSection?.inferredDefaultCategory
                        ? `Usa automatico sezione: ${
                            activeMappingSection.inferredDefaultCategory ===
                            'Fondi'
                              ? 'Fondi / ETF'
                              : activeMappingSection.inferredDefaultCategory
                          }`
                        : 'Usa default: Altro'}
                    </option>
                    {currentStep3Headers.map((col) => (
                      <option key={col.index} value={String(col.index)}>
                        {col.label}
                        {col.sample ? ` (es. ${col.sample})` : ''}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Quantità */}
                <div>
                  <label
                    htmlFor="map-quantita"
                    className={`block text-sm font-medium ${
                      currentStep3Mapping.quantita === ''
                        ? 'text-red-700 dark:text-red-400'
                        : 'text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    Quantità <span className="text-red-600 dark:text-red-400">*</span>
                  </label>
                  <select
                    id="map-quantita"
                    value={currentStep3Mapping.quantita}
                    aria-invalid={currentStep3Mapping.quantita === ''}
                    onChange={(e) =>
                      updateCurrentStep3Mapping((prev) => ({
                        ...prev,
                        quantita: e.target.value,
                      }))
                    }
                    className={`mt-1.5 w-full cursor-pointer rounded-lg border px-3 py-2 text-sm text-slate-900 focus:outline-none dark:text-slate-100 ${
                      currentStep3Mapping.quantita === ''
                        ? 'border-red-400 bg-red-50/40 focus:border-red-600 dark:border-red-500/70 dark:bg-red-950/30'
                        : 'border-slate-300 bg-white focus:border-slate-900 dark:border-slate-600 dark:bg-slate-700 dark:focus:border-[#C4A55A]'
                    }`}
                  >
                    <option value="">— Seleziona colonna —</option>
                    {currentStep3Headers.map((col) => (
                      <option key={col.index} value={String(col.index)}>
                        {col.label}
                        {col.sample ? ` (es. ${col.sample})` : ''}
                      </option>
                    ))}
                  </select>
                </div>

                {/* PMC */}
                <div>
                  <label
                    htmlFor="map-pmc"
                    className={`block text-sm font-medium ${
                      currentStep3Mapping.pmc === ''
                        ? 'text-red-700 dark:text-red-400'
                        : 'text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    PMC <span className="text-red-600 dark:text-red-400">*</span>
                  </label>
                  <select
                    id="map-pmc"
                    value={currentStep3Mapping.pmc}
                    aria-invalid={currentStep3Mapping.pmc === ''}
                    onChange={(e) =>
                      updateCurrentStep3Mapping((prev) => ({
                        ...prev,
                        pmc: e.target.value,
                      }))
                    }
                    className={`mt-1.5 w-full cursor-pointer rounded-lg border px-3 py-2 text-sm text-slate-900 focus:outline-none dark:text-slate-100 ${
                      currentStep3Mapping.pmc === ''
                        ? 'border-red-400 bg-red-50/40 focus:border-red-600 dark:border-red-500/70 dark:bg-red-950/30'
                        : 'border-slate-300 bg-white focus:border-slate-900 dark:border-slate-600 dark:bg-slate-700 dark:focus:border-[#C4A55A]'
                    }`}
                  >
                    <option value="">— Seleziona colonna —</option>
                    {currentStep3Headers.map((col) => (
                      <option key={col.index} value={String(col.index)}>
                        {col.label}
                        {col.sample ? ` (es. ${col.sample})` : ''}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Prezzo attuale */}
                <div>
                  <label
                    htmlFor="map-prezzo-attuale"
                    className="block text-sm font-medium text-slate-700 dark:text-slate-300"
                  >
                    Prezzo attuale{' '}
                    <span className="text-xs font-normal text-slate-400 dark:text-slate-500">
                      (opzionale)
                    </span>
                  </label>
                  <select
                    id="map-prezzo-attuale"
                    value={currentStep3Mapping.prezzoAttuale}
                    onChange={(e) =>
                      updateCurrentStep3Mapping((prev) => ({
                        ...prev,
                        prezzoAttuale: e.target.value,
                      }))
                    }
                    className="mt-1.5 w-full cursor-pointer rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none dark:border-slate-600 dark:bg-slate-700 dark:text-slate-100 dark:focus:border-[#C4A55A]"
                  >
                    <option value={DEFAULT_PRICE_PMC_SENTINEL}>
                      Usa default: = PMC
                    </option>
                    {currentStep3Headers.map((col) => (
                      <option key={col.index} value={String(col.index)}>
                        {col.label}
                        {col.sample ? ` (es. ${col.sample})` : ''}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Valore attuale (per validazione coerenza) */}
                <div>
                  <label
                    htmlFor="map-valore-attuale"
                    className="block text-sm font-medium text-slate-700 dark:text-slate-300"
                  >
                    Valore attuale{' '}
                    <span className="text-xs font-normal text-slate-400 dark:text-slate-500">
                      (opzionale, per validazione)
                    </span>
                  </label>
                  <select
                    id="map-valore-attuale"
                    value={currentStep3Mapping.valoreAttuale}
                    onChange={(e) =>
                      updateCurrentStep3Mapping((prev) => ({
                        ...prev,
                        valoreAttuale: e.target.value,
                      }))
                    }
                    className="mt-1.5 w-full cursor-pointer rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none dark:border-slate-600 dark:bg-slate-700 dark:text-slate-100 dark:focus:border-[#C4A55A]"
                  >
                    <option value={DEFAULT_VALORE_NONE_SENTINEL}>
                      Non mappato (non verificabile)
                    </option>
                    {currentStep3Headers.map((col) => (
                      <option key={col.index} value={String(col.index)}>
                        {col.label}
                        {col.sample ? ` (es. ${col.sample})` : ''}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Costo/TER % */}
                <div>
                  <label
                    htmlFor="map-costo-ter"
                    className="block text-sm font-medium text-slate-700 dark:text-slate-300"
                  >
                    Costo/TER %{' '}
                    <span className="text-xs font-normal text-slate-400 dark:text-slate-500">
                      (opzionale)
                    </span>
                  </label>
                  <select
                    id="map-costo-ter"
                    value={currentStep3Mapping.costoTer}
                    onChange={(e) =>
                      updateCurrentStep3Mapping((prev) => ({
                        ...prev,
                        costoTer: e.target.value,
                      }))
                    }
                    className="mt-1.5 w-full cursor-pointer rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none dark:border-slate-600 dark:bg-slate-700 dark:text-slate-100 dark:focus:border-[#C4A55A]"
                  >
                    <option value={DEFAULT_TER_ZERO_SENTINEL}>
                      Usa default: 0%
                    </option>
                    {currentStep3Headers.map((col) => (
                      <option key={col.index} value={String(col.index)}>
                        {col.label}
                        {col.sample ? ` (es. ${col.sample})` : ''}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Data carico / acquisto (opzionale) */}
                <div>
                  <label
                    htmlFor="map-data-carico"
                    className="block text-sm font-medium text-slate-700 dark:text-slate-300"
                  >
                    Data acquisto / carico{' '}
                    <span className="text-xs font-normal text-slate-400 dark:text-slate-500">
                      (opzionale)
                    </span>
                  </label>
                  <select
                    id="map-data-carico"
                    value={currentStep3Mapping.dataCarico}
                    onChange={(e) =>
                      updateCurrentStep3Mapping((prev) => ({
                        ...prev,
                        dataCarico: e.target.value,
                      }))
                    }
                    className="mt-1.5 w-full cursor-pointer rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none dark:border-slate-600 dark:bg-slate-700 dark:text-slate-100 dark:focus:border-[#C4A55A]"
                  >
                    <option value={DEFAULT_DATE_NONE_SENTINEL}>
                      Usa data odierna (data import)
                    </option>
                    {currentStep3Headers.map((col) => (
                      <option key={col.index} value={String(col.index)}>
                        {col.label}
                        {col.sample ? ` (es. ${col.sample})` : ''}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Data aggiornamento prezzi (opzionale) */}
                <div>
                  <label
                    htmlFor="map-data-aggiornamento-prezzi"
                    className="block text-sm font-medium text-slate-700 dark:text-slate-300"
                  >
                    Data aggiornamento prezzi{' '}
                    <span className="text-xs font-normal text-slate-400 dark:text-slate-500">
                      (opzionale)
                    </span>
                  </label>
                  <select
                    id="map-data-aggiornamento-prezzi"
                    value={currentStep3Mapping.dataAggiornamentoPrezzi}
                    onChange={(e) =>
                      updateCurrentStep3Mapping((prev) => ({
                        ...prev,
                        dataAggiornamentoPrezzi: e.target.value,
                      }))
                    }
                    className="mt-1.5 w-full cursor-pointer rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none dark:border-slate-600 dark:bg-slate-700 dark:text-slate-100 dark:focus:border-[#C4A55A]"
                  >
                    <option value={DEFAULT_DATE_NONE_SENTINEL}>
                      Non mappato (usa data attuale)
                    </option>
                    {currentStep3Headers.map((col) => (
                      <option key={col.index} value={String(col.index)}>
                        {col.label}
                        {col.sample ? ` (es. ${col.sample})` : ''}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {!isMappingValid && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-xs font-medium text-red-700 dark:border-red-800/60 dark:bg-red-950/40 dark:text-red-300"
                >
                  <AlertTriangle
                    className="mt-0.5 h-4 w-4 shrink-0 text-red-600 dark:text-red-400"
                    aria-hidden="true"
                  />
                  <span>
                    {missingRequiredFields.length > 0 ? (
                      <>
                        Mancano i seguenti campi obbligatori:{' '}
                        <strong>{missingRequiredFields.join(', ')}</strong>.
                        Seleziona una colonna per ciascuno dal menu a tendina
                        qui sopra.
                      </>
                    ) : (
                      <>
                        Completa i campi obbligatori nelle altre sezioni
                        selezionate:{' '}
                        <strong>
                          {sectionValidationSummary
                            .filter((s) => !s.valid)
                            .map(
                              (s) =>
                                `${s.section.title} (${s.missing.join(', ')})`
                            )
                            .join('; ')}
                        </strong>
                        .
                      </>
                    )}
                  </span>
                </div>
              )}
            </div>
          )}

          {/* PASSO 4: Arricchimento da database locale + Form campi mancanti */}
          {step === 4 && (
            <div className="space-y-4">
              {parsedPositions.length > 0 && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 px-4 py-2.5 text-xs text-slate-700 dark:border-slate-700 dark:bg-slate-900/50 dark:text-slate-300">
                  <span>
                    Database locale verificato:{' '}
                    <strong className="font-semibold text-emerald-700 dark:text-green-400">
                      {localDbSummary.found}
                    </strong>{' '}
                    su{' '}
                    <strong className="font-semibold text-slate-900 dark:text-slate-100">
                      {localDbSummary.total}
                    </strong>{' '}
                    {localDbSummary.total === 1
                      ? 'strumento trovato'
                      : 'strumenti trovati'}
                    .
                  </span>
                  <span className="text-slate-500 dark:text-slate-400">
                    Priorità: File &gt; Database locale &gt; Form manuale
                  </span>
                </div>
              )}

              {/* Tabella riepilogo posizioni mappate e arricchite */}
              {parsedPositions.length === 0 ? (
                <div className="rounded-lg border border-dashed border-slate-200 bg-slate-50 px-6 py-8 text-center text-sm text-slate-600 dark:border-slate-700 dark:bg-slate-900/40 dark:text-slate-400">
                  Nessuna posizione trovata con la mappatura selezionata.
                </div>
              ) : (
                <div className="max-h-[260px] overflow-auto rounded-lg border border-slate-200 dark:border-slate-700">
                  <table className="w-full min-w-[660px] border-collapse text-left text-xs">
                    <thead className="sticky top-0 z-10 bg-slate-50 dark:bg-slate-700">
                      <tr className="border-b border-slate-200 font-semibold text-slate-600 dark:border-slate-600 dark:text-slate-300">
                        <th className="px-2.5 py-2">ISIN</th>
                        <th className="px-2.5 py-2">Nome</th>
                        <th className="px-2.5 py-2">Categoria</th>
                        <th className="px-2.5 py-2 text-right">TER</th>
                        <th className="px-2.5 py-2">Validazione</th>
                        <th className="px-2.5 py-2">Stato DB</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-700">
                      {parsedPositions.map((item) => {
                        const trimmedIsin = item.isin.trim();
                        const isDiscardedRow =
                          !item.isinValid ||
                          trimmedIsin === '' ||
                          trimmedIsin === '—' ||
                          trimmedIsin === '[ISIN]' ||
                          item.status === 'error';
                        const discardedTooltip =
                          "Questa riga non è una posizione (totale o intestazione del file) e verrà ignorata durante l'import";

                        return (
                          <tr
                            key={item.rowIndex}
                            title={isDiscardedRow ? discardedTooltip : undefined}
                            className={`align-middle ${
                              isDiscardedRow
                                ? 'bg-slate-50/50 text-slate-400 dark:bg-slate-900/40 dark:text-slate-500'
                                : ''
                            }`}
                          >
                            <td
                              className={`px-2.5 py-2 font-mono ${
                                isDiscardedRow
                                  ? 'text-slate-400 dark:text-slate-500'
                                  : 'text-slate-900 dark:text-slate-100'
                              }`}
                            >
                              {item.isin || '—'}
                            </td>
                            <td
                              className={`max-w-[220px] truncate px-2.5 py-2 ${
                                isDiscardedRow
                                  ? 'text-slate-400 dark:text-slate-500'
                                  : 'text-slate-800 dark:text-slate-200'
                              }`}
                            >
                              <span>{item.nome || '—'}</span>
                              {!isDiscardedRow &&
                                item.nomeSource === 'database' && (
                                  <span className="ml-1.5 inline-flex items-center rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] font-medium text-emerald-700 dark:bg-emerald-950/60 dark:text-green-400">
                                    DB
                                  </span>
                                )}
                              {!isDiscardedRow &&
                                item.categorySource === 'suggested' && (
                                  <span
                                    title={`Categoria "${item.categoria}" suggerita automaticamente dal nome`}
                                    className="ml-1.5 inline-flex items-center rounded bg-slate-100 px-1.5 py-0.5 text-xs font-normal text-slate-500 dark:bg-slate-700 dark:text-slate-400"
                                  >
                                    suggerita
                                  </span>
                                )}
                            </td>
                            <td
                              className={`whitespace-nowrap px-2.5 py-2 ${
                                isDiscardedRow
                                  ? 'text-slate-400 dark:text-slate-500'
                                  : 'text-slate-700 dark:text-slate-300'
                              }`}
                            >
                              <span>
                                {isDiscardedRow ? '—' : item.categoria}
                              </span>
                              {!isDiscardedRow &&
                                item.categorySource === 'database' && (
                                  <span className="ml-1.5 inline-flex items-center rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] font-medium text-emerald-700 dark:bg-emerald-950/60 dark:text-green-400">
                                    DB
                                  </span>
                                )}
                              {!isDiscardedRow &&
                                item.categorySource === 'suggested' && (
                                  <span className="ml-1.5 inline-flex items-center rounded bg-slate-100 px-1.5 py-0.5 text-xs font-normal text-slate-500 dark:bg-slate-700 dark:text-slate-400">
                                    suggerita
                                  </span>
                                )}
                            </td>
                            <td className="px-2.5 py-2 text-right font-mono tabular-nums">
                              {isDiscardedRow ? (
                                <span className="text-slate-400 dark:text-slate-500">—</span>
                              ) : item.terProvided ? (
                                <span className="text-slate-800 dark:text-slate-200">
                                  {formatItalianDecimal(item.costoTer)}%
                                  {item.terSource === 'database' && (
                                    <span className="ml-1 inline-flex items-center rounded bg-emerald-50 px-1.5 py-0.5 font-sans text-[10px] font-medium text-emerald-700 dark:bg-emerald-950/60 dark:text-green-400">
                                      DB
                                    </span>
                                  )}
                                </span>
                              ) : (
                                <span className="text-amber-700 dark:text-amber-400">Mancante</span>
                              )}
                            </td>
                            <td className="whitespace-nowrap px-2.5 py-2">
                              {isDiscardedRow ? (
                                <span className="text-slate-400 dark:text-slate-500">—</span>
                              ) : item.validationStatus === 'ok' ? (
                                <span
                                  title="Quantità × Prezzo coerente con il valore attuale del file (tolleranza 5%)"
                                  className="inline-flex items-center gap-1 rounded bg-green-100 px-2 py-0.5 font-medium text-green-800 dark:bg-emerald-950/60 dark:text-green-400"
                                >
                                  <span aria-hidden="true">🟢</span>
                                  <span>OK</span>
                                </span>
                              ) : item.validationStatus === 'incoherent' ? (
                                <span
                                  title={item.validationTooltip ?? undefined}
                                  className="inline-flex items-center gap-1 rounded bg-amber-100 px-2 py-0.5 font-medium text-amber-900 dark:bg-amber-950/60 dark:text-amber-300"
                                >
                                  <span aria-hidden="true">🟡</span>
                                  <span>Incoerente</span>
                                </span>
                              ) : (
                                <span
                                  title="Colonna Valore attuale non mappata nel file"
                                  className="inline-flex items-center gap-1 rounded bg-slate-100 px-2 py-0.5 font-medium text-slate-600 dark:bg-slate-700 dark:text-slate-300"
                                >
                                  <span aria-hidden="true">⚪</span>
                                  <span>Non verificabile</span>
                                </span>
                              )}
                            </td>
                            <td className="whitespace-nowrap px-2.5 py-2">
                              {isDiscardedRow ? (
                                <span
                                  title={discardedTooltip}
                                  className="inline-flex items-center rounded bg-slate-100 px-2 py-0.5 font-medium text-slate-600 dark:bg-slate-700 dark:text-slate-400"
                                >
                                  Riga di totale/intestazione (scartata)
                                </span>
                              ) : item.inLocalDb ? (
                                <span className="inline-flex items-center gap-1 rounded bg-green-100 px-2 py-0.5 font-medium text-green-800 dark:bg-emerald-950/60 dark:text-green-400">
                                  <span aria-hidden="true">🟢</span>
                                  <span>Trovato nel database</span>
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 rounded bg-slate-100 px-2 py-0.5 font-medium text-slate-600 dark:bg-slate-700 dark:text-slate-300">
                                  <span aria-hidden="true">⚪</span>
                                  <span>Non nel database</span>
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

              {/* Riquadro "Campi mancanti da completare" */}
              {parsedPositions.length > 0 && (
                <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-700 dark:bg-slate-900/50">
                  {rowsWithMissingFields.length === 0 ? (
                    <div className="flex items-center gap-2 text-sm font-medium text-emerald-700 dark:text-green-400">
                      <CheckCircle2
                        className="h-4 w-4 shrink-0 text-emerald-600 dark:text-green-400"
                        aria-hidden="true"
                      />
                      <span>Tutti i dati sono completi</span>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                            Campi mancanti da completare
                          </h4>
                          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                            Compila le celle mancanti oppure procedi per
                            accettare i valori predefiniti (Categoria: Altro,
                            TER: 0%).
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={handleFillAllMissingWithDefaults}
                          className="cursor-pointer rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-all duration-150 hover:border-slate-400 hover:bg-slate-100 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-200 dark:hover:border-slate-500 dark:hover:bg-slate-600"
                        >
                          Compila tutto con default
                        </button>
                      </div>

                      <div className="max-h-[260px] overflow-auto rounded-lg border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-800">
                        <table className="w-full min-w-[680px] border-collapse text-left text-xs">
                          <thead className="sticky top-0 z-10 bg-slate-50 dark:bg-slate-700">
                            <tr className="border-b border-slate-200 font-semibold text-slate-600 dark:border-slate-600 dark:text-slate-300">
                              <th className="px-2.5 py-2">ISIN</th>
                              <th className="px-2.5 py-2 text-right">
                                Quantità
                              </th>
                              <th className="px-2.5 py-2 text-right">PMC</th>
                              <th className="px-2.5 py-2 text-right">Prezzo</th>
                              {missingFormColumns.showNome && (
                                <th className="px-2.5 py-2">Nome</th>
                              )}
                              {missingFormColumns.showCategory && (
                                <th className="px-2.5 py-2">Categoria</th>
                              )}
                              {missingFormColumns.showTer && (
                                <th className="px-2.5 py-2 text-right">
                                  TER %
                                </th>
                              )}
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100 dark:divide-slate-700">
                            {rowsWithMissingFields.map((item) => {
                              const manual =
                                manualEnrichment[item.rowIndex] ?? {};
                              return (
                                <tr
                                  key={item.rowIndex}
                                  className="align-middle"
                                >
                                  <td className="whitespace-nowrap px-2.5 py-2 font-mono text-slate-900 dark:text-slate-100">
                                    {item.isin}
                                  </td>
                                  <td className="whitespace-nowrap px-2.5 py-2 text-right font-mono tabular-nums text-slate-600 dark:text-slate-400">
                                    {item.quantita !== null
                                      ? formatItalianDecimal(item.quantita)
                                      : '—'}
                                  </td>
                                  <td className="whitespace-nowrap px-2.5 py-2 text-right font-mono tabular-nums text-slate-600 dark:text-slate-400">
                                    {item.pmc !== null
                                      ? formatEuro(item.pmc)
                                      : '—'}
                                  </td>
                                  <td className="whitespace-nowrap px-2.5 py-2 text-right font-mono tabular-nums text-slate-600 dark:text-slate-400">
                                    {item.prezzoAttuale !== null
                                      ? formatEuro(item.prezzoAttuale)
                                      : '—'}
                                  </td>

                                  {missingFormColumns.showNome && (
                                    <td className="px-2.5 py-1.5">
                                      {item.needsNome ? (
                                        <input
                                          type="text"
                                          value={manual.nome ?? ''}
                                          onChange={(e) =>
                                            handleUpdateManualEnrichment(
                                              item.rowIndex,
                                              { nome: e.target.value }
                                            )
                                          }
                                          placeholder="Nome strumento"
                                          aria-label={`Nome per ${item.isin}`}
                                          className={`w-full min-w-[150px] rounded border bg-white px-2 py-1 text-xs text-slate-900 focus:outline-none dark:bg-slate-700 dark:text-slate-100 dark:placeholder:text-slate-400 ${
                                            item.nome.trim() === ''
                                              ? 'border-amber-400 focus:border-slate-900 dark:border-amber-500 dark:focus:border-[#C4A55A]'
                                              : 'border-slate-300 focus:border-slate-900 dark:border-slate-600 dark:focus:border-[#C4A55A]'
                                          }`}
                                        />
                                      ) : (
                                        <span className="block max-w-[170px] truncate text-slate-600 dark:text-slate-400">
                                          {item.nome}
                                        </span>
                                      )}
                                    </td>
                                  )}

                                  {missingFormColumns.showCategory && (
                                    <td className="px-2.5 py-1.5">
                                      {item.needsCategory ? (
                                        <div className="space-y-1">
                                          <select
                                            value={item.categoria}
                                            onChange={(e) =>
                                              handleUpdateManualEnrichment(
                                                item.rowIndex,
                                                {
                                                  categoria: e.target
                                                    .value as ExcelAssetCategory,
                                                  categoriaTouched: true,
                                                }
                                              )
                                            }
                                            aria-label={`Categoria per ${item.isin}`}
                                            className="w-full min-w-[120px] cursor-pointer rounded border border-slate-300 bg-white px-2 py-1 text-xs text-slate-900 focus:border-slate-900 focus:outline-none dark:border-slate-600 dark:bg-slate-700 dark:text-slate-100 dark:focus:border-[#C4A55A]"
                                          >
                                            {EXCEL_CATEGORIES.map((cat) => (
                                              <option key={cat} value={cat}>
                                                {cat}
                                              </option>
                                            ))}
                                          </select>
                                          {item.categorySource ===
                                            'suggested' && (
                                            <span className="inline-block rounded bg-slate-100 px-1.5 py-0.5 text-xs font-normal text-slate-500 dark:bg-slate-700 dark:text-slate-400">
                                              suggerita
                                            </span>
                                          )}
                                        </div>
                                      ) : (
                                        <span className="text-slate-600 dark:text-slate-400">
                                          {item.categoria}
                                        </span>
                                      )}
                                    </td>
                                  )}

                                  {missingFormColumns.showTer && (
                                    <td className="px-2.5 py-1.5 text-right">
                                      {item.needsTer ? (
                                        <div className="flex flex-col items-end gap-1">
                                          <div className="flex items-center justify-end gap-1.5">
                                            <input
                                              type="text"
                                              inputMode="decimal"
                                              value={manual.terStr ?? ''}
                                              onChange={(e) =>
                                                handleUpdateManualEnrichment(
                                                  item.rowIndex,
                                                  { terStr: e.target.value }
                                                )
                                              }
                                              placeholder="0,00"
                                              title={`TER tipico (${item.categoria}): ${TER_SUGGESTION_BY_CATEGORY[item.categoria]}`}
                                              aria-label={`TER percentuale per ${item.isin}`}
                                              aria-invalid={item.terInputInvalid}
                                              className={`w-20 rounded border bg-white px-2 py-1 text-right font-mono text-xs tabular-nums text-slate-900 placeholder:text-slate-400 focus:outline-none dark:bg-slate-700 dark:text-slate-100 dark:placeholder:text-slate-400 ${
                                                item.terInputInvalid
                                                  ? 'border-red-500 ring-1 ring-red-500/20 focus:border-red-500'
                                                  : 'border-slate-300 focus:border-slate-900 dark:border-slate-600 dark:focus:border-[#C4A55A]'
                                              }`}
                                            />
                                            <a
                                              href={getMorningstarSearchUrl(
                                                item.isin,
                                                item.nome
                                              )}
                                              target="_blank"
                                              rel="noopener noreferrer"
                                              title={`Cerca ${item.isin || item.nome} su Morningstar`}
                                              className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded border border-slate-200 bg-slate-50 px-1.5 py-1 text-[11px] font-medium text-blue-700 transition-colors hover:border-blue-300 hover:bg-blue-50 dark:border-slate-600 dark:bg-slate-700 dark:text-[#C4A55A] dark:hover:border-[#C4A55A]/60 dark:hover:bg-slate-600"
                                            >
                                              <span>Cerca su Morningstar</span>
                                              <ExternalLink
                                                className="h-3 w-3 shrink-0"
                                                aria-hidden="true"
                                              />
                                            </a>
                                          </div>
                                          {(manual.terStr ?? '').trim() ===
                                            '' && (
                                            <span className="text-[11px] text-slate-500 dark:text-slate-400">
                                              {
                                                TER_SUGGESTION_BY_CATEGORY[
                                                  item.categoria
                                                ]
                                              }
                                            </span>
                                          )}
                                        </div>
                                      ) : (
                                        <span className="font-mono text-slate-600 dark:text-slate-400">
                                          {formatItalianDecimal(item.costoTer)}%
                                        </span>
                                      )}
                                    </td>
                                  )}
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>

                      {enrichmentValidation.hasInvalidTer && (
                        <p
                          role="alert"
                          className="text-xs font-medium text-red-600 dark:text-red-400"
                        >
                          Il TER deve essere un valore numerico maggiore o
                          uguale a 0 (oppure lasciato vuoto per usare 0%).
                        </p>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* PASSO 5: Anteprima e riconciliazione posizioni */}
          {step === 5 && (
            <div className="space-y-4">
              {/* Contatori + Azioni bulk sopra la tabella */}
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 dark:border-slate-700 dark:bg-slate-900/50">
                <div className="flex flex-wrap items-center gap-2 text-sm text-slate-700 dark:text-slate-300">
                  <span className="inline-flex items-center gap-1">
                    <span aria-hidden="true">🟢</span>
                    <strong className="font-semibold text-green-800 dark:text-green-400">
                      {summaryCounts.nuove}
                    </strong>{' '}
                    {summaryCounts.nuove === 1 ? 'nuova' : 'nuove'}
                  </span>
                  <span className="text-slate-300 dark:text-slate-600">·</span>
                  <span className="inline-flex items-center gap-1">
                    <span aria-hidden="true">🟡</span>
                    <strong className="font-semibold text-slate-700 dark:text-slate-200">
                      {summaryCounts.duplicati}
                    </strong>{' '}
                    {summaryCounts.duplicati === 1 ? 'duplicato' : 'duplicati'}
                  </span>
                  {summaryCounts.prezzoDiverso > 0 && (
                    <>
                      <span className="text-slate-300 dark:text-slate-600">·</span>
                      <span className="inline-flex items-center gap-1">
                        <span aria-hidden="true">🟡</span>
                        <strong className="font-semibold text-amber-800 dark:text-amber-400">
                          {summaryCounts.prezzoDiverso}
                        </strong>{' '}
                        solo prezzo diverso
                      </span>
                    </>
                  )}
                  <span className="text-slate-300 dark:text-slate-600">·</span>
                  <span className="inline-flex items-center gap-1">
                    <span aria-hidden="true">🔴</span>
                    <strong className="font-semibold text-red-700 dark:text-red-400">
                      {summaryCounts.conflitti}
                    </strong>{' '}
                    {summaryCounts.conflitti === 1 ? 'conflitto' : 'conflitti'}
                  </span>
                  {summaryCounts.errori > 0 && (
                    <>
                      <span className="text-slate-300 dark:text-slate-600">·</span>
                      <span className="inline-flex items-center gap-1 text-xs text-red-600 dark:text-red-400">
                        <strong className="font-semibold">
                          {summaryCounts.errori}
                        </strong>{' '}
                        con errori
                      </span>
                    </>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {summaryCounts.nuove > 0 && (
                    <button
                      type="button"
                      onClick={handleSelectAllNew}
                      className="cursor-pointer rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 transition-colors hover:border-slate-400 hover:bg-slate-100 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-200 dark:hover:border-slate-500 dark:hover:bg-slate-600"
                    >
                      Seleziona tutte le nuove
                    </button>
                  )}
                  {summaryCounts.duplicati > 0 && (
                    <button
                      type="button"
                      onClick={handleDeselectAllDuplicates}
                      className="cursor-pointer rounded-md px-2.5 py-1 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-200 dark:text-slate-300 dark:hover:bg-slate-700"
                    >
                      Deseleziona tutti i duplicati
                    </button>
                  )}
                </div>
              </div>

              {parsedPositions.length === 0 ? (
                <div className="rounded-lg border border-dashed border-slate-200 bg-slate-50 px-6 py-8 text-center text-sm text-slate-600 dark:border-slate-700 dark:bg-slate-900/40 dark:text-slate-400">
                  Nessuna posizione trovata con la mappatura selezionata.
                </div>
              ) : (
                <div className="max-h-[420px] overflow-auto rounded-lg border border-slate-200 dark:border-slate-700">
                  <table className="w-full min-w-[780px] border-collapse text-left text-xs">
                    <thead className="sticky top-0 z-10 bg-slate-50 dark:bg-slate-700">
                      <tr className="border-b border-slate-200 font-semibold text-slate-600 dark:border-slate-600 dark:text-slate-300">
                        <th className="w-10 px-2.5 py-2.5 text-center">
                          <span className="sr-only">Seleziona</span>
                        </th>
                        <th className="px-2.5 py-2.5">Stato</th>
                        <th className="px-2.5 py-2.5">ISIN</th>
                        <th className="px-2.5 py-2.5">Nome</th>
                        <th className="px-2.5 py-2.5">Categoria</th>
                        <th className="px-2.5 py-2.5 text-right">Quantità</th>
                        <th className="px-2.5 py-2.5 text-right">PMC</th>
                        <th className="px-2.5 py-2.5 text-right">
                          Prezzo attuale
                        </th>
                        <th className="px-2.5 py-2.5 text-right">Costo/TER</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-700">
                      {parsedPositions.map((item) => {
                        const action = getRowAction(item);
                        const hasMovimenti =
                          (item.existingMatch?.movimentiCount ?? 0) > 0;
                        const canUpdateExisting =
                          item.existingMatch !== null && !hasMovimenti;

                        return (
                          <React.Fragment key={item.rowIndex}>
                            <tr
                              className={`align-top ${
                                item.status === 'conflitto'
                                  ? 'bg-red-50/30 dark:bg-red-950/20'
                                  : item.status === 'prezzo_diverso'
                                    ? action === 'update_price'
                                      ? 'bg-amber-50/30 dark:bg-amber-950/20'
                                      : 'bg-slate-50/40 text-slate-500 dark:bg-slate-900/40 dark:text-slate-400'
                                    : item.status === 'duplicata' &&
                                        action === 'skip'
                                      ? 'bg-slate-50/40 text-slate-500 dark:bg-slate-900/40 dark:text-slate-400'
                                      : ''
                              }`}
                            >
                              <td className="px-2.5 py-2 text-center">
                                {item.status === 'nuova' && (
                                  <input
                                    type="checkbox"
                                    checked={action === 'import'}
                                    onChange={(e) =>
                                      setRowAction(
                                        item.rowIndex,
                                        e.target.checked ? 'import' : 'skip'
                                      )
                                    }
                                    aria-label={`Includi nuova posizione ${item.isin}`}
                                    className="h-4 w-4 cursor-pointer accent-blue-600 dark:accent-[#C4A55A]"
                                  />
                                )}
                                {item.status === 'duplicata' && (
                                  <input
                                    type="checkbox"
                                    checked={action === 'separate'}
                                    onChange={(e) =>
                                      setRowAction(
                                        item.rowIndex,
                                        e.target.checked ? 'separate' : 'skip'
                                      )
                                    }
                                    aria-label={`Importa comunque come riga separata ${item.isin}`}
                                    title="Spunta per importare comunque come riga separata"
                                    className="h-4 w-4 cursor-pointer accent-blue-600 dark:accent-[#C4A55A]"
                                  />
                                )}
                                {(item.status === 'conflitto' ||
                                  item.status === 'prezzo_diverso') && (
                                  <span
                                    aria-hidden="true"
                                    className="text-slate-400 dark:text-slate-500"
                                  >
                                    —
                                  </span>
                                )}
                                {item.status === 'error' && (
                                  <span aria-hidden="true">⚠️</span>
                                )}
                              </td>

                              <td className="whitespace-nowrap px-2.5 py-2">
                                <div className="flex flex-col items-start gap-1">
                                  {item.status === 'nuova' && (
                                    <span className="inline-flex items-center gap-1 rounded bg-green-100 px-2 py-0.5 font-medium text-green-800 dark:bg-emerald-950/60 dark:text-green-400">
                                      <span aria-hidden="true">🟢</span>
                                      <span>Nuova</span>
                                    </span>
                                  )}
                                  {item.status === 'duplicata' && (
                                    <span className="inline-flex items-center gap-1 rounded bg-slate-100 px-2 py-0.5 font-medium text-slate-600 dark:bg-slate-700 dark:text-slate-300">
                                      <span aria-hidden="true">🟡</span>
                                      <span>Duplicata</span>
                                    </span>
                                  )}
                                  {item.status === 'prezzo_diverso' && (
                                    <span className="inline-flex items-center gap-1 rounded bg-amber-100 px-2 py-0.5 font-medium text-amber-900 dark:bg-amber-950/60 dark:text-amber-300">
                                      <span aria-hidden="true">🟡</span>
                                      <span>Solo prezzo diverso</span>
                                    </span>
                                  )}
                                  {item.status === 'conflitto' && (
                                    <span className="inline-flex items-center gap-1 rounded bg-red-100 px-2 py-0.5 font-medium text-red-800 dark:bg-red-950/60 dark:text-red-300">
                                      <span aria-hidden="true">🔴</span>
                                      <span>Conflitto</span>
                                    </span>
                                  )}
                                  {item.status === 'error' && (
                                    <span className="inline-flex items-center gap-1 rounded bg-red-100 px-2 py-0.5 font-medium text-red-800 dark:bg-red-950/60 dark:text-red-300">
                                      <span aria-hidden="true">⚠️</span>
                                      <span>Errore</span>
                                    </span>
                                  )}
                                  {item.status !== 'error' &&
                                    item.validationStatus === 'incoherent' && (
                                      <span
                                        title={
                                          item.validationTooltip ?? undefined
                                        }
                                        className="inline-flex items-center gap-1 rounded bg-amber-100 px-2 py-0.5 text-[11px] font-medium text-amber-900 dark:bg-amber-950/60 dark:text-amber-300"
                                      >
                                        <span aria-hidden="true">⚠️</span>
                                        <span>Incoerente</span>
                                      </span>
                                    )}
                                </div>
                              </td>

                              <td className="px-2.5 py-2">
                                <div
                                  className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 font-mono ${
                                    !item.isinValid
                                      ? 'border border-red-400 bg-red-50 text-red-700 dark:border-red-500/70 dark:bg-red-950/40 dark:text-red-300'
                                      : 'text-slate-900 dark:text-slate-100'
                                  }`}
                                >
                                  {!item.isinValid && (
                                    <span aria-hidden="true">⚠️</span>
                                  )}
                                  <span>{item.isin || '—'}</span>
                                </div>
                              </td>

                              <td className="max-w-[180px] truncate px-2.5 py-2 text-slate-800 dark:text-slate-200">
                                {item.nome}
                              </td>

                              <td className="px-2.5 py-2 text-slate-700 dark:text-slate-300">
                                {item.categoria}
                              </td>

                              <td className="px-2.5 py-2 text-right font-mono tabular-nums">
                                <span
                                  className={
                                    !item.quantitaValid
                                      ? 'inline-block rounded border border-red-400 bg-red-50 px-1.5 py-0.5 text-red-700 dark:border-red-500/70 dark:bg-red-950/40 dark:text-red-300'
                                      : 'text-slate-800 dark:text-slate-200'
                                  }
                                >
                                  {item.quantita !== null
                                    ? formatItalianDecimal(item.quantita)
                                    : '—'}
                                </span>
                              </td>

                              <td className="px-2.5 py-2 text-right font-mono tabular-nums">
                                <span
                                  className={
                                    !item.pmcValid
                                      ? 'inline-block rounded border border-red-400 bg-red-50 px-1.5 py-0.5 text-red-700 dark:border-red-500/70 dark:bg-red-950/40 dark:text-red-300'
                                      : 'text-slate-800 dark:text-slate-200'
                                  }
                                >
                                  {item.pmc !== null
                                    ? isBondPercentageRow(
                                        item.categoria,
                                        item.nome
                                      )
                                      ? `${formatItalianDecimal(item.pmc)}%`
                                      : formatEuro(item.pmc)
                                    : '—'}
                                </span>
                              </td>

                              <td className="px-2.5 py-2 text-right font-mono tabular-nums text-slate-800 dark:text-slate-200">
                                {item.prezzoAttuale !== null
                                  ? isBondPercentageRow(
                                      item.categoria,
                                      item.nome
                                    )
                                    ? `${formatItalianDecimal(item.prezzoAttuale)}%`
                                    : formatEuro(item.prezzoAttuale)
                                  : '—'}
                              </td>

                              <td className="px-2.5 py-2 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                                <div className="flex flex-col items-end gap-0.5">
                                  <span>
                                    {formatItalianDecimal(item.costoTer)}%
                                  </span>
                                  {item.status !== 'error' &&
                                    !item.terProvided && (
                                      <span className="rounded bg-amber-100 px-1.5 py-0.5 font-sans text-[10px] font-medium text-amber-900 dark:bg-amber-950/60 dark:text-amber-300">
                                        TER da completare
                                      </span>
                                    )}
                                </div>
                              </td>
                            </tr>

                            {/* Sotto-riga riconciliazione per righe con solo prezzo diverso 🟡 */}
                            {item.status === 'prezzo_diverso' &&
                              item.existingMatch && (() => {
                                const isBondPctRow = isBondPercentageRow(
                                  item.categoria,
                                  item.nome
                                );
                                const nextPrice =
                                  isBondPctRow &&
                                  item.valoreFile !== null &&
                                  item.valoreFile > 0 &&
                                  item.quantita !== null &&
                                  item.quantita > 0
                                    ? (item.valoreFile / item.quantita) * 100
                                    : (item.prezzoAttuale ??
                                      item.existingMatch.prezzoAttuale);
                                const oldPrice =
                                  item.existingMatch.prezzoAttuale;
                                const diff = nextPrice - oldPrice;
                                const diffPct =
                                  oldPrice > 0 ? (diff / oldPrice) * 100 : null;

                                return (
                                  <tr className="!border-t-0 bg-amber-50/40 dark:bg-amber-950/20">
                                    <td colSpan={9} className="px-3 pb-3 pt-0">
                                      <div className="space-y-2.5 rounded-lg border border-amber-200 bg-white p-3 dark:border-amber-700/50 dark:bg-slate-800">
                                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-700 dark:text-slate-300">
                                          <span>
                                            Prezzo attuale nel portafoglio:{' '}
                                            <strong className="font-mono text-slate-900 dark:text-slate-100">
                                              {isBondPctRow
                                                ? `${formatItalianDecimal(oldPrice)}%`
                                                : formatEuro(oldPrice)}
                                            </strong>
                                          </span>
                                          <span aria-hidden="true">→</span>
                                          <span>
                                            Nuovo prezzo dal file:{' '}
                                            <strong className="font-mono text-blue-800 dark:text-[#C4A55A]">
                                              {isBondPctRow
                                                ? `${formatItalianDecimal(nextPrice)}%`
                                                : formatEuro(nextPrice)}
                                            </strong>
                                          </span>
                                          <span
                                            className={`font-mono font-semibold ${
                                              diff > 0
                                                ? 'text-emerald-700 dark:text-green-400'
                                                : diff < 0
                                                  ? 'text-red-700 dark:text-red-400'
                                                  : 'text-slate-500 dark:text-slate-400'
                                            }`}
                                          >
                                            (
                                            {isBondPctRow
                                              ? `${diff > 0 ? '+' : diff < 0 ? '-' : ''}${formatItalianDecimal(Math.abs(diff))}`
                                              : `${diff > 0 ? '+' : ''}${formatEuro(diff)}`}
                                            {diffPct !== null
                                              ? ` / ${diffPct > 0 ? '+' : diffPct < 0 ? '-' : ''}${formatItalianDecimal(Math.abs(diffPct))}%`
                                              : ''}
                                            )
                                          </span>
                                        </div>

                                        <div className="space-y-1.5">
                                          <label
                                            className={`flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-xs transition-colors ${
                                              action === 'update_price'
                                                ? 'border-blue-600 bg-blue-50/60 text-slate-900 dark:border-[#C4A55A] dark:bg-[#C4A55A]/15 dark:text-slate-100'
                                                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700/60'
                                            }`}
                                          >
                                            <input
                                              type="radio"
                                              name={`price-only-action-${item.rowIndex}`}
                                              value="update_price"
                                              checked={
                                                action === 'update_price'
                                              }
                                              onChange={() =>
                                                setRowAction(
                                                  item.rowIndex,
                                                  'update_price'
                                                )
                                              }
                                              className="h-4 w-4 shrink-0 accent-blue-600 dark:accent-[#C4A55A]"
                                            />
                                            <span>
                                              <strong className="font-semibold">
                                                Aggiorna solo il prezzo
                                              </strong>{' '}
                                              <span className="text-slate-500 dark:text-slate-400">
                                                (quantità, PMC, TER e movimenti
                                                restano invariati)
                                              </span>
                                            </span>
                                          </label>

                                          <label
                                            className={`flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-xs transition-colors ${
                                              action === 'skip'
                                                ? 'border-slate-500 bg-slate-100/70 text-slate-900 dark:border-slate-500 dark:bg-slate-700 dark:text-slate-100'
                                                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700/60'
                                            }`}
                                          >
                                            <input
                                              type="radio"
                                              name={`price-only-action-${item.rowIndex}`}
                                              value="skip"
                                              checked={action === 'skip'}
                                              onChange={() =>
                                                setRowAction(
                                                  item.rowIndex,
                                                  'skip'
                                                )
                                              }
                                              className="h-4 w-4 shrink-0 accent-blue-600 dark:accent-[#C4A55A]"
                                            />
                                            <span>
                                              <strong className="font-semibold">
                                                Non importare
                                              </strong>{' '}
                                              <span className="text-slate-500 dark:text-slate-400">
                                                (salta questa riga)
                                              </span>
                                            </span>
                                          </label>
                                        </div>
                                      </div>
                                    </td>
                                  </tr>
                                );
                              })()}

                            {/* Sotto-riga riconciliazione per righe in conflitto 🔴 */}
                            {item.status === 'conflitto' && (
                              <tr className="!border-t-0 bg-red-50/40 dark:bg-red-950/20">
                                <td colSpan={9} className="px-3 pb-3 pt-0">
                                  <div className="space-y-2.5 rounded-lg border border-red-200 bg-white p-3 dark:border-red-800/50 dark:bg-slate-800">
                                    {/* Confronto valori importati vs esistenti */}
                                    {item.existingMatch ? (
                                      <div className="grid grid-cols-1 gap-2 text-xs sm:grid-cols-2">
                                        <div className="rounded border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-700 dark:bg-slate-900/50">
                                          <p className="font-semibold text-slate-700 dark:text-slate-300">
                                            Valori esistenti nel portafoglio (
                                            {item.existingMatch.nome.trim() ||
                                              item.existingMatch.isin}
                                            )
                                          </p>
                                          <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 font-mono text-slate-600 dark:text-slate-400">
                                            <span>
                                              Q.tà:{' '}
                                              <strong className="text-slate-900 dark:text-slate-100">
                                                {formatItalianDecimal(
                                                  item.existingMatch.quantita
                                                )}
                                              </strong>
                                            </span>
                                            <span>
                                              PMC:{' '}
                                              <strong className="text-slate-900 dark:text-slate-100">
                                                {formatEuro(
                                                  item.existingMatch.pmc
                                                )}
                                              </strong>
                                            </span>
                                            <span>
                                              Prezzo:{' '}
                                              <strong className="text-slate-900 dark:text-slate-100">
                                                {formatEuro(
                                                  item.existingMatch
                                                    .prezzoAttuale
                                                )}
                                              </strong>
                                            </span>
                                            <span>
                                              TER:{' '}
                                              <strong className="text-slate-900 dark:text-slate-100">
                                                {formatItalianDecimal(
                                                  item.existingMatch
                                                    .costoAnnuoPct
                                                )}
                                                %
                                              </strong>
                                            </span>
                                          </div>
                                        </div>

                                        <div className="rounded border border-blue-200 bg-blue-50/50 px-3 py-2 dark:border-[#C4A55A]/40 dark:bg-[#C4A55A]/10">
                                          <p className="font-semibold text-blue-900 dark:text-[#C4A55A]">
                                            Valori importati dal file
                                          </p>
                                          <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 font-mono text-blue-900 dark:text-slate-200">
                                            <span>
                                              Q.tà:{' '}
                                              <strong>
                                                {item.quantita !== null
                                                  ? formatItalianDecimal(
                                                      item.quantita
                                                    )
                                                  : '—'}
                                              </strong>
                                            </span>
                                            <span>
                                              PMC:{' '}
                                              <strong>
                                                {item.pmc !== null
                                                  ? formatEuro(item.pmc)
                                                  : '—'}
                                              </strong>
                                            </span>
                                            <span>
                                              Prezzo:{' '}
                                              <strong>
                                                {item.prezzoAttuale !== null
                                                  ? formatEuro(
                                                      item.prezzoAttuale
                                                    )
                                                  : '—'}
                                              </strong>
                                            </span>
                                            <span>
                                              TER:{' '}
                                              <strong>
                                                {formatItalianDecimal(
                                                  item.costoTer
                                                )}
                                                %
                                              </strong>
                                            </span>
                                          </div>
                                        </div>
                                      </div>
                                    ) : (
                                      <p className="text-xs text-slate-600 dark:text-slate-400">
                                        ISIN ripetuto più volte nello stesso
                                        file con quantità o PMC diversi.
                                      </p>
                                    )}

                                    {/* Avviso movimenti registrati / vendite / dati incoerenti */}
                                    {hasMovimenti &&
                                      item.existingMatch &&
                                      item.integrativeMovement && (
                                        <>
                                          {item.integrativeMovement.status ===
                                          'sale' ? (
                                            <div className="flex items-start gap-2 rounded border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-900 dark:border-amber-700/60 dark:bg-amber-950/40 dark:text-amber-300">
                                              <span
                                                aria-hidden="true"
                                                className="shrink-0"
                                              >
                                                ⚠️
                                              </span>
                                              <span>
                                                Il file ha{' '}
                                                <strong>
                                                  {formatItalianDecimal(
                                                    Math.abs(
                                                      item.integrativeMovement
                                                        .differenzaQuantita
                                                    )
                                                  )}
                                                </strong>{' '}
                                                quote in meno. Le vendite non
                                                sono ancora supportate (Fase
                                                2.6). Registra la vendita
                                                manualmente, oppure scegli
                                                &apos;Non importare&apos;.
                                              </span>
                                            </div>
                                          ) : item.integrativeMovement
                                              .status === 'incoherent' ? (
                                            <div className="flex items-start gap-2 rounded border border-red-300 bg-red-50 px-3 py-2 text-xs text-red-900 dark:border-red-800/60 dark:bg-red-950/40 dark:text-red-300">
                                              <span
                                                aria-hidden="true"
                                                className="shrink-0"
                                              >
                                                ⚠️
                                              </span>
                                              <span>
                                                Dati incoerenti nel file:
                                                impossibile calcolare il prezzo
                                                implicito.
                                              </span>
                                            </div>
                                          ) : (
                                            <div className="flex items-start gap-2 rounded border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-900 dark:border-amber-700/60 dark:bg-amber-950/40 dark:text-amber-300">
                                              <span
                                                aria-hidden="true"
                                                className="shrink-0"
                                              >
                                                ⚠️
                                              </span>
                                              <span>
                                                Questa posizione ha{' '}
                                                <strong>
                                                  {
                                                    item.existingMatch
                                                      .movimentiCount
                                                  }{' '}
                                                  {item.existingMatch
                                                    .movimentiCount === 1
                                                    ? 'movimento registrato'
                                                    : 'movimenti registrati'}
                                                </strong>
                                                .
                                                {item.integrativeMovement
                                                  .status === 'available'
                                                  ? ' Puoi aggiornare il PAC aggiungendo il movimento integrativo qui sotto.'
                                                  : ' Per aggiornare quantità e PMC, gestisci i movimenti dalla riga.'}
                                              </span>
                                            </div>
                                          )}
                                        </>
                                      )}

                                    {/* Scelta radio per la riga in conflitto */}
                                    <div className="space-y-2 pt-0.5">
                                      {/* Opzione movimento integrativo (PRIMA per righe con movimenti) */}
                                      {hasMovimenti &&
                                        item.existingMatch &&
                                        item.integrativeMovement && (() => {
                                          const info = item.integrativeMovement;
                                          const canAddIntegrative =
                                            info.status === 'available';
                                          const currentDate =
                                            integrativeDateByRow[
                                              item.rowIndex
                                            ] ?? getTodayIsoDate();
                                          const disabledTooltip =
                                            info.status === 'sale'
                                              ? 'Le vendite non sono supportate in Fase 2.6. Registra la vendita manualmente.'
                                              : info.status === 'incoherent'
                                                ? 'Dati incoerenti nel file: impossibile calcolare il prezzo implicito'
                                                : info.status === 'zero'
                                                  ? 'La quantità nel file coincide con quella dei movimenti registrati.'
                                                  : undefined;

                                          return (
                                            <div
                                              title={disabledTooltip}
                                              onClick={() => {
                                                if (canAddIntegrative) {
                                                  setRowAction(
                                                    item.rowIndex,
                                                    'integrative'
                                                  );
                                                }
                                              }}
                                              className={`block rounded-lg border px-3 py-2.5 transition-colors ${
                                                !canAddIntegrative
                                                  ? 'cursor-not-allowed border-slate-200 bg-slate-100 text-slate-400 opacity-60 dark:border-slate-700 dark:bg-slate-900/60 dark:text-slate-500'
                                                  : action === 'integrative'
                                                    ? 'cursor-pointer border-blue-600 bg-blue-50/60 text-slate-900 dark:border-[#C4A55A] dark:bg-[#C4A55A]/15 dark:text-slate-100'
                                                    : 'cursor-pointer border-slate-200 bg-white text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700/60'
                                              }`}
                                            >
                                              <div className="flex flex-wrap items-center gap-2">
                                                <input
                                                  type="radio"
                                                  name={`conflict-action-${item.rowIndex}`}
                                                  value="integrative"
                                                  disabled={!canAddIntegrative}
                                                  checked={
                                                    action === 'integrative'
                                                  }
                                                  onChange={() =>
                                                    setRowAction(
                                                      item.rowIndex,
                                                      'integrative'
                                                    )
                                                  }
                                                  className="h-4 w-4 shrink-0 accent-blue-600 disabled:cursor-not-allowed dark:accent-[#C4A55A]"
                                                />
                                                {canAddIntegrative ? (
                                                  <>
                                                    <span className="text-sm font-medium">
                                                      Aggiungi movimento
                                                      integrativo di{' '}
                                                      <span className="font-mono">
                                                        {formatItalianDecimal(
                                                          info.differenzaQuantita
                                                        )}
                                                      </span>{' '}
                                                      quote a{' '}
                                                      <span className="font-mono">
                                                        {formatEuro(
                                                          info.prezzoImplicito
                                                        )}
                                                      </span>
                                                    </span>
                                                    <span
                                                      className="inline-flex items-center gap-1.5 text-xs font-normal text-slate-600 dark:text-slate-400"
                                                      onClick={(e) =>
                                                        e.stopPropagation()
                                                      }
                                                    >
                                                      <span>(data:</span>
                                                      <input
                                                        type="date"
                                                        value={currentDate}
                                                        onChange={(e) => {
                                                          const nextDate =
                                                            e.target.value;
                                                          setIntegrativeDateByRow(
                                                            (prev) => ({
                                                              ...prev,
                                                              [item.rowIndex]:
                                                                nextDate,
                                                            })
                                                          );
                                                          setRowAction(
                                                            item.rowIndex,
                                                            'integrative'
                                                          );
                                                        }}
                                                        aria-label={`Data movimento integrativo per ${item.isin}`}
                                                        className="rounded border border-slate-300 bg-white px-2 py-0.5 text-xs text-slate-800 focus:border-blue-600 focus:outline-none dark:border-slate-600 dark:bg-slate-700 dark:text-slate-100 dark:focus:border-[#C4A55A]"
                                                      />
                                                      <span>)</span>
                                                    </span>
                                                  </>
                                                ) : (
                                                  <span className="text-sm font-medium">
                                                    Aggiungi movimento
                                                    integrativo
                                                  </span>
                                                )}
                                              </div>
                                              <p className="ml-6 mt-1 text-xs text-slate-500 dark:text-slate-400">
                                                {canAddIntegrative
                                                  ? `Il file ha ${formatItalianDecimal(
                                                      info.differenzaQuantita
                                                    )} quote in più. Verrà aggiunto un acquisto di ${formatItalianDecimal(
                                                      info.differenzaQuantita
                                                    )} quote a ${formatEuro(
                                                      info.prezzoImplicito
                                                    )} (calcolato da differenza quantità/investito). La quantità e il PMC della riga si aggiorneranno automaticamente. Puoi modificare la data prima di confermare.`
                                                  : info.status === 'sale'
                                                    ? `Il file ha ${formatItalianDecimal(
                                                        Math.abs(
                                                          info.differenzaQuantita
                                                        )
                                                      )} quote in meno. Le vendite non sono supportate in Fase 2.6. Registra la vendita manualmente.`
                                                    : info.status ===
                                                        'incoherent'
                                                      ? 'Dati incoerenti nel file: impossibile calcolare il prezzo implicito.'
                                                      : 'La quantità del file coincide con quella dei movimenti registrati.'}
                                              </p>
                                            </div>
                                          );
                                        })()}

                                      <label
                                        title={
                                          !canUpdateExisting
                                            ? hasMovimenti
                                              ? 'Non disponibile: quantità e PMC sono calcolati dai movimenti registrati'
                                              : 'Non disponibile per ISIN duplicato solo nel file'
                                            : undefined
                                        }
                                        className={`block rounded-lg border px-3 py-2.5 transition-colors ${
                                          !canUpdateExisting
                                            ? 'cursor-not-allowed border-slate-200 bg-slate-100 text-slate-400 opacity-60 dark:border-slate-700 dark:bg-slate-900/60 dark:text-slate-500'
                                            : action === 'update'
                                              ? 'cursor-pointer border-blue-600 bg-blue-50/60 text-slate-900 dark:border-[#C4A55A] dark:bg-[#C4A55A]/15 dark:text-slate-100'
                                              : 'cursor-pointer border-slate-200 bg-white text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700/60'
                                        }`}
                                      >
                                        <div className="flex items-center gap-2">
                                          <input
                                            type="radio"
                                            name={`conflict-action-${item.rowIndex}`}
                                            value="update"
                                            disabled={!canUpdateExisting}
                                            checked={action === 'update'}
                                            onChange={() =>
                                              setRowAction(
                                                item.rowIndex,
                                                'update'
                                              )
                                            }
                                            className="h-4 w-4 shrink-0 accent-blue-600 disabled:cursor-not-allowed dark:accent-[#C4A55A]"
                                          />
                                          <span className="text-sm font-medium">
                                            Sostituisci i dati della posizione
                                            esistente
                                          </span>
                                        </div>
                                        <p className="ml-6 mt-1 text-xs text-slate-500 dark:text-slate-400">
                                          Quantità, PMC, prezzo e TER vengono
                                          sovrascritti con i valori importati. I
                                          movimenti registrati NON vengono
                                          toccati.
                                        </p>
                                      </label>

                                      <label
                                        className={`block cursor-pointer rounded-lg border px-3 py-2.5 transition-colors ${
                                          action === 'separate'
                                            ? 'border-blue-600 bg-blue-50/60 text-slate-900 dark:border-[#C4A55A] dark:bg-[#C4A55A]/15 dark:text-slate-100'
                                            : 'border-slate-200 bg-white text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700/60'
                                        }`}
                                      >
                                        <div className="flex items-center gap-2">
                                          <input
                                            type="radio"
                                            name={`conflict-action-${item.rowIndex}`}
                                            value="separate"
                                            checked={action === 'separate'}
                                            onChange={() =>
                                              setRowAction(
                                                item.rowIndex,
                                                'separate'
                                              )
                                            }
                                            className="h-4 w-4 shrink-0 accent-blue-600 dark:accent-[#C4A55A]"
                                          />
                                          <span className="text-sm font-medium">
                                            Aggiungi come nuova riga separata
                                          </span>
                                        </div>
                                        <p className="ml-6 mt-1 text-xs text-slate-500 dark:text-slate-400">
                                          Viene creata una seconda riga in
                                          tabella con lo stesso ISIN,
                                          contrassegnata come duplicato. I
                                          totali sommano entrambe le righe.
                                        </p>
                                      </label>

                                      <label
                                        className={`block cursor-pointer rounded-lg border px-3 py-2.5 transition-colors ${
                                          action === 'skip'
                                            ? 'border-slate-700 bg-slate-100/80 text-slate-900 dark:border-slate-500 dark:bg-slate-700 dark:text-slate-100'
                                            : 'border-slate-200 bg-white text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700/60'
                                        }`}
                                      >
                                        <div className="flex items-center gap-2">
                                          <input
                                            type="radio"
                                            name={`conflict-action-${item.rowIndex}`}
                                            value="skip"
                                            checked={action === 'skip'}
                                            onChange={() =>
                                              setRowAction(
                                                item.rowIndex,
                                                'skip'
                                              )
                                            }
                                            className="h-4 w-4 shrink-0 accent-slate-700 dark:accent-[#C4A55A]"
                                          />
                                          <span className="text-sm font-medium">
                                            Non importare (mantieni i dati
                                            attuali)
                                          </span>
                                        </div>
                                        <p className="ml-6 mt-1 text-xs text-slate-500 dark:text-slate-400">
                                          La riga esistente resta invariata.
                                          Questa posizione del file viene
                                          ignorata.
                                        </p>
                                      </label>
                                    </div>
                                  </div>
                                </td>
                              </tr>
                            )}
                          </React.Fragment>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}

              {/* Riepilogo dinamico sotto la tabella */}
              <div className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-xs leading-relaxed text-slate-700 dark:border-slate-700 dark:bg-slate-900/50 dark:text-slate-300">
                Verranno importate{' '}
                <strong className="font-semibold text-emerald-700 dark:text-green-400">
                  {summaryCounts.willImportNew}
                </strong>{' '}
                {summaryCounts.willImportNew === 1
                  ? 'nuova posizione'
                  : 'nuove posizioni'}
                , aggiornate{' '}
                <strong className="font-semibold text-blue-700 dark:text-[#C4A55A]">
                  {summaryCounts.willUpdate}
                </strong>{' '}
                {summaryCounts.willUpdate === 1
                  ? 'posizione esistente'
                  : 'posizioni esistenti'}
                {summaryCounts.willUpdatePrice > 0 && (
                  <>
                    , aggiornato solo il prezzo di{' '}
                    <strong className="font-semibold text-amber-800 dark:text-amber-400">
                      {summaryCounts.willUpdatePrice}
                    </strong>{' '}
                    {summaryCounts.willUpdatePrice === 1
                      ? 'posizione'
                      : 'posizioni'}
                  </>
                )}
                {summaryCounts.willAddIntegrative > 0 && (
                  <>
                    , aggiunti{' '}
                    <strong className="font-semibold text-indigo-700 dark:text-indigo-400">
                      {summaryCounts.willAddIntegrative}
                    </strong>{' '}
                    {summaryCounts.willAddIntegrative === 1
                      ? 'movimento integrativo'
                      : 'movimenti integrativi'}
                  </>
                )}
                , saltate{' '}
                <strong className="font-semibold text-slate-800 dark:text-slate-100">
                  {summaryCounts.willSkipDuplicates}
                </strong>{' '}
                {summaryCounts.willSkipDuplicates === 1
                  ? 'duplicato'
                  : 'duplicati'}{' '}
                e{' '}
                <strong className="font-semibold text-slate-800 dark:text-slate-100">
                  {summaryCounts.willSkipConflicts}
                </strong>{' '}
                {summaryCounts.willSkipConflicts === 1
                  ? 'conflitto'
                  : 'conflitti'}{' '}
                (in base alle tue scelte).
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between gap-2 border-t border-slate-200 bg-slate-50/70 px-6 py-4 dark:border-slate-700 dark:bg-slate-900/50">
          <div>
            {step > 1 && (
              <button
                type="button"
                onClick={() => setStep((prev) => (prev - 1) as WizardStep)}
                className="inline-flex min-h-[40px] shrink-0 cursor-pointer items-center justify-center whitespace-nowrap rounded-lg px-3 py-2 text-sm text-slate-600 transition-all duration-150 hover:bg-slate-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900 dark:text-slate-300 dark:hover:bg-slate-700 dark:focus-visible:outline-[#C4A55A]"
              >
                Indietro
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            {step === 1 && (
              <>
                <button
                  type="button"
                  onClick={onCancel}
                  className="inline-flex min-h-[40px] shrink-0 cursor-pointer items-center justify-center whitespace-nowrap rounded-lg px-3 py-2 text-sm text-slate-600 transition-all duration-150 hover:bg-slate-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900 dark:text-slate-300 dark:hover:bg-slate-700 dark:focus-visible:outline-[#C4A55A]"
                >
                  Annulla
                </button>
                <button
                  type="button"
                  disabled={!workbook || rawRows.length === 0}
                  onClick={() => setStep(2)}
                  className="inline-flex min-h-[40px] shrink-0 cursor-pointer items-center justify-center whitespace-nowrap rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white transition-all duration-150 hover:bg-blue-700 hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-blue-600 disabled:hover:shadow-none dark:bg-[#C4A55A] dark:text-slate-900 dark:hover:bg-[#D4A574] dark:focus-visible:outline-[#C4A55A] dark:disabled:hover:bg-[#C4A55A]"
                >
                  Avanti
                </button>
              </>
            )}

            {step === 2 && (
              <button
                type="button"
                disabled={
                  isMultiSectionMode
                    ? selectedSections.length === 0
                    : rawRows.length <= headerRowIndex + 1
                }
                onClick={handleProceedFromStep2}
                className="inline-flex min-h-[40px] shrink-0 cursor-pointer items-center justify-center whitespace-nowrap rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white transition-all duration-150 hover:bg-blue-700 hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-blue-600 disabled:hover:shadow-none dark:bg-[#C4A55A] dark:text-slate-900 dark:hover:bg-[#D4A574] dark:focus-visible:outline-[#C4A55A] dark:disabled:hover:bg-[#C4A55A]"
              >
                Avanti
              </button>
            )}

            {step === 3 && (
              <button
                type="button"
                disabled={!isMappingValid}
                onClick={() => {
                  setManualEnrichment({});
                  setRowActionOverrides({});
                  setIntegrativeDateByRow({});
                  setStep(4);
                }}
                className="inline-flex min-h-[40px] shrink-0 cursor-pointer items-center justify-center whitespace-nowrap rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white transition-all duration-150 hover:bg-blue-700 hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-blue-600 disabled:hover:shadow-none dark:bg-[#C4A55A] dark:text-slate-900 dark:hover:bg-[#D4A574] dark:focus-visible:outline-[#C4A55A] dark:disabled:hover:bg-[#C4A55A]"
              >
                Avanti
              </button>
            )}

            {step === 4 && (
              <button
                type="button"
                disabled={!enrichmentValidation.canProceed}
                onClick={() => {
                  setRowActionOverrides({});
                  setIntegrativeDateByRow({});
                  setStep(5);
                }}
                className="inline-flex min-h-[40px] shrink-0 cursor-pointer items-center justify-center whitespace-nowrap rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white transition-all duration-150 hover:bg-blue-700 hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-blue-600 disabled:hover:shadow-none dark:bg-[#C4A55A] dark:text-slate-900 dark:hover:bg-[#D4A574] dark:focus-visible:outline-[#C4A55A] dark:disabled:hover:bg-[#C4A55A]"
              >
                Avanti
              </button>
            )}

            {step === 5 &&
              (summaryCounts.totalActionable === 0 ? (
                <button
                  type="button"
                  onClick={onCancel}
                  className="inline-flex min-h-[40px] shrink-0 cursor-pointer items-center justify-center whitespace-nowrap rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-all duration-150 hover:border-slate-400 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-200 dark:hover:border-slate-500 dark:hover:bg-slate-600"
                >
                  Chiudi
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleConfirm}
                  className="inline-flex min-h-[40px] shrink-0 cursor-pointer items-center justify-center whitespace-nowrap rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white transition-all duration-150 hover:bg-blue-700 hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:bg-[#C4A55A] dark:text-slate-900 dark:hover:bg-[#D4A574] dark:focus-visible:outline-[#C4A55A]"
                >
                  Importa {summaryCounts.totalActionable}{' '}
                  {summaryCounts.totalActionable === 1
                    ? 'posizione'
                    : 'posizioni'}
                </button>
              ))}
          </div>
        </div>
      </div>
    </div>
  );
}
