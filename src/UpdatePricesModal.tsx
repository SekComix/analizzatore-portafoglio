import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as XLSX from 'xlsx';
import {
  AlertTriangle,
  ClipboardPaste,
  FileSpreadsheet,
  RefreshCw,
  Upload,
  X,
} from 'lucide-react';

export interface PriceUpdateExistingRow {
  id: string;
  isin: string;
  nome: string;
  categoria: string;
  prezzoAttuale: number;
}

export interface PriceUpdateItem {
  rowId: string;
  isin: string;
  newPrice: number;
}

export interface PriceUpdateResult {
  updates: PriceUpdateItem[];
  updatedCount: number;
  unchangedCount: number;
  notFoundCount: number;
  priceDate: string;
}

interface UpdatePricesModalProps {
  existingRows: PriceUpdateExistingRow[];
  formatEuro: (value: number) => string;
  formatItalianDecimal: (absValue: number) => string;
  onCancel: () => void;
  onConfirmUpdate: (result: PriceUpdateResult) => void;
}

type InputTab = 'paste' | 'file';

interface ParsedPriceEntry {
  isin: string;
  newPrice: number;
}

interface PreviewRow {
  key: string;
  isin: string;
  rowId: string | null;
  nome: string | null;
  isBond: boolean;
  oldPrice: number | null;
  newPrice: number;
  diffEuro: number | null;
  diffPct: number | null;
  status: 'update' | 'unchanged' | 'not_found';
}

interface DetectedColumnHeader {
  index: number;
  label: string;
  sample: string;
}

const getTodayIsoDate = (): string => {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

const formatItalianDateShort = (iso: string): string => {
  const match = iso.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return iso;
  return `${match[3]}/${match[2]}/${match[1]}`;
};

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

const isBondRow = (categoria: string, nome: string): boolean => {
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

/**
 * Parses numeric values using Italian-first decimal/thousand rules
 * (consistent with parseFlexibleNumber in ExcelImportModal).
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
      normalized = raw.replace(/\./g, '').replace(',', '.');
    } else {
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

  const isoMatch = str.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/);
  if (isoMatch) {
    return toValidIso(
      Number(isoMatch[1]),
      Number(isoMatch[2]),
      Number(isoMatch[3])
    );
  }

  const itMatch = str.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})/);
  if (itMatch) {
    let year = Number(itMatch[3]);
    if (year < 100) {
      year += year >= 70 ? 1900 : 2000;
    }
    return toValidIso(year, Number(itMatch[2]), Number(itMatch[1]));
  }

  return null;
};

const detectCsvDelimiter = (text: string): string => {
  const sampleLines = text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0)
    .slice(0, 10);

  let semicolons = 0;
  let tabs = 0;
  let commas = 0;
  for (const line of sampleLines) {
    semicolons += (line.match(/;/g) ?? []).length;
    tabs += (line.match(/\t/g) ?? []).length;
    commas += (line.match(/,/g) ?? []).length;
  }
  if (tabs >= semicolons && tabs > commas && tabs > 0) return '\t';
  return semicolons >= commas && semicolons > 0 ? ';' : ',';
};

const HEADER_KEYWORDS = [
  'isin',
  'codice',
  'prezzo',
  'price',
  'quotazione',
  'quota',
  'corso',
];

const detectPriceHeaderRow = (rows: unknown[][]): number => {
  const limit = Math.min(10, rows.length);
  for (let r = 0; r < limit; r += 1) {
    const row = rows[r] ?? [];
    const matched = new Set<string>();
    for (const cell of row) {
      const norm = normalizeText(cellToString(cell));
      if (!norm) continue;
      for (const kw of HEADER_KEYWORDS) {
        if (norm.includes(kw)) {
          matched.add(kw);
        }
      }
    }
    if (matched.size >= 2) return r;
  }
  return 0;
};

const autoDetectPriceColumns = (
  headers: DetectedColumnHeader[]
): { isinCol: string; priceCol: string; dateCol: string } => {
  const normHeaders = headers.map((h) => normalizeText(h.label));
  const used = new Set<number>();

  const findCol = (
    patterns: string[],
    forbidden?: (header: string) => boolean
  ): string => {
    // 1. Exact match
    for (const rawPattern of patterns) {
      const pattern = normalizeText(rawPattern);
      for (let i = 0; i < normHeaders.length; i += 1) {
        if (used.has(i)) continue;
        const h = normHeaders[i];
        if (forbidden && forbidden(h)) continue;
        if (h === pattern) return String(i);
      }
    }
    // 2. Partial match (shortest header wins)
    for (const rawPattern of patterns) {
      const pattern = normalizeText(rawPattern);
      const matches: number[] = [];
      for (let i = 0; i < normHeaders.length; i += 1) {
        if (used.has(i)) continue;
        const h = normHeaders[i];
        if (forbidden && forbidden(h)) continue;
        if (h.includes(pattern)) matches.push(i);
      }
      if (matches.length > 0) {
        matches.sort((a, b) => normHeaders[a].length - normHeaders[b].length);
        return String(matches[0]);
      }
    }
    return '';
  };

  const isinCol = findCol(['cod. isin', 'codice isin', 'isin', 'codice', 'code']);
  if (isinCol !== '') used.add(Number(isinCol));

  const isForbiddenPriceHeader = (h: string): boolean =>
    h.includes('valore attuale') ||
    h.includes('controvalore') ||
    h.includes('valore totale') ||
    h.includes('prezzo medio') ||
    h.includes('medio fiscale') ||
    h.includes('prezzo fiscale') ||
    h.includes('carico') ||
    h.includes('data');

  const priceCol = findCol(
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
      'price',
    ],
    isForbiddenPriceHeader
  );
  if (priceCol !== '') used.add(Number(priceCol));

  const dateCol = findCol([
    'data ultima quota',
    'data ultimo prezzo',
    'data quotazione',
    'data aggiornamento prezzi',
    'data aggiornamento',
    'data prezzo',
    'data valorizzazione',
    'data riferimento',
    'price date',
    'quote date',
    'data',
    'date',
  ]);

  return { isinCol, priceCol, dateCol };
};

const parsePastedLines = (
  text: string
): { entries: ParsedPriceEntry[]; ignoredCount: number } => {
  const lines = text.split(/\r?\n/);
  const byIsin = new Map<string, number>();
  let ignoredCount = 0;

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;

    let left = '';
    let right = '';

    if (line.includes('\t')) {
      const parts = line.split('\t').map((p) => p.trim());
      left = parts[0] ?? '';
      right = parts[1] ?? '';
    } else if (line.includes(';')) {
      const idx = line.indexOf(';');
      left = line.slice(0, idx).trim();
      right = line.slice(idx + 1).trim();
    } else if (line.includes(',')) {
      const idx = line.indexOf(',');
      left = line.slice(0, idx).trim();
      right = line.slice(idx + 1).trim();
    } else {
      const parts = line.split(/\s+/);
      if (parts.length >= 2) {
        left = parts[0].trim();
        right = parts.slice(1).join(' ').trim();
      } else {
        ignoredCount += 1;
        continue;
      }
    }

    const cleanIsin = left.replace(/^["']|["']$/g, '').trim().toUpperCase();
    const cleanPriceStr = right.replace(/^["']|["']$/g, '').trim();

    // Skip obvious header row (e.g. "ISIN;Prezzo")
    const normLeft = normalizeText(cleanIsin);
    if (
      normLeft === 'isin' ||
      normLeft === 'codice isin' ||
      normLeft === 'cod. isin' ||
      normLeft === 'codice'
    ) {
      continue;
    }

    const parsedPrice = parseFlexibleNumber(cleanPriceStr);
    if (!cleanIsin || parsedPrice === null || parsedPrice < 0) {
      ignoredCount += 1;
      continue;
    }

    byIsin.set(cleanIsin, parsedPrice);
  }

  const entries: ParsedPriceEntry[] = [];
  for (const [isin, newPrice] of byIsin.entries()) {
    entries.push({ isin, newPrice });
  }

  return { entries, ignoredCount };
};

export function UpdatePricesModal({
  existingRows,
  formatEuro,
  formatItalianDecimal,
  onCancel,
  onConfirmUpdate,
}: UpdatePricesModalProps) {
  const [activeTab, setActiveTab] = useState<InputTab>('paste');

  // Tab 1: Paste state
  const [pasteText, setPasteText] = useState('');

  // Tab 2: File state
  const [fileName, setFileName] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [fileRawRows, setFileRawRows] = useState<unknown[][]>([]);
  const [fileHeaderRowIdx, setFileHeaderRowIdx] = useState<number>(0);
  const [fileHeaders, setFileHeaders] = useState<DetectedColumnHeader[]>([]);
  const [isinCol, setIsinCol] = useState<string>('');
  const [priceCol, setPriceCol] = useState<string>('');
  const [dateCol, setDateCol] = useState<string>('');
  const [needsManualMapping, setNeedsManualMapping] = useState(false);

  // Shared preview & feedback state
  const [parsedEntries, setParsedEntries] = useState<ParsedPriceEntry[] | null>(
    null
  );
  const [detectedFileDate, setDetectedFileDate] = useState<string | null>(null);
  const [ignoredLinesCount, setIgnoredLinesCount] = useState<number>(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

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
    const map = new Map<string, PriceUpdateExistingRow[]>();
    for (const row of existingRows) {
      const key = row.isin.trim().toUpperCase();
      if (!key || key === '[ISIN]') continue;
      const list = map.get(key) ?? [];
      list.push(row);
      map.set(key, list);
    }
    return map;
  }, [existingRows]);

  const previewRows = useMemo<PreviewRow[]>(() => {
    if (!parsedEntries) return [];
    const rows: PreviewRow[] = [];

    for (const entry of parsedEntries) {
      const matches = existingByIsin.get(entry.isin);
      if (!matches || matches.length === 0) {
        rows.push({
          key: `notfound-${entry.isin}`,
          isin: entry.isin,
          rowId: null,
          nome: null,
          isBond: false,
          oldPrice: null,
          newPrice: entry.newPrice,
          diffEuro: null,
          diffPct: null,
          status: 'not_found',
        });
        continue;
      }

      for (const match of matches) {
        const diffEuro = entry.newPrice - match.prezzoAttuale;
        const isUnchanged = Math.abs(diffEuro) < 0.0001;
        const diffPct =
          match.prezzoAttuale > 0
            ? (diffEuro / match.prezzoAttuale) * 100
            : null;
        rows.push({
          key: `${match.id}-${entry.isin}`,
          isin: entry.isin,
          rowId: match.id,
          nome: match.nome,
          isBond: isBondRow(match.categoria, match.nome),
          oldPrice: match.prezzoAttuale,
          newPrice: entry.newPrice,
          diffEuro,
          diffPct,
          status: isUnchanged ? 'unchanged' : 'update',
        });
      }
    }

    return rows;
  }, [parsedEntries, existingByIsin]);

  const counts = useMemo(() => {
    let toUpdate = 0;
    let unchanged = 0;
    let notFound = 0;
    for (const row of previewRows) {
      if (row.status === 'update') toUpdate += 1;
      else if (row.status === 'unchanged') unchanged += 1;
      else notFound += 1;
    }
    return { toUpdate, unchanged, notFound };
  }, [previewRows]);

  const handleAnalyzePaste = () => {
    setErrorMsg(null);
    setDetectedFileDate(null);
    if (!pasteText.trim()) {
      setErrorMsg('Incolla almeno una riga nel formato ISIN;Prezzo.');
      setParsedEntries(null);
      return;
    }
    const { entries, ignoredCount } = parsePastedLines(pasteText);
    if (entries.length === 0) {
      setErrorMsg(
        'Nessun prezzo valido trovato. Verifica il formato: ISIN;Prezzo (es. IE00BK5BQT80;163,51).'
      );
      setParsedEntries(null);
      return;
    }
    setIgnoredLinesCount(ignoredCount);
    setParsedEntries(entries);
  };

  const extractEntriesFromFileMatrix = (
    matrix: unknown[][],
    headerIdx: number,
    selectedIsinCol: string,
    selectedPriceCol: string,
    selectedDateCol: string
  ) => {
    if (selectedIsinCol === '' || selectedPriceCol === '') {
      setErrorMsg('Seleziona entrambe le colonne ISIN e Prezzo.');
      setParsedEntries(null);
      return;
    }

    const isinIdx = Number(selectedIsinCol);
    const priceIdx = Number(selectedPriceCol);
    const dateIdx = selectedDateCol !== '' ? Number(selectedDateCol) : null;

    const byIsin = new Map<string, number>();
    const collectedDates: string[] = [];
    let ignoredCount = 0;

    for (let r = headerIdx + 1; r < matrix.length; r += 1) {
      const row = matrix[r] ?? [];
      const rawIsin = cellToString(row[isinIdx]).toUpperCase();
      const parsedPrice = parseFlexibleNumber(row[priceIdx]);

      if (!rawIsin && parsedPrice === null) continue;
      if (!rawIsin || parsedPrice === null || parsedPrice < 0) {
        ignoredCount += 1;
        continue;
      }

      byIsin.set(rawIsin, parsedPrice);

      if (dateIdx !== null) {
        const parsedDate = parseFlexibleDateToIso(row[dateIdx]);
        if (parsedDate) {
          collectedDates.push(parsedDate);
        }
      }
    }

    if (byIsin.size === 0) {
      setErrorMsg(
        'Nessuna riga valida trovata con le colonne selezionate. Controlla la mappatura.'
      );
      setParsedEntries(null);
      return;
    }

    const entries: ParsedPriceEntry[] = [];
    for (const [isin, newPrice] of byIsin.entries()) {
      entries.push({ isin, newPrice });
    }

    const latestDate =
      collectedDates.length > 0
        ? [...collectedDates].sort()[collectedDates.length - 1]
        : null;

    setErrorMsg(null);
    setIgnoredLinesCount(ignoredCount);
    setDetectedFileDate(latestDate);
    setParsedEntries(entries);
  };

  const handleFileSelected = async (file: File) => {
    setErrorMsg(null);
    setParsedEntries(null);
    setDetectedFileDate(null);
    setIgnoredLinesCount(0);

    const lowerName = file.name.toLowerCase();
    if (
      !lowerName.endsWith('.csv') &&
      !lowerName.endsWith('.xlsx') &&
      !lowerName.endsWith('.xls')
    ) {
      setErrorMsg(
        'Formato file non supportato. Carica un file .csv, .xlsx oppure .xls.'
      );
      setFileName(null);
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
        setErrorMsg('Il file selezionato non contiene fogli leggibili.');
        setFileName(null);
        return;
      }

      const sheet = wb.Sheets[wb.SheetNames[0]];
      const matrix = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
        header: 1,
        defval: '',
        blankrows: false,
        raw: true,
      });

      const nonEmptyRows = matrix.filter(
        (row) =>
          Array.isArray(row) && row.some((cell) => cellToString(cell) !== '')
      );

      if (nonEmptyRows.length === 0) {
        setErrorMsg('Il file selezionato è vuoto.');
        setFileName(null);
        return;
      }

      const headerIdx = detectPriceHeaderRow(nonEmptyRows);
      const headerRow = nonEmptyRows[headerIdx] ?? [];
      const dataSampleRows = nonEmptyRows.slice(headerIdx + 1, headerIdx + 15);
      let colCount = headerRow.length;
      for (const row of dataSampleRows) {
        if (row.length > colCount) colCount = row.length;
      }

      const headers: DetectedColumnHeader[] = [];
      for (let i = 0; i < colCount; i += 1) {
        const label = cellToString(headerRow[i]) || `Colonna ${i + 1}`;
        let sample = '';
        for (const row of dataSampleRows) {
          const val = cellToString(row[i]);
          if (val !== '') {
            sample = val;
            break;
          }
        }
        headers.push({ index: i, label, sample });
      }

      const auto = autoDetectPriceColumns(headers);
      setFileName(file.name);
      setFileRawRows(nonEmptyRows);
      setFileHeaderRowIdx(headerIdx);
      setFileHeaders(headers);
      setIsinCol(auto.isinCol);
      setPriceCol(auto.priceCol);
      setDateCol(auto.dateCol);

      if (auto.isinCol !== '' && auto.priceCol !== '') {
        setNeedsManualMapping(false);
        extractEntriesFromFileMatrix(
          nonEmptyRows,
          headerIdx,
          auto.isinCol,
          auto.priceCol,
          auto.dateCol
        );
      } else {
        setNeedsManualMapping(true);
        setParsedEntries(null);
      }
    } catch {
      setErrorMsg(
        'Impossibile leggere il file. Verifica che non sia danneggiato o protetto da password.'
      );
      setFileName(null);
    }
  };

  const handleSwitchTab = (nextTab: InputTab) => {
    setActiveTab(nextTab);
    setErrorMsg(null);
    setParsedEntries(null);
    setDetectedFileDate(null);
    setIgnoredLinesCount(0);
  };

  const handleConfirm = () => {
    if (counts.toUpdate === 0) return;
    const updates: PriceUpdateItem[] = previewRows
      .filter((row) => row.status === 'update' && row.rowId !== null)
      .map((row) => ({
        rowId: row.rowId as string,
        isin: row.isin,
        newPrice: row.newPrice,
      }));

    onConfirmUpdate({
      updates,
      updatedCount: counts.toUpdate,
      unchangedCount: counts.unchanged,
      notFoundCount: counts.notFound,
      priceDate: detectedFileDate ?? getTodayIsoDate(),
    });
  };

  const formatPriceValue = (value: number, isBond: boolean): string =>
    isBond ? `${formatItalianDecimal(value)}%` : formatEuro(value);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="update-prices-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[1px] dark:bg-black/70"
      onMouseDown={(e) => {
        pointerDownOnBackdropRef.current = e.target === e.currentTarget;
      }}
      onClick={(e) => {
        if (pointerDownOnBackdropRef.current && e.target === e.currentTarget) {
          onCancel();
        }
        pointerDownOnBackdropRef.current = false;
      }}
    >
      <div className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-700 dark:bg-slate-800">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 px-6 py-4 dark:border-slate-700">
          <div className="min-w-0">
            <h2
              id="update-prices-modal-title"
              className="flex items-center gap-2 text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100"
            >
              <RefreshCw
                className="h-5 w-5 shrink-0 text-blue-600 dark:text-[#C4A55A]"
                aria-hidden="true"
              />
              <span>Aggiorna prezzi</span>
            </h2>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              Aggiorna solo i prezzi dei titoli. Quantità, PMC, TER e movimenti
              restano invariati.
            </p>
          </div>

          <button
            type="button"
            onClick={onCancel}
            aria-label="Chiudi modale Aggiorna prezzi"
            className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-700 dark:hover:text-slate-200"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex items-center gap-2 border-b border-slate-200 bg-slate-50 px-6 py-2.5 dark:border-slate-700 dark:bg-slate-900/50">
          <button
            type="button"
            onClick={() => handleSwitchTab('paste')}
            className={`inline-flex cursor-pointer items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-medium transition-colors ${
              activeTab === 'paste'
                ? 'border border-blue-200 bg-white text-blue-700 shadow-xs dark:border-[#C4A55A]/50 dark:bg-slate-800 dark:text-[#C4A55A]'
                : 'border border-transparent text-slate-600 hover:bg-white/70 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800/70 dark:hover:text-slate-100'
            }`}
          >
            <ClipboardPaste className="h-4 w-4" aria-hidden="true" />
            <span>Incolla prezzi</span>
          </button>
          <button
            type="button"
            onClick={() => handleSwitchTab('file')}
            className={`inline-flex cursor-pointer items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-medium transition-colors ${
              activeTab === 'file'
                ? 'border border-blue-200 bg-white text-blue-700 shadow-xs dark:border-[#C4A55A]/50 dark:bg-slate-800 dark:text-[#C4A55A]'
                : 'border border-transparent text-slate-600 hover:bg-white/70 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800/70 dark:hover:text-slate-100'
            }`}
          >
            <FileSpreadsheet className="h-4 w-4" aria-hidden="true" />
            <span>Carica da file</span>
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-4 overflow-y-auto px-6 py-5">
          {/* SEZIONE 1: Incolla prezzi */}
          {activeTab === 'paste' && (
            <div className="space-y-3">
              <label
                htmlFor="paste-prices-textarea"
                className="block text-sm font-medium text-slate-700 dark:text-slate-300"
              >
                Lista prezzi (uno per riga)
              </label>
              <textarea
                id="paste-prices-textarea"
                value={pasteText}
                onChange={(e) => setPasteText(e.target.value)}
                placeholder={
                  'Incolla qui i prezzi, uno per riga, nel formato: ISIN;Prezzo (separatore: ; o tab o virgola)\nIE00BK5BQT80;163,51\nIE00BDBRDM35;50,75'
                }
                className="h-40 w-full resize-y rounded-xl border border-slate-300 bg-white p-3 font-mono text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-100 dark:placeholder:text-slate-400 dark:focus:border-[#C4A55A] dark:focus:ring-[#C4A55A]/20"
              />
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Separatori supportati: punto e virgola (<code className="font-mono">;</code>),
                  tabulazione o virgola. Decimali con virgola o punto.
                </p>
                <button
                  type="button"
                  onClick={handleAnalyzePaste}
                  className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white transition-all duration-150 hover:bg-blue-700 hover:shadow-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:bg-[#C4A55A] dark:text-slate-900 dark:hover:bg-[#D4A574] dark:focus-visible:outline-[#C4A55A]"
                >
                  <span>Analizza prezzi</span>
                </button>
              </div>
            </div>
          )}

          {/* SEZIONE 2: Carica da file */}
          {activeTab === 'file' && (
            <div className="space-y-4">
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setIsDragging(false);
                  const dropped = e.dataTransfer.files?.[0];
                  if (dropped) {
                    void handleFileSelected(dropped);
                  }
                }}
                onClick={() => fileInputRef.current?.click()}
                className={`flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed px-6 py-7 text-center transition-colors ${
                  isDragging
                    ? 'border-blue-500 bg-blue-50/70 dark:border-[#C4A55A] dark:bg-[#C4A55A]/15'
                    : 'border-slate-300 bg-slate-50/70 hover:border-blue-400 hover:bg-blue-50/30 dark:border-slate-600 dark:bg-slate-900/40 dark:hover:border-[#C4A55A]/70 dark:hover:bg-[#C4A55A]/10'
                }`}
              >
                <Upload
                  className="h-7 w-7 text-slate-400 dark:text-slate-500"
                  aria-hidden="true"
                />
                <p className="mt-2 text-sm font-medium text-slate-700 dark:text-slate-200">
                  {fileName
                    ? `File caricato: ${fileName}`
                    : 'Trascina qui un file CSV o Excel oppure clicca per selezionarlo'}
                </p>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Formati supportati: .csv, .xlsx, .xls (colonne ISIN e Prezzo)
                </p>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".csv,.xlsx,.xls"
                  onChange={(e) => {
                    const selected = e.target.files?.[0];
                    if (selected) {
                      void handleFileSelected(selected);
                    }
                    e.target.value = '';
                  }}
                  className="hidden"
                />
              </div>

              {/* Mappatura colonne (automatica fallita oppure modificabile) */}
              {fileName && fileHeaders.length > 0 && (
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-900/50">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                      {needsManualMapping
                        ? 'Colonne non rilevate automaticamente: seleziona le colonne ISIN e Prezzo'
                        : 'Colonne rilevate dal file'}
                    </p>
                    {!needsManualMapping && (
                      <button
                        type="button"
                        onClick={() => setNeedsManualMapping(true)}
                        className="cursor-pointer text-xs font-medium text-blue-600 hover:underline dark:text-[#C4A55A]"
                      >
                        Modifica mappatura
                      </button>
                    )}
                  </div>

                  {needsManualMapping ? (
                    <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
                      <div>
                        <label
                          htmlFor="price-map-isin"
                          className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300"
                        >
                          Colonna ISIN *
                        </label>
                        <select
                          id="price-map-isin"
                          value={isinCol}
                          onChange={(e) => setIsinCol(e.target.value)}
                          className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs text-slate-900 focus:border-blue-500 focus:outline-none dark:border-slate-600 dark:bg-slate-700 dark:text-slate-100 dark:focus:border-[#C4A55A]"
                        >
                          <option value="">— Seleziona colonna —</option>
                          {fileHeaders.map((h) => (
                            <option key={h.index} value={String(h.index)}>
                              {h.label}
                              {h.sample ? ` (es. ${h.sample.slice(0, 20)})` : ''}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label
                          htmlFor="price-map-price"
                          className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300"
                        >
                          Colonna Prezzo *
                        </label>
                        <select
                          id="price-map-price"
                          value={priceCol}
                          onChange={(e) => setPriceCol(e.target.value)}
                          className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs text-slate-900 focus:border-blue-500 focus:outline-none dark:border-slate-600 dark:bg-slate-700 dark:text-slate-100 dark:focus:border-[#C4A55A]"
                        >
                          <option value="">— Seleziona colonna —</option>
                          {fileHeaders.map((h) => (
                            <option key={h.index} value={String(h.index)}>
                              {h.label}
                              {h.sample ? ` (es. ${h.sample.slice(0, 20)})` : ''}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label
                          htmlFor="price-map-date"
                          className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300"
                        >
                          Colonna Data (opzionale)
                        </label>
                        <select
                          id="price-map-date"
                          value={dateCol}
                          onChange={(e) => setDateCol(e.target.value)}
                          className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs text-slate-900 focus:border-blue-500 focus:outline-none dark:border-slate-600 dark:bg-slate-700 dark:text-slate-100 dark:focus:border-[#C4A55A]"
                        >
                          <option value="">Usa data odierna</option>
                          {fileHeaders.map((h) => (
                            <option key={h.index} value={String(h.index)}>
                              {h.label}
                              {h.sample ? ` (es. ${h.sample.slice(0, 20)})` : ''}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="flex justify-end sm:col-span-3">
                        <button
                          type="button"
                          disabled={isinCol === '' || priceCol === ''}
                          onClick={() =>
                            extractEntriesFromFileMatrix(
                              fileRawRows,
                              fileHeaderRowIdx,
                              isinCol,
                              priceCol,
                              dateCol
                            )
                          }
                          className="inline-flex min-h-[36px] cursor-pointer items-center rounded-lg bg-blue-600 px-4 py-1.5 text-xs font-medium text-white transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-[#C4A55A] dark:text-slate-900 dark:hover:bg-[#D4A574]"
                        >
                          Analizza prezzi
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600 dark:text-slate-400">
                      <span>
                        ISIN:{' '}
                        <strong className="text-slate-900 dark:text-slate-100">
                          {fileHeaders[Number(isinCol)]?.label ?? '—'}
                        </strong>
                      </span>
                      <span>
                        Prezzo:{' '}
                        <strong className="text-slate-900 dark:text-slate-100">
                          {fileHeaders[Number(priceCol)]?.label ?? '—'}
                        </strong>
                      </span>
                      {detectedFileDate && (
                        <span>
                          Data prezzi rilevata:{' '}
                          <strong className="text-slate-900 dark:text-slate-100">
                            {formatItalianDateShort(detectedFileDate)}
                          </strong>
                        </span>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Error message */}
          {errorMsg && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800 dark:border-red-800/60 dark:bg-red-950/40 dark:text-red-300"
            >
              <AlertTriangle
                className="mt-0.5 h-4 w-4 shrink-0 text-red-600 dark:text-red-400"
                aria-hidden="true"
              />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* ANTEPRIMA */}
          {parsedEntries && (
            <div className="space-y-3">
              {/* Contatori */}
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-900/50">
                <div className="flex flex-wrap items-center gap-2 text-slate-700 dark:text-slate-300">
                  <span className="inline-flex items-center gap-1">
                    <span aria-hidden="true">🟢</span>
                    <strong className="font-semibold text-emerald-700 dark:text-green-400">
                      {counts.toUpdate}
                    </strong>{' '}
                    da aggiornare
                  </span>
                  <span className="text-slate-300 dark:text-slate-600">·</span>
                  <span className="inline-flex items-center gap-1">
                    <span aria-hidden="true">🟡</span>
                    <strong className="font-semibold text-amber-700 dark:text-amber-400">
                      {counts.unchanged}
                    </strong>{' '}
                    {counts.unchanged === 1 ? 'invariato' : 'invariati'}
                  </span>
                  <span className="text-slate-300 dark:text-slate-600">·</span>
                  <span className="inline-flex items-center gap-1">
                    <span aria-hidden="true">🔴</span>
                    <strong className="font-semibold text-red-700 dark:text-red-400">
                      {counts.notFound}
                    </strong>{' '}
                    {counts.notFound === 1 ? 'non trovato' : 'non trovati'}
                  </span>
                </div>

                {ignoredLinesCount > 0 && (
                  <span className="text-xs text-slate-500 dark:text-slate-400">
                    ({ignoredLinesCount}{' '}
                    {ignoredLinesCount === 1 ? 'riga ignorata' : 'righe ignorate'})
                  </span>
                )}
              </div>

              {/* Tabella anteprima */}
              <div className="max-h-[320px] overflow-auto rounded-xl border border-slate-200 dark:border-slate-700">
                <table className="w-full min-w-[680px] border-collapse text-left text-xs">
                  <thead className="sticky top-0 z-10 bg-slate-100 text-slate-600 dark:bg-slate-700 dark:text-slate-300">
                    <tr className="border-b border-slate-200 font-semibold dark:border-slate-600">
                      <th className="px-3 py-2.5">ISIN</th>
                      <th className="px-3 py-2.5">Titolo</th>
                      <th className="px-3 py-2.5 text-right">Prezzo attuale</th>
                      <th className="px-3 py-2.5 text-right">Nuovo prezzo</th>
                      <th className="px-3 py-2.5 text-right">Variazione</th>
                      <th className="px-3 py-2.5">Stato</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-700">
                    {previewRows.map((row) => {
                      const isPositive =
                        row.diffEuro !== null && row.diffEuro > 0.0001;
                      const isNegative =
                        row.diffEuro !== null && row.diffEuro < -0.0001;

                      return (
                        <tr
                          key={row.key}
                          className={
                            row.status === 'update'
                              ? 'bg-emerald-50/25 dark:bg-emerald-950/20'
                              : row.status === 'not_found'
                                ? 'bg-red-50/25 text-slate-500 dark:bg-red-950/20 dark:text-slate-400'
                                : 'bg-slate-50/40 text-slate-500 dark:bg-slate-800/60 dark:text-slate-400'
                          }
                        >
                          <td className="px-3 py-2 font-mono text-slate-900 dark:text-slate-100">
                            {row.isin}
                          </td>
                          <td className="max-w-[200px] truncate px-3 py-2 text-slate-800 dark:text-slate-200">
                            {row.nome ?? '—'}
                          </td>
                          <td className="px-3 py-2 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                            {row.oldPrice !== null
                              ? formatPriceValue(row.oldPrice, row.isBond)
                              : '—'}
                          </td>
                          <td className="px-3 py-2 text-right font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                            {formatPriceValue(row.newPrice, row.isBond)}
                          </td>
                          <td className="px-3 py-2 text-right font-mono tabular-nums">
                            {row.diffEuro !== null ? (
                              <span
                                className={
                                  isPositive
                                    ? 'font-semibold text-emerald-700 dark:text-green-400'
                                    : isNegative
                                      ? 'font-semibold text-red-700 dark:text-red-400'
                                      : 'text-slate-500 dark:text-slate-400'
                                }
                              >
                                {row.isBond
                                  ? `${row.diffEuro > 0 ? '+' : row.diffEuro < 0 ? '-' : ''}${formatItalianDecimal(Math.abs(row.diffEuro))}`
                                  : `${row.diffEuro > 0 ? '+' : ''}${formatEuro(row.diffEuro)}`}
                                {row.diffPct !== null && (
                                  <span className="ml-1 text-[11px] font-normal">
                                    ({row.diffPct > 0 ? '+' : row.diffPct < 0 ? '-' : ''}
                                    {formatItalianDecimal(
                                      Math.abs(row.diffPct)
                                    )}
                                    %)
                                  </span>
                                )}
                              </span>
                            ) : (
                              <span className="text-slate-400 dark:text-slate-500">—</span>
                            )}
                          </td>
                          <td className="whitespace-nowrap px-3 py-2">
                            {row.status === 'update' && (
                              <span className="inline-flex items-center gap-1 rounded bg-emerald-100 px-2 py-0.5 font-medium text-emerald-800 dark:bg-emerald-950/60 dark:text-green-400">
                                <span aria-hidden="true">🟢</span>
                                <span>Da aggiornare</span>
                              </span>
                            )}
                            {row.status === 'unchanged' && (
                              <span className="inline-flex items-center gap-1 rounded bg-amber-100 px-2 py-0.5 font-medium text-amber-900 dark:bg-amber-950/60 dark:text-amber-300">
                                <span aria-hidden="true">🟡</span>
                                <span>Invariato</span>
                              </span>
                            )}
                            {row.status === 'not_found' && (
                              <span className="inline-flex items-center gap-1 rounded bg-red-100 px-2 py-0.5 font-medium text-red-800 dark:bg-red-950/60 dark:text-red-300">
                                <span aria-hidden="true">🔴</span>
                                <span>ISIN non trovato</span>
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-2 border-t border-slate-200 bg-slate-50/70 px-6 py-4 dark:border-slate-700 dark:bg-slate-900/50">
          <button
            type="button"
            onClick={onCancel}
            className="inline-flex min-h-[40px] shrink-0 cursor-pointer items-center justify-center whitespace-nowrap rounded-lg px-3.5 py-2 text-sm text-slate-600 transition-colors hover:bg-slate-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900 dark:text-slate-300 dark:hover:bg-slate-700 dark:focus-visible:outline-[#C4A55A]"
          >
            Annulla
          </button>
          <button
            type="button"
            disabled={counts.toUpdate === 0}
            onClick={handleConfirm}
            className="inline-flex min-h-[40px] shrink-0 cursor-pointer items-center justify-center whitespace-nowrap rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white transition-all duration-150 hover:bg-blue-700 hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-blue-600 disabled:hover:shadow-none dark:bg-[#C4A55A] dark:text-slate-900 dark:hover:bg-[#D4A574] dark:focus-visible:outline-[#C4A55A] dark:disabled:hover:bg-[#C4A55A]"
          >
            Aggiorna {counts.toUpdate}{' '}
            {counts.toUpdate === 1 ? 'prezzo' : 'prezzi'}
          </button>
        </div>
      </div>
    </div>
  );
}
