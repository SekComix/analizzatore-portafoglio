import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { createPortal } from 'react-dom';
import {
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
} from 'recharts';
import {
  AlertTriangle,
  ArrowDown,
  ArrowRight,
  ArrowUp,
  Briefcase,
  Check,
  ChevronDown,
  FileText,
  FolderPlus,
  HelpCircle,
  Home,
  Landmark,
  Lightbulb,
  MessageSquare,
  Minus,
  Pencil,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Target,
  Trash2,
  TrendingDown,
  TrendingUp,
  Upload,
  X,
} from 'lucide-react';
import {
  ExcelImportModal,
  type ExcelImportResult,
} from './ExcelImportModal';
import {
  UpdatePricesModal,
  type PriceUpdateResult,
} from './UpdatePricesModal';
import { TargetAllocationModal } from './TargetAllocationModal';
import { ConfrontoSgrView } from './ConfrontoSgrView';
import { SGR_REFERENCES } from './sgrData';
import { AlertsView } from './AlertsView';
import { StoricoView } from './StoricoView';
import {
  STORICO_STORAGE_PREFIX,
  deleteSnapshots,
  getCurrentYearMonthLocal,
  getSnapshots,
  hasSnapshotForMonth,
  saveSnapshot,
  type PortfolioSnapshot,
  type SnapshotInput,
} from './storico';
import { calculateAlerts, type PortfolioAlert } from './alerts';
import {
  DEFAULT_SOGLIA_SCOSTAMENTO,
  FREQUENZA_ACQUISTO_OPTIONS,
  normalizeTargetAllocation,
  sanitizeFrequenzaAcquisto,
  sanitizeSogliaScostamento,
  type FrequenzaAcquisto,
  type TargetAllocationItem,
} from './rebalancing';
import { AppShell } from './AppShell';
import {
  InsertInstrumentModal,
  type ManualInstrumentValues,
} from './InsertInstrumentModal';
import {
  BACKUP_META_KEY,
  BackupBadge,
  BackupSection,
  ResetAllConfirmModal,
  formatBackupDateItalian,
  getDaysSinceBackup,
  loadBackupMeta,
  recordBackupMeta,
  type BackupMeta,
} from './BackupModal';
import { StrumentiAspettoView } from './StrumentiAspettoView';
import { StrumentiBrandLogoView } from './StrumentiBrandLogoView';
import { StrumentiProfiloTestView } from './StrumentiProfiloTestView';
import { StrumentiBacklogView } from './StrumentiBacklogView';
import {
  DEBUG_MODE_EVENT,
  getStoredDebugMode,
  hasDebugUrlParam,
  setDebugMode,
} from './flags';
import { ImparaView } from './ImparaView';
import { CriptoView } from './CriptoView';
import {
  NoteConsiglioModal,
  type NoteFieldKind,
} from './NoteConsiglioModal';

type AssetCategory =
  | 'Azioni'
  | 'Obbligazioni'
  | 'ETF'
  | 'Fondi'
  | 'Polizze'
  | 'Liquidità'
  | 'Altro';

interface Movimento {
  id: string;
  data: string;
  quantita: number;
  prezzo: number;
  commissioni?: number;
  note?: string;
}

interface PortfolioRow {
  id: string;
  isin: string;
  nome: string;
  categoria: AssetCategory;
  quantita: number;
  prezzoCarico: number;
  prezzoAttuale: number;
  costoAnnuoPct: number;
  movimenti: Movimento[];
  createdAt?: string;
  importValidationWarning?: string;
  terDaCompletare?: boolean;
  frequenzaAcquisto?: FrequenzaAcquisto;
  nota?: string;
  consiglio?: string;
}

interface EnrichedPortfolioRow extends PortfolioRow {
  originalIndex: number;
  hasMovimenti: boolean;
  dataCarico: string | null;
  valoreCarico: number;
  valoreAttuale: number;
  costoAnnuoStimato: number;
  plusMinusEuro: number;
  plusMinusPct: number | null;
}

interface PortfolioStoragePayload {
  righe: PortfolioRow[];
  rendimentoPortafoglioPct: number;
  rendimentoBenchmarkPct: number;
  dataUltimoAggiornamento: string;
  ultimoImport?: string;
  targetAllocation?: TargetAllocationItem[];
  sogliaScostamento?: number;
  liquiditaResidua?: number;
  liquiditaResiduaMese?: string;
  consideraQuoteIntere?: boolean;
  notaPortafoglio?: string;
  consiglioPortafoglio?: string;
}

type SortKey =
  | 'isin'
  | 'nome'
  | 'categoria'
  | 'dataCarico'
  | 'quantita'
  | 'prezzoCarico'
  | 'valoreCarico'
  | 'prezzoAttuale'
  | 'costoAnnuoPct'
  | 'valoreAttuale'
  | 'costoAnnuoStimato'
  | 'plusMinusEuro'
  | 'plusMinusPct';

type SortDirection = 'asc' | 'desc';

interface SortState {
  key: SortKey;
  direction: SortDirection;
}

type PortfolioType = 'pac' | 'dossier' | 'altro';

type PortfolioColor = 'blue' | 'green' | 'purple' | 'orange' | 'red' | 'gray';

interface PortfolioMeta {
  id: string;
  name: string;
  owner?: string;
  type: PortfolioType;
  color: PortfolioColor;
  createdAt: string;
}

interface BackupV2PortfolioEntry {
  meta: PortfolioMeta;
  data: PortfolioStoragePayload;
}

interface BackupV2Payload {
  version: 2;
  exportedAt: string;
  dataDati?: string;
  portfolios: BackupV2PortfolioEntry[];
}

type ParsedBackup =
  | {
      kind: 'v2';
      portfolios: BackupV2PortfolioEntry[];
      exportedAt?: string;
      dataDati?: string;
    }
  | {
      kind: 'legacy';
      data: PortfolioStoragePayload;
      exportedAt?: string;
      dataDati?: string;
    };

type PortfolioFormModalState =
  | null
  | { mode: 'create' }
  | { mode: 'rename'; meta: PortfolioMeta };

type AppTab =
  | 'dashboard'
  | 'panoramica'
  | 'dettaglio'
  | 'confronto-sgr'
  | 'avvisi'
  | 'storico'
  | 'impara'
  | 'cripto'
  | 'manuale'
  | 'strumenti-aspetto'
  | 'strumenti-brand-logo'
  | 'strumenti-backup'
  | 'strumenti-profilo-test'
  | 'strumenti-backlog';

type DashboardSortKey = 'proprietario' | 'nome' | 'valore' | 'pl';

interface PortfolioCardSummary {
  meta: PortfolioMeta;
  valoreTotale: number;
  costoAnnuoPerc: number;
  plPerc: number | null;
  numeroStrumenti: number;
  dataUltimoAggiornamento: string | null;
  daysSinceUpdate: number;
  alerts: PortfolioAlert[];
  notaPortafoglio: string;
  consiglioPortafoglio: string;
}

type ConfirmModalKind =
  | { type: 'clear' }
  | { type: 'import'; parsed: ParsedBackup; fileName: string }
  | { type: 'deletePortfolio'; meta: PortfolioMeta }
  | { type: 'deleteMovement'; rowId: string; movimento: Movimento }
  | { type: 'undoLastImport' };

interface LastImportBackup {
  timestamp: string;
  portafoglioId: string;
  righePrecedenti: PortfolioRow[];
}

const STORAGE_KEY = 'portafoglio_dati';
const PORTFOLIOS_LIST_KEY = 'portafogli_lista';
const ACTIVE_PORTFOLIO_KEY = 'portafoglio_attivo';
const PORTFOLIO_DATA_PREFIX = 'portafoglio_dati_';
const TRADING_MODE_KEY = 'trading_mode_pref';
const DASHBOARD_SORT_KEY = 'dashboard_sort_by';
const LAST_IMPORT_BACKUP_KEY = 'ultimo_import_backup';
const LAST_IMPORT_BACKUP_TTL_MS = 24 * 60 * 60 * 1000;

const VALID_DASHBOARD_SORT_KEYS: ReadonlyArray<DashboardSortKey> = [
  'proprietario',
  'nome',
  'valore',
  'pl',
];

const loadDashboardSortPreference = (): DashboardSortKey => {
  try {
    const raw = window.localStorage.getItem(DASHBOARD_SORT_KEY);
    if (
      raw &&
      VALID_DASHBOARD_SORT_KEYS.includes(raw as DashboardSortKey)
    ) {
      return raw as DashboardSortKey;
    }
  } catch {
    // Ignore storage errors gracefully
  }
  return 'proprietario';
};

const saveDashboardSortPreference = (value: DashboardSortKey): void => {
  try {
    window.localStorage.setItem(DASHBOARD_SORT_KEY, value);
  } catch {
    // Ignore storage errors gracefully
  }
};

const PORTFOLIO_TYPE_OPTIONS: Array<{
  value: PortfolioType;
  label: string;
  badge: string;
}> = [
  { value: 'pac', label: 'PAC (ETF)', badge: 'PAC' },
  { value: 'dossier', label: 'Dossier bancario', badge: 'Dossier' },
  { value: 'altro', label: 'Altro', badge: 'Altro' },
];

const PORTFOLIO_TYPE_BADGE_MAP: Record<PortfolioType, string> = {
  pac: 'PAC',
  dossier: 'Dossier',
  altro: 'Altro',
};

const PORTFOLIO_COLOR_PRESETS: Array<{
  value: PortfolioColor;
  label: string;
  dotClass: string;
  ringClass: string;
}> = [
  {
    value: 'blue',
    label: 'Blu',
    dotClass: 'bg-blue-500',
    ringClass: 'ring-blue-500',
  },
  {
    value: 'green',
    label: 'Verde',
    dotClass: 'bg-emerald-500',
    ringClass: 'ring-emerald-500',
  },
  {
    value: 'purple',
    label: 'Viola',
    dotClass: 'bg-purple-500',
    ringClass: 'ring-purple-500',
  },
  {
    value: 'orange',
    label: 'Arancione',
    dotClass: 'bg-orange-500',
    ringClass: 'ring-orange-500',
  },
  {
    value: 'red',
    label: 'Rosso',
    dotClass: 'bg-red-500',
    ringClass: 'ring-red-500',
  },
  {
    value: 'gray',
    label: 'Grigio',
    dotClass: 'bg-slate-500',
    ringClass: 'ring-slate-500',
  },
];

const PORTFOLIO_COLOR_DOT_MAP: Record<PortfolioColor, string> = {
  blue: 'bg-blue-500',
  green: 'bg-emerald-500',
  purple: 'bg-purple-500',
  orange: 'bg-orange-500',
  red: 'bg-red-500',
  gray: 'bg-slate-500',
};

const PORTFOLIO_COLOR_BORDER_LEFT_MAP: Record<PortfolioColor, string> = {
  blue: 'border-l-blue-500 dark:border-l-blue-400',
  green: 'border-l-emerald-500 dark:border-l-emerald-400',
  purple: 'border-l-purple-500 dark:border-l-purple-400',
  orange: 'border-l-orange-500 dark:border-l-orange-400',
  red: 'border-l-red-500 dark:border-l-red-400',
  gray: 'border-l-slate-500 dark:border-l-slate-400',
};

const CATEGORIES: AssetCategory[] = [
  'Azioni',
  'Obbligazioni',
  'ETF',
  'Fondi',
  'Polizze',
  'Liquidità',
  'Altro',
];

const CATEGORY_COLORS: Record<AssetCategory, string> = {
  Azioni: '#0F172A',
  Obbligazioni: '#2563EB',
  ETF: '#059669',
  Fondi: '#D97706',
  Polizze: '#7C3AED',
  Liquidità: '#0891B2',
  Altro: '#64748B',
};

const FEE_SUGGESTIONS: Array<{
  label: string;
  category: AssetCategory;
  range: string;
}> = [
  { label: 'ETF', category: 'ETF', range: '0,10% – 0,50%' },
  { label: 'Fondo attivo', category: 'Fondi', range: '1,00% – 2,00%' },
  { label: 'Polizza', category: 'Polizze', range: '1,50% – 2,50%' },
  {
    label: 'Azione',
    category: 'Azioni',
    range: '0,00% (nessun costo annuo intrinseco)',
  },
  { label: 'Obbligazione', category: 'Obbligazioni', range: '0,00%' },
  { label: 'Liquidità', category: 'Liquidità', range: '0,00% – 0,20%' },
  { label: 'Altro', category: 'Altro', range: 'da verificare' },
];

const GLOSSARY_TOOLTIPS = {
  TER: "Total Expense Ratio. È il costo annuo dell'ETF o fondo, espresso in percentuale. Più è basso, meglio è.",
  PMC: 'Prezzo Medio di Carico. È quanto hai pagato in media ogni quota.',
  ISIN: 'Codice univoco di 12 caratteri che identifica uno strumento finanziario.',
  Benchmark: 'Il termine di paragone. Di solito un ETF globale semplice.',
  PL: 'Profit/Loss. Utile o perdita rispetto a quanto hai pagato.',
  Allocazione: 'Come è distribuito il tuo denaro tra le categorie.',
} as const;

const GLOBAL_ETF_REFERENCE_FEE_PCT = 0.2;
const DEFAULT_PORTFOLIO_RETURN = 4.5;
const DEFAULT_BENCHMARK_RETURN = 7.0;

const getTodayIsoDate = (): string => {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

const isValidIsoDate = (value: unknown): value is string => {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }
  const [y, m, d] = value.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return (
    dt.getFullYear() === y &&
    dt.getMonth() === m - 1 &&
    dt.getDate() === d
  );
};

const getDaysSinceIsoDate = (isoDate: string): number => {
  if (!isValidIsoDate(isoDate)) return 0;
  const [y, m, d] = isoDate.split('-').map(Number);
  const target = new Date(y, m - 1, d);
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const diffMs = today.getTime() - target.getTime();
  return Math.floor(diffMs / 86_400_000);
};

const extractIsoDate = (rawDate?: string | null): string | null => {
  if (!rawDate || typeof rawDate !== 'string') return null;
  const trimmed = rawDate.trim();
  if (!trimmed) return null;
  if (isValidIsoDate(trimmed)) return trimmed;
  const dt = new Date(trimmed);
  if (Number.isNaN(dt.getTime())) return null;
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, '0');
  const d = String(dt.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

const formatItalianDate = (isoDate: string | null): string | null => {
  if (!isoDate || !isValidIsoDate(isoDate)) return null;
  const [y, m, d] = isoDate.split('-');
  return `${d}/${m}/${y}`;
};

const createRowId = (): string => {
  if (
    typeof crypto !== 'undefined' &&
    typeof crypto.randomUUID === 'function'
  ) {
    return crypto.randomUUID();
  }
  return `riga-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
};

const sanitizeNumber = (value: unknown, fallback = 0): number => {
  const num = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(num) && num >= 0 ? num : fallback;
};

const sanitizeSignedNumber = (value: unknown, fallback = 0): number => {
  const num = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(num) ? num : fallback;
};

const isAssetCategory = (value: unknown): value is AssetCategory =>
  typeof value === 'string' &&
  (CATEGORIES as readonly string[]).includes(value);

const sanitizeCategory = (value: unknown): AssetCategory =>
  isAssetCategory(value) ? value : 'Altro';

const sanitizeMovimento = (raw: unknown): Movimento | null => {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return null;
  }
  const obj = raw as Record<string, unknown>;
  const id =
    typeof obj.id === 'string' && obj.id.trim()
      ? obj.id.trim()
      : createRowId();
  const data = isValidIsoDate(obj.data) ? obj.data : null;
  const quantita = Number(obj.quantita);
  const prezzo = Number(obj.prezzo);
  const commissioni =
    obj.commissioni === undefined ? 0 : Number(obj.commissioni);

  if (
    !data ||
    !Number.isFinite(quantita) ||
    quantita < 0 ||
    !Number.isFinite(prezzo) ||
    prezzo < 0 ||
    !Number.isFinite(commissioni) ||
    commissioni < 0
  ) {
    return null;
  }

  const note =
    typeof obj.note === 'string' && obj.note.trim()
      ? obj.note.trim()
      : undefined;

  return note !== undefined
    ? { id, data, quantita, prezzo, commissioni, note }
    : { id, data, quantita, prezzo, commissioni };
};

const isBondPercentageRow = (
  categoria: AssetCategory,
  nome: string
): boolean => {
  if (categoria === 'Obbligazioni') return true;
  if (categoria === 'Fondi' || categoria === 'ETF') return false;
  const norm = nome
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
  if (!norm) return false;
  return (
    /\b(btp|bot|cct)/.test(norm) ||
    norm.includes('obbligazion') ||
    norm.includes('titolo di stato')
  );
};

const computeMovimentoControvalore = (
  m: Movimento,
  isBondPct = false
): number =>
  m.quantita * m.prezzo * (isBondPct ? 0.01 : 1) + (m.commissioni ?? 0);

const computeRowEffectiveMetrics = (row: PortfolioRow) => {
  const movimenti = Array.isArray(row.movimenti) ? row.movimenti : [];
  const hasMovimenti = movimenti.length > 0;
  const isBondPct = isBondPercentageRow(row.categoria, row.nome);
  const priceFactor = isBondPct ? 0.01 : 1;

  let quantitaTotale: number;
  let investitoTotale: number;
  let pmc: number;

  if (hasMovimenti) {
    quantitaTotale = movimenti.reduce((acc, m) => acc + m.quantita, 0);
    investitoTotale = movimenti.reduce(
      (acc, m) => acc + computeMovimentoControvalore(m, isBondPct),
      0
    );
    pmc =
      quantitaTotale > 0 ? investitoTotale / quantitaTotale / priceFactor : 0;
  } else {
    quantitaTotale = row.quantita;
    pmc = row.prezzoCarico;
    investitoTotale = row.quantita * row.prezzoCarico * priceFactor;
  }

  const valoreAttuale = quantitaTotale * row.prezzoAttuale * priceFactor;
  const costoAnnuoStimato = valoreAttuale * (row.costoAnnuoPct / 100);
  const plusMinusEuro = valoreAttuale - investitoTotale;
  const plusMinusPct = hasMovimenti
    ? investitoTotale > 0
      ? (plusMinusEuro / investitoTotale) * 100
      : 0
    : row.prezzoCarico > 0
      ? ((row.prezzoAttuale - row.prezzoCarico) / row.prezzoCarico) * 100
      : null;

  return {
    hasMovimenti,
    quantitaTotale,
    investitoTotale,
    pmc,
    valoreAttuale,
    costoAnnuoStimato,
    plusMinusEuro,
    plusMinusPct,
  };
};

const getRowDisplayLabel = (row: PortfolioRow): string => {
  const cleanName = row.nome.trim();
  if (cleanName && cleanName !== '[NOME]') {
    return cleanName;
  }
  const cleanIsin = row.isin.trim();
  if (cleanIsin && cleanIsin !== '[ISIN]') {
    return cleanIsin;
  }
  return 'Strumento';
};

const normalizeRow = (
  raw: Partial<PortfolioRow>,
  index: number
): PortfolioRow => {
  const row: PortfolioRow = {
    id:
      typeof raw.id === 'string' && raw.id.trim()
        ? raw.id
        : `riga-${index}-${Date.now()}`,
    isin: typeof raw.isin === 'string' ? raw.isin : '',
    nome: typeof raw.nome === 'string' ? raw.nome : '',
    categoria: sanitizeCategory(raw.categoria),
    quantita: sanitizeNumber(raw.quantita, 0),
    prezzoCarico: sanitizeNumber(raw.prezzoCarico, 0),
    prezzoAttuale: sanitizeNumber(raw.prezzoAttuale, 0),
    costoAnnuoPct: sanitizeNumber(raw.costoAnnuoPct, 0),
    movimenti: Array.isArray(raw.movimenti)
      ? raw.movimenti
          .map((m) => sanitizeMovimento(m))
          .filter((m): m is Movimento => m !== null)
      : [],
  };
  if (
    typeof raw.importValidationWarning === 'string' &&
    raw.importValidationWarning.trim() !== ''
  ) {
    row.importValidationWarning = raw.importValidationWarning.trim();
  }
  if (raw.terDaCompletare === true) {
    row.terDaCompletare = true;
  }
  const normalizedCreatedAt = extractIsoDate(raw.createdAt);
  if (normalizedCreatedAt) {
    row.createdAt = normalizedCreatedAt;
  }
  if (
    raw.frequenzaAcquisto === 'mensile' ||
    raw.frequenzaAcquisto === 'trimestrale' ||
    raw.frequenzaAcquisto === 'annuale'
  ) {
    row.frequenzaAcquisto = raw.frequenzaAcquisto;
  }
  row.nota = typeof raw.nota === 'string' ? raw.nota : '';
  row.consiglio = typeof raw.consiglio === 'string' ? raw.consiglio : '';
  return row;
};

const isLastImportBackupFresh = (timestamp: string): boolean => {
  const ms = new Date(timestamp).getTime();
  if (Number.isNaN(ms)) return false;
  return Date.now() - ms < LAST_IMPORT_BACKUP_TTL_MS;
};

const loadValidLastImportBackup = (): LastImportBackup | null => {
  try {
    const raw = window.localStorage.getItem(LAST_IMPORT_BACKUP_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      window.localStorage.removeItem(LAST_IMPORT_BACKUP_KEY);
      return null;
    }
    const obj = parsed as Record<string, unknown>;
    if (
      typeof obj.timestamp !== 'string' ||
      !isLastImportBackupFresh(obj.timestamp) ||
      typeof obj.portafoglioId !== 'string' ||
      obj.portafoglioId.trim() === '' ||
      !Array.isArray(obj.righePrecedenti)
    ) {
      window.localStorage.removeItem(LAST_IMPORT_BACKUP_KEY);
      return null;
    }
    return {
      timestamp: obj.timestamp,
      portafoglioId: obj.portafoglioId,
      righePrecedenti: obj.righePrecedenti.map((item, idx) =>
        normalizeRow((item ?? {}) as Partial<PortfolioRow>, idx)
      ),
    };
  } catch {
    return null;
  }
};

const saveLastImportBackup = (backup: LastImportBackup): void => {
  try {
    window.localStorage.setItem(LAST_IMPORT_BACKUP_KEY, JSON.stringify(backup));
  } catch {
    // Ignore storage errors gracefully
  }
};

const clearLastImportBackup = (): void => {
  try {
    window.localStorage.removeItem(LAST_IMPORT_BACKUP_KEY);
  } catch {
    // Ignore storage errors gracefully
  }
};

/**
 * Offline ISO 6166 ISIN validation with Luhn checksum.
 * Returns:
 * - 'neutral': empty or default placeholder '[ISIN]'
 * - 'valid': passes format (2 uppercase letters + 9 alnum + 1 check digit) and Luhn check
 * - 'invalid': fails length, character class, or Luhn check
 */
const validateIsin = (rawIsin: string): 'neutral' | 'valid' | 'invalid' => {
  const trimmed = rawIsin.trim().toUpperCase();
  if (trimmed === '' || trimmed === '[ISIN]') {
    return 'neutral';
  }

  if (!/^[A-Z]{2}[A-Z0-9]{9}[0-9]$/.test(trimmed)) {
    return 'invalid';
  }

  let expanded = '';
  for (let i = 0; i < trimmed.length; i += 1) {
    const code = trimmed.charCodeAt(i);
    if (code >= 65 && code <= 90) {
      expanded += String(code - 55); // A=10 ... Z=35
    } else {
      expanded += trimmed[i];
    }
  }

  let sum = 0;
  let shouldDouble = false;
  for (let i = expanded.length - 1; i >= 0; i -= 1) {
    let digit = expanded.charCodeAt(i) - 48;
    if (shouldDouble) {
      digit *= 2;
      if (digit > 9) {
        digit -= 9;
      }
    }
    sum += digit;
    shouldDouble = !shouldDouble;
  }

  return sum % 10 === 0 ? 'valid' : 'invalid';
};

const normalizeIsin = (rawIsin: string): string => rawIsin.trim().toUpperCase();

/**
 * Uniform Italian number formatter (always 2 decimals, comma decimal separator,
 * dot thousands separator even for 4-digit integers, e.g. "1.100,00").
 */
const formatItalianDecimal = (absValue: number): string => {
  const safe = Number.isFinite(absValue) ? Math.abs(absValue) : 0;
  const fixed = safe.toFixed(2);
  const [intPart, decPart] = fixed.split('.');
  const groupedInt = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `${groupedInt},${decPart}`;
};

const formatEuro = (value: number): string => {
  const safe = Number.isFinite(value) ? value : 0;
  const formatted = formatItalianDecimal(safe);
  if (safe < -0.004) return `−${formatted} €`;
  return `${formatted} €`;
};

const formatSignedEuro = (value: number): string => {
  const safe = Number.isFinite(value) ? value : 0;
  const formatted = formatItalianDecimal(safe);
  if (safe > 0.004) return `+${formatted} €`;
  if (safe < -0.004) return `−${formatted} €`;
  return `${formatted} €`;
};

const formatPercent = (value: number, showSign = false): string => {
  const safe = Number.isFinite(value) ? value : 0;
  const formatted = formatItalianDecimal(safe);
  if (showSign) {
    if (safe > 0.004) return `+${formatted}%`;
    if (safe < -0.004) return `−${formatted}%`;
    return `${formatted}%`;
  }
  if (safe < -0.004) return `−${formatted}%`;
  return `${formatted}%`;
};

const isPortfolioType = (value: unknown): value is PortfolioType =>
  value === 'pac' || value === 'dossier' || value === 'altro';

const isPortfolioColor = (value: unknown): value is PortfolioColor =>
  value === 'blue' ||
  value === 'green' ||
  value === 'purple' ||
  value === 'orange' ||
  value === 'red' ||
  value === 'gray';

const sanitizePortfolioMeta = (raw: unknown): PortfolioMeta | null => {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return null;
  }
  const obj = raw as Record<string, unknown>;
  const id = typeof obj.id === 'string' && obj.id.trim() ? obj.id.trim() : null;
  const name =
    typeof obj.name === 'string' && obj.name.trim() ? obj.name.trim() : null;
  if (!id || !name) {
    return null;
  }
  const owner =
    typeof obj.owner === 'string' && obj.owner.trim()
      ? obj.owner.trim()
      : undefined;
  const type: PortfolioType = isPortfolioType(obj.type) ? obj.type : 'altro';
  const color: PortfolioColor = isPortfolioColor(obj.color)
    ? obj.color
    : 'blue';
  const createdAt =
    typeof obj.createdAt === 'string' && obj.createdAt.trim()
      ? obj.createdAt
      : new Date().toISOString();

  return owner
    ? { id, name, owner, type, color, createdAt }
    : { id, name, type, color, createdAt };
};

const createEmptyPayload = (): PortfolioStoragePayload => ({
  righe: [],
  rendimentoPortafoglioPct: DEFAULT_PORTFOLIO_RETURN,
  rendimentoBenchmarkPct: DEFAULT_BENCHMARK_RETURN,
  dataUltimoAggiornamento: getTodayIsoDate(),
});

const sanitizeLiquiditaResidua = (value: unknown): number => {
  const num = Number(value);
  if (!Number.isFinite(num) || num <= 0) return 0;
  return Math.round((num + Number.EPSILON) * 100) / 100;
};

const sanitizeLiquiditaResiduaMese = (value: unknown): string | undefined => {
  if (typeof value === 'string' && /^\d{4}-\d{2}$/.test(value.trim())) {
    return value.trim();
  }
  return undefined;
};

const resolveConsideraQuoteIntereDefault = (
  stored: unknown,
  portfolioType?: PortfolioType
): boolean => {
  if (typeof stored === 'boolean') return stored;
  return portfolioType === 'pac';
};

const parseStoredPortfolioPayload = (
  raw: string | null
): PortfolioStoragePayload => {
  const today = getTodayIsoDate();
  if (!raw) {
    return createEmptyPayload();
  }

  try {
    const parsed: unknown = JSON.parse(raw);

    if (Array.isArray(parsed)) {
      return {
        righe: parsed.map((item, idx) =>
          normalizeRow((item ?? {}) as Partial<PortfolioRow>, idx)
        ),
        rendimentoPortafoglioPct: DEFAULT_PORTFOLIO_RETURN,
        rendimentoBenchmarkPct: DEFAULT_BENCHMARK_RETURN,
        dataUltimoAggiornamento: today,
      };
    }

    if (parsed && typeof parsed === 'object') {
      const obj = parsed as Partial<PortfolioStoragePayload>;
      const parsedUltimoImport = extractIsoDate(obj.ultimoImport);
      const parsedTargetAllocation = normalizeTargetAllocation(
        obj.targetAllocation
      );
      const hasSoglia = obj.sogliaScostamento !== undefined;
      const parsedLiquiditaResidua = sanitizeLiquiditaResidua(
        obj.liquiditaResidua
      );
      const parsedLiquiditaResiduaMese = sanitizeLiquiditaResiduaMese(
        obj.liquiditaResiduaMese
      );
      const hasConsideraQuoteIntere =
        typeof obj.consideraQuoteIntere === 'boolean';
      return {
        righe: Array.isArray(obj.righe)
          ? obj.righe.map((item, idx) =>
              normalizeRow((item ?? {}) as Partial<PortfolioRow>, idx)
            )
          : [],
        rendimentoPortafoglioPct: sanitizeSignedNumber(
          obj.rendimentoPortafoglioPct,
          DEFAULT_PORTFOLIO_RETURN
        ),
        rendimentoBenchmarkPct: sanitizeSignedNumber(
          obj.rendimentoBenchmarkPct,
          DEFAULT_BENCHMARK_RETURN
        ),
        dataUltimoAggiornamento: isValidIsoDate(obj.dataUltimoAggiornamento)
          ? obj.dataUltimoAggiornamento
          : today,
        ...(parsedUltimoImport ? { ultimoImport: parsedUltimoImport } : {}),
        ...(parsedTargetAllocation.length > 0
          ? { targetAllocation: parsedTargetAllocation }
          : {}),
        ...(hasSoglia
          ? {
              sogliaScostamento: sanitizeSogliaScostamento(
                obj.sogliaScostamento
              ),
            }
          : {}),
        ...(parsedLiquiditaResidua > 0
          ? { liquiditaResidua: parsedLiquiditaResidua }
          : {}),
        ...(parsedLiquiditaResiduaMese
          ? { liquiditaResiduaMese: parsedLiquiditaResiduaMese }
          : {}),
        ...(hasConsideraQuoteIntere
          ? { consideraQuoteIntere: obj.consideraQuoteIntere }
          : {}),
        notaPortafoglio:
          typeof obj.notaPortafoglio === 'string' ? obj.notaPortafoglio : '',
        consiglioPortafoglio:
          typeof obj.consiglioPortafoglio === 'string'
            ? obj.consiglioPortafoglio
            : '',
      };
    }
  } catch {
    // Fall through to clean fallback
  }

  return createEmptyPayload();
};

const loadPortfolioData = (id: string): PortfolioStoragePayload => {
  try {
    const raw = window.localStorage.getItem(`${PORTFOLIO_DATA_PREFIX}${id}`);
    return parseStoredPortfolioPayload(raw);
  } catch {
    return createEmptyPayload();
  }
};

const savePortfolioData = (
  id: string,
  payload: PortfolioStoragePayload
): void => {
  try {
    window.localStorage.setItem(
      `${PORTFOLIO_DATA_PREFIX}${id}`,
      JSON.stringify(payload)
    );
  } catch {
    // Ignore storage quota errors gracefully
  }
};

const savePortfoliosList = (list: PortfolioMeta[]): void => {
  try {
    window.localStorage.setItem(PORTFOLIOS_LIST_KEY, JSON.stringify(list));
  } catch {
    // Ignore storage quota errors gracefully
  }
};

const saveActivePortfolioId = (id: string | null): void => {
  try {
    if (id) {
      window.localStorage.setItem(ACTIVE_PORTFOLIO_KEY, id);
    } else {
      window.localStorage.removeItem(ACTIVE_PORTFOLIO_KEY);
    }
  } catch {
    // Ignore storage errors gracefully
  }
};

interface InitialPortfoliosBootstrap {
  portfolios: PortfolioMeta[];
  activePortfolioId: string | null;
  activeData: PortfolioStoragePayload;
}

const bootstrapPortfolios = (): InitialPortfoliosBootstrap => {
  try {
    const rawList = window.localStorage.getItem(PORTFOLIOS_LIST_KEY);
    const rawLegacy = window.localStorage.getItem(STORAGE_KEY);

    // 1. Existing multi-portfolio setup
    if (rawList !== null) {
      let parsedList: unknown = null;
      try {
        parsedList = JSON.parse(rawList);
      } catch {
        parsedList = null;
      }

      if (Array.isArray(parsedList)) {
        const validPortfolios: PortfolioMeta[] = [];
        const seenIds = new Set<string>();
        for (const item of parsedList) {
          const meta = sanitizePortfolioMeta(item);
          if (meta && !seenIds.has(meta.id)) {
            seenIds.add(meta.id);
            validPortfolios.push(meta);
          }
        }

        if (validPortfolios.length === 0) {
          return {
            portfolios: [],
            activePortfolioId: null,
            activeData: createEmptyPayload(),
          };
        }

        const storedActiveId =
          window.localStorage.getItem(ACTIVE_PORTFOLIO_KEY);
        const resolvedActiveId = validPortfolios.some(
          (p) => p.id === storedActiveId
        )
          ? (storedActiveId as string)
          : validPortfolios[0].id;

        if (resolvedActiveId !== storedActiveId) {
          saveActivePortfolioId(resolvedActiveId);
        }

        const activeData = loadPortfolioData(resolvedActiveId);
        return {
          portfolios: validPortfolios,
          activePortfolioId: resolvedActiveId,
          activeData,
        };
      }
    }

    // 2. One-time migration from legacy flat "portafoglio_dati" (keep legacy key intact as backup)
    if (rawLegacy !== null) {
      const migratedId = createRowId();
      const migratedMeta: PortfolioMeta = {
        id: migratedId,
        name: 'Il mio portafoglio',
        type: 'altro',
        color: 'blue',
        createdAt: new Date().toISOString(),
      };
      const migratedData = parseStoredPortfolioPayload(rawLegacy);

      savePortfoliosList([migratedMeta]);
      savePortfolioData(migratedId, migratedData);
      saveActivePortfolioId(migratedId);

      return {
        portfolios: [migratedMeta],
        activePortfolioId: migratedId,
        activeData: migratedData,
      };
    }

    // 3. Brand-new browser: initialize first empty portfolio (no hardcoded sample rows)
    const defaultId = createRowId();
    const defaultMeta: PortfolioMeta = {
      id: defaultId,
      name: 'Il mio portafoglio',
      type: 'altro',
      color: 'blue',
      createdAt: new Date().toISOString(),
    };
    const defaultData = createEmptyPayload();

    savePortfoliosList([defaultMeta]);
    savePortfolioData(defaultId, defaultData);
    saveActivePortfolioId(defaultId);

    return {
      portfolios: [defaultMeta],
      activePortfolioId: defaultId,
      activeData: defaultData,
    };
  } catch {
    const fallbackId = createRowId();
    const fallbackMeta: PortfolioMeta = {
      id: fallbackId,
      name: 'Il mio portafoglio',
      type: 'altro',
      color: 'blue',
      createdAt: new Date().toISOString(),
    };
    return {
      portfolios: [fallbackMeta],
      activePortfolioId: fallbackId,
      activeData: createEmptyPayload(),
    };
  }
};

const validatePortfolioDataObject = (
  obj: Record<string, unknown>,
  contextLabel = ''
):
  | { ok: true; data: PortfolioStoragePayload }
  | { ok: false; error: string } => {
  const prefix = contextLabel ? `${contextLabel}: ` : '';

  if (!Array.isArray(obj.righe)) {
    return {
      ok: false,
      error: `${prefix}struttura del backup non valida (manca la lista "righe").`,
    };
  }

  const validatedRows: PortfolioRow[] = [];
  for (let i = 0; i < obj.righe.length; i += 1) {
    const item = obj.righe[i];
    if (!item || typeof item !== 'object' || Array.isArray(item)) {
      return {
        ok: false,
        error: `${prefix}struttura non valida nella riga ${i + 1} del backup.`,
      };
    }
    const r = item as Record<string, unknown>;
    const quantita = Number(r.quantita);
    const prezzoCarico = Number(r.prezzoCarico);
    const prezzoAttuale = Number(r.prezzoAttuale);
    const costoAnnuoPct = Number(r.costoAnnuoPct);

    if (
      typeof r.isin !== 'string' ||
      typeof r.nome !== 'string' ||
      !isAssetCategory(r.categoria) ||
      !Number.isFinite(quantita) ||
      quantita < 0 ||
      !Number.isFinite(prezzoCarico) ||
      prezzoCarico < 0 ||
      !Number.isFinite(prezzoAttuale) ||
      prezzoAttuale < 0 ||
      !Number.isFinite(costoAnnuoPct) ||
      costoAnnuoPct < 0
    ) {
      return {
        ok: false,
        error: `${prefix}dati non validi o incompleti nella riga ${i + 1} del backup.`,
      };
    }

    const validatedMovimenti: Movimento[] = [];
    if (r.movimenti !== undefined) {
      if (!Array.isArray(r.movimenti)) {
        return {
          ok: false,
          error: `${prefix}campo "movimenti" non valido nella riga ${i + 1} del backup.`,
        };
      }

      for (let mIdx = 0; mIdx < r.movimenti.length; mIdx += 1) {
        const rawMov = r.movimenti[mIdx];
        if (!rawMov || typeof rawMov !== 'object' || Array.isArray(rawMov)) {
          return {
            ok: false,
            error: `${prefix}movimento ${mIdx + 1} non valido nella riga ${i + 1} del backup.`,
          };
        }
        const m = rawMov as Record<string, unknown>;
        const mId = typeof m.id === 'string' && m.id.trim() ? m.id.trim() : null;
        const mData = isValidIsoDate(m.data) ? m.data : null;
        const mQuantita = Number(m.quantita);
        const mPrezzo = Number(m.prezzo);
        const mCommissioni =
          m.commissioni === undefined ? 0 : Number(m.commissioni);
        const mNoteValid = m.note === undefined || typeof m.note === 'string';

        if (
          !mId ||
          !mData ||
          !Number.isFinite(mQuantita) ||
          mQuantita < 0 ||
          !Number.isFinite(mPrezzo) ||
          mPrezzo < 0 ||
          !Number.isFinite(mCommissioni) ||
          mCommissioni < 0 ||
          !mNoteValid
        ) {
          return {
            ok: false,
            error: `${prefix}dati non validi nel movimento ${mIdx + 1} della riga ${i + 1} del backup.`,
          };
        }

        const trimmedNote =
          typeof m.note === 'string' && m.note.trim()
            ? m.note.trim()
            : undefined;
        validatedMovimenti.push(
          trimmedNote !== undefined
            ? {
                id: mId,
                data: mData,
                quantita: mQuantita,
                prezzo: mPrezzo,
                commissioni: mCommissioni,
                note: trimmedNote,
              }
            : {
                id: mId,
                data: mData,
                quantita: mQuantita,
                prezzo: mPrezzo,
                commissioni: mCommissioni,
              }
        );
      }
    }

    const validatedRow: PortfolioRow = {
      id: typeof r.id === 'string' && r.id.trim() ? r.id : createRowId(),
      isin: r.isin,
      nome: r.nome,
      categoria: r.categoria,
      quantita,
      prezzoCarico,
      prezzoAttuale,
      costoAnnuoPct,
      movimenti: validatedMovimenti,
    };
    if (
      typeof r.importValidationWarning === 'string' &&
      r.importValidationWarning.trim() !== ''
    ) {
      validatedRow.importValidationWarning = r.importValidationWarning.trim();
    }
    if (r.terDaCompletare === true) {
      validatedRow.terDaCompletare = true;
    }
    if (
      r.frequenzaAcquisto === 'mensile' ||
      r.frequenzaAcquisto === 'trimestrale' ||
      r.frequenzaAcquisto === 'annuale'
    ) {
      validatedRow.frequenzaAcquisto = r.frequenzaAcquisto;
    }
    validatedRow.nota = typeof r.nota === 'string' ? r.nota : '';
    validatedRow.consiglio = typeof r.consiglio === 'string' ? r.consiglio : '';
    validatedRows.push(validatedRow);
  }

  const rendimentoPortafoglioPct =
    obj.rendimentoPortafoglioPct !== undefined
      ? Number(obj.rendimentoPortafoglioPct)
      : DEFAULT_PORTFOLIO_RETURN;
  const rendimentoBenchmarkPct =
    obj.rendimentoBenchmarkPct !== undefined
      ? Number(obj.rendimentoBenchmarkPct)
      : DEFAULT_BENCHMARK_RETURN;

  if (
    !Number.isFinite(rendimentoPortafoglioPct) ||
    !Number.isFinite(rendimentoBenchmarkPct)
  ) {
    return {
      ok: false,
      error: `${prefix}i valori di rendimento nel backup non sono numeri validi.`,
    };
  }

  const dataUltimoAggiornamento =
    obj.dataUltimoAggiornamento === undefined
      ? getTodayIsoDate()
      : isValidIsoDate(obj.dataUltimoAggiornamento)
        ? obj.dataUltimoAggiornamento
        : null;

  if (!dataUltimoAggiornamento) {
    return {
      ok: false,
      error: `${prefix}la data di ultimo aggiornamento nel backup non ha un formato valido (YYYY-MM-DD).`,
    };
  }

  const parsedUltimoImport = extractIsoDate(
    typeof obj.ultimoImport === 'string' ? obj.ultimoImport : undefined
  );
  const parsedTargetAllocation = normalizeTargetAllocation(obj.targetAllocation);
  const hasSoglia = obj.sogliaScostamento !== undefined;
  const parsedLiquiditaResidua = sanitizeLiquiditaResidua(obj.liquiditaResidua);
  const parsedLiquiditaResiduaMese = sanitizeLiquiditaResiduaMese(
    obj.liquiditaResiduaMese
  );
  const hasConsideraQuoteIntere = typeof obj.consideraQuoteIntere === 'boolean';

  return {
    ok: true,
    data: {
      righe: validatedRows,
      rendimentoPortafoglioPct,
      rendimentoBenchmarkPct,
      dataUltimoAggiornamento,
      ...(parsedUltimoImport ? { ultimoImport: parsedUltimoImport } : {}),
      ...(parsedTargetAllocation.length > 0
        ? { targetAllocation: parsedTargetAllocation }
        : {}),
      ...(hasSoglia
        ? {
            sogliaScostamento: sanitizeSogliaScostamento(
              obj.sogliaScostamento
            ),
          }
        : {}),
      ...(parsedLiquiditaResidua > 0
        ? { liquiditaResidua: parsedLiquiditaResidua }
        : {}),
      ...(parsedLiquiditaResiduaMese
        ? { liquiditaResiduaMese: parsedLiquiditaResiduaMese }
        : {}),
      ...(hasConsideraQuoteIntere
        ? { consideraQuoteIntere: obj.consideraQuoteIntere as boolean }
        : {}),
      notaPortafoglio:
        typeof obj.notaPortafoglio === 'string' ? obj.notaPortafoglio : '',
      consiglioPortafoglio:
        typeof obj.consiglioPortafoglio === 'string'
          ? obj.consiglioPortafoglio
          : '',
    },
  };
};

const parseBackupPayload = (
  rawJson: string
): { ok: true; parsed: ParsedBackup } | { ok: false; error: string } => {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    return {
      ok: false,
      error: 'Il file selezionato non è un JSON valido.',
    };
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return {
      ok: false,
      error:
        'Struttura del backup non valida: è atteso un oggetto JSON esportato da questa app.',
    };
  }

  const obj = parsed as Record<string, unknown>;

  // Multi-portfolio backup format (version 2)
  if (obj.version === 2) {
    if (!Array.isArray(obj.portfolios) || obj.portfolios.length === 0) {
      return {
        ok: false,
        error:
          'Struttura del backup v2 non valida: manca la lista "portfolios" o è vuota.',
      };
    }

    const entries: BackupV2PortfolioEntry[] = [];
    const usedIds = new Set<string>();

    for (let i = 0; i < obj.portfolios.length; i += 1) {
      const rawEntry = obj.portfolios[i];
      if (!rawEntry || typeof rawEntry !== 'object' || Array.isArray(rawEntry)) {
        return {
          ok: false,
          error: `Struttura non valida per il portafoglio ${i + 1} nel backup.`,
        };
      }
      const entryObj = rawEntry as Record<string, unknown>;
      if (
        !entryObj.meta ||
        typeof entryObj.meta !== 'object' ||
        Array.isArray(entryObj.meta)
      ) {
        return {
          ok: false,
          error: `Metadati mancanti per il portafoglio ${i + 1} nel backup.`,
        };
      }
      if (
        !entryObj.data ||
        typeof entryObj.data !== 'object' ||
        Array.isArray(entryObj.data)
      ) {
        return {
          ok: false,
          error: `Dati mancanti per il portafoglio ${i + 1} nel backup.`,
        };
      }

      const rawMeta = entryObj.meta as Record<string, unknown>;
      const name =
        typeof rawMeta.name === 'string' && rawMeta.name.trim()
          ? rawMeta.name.trim()
          : null;
      if (!name) {
        return {
          ok: false,
          error: `Nome mancante per il portafoglio ${i + 1} nel backup.`,
        };
      }

      let id =
        typeof rawMeta.id === 'string' && rawMeta.id.trim()
          ? rawMeta.id.trim()
          : createRowId();
      if (usedIds.has(id)) {
        id = createRowId();
      }
      usedIds.add(id);

      const owner =
        typeof rawMeta.owner === 'string' && rawMeta.owner.trim()
          ? rawMeta.owner.trim()
          : undefined;
      const type: PortfolioType = isPortfolioType(rawMeta.type)
        ? rawMeta.type
        : 'altro';
      const color: PortfolioColor = isPortfolioColor(rawMeta.color)
        ? rawMeta.color
        : 'blue';
      const createdAt =
        typeof rawMeta.createdAt === 'string' && rawMeta.createdAt.trim()
          ? rawMeta.createdAt
          : new Date().toISOString();

      const dataResult = validatePortfolioDataObject(
        entryObj.data as Record<string, unknown>,
        `Portafoglio "${name}"`
      );
      if (!dataResult.ok) {
        return dataResult;
      }

      const meta: PortfolioMeta = owner
        ? { id, name, owner, type, color, createdAt }
        : { id, name, type, color, createdAt };

      entries.push({ meta, data: dataResult.data });
    }

    const extractedMetaDate = (() => {
      const candidates: unknown[] = [obj.dataDati];
      if (
        obj.backup_meta &&
        typeof obj.backup_meta === 'object' &&
        !Array.isArray(obj.backup_meta)
      ) {
        const bm = obj.backup_meta as Record<string, unknown>;
        candidates.push(bm.dataDati, bm.ultimoBackup);
      }
      candidates.push(obj.exportedAt);
      for (const candidate of candidates) {
        if (
          typeof candidate === 'string' &&
          candidate.trim() &&
          !Number.isNaN(new Date(candidate.trim()).getTime())
        ) {
          return candidate.trim();
        }
      }
      return undefined;
    })();

    return {
      ok: true,
      parsed: {
        kind: 'v2',
        portfolios: entries,
        exportedAt:
          typeof obj.exportedAt === 'string' && obj.exportedAt.trim()
            ? obj.exportedAt.trim()
            : undefined,
        dataDati: extractedMetaDate,
      },
    };
  }

  // Unsupported future version
  if (obj.version !== undefined && obj.version !== 1) {
    return {
      ok: false,
      error: `Versione di backup non supportata (${String(obj.version)}).`,
    };
  }

  // Legacy flat backup format (version absent or 1)
  const legacyResult = validatePortfolioDataObject(obj);
  if (!legacyResult.ok) {
    return legacyResult;
  }

  const legacyDataDate = (() => {
    const candidates: unknown[] = [obj.dataDati];
    if (
      obj.backup_meta &&
      typeof obj.backup_meta === 'object' &&
      !Array.isArray(obj.backup_meta)
    ) {
      const bm = obj.backup_meta as Record<string, unknown>;
      candidates.push(bm.dataDati, bm.ultimoBackup);
    }
    candidates.push(obj.exportedAt, legacyResult.data.dataUltimoAggiornamento);
    for (const candidate of candidates) {
      if (
        typeof candidate === 'string' &&
        candidate.trim() &&
        !Number.isNaN(new Date(candidate.trim()).getTime())
      ) {
        return candidate.trim();
      }
    }
    return undefined;
  })();

  return {
    ok: true,
    parsed: {
      kind: 'legacy',
      data: legacyResult.data,
      exportedAt:
        typeof obj.exportedAt === 'string' && obj.exportedAt.trim()
          ? obj.exportedAt.trim()
          : undefined,
      dataDati: legacyDataDate,
    },
  };
};

interface TooltipOverlayContextValue {
  reportOpenChange: (delta: 1 | -1) => void;
  closeSignal: number;
}

const TooltipOverlayContext = createContext<TooltipOverlayContextValue>({
  reportOpenChange: () => {},
  closeSignal: 0,
});

interface InfoTooltipProps {
  label: string;
  content: React.ReactNode;
  wide?: boolean;
}

function InfoTooltip({ label, content, wide = false }: InfoTooltipProps) {
  const { reportOpenChange, closeSignal } = useContext(TooltipOverlayContext);
  const [isHovered, setIsHovered] = useState(false);
  const [isPinned, setIsPinned] = useState(false);
  const [coords, setCoords] = useState<{
    left: number;
    top: number;
    placement: 'top' | 'bottom';
  } | null>(null);
  const containerRef = useRef<HTMLSpanElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const tooltipRef = useRef<HTMLDivElement | null>(null);
  const lastTouchTimeRef = useRef<number>(0);

  const isVisible = isHovered || isPinned;

  useEffect(() => {
    if (!isVisible) return;
    reportOpenChange(1);
    return () => {
      reportOpenChange(-1);
    };
  }, [isVisible, reportOpenChange]);

  useEffect(() => {
    if (closeSignal === 0) return;
    setIsPinned(false);
    setIsHovered(false);
  }, [closeSignal]);

  const updatePosition = useCallback(() => {
    const btn = triggerRef.current;
    if (!btn) return;
    const rect = btn.getBoundingClientRect();
    const halfWidth = wide ? 156 : 128;
    const clampedLeft = Math.min(
      Math.max(rect.left + rect.width / 2, halfWidth + 12),
      window.innerWidth - halfWidth - 12
    );
    const showBelow = rect.top < 210;
    setCoords({
      left: clampedLeft,
      top: showBelow ? rect.bottom + 8 : rect.top - 8,
      placement: showBelow ? 'bottom' : 'top',
    });
  }, [wide]);

  useEffect(() => {
    if (!isVisible) return;
    updatePosition();

    const handleOutside = (e: Event) => {
      const target = e.target as Node | null;
      if (
        containerRef.current?.contains(target) ||
        tooltipRef.current?.contains(target)
      ) {
        return;
      }
      setIsPinned(false);
      setIsHovered(false);
    };

    const handleScrollOrResize = () => {
      setIsPinned(false);
      setIsHovered(false);
    };

    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('touchstart', handleOutside, { passive: true });
    window.addEventListener('scroll', handleScrollOrResize, true);
    window.addEventListener('resize', handleScrollOrResize);

    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('touchstart', handleOutside);
      window.removeEventListener('scroll', handleScrollOrResize, true);
      window.removeEventListener('resize', handleScrollOrResize);
    };
  }, [isVisible, updatePosition]);

  const tooltipNode =
    isVisible && coords ? (
      <div
        ref={tooltipRef}
        role="tooltip"
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
        style={{
          left: `${coords.left}px`,
          top: `${coords.top}px`,
          transform:
            coords.placement === 'top'
              ? 'translate(-50%, -100%)'
              : 'translate(-50%, 0)',
        }}
        className={`fixed z-[60] rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-left text-xs font-normal leading-relaxed text-slate-700 shadow-lg dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 ${
          wide ? 'w-[290px] sm:w-[312px]' : 'w-[256px]'
        }`}
      >
        {content}
      </div>
    ) : null;

  return (
    <span
      ref={containerRef}
      className="relative inline-flex shrink-0 items-center"
      onMouseEnter={() => {
        if (Date.now() - lastTouchTimeRef.current < 500) return;
        updatePosition();
        setIsHovered(true);
      }}
      onMouseLeave={() => {
        setIsHovered(false);
      }}
    >
      <button
        ref={triggerRef}
        type="button"
        aria-label={label}
        aria-expanded={isVisible}
        onTouchStart={() => {
          lastTouchTimeRef.current = Date.now();
        }}
        onClick={(e) => {
          e.stopPropagation();
          updatePosition();
          setIsPinned((prev) => {
            if (prev) {
              setIsHovered(false);
            }
            return !prev;
          });
        }}
        className="inline-flex h-5 w-5 cursor-pointer items-center justify-center rounded-full text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-slate-900 dark:text-slate-400 dark:hover:bg-slate-700 dark:hover:text-[#C4A55A] dark:focus-visible:outline-[#C4A55A]"
      >
        <HelpCircle className="h-3.5 w-3.5" aria-hidden="true" />
      </button>

      {tooltipNode &&
        typeof document !== 'undefined' &&
        createPortal(tooltipNode, document.body)}
    </span>
  );
}

interface TooltipHeaderCellProps {
  ariaSort?: React.AriaAttributes['aria-sort'];
  className: string;
  tooltipContent: React.ReactNode;
  wide?: boolean;
  children: React.ReactNode;
}

function TooltipHeaderCell({
  ariaSort,
  className,
  tooltipContent,
  wide = false,
  children,
}: TooltipHeaderCellProps) {
  const { reportOpenChange, closeSignal } = useContext(TooltipOverlayContext);
  const [isVisible, setIsVisible] = useState(false);
  const [coords, setCoords] = useState<{
    left: number;
    top: number;
    placement: 'top' | 'bottom';
  } | null>(null);
  const thRef = useRef<HTMLTableCellElement | null>(null);
  const tooltipRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!isVisible) return;
    reportOpenChange(1);
    return () => {
      reportOpenChange(-1);
    };
  }, [isVisible, reportOpenChange]);

  useEffect(() => {
    if (closeSignal === 0) return;
    setIsVisible(false);
  }, [closeSignal]);

  const updatePosition = useCallback(() => {
    const el = thRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const halfWidth = wide ? 156 : 128;
    const clampedLeft = Math.min(
      Math.max(rect.left + rect.width / 2, halfWidth + 12),
      window.innerWidth - halfWidth - 12
    );
    const showBelow = rect.top < 210;
    setCoords({
      left: clampedLeft,
      top: showBelow ? rect.bottom + 8 : rect.top - 8,
      placement: showBelow ? 'bottom' : 'top',
    });
  }, [wide]);

  useEffect(() => {
    if (!isVisible) return;
    updatePosition();

    const handleOutside = (e: Event) => {
      const target = e.target as Node | null;
      if (
        thRef.current?.contains(target) ||
        tooltipRef.current?.contains(target)
      ) {
        return;
      }
      setIsVisible(false);
    };

    const handleScrollOrResize = () => {
      setIsVisible(false);
    };

    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('touchstart', handleOutside, { passive: true });
    window.addEventListener('scroll', handleScrollOrResize, true);
    window.addEventListener('resize', handleScrollOrResize);

    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('touchstart', handleOutside);
      window.removeEventListener('scroll', handleScrollOrResize, true);
      window.removeEventListener('resize', handleScrollOrResize);
    };
  }, [isVisible, updatePosition]);

  const tooltipNode =
    isVisible && coords ? (
      <div
        ref={tooltipRef}
        role="tooltip"
        onMouseEnter={() => setIsVisible(true)}
        onMouseLeave={() => setIsVisible(false)}
        style={{
          left: `${coords.left}px`,
          top: `${coords.top}px`,
          transform:
            coords.placement === 'top'
              ? 'translate(-50%, -100%)'
              : 'translate(-50%, 0)',
        }}
        className={`fixed z-[60] rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-left text-xs font-normal leading-relaxed text-slate-700 shadow-lg dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 ${
          wide ? 'w-[290px] sm:w-[312px]' : 'w-[256px]'
        }`}
      >
        {tooltipContent}
      </div>
    ) : null;

  return (
    <th
      ref={thRef}
      aria-sort={ariaSort}
      onMouseEnter={() => {
        updatePosition();
        setIsVisible(true);
      }}
      onMouseLeave={() => {
        setIsVisible(false);
      }}
      className={`${className} cursor-help`}
    >
      {children}
      {tooltipNode &&
        typeof document !== 'undefined' &&
        createPortal(tooltipNode, document.body)}
    </th>
  );
}

interface EditableNameCellProps {
  value: string;
  onChange: (nextValue: string) => void;
  compact?: boolean;
}

function EditableNameCell({
  value,
  onChange,
  compact = false,
}: EditableNameCellProps) {
  return (
    <input
      type="text"
      value={value}
      title={value || 'Nome strumento'}
      placeholder="Nome strumento"
      aria-label="Nome strumento"
      onChange={(e) => onChange(e.target.value)}
      className={`w-full rounded-md border border-slate-200 bg-white px-2 text-slate-900 placeholder:text-slate-400 transition-colors hover:border-slate-300 focus:border-slate-900 focus:outline-none dark:border-slate-600 dark:bg-slate-700 dark:text-slate-100 dark:placeholder:text-slate-400 dark:hover:border-slate-500 dark:focus:border-[#C4A55A] ${
        compact
          ? 'min-w-[220px] py-1 text-base'
          : 'overflow-hidden text-ellipsis py-1.5 text-sm'
      }`}
    />
  );
}

interface ConfirmModalProps {
  title: string;
  description: string;
  confirmLabel?: string;
  destructive?: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}

function ConfirmModal({
  title,
  description,
  confirmLabel = 'Conferma',
  destructive = true,
  onCancel,
  onConfirm,
}: ConfirmModalProps) {
  const pointerDownOnBackdropRef = useRef(false);

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, []);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-modal-title"
      aria-describedby="confirm-modal-desc"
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
      className="fixed inset-0 z-[65] flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[1px] dark:bg-black/70"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-700 dark:bg-slate-800"
      >
        <h3
          id="confirm-modal-title"
          className="text-lg font-semibold text-slate-900 dark:text-slate-100"
        >
          {title}
        </h3>
        <p
          id="confirm-modal-desc"
          className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400"
        >
          {description}
        </p>

        <div className="mt-6 flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onCancel}
            className="inline-flex min-h-[40px] shrink-0 cursor-pointer items-center justify-center whitespace-nowrap rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-200 dark:hover:bg-slate-600 dark:hover:text-slate-100"
          >
            Annulla
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className={`inline-flex min-h-[40px] shrink-0 cursor-pointer items-center justify-center whitespace-nowrap rounded-lg px-4 py-2 text-sm font-medium text-white transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900 ${
              destructive
                ? 'bg-red-600 hover:bg-red-700'
                : 'bg-slate-900 hover:bg-slate-800 dark:bg-[#C4A55A] dark:text-slate-900 dark:hover:bg-[#D4A574]'
            }`}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

interface NumericInputProps {
  id?: string;
  value: number;
  onChange: (nextValue: number) => void;
  ariaLabel: string;
  allowNegative?: boolean;
  placeholder?: string;
  className?: string;
  suffix?: string;
  step?: string;
}

function NumericInput({
  id,
  value,
  onChange,
  ariaLabel,
  allowNegative = false,
  placeholder = '0,00',
  className = '',
  suffix,
  step = '0.01',
}: NumericInputProps) {
  const formatDisplayValue = (num: number): string => {
    const safe = Number.isFinite(num) ? num : 0;
    const formatted = formatItalianDecimal(safe);
    return safe < -0.004 ? `-${formatted}` : formatted;
  };

  const formatForEditing = (num: number): string => {
    const safe = Number.isFinite(num) ? num : 0;
    const rounded2 = Math.round((safe + Number.EPSILON) * 100) / 100;
    if (Math.abs(safe - rounded2) > 1e-9) {
      return String(safe).replace('.', ',');
    }
    return safe.toFixed(2).replace('.', ',');
  };

  const [draft, setDraft] = useState<string>(() => formatDisplayValue(value));
  const [isFocused, setIsFocused] = useState(false);
  const selectOnNextMouseUpRef = useRef(false);

  useEffect(() => {
    if (!isFocused) {
      setDraft(formatDisplayValue(value));
    }
  }, [value, isFocused]);

  const handleMouseDown = (e: React.MouseEvent<HTMLInputElement>) => {
    selectOnNextMouseUpRef.current = document.activeElement !== e.currentTarget;
  };

  const handleMouseUp = (e: React.MouseEvent<HTMLInputElement>) => {
    if (selectOnNextMouseUpRef.current) {
      e.preventDefault();
      selectOnNextMouseUpRef.current = false;
      e.currentTarget.select();
    }
  };

  const handleFocus = (e: React.FocusEvent<HTMLInputElement>) => {
    const target = e.currentTarget;
    setIsFocused(true);
    setDraft(formatForEditing(value));
    target.select();
    requestAnimationFrame(() => {
      if (document.activeElement === target) {
        target.select();
      }
    });
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value;
    setDraft(raw);

    const cleaned = raw
      .replace(/\u00A0/g, ' ')
      .replace(/[^0-9.,+\-]/g, '')
      .trim();
    if (cleaned === '' || cleaned === '-' || cleaned === ',' || cleaned === '.') {
      if (cleaned === '') onChange(0);
      return;
    }

    // Support Italian format: "1.234,56", "10.000" (thousands), "10,55", "1000"
    const lastComma = cleaned.lastIndexOf(',');
    const lastDot = cleaned.lastIndexOf('.');
    let normalized = cleaned;
    if (lastComma !== -1 && lastDot !== -1) {
      normalized =
        lastComma > lastDot
          ? cleaned.replace(/\./g, '').replace(',', '.')
          : cleaned.replace(/,/g, '');
    } else if (lastComma !== -1) {
      const commaCount = (cleaned.match(/,/g) ?? []).length;
      normalized =
        commaCount > 1 ? cleaned.replace(/,/g, '') : cleaned.replace(',', '.');
    } else if (lastDot !== -1) {
      const dotCount = (cleaned.match(/\./g) ?? []).length;
      if (dotCount > 1) {
        normalized = cleaned.replace(/\./g, '');
      } else {
        const beforeDot = cleaned.slice(0, lastDot).replace(/^[+-]/, '');
        const afterDot = cleaned.slice(lastDot + 1);
        if (
          afterDot.length === 3 &&
          /^\d{3}$/.test(afterDot) &&
          beforeDot.length >= 1 &&
          beforeDot !== '0'
        ) {
          normalized = cleaned.replace(/\./g, '');
        }
      }
    }

    const parsed = Number(normalized);
    if (Number.isFinite(parsed)) {
      if (!allowNegative && parsed < 0) {
        onChange(0);
      } else {
        onChange(parsed);
      }
    }
  };

  const handleBlur = () => {
    selectOnNextMouseUpRef.current = false;
    setIsFocused(false);
    setDraft(formatDisplayValue(value));
  };

  return (
    <div className="relative flex w-full items-center">
      <input
        id={id}
        type="text"
        inputMode="decimal"
        step={step}
        aria-label={ariaLabel}
        placeholder={placeholder}
        value={draft}
        onMouseDown={handleMouseDown}
        onMouseUp={handleMouseUp}
        onFocus={handleFocus}
        onChange={handleChange}
        onBlur={handleBlur}
        className={className}
      />
      {suffix && (
        <span className="pointer-events-none absolute right-1.5 font-mono text-xs text-slate-400">
          {suffix}
        </span>
      )}
    </div>
  );
}

interface AllocationDatum {
  name: AssetCategory;
  value: number;
  sharePct: number;
  color: string;
}

interface CustomTooltipProps {
  active?: boolean;
  payload?: Array<{ payload: AllocationDatum }>;
}

function AllocationTooltip({ active, payload }: CustomTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;
  const item = payload[0].payload;

  return (
    <div className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs shadow-sm dark:border-slate-700 dark:bg-slate-800">
      <div className="flex items-center gap-2 font-semibold text-slate-900 dark:text-slate-100">
        <span
          className="inline-block h-2.5 w-2.5 rounded-sm"
          style={{ backgroundColor: item.color }}
          aria-hidden="true"
        />
        <span>{item.name}</span>
      </div>
      <div className="mt-1 flex items-center justify-between gap-4 font-mono tabular-nums text-slate-600 dark:text-slate-400">
        <span>{formatEuro(item.value)}</span>
        <span className="font-medium text-slate-900 dark:text-slate-100">
          {formatPercent(item.sharePct)}
        </span>
      </div>
    </div>
  );
}

function SaveToast({ visible }: { visible: boolean }) {
  const [shouldRender, setShouldRender] = useState(false);
  const [phase, setPhase] = useState<'enter' | 'shown' | 'exit'>('enter');
  const mountedRef = useRef(false);
  const unmountTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const raf1Ref = useRef<number | null>(null);
  const raf2Ref = useRef<number | null>(null);

  useEffect(() => {
    if (unmountTimerRef.current) {
      clearTimeout(unmountTimerRef.current);
      unmountTimerRef.current = null;
    }
    if (raf1Ref.current !== null) {
      cancelAnimationFrame(raf1Ref.current);
      raf1Ref.current = null;
    }
    if (raf2Ref.current !== null) {
      cancelAnimationFrame(raf2Ref.current);
      raf2Ref.current = null;
    }

    if (visible) {
      if (!mountedRef.current) {
        mountedRef.current = true;
        setShouldRender(true);
        setPhase('enter');
        raf1Ref.current = requestAnimationFrame(() => {
          raf2Ref.current = requestAnimationFrame(() => {
            setPhase('shown');
          });
        });
      } else {
        setPhase('shown');
      }
    } else if (mountedRef.current) {
      setPhase('exit');
      unmountTimerRef.current = setTimeout(() => {
        mountedRef.current = false;
        setShouldRender(false);
      }, 200);
    }
  }, [visible]);

  useEffect(() => {
    return () => {
      if (unmountTimerRef.current) clearTimeout(unmountTimerRef.current);
      if (raf1Ref.current !== null) cancelAnimationFrame(raf1Ref.current);
      if (raf2Ref.current !== null) cancelAnimationFrame(raf2Ref.current);
    };
  }, []);

  if (!shouldRender) return null;

  const animationClasses =
    phase === 'enter'
      ? '-translate-y-5 opacity-0 duration-200 ease-out'
      : phase === 'shown'
        ? 'translate-y-0 opacity-100 duration-200 ease-out'
        : 'translate-y-0 opacity-0 duration-200 ease-in';

  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed top-4 left-1/2 z-[70] -translate-x-1/2"
    >
      <div
        className={`flex items-center gap-2 rounded-lg bg-green-600 px-4 py-2 text-sm font-semibold text-white shadow-lg transition-[transform,opacity] dark:bg-[#C4A55A] dark:text-slate-900 ${animationClasses}`}
      >
        <Check className="h-4 w-4 shrink-0 stroke-[2.5]" aria-hidden="true" />
        <span>Salvato</span>
      </div>
    </div>
  );
}

interface PortfolioSelectorProps {
  portfolios: PortfolioMeta[];
  activePortfolio: PortfolioMeta;
  isOpen: boolean;
  isActive?: boolean;
  onOpenChange: (open: boolean) => void;
  compact?: boolean;
  align?: 'left' | 'right';
  onSelect: (id: string) => void;
  onCreateClick: () => void;
  onEditClick: (meta: PortfolioMeta) => void;
  onDeleteClick: (meta: PortfolioMeta) => void;
  onGoToDashboard?: () => void;
}

function PortfolioSelector({
  portfolios,
  activePortfolio,
  isOpen,
  isActive = false,
  onOpenChange,
  compact = false,
  align = 'left',
  onSelect,
  onCreateClick,
  onEditClick,
  onDeleteClick,
  onGoToDashboard,
}: PortfolioSelectorProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const dropdownRef = useRef<HTMLDivElement | null>(null);
  const [dropdownCoords, setDropdownCoords] = useState<{
    top: number;
    left: number;
  } | null>(null);
  const isHighlighted = isOpen || isActive;

  useLayoutEffect(() => {
    if (!isOpen) {
      setDropdownCoords(null);
      return;
    }

    const updatePosition = () => {
      const triggerEl = containerRef.current;
      if (!triggerEl) return;
      const rect = triggerEl.getBoundingClientRect();
      const margin = 16;
      const dropdownWidth = Math.min(320, window.innerWidth - margin * 2);
      const rawLeft =
        align === 'right' ? rect.right - dropdownWidth : rect.left;
      const clampedLeft = Math.max(
        margin,
        Math.min(rawLeft, window.innerWidth - dropdownWidth - margin)
      );
      setDropdownCoords({
        top: Math.round(rect.bottom + 6),
        left: Math.round(clampedLeft),
      });
    };

    updatePosition();
    window.addEventListener('resize', updatePosition);
    window.addEventListener('scroll', updatePosition, true);
    return () => {
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', updatePosition, true);
    };
  }, [isOpen, align]);

  useEffect(() => {
    if (!isOpen) return;

    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        containerRef.current &&
        !containerRef.current.contains(target) &&
        (!dropdownRef.current || !dropdownRef.current.contains(target))
      ) {
        onOpenChange(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isOpen, onOpenChange]);

  return (
    <div ref={containerRef} className="relative inline-block">
      <button
        type="button"
        onClick={() => onOpenChange(!isOpen)}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        title={`Portafoglio attivo: ${activePortfolio.name}${
          activePortfolio.owner ? ` · ${activePortfolio.owner}` : ''
        }`}
        className={`flex cursor-pointer items-center gap-2 rounded-lg transition-all duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900 dark:focus-visible:outline-[#C4A55A] ${
          compact
            ? isHighlighted
              ? 'max-w-[200px] border border-dashed border-blue-500 bg-white px-3 py-2 text-base font-semibold text-blue-700 shadow-sm hover:bg-blue-50/40 dark:border-[#C4A55A] dark:bg-slate-800 dark:text-[#C4A55A] dark:hover:bg-slate-700 sm:max-w-[250px] xl:max-w-[300px]'
              : 'max-w-[200px] border border-dashed border-slate-400 bg-white px-3 py-2 text-base font-medium text-slate-700 shadow-sm hover:border-blue-500 hover:text-blue-700 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 dark:hover:border-[#C4A55A] dark:hover:text-[#C4A55A] sm:max-w-[250px] xl:max-w-[300px]'
            : 'min-h-[42px] max-w-full border border-slate-300 bg-white px-3.5 py-2 text-sm font-semibold text-slate-900 shadow-xs hover:border-slate-400 hover:bg-slate-50 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-100 dark:hover:border-slate-500 dark:hover:bg-slate-600 sm:max-w-[380px]'
        }`}
      >
        {compact ? (
          <Briefcase
            size={18}
            strokeWidth={2}
            className={`shrink-0 ${isHighlighted ? 'text-blue-700 dark:text-[#C4A55A]' : 'text-slate-600 dark:text-slate-400'}`}
            aria-hidden={true}
          />
        ) : (
          <span
            className={`inline-block h-2.5 w-2.5 shrink-0 rounded-full ${PORTFOLIO_COLOR_DOT_MAP[activePortfolio.color]}`}
            aria-hidden="true"
          />
        )}
        <span className="truncate">
          {activePortfolio.name}
          {compact && activePortfolio.owner && (
            <span
              className={`text-sm font-normal ${
                isHighlighted
                  ? 'text-blue-600 dark:text-[#C4A55A]/80'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              {' '}
              · {activePortfolio.owner}
            </span>
          )}
        </span>
        {!compact && activePortfolio.owner && (
          <span className="hidden truncate text-xs font-normal text-slate-500 dark:text-slate-400 sm:inline">
            ({activePortfolio.owner})
          </span>
        )}
        {!compact && (
          <span className="shrink-0 rounded border border-slate-200 bg-slate-100 px-1.5 py-0.5 text-[11px] font-medium text-slate-600 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-300">
            {PORTFOLIO_TYPE_BADGE_MAP[activePortfolio.type]}
          </span>
        )}
        <ChevronDown
          size={16}
          strokeWidth={2}
          className={`shrink-0 transition-transform duration-150 ${
            isOpen
              ? 'rotate-180 text-blue-700 dark:text-[#C4A55A]'
              : isHighlighted
                ? 'text-blue-700 dark:text-[#C4A55A]'
                : 'text-slate-600 dark:text-slate-400'
          }`}
          aria-hidden={true}
        />
      </button>

      {isOpen &&
        dropdownCoords &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={dropdownRef}
            role="listbox"
            aria-label="Seleziona portafoglio"
            style={{
              top: dropdownCoords.top,
              left: dropdownCoords.left,
            }}
            className="pointer-events-auto fixed z-[100] w-80 max-w-[calc(100vw-2rem)] overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl dark:border-slate-700 dark:bg-slate-800"
          >
          <div className="max-h-72 overflow-y-auto py-1.5">
            {portfolios.map((meta) => {
              const isActive = meta.id === activePortfolio.id;
              return (
                <div
                  key={meta.id}
                  role="option"
                  aria-selected={isActive}
                  onClick={() => {
                    onSelect(meta.id);
                    onOpenChange(false);
                  }}
                  className={`group flex cursor-pointer items-center justify-between gap-2 px-3 py-2 text-sm transition-colors ${
                    isActive
                      ? 'bg-slate-100 text-slate-900 dark:bg-slate-700 dark:text-slate-100'
                      : 'text-slate-700 hover:bg-slate-50 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-700/60 dark:hover:text-slate-100'
                  }`}
                >
                  <div className="flex min-w-0 flex-1 items-center gap-2.5">
                    <span
                      className={`inline-block h-2.5 w-2.5 shrink-0 rounded-full ${PORTFOLIO_COLOR_DOT_MAP[meta.color]}`}
                      aria-hidden="true"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span
                          className={`truncate ${
                            isActive ? 'font-semibold' : 'font-medium'
                          }`}
                        >
                          {meta.name}
                        </span>
                        <span className="shrink-0 rounded border border-slate-200 bg-white px-1.5 py-0.5 text-[10px] font-medium text-slate-600 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-300">
                          {PORTFOLIO_TYPE_BADGE_MAP[meta.type]}
                        </span>
                      </div>
                      {meta.owner && (
                        <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                          {meta.owner}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-1 opacity-100 transition-opacity sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onOpenChange(false);
                        onEditClick(meta);
                      }}
                      aria-label={`Modifica portafoglio ${meta.name}`}
                      title="Rinomina / modifica"
                      className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-md text-slate-500 transition-colors hover:bg-slate-200 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-slate-900 dark:text-slate-400 dark:hover:bg-slate-600 dark:hover:text-slate-100"
                    >
                      <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onOpenChange(false);
                        onDeleteClick(meta);
                      }}
                      aria-label={`Elimina portafoglio ${meta.name}`}
                      title="Elimina portafoglio"
                      className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-md text-slate-500 transition-colors hover:bg-red-100 hover:text-red-700 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-red-600 dark:text-slate-400 dark:hover:bg-red-950/60 dark:hover:text-red-400"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="space-y-1 border-t border-slate-200 bg-slate-50/70 p-1.5 dark:border-slate-700 dark:bg-slate-900/50">
            <button
              type="button"
              onClick={() => {
                onOpenChange(false);
                onCreateClick();
              }}
              className="flex w-full cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 text-left text-sm font-semibold text-slate-900 transition-colors hover:bg-slate-200/70 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-slate-900 dark:text-[#C4A55A] dark:hover:bg-slate-700"
            >
              <Plus
                size={18}
                strokeWidth={2}
                className="shrink-0 text-slate-600 dark:text-[#C4A55A]"
                aria-hidden={true}
              />
              <span>Nuovo portafoglio</span>
            </button>

            {onGoToDashboard && (
              <button
                type="button"
                onClick={() => {
                  onOpenChange(false);
                  onGoToDashboard();
                }}
                className="flex w-full cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 text-left text-sm font-medium text-slate-700 transition-colors hover:bg-slate-200/70 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-slate-900 dark:text-slate-300 dark:hover:bg-slate-700 dark:hover:text-slate-100"
              >
                <Home
                  size={18}
                  strokeWidth={2}
                  className="shrink-0 text-slate-600 dark:text-slate-400"
                  aria-hidden={true}
                />
                <span>Vai alla Dashboard</span>
              </button>
            )}
          </div>
          </div>,
          document.body
        )}
    </div>
  );
}

interface PortfolioFormModalProps {
  mode: 'create' | 'rename';
  initialMeta?: PortfolioMeta;
  onCancel: () => void;
  onSubmit: (values: {
    name: string;
    owner?: string;
    type: PortfolioType;
    color: PortfolioColor;
  }) => void;
}

function PortfolioFormModal({
  mode,
  initialMeta,
  onCancel,
  onSubmit,
}: PortfolioFormModalProps) {
  const [name, setName] = useState(initialMeta?.name ?? '');
  const [owner, setOwner] = useState(initialMeta?.owner ?? '');
  const [type, setType] = useState<PortfolioType>(initialMeta?.type ?? 'altro');
  const [color, setColor] = useState<PortfolioColor>(
    initialMeta?.color ?? 'blue'
  );
  const [error, setError] = useState<string | null>(null);
  const nameInputRef = useRef<HTMLInputElement | null>(null);
  const pointerDownOnBackdropRef = useRef(false);

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    nameInputRef.current?.focus();

    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, []);

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = name.trim();
    if (!trimmedName) {
      setError('Inserisci un nome per il portafoglio.');
      nameInputRef.current?.focus();
      return;
    }
    const trimmedOwner = owner.trim();
    onSubmit({
      name: trimmedName,
      owner: trimmedOwner || undefined,
      type,
      color,
    });
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="portfolio-form-modal-title"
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
        className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-700 dark:bg-slate-800"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3
              id="portfolio-form-modal-title"
              className="text-lg font-semibold text-slate-900 dark:text-slate-100"
            >
              {mode === 'create'
                ? 'Nuovo portafoglio'
                : 'Modifica portafoglio'}
            </h3>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              {mode === 'create'
                ? 'Crea uno spazio separato per un familiare o per il tuo PAC.'
                : 'Aggiorna nome, proprietario, tipo o colore senza modificare i dati salvati.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Chiudi"
            className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-700 dark:hover:text-slate-200"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleFormSubmit} className="mt-5 space-y-4">
          <div>
            <label
              htmlFor="portfolio-name-input"
              className="block text-sm font-medium text-slate-700 dark:text-slate-300"
            >
              Nome <span className="text-red-600 dark:text-red-400">*</span>
            </label>
            <input
              ref={nameInputRef}
              id="portfolio-name-input"
              type="text"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (error) setError(null);
              }}
              placeholder="es. Mio PAC"
              className={`mt-1.5 w-full rounded-lg border px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none dark:bg-slate-700 dark:text-slate-100 dark:placeholder:text-slate-400 ${
                error
                  ? 'border-red-500 focus:border-red-600'
                  : 'border-slate-300 focus:border-slate-900 dark:border-slate-600 dark:focus:border-[#C4A55A]'
              }`}
            />
            {error && (
              <p className="mt-1 text-xs font-medium text-red-600 dark:text-red-400">{error}</p>
            )}
          </div>

          <div>
            <label
              htmlFor="portfolio-owner-input"
              className="block text-sm font-medium text-slate-700 dark:text-slate-300"
            >
              Proprietario{' '}
              <span className="text-xs font-normal text-slate-400 dark:text-slate-500">
                (opzionale)
              </span>
            </label>
            <input
              id="portfolio-owner-input"
              type="text"
              value={owner}
              onChange={(e) => setOwner(e.target.value)}
              placeholder="es. Marco"
              className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none dark:border-slate-600 dark:bg-slate-700 dark:text-slate-100 dark:placeholder:text-slate-400 dark:focus:border-[#C4A55A]"
            />
          </div>

          <fieldset>
            <legend className="block text-sm font-medium text-slate-700 dark:text-slate-300">
              Tipo
            </legend>
            <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-3">
              {PORTFOLIO_TYPE_OPTIONS.map((opt) => {
                const checked = type === opt.value;
                return (
                  <label
                    key={opt.value}
                    className={`flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-xs font-medium transition-colors ${
                      checked
                        ? 'border-slate-900 bg-slate-900 text-white dark:border-[#C4A55A] dark:bg-[#C4A55A] dark:text-slate-900'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-200 dark:hover:bg-slate-600'
                    }`}
                  >
                    <input
                      type="radio"
                      name="portfolio-type"
                      value={opt.value}
                      checked={checked}
                      onChange={() => setType(opt.value)}
                      className="sr-only"
                    />
                    <span
                      className={`inline-flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-full border ${
                        checked
                          ? 'border-white bg-white dark:border-slate-900 dark:bg-slate-900'
                          : 'border-slate-400 bg-white dark:border-slate-500 dark:bg-slate-800'
                      }`}
                      aria-hidden="true"
                    >
                      {checked && (
                        <span className="h-1.5 w-1.5 rounded-full bg-slate-900 dark:bg-[#C4A55A]" />
                      )}
                    </span>
                    <span className="truncate">{opt.label}</span>
                  </label>
                );
              })}
            </div>
          </fieldset>

          <div>
            <span className="block text-sm font-medium text-slate-700 dark:text-slate-300">
              Colore
            </span>
            <div className="mt-2 flex flex-wrap items-center gap-3">
              {PORTFOLIO_COLOR_PRESETS.map((preset) => {
                const selected = color === preset.value;
                return (
                  <button
                    key={preset.value}
                    type="button"
                    onClick={() => setColor(preset.value)}
                    aria-label={preset.label}
                    aria-pressed={selected}
                    title={preset.label}
                    className={`inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full transition-transform hover:scale-105 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900 dark:ring-offset-slate-800 ${
                      selected
                        ? `ring-2 ${preset.ringClass} ring-offset-2`
                        : 'ring-1 ring-slate-200 dark:ring-slate-600'
                    }`}
                  >
                    <span
                      className={`h-6 w-6 rounded-full ${preset.dotClass}`}
                      aria-hidden="true"
                    />
                  </button>
                );
              })}
            </div>
          </div>

          <div className="mt-6 flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onCancel}
              className="inline-flex min-h-[40px] shrink-0 cursor-pointer items-center justify-center whitespace-nowrap rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-200 dark:hover:bg-slate-600 dark:hover:text-slate-100"
            >
              Annulla
            </button>
            <button
              type="submit"
              className="inline-flex min-h-[40px] shrink-0 cursor-pointer items-center justify-center whitespace-nowrap rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900 dark:bg-[#C4A55A] dark:text-slate-900 dark:hover:bg-[#D4A574]"
            >
              {mode === 'create' ? 'Crea' : 'Salva'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface MovementsModalProps {
  row: PortfolioRow;
  onClose: () => void;
  onAddClick: () => void;
  onRequestEditMovement: (movimento: Movimento) => void;
  onRequestDeleteMovement: (movimento: Movimento) => void;
}

function MovementsModal({
  row,
  onClose,
  onAddClick,
  onRequestEditMovement,
  onRequestDeleteMovement,
}: MovementsModalProps) {
  const pointerDownOnBackdropRef = useRef(false);

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, []);

  const sortedMovimenti = useMemo(
    () => [...row.movimenti].sort((a, b) => a.data.localeCompare(b.data)),
    [row.movimenti]
  );

  const isBondPct = isBondPercentageRow(row.categoria, row.nome);

  const totals = useMemo(() => {
    const priceFactor = isBondPct ? 0.01 : 1;
    const quantitaTotale = sortedMovimenti.reduce(
      (acc, m) => acc + m.quantita,
      0
    );
    const investitoTotale = sortedMovimenti.reduce(
      (acc, m) => acc + computeMovimentoControvalore(m, isBondPct),
      0
    );
    const pmc =
      quantitaTotale > 0 ? investitoTotale / quantitaTotale / priceFactor : 0;
    return { quantitaTotale, investitoTotale, pmc };
  }, [sortedMovimenti, isBondPct]);

  const titleLabel = getRowDisplayLabel(row);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="movements-modal-title"
      onPointerDown={(e) => {
        if (e.target === e.currentTarget) {
          pointerDownOnBackdropRef.current = true;
        }
      }}
      onPointerUp={(e) => {
        if (e.target === e.currentTarget && pointerDownOnBackdropRef.current) {
          onClose();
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
        className="flex max-h-[90vh] w-full max-w-3xl flex-col rounded-xl border border-slate-200 bg-white shadow-xl dark:border-slate-700 dark:bg-slate-800"
      >
        {/* Modal Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-6 py-4 dark:border-slate-700">
          <div className="min-w-0 flex-1">
            <h3
              id="movements-modal-title"
              className="truncate text-lg font-semibold text-slate-900 dark:text-slate-100"
            >
              Movimenti – {titleLabel}
            </h3>
            {row.isin.trim() &&
              row.isin.trim() !== '[ISIN]' &&
              titleLabel !== row.isin.trim() && (
                <p className="mt-0.5 font-mono text-xs text-slate-500 dark:text-slate-400">
                  {row.isin.trim()}
                </p>
              )}
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={onAddClick}
              className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg bg-blue-600 px-3 py-2 text-sm font-medium text-white transition-all duration-150 hover:bg-blue-700 hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:bg-[#C4A55A] dark:text-slate-900 dark:hover:bg-[#D4A574]"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Aggiungi acquisto</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Chiudi modale movimenti"
              className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-700 dark:hover:text-slate-200"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto px-6 py-4">
          {sortedMovimenti.length === 0 ? (
            <div className="rounded-lg border border-dashed border-slate-200 bg-slate-50 px-6 py-10 text-center dark:border-slate-700 dark:bg-slate-900/40">
              <p className="text-sm font-medium text-slate-700 dark:text-slate-200">
                Nessun movimento
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Usa &ldquo;+ Aggiungi acquisto&rdquo; per registrare il primo acquisto di questo strumento.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-700">
              <table className="w-full min-w-[580px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-300">
                    <th className="px-3 py-2.5">Data</th>
                    <th className="px-3 py-2.5 text-right">Quantità</th>
                    <th className="px-3 py-2.5 text-right">Prezzo (€)</th>
                    <th className="px-3 py-2.5 text-right">Commissioni (€)</th>
                    <th className="px-3 py-2.5 text-right">Controvalore (€)</th>
                    <th className="px-3 py-2.5 text-center">Azioni</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-700">
                  {sortedMovimenti.map((m) => {
                    const controvalore = computeMovimentoControvalore(
                      m,
                      isBondPct
                    );
                    return (
                      <tr
                        key={m.id}
                        className="transition-colors hover:bg-slate-50/70 dark:hover:bg-slate-700/40"
                      >
                        <td className="px-3 py-2.5 align-top">
                          <span className="font-mono text-sm tabular-nums text-slate-900 dark:text-slate-100">
                            {formatItalianDate(m.data) ?? m.data}
                          </span>
                          {m.note && (
                            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                              {m.note}
                            </p>
                          )}
                        </td>
                        <td className="px-3 py-2.5 text-right align-top font-mono text-sm tabular-nums text-slate-800 dark:text-slate-200">
                          {formatItalianDecimal(m.quantita)}
                        </td>
                        <td className="px-3 py-2.5 text-right align-top font-mono text-sm tabular-nums text-slate-800 dark:text-slate-200">
                          {formatEuro(m.prezzo)}
                        </td>
                        <td className="px-3 py-2.5 text-right align-top font-mono text-sm tabular-nums text-slate-600 dark:text-slate-400">
                          {formatEuro(m.commissioni ?? 0)}
                        </td>
                        <td className="px-3 py-2.5 text-right align-top font-mono text-sm font-medium tabular-nums text-slate-900 dark:text-slate-100">
                          {formatEuro(controvalore)}
                        </td>
                        <td className="px-3 py-2 text-center align-top">
                          <div className="inline-flex items-center justify-center gap-0.5">
                            <button
                              type="button"
                              onClick={() => onRequestEditMovement(m)}
                              aria-label={`Modifica movimento del ${formatItalianDate(m.data) ?? m.data}`}
                              title="Modifica movimento"
                              className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-md text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900 dark:hover:bg-slate-700 dark:hover:text-slate-100"
                            >
                              <Pencil className="h-4 w-4" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onRequestDeleteMovement(m)}
                              aria-label={`Elimina movimento del ${formatItalianDate(m.data) ?? m.data}`}
                              title="Elimina movimento"
                              className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-md text-slate-400 transition-colors hover:bg-red-50 hover:text-red-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900 dark:hover:bg-red-950/60 dark:hover:text-red-400"
                            >
                              <Trash2 className="h-4 w-4" aria-hidden="true" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="border-t border-slate-200 bg-slate-50/70 px-6 py-4 dark:border-slate-700 dark:bg-slate-900/50">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="grid grid-cols-3 gap-4 text-sm">
              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400">Totale quantità</p>
                <p className="mt-0.5 font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                  {totals.quantitaTotale > 0
                    ? formatItalianDecimal(totals.quantitaTotale)
                    : '—'}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400">Totale investito</p>
                <p className="mt-0.5 font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                  {formatEuro(totals.investitoTotale)}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400">PMC calcolato</p>
                <p className="mt-0.5 font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                  {totals.quantitaTotale > 0 ? formatEuro(totals.pmc) : '—'}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="inline-flex min-h-[40px] shrink-0 cursor-pointer items-center justify-center whitespace-nowrap rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-all duration-150 hover:border-slate-400 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-200 dark:hover:border-slate-500 dark:hover:bg-slate-600"
            >
              Chiudi
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

interface AddMovementModalProps {
  row: PortfolioRow;
  mode?: 'create' | 'edit';
  initialValues?: Movimento;
  onCancel: () => void;
  onSubmit: (movimento: Movimento) => void;
}

function AddMovementModal({
  row,
  mode = 'create',
  initialValues,
  onCancel,
  onSubmit,
}: AddMovementModalProps) {
  const isEdit = mode === 'edit' && Boolean(initialValues);
  const [data, setData] = useState<string>(
    () => initialValues?.data ?? getTodayIsoDate()
  );
  const [quantitaStr, setQuantitaStr] = useState<string>(() =>
    initialValues ? String(initialValues.quantita) : ''
  );
  const [prezzoStr, setPrezzoStr] = useState<string>(() =>
    initialValues ? String(initialValues.prezzo) : ''
  );
  const [commissioniStr, setCommissioniStr] = useState<string>(() =>
    initialValues ? String(initialValues.commissioni ?? 0) : '0'
  );
  const [note, setNote] = useState<string>(() => initialValues?.note ?? '');
  const [error, setError] = useState<string | null>(null);

  const quantitaInputRef = useRef<HTMLInputElement | null>(null);
  const pointerDownOnBackdropRef = useRef(false);

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    quantitaInputRef.current?.focus();

    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, []);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (!data || !isValidIsoDate(data)) {
      setError('Inserisci una data valida.');
      return;
    }

    const parsedQuantita = Number(quantitaStr.replace(',', '.'));
    if (
      quantitaStr.trim() === '' ||
      !Number.isFinite(parsedQuantita) ||
      parsedQuantita <= 0
    ) {
      setError('La quantità deve essere maggiore di 0.');
      return;
    }

    const parsedPrezzo = Number(prezzoStr.replace(',', '.'));
    if (
      prezzoStr.trim() === '' ||
      !Number.isFinite(parsedPrezzo) ||
      parsedPrezzo < 0
    ) {
      setError('Il prezzo unitario deve essere maggiore o uguale a 0.');
      return;
    }

    const parsedCommissioni =
      commissioniStr.trim() === ''
        ? 0
        : Number(commissioniStr.replace(',', '.'));
    if (!Number.isFinite(parsedCommissioni) || parsedCommissioni < 0) {
      setError('Le commissioni non possono essere negative.');
      return;
    }

    setError(null);
    const trimmedNote = note.trim();
    const movementId = isEdit && initialValues ? initialValues.id : createRowId();
    const movimento: Movimento = trimmedNote
      ? {
          id: movementId,
          data,
          quantita: parsedQuantita,
          prezzo: parsedPrezzo,
          commissioni: parsedCommissioni,
          note: trimmedNote,
        }
      : {
          id: movementId,
          data,
          quantita: parsedQuantita,
          prezzo: parsedPrezzo,
          commissioni: parsedCommissioni,
        };

    onSubmit(movimento);
  };

  const titleLabel = getRowDisplayLabel(row);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-movement-modal-title"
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
      className="fixed inset-0 z-[55] flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[1px] dark:bg-black/70"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-700 dark:bg-slate-800"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <h3
              id="add-movement-modal-title"
              className="truncate text-lg font-semibold text-slate-900 dark:text-slate-100"
            >
              {isEdit ? 'Modifica acquisto' : 'Aggiungi acquisto'} –{' '}
              {titleLabel}
            </h3>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              {isEdit
                ? 'Aggiorna data, quantità, prezzo unitario, commissioni o note del movimento.'
                : "Registra data, quantità, prezzo unitario ed eventuali commissioni dell'acquisto."}
            </p>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Chiudi"
            className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-700 dark:hover:text-slate-200"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate className="mt-5 space-y-4">
          <div>
            <label
              htmlFor="movement-date-input"
              className="block text-sm font-medium text-slate-700 dark:text-slate-300"
            >
              Data <span className="text-red-600 dark:text-red-400">*</span>
            </label>
            <input
              id="movement-date-input"
              type="date"
              required
              value={data}
              onChange={(e) => {
                setData(e.target.value);
                if (error) setError(null);
              }}
              className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm tabular-nums text-slate-900 focus:border-slate-900 focus:outline-none dark:border-slate-600 dark:bg-slate-700 dark:text-slate-100 dark:focus:border-[#C4A55A]"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="movement-qty-input"
                className="block text-sm font-medium text-slate-700 dark:text-slate-300"
              >
                Quantità <span className="text-red-600 dark:text-red-400">*</span>
              </label>
              <input
                ref={quantitaInputRef}
                id="movement-qty-input"
                type="number"
                step="0.01"
                min="0.01"
                required
                value={quantitaStr}
                onChange={(e) => {
                  setQuantitaStr(e.target.value);
                  if (error) setError(null);
                }}
                placeholder="es. 10"
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm tabular-nums text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none dark:border-slate-600 dark:bg-slate-700 dark:text-slate-100 dark:placeholder:text-slate-400 dark:focus:border-[#C4A55A]"
              />
            </div>

            <div>
              <label
                htmlFor="movement-price-input"
                className="block text-sm font-medium text-slate-700 dark:text-slate-300"
              >
                Prezzo unitario (€) <span className="text-red-600 dark:text-red-400">*</span>
              </label>
              <input
                id="movement-price-input"
                type="number"
                step="0.01"
                min="0"
                required
                value={prezzoStr}
                onChange={(e) => {
                  setPrezzoStr(e.target.value);
                  if (error) setError(null);
                }}
                placeholder="es. 105.50"
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm tabular-nums text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none dark:border-slate-600 dark:bg-slate-700 dark:text-slate-100 dark:placeholder:text-slate-400 dark:focus:border-[#C4A55A]"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="movement-fee-input"
              className="block text-sm font-medium text-slate-700 dark:text-slate-300"
            >
              Commissioni (€){' '}
              <span className="text-xs font-normal text-slate-400 dark:text-slate-500">
                (opzionale)
              </span>
            </label>
            <input
              id="movement-fee-input"
              type="number"
              step="0.01"
              min="0"
              value={commissioniStr}
              onChange={(e) => {
                setCommissioniStr(e.target.value);
                if (error) setError(null);
              }}
              placeholder="0"
              className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm tabular-nums text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none dark:border-slate-600 dark:bg-slate-700 dark:text-slate-100 dark:placeholder:text-slate-400 dark:focus:border-[#C4A55A]"
            />
          </div>

          <div>
            <label
              htmlFor="movement-note-input"
              className="block text-sm font-medium text-slate-700 dark:text-slate-300"
            >
              Note{' '}
              <span className="text-xs font-normal text-slate-400 dark:text-slate-500">
                (opzionale)
              </span>
            </label>
            <input
              id="movement-note-input"
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="es. Acquisto mensile PAC"
              className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none dark:border-slate-600 dark:bg-slate-700 dark:text-slate-100 dark:placeholder:text-slate-400 dark:focus:border-[#C4A55A]"
            />
          </div>

          {error && (
            <p
              role="alert"
              className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700 dark:border-red-800/60 dark:bg-red-950/40 dark:text-red-300"
            >
              {error}
            </p>
          )}

          <div className="mt-6 flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onCancel}
              className="inline-flex min-h-[40px] shrink-0 cursor-pointer items-center justify-center whitespace-nowrap rounded-lg px-3 py-2 text-sm text-slate-600 transition-all duration-150 hover:bg-slate-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900 dark:text-slate-300 dark:hover:bg-slate-700"
            >
              Annulla
            </button>
            <button
              type="submit"
              className="inline-flex min-h-[40px] shrink-0 cursor-pointer items-center justify-center whitespace-nowrap rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white transition-all duration-150 hover:bg-blue-700 hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:bg-[#C4A55A] dark:text-slate-900 dark:hover:bg-[#D4A574]"
            >
              {isEdit ? 'Salva' : 'Aggiungi'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface ManualConversionModalProps {
  manualQuantita: number;
  manualPmc: number;
  onCancel: () => void;
  onConfirmConvert: () => void;
  onConfirmDiscard: () => void;
}

function ManualConversionModal({
  manualQuantita,
  manualPmc,
  onCancel,
  onConfirmConvert,
  onConfirmDiscard,
}: ManualConversionModalProps) {
  const [choice, setChoice] = useState<'convert' | 'replace'>('convert');
  const pointerDownOnBackdropRef = useRef(false);

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, []);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="manual-conversion-modal-title"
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
      className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[1px] dark:bg-black/70"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-700 dark:bg-slate-800"
      >
        <h3
          id="manual-conversion-modal-title"
          className="text-lg font-semibold text-slate-900 dark:text-slate-100"
        >
          Conversione dati manuali
        </h3>
        <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
          Questa riga ha dati manuali (Quantità:{' '}
          <span className="font-mono font-semibold text-slate-900 dark:text-slate-100">
            {formatItalianDecimal(manualQuantita)}
          </span>
          , PMC:{' '}
          <span className="font-mono font-semibold text-slate-900 dark:text-slate-100">
            {formatEuro(manualPmc)}
          </span>
          ). Come vuoi procedere?
        </p>

        <fieldset className="mt-4 space-y-2.5">
          <legend className="sr-only">Scelta conversione dati manuali</legend>

          <label
            className={`flex cursor-pointer items-start gap-2.5 rounded-lg border p-3 text-sm transition-colors ${
              choice === 'convert'
                ? 'border-blue-600 bg-blue-50/50 dark:border-[#C4A55A] dark:bg-[#C4A55A]/15'
                : 'border-slate-200 bg-white hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:hover:bg-slate-700/60'
            }`}
          >
            <input
              type="radio"
              name="manual-conversion-choice"
              value="convert"
              checked={choice === 'convert'}
              onChange={() => setChoice('convert')}
              className="mt-0.5 h-4 w-4 accent-blue-600 dark:accent-[#C4A55A]"
            />
            <div>
              <p className="font-medium text-slate-900 dark:text-slate-100">
                Converti il dato manuale in un movimento iniziale
              </p>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Crea un movimento iniziale con data odierna, quantità e PMC manuali (commissioni 0 €) e aggiunge il nuovo acquisto come secondo movimento.
              </p>
            </div>
          </label>

          <label
            className={`flex cursor-pointer items-start gap-2.5 rounded-lg border p-3 text-sm transition-colors ${
              choice === 'replace'
                ? 'border-blue-600 bg-blue-50/50 dark:border-[#C4A55A] dark:bg-[#C4A55A]/15'
                : 'border-slate-200 bg-white hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:hover:bg-slate-700/60'
            }`}
          >
            <input
              type="radio"
              name="manual-conversion-choice"
              value="replace"
              checked={choice === 'replace'}
              onChange={() => setChoice('replace')}
              className="mt-0.5 h-4 w-4 accent-blue-600 dark:accent-[#C4A55A]"
            />
            <div>
              <p className="font-medium text-slate-900 dark:text-slate-100">
                Sostituisci con i nuovi movimenti
              </p>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Scarta quantità e PMC manuali e registra solo il nuovo acquisto inserito.
              </p>
            </div>
          </label>
        </fieldset>

        <div className="mt-6 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="inline-flex min-h-[40px] shrink-0 cursor-pointer items-center justify-center whitespace-nowrap rounded-lg px-3 py-2 text-sm text-slate-600 transition-all duration-150 hover:bg-slate-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900 dark:text-slate-300 dark:hover:bg-slate-700"
          >
            Annulla
          </button>
          <button
            type="button"
            onClick={() => {
              if (choice === 'convert') {
                onConfirmConvert();
              } else {
                onConfirmDiscard();
              }
            }}
            className="inline-flex min-h-[40px] shrink-0 cursor-pointer items-center justify-center whitespace-nowrap rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white transition-all duration-150 hover:bg-blue-700 hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:bg-[#C4A55A] dark:text-slate-900 dark:hover:bg-[#D4A574]"
          >
            Conferma
          </button>
        </div>
      </div>
    </div>
  );
}

const computePortfolioCardSummary = (
  meta: PortfolioMeta,
  livePayload: PortfolioStoragePayload | null
): PortfolioCardSummary => {
  let rows: PortfolioRow[] = [];
  let rawDate: string | null = null;
  let rendimentoPct = DEFAULT_PORTFOLIO_RETURN;
  let targetAllocation: TargetAllocationItem[] = [];
  let sogliaScostamento = DEFAULT_SOGLIA_SCOSTAMENTO;
  let notaPortafoglio = '';
  let consiglioPortafoglio = '';

  if (livePayload) {
    rows = livePayload.righe;
    rawDate = isValidIsoDate(livePayload.dataUltimoAggiornamento)
      ? livePayload.dataUltimoAggiornamento
      : null;
    rendimentoPct = sanitizeSignedNumber(
      livePayload.rendimentoPortafoglioPct,
      DEFAULT_PORTFOLIO_RETURN
    );
    targetAllocation = normalizeTargetAllocation(livePayload.targetAllocation);
    sogliaScostamento = sanitizeSogliaScostamento(
      livePayload.sogliaScostamento ?? DEFAULT_SOGLIA_SCOSTAMENTO
    );
    notaPortafoglio =
      typeof livePayload.notaPortafoglio === 'string'
        ? livePayload.notaPortafoglio
        : '';
    consiglioPortafoglio =
      typeof livePayload.consiglioPortafoglio === 'string'
        ? livePayload.consiglioPortafoglio
        : '';
  } else {
    try {
      const raw = window.localStorage.getItem(
        `${PORTFOLIO_DATA_PREFIX}${meta.id}`
      );
      if (raw) {
        const parsed: unknown = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          rows = parsed.map((item, idx) =>
            normalizeRow((item ?? {}) as Partial<PortfolioRow>, idx)
          );
          rawDate = null;
        } else if (parsed && typeof parsed === 'object') {
          const obj = parsed as Partial<PortfolioStoragePayload>;
          rows = Array.isArray(obj.righe)
            ? obj.righe.map((item, idx) =>
                normalizeRow((item ?? {}) as Partial<PortfolioRow>, idx)
              )
            : [];
          rawDate = isValidIsoDate(obj.dataUltimoAggiornamento)
            ? obj.dataUltimoAggiornamento
            : null;
          rendimentoPct = sanitizeSignedNumber(
            obj.rendimentoPortafoglioPct,
            DEFAULT_PORTFOLIO_RETURN
          );
          targetAllocation = normalizeTargetAllocation(obj.targetAllocation);
          sogliaScostamento = sanitizeSogliaScostamento(
            obj.sogliaScostamento ?? DEFAULT_SOGLIA_SCOSTAMENTO
          );
          notaPortafoglio =
            typeof obj.notaPortafoglio === 'string' ? obj.notaPortafoglio : '';
          consiglioPortafoglio =
            typeof obj.consiglioPortafoglio === 'string'
              ? obj.consiglioPortafoglio
              : '';
        }
      }
    } catch {
      rows = [];
      rawDate = null;
    }
  }

  let valoreTotale = 0;
  let valoreCaricoTotale = 0;
  let costoAnnuoTotaleEuro = 0;
  let plTotaleEuro = 0;
  const alertRows: Array<{
    id: string;
    nome: string;
    isin: string;
    categoria: string;
    valoreAttuale: number;
    costoAnnuoPct: number;
  }> = [];

  for (const row of rows) {
    const metrics = computeRowEffectiveMetrics(row);
    valoreCaricoTotale += metrics.investitoTotale;
    valoreTotale += metrics.valoreAttuale;
    costoAnnuoTotaleEuro += metrics.costoAnnuoStimato;
    plTotaleEuro += metrics.plusMinusEuro;
    alertRows.push({
      id: row.id,
      nome: row.nome,
      isin: row.isin,
      categoria: row.categoria,
      valoreAttuale: metrics.valoreAttuale,
      costoAnnuoPct: row.costoAnnuoPct,
    });
  }

  const costoAnnuoPerc =
    valoreTotale > 0 ? (costoAnnuoTotaleEuro / valoreTotale) * 100 : 0;
  const plPerc =
    valoreCaricoTotale > 0 ? (plTotaleEuro / valoreCaricoTotale) * 100 : null;
  const daysSinceUpdate = rawDate ? getDaysSinceIsoDate(rawDate) : 0;
  const alerts = calculateAlerts({
    id: meta.id,
    name: meta.name,
    type: meta.type,
    createdAt: meta.createdAt,
    rendimentoPortafoglioPct: rendimentoPct,
    rows: alertRows,
    targetAllocation,
    sogliaScostamento,
  });

  return {
    meta,
    valoreTotale,
    costoAnnuoPerc,
    plPerc,
    numeroStrumenti: rows.length,
    dataUltimoAggiornamento: rawDate,
    daysSinceUpdate,
    alerts,
    notaPortafoglio,
    consiglioPortafoglio,
  };
};

interface DashboardViewProps {
  cards: PortfolioCardSummary[];
  sortBy: DashboardSortKey;
  tradingMode?: boolean;
  backupReminderDays: number | null;
  onOpenBackupModal: () => void;
  onDismissBackupReminder: () => void;
  canUndoLastImport: boolean;
  onUndoLastImport: () => void;
  onSortChange: (next: DashboardSortKey) => void;
  importError: string | null;
  onDismissImportError: () => void;
  onOpenPortfolio: (id: string) => void;
  onOpenAlertsForPortfolio: (id?: string) => void;
  alertsBannerDismissed: boolean;
  onDismissAlertsBanner: () => void;
  onCreatePortfolio: () => void;
  onEditPortfolio: (meta: PortfolioMeta) => void;
  onDeletePortfolio: (meta: PortfolioMeta) => void;
  onOpenPortfolioNoteModal: (
    meta: PortfolioMeta,
    field: NoteFieldKind,
    currentValue: string
  ) => void;
}

function DashboardView({
  cards,
  sortBy,
  tradingMode = false,
  backupReminderDays,
  onOpenBackupModal,
  onDismissBackupReminder,
  canUndoLastImport,
  onUndoLastImport,
  onSortChange,
  importError,
  onDismissImportError,
  onOpenPortfolio,
  onOpenAlertsForPortfolio,
  alertsBannerDismissed,
  onDismissAlertsBanner,
  onCreatePortfolio,
  onEditPortfolio,
  onDeletePortfolio,
  onOpenPortfolioNoteModal,
}: DashboardViewProps) {
  const totalAlertsCount = useMemo(
    () => cards.reduce((sum, c) => sum + c.alerts.length, 0),
    [cards]
  );
  const { distinctOwnersCount, hasAnyOwner, groups } = useMemo(() => {
    const ownerMap = new Map<
      string,
      { label: string; items: PortfolioCardSummary[] }
    >();
    const unownedItems: PortfolioCardSummary[] = [];

    for (const card of cards) {
      const trimmedOwner = (card.meta.owner ?? '').trim();
      if (!trimmedOwner) {
        unownedItems.push(card);
      } else {
        const key = trimmedOwner.toLowerCase();
        const existing = ownerMap.get(key);
        if (existing) {
          existing.items.push(card);
        } else {
          ownerMap.set(key, { label: trimmedOwner, items: [card] });
        }
      }
    }

    const sortItems = (list: PortfolioCardSummary[]): PortfolioCardSummary[] => {
      return [...list].sort((a, b) => {
        switch (sortBy) {
          case 'valore': {
            if (b.valoreTotale !== a.valoreTotale) {
              return b.valoreTotale - a.valoreTotale;
            }
            return a.meta.name.localeCompare(b.meta.name, 'it', {
              sensitivity: 'base',
            });
          }
          case 'pl': {
            if (a.plPerc === null && b.plPerc === null) {
              return a.meta.name.localeCompare(b.meta.name, 'it', {
                sensitivity: 'base',
              });
            }
            if (a.plPerc === null) return 1;
            if (b.plPerc === null) return -1;
            if (b.plPerc !== a.plPerc) {
              return b.plPerc - a.plPerc;
            }
            return a.meta.name.localeCompare(b.meta.name, 'it', {
              sensitivity: 'base',
            });
          }
          case 'nome':
          case 'proprietario':
          default:
            return a.meta.name.localeCompare(b.meta.name, 'it', {
              sensitivity: 'base',
            });
        }
      });
    };

    const sortedOwnerKeys = Array.from(ownerMap.keys()).sort((a, b) =>
      (ownerMap.get(a)?.label ?? '').localeCompare(
        ownerMap.get(b)?.label ?? '',
        'it',
        { sensitivity: 'base' }
      )
    );

    const anyOwner = sortedOwnerKeys.length > 0;
    const grouped: Array<{
      key: string;
      header: string | null;
      items: PortfolioCardSummary[];
    }> = [];

    if (!anyOwner) {
      if (unownedItems.length > 0) {
        grouped.push({
          key: '__all__',
          header: null,
          items: sortItems(unownedItems),
        });
      }
    } else {
      for (const ownerKey of sortedOwnerKeys) {
        const entry = ownerMap.get(ownerKey);
        if (entry) {
          grouped.push({
            key: ownerKey,
            header: entry.label,
            items: sortItems(entry.items),
          });
        }
      }
      if (unownedItems.length > 0) {
        grouped.push({
          key: '__unowned__',
          header: 'Senza proprietario',
          items: sortItems(unownedItems),
        });
      }
    }

    return {
      distinctOwnersCount: sortedOwnerKeys.length,
      hasAnyOwner: anyOwner,
      groups: grouped,
    };
  }, [cards, sortBy]);

  const renderCard = (card: PortfolioCardSummary) => {
    const { meta } = card;
    const formattedDate = formatItalianDate(card.dataUltimoAggiornamento);
    const costColorClass =
      card.costoAnnuoPerc > 1
        ? 'text-red-600 font-semibold dark:text-red-400'
        : card.costoAnnuoPerc >= 0.5
          ? 'text-orange-600 font-semibold dark:text-amber-400'
          : 'text-green-600 font-semibold dark:text-green-400';
    const plColorClass =
      card.plPerc === null
        ? 'text-gray-500 font-normal dark:text-slate-400'
        : card.plPerc > 0.004
          ? 'text-green-600 font-bold dark:text-green-400'
          : card.plPerc < -0.004
            ? 'text-red-600 font-bold dark:text-red-400'
            : 'text-gray-500 font-normal dark:text-slate-400';

    return (
      <div
        key={meta.id}
        role="button"
        tabIndex={0}
        onClick={() => onOpenPortfolio(meta.id)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onOpenPortfolio(meta.id);
          }
        }}
        className={`flex cursor-pointer flex-col justify-between rounded-lg border border-t-slate-200 border-r-slate-200 border-b-slate-200 border-l-4 ${PORTFOLIO_COLOR_BORDER_LEFT_MAP[meta.color]} bg-white transition-all duration-150 hover:-translate-y-0.5 hover:border-t-slate-300 hover:border-r-slate-300 hover:border-b-slate-300 hover:shadow-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:border-t-slate-700 dark:border-r-slate-700 dark:border-b-slate-700 dark:bg-slate-800 dark:hover:border-t-slate-600 dark:hover:border-r-slate-600 dark:hover:border-b-slate-600 dark:focus-visible:outline-[#C4A55A] ${
          tradingMode ? 'p-2' : 'px-4 py-3.5'
        }`}
      >
        {/* Card Header */}
        <div className="flex items-start justify-between gap-2">
          <div className="flex min-w-0 flex-1 items-center gap-2">
            <span
              className={`h-3 w-3 shrink-0 rounded-full ${PORTFOLIO_COLOR_DOT_MAP[meta.color]}`}
              aria-hidden="true"
            />
            <span className="truncate font-semibold text-slate-900 dark:text-slate-100">
              {meta.name}
            </span>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onOpenPortfolioNoteModal(meta, 'nota', card.notaPortafoglio);
              }}
              aria-label={
                card.notaPortafoglio.trim()
                  ? `Modifica nota di ${meta.name}`
                  : `Aggiungi nota a ${meta.name}`
              }
              title={
                card.notaPortafoglio.trim()
                  ? card.notaPortafoglio.trim()
                  : 'Aggiungi nota'
              }
              className={`inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-md border transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-blue-600 dark:focus-visible:outline-[#C4A55A] ${
                card.notaPortafoglio.trim()
                  ? 'border-blue-400 bg-blue-100 text-blue-700 hover:border-blue-600 hover:text-blue-600 dark:border-[#C4A55A] dark:bg-[#C4A55A]/20 dark:text-[#C4A55A] dark:hover:border-[#D4A574] dark:hover:text-[#D4A574]'
                  : 'border-slate-400 bg-white text-slate-500 hover:border-blue-600 hover:text-blue-600 dark:border-slate-500 dark:bg-slate-800 dark:text-slate-300 dark:hover:border-[#C4A55A] dark:hover:text-[#C4A55A]'
              }`}
            >
              <MessageSquare size={18} aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onOpenPortfolioNoteModal(
                  meta,
                  'consiglio',
                  card.consiglioPortafoglio
                );
              }}
              aria-label={
                card.consiglioPortafoglio.trim()
                  ? `Modifica consiglio di ${meta.name}`
                  : `Aggiungi consiglio a ${meta.name}`
              }
              title={
                card.consiglioPortafoglio.trim()
                  ? card.consiglioPortafoglio.trim()
                  : 'Aggiungi consiglio'
              }
              className={`inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-md border transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-blue-600 dark:focus-visible:outline-[#C4A55A] ${
                card.consiglioPortafoglio.trim()
                  ? 'border-amber-400 bg-amber-100 text-amber-700 hover:border-blue-600 hover:text-blue-600 dark:border-[#C4A55A] dark:bg-[#C4A55A]/20 dark:text-[#C4A55A] dark:hover:border-[#D4A574] dark:hover:text-[#D4A574]'
                  : 'border-slate-400 bg-white text-slate-500 hover:border-blue-600 hover:text-blue-600 dark:border-slate-500 dark:bg-slate-800 dark:text-slate-300 dark:hover:border-[#C4A55A] dark:hover:text-[#C4A55A]'
              }`}
            >
              <Lightbulb size={18} aria-hidden="true" />
            </button>
            <span className="shrink-0 rounded bg-slate-100 px-1.5 py-0.5 text-xs font-medium text-slate-600 dark:bg-slate-700 dark:text-slate-300">
              {PORTFOLIO_TYPE_BADGE_MAP[meta.type]}
            </span>
            {card.alerts.length > 0 && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onOpenAlertsForPortfolio(meta.id);
                }}
                title={`${card.alerts.length} ${card.alerts.length === 1 ? 'avviso' : 'avvisi'}: ${card.alerts.map((a) => a.title).join(', ')}`}
                aria-label={`${card.alerts.length} ${card.alerts.length === 1 ? 'avviso attivo' : 'avvisi attivi'} su ${meta.name}`}
                className="inline-flex shrink-0 cursor-pointer items-center gap-0.5 rounded-full border border-amber-300 bg-amber-100 px-1.5 py-0.5 text-xs font-semibold text-amber-900 transition-colors hover:bg-amber-200 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-amber-700 dark:border-amber-500/40 dark:bg-amber-900/40 dark:text-amber-200 dark:hover:bg-amber-900/60"
              >
                <span aria-hidden="true">⚠️</span>
                <span>{card.alerts.length}</span>
              </button>
            )}
          </div>

          <div className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onEditPortfolio(meta);
              }}
              aria-label={`Rinomina portafoglio ${meta.name}`}
              title="Rinomina / modifica"
              className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-md border border-slate-400 bg-white text-slate-500 transition-colors duration-150 hover:border-blue-500 hover:bg-blue-50 hover:text-blue-600 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-blue-600 dark:border-slate-500 dark:bg-slate-800 dark:text-slate-300 dark:hover:border-[#C4A55A] dark:hover:bg-[#C4A55A]/15 dark:hover:text-[#C4A55A] dark:focus-visible:outline-[#C4A55A]"
            >
              <Pencil size={18} aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onDeletePortfolio(meta);
              }}
              aria-label={`Elimina portafoglio ${meta.name}`}
              title="Elimina portafoglio"
              className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-md border border-slate-400 bg-white text-slate-500 transition-colors duration-150 hover:border-red-500 hover:bg-red-50 hover:text-red-600 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-red-600 dark:border-slate-500 dark:bg-slate-800 dark:text-slate-300 dark:hover:border-red-400 dark:hover:bg-red-950/50 dark:hover:text-red-400 dark:focus-visible:outline-red-400"
            >
              <Trash2 size={18} aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Card Body: 2x2 KPI grid */}
        <div
          className={`grid grid-cols-2 ${
            tradingMode ? 'mt-2 gap-1.5' : 'mt-3.5 gap-2'
          }`}
        >
          <div
            className={`rounded-md bg-slate-50/70 dark:bg-slate-900/50 ${
              tradingMode ? 'px-2 py-1.5' : 'px-2.5 py-2'
            }`}
          >
            <p className="mb-0.5 text-xs uppercase tracking-wide text-slate-500 dark:text-slate-400">
              Valore
            </p>
            <p className="font-mono text-base font-semibold tabular-nums text-slate-900 dark:text-slate-100">
              {formatEuro(card.valoreTotale)}
            </p>
          </div>

          <div
            className={`rounded-md bg-slate-50/70 dark:bg-slate-900/50 ${
              tradingMode ? 'px-2 py-1.5' : 'px-2.5 py-2'
            }`}
          >
            <p className="mb-0.5 text-xs uppercase tracking-wide text-slate-500 dark:text-slate-400">
              Costo annuo
            </p>
            <p className={`font-mono text-base tabular-nums ${costColorClass}`}>
              {formatPercent(card.costoAnnuoPerc)}
            </p>
          </div>

          <div
            className={`rounded-md bg-slate-50/70 dark:bg-slate-900/50 ${
              tradingMode ? 'px-2 py-1.5' : 'px-2.5 py-2'
            }`}
          >
            <p className="mb-0.5 text-xs uppercase tracking-wide text-slate-500 dark:text-slate-400">
              P/L
            </p>
            <p className={`font-mono text-base tabular-nums ${plColorClass}`}>
              {card.plPerc === null ? '—' : formatPercent(card.plPerc, true)}
            </p>
          </div>

          <div
            className={`rounded-md bg-slate-50/70 dark:bg-slate-900/50 ${
              tradingMode ? 'px-2 py-1.5' : 'px-2.5 py-2'
            }`}
          >
            <p className="mb-0.5 text-xs uppercase tracking-wide text-slate-500 dark:text-slate-400">
              Strumenti
            </p>
            <p className="flex items-baseline gap-1">
              <span className="font-mono text-base font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                {card.numeroStrumenti}
              </span>
              <span className="text-xs font-normal text-slate-500 dark:text-slate-400">
                {card.numeroStrumenti === 1 ? 'strumento' : 'strumenti'}
              </span>
            </p>
          </div>
        </div>

        {/* Card Footer */}
        <div
          className={`flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 text-xs text-slate-500 dark:border-slate-700 dark:text-slate-400 ${
            tradingMode ? 'mt-2 pt-2' : 'mt-2.5 pt-2.5'
          }`}
        >
          {formattedDate ? (
            <>
              <span>Aggiornato: {formattedDate}</span>
              {card.daysSinceUpdate > 7 && (
                <span className="inline-flex items-center gap-1 rounded bg-amber-100 px-1.5 py-0.5 text-[11px] font-medium text-amber-800 dark:bg-amber-900/40 dark:text-amber-200">
                  ⚠️ Prezzi vecchi
                </span>
              )}
            </>
          ) : (
            <span>Data non impostata</span>
          )}
        </div>
      </div>
    );
  };

  return (
    <section
      aria-label="Dashboard portafogli"
      className={
        tradingMode
          ? 'space-y-3 bg-slate-50 dark:bg-slate-900'
          : 'space-y-6 bg-slate-50 dark:bg-slate-900'
      }
    >
      {/* Dashboard Header (Row 1) */}
      <div
        className={`flex flex-col lg:flex-row lg:items-center lg:justify-between ${
          tradingMode ? 'gap-2 pr-24' : 'gap-4'
        }`}
      >
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            I miei portafogli
          </h1>
          {!tradingMode && (
            <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
              Panoramica di tutti i portafogli
            </p>
          )}
          <div className="mt-1.5 flex flex-wrap gap-2">
            <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 text-sm font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-300">
              <span className="font-bold text-slate-900 dark:text-slate-100">
                {cards.length}
              </span>
              <span>
                {cards.length === 1 ? 'portafoglio' : 'portafogli'}
              </span>
            </span>
            {distinctOwnersCount > 0 && (
              <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 text-sm font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                <span className="font-bold text-slate-900 dark:text-slate-100">
                  {distinctOwnersCount}
                </span>
                <span>
                  {distinctOwnersCount === 1 ? 'proprietario' : 'proprietari'}
                </span>
              </span>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-2">
            <label
              htmlFor="dashboard-sort-select"
              className="whitespace-nowrap text-xs font-medium text-slate-600 dark:text-slate-400"
            >
              Ordina per:
            </label>
            <select
              id="dashboard-sort-select"
              value={sortBy}
              onChange={(e) => onSortChange(e.target.value as DashboardSortKey)}
              className="min-h-[40px] cursor-pointer rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 transition-colors hover:border-slate-400 focus:border-slate-900 focus:outline-none dark:border-slate-600 dark:bg-slate-700 dark:text-slate-100 dark:hover:border-slate-500 dark:focus:border-[#C4A55A]"
            >
              <option value="proprietario">Proprietario</option>
              <option value="nome">Nome</option>
              <option value="valore">Valore totale</option>
              <option value="pl">P/L %</option>
            </select>
          </div>

          {canUndoLastImport && (
            <button
              type="button"
              onClick={onUndoLastImport}
              className="inline-flex min-h-[40px] shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-sm font-medium text-amber-900 transition-all duration-150 hover:border-amber-400 hover:bg-amber-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-700 dark:border-amber-500/40 dark:bg-amber-900/30 dark:text-amber-200 dark:hover:border-amber-500/60 dark:hover:bg-amber-900/50"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              <span>Annulla ultimo import</span>
            </button>
          )}

          <button
            type="button"
            onClick={onCreatePortfolio}
            className="inline-flex min-h-[40px] shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg bg-blue-600 px-3 py-2 text-sm font-medium text-white transition-all duration-150 hover:bg-blue-700 hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:bg-[#C4A55A] dark:text-slate-900 dark:hover:bg-[#D4A574] dark:focus-visible:outline-[#C4A55A]"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Crea portafoglio</span>
          </button>
        </div>
      </div>

      {/* Banner giallo alert attivi in Dashboard */}
      {!alertsBannerDismissed && totalAlertsCount > 0 && (
        <div
          role="status"
          className="flex flex-col gap-3 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-950 sm:flex-row sm:items-center sm:justify-between dark:border-amber-500/40 dark:bg-amber-900/30 dark:text-amber-100"
        >
          <button
            type="button"
            onClick={() => onOpenAlertsForPortfolio()}
            className="flex-1 cursor-pointer text-left font-medium leading-snug hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-700"
          >
            ⚠️ {totalAlertsCount}{' '}
            {totalAlertsCount === 1 ? 'avviso attivo' : 'avvisi attivi'}. Clicca
            per vederli.
          </button>
          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => onOpenAlertsForPortfolio()}
              className="inline-flex min-h-[34px] cursor-pointer items-center justify-center rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-amber-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-700 dark:bg-[#C4A55A] dark:text-slate-900 dark:hover:bg-[#D4A574]"
            >
              Vedi avvisi
            </button>
            <button
              type="button"
              onClick={onDismissAlertsBanner}
              className="inline-flex min-h-[34px] cursor-pointer items-center justify-center rounded-lg px-2.5 py-1.5 text-xs font-medium text-amber-900 transition-colors hover:bg-amber-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-700 dark:text-amber-200 dark:hover:bg-amber-900/50"
            >
              Ignora
            </button>
          </div>
        </div>
      )}

      {/* Promemoria automatico backup (> 7 giorni senza backup, solo Dashboard) */}
      {backupReminderDays !== null && (
        <div
          role="status"
          className="flex flex-col gap-3 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-950 sm:flex-row sm:items-center sm:justify-between dark:border-amber-500/40 dark:bg-amber-900/30 dark:text-amber-100"
        >
          <p className="font-medium leading-snug">
            ⚠️ Non fai un backup da {backupReminderDays} giorni. I tuoi dati
            potrebbero essere persi se il browser cancella la cache.
          </p>
          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={onOpenBackupModal}
              className="inline-flex min-h-[36px] cursor-pointer items-center justify-center rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-amber-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-700 dark:bg-[#C4A55A] dark:text-slate-900 dark:hover:bg-[#D4A574]"
            >
              Fai un backup ora
            </button>
            <button
              type="button"
              onClick={onDismissBackupReminder}
              className="inline-flex min-h-[36px] cursor-pointer items-center justify-center rounded-lg px-3 py-1.5 text-xs font-medium text-amber-900 transition-colors hover:bg-amber-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-700 dark:text-amber-200 dark:hover:bg-amber-900/50"
            >
              Ignora
            </button>
          </div>
        </div>
      )}

      {/* Inline import error banner */}
      {importError && (
        <div
          role="alert"
          className="flex items-start justify-between gap-3 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-800 dark:border-red-500/40 dark:bg-red-950/40 dark:text-red-200"
        >
          <div className="flex items-start gap-2">
            <AlertTriangle
              className="mt-0.5 h-4 w-4 shrink-0 text-red-600 dark:text-red-400"
              aria-hidden="true"
            />
            <span>{importError}</span>
          </div>
          <button
            type="button"
            onClick={onDismissImportError}
            aria-label="Chiudi messaggio di errore"
            className="shrink-0 cursor-pointer rounded p-0.5 text-red-700 hover:bg-red-100 dark:text-red-300 dark:hover:bg-red-900/40"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Body: Empty State or Grouped Portfolio Cards */}
      {cards.length === 0 ? (
        <div className="mx-auto my-8 max-w-lg rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-xs dark:border-slate-700 dark:bg-slate-800">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-slate-100 text-slate-700 dark:bg-slate-700 dark:text-slate-200">
            <FolderPlus className="h-6 w-6" aria-hidden="true" />
          </div>
          <h2 className="mt-4 text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Nessun portafoglio
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
            Crea il tuo primo portafoglio per iniziare ad analizzare gli
            investimenti della tua famiglia.
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={onCreatePortfolio}
              className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-2 text-sm font-medium text-white transition-all duration-150 hover:bg-blue-700 hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:bg-[#C4A55A] dark:text-slate-900 dark:hover:bg-[#D4A574] dark:focus-visible:outline-[#C4A55A]"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Crea il tuo primo portafoglio</span>
            </button>
          </div>
        </div>
      ) : (
        <div>
          {groups.map((group, groupIndex) => (
            <div
              key={group.key}
              className={
                groupIndex > 0 ? (tradingMode ? 'mt-4' : 'mt-8') : undefined
              }
            >
              {hasAnyOwner && group.header !== null && (
                <div
                  className={`flex items-baseline gap-2 border-b-2 border-slate-300 dark:border-slate-700 ${
                    tradingMode ? 'mt-0.5 mb-2 pb-1' : 'mt-1 mb-4 pb-2'
                  }`}
                >
                  <h2 className="text-lg font-semibold text-slate-700 dark:text-slate-200">
                    {group.header}
                  </h2>
                  <span className="text-sm font-normal text-slate-500 dark:text-slate-400">
                    ({group.items.length}{' '}
                    {group.items.length === 1 ? 'portafoglio' : 'portafogli'})
                  </span>
                </div>
              )}

              <div
                className={
                  tradingMode
                    ? 'grid grid-cols-1 gap-2 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5'
                    : 'grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3'
                }
              >
                {group.items.map(renderCard)}
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

export default function App() {
  const [initialBootstrap] = useState<InitialPortfoliosBootstrap>(() =>
    bootstrapPortfolios()
  );

  const [portfolios, setPortfolios] = useState<PortfolioMeta[]>(
    initialBootstrap.portfolios
  );
  const [activePortfolioId, setActivePortfolioId] = useState<string | null>(
    initialBootstrap.activePortfolioId
  );

  const [righe, setRighe] = useState<PortfolioRow[]>(
    initialBootstrap.activeData.righe
  );
  const [rendimentoPortafoglioPct, setRendimentoPortafoglioPct] =
    useState<number>(initialBootstrap.activeData.rendimentoPortafoglioPct);
  const [rendimentoBenchmarkPct, setRendimentoBenchmarkPct] = useState<number>(
    initialBootstrap.activeData.rendimentoBenchmarkPct
  );
  const [dataUltimoAggiornamento, setDataUltimoAggiornamento] =
    useState<string>(initialBootstrap.activeData.dataUltimoAggiornamento);
  const [ultimoImport, setUltimoImport] = useState<string | null>(
    initialBootstrap.activeData.ultimoImport ?? null
  );
  const [targetAllocation, setTargetAllocation] = useState<
    TargetAllocationItem[]
  >(initialBootstrap.activeData.targetAllocation ?? []);
  const [sogliaScostamento, setSogliaScostamento] = useState<number>(
    sanitizeSogliaScostamento(
      initialBootstrap.activeData.sogliaScostamento ?? DEFAULT_SOGLIA_SCOSTAMENTO
    )
  );
  const [liquiditaResidua, setLiquiditaResidua] = useState<number>(() =>
    sanitizeLiquiditaResidua(initialBootstrap.activeData.liquiditaResidua)
  );
  const [liquiditaResiduaMese, setLiquiditaResiduaMese] = useState<
    string | undefined
  >(() =>
    sanitizeLiquiditaResiduaMese(
      initialBootstrap.activeData.liquiditaResiduaMese
    )
  );
  const [consideraQuoteIntere, setConsideraQuoteIntere] = useState<boolean>(
    () => {
      const initialPortfolio = initialBootstrap.portfolios.find(
        (p) => p.id === initialBootstrap.activePortfolioId
      );
      return resolveConsideraQuoteIntereDefault(
        initialBootstrap.activeData.consideraQuoteIntere,
        initialPortfolio?.type
      );
    }
  );
  const [notaPortafoglio, setNotaPortafoglio] = useState<string>(
    () => initialBootstrap.activeData.notaPortafoglio ?? ''
  );
  const [consiglioPortafoglio, setConsiglioPortafoglio] = useState<string>(
    () => initialBootstrap.activeData.consiglioPortafoglio ?? ''
  );
  const [portfolioNotesRevision, setPortfolioNotesRevision] =
    useState<number>(0);
  const [noteModalState, setNoteModalState] = useState<
    | null
    | {
        scope: 'row';
        rowId: string;
        field: NoteFieldKind;
        targetLabel: string;
        initialValue: string;
      }
    | {
        scope: 'portfolio';
        portfolioId: string;
        field: NoteFieldKind;
        targetLabel: string;
        initialValue: string;
      }
  >(null);

  const [categoryFilter, setCategoryFilter] = useState<'Tutti' | AssetCategory>(
    'Tutti'
  );
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [sortState, setSortState] = useState<SortState | null>(null);

  const [activeTab, setActiveTab] = useState<AppTab>('dashboard');
  const [dashboardSort, setDashboardSort] = useState<DashboardSortKey>(() =>
    loadDashboardSortPreference()
  );
  const handleDashboardSortChange = useCallback(
    (nextSort: DashboardSortKey) => {
      setDashboardSort(nextSort);
      saveDashboardSortPreference(nextSort);
    },
    []
  );
  const [confirmModal, setConfirmModal] = useState<ConfirmModalKind | null>(
    null
  );
  const [portfolioFormModal, setPortfolioFormModal] =
    useState<PortfolioFormModalState>(null);
  const [movementsModalRowId, setMovementsModalRowId] = useState<string | null>(
    null
  );
  const [addMovementModalOpen, setAddMovementModalOpen] = useState(false);
  const [editingMovement, setEditingMovement] = useState<Movimento | null>(
    null
  );
  const [addMovementFormVersion, setAddMovementFormVersion] = useState(0);
  const [manualConversionModal, setManualConversionModal] = useState<{
    rowId: string;
    pendingMovimento: Movimento;
  } | null>(null);
  const [pendingDuplicateBannerByRow, setPendingDuplicateBannerByRow] =
    useState<Record<string, string>>({});
  const [explicitSeparateDuplicateByRow, setExplicitSeparateDuplicateByRow] =
    useState<Record<string, string>>({});
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [openTooltipCount, setOpenTooltipCount] = useState(0);
  const [tooltipCloseSignal, setTooltipCloseSignal] = useState(0);
  const [importError, setImportError] = useState<string | null>(null);
  const [excelImportModalOpen, setExcelImportModalOpen] = useState(false);
  const [updatePricesModalOpen, setUpdatePricesModalOpen] = useState(false);
  const [targetModalOpen, setTargetModalOpen] = useState(false);
  const [insertModalMode, setInsertModalMode] = useState<
    null | 'choice' | 'manual'
  >(null);
  const [backupMeta, setBackupMeta] = useState<BackupMeta | null>(() =>
    loadBackupMeta()
  );
  const [navigationKey, setNavigationKey] = useState(0);
  const [debugMode, setDebugModeState] = useState<boolean>(
    () => hasDebugUrlParam() || getStoredDebugMode()
  );

  useEffect(() => {
    if (hasDebugUrlParam() && !getStoredDebugMode()) {
      setDebugMode(true);
    }
    const syncDebugMode = () => setDebugModeState(getStoredDebugMode());
    window.addEventListener(DEBUG_MODE_EVENT, syncDebugMode);
    window.addEventListener('storage', syncDebugMode);
    return () => {
      window.removeEventListener(DEBUG_MODE_EVENT, syncDebugMode);
      window.removeEventListener('storage', syncDebugMode);
    };
  }, []);

  useEffect(() => {
    if (
      !debugMode &&
      (activeTab === 'strumenti-brand-logo' ||
        activeTab === 'strumenti-profilo-test' ||
        activeTab === 'strumenti-backlog')
    ) {
      setActiveTab('strumenti-aspetto');
    }
  }, [debugMode, activeTab]);

  const [backupRestoreError, setBackupRestoreError] = useState<string | null>(
    null
  );
  const [backupRestoreConfirm, setBackupRestoreConfirm] = useState<{
    parsed: ParsedBackup;
    dateLabel: string;
  } | null>(null);
  const [backupResetConfirmOpen, setBackupResetConfirmOpen] = useState(false);
  const [backupReminderDismissed, setBackupReminderDismissed] = useState(false);
  const [alertsBannerDismissed, setAlertsBannerDismissed] = useState(false);
  const [lastImportBackup, setLastImportBackup] =
    useState<LastImportBackup | null>(() => loadValidLastImportBackup());
  const [excelImportSummary, setExcelImportSummary] = useState<string | null>(
    null
  );
  const [saveIndicator, setSaveIndicator] = useState(false);
  const [tradingMode, setTradingMode] = useState(false);
  const [showScrollTop, setShowScrollTop] = useState<boolean>(false);

  const skipNextSaveRef = useRef<boolean>(true);
  const loadedPortfolioIdRef = useRef<string | null>(
    initialBootstrap.activePortfolioId
  );
  const saveTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const excelSummaryTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(
    null
  );
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const mainScrollRef = useRef<HTMLElement | null>(null);
  const tableScrollRef = useRef<HTMLDivElement | null>(null);
  const titleBarRef = useRef<HTMLDivElement | null>(null);
  const [titleBarHeight, setTitleBarHeight] = useState<number>(76);
  const filterBarRef = useRef<HTMLDivElement | null>(null);
  const [filterBarHeight, setFilterBarHeight] = useState<number>(56);
  const lastOverlayEscAtRef = useRef<number>(0);
  const manualQuantityRef = useRef<number>(0);
  const manualPmcRef = useRef<number>(0);

  const openModalCount =
    (confirmModal !== null ? 1 : 0) +
    (portfolioFormModal !== null ? 1 : 0) +
    (movementsModalRowId !== null ? 1 : 0) +
    (addMovementModalOpen ? 1 : 0) +
    (manualConversionModal !== null ? 1 : 0) +
    (excelImportModalOpen ? 1 : 0) +
    (updatePricesModalOpen ? 1 : 0) +
    (targetModalOpen ? 1 : 0) +
    (insertModalMode !== null ? 1 : 0) +
    (backupRestoreConfirm !== null ? 1 : 0) +
    (backupResetConfirmOpen ? 1 : 0);
  const isTooltipOpen = openTooltipCount > 0;

  // Refs synced with React state for the single centralized Esc handler
  const openModalCountRef = useRef(0);
  const isDropdownOpenRef = useRef(false);
  const isTooltipOpenRef = useRef(false);
  const isTradingModeRef = useRef(false);
  const confirmModalRef = useRef<ConfirmModalKind | null>(null);
  const portfolioFormModalRef = useRef<PortfolioFormModalState>(null);
  const movementsModalRowIdRef = useRef<string | null>(null);
  const addMovementModalOpenRef = useRef(false);
  const manualConversionModalRef = useRef<{
    rowId: string;
    pendingMovimento: Movimento;
  } | null>(null);
  const excelImportModalOpenRef = useRef(false);
  const updatePricesModalOpenRef = useRef(false);
  const targetModalOpenRef = useRef(false);
  const insertModalModeRef = useRef<null | 'choice' | 'manual'>(null);
  const backupRestoreConfirmRef = useRef<boolean>(false);
  const backupResetConfirmOpenRef = useRef(false);

  useEffect(() => {
    openModalCountRef.current = openModalCount;
    confirmModalRef.current = confirmModal;
    portfolioFormModalRef.current = portfolioFormModal;
    movementsModalRowIdRef.current = movementsModalRowId;
    addMovementModalOpenRef.current = addMovementModalOpen;
    manualConversionModalRef.current = manualConversionModal;
    excelImportModalOpenRef.current = excelImportModalOpen;
    updatePricesModalOpenRef.current = updatePricesModalOpen;
    targetModalOpenRef.current = targetModalOpen;
    insertModalModeRef.current = insertModalMode;
    backupRestoreConfirmRef.current = backupRestoreConfirm !== null;
    backupResetConfirmOpenRef.current = backupResetConfirmOpen;
  }, [
    openModalCount,
    confirmModal,
    portfolioFormModal,
    movementsModalRowId,
    addMovementModalOpen,
    manualConversionModal,
    excelImportModalOpen,
    updatePricesModalOpen,
    targetModalOpen,
    insertModalMode,
    backupRestoreConfirm,
    backupResetConfirmOpen,
  ]);

  useEffect(() => {
    isDropdownOpenRef.current = isDropdownOpen;
  }, [isDropdownOpen]);

  useEffect(() => {
    isTooltipOpenRef.current = isTooltipOpen;
  }, [isTooltipOpen]);

  const isTradingView = tradingMode;

  useEffect(() => {
    isTradingModeRef.current = isTradingView;
  }, [isTradingView]);

  // Lock html/body/#root overflow via conditional class while Trading Mode is active
  // and cleanly restore normal overflow when exiting Trading Mode
  useEffect(() => {
    if (typeof document === 'undefined') return;
    document.documentElement.classList.toggle(
      'trading-mode-active',
      isTradingView
    );
    document.body.classList.toggle('trading-mode-active', isTradingView);

    if (!isTradingView) {
      document.documentElement.style.removeProperty('overflow');
      document.body.style.removeProperty('overflow');
    }

    return () => {
      document.documentElement.classList.remove('trading-mode-active');
      document.body.classList.remove('trading-mode-active');
    };
  }, [isTradingView]);

  useEffect(() => {
    if (isTradingView && activeTab === 'dettaglio' && mainScrollRef.current) {
      mainScrollRef.current.scrollTo({ top: 0 });
      setShowScrollTop(false);
    }
  }, [isTradingView, activeTab]);

  // Measure actual sticky title+dates bar and filter chip bar heights so each sticky layer locks cleanly right below the previous one
  useEffect(() => {
    if (activeTab !== 'dettaglio' || isTradingView) return;
    const titleEl = titleBarRef.current;
    const filterEl = filterBarRef.current;
    if (!titleEl && !filterEl) return;

    const updateHeights = () => {
      if (titleEl) {
        const measuredTitle = Math.floor(
          titleEl.getBoundingClientRect().height
        );
        if (measuredTitle > 0) {
          setTitleBarHeight(measuredTitle);
        }
      }
      if (filterEl) {
        const measuredFilter = Math.floor(
          filterEl.getBoundingClientRect().height
        );
        if (measuredFilter > 0) {
          setFilterBarHeight(measuredFilter);
        }
      }
    };

    updateHeights();

    if (typeof ResizeObserver !== 'undefined') {
      const observer = new ResizeObserver(updateHeights);
      if (titleEl) observer.observe(titleEl);
      if (filterEl) observer.observe(filterEl);
      return () => observer.disconnect();
    }

    window.addEventListener('resize', updateHeights);
    return () => window.removeEventListener('resize', updateHeights);
  }, [activeTab, isTradingView, activePortfolioId, righe.length, lastImportBackup]);

  const reportTooltipOpenChange = useCallback((delta: 1 | -1) => {
    setOpenTooltipCount((prev) => Math.max(0, prev + delta));
  }, []);

  const tooltipOverlayContextValue = useMemo<TooltipOverlayContextValue>(
    () => ({
      reportOpenChange: reportTooltipOpenChange,
      closeSignal: tooltipCloseSignal,
    }),
    [reportTooltipOpenChange, tooltipCloseSignal]
  );

  const activePortfolio = useMemo(
    () => portfolios.find((p) => p.id === activePortfolioId) ?? null,
    [portfolios, activePortfolioId]
  );

  const triggerSaveToast = useCallback(() => {
    if (saveTimeoutRef.current) {
      clearTimeout(saveTimeoutRef.current);
    }
    setSaveIndicator(true);
    saveTimeoutRef.current = setTimeout(() => {
      setSaveIndicator(false);
    }, 2000);
  }, []);

  // Restore Trading Mode layout preference on mount (without requesting fullscreen).
  // If Trading Mode was persisted active and a portfolio exists, open Riepilogo in Trading Mode;
  // otherwise default initial view stays on Dashboard.
  useEffect(() => {
    try {
      if (
        window.localStorage.getItem(TRADING_MODE_KEY) === 'true' &&
        initialBootstrap.activePortfolioId
      ) {
        setTradingMode(true);
        setActiveTab('panoramica');
      }
    } catch {
      // Ignore storage errors gracefully
    }
  }, [initialBootstrap.activePortfolioId]);

  const enterTradingMode = useCallback(() => {
    setIsDropdownOpen(false);
    setTradingMode(true);
    try {
      window.localStorage.setItem(TRADING_MODE_KEY, 'true');
    } catch {
      // Ignore storage errors gracefully
    }
    try {
      const el = document.documentElement;
      if (el && typeof el.requestFullscreen === 'function') {
        const result = el.requestFullscreen();
        if (result && typeof result.catch === 'function') {
          result.catch(() => {
            // Silently ignore fullscreen refusal (e.g. inside iframe)
          });
        }
      }
    } catch {
      // Silently ignore
    }
  }, []);

  const exitTradingMode = useCallback(() => {
    setIsDropdownOpen(false);
    setTradingMode(false);
    try {
      window.localStorage.setItem(TRADING_MODE_KEY, 'false');
    } catch {
      // Ignore storage errors gracefully
    }
    try {
      if (
        document.fullscreenElement &&
        typeof document.exitFullscreen === 'function'
      ) {
        const result = document.exitFullscreen();
        if (result && typeof result.catch === 'function') {
          result.catch(() => {
            // Silently ignore
          });
        }
      }
    } catch {
      // Silently ignore
    }
  }, []);

  const exitTradingModeRef = useRef(exitTradingMode);
  useEffect(() => {
    exitTradingModeRef.current = exitTradingMode;
  }, [exitTradingMode]);

  // Sync Trading Mode when browser exits native fullscreen (e.g. Chrome intercepting Esc).
  // Respects the exact same strict ref priority so overlays close first without exiting Trading Mode.
  useEffect(() => {
    const handleFullscreenChange = () => {
      if (!document.fullscreenElement) {
        if (performance.now() - lastOverlayEscAtRef.current < 1000) {
          return;
        }

        if (openModalCountRef.current > 0) {
          lastOverlayEscAtRef.current = performance.now();
          if (backupResetConfirmOpenRef.current) {
            setBackupResetConfirmOpen(false);
          } else if (backupRestoreConfirmRef.current) {
            setBackupRestoreConfirm(null);
          } else if (confirmModalRef.current !== null) {
            setConfirmModal(null);
          } else if (manualConversionModalRef.current !== null) {
            setManualConversionModal(null);
          } else if (addMovementModalOpenRef.current) {
            setAddMovementModalOpen(false);
            setEditingMovement(null);
          } else if (movementsModalRowIdRef.current !== null) {
            setMovementsModalRowId(null);
          } else if (excelImportModalOpenRef.current) {
            setExcelImportModalOpen(false);
          } else if (updatePricesModalOpenRef.current) {
            setUpdatePricesModalOpen(false);
          } else if (targetModalOpenRef.current) {
            setTargetModalOpen(false);
          } else if (insertModalModeRef.current !== null) {
            setInsertModalMode(null);
          } else if (portfolioFormModalRef.current !== null) {
            setPortfolioFormModal(null);
          }
          return;
        }
        if (isDropdownOpenRef.current) {
          lastOverlayEscAtRef.current = performance.now();
          setIsDropdownOpen(false);
          return;
        }
        if (isTooltipOpenRef.current) {
          lastOverlayEscAtRef.current = performance.now();
          setTooltipCloseSignal((prev) => prev + 1);
          return;
        }

        setTradingMode(false);
        try {
          window.localStorage.setItem(TRADING_MODE_KEY, 'false');
        } catch {
          // Ignore storage errors gracefully
        }
      }
    };
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    return () => {
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
    };
  }, []);

  // SINGLE centralized Esc listener for the entire app with strict layered priority:
  // 1) Open modal -> close top modal only
  // 2) Portfolio selector dropdown -> close dropdown only
  // 3) Open "?" tooltip -> close tooltip only
  // 4) Trading Mode active (no overlay open) -> exit Trading Mode
  useEffect(() => {
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.repeat) return;

      if (openModalCountRef.current > 0) {
        e.preventDefault();
        lastOverlayEscAtRef.current = performance.now();
        if (backupResetConfirmOpenRef.current) {
          setBackupResetConfirmOpen(false);
        } else if (backupRestoreConfirmRef.current) {
          setBackupRestoreConfirm(null);
        } else if (confirmModalRef.current !== null) {
          setConfirmModal(null);
        } else if (manualConversionModalRef.current !== null) {
          setManualConversionModal(null);
        } else if (addMovementModalOpenRef.current) {
          setAddMovementModalOpen(false);
          setEditingMovement(null);
        } else if (movementsModalRowIdRef.current !== null) {
          setMovementsModalRowId(null);
        } else if (excelImportModalOpenRef.current) {
          setExcelImportModalOpen(false);
        } else if (updatePricesModalOpenRef.current) {
          setUpdatePricesModalOpen(false);
        } else if (targetModalOpenRef.current) {
          setTargetModalOpen(false);
        } else if (insertModalModeRef.current !== null) {
          setInsertModalMode(null);
        } else if (portfolioFormModalRef.current !== null) {
          setPortfolioFormModal(null);
        }
        return;
      }

      if (isDropdownOpenRef.current) {
        e.preventDefault();
        lastOverlayEscAtRef.current = performance.now();
        setIsDropdownOpen(false);
        return;
      }

      if (isTooltipOpenRef.current) {
        e.preventDefault();
        lastOverlayEscAtRef.current = performance.now();
        setTooltipCloseSignal((prev) => prev + 1);
        return;
      }

      if (isTradingModeRef.current) {
        e.preventDefault();
        exitTradingModeRef.current();
        return;
      }
    };

    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, []);

  // Persist active portfolio state in localStorage in real time under "portafoglio_dati_<id>"
  useEffect(() => {
    if (!activePortfolioId) {
      skipNextSaveRef.current = false;
      return;
    }

    if (loadedPortfolioIdRef.current !== activePortfolioId) {
      return;
    }

    if (skipNextSaveRef.current) {
      skipNextSaveRef.current = false;
      return;
    }

    const payload: PortfolioStoragePayload = {
      righe,
      rendimentoPortafoglioPct,
      rendimentoBenchmarkPct,
      dataUltimoAggiornamento,
      ...(ultimoImport ? { ultimoImport } : {}),
      ...(targetAllocation.length > 0 ? { targetAllocation } : {}),
      ...(sogliaScostamento !== DEFAULT_SOGLIA_SCOSTAMENTO ||
      targetAllocation.length > 0
        ? { sogliaScostamento }
        : {}),
      liquiditaResidua,
      ...(liquiditaResiduaMese ? { liquiditaResiduaMese } : {}),
      consideraQuoteIntere,
      notaPortafoglio,
      consiglioPortafoglio,
    };
    savePortfolioData(activePortfolioId, payload);
    triggerSaveToast();
  }, [
    activePortfolioId,
    righe,
    rendimentoPortafoglioPct,
    rendimentoBenchmarkPct,
    dataUltimoAggiornamento,
    ultimoImport,
    targetAllocation,
    sogliaScostamento,
    liquiditaResidua,
    liquiditaResiduaMese,
    consideraQuoteIntere,
    notaPortafoglio,
    consiglioPortafoglio,
    triggerSaveToast,
  ]);

  useEffect(() => {
    return () => {
      if (saveTimeoutRef.current) {
        clearTimeout(saveTimeoutRef.current);
      }
    };
  }, []);

  // Reset <main> scroll to top and sync "Torna su" visibility whenever active tab changes
  useEffect(() => {
    if (mainScrollRef.current) {
      mainScrollRef.current.scrollTo({ top: 0 });
    }
    if (tableScrollRef.current) {
      tableScrollRef.current.scrollTo({ top: 0 });
    }
    setShowScrollTop(false);
  }, [activeTab]);

  const enrichedRows: EnrichedPortfolioRow[] = useMemo(() => {
    return righe.map((row, originalIndex) => {
      const metrics = computeRowEffectiveMetrics(row);
      let dataCarico: string | null = null;
      if (row.movimenti.length > 0) {
        const validMovDates = row.movimenti
          .map((m) => extractIsoDate(m.data))
          .filter((d): d is string => d !== null)
          .sort();
        dataCarico = validMovDates[0] ?? null;
      } else {
        dataCarico = extractIsoDate(row.createdAt);
      }

      return {
        ...row,
        originalIndex,
        hasMovimenti: metrics.hasMovimenti,
        dataCarico,
        quantita: metrics.quantitaTotale,
        prezzoCarico: metrics.pmc,
        valoreCarico: metrics.investitoTotale,
        valoreAttuale: metrics.valoreAttuale,
        costoAnnuoStimato: metrics.costoAnnuoStimato,
        plusMinusEuro: metrics.plusMinusEuro,
        plusMinusPct: metrics.plusMinusPct,
      };
    });
  }, [righe]);

  const summary = useMemo(() => {
    let valoreTotale = 0;
    let valoreCaricoTotale = 0;
    let costoAnnuoTotaleEuro = 0;
    let totalPlusMinusEuro = 0;
    let activeInstrumentsCount = 0;

    const categoryTotals: Record<AssetCategory, number> = {
      Azioni: 0,
      Obbligazioni: 0,
      ETF: 0,
      Fondi: 0,
      Polizze: 0,
      Liquidità: 0,
      Altro: 0,
    };

    for (const row of enrichedRows) {
      valoreTotale += row.valoreAttuale;
      valoreCaricoTotale += row.valoreCarico;
      costoAnnuoTotaleEuro += row.costoAnnuoStimato;
      totalPlusMinusEuro += row.plusMinusEuro;
      categoryTotals[row.categoria] += row.valoreAttuale;
      if (row.valoreAttuale > 0) {
        activeInstrumentsCount += 1;
      }
    }

    const costoAnnuoTotalePct =
      valoreTotale > 0 ? (costoAnnuoTotaleEuro / valoreTotale) * 100 : 0;
    const plusMinusPct =
      valoreCaricoTotale > 0
        ? (totalPlusMinusEuro / valoreCaricoTotale) * 100
        : null;

    const costoEtfRiferimentoEuro =
      valoreTotale * (GLOBAL_ETF_REFERENCE_FEE_PCT / 100);
    const differenzaCostiEuro = costoAnnuoTotaleEuro - costoEtfRiferimentoEuro;
    const differenzaCostiPct =
      valoreTotale > 0 ? (differenzaCostiEuro / valoreTotale) * 100 : 0;

    const deltaBenchmarkPct = rendimentoPortafoglioPct - rendimentoBenchmarkPct;
    const differenzaRendimentoEuro = valoreTotale * (deltaBenchmarkPct / 100);

    const allocationData: AllocationDatum[] = CATEGORIES.map((cat) => {
      const value = categoryTotals[cat];
      return {
        name: cat,
        value,
        sharePct: valoreTotale > 0 ? (value / valoreTotale) * 100 : 0,
        color: CATEGORY_COLORS[cat],
      };
    });

    const chartSlices = allocationData.filter((item) => item.value > 0);

    return {
      valoreTotale,
      valoreCaricoTotale,
      totalPlusMinusEuro,
      plusMinusPct,
      costoAnnuoTotaleEuro,
      costoAnnuoTotalePct,
      costoEtfRiferimentoEuro,
      differenzaCostiEuro,
      differenzaCostiPct,
      deltaBenchmarkPct,
      differenzaRendimentoEuro,
      activeInstrumentsCount,
      allocationData,
      chartSlices,
    };
  }, [enrichedRows, rendimentoPortafoglioPct, rendimentoBenchmarkPct]);

  // Storico portafoglio: stato snapshot e salvataggio automatico mensile
  const [storicoSnapshots, setStoricoSnapshots] = useState<PortfolioSnapshot[]>(
    () => (activePortfolioId ? getSnapshots(activePortfolioId) : [])
  );
  const autoSnapshotCheckedIdsRef = useRef<Set<string>>(new Set());

  const buildCurrentSnapshotInput = useCallback((): SnapshotInput => {
    const allocazione: Record<string, number> = {};
    for (const item of summary.allocationData) {
      if (item.value > 0 && item.sharePct > 0) {
        allocazione[item.name] = Math.round(item.sharePct * 100) / 100;
      }
    }
    return {
      valoreTotale: summary.valoreTotale,
      investitoTotale: summary.valoreCaricoTotale,
      plTotale: summary.totalPlusMinusEuro,
      plPerc: summary.plusMinusPct ?? 0,
      allocazione,
    };
  }, [summary]);

  // Ricarica gli snapshot quando cambia il portafoglio attivo
  useEffect(() => {
    if (!activePortfolioId) {
      setStoricoSnapshots([]);
      return;
    }
    setStoricoSnapshots(getSnapshots(activePortfolioId));
  }, [activePortfolioId]);

  // Snapshot automatico mensile all'apertura / caricamento del portafoglio attivo
  useEffect(() => {
    if (!activePortfolioId) return;
    if (loadedPortfolioIdRef.current !== activePortfolioId) return;
    if (righe.length === 0) return;

    const currentMonthKey = `${activePortfolioId}:${getCurrentYearMonthLocal()}`;
    if (autoSnapshotCheckedIdsRef.current.has(currentMonthKey)) return;

    autoSnapshotCheckedIdsRef.current.add(currentMonthKey);
    if (!hasSnapshotForMonth(activePortfolioId)) {
      const updated = saveSnapshot(activePortfolioId, {
        ...buildCurrentSnapshotInput(),
        tipo: 'automatica',
      });
      setStoricoSnapshots(updated);
    }
  }, [activePortfolioId, righe.length, buildCurrentSnapshotInput]);

  const handleSaveSnapshotNow = useCallback(
    (customDate?: string) => {
      if (!activePortfolioId) return;
      const snapshotInput = buildCurrentSnapshotInput();
      const updated = saveSnapshot(activePortfolioId, {
        ...snapshotInput,
        ...(customDate ? { data: customDate } : {}),
        tipo: 'manuale',
      });
      setStoricoSnapshots(updated);
      triggerSaveToast();
    },
    [activePortfolioId, buildCurrentSnapshotInput, triggerSaveToast]
  );

  const handleDeleteManualSnapshots = useCallback(() => {
    if (!activePortfolioId) return;
    const remaining = deleteSnapshots(activePortfolioId, 'manuale');
    setStoricoSnapshots(remaining);
  }, [activePortfolioId]);

  const handleDeleteAllSnapshots = useCallback(() => {
    if (!activePortfolioId) return;
    const currentMonthKey = `${activePortfolioId}:${getCurrentYearMonthLocal()}`;
    autoSnapshotCheckedIdsRef.current.add(currentMonthKey);
    deleteSnapshots(activePortfolioId);
    setStoricoSnapshots([]);
  }, [activePortfolioId]);

  const displayedRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const filtered = enrichedRows.filter((row) => {
      const matchesCat =
        categoryFilter === 'Tutti' || row.categoria === categoryFilter;
      const matchesSearch =
        q === '' ||
        row.isin.toLowerCase().includes(q) ||
        row.nome.toLowerCase().includes(q);
      return matchesCat && matchesSearch;
    });

    if (!sortState) {
      return filtered;
    }

    const { key, direction } = sortState;
    const factor = direction === 'asc' ? 1 : -1;

    return [...filtered].sort((a, b) => {
      let cmp = 0;

      if (key === 'isin' || key === 'nome' || key === 'categoria') {
        cmp = a[key].localeCompare(b[key], 'it', { sensitivity: 'base' });
      } else if (key === 'dataCarico') {
        const aVal = a.dataCarico;
        const bVal = b.dataCarico;
        if (aVal === null && bVal === null) cmp = 0;
        else if (aVal === null) return 1;
        else if (bVal === null) return -1;
        else cmp = aVal.localeCompare(bVal);
      } else if (key === 'plusMinusPct') {
        const aVal = a.plusMinusPct;
        const bVal = b.plusMinusPct;
        if (aVal === null && bVal === null) cmp = 0;
        else if (aVal === null) cmp = 1;
        else if (bVal === null) cmp = -1;
        else cmp = aVal - bVal;
      } else {
        cmp = a[key] - b[key];
      }

      if (cmp !== 0) {
        return cmp * factor;
      }
      return a.originalIndex - b.originalIndex;
    });
  }, [enrichedRows, categoryFilter, searchQuery, sortState]);

  const filteredTableSummary = useMemo(() => {
    let valoreTotale = 0;
    let valoreCaricoTotale = 0;
    let costoAnnuoTotaleEuro = 0;
    let totalPlusMinusEuro = 0;

    for (const row of displayedRows) {
      valoreTotale += row.valoreAttuale;
      valoreCaricoTotale += row.valoreCarico;
      costoAnnuoTotaleEuro += row.costoAnnuoStimato;
      totalPlusMinusEuro += row.plusMinusEuro;
    }

    const costoAnnuoTotalePct =
      valoreTotale > 0 ? (costoAnnuoTotaleEuro / valoreTotale) * 100 : 0;
    const plusMinusPct =
      valoreCaricoTotale > 0
        ? (totalPlusMinusEuro / valoreCaricoTotale) * 100
        : null;

    return {
      valoreTotale,
      valoreCaricoTotale,
      totalPlusMinusEuro,
      plusMinusPct,
      costoAnnuoTotaleEuro,
      costoAnnuoTotalePct,
    };
  }, [displayedRows]);

  const totalRowBaseLabel =
    searchQuery.trim() !== ''
      ? 'Totale risultati'
      : categoryFilter !== 'Tutti'
        ? `Totale ${categoryFilter}`
        : 'Totale portafoglio';

  const totalRowLabel =
    displayedRows.length === 0
      ? `${totalRowBaseLabel}: 0,00 €`
      : `${totalRowBaseLabel} (${displayedRows.length} ${
          displayedRows.length === 1 ? 'strumento' : 'strumenti'
        })`;

  const daysSincePriceUpdate = useMemo(
    () => getDaysSinceIsoDate(dataUltimoAggiornamento),
    [dataUltimoAggiornamento]
  );

  useEffect(() => {
    setPendingDuplicateBannerByRow({});
    setExplicitSeparateDuplicateByRow({});
    setExcelImportSummary(null);
  }, [activePortfolioId]);

  useEffect(() => {
    return () => {
      if (excelSummaryTimeoutRef.current) {
        clearTimeout(excelSummaryTimeoutRef.current);
      }
    };
  }, []);

  const handleConfirmExcelImport = useCallback(
    (result: ExcelImportResult) => {
      const updateMap = new Map(
        result.updates.map((upd) => [upd.existingRowId, upd])
      );
      const priceUpdateMap = new Map(
        (result.priceUpdates ?? []).map((p) => [
          p.existingRowId,
          p.prezzoAttuale,
        ])
      );
      const integrativeByRowId = new Map<string, Movimento[]>();
      for (const item of result.integrativeMovements) {
        if (
          !Number.isFinite(item.quantita) ||
          item.quantita <= 0 ||
          !Number.isFinite(item.prezzo) ||
          item.prezzo <= 0
        ) {
          continue;
        }
        const mov: Movimento = {
          id: createRowId(),
          data: isValidIsoDate(item.data) ? item.data : getTodayIsoDate(),
          quantita: item.quantita,
          prezzo: item.prezzo,
          commissioni: 0,
          note: item.note || 'Movimento integrativo da import file',
        };
        const list = integrativeByRowId.get(item.existingRowId) ?? [];
        list.push(mov);
        integrativeByRowId.set(item.existingRowId, list);
      }

      let appliedUpdatesCount = 0;
      let appliedPriceUpdatesCount = 0;
      let appliedIntegrativeCount = 0;
      const createdRows: PortfolioRow[] = [];
      const separateDuplicateMarks: Record<string, string> = {};

      for (const item of result.newRows) {
        const cleanIsin = normalizeIsin(item.isin);
        if (
          validateIsin(cleanIsin) !== 'valid' ||
          item.quantita <= 0 ||
          item.prezzoCarico < 0
        ) {
          continue;
        }
        const newId = createRowId();
        const createdRow: PortfolioRow = {
          id: newId,
          isin: cleanIsin,
          nome: item.nome,
          categoria: item.categoria,
          quantita: item.quantita,
          prezzoCarico: item.prezzoCarico,
          prezzoAttuale: item.prezzoAttuale,
          costoAnnuoPct: item.costoAnnuoPct,
          movimenti: [],
          createdAt: extractIsoDate(item.dataCarico) ?? getTodayIsoDate(),
        };
        if (item.importValidationWarning) {
          createdRow.importValidationWarning = item.importValidationWarning;
        }
        if (item.terDaCompletare) {
          createdRow.terDaCompletare = true;
        }
        createdRows.push(createdRow);
        if (item.markAsSeparateDuplicate) {
          separateDuplicateMarks[newId] = cleanIsin;
        }
      }

      // Count how many updates, price-only updates, and integrative movements will safely apply
      for (const row of righe) {
        if (priceUpdateMap.has(row.id)) {
          appliedPriceUpdatesCount += 1;
        }
        if (updateMap.has(row.id) && row.movimenti.length === 0) {
          appliedUpdatesCount += 1;
        }
        const toAdd = integrativeByRowId.get(row.id);
        if (toAdd && toAdd.length > 0 && row.movimenti.length > 0) {
          appliedIntegrativeCount += toAdd.length;
        }
      }

      if (
        appliedUpdatesCount > 0 ||
        appliedPriceUpdatesCount > 0 ||
        appliedIntegrativeCount > 0 ||
        createdRows.length > 0
      ) {
        // Salva fotografia dello stato precedente in localStorage (valida 24h) per rollback
        if (activePortfolioId) {
          const snapshot: LastImportBackup = {
            timestamp: new Date().toISOString(),
            portafoglioId: activePortfolioId,
            righePrecedenti: righe.map((r) => ({
              ...r,
              movimenti: r.movimenti.map((m) => ({ ...m })),
            })),
          };
          saveLastImportBackup(snapshot);
          setLastImportBackup(snapshot);
        }

        setRighe((prev) => {
          const updatedPrev = prev.map((row) => {
            const newPriceOnly = priceUpdateMap.get(row.id);
            if (newPriceOnly !== undefined) {
              return {
                ...row,
                prezzoAttuale: newPriceOnly,
              };
            }
            const toAdd = integrativeByRowId.get(row.id);
            if (toAdd && toAdd.length > 0 && row.movimenti.length > 0) {
              return {
                ...row,
                movimenti: [...row.movimenti, ...toAdd],
              };
            }
            const upd = updateMap.get(row.id);
            if (!upd || row.movimenti.length > 0) {
              return row;
            }
            const hasIncomingTer =
              Number.isFinite(upd.costoAnnuoPct) && upd.costoAnnuoPct > 0;
            const nextCostoAnnuoPct = hasIncomingTer
              ? upd.costoAnnuoPct
              : row.costoAnnuoPct;

            const incomingCategoria = upd.categoria;
            const nextCategoria: AssetCategory =
              incomingCategoria && incomingCategoria !== 'Altro'
                ? incomingCategoria
                : row.categoria !== 'Altro'
                  ? row.categoria
                  : (incomingCategoria ?? row.categoria);

            const trimmedIncomingNome = (upd.nome ?? '').trim();
            const nextNome =
              trimmedIncomingNome !== '' &&
              trimmedIncomingNome.toUpperCase() !== '[NOME]'
                ? trimmedIncomingNome
                : row.nome;

            const nextRow: PortfolioRow = {
              ...row,
              nome: nextNome,
              categoria: nextCategoria,
              quantita: upd.quantita,
              prezzoCarico: upd.prezzoCarico,
              prezzoAttuale: upd.prezzoAttuale,
              costoAnnuoPct: nextCostoAnnuoPct,
            };
            if (upd.importValidationWarning) {
              nextRow.importValidationWarning = upd.importValidationWarning;
            } else {
              delete nextRow.importValidationWarning;
            }
            if (upd.terDaCompletare && !(nextCostoAnnuoPct > 0)) {
              nextRow.terDaCompletare = true;
            } else {
              delete nextRow.terDaCompletare;
            }
            return nextRow;
          });
          return [...updatedPrev, ...createdRows];
        });

        if (Object.keys(separateDuplicateMarks).length > 0) {
          setExplicitSeparateDuplicateByRow((prev) => ({
            ...prev,
            ...separateDuplicateMarks,
          }));
        }

        if (createdRows.length > 0) {
          setCategoryFilter('Tutti');
          setSearchQuery('');
        }

        setUltimoImport(getTodayIsoDate());
      }

      if (
        result.dataUltimoAggiornamento &&
        isValidIsoDate(result.dataUltimoAggiornamento)
      ) {
        setDataUltimoAggiornamento(result.dataUltimoAggiornamento);
      } else if (appliedPriceUpdatesCount > 0) {
        setDataUltimoAggiornamento(getTodayIsoDate());
      }

      const skippedTotal =
        result.skippedDuplicatesCount + result.skippedConflictsCount;

      setExcelImportModalOpen(false);
      const priceOnlyNote =
        appliedPriceUpdatesCount > 0
          ? ` Aggiornati ${appliedPriceUpdatesCount} ${appliedPriceUpdatesCount === 1 ? 'prezzo' : 'prezzi'}.`
          : '';
      setExcelImportSummary(
        `Importate ${createdRows.length} nuove posizioni. Aggiornate ${appliedUpdatesCount} posizioni.${priceOnlyNote} Aggiunti ${appliedIntegrativeCount} movimenti integrativi. Saltate ${skippedTotal}.`
      );
      if (excelSummaryTimeoutRef.current) {
        clearTimeout(excelSummaryTimeoutRef.current);
      }
      excelSummaryTimeoutRef.current = setTimeout(() => {
        setExcelImportSummary(null);
      }, 8000);
    },
    [activePortfolioId, righe]
  );

  const handleConfirmPriceUpdate = useCallback((result: PriceUpdateResult) => {
    const priceByRowId = new Map<string, number>(
      result.updates.map((u) => [u.rowId, u.newPrice])
    );

    if (priceByRowId.size > 0) {
      setRighe((prev) =>
        prev.map((row) => {
          const nextPrice = priceByRowId.get(row.id);
          if (nextPrice === undefined) return row;
          return {
            ...row,
            prezzoAttuale: nextPrice,
          };
        })
      );
      setDataUltimoAggiornamento(
        isValidIsoDate(result.priceDate) ? result.priceDate : getTodayIsoDate()
      );
    }

    setUpdatePricesModalOpen(false);
    setExcelImportSummary(
      `Aggiornati ${result.updatedCount} ${result.updatedCount === 1 ? 'prezzo' : 'prezzi'}. ${result.unchangedCount} ${result.unchangedCount === 1 ? 'invariato' : 'invariati'}. ${result.notFoundCount} ${result.notFoundCount === 1 ? 'non trovato' : 'non trovati'}.`
    );
    if (excelSummaryTimeoutRef.current) {
      clearTimeout(excelSummaryTimeoutRef.current);
    }
    excelSummaryTimeoutRef.current = setTimeout(() => {
      setExcelImportSummary(null);
    }, 8000);
  }, []);

  const duplicateInfoByRowId = useMemo(() => {
    const result = new Map<
      string,
      {
        normalizedIsin: string;
        bannerTarget: {
          id: string;
          rowNumber: number;
          nome: string;
        } | null;
        badgeLabel: string | null;
        badgeTooltip: string | null;
      }
    >();

    const displayedIndexById = new Map<string, number>();
    displayedRows.forEach((row, idx) => {
      displayedIndexById.set(row.id, idx + 1);
    });

    const groups = new Map<
      string,
      Array<{
        id: string;
        nome: string;
        rowNumber: number;
        isPending: boolean;
        isExplicitSeparate: boolean;
      }>
    >();

    righe.forEach((row, righeIndex) => {
      const normalized = normalizeIsin(row.isin);
      if (validateIsin(normalized) !== 'valid') return;
      const entry = {
        id: row.id,
        nome: row.nome.trim() || 'Senza nome',
        rowNumber: displayedIndexById.get(row.id) ?? righeIndex + 1,
        isPending: pendingDuplicateBannerByRow[row.id] === normalized,
        isExplicitSeparate:
          explicitSeparateDuplicateByRow[row.id] === normalized,
      };
      const list = groups.get(normalized);
      if (list) {
        list.push(entry);
      } else {
        groups.set(normalized, [entry]);
      }
    });

    groups.forEach((entries, normalizedIsin) => {
      if (entries.length < 2) return;

      const nonPendingEntries = entries.filter((e) => !e.isPending);
      const hasExplicitSeparate = nonPendingEntries.some(
        (e) => e.isExplicitSeparate
      );
      const firstNonPendingId = nonPendingEntries[0]?.id ?? null;

      entries.forEach((entry) => {
        if (entry.isPending) {
          const existing =
            entries.find(
              (other) => other.id !== entry.id && !other.isPending
            ) ??
            entries.find((other) => other.id !== entry.id) ??
            null;

          if (existing) {
            result.set(entry.id, {
              normalizedIsin,
              bannerTarget: {
                id: existing.id,
                rowNumber: existing.rowNumber,
                nome: existing.nome,
              },
              badgeLabel: null,
              badgeTooltip: null,
            });
          }
          return;
        }

        const otherNonPending = nonPendingEntries.filter(
          (other) => other.id !== entry.id
        );
        if (otherNonPending.length === 0) return;

        const isDuplicateSecondary = hasExplicitSeparate
          ? entry.isExplicitSeparate
          : entry.id !== firstNonPendingId;

        const otherRowNumbers = otherNonPending
          .map((other) => other.rowNumber)
          .join(', ');
        const otherNames = otherNonPending
          .map((other) => `riga ${other.rowNumber} (${other.nome})`)
          .join(', ');

        result.set(entry.id, {
          normalizedIsin,
          bannerTarget: null,
          badgeLabel: isDuplicateSecondary
            ? 'duplicato'
            : otherNonPending.length === 1
              ? `anche in riga ${otherRowNumbers}`
              : `anche in righe ${otherRowNumbers}`,
          badgeTooltip: `ISIN condiviso con ${otherNames}`,
        });
      });
    });

    return result;
  }, [
    righe,
    displayedRows,
    pendingDuplicateBannerByRow,
    explicitSeparateDuplicateByRow,
  ]);

  const handleToggleSort = (key: SortKey) => {
    setSortState((prev) => {
      if (!prev || prev.key !== key) {
        return { key, direction: 'asc' };
      }
      if (prev.direction === 'asc') {
        return { key, direction: 'desc' };
      }
      return null;
    });
  };

  const handleAddRow = () => {
    const newRow: PortfolioRow = {
      id: createRowId(),
      isin: '',
      nome: '',
      categoria: 'ETF',
      quantita: 0,
      prezzoCarico: 0,
      prezzoAttuale: 0,
      costoAnnuoPct: 0.2,
      movimenti: [],
      createdAt: getTodayIsoDate(),
    };
    setRighe((prev) => [...prev, newRow]);
    setCategoryFilter('Tutti');
    setSearchQuery('');
  };

  const handleCreateManualInstrument = (values: ManualInstrumentValues) => {
    const newRow: PortfolioRow = {
      id: createRowId(),
      isin: values.isin,
      nome: values.nome,
      categoria: values.categoria,
      quantita: values.quantita,
      prezzoCarico: values.prezzoCarico,
      prezzoAttuale: values.prezzoAttuale,
      costoAnnuoPct: values.costoAnnuoPct,
      movimenti: [],
      createdAt: getTodayIsoDate(),
    };
    setRighe((prev) => [...prev, newRow]);
    setCategoryFilter('Tutti');
    setSearchQuery('');
    setInsertModalMode(null);
    triggerSaveToast();
  };

  const handleUpdateRow = <K extends keyof PortfolioRow>(
    id: string,
    field: K,
    value: PortfolioRow[K]
  ) => {
    if (field === 'isin') {
      const normalized = normalizeIsin(String(value));
      const status = validateIsin(normalized);
      const hasOtherWithSameIsin =
        status === 'valid' &&
        righe.some(
          (row) => row.id !== id && normalizeIsin(row.isin) === normalized
        );

      if (hasOtherWithSameIsin) {
        if (explicitSeparateDuplicateByRow[id] !== normalized) {
          setPendingDuplicateBannerByRow((prev) => ({
            ...prev,
            [id]: normalized,
          }));
          setExplicitSeparateDuplicateByRow((prev) => {
            if (!(id in prev)) return prev;
            const next = { ...prev };
            delete next[id];
            return next;
          });
        }
      } else {
        setPendingDuplicateBannerByRow((prev) => {
          if (!(id in prev)) return prev;
          const next = { ...prev };
          delete next[id];
          return next;
        });
        setExplicitSeparateDuplicateByRow((prev) => {
          if (!(id in prev)) return prev;
          const next = { ...prev };
          delete next[id];
          return next;
        });
      }
    }

    setRighe((prev) =>
      prev.map((row) => {
        if (row.id !== id) return row;
        const nextRow: PortfolioRow = { ...row, [field]: value };
        if (field === 'costoAnnuoPct' && nextRow.terDaCompletare) {
          delete nextRow.terDaCompletare;
        }
        if (
          (field === 'quantita' || field === 'prezzoAttuale') &&
          nextRow.importValidationWarning
        ) {
          delete nextRow.importValidationWarning;
        }
        return nextRow;
      })
    );
  };

  const handleAddMovementToExistingFromDuplicate = (
    duplicateRowId: string,
    existingRowId: string
  ) => {
    const existingRow = righe.find((row) => row.id === existingRowId);

    setPendingDuplicateBannerByRow((prev) => {
      if (!(duplicateRowId in prev)) return prev;
      const next = { ...prev };
      delete next[duplicateRowId];
      return next;
    });
    setExplicitSeparateDuplicateByRow((prev) => {
      if (!(duplicateRowId in prev)) return prev;
      const next = { ...prev };
      delete next[duplicateRowId];
      return next;
    });

    setRighe((prev) => prev.filter((row) => row.id !== duplicateRowId));

    if (!existingRow) return;

    if (existingRow.movimenti.length === 0) {
      manualQuantityRef.current = existingRow.quantita;
      manualPmcRef.current = existingRow.prezzoCarico;
    } else {
      manualQuantityRef.current = 0;
      manualPmcRef.current = 0;
    }
    setMovementsModalRowId(existingRow.id);
    setManualConversionModal(null);
    setEditingMovement(null);
    setAddMovementFormVersion((prev) => prev + 1);
    setAddMovementModalOpen(true);
  };

  const handleKeepSeparateDuplicateRow = (
    rowId: string,
    normalizedIsin: string
  ) => {
    setPendingDuplicateBannerByRow((prev) => {
      if (!(rowId in prev)) return prev;
      const next = { ...prev };
      delete next[rowId];
      return next;
    });
    setExplicitSeparateDuplicateByRow((prev) => ({
      ...prev,
      [rowId]: normalizedIsin,
    }));
  };

  const handleRemoveRow = (id: string) => {
    if (movementsModalRowId === id) {
      setMovementsModalRowId(null);
      setAddMovementModalOpen(false);
      setEditingMovement(null);
      setManualConversionModal(null);
    }
    setPendingDuplicateBannerByRow((prev) => {
      if (!(id in prev)) return prev;
      const next = { ...prev };
      delete next[id];
      return next;
    });
    setExplicitSeparateDuplicateByRow((prev) => {
      if (!(id in prev)) return prev;
      const next = { ...prev };
      delete next[id];
      return next;
    });
    setRighe((prev) => prev.filter((row) => row.id !== id));
  };

  const activeMovementsRow = useMemo(
    () =>
      movementsModalRowId
        ? righe.find((row) => row.id === movementsModalRowId) ?? null
        : null,
    [righe, movementsModalRowId]
  );

  const handleOpenMovementsModal = (rowId: string) => {
    const targetRow = righe.find((row) => row.id === rowId);
    if (targetRow && targetRow.movimenti.length === 0) {
      manualQuantityRef.current = targetRow.quantita;
      manualPmcRef.current = targetRow.prezzoCarico;
    } else {
      manualQuantityRef.current = 0;
      manualPmcRef.current = 0;
    }
    setMovementsModalRowId(rowId);
    setAddMovementModalOpen(false);
    setEditingMovement(null);
    setManualConversionModal(null);
  };

  const handleCloseMovementsModal = () => {
    manualQuantityRef.current = 0;
    manualPmcRef.current = 0;
    setMovementsModalRowId(null);
    setAddMovementModalOpen(false);
    setEditingMovement(null);
    setManualConversionModal(null);
  };

  const handleUpdateExistingMovement = (updatedMovimento: Movimento) => {
    if (!movementsModalRowId) return;
    setRighe((prev) =>
      prev.map((row) =>
        row.id === movementsModalRowId
          ? {
              ...row,
              movimenti: row.movimenti.map((m) =>
                m.id === updatedMovimento.id ? updatedMovimento : m
              ),
            }
          : row
      )
    );
    setAddMovementModalOpen(false);
    setEditingMovement(null);
  };

  const handleSubmitNewMovement = (newMovimento: Movimento) => {
    if (!movementsModalRowId) return;
    const targetRow = righe.find((row) => row.id === movementsModalRowId);
    if (!targetRow) {
      handleCloseMovementsModal();
      return;
    }

    // First movement on a row that has manual quantity or PMC -> ask conversion choice
    if (
      targetRow.movimenti.length === 0 &&
      (targetRow.quantita > 0 || targetRow.prezzoCarico > 0)
    ) {
      manualQuantityRef.current = targetRow.quantita;
      manualPmcRef.current = targetRow.prezzoCarico;
      setManualConversionModal({
        rowId: targetRow.id,
        pendingMovimento: newMovimento,
      });
      return;
    }

    setRighe((prev) =>
      prev.map((row) =>
        row.id === targetRow.id
          ? {
              ...row,
              movimenti: [...row.movimenti, newMovimento],
            }
          : row
      )
    );
    setAddMovementModalOpen(false);
  };

  // Opzione A: converte il dato manuale in movimento iniziale + aggiunge il nuovo movimento
  const handleConfirmConvertToMovement = () => {
    if (!manualConversionModal) return;
    const { rowId, pendingMovimento } = manualConversionModal;
    const targetRow = righe.find((row) => row.id === rowId);
    if (!targetRow) {
      setManualConversionModal(null);
      setAddMovementModalOpen(false);
      return;
    }

    const manualQuantity = manualQuantityRef.current;
    const manualPmc = manualPmcRef.current;
    const nextMovimenti: Movimento[] = [];

    if (manualQuantity > 0 && manualPmc >= 0) {
      nextMovimenti.push({
        id: createRowId(),
        data: getTodayIsoDate(),
        quantita: manualQuantity,
        prezzo: manualPmc,
        commissioni: 0,
        note: 'Conversione dato manuale iniziale',
      });
    }
    nextMovimenti.push(pendingMovimento);

    setRighe((prev) =>
      prev.map((row) =>
        row.id === rowId
          ? {
              ...row,
              quantita: 0,
              prezzoCarico: 0,
              movimenti: [...row.movimenti, ...nextMovimenti],
            }
          : row
      )
    );

    manualQuantityRef.current = 0;
    manualPmcRef.current = 0;
    setManualConversionModal(null);
    setAddMovementModalOpen(false);
  };

  // Opzione B: scarta il dato manuale e aggiunge solo il nuovo movimento
  const handleConfirmDiscardManual = () => {
    if (!manualConversionModal) return;
    const { rowId, pendingMovimento } = manualConversionModal;
    const targetRow = righe.find((row) => row.id === rowId);
    if (!targetRow) {
      setManualConversionModal(null);
      setAddMovementModalOpen(false);
      return;
    }

    manualQuantityRef.current = 0;
    manualPmcRef.current = 0;

    setRighe((prev) =>
      prev.map((row) =>
        row.id === rowId
          ? {
              ...row,
              quantita: 0,
              prezzoCarico: 0,
              movimenti: [...row.movimenti, pendingMovimento],
            }
          : row
      )
    );

    setManualConversionModal(null);
    setAddMovementModalOpen(false);
  };

  const handleSelectPortfolio = useCallback(
    (nextId: string) => {
      if (nextId === activePortfolioId) return;
      if (!portfolios.some((p) => p.id === nextId)) return;

      // Flush current active portfolio before switching
      if (
        activePortfolioId &&
        loadedPortfolioIdRef.current === activePortfolioId
      ) {
        savePortfolioData(activePortfolioId, {
          righe,
          rendimentoPortafoglioPct,
          rendimentoBenchmarkPct,
          dataUltimoAggiornamento,
          ...(ultimoImport ? { ultimoImport } : {}),
          ...(targetAllocation.length > 0 ? { targetAllocation } : {}),
          ...(sogliaScostamento !== DEFAULT_SOGLIA_SCOSTAMENTO ||
          targetAllocation.length > 0
            ? { sogliaScostamento }
            : {}),
          liquiditaResidua,
          ...(liquiditaResiduaMese ? { liquiditaResiduaMese } : {}),
          consideraQuoteIntere,
          notaPortafoglio,
          consiglioPortafoglio,
        });
      }

      const nextData = loadPortfolioData(nextId);
      const nextMeta = portfolios.find((p) => p.id === nextId);
      saveActivePortfolioId(nextId);
      skipNextSaveRef.current = true;
      loadedPortfolioIdRef.current = nextId;

      setActivePortfolioId(nextId);
      setRighe(nextData.righe);
      setRendimentoPortafoglioPct(nextData.rendimentoPortafoglioPct);
      setRendimentoBenchmarkPct(nextData.rendimentoBenchmarkPct);
      setDataUltimoAggiornamento(nextData.dataUltimoAggiornamento);
      setUltimoImport(nextData.ultimoImport ?? null);
      setTargetAllocation(nextData.targetAllocation ?? []);
      setSogliaScostamento(
        sanitizeSogliaScostamento(
          nextData.sogliaScostamento ?? DEFAULT_SOGLIA_SCOSTAMENTO
        )
      );
      setLiquiditaResidua(sanitizeLiquiditaResidua(nextData.liquiditaResidua));
      setLiquiditaResiduaMese(
        sanitizeLiquiditaResiduaMese(nextData.liquiditaResiduaMese)
      );
      setConsideraQuoteIntere(
        resolveConsideraQuoteIntereDefault(
          nextData.consideraQuoteIntere,
          nextMeta?.type
        )
      );
      setNotaPortafoglio(nextData.notaPortafoglio ?? '');
      setConsiglioPortafoglio(nextData.consiglioPortafoglio ?? '');
      setCategoryFilter('Tutti');
      setSearchQuery('');
      setSortState(null);
      setImportError(null);
    },
    [
      activePortfolioId,
      portfolios,
      righe,
      rendimentoPortafoglioPct,
      rendimentoBenchmarkPct,
      dataUltimoAggiornamento,
      ultimoImport,
      targetAllocation,
      sogliaScostamento,
      liquiditaResidua,
      liquiditaResiduaMese,
      consideraQuoteIntere,
      notaPortafoglio,
      consiglioPortafoglio,
    ]
  );

  const dashboardCards = useMemo<PortfolioCardSummary[]>(() => {
    void portfolioNotesRevision;
    return portfolios.map((meta) => {
      const livePayload =
        meta.id === activePortfolioId
          ? {
              righe,
              rendimentoPortafoglioPct,
              rendimentoBenchmarkPct,
              dataUltimoAggiornamento,
              targetAllocation,
              sogliaScostamento,
              notaPortafoglio,
              consiglioPortafoglio,
            }
          : null;
      return computePortfolioCardSummary(meta, livePayload);
    });
  }, [
    portfolios,
    activePortfolioId,
    righe,
    rendimentoPortafoglioPct,
    rendimentoBenchmarkPct,
    dataUltimoAggiornamento,
    targetAllocation,
    sogliaScostamento,
    notaPortafoglio,
    consiglioPortafoglio,
    portfolioNotesRevision,
  ]);

  const activePortfolioAlerts = useMemo<PortfolioAlert[]>(() => {
    const activeCard = dashboardCards.find((c) => c.meta.id === activePortfolioId);
    return activeCard?.alerts ?? [];
  }, [dashboardCards, activePortfolioId]);

  const handleOpenPortfolioFromDashboard = useCallback(
    (id: string) => {
      if (id !== activePortfolioId) {
        handleSelectPortfolio(id);
      } else {
        saveActivePortfolioId(id);
      }
      setActiveTab('panoramica');
      mainScrollRef.current?.scrollTo({ top: 0, behavior: 'auto' });
      setShowScrollTop(false);
    },
    [activePortfolioId, handleSelectPortfolio]
  );

  const handleOpenAlertsFromDashboard = useCallback(
    (portfolioId?: string) => {
      const targetId =
        portfolioId ??
        (activePortfolioAlerts.length > 0 && activePortfolioId
          ? activePortfolioId
          : dashboardCards.find((c) => c.alerts.length > 0)?.meta.id ??
            activePortfolioId);
      if (targetId) {
        if (targetId !== activePortfolioId) {
          handleSelectPortfolio(targetId);
        } else {
          saveActivePortfolioId(targetId);
        }
      }
      setActiveTab('avvisi');
      mainScrollRef.current?.scrollTo({ top: 0, behavior: 'auto' });
      setShowScrollTop(false);
    },
    [
      activePortfolioAlerts.length,
      activePortfolioId,
      dashboardCards,
      handleSelectPortfolio,
    ]
  );

  const handleNavigateTab = useCallback((tab: AppTab) => {
    if (
      tab === 'dashboard' ||
      tab === 'strumenti-aspetto' ||
      tab === 'strumenti-brand-logo' ||
      tab === 'strumenti-backup' ||
      tab === 'strumenti-profilo-test' ||
      tab === 'strumenti-backlog'
    ) {
      setIsDropdownOpen(false);
    }
    setActiveTab(tab);
    setNavigationKey((prev) => prev + 1);
    mainScrollRef.current?.scrollTo({ top: 0 });
    setShowScrollTop(false);
  }, []);

  const handlePortfolioFormSubmit = (values: {
    name: string;
    owner?: string;
    type: PortfolioType;
    color: PortfolioColor;
  }) => {
    if (!portfolioFormModal) return;

    if (portfolioFormModal.mode === 'create') {
      // Flush current active portfolio before switching to the new one
      if (
        activePortfolioId &&
        loadedPortfolioIdRef.current === activePortfolioId
      ) {
        savePortfolioData(activePortfolioId, {
          righe,
          rendimentoPortafoglioPct,
          rendimentoBenchmarkPct,
          dataUltimoAggiornamento,
          ...(ultimoImport ? { ultimoImport } : {}),
          ...(targetAllocation.length > 0 ? { targetAllocation } : {}),
          ...(sogliaScostamento !== DEFAULT_SOGLIA_SCOSTAMENTO ||
          targetAllocation.length > 0
            ? { sogliaScostamento }
            : {}),
          liquiditaResidua,
          ...(liquiditaResiduaMese ? { liquiditaResiduaMese } : {}),
          consideraQuoteIntere,
          notaPortafoglio,
          consiglioPortafoglio,
        });
      }

      const newId = createRowId();
      const newMeta: PortfolioMeta = values.owner
        ? {
            id: newId,
            name: values.name,
            owner: values.owner,
            type: values.type,
            color: values.color,
            createdAt: new Date().toISOString(),
          }
        : {
            id: newId,
            name: values.name,
            type: values.type,
            color: values.color,
            createdAt: new Date().toISOString(),
          };

      const defaultWholeShares = values.type === 'pac';
      const emptyData: PortfolioStoragePayload = {
        ...createEmptyPayload(),
        liquiditaResidua: 0,
        consideraQuoteIntere: defaultWholeShares,
        notaPortafoglio: '',
        consiglioPortafoglio: '',
      };
      const nextList = [...portfolios, newMeta];

      savePortfoliosList(nextList);
      savePortfolioData(newId, emptyData);
      saveActivePortfolioId(newId);

      skipNextSaveRef.current = true;
      loadedPortfolioIdRef.current = newId;

      setPortfolios(nextList);
      setActivePortfolioId(newId);
      setRighe(emptyData.righe);
      setRendimentoPortafoglioPct(emptyData.rendimentoPortafoglioPct);
      setRendimentoBenchmarkPct(emptyData.rendimentoBenchmarkPct);
      setDataUltimoAggiornamento(emptyData.dataUltimoAggiornamento);
      setUltimoImport(emptyData.ultimoImport ?? null);
      setTargetAllocation([]);
      setSogliaScostamento(DEFAULT_SOGLIA_SCOSTAMENTO);
      setLiquiditaResidua(0);
      setLiquiditaResiduaMese(undefined);
      setConsideraQuoteIntere(defaultWholeShares);
      setNotaPortafoglio('');
      setConsiglioPortafoglio('');
      setCategoryFilter('Tutti');
      setSearchQuery('');
      setSortState(null);
      setImportError(null);
    } else {
      const targetId = portfolioFormModal.meta.id;
      const nextList = portfolios.map((item) => {
        if (item.id !== targetId) return item;
        return values.owner
          ? {
              ...item,
              name: values.name,
              owner: values.owner,
              type: values.type,
              color: values.color,
            }
          : {
              id: item.id,
              name: values.name,
              type: values.type,
              color: values.color,
              createdAt: item.createdAt,
            };
      });

      // Only update metadata list; do not touch portafoglio_dati_<id>
      savePortfoliosList(nextList);
      setPortfolios(nextList);
    }

    setPortfolioFormModal(null);
  };

  const handleExportBackup = () => {
    const normalizeExportRows = (rows: PortfolioRow[]): PortfolioRow[] =>
      rows.map((row) => ({
        ...row,
        movimenti: Array.isArray(row.movimenti) ? row.movimenti : [],
      }));

    const exportIso = new Date().toISOString();
    const backupPayload: BackupV2Payload = {
      version: 2,
      exportedAt: exportIso,
      dataDati: exportIso,
      portfolios: portfolios.map((meta) => {
        const rawData =
          meta.id === activePortfolioId
            ? {
                righe,
                rendimentoPortafoglioPct,
                rendimentoBenchmarkPct,
                dataUltimoAggiornamento,
                ...(ultimoImport ? { ultimoImport } : {}),
                ...(targetAllocation.length > 0 ? { targetAllocation } : {}),
                ...(sogliaScostamento !== DEFAULT_SOGLIA_SCOSTAMENTO ||
                targetAllocation.length > 0
                  ? { sogliaScostamento }
                  : {}),
                liquiditaResidua,
                ...(liquiditaResiduaMese ? { liquiditaResiduaMese } : {}),
                consideraQuoteIntere,
                notaPortafoglio,
                consiglioPortafoglio,
              }
            : loadPortfolioData(meta.id);
        return {
          meta,
          data: {
            ...rawData,
            righe: normalizeExportRows(rawData.righe),
          },
        };
      }),
    };
    const json = JSON.stringify(backupPayload, null, 2);
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `portfolio_backup_${getTodayIsoDate()}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    // Record backup metadata in localStorage (backup_meta)
    const updatedMeta = recordBackupMeta();
    setBackupMeta(updatedMeta);
    setBackupReminderDismissed(false);
  };

  const handleBackupModalRestoreFile = (file: File) => {
    setBackupRestoreError(null);
    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === 'string' ? reader.result : '';
      const result = parseBackupPayload(content);
      if (!result.ok) {
        setBackupRestoreError(
          "File non valido: non è un backup dell'Analizzatore di Portafoglio"
        );
        return;
      }
      const dateSource =
        result.parsed.dataDati ?? result.parsed.exportedAt ?? file.lastModified;
      setBackupRestoreConfirm({
        parsed: result.parsed,
        dateLabel: formatBackupDateItalian(dateSource),
      });
    };
    reader.onerror = () => {
      setBackupRestoreError(
        "File non valido: non è un backup dell'Analizzatore di Portafoglio"
      );
    };
    reader.readAsText(file);
  };

  const handleConfirmBackupRestore = () => {
    if (!backupRestoreConfirm) return;
    const { parsed } = backupRestoreConfirm;

    try {
      // Remove all existing portfolio data keys cleanly
      const keysToRemove: string[] = [];
      for (let i = 0; i < window.localStorage.length; i += 1) {
        const key = window.localStorage.key(i);
        if (key && key.startsWith(PORTFOLIO_DATA_PREFIX)) {
          keysToRemove.push(key);
        }
      }
      for (const key of keysToRemove) {
        window.localStorage.removeItem(key);
      }
      window.localStorage.removeItem(STORAGE_KEY);

      if (parsed.kind === 'v2') {
        const nextList = parsed.portfolios.map((entry) => entry.meta);
        for (const entry of parsed.portfolios) {
          savePortfolioData(entry.meta.id, entry.data);
        }
        savePortfoliosList(nextList);
        saveActivePortfolioId(nextList[0]?.id ?? null);
      } else {
        const restoredId = createRowId();
        const restoredMeta: PortfolioMeta = {
          id: restoredId,
          name: 'Portafoglio ripristinato',
          type: 'altro',
          color: 'blue',
          createdAt: new Date().toISOString(),
        };
        savePortfoliosList([restoredMeta]);
        savePortfolioData(restoredId, parsed.data);
        saveActivePortfolioId(restoredId);
      }
      // Aggiorna backup_meta dopo ripristino riuscito (ultimoBackup = oggi, dataDati = data del backup se presente)
      const restoredDataDate = parsed.dataDati ?? parsed.exportedAt;
      const updatedMeta = recordBackupMeta(restoredDataDate);
      setBackupMeta(updatedMeta);
      setBackupReminderDismissed(false);
      clearLastImportBackup();
    } catch {
      setBackupRestoreError(
        'Impossibile scrivere nel localStorage del browser.'
      );
      setBackupRestoreConfirm(null);
      return;
    }

    window.location.reload();
  };

  const handleConfirmResetAllData = () => {
    try {
      const keysToRemove: string[] = [];
      for (let i = 0; i < window.localStorage.length; i += 1) {
        const key = window.localStorage.key(i);
        if (
          key &&
          (key.startsWith(PORTFOLIO_DATA_PREFIX) ||
            key.startsWith(STORICO_STORAGE_PREFIX) ||
            key === STORAGE_KEY ||
            key === ACTIVE_PORTFOLIO_KEY ||
            key === TRADING_MODE_KEY ||
            key === DASHBOARD_SORT_KEY ||
            key === BACKUP_META_KEY ||
            key === LAST_IMPORT_BACKUP_KEY)
        ) {
          keysToRemove.push(key);
        }
      }
      for (const key of keysToRemove) {
        window.localStorage.removeItem(key);
      }
      // Keep empty array in portafogli_lista so reload boots into clean empty state
      window.localStorage.setItem(PORTFOLIOS_LIST_KEY, JSON.stringify([]));
    } catch {
      // Ignore storage errors gracefully
    }

    window.location.reload();
  };

  const handleImportFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setImportError(null);
    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === 'string' ? reader.result : '';
      const result = parseBackupPayload(content);
      if (!result.ok) {
        setImportError(result.error);
        return;
      }
      setConfirmModal({
        type: 'import',
        parsed: result.parsed,
        fileName: file.name,
      });
    };
    reader.onerror = () => {
      setImportError('Impossibile leggere il file selezionato.');
    };
    reader.readAsText(file);
  };

  const handleConfirmModalAction = () => {
    if (!confirmModal) return;

    if (confirmModal.type === 'clear') {
      setRighe([]);
      setCategoryFilter('Tutti');
      setSearchQuery('');
      setSortState(null);
      setMovementsModalRowId(null);
      setAddMovementModalOpen(false);
      setManualConversionModal(null);
    } else if (confirmModal.type === 'deleteMovement') {
      const { rowId, movimento } = confirmModal;
      setRighe((prev) =>
        prev.map((row) => {
          if (row.id !== rowId) return row;
          const nextMovimenti = row.movimenti.filter(
            (m) => m.id !== movimento.id
          );
          return {
            ...row,
            movimenti: nextMovimenti,
          };
        })
      );
    } else if (confirmModal.type === 'deletePortfolio') {
      const targetId = confirmModal.meta.id;
      const nextList = portfolios.filter((p) => p.id !== targetId);

      savePortfoliosList(nextList);
      try {
        window.localStorage.removeItem(`${PORTFOLIO_DATA_PREFIX}${targetId}`);
        window.localStorage.removeItem(`${STORICO_STORAGE_PREFIX}${targetId}`);
      } catch {
        // Ignore storage errors gracefully
      }

      setPortfolios(nextList);

      if (activePortfolioId === targetId) {
        if (nextList.length > 0) {
          const nextActiveId = nextList[0].id;
          const nextData = loadPortfolioData(nextActiveId);
          saveActivePortfolioId(nextActiveId);
          skipNextSaveRef.current = true;
          loadedPortfolioIdRef.current = nextActiveId;

          setActivePortfolioId(nextActiveId);
          setRighe(nextData.righe);
          setRendimentoPortafoglioPct(nextData.rendimentoPortafoglioPct);
          setRendimentoBenchmarkPct(nextData.rendimentoBenchmarkPct);
          setDataUltimoAggiornamento(nextData.dataUltimoAggiornamento);
          setUltimoImport(nextData.ultimoImport ?? null);
          setTargetAllocation(nextData.targetAllocation ?? []);
          setSogliaScostamento(
            sanitizeSogliaScostamento(
              nextData.sogliaScostamento ?? DEFAULT_SOGLIA_SCOSTAMENTO
            )
          );
          setLiquiditaResidua(
            sanitizeLiquiditaResidua(nextData.liquiditaResidua)
          );
          setLiquiditaResiduaMese(
            sanitizeLiquiditaResiduaMese(nextData.liquiditaResiduaMese)
          );
          setConsideraQuoteIntere(
            resolveConsideraQuoteIntereDefault(
              nextData.consideraQuoteIntere,
              nextList[0]?.type
            )
          );
          setNotaPortafoglio(nextData.notaPortafoglio ?? '');
          setConsiglioPortafoglio(nextData.consiglioPortafoglio ?? '');
        } else {
          const emptyData = createEmptyPayload();
          saveActivePortfolioId(null);
          skipNextSaveRef.current = true;
          loadedPortfolioIdRef.current = null;

          setActivePortfolioId(null);
          setRighe(emptyData.righe);
          setRendimentoPortafoglioPct(emptyData.rendimentoPortafoglioPct);
          setRendimentoBenchmarkPct(emptyData.rendimentoBenchmarkPct);
          setDataUltimoAggiornamento(emptyData.dataUltimoAggiornamento);
          setUltimoImport(emptyData.ultimoImport ?? null);
          setTargetAllocation([]);
          setSogliaScostamento(DEFAULT_SOGLIA_SCOSTAMENTO);
          setLiquiditaResidua(0);
          setLiquiditaResiduaMese(undefined);
          setConsideraQuoteIntere(false);
          setNotaPortafoglio('');
          setConsiglioPortafoglio('');
        }
        setCategoryFilter('Tutti');
        setSearchQuery('');
        setSortState(null);
      }
    } else if (confirmModal.type === 'import') {
      const { parsed } = confirmModal;

      if (parsed.kind === 'v2') {
        // Remove previous per-portfolio keys cleanly before writing imported ones
        for (const prevMeta of portfolios) {
          try {
            window.localStorage.removeItem(
              `${PORTFOLIO_DATA_PREFIX}${prevMeta.id}`
            );
          } catch {
            // Ignore storage errors gracefully
          }
        }

        const nextList = parsed.portfolios.map((entry) => entry.meta);
        for (const entry of parsed.portfolios) {
          savePortfolioData(entry.meta.id, entry.data);
        }

        const firstEntry = parsed.portfolios[0];
        savePortfoliosList(nextList);
        saveActivePortfolioId(firstEntry.meta.id);

        skipNextSaveRef.current = true;
        loadedPortfolioIdRef.current = firstEntry.meta.id;

        setPortfolios(nextList);
        setActivePortfolioId(firstEntry.meta.id);
        setRighe(firstEntry.data.righe);
        setRendimentoPortafoglioPct(firstEntry.data.rendimentoPortafoglioPct);
        setRendimentoBenchmarkPct(firstEntry.data.rendimentoBenchmarkPct);
        setDataUltimoAggiornamento(firstEntry.data.dataUltimoAggiornamento);
        setUltimoImport(firstEntry.data.ultimoImport ?? null);
        setTargetAllocation(firstEntry.data.targetAllocation ?? []);
        setSogliaScostamento(
          sanitizeSogliaScostamento(
            firstEntry.data.sogliaScostamento ?? DEFAULT_SOGLIA_SCOSTAMENTO
          )
        );
        setLiquiditaResidua(
          sanitizeLiquiditaResidua(firstEntry.data.liquiditaResidua)
        );
        setLiquiditaResiduaMese(
          sanitizeLiquiditaResiduaMese(firstEntry.data.liquiditaResiduaMese)
        );
        setConsideraQuoteIntere(
          resolveConsideraQuoteIntereDefault(
            firstEntry.data.consideraQuoteIntere,
            firstEntry.meta.type
          )
        );
        setNotaPortafoglio(firstEntry.data.notaPortafoglio ?? '');
        setConsiglioPortafoglio(firstEntry.data.consiglioPortafoglio ?? '');
        setCategoryFilter('Tutti');
        setSearchQuery('');
        setSortState(null);
        setImportError(null);
        triggerSaveToast();
      } else {
        // Legacy flat backup: import as a new portfolio "Portafoglio importato"
        if (
          activePortfolioId &&
          loadedPortfolioIdRef.current === activePortfolioId
        ) {
          savePortfolioData(activePortfolioId, {
            righe,
            rendimentoPortafoglioPct,
            rendimentoBenchmarkPct,
            dataUltimoAggiornamento,
            ...(ultimoImport ? { ultimoImport } : {}),
            ...(targetAllocation.length > 0 ? { targetAllocation } : {}),
            ...(sogliaScostamento !== DEFAULT_SOGLIA_SCOSTAMENTO ||
            targetAllocation.length > 0
              ? { sogliaScostamento }
              : {}),
            liquiditaResidua,
            ...(liquiditaResiduaMese ? { liquiditaResiduaMese } : {}),
            consideraQuoteIntere,
            notaPortafoglio,
            consiglioPortafoglio,
          });
        }

        const importedId = createRowId();
        const importedMeta: PortfolioMeta = {
          id: importedId,
          name: 'Portafoglio importato',
          type: 'altro',
          color: 'blue',
          createdAt: new Date().toISOString(),
        };
        const nextList = [...portfolios, importedMeta];

        savePortfoliosList(nextList);
        savePortfolioData(importedId, parsed.data);
        saveActivePortfolioId(importedId);

        skipNextSaveRef.current = true;
        loadedPortfolioIdRef.current = importedId;

        setPortfolios(nextList);
        setActivePortfolioId(importedId);
        setRighe(parsed.data.righe);
        setRendimentoPortafoglioPct(parsed.data.rendimentoPortafoglioPct);
        setRendimentoBenchmarkPct(parsed.data.rendimentoBenchmarkPct);
        setDataUltimoAggiornamento(parsed.data.dataUltimoAggiornamento);
        setUltimoImport(parsed.data.ultimoImport ?? null);
        setTargetAllocation(parsed.data.targetAllocation ?? []);
        setSogliaScostamento(
          sanitizeSogliaScostamento(
            parsed.data.sogliaScostamento ?? DEFAULT_SOGLIA_SCOSTAMENTO
          )
        );
        setLiquiditaResidua(
          sanitizeLiquiditaResidua(parsed.data.liquiditaResidua)
        );
        setLiquiditaResiduaMese(
          sanitizeLiquiditaResiduaMese(parsed.data.liquiditaResiduaMese)
        );
        setConsideraQuoteIntere(
          resolveConsideraQuoteIntereDefault(
            parsed.data.consideraQuoteIntere,
            importedMeta.type
          )
        );
        setNotaPortafoglio(parsed.data.notaPortafoglio ?? '');
        setConsiglioPortafoglio(parsed.data.consiglioPortafoglio ?? '');
        setCategoryFilter('Tutti');
        setSearchQuery('');
        setSortState(null);
        setImportError(null);
        triggerSaveToast();
      }

      // Aggiorna backup_meta anche quando si importa un backup dalla Dashboard
      const restoredDataDate = parsed.dataDati ?? parsed.exportedAt;
      const updatedMeta = recordBackupMeta(restoredDataDate);
      setBackupMeta(updatedMeta);
      setBackupReminderDismissed(false);
      clearLastImportBackup();
      setLastImportBackup(null);
    } else if (confirmModal.type === 'undoLastImport') {
      const currentSnapshot = loadValidLastImportBackup();
      if (currentSnapshot) {
        if (currentSnapshot.portafoglioId === activePortfolioId) {
          setRighe(currentSnapshot.righePrecedenti);
          setCategoryFilter('Tutti');
          setSearchQuery('');
        } else {
          const stored = loadPortfolioData(currentSnapshot.portafoglioId);
          savePortfolioData(currentSnapshot.portafoglioId, {
            ...stored,
            righe: currentSnapshot.righePrecedenti,
          });
          setPortfolios((prev) => [...prev]);
        }
        clearLastImportBackup();
        setLastImportBackup(null);
        triggerSaveToast();
        setExcelImportSummary(
          `Ultimo import annullato: ripristinate ${currentSnapshot.righePrecedenti.length} ${
            currentSnapshot.righePrecedenti.length === 1
              ? 'posizione precedente'
              : 'posizioni precedenti'
          }.`
        );
        if (excelSummaryTimeoutRef.current) {
          clearTimeout(excelSummaryTimeoutRef.current);
        }
        excelSummaryTimeoutRef.current = setTimeout(() => {
          setExcelImportSummary(null);
        }, 6000);
      } else {
        setLastImportBackup(null);
      }
    }

    setConfirmModal(null);
  };

  const handleScrollToTop = () => {
    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const behavior = prefersReducedMotion ? 'auto' : 'smooth';
    if (tableScrollRef.current && tableScrollRef.current.scrollTop > 0) {
      tableScrollRef.current.scrollTo({ top: 0, behavior });
    }
    if (mainScrollRef.current) {
      mainScrollRef.current.scrollTo({ top: 0, behavior });
    } else {
      window.scrollTo({ top: 0, behavior });
    }
  };

  const hasActivePortfolio = summary.activeInstrumentsCount > 0;
  const isDeltaZero = Math.abs(summary.deltaBenchmarkPct) < 1e-9;
  const isBeatingBenchmark =
    hasActivePortfolio && !isDeltaZero && summary.deltaBenchmarkPct > 0;
  const isTrailingBenchmark =
    hasActivePortfolio && !isDeltaZero && summary.deltaBenchmarkPct < 0;

  const renderSortIndicator = (key: SortKey) => {
    if (!sortState || sortState.key !== key) return null;
    return sortState.direction === 'asc' ? (
      <ArrowUp className="h-3.5 w-3.5 shrink-0 text-slate-900 dark:text-[#C4A55A]" aria-hidden="true" />
    ) : (
      <ArrowDown className="h-3.5 w-3.5 shrink-0 text-slate-900 dark:text-[#C4A55A]" aria-hidden="true" />
    );
  };

  const getAriaSort = (key: SortKey): 'ascending' | 'descending' | 'none' => {
    if (!sortState || sortState.key !== key) return 'none';
    return sortState.direction === 'asc' ? 'ascending' : 'descending';
  };

  const modalConfig = useMemo(() => {
    if (!confirmModal) return null;
    if (confirmModal.type === 'clear') {
      return {
        title: 'Svuotare la tabella?',
        description:
          "I dati attuali andranno persi. L'operazione non è reversibile.",
        confirmLabel: 'Conferma',
        destructive: true,
      };
    }
    if (confirmModal.type === 'deletePortfolio') {
      return {
        title: `Eliminare il portafoglio «${confirmModal.meta.name}»?`,
        description:
          "Tutti i dati di questo portafoglio andranno persi. L'operazione non è reversibile. Se vuoi, esporta prima un backup.",
        confirmLabel: 'Elimina',
        destructive: true,
      };
    }
    if (confirmModal.type === 'deleteMovement') {
      const m = confirmModal.movimento;
      return {
        title: 'Eliminare questo movimento?',
        description: `Stai per eliminare l'acquisto del ${formatItalianDate(m.data) ?? m.data} (Quantità: ${formatItalianDecimal(m.quantita)}, Prezzo: ${formatEuro(m.prezzo)}). Quantità, PMC e Investito verranno ricalcolati.`,
        confirmLabel: 'Elimina',
        destructive: true,
      };
    }
    if (confirmModal.type === 'undoLastImport') {
      return {
        title: "Annullare l'ultimo import?",
        description:
          "Annullare l'ultimo import? I dati torneranno a prima dell'import.",
        confirmLabel: 'Annulla import',
        destructive: true,
      };
    }
    if (confirmModal.parsed.kind === 'v2') {
      const count = confirmModal.parsed.portfolios.length;
      return {
        title: 'Sovrascrivere tutti i portafogli attuali?',
        description: `Stai per importare "${confirmModal.fileName}" (${count} ${
          count === 1 ? 'portafoglio' : 'portafogli'
        }). Tutti i portafogli attuali verranno sostituiti. L'operazione non è reversibile.`,
        confirmLabel: 'Conferma',
        destructive: true,
      };
    }
    const rowCount = confirmModal.parsed.data.righe.length;
    return {
      title: 'Importare il backup (formato precedente)?',
      description: `Stai per importare "${confirmModal.fileName}" (${rowCount} ${
        rowCount === 1 ? 'strumento' : 'strumenti'
      }) come nuovo portafoglio "Portafoglio importato". I portafogli esistenti resteranno invariati.`,
      confirmLabel: 'Importa',
      destructive: false,
    };
  }, [confirmModal]);

  return (
    <TooltipOverlayContext.Provider value={tooltipOverlayContextValue}>
      {/* Hidden file input for JSON backup import */}
      <input
        ref={fileInputRef}
        type="file"
        accept="application/json,.json"
        onChange={handleImportFileChange}
        className="hidden"
        aria-hidden="true"
      />

      <AppShell
        activeTab={activeTab}
        navigationKey={navigationKey}
        onNavigateTab={handleNavigateTab}
        mainScrollRef={mainScrollRef}
        onMainScroll={(scrollTop) => setShowScrollTop(scrollTop > 300)}
        showScrollTop={showScrollTop}
        onScrollToTop={handleScrollToTop}
        showTradingControls={
          activeTab === 'dashboard' ||
          activeTab === 'strumenti-aspetto' ||
          activeTab === 'strumenti-brand-logo' ||
          activeTab === 'strumenti-backup' ||
          activeTab === 'strumenti-profilo-test' ||
          activeTab === 'strumenti-backlog' ||
          activeTab === 'impara' ||
          activeTab === 'cripto' ||
          activeTab === 'manuale' ||
          Boolean(activePortfolio)
        }
        isTradingView={isTradingView}
        onEnterTradingMode={enterTradingMode}
        onExitTradingMode={exitTradingMode}
        canInsertInstrument={Boolean(activePortfolio)}
        onOpenInsertModal={() => setInsertModalMode('choice')}
        activePortfolioAlertsCount={activePortfolioAlerts.length}
        debugMode={debugMode}
        backupBadge={
          <BackupBadge
            backupMeta={backupMeta}
            onClick={() => {
              setBackupRestoreError(null);
              handleNavigateTab('strumenti-backup');
            }}
          />
        }
        portfolioSelector={
          activeTab !== 'dashboard' &&
          activeTab !== 'strumenti-aspetto' &&
          activeTab !== 'strumenti-brand-logo' &&
          activeTab !== 'strumenti-backup' &&
          activeTab !== 'strumenti-profilo-test' &&
          activeTab !== 'strumenti-backlog' &&
          activePortfolio ? (
            <PortfolioSelector
              portfolios={portfolios}
              activePortfolio={activePortfolio}
              isOpen={isDropdownOpen}
              isActive={true}
              onOpenChange={setIsDropdownOpen}
              compact
              align="right"
              onSelect={handleSelectPortfolio}
              onCreateClick={() => setPortfolioFormModal({ mode: 'create' })}
              onEditClick={(meta) =>
                setPortfolioFormModal({ mode: 'rename', meta })
              }
              onDeleteClick={(meta) =>
                setConfirmModal({ type: 'deletePortfolio', meta })
              }
              onGoToDashboard={() => handleNavigateTab('dashboard')}
            />
          ) : undefined
        }
      >
        <div
          className={
            isTradingView && activeTab === 'dettaglio' && Boolean(activePortfolio)
              ? 'mx-auto flex h-full w-full max-w-full flex-col gap-2 overflow-hidden px-2 py-2'
              : isTradingView
                ? 'mx-auto w-full max-w-full space-y-2 px-2 py-2'
                : activeTab === 'dettaglio' && Boolean(activePortfolio)
                  ? 'mx-auto w-full max-w-[1480px] space-y-6 px-4 py-6 sm:px-5 md:flex md:h-full md:flex-col md:space-y-3 md:overflow-hidden md:py-4'
                  : 'mx-auto w-full max-w-7xl space-y-8 px-4 py-8 sm:px-6 lg:px-8'
          }
        >
        {activeTab === 'dashboard' ? (
          <DashboardView
            cards={dashboardCards}
            sortBy={dashboardSort}
            tradingMode={isTradingView}
            backupReminderDays={
              !backupReminderDismissed &&
              backupMeta !== null &&
              getDaysSinceBackup(backupMeta.ultimoBackup) > 7
                ? getDaysSinceBackup(backupMeta.ultimoBackup)
                : null
            }
            onOpenBackupModal={() => {
              setBackupRestoreError(null);
              handleNavigateTab('strumenti-backup');
            }}
            onDismissBackupReminder={() => setBackupReminderDismissed(true)}
            canUndoLastImport={
              lastImportBackup !== null &&
              isLastImportBackupFresh(lastImportBackup.timestamp) &&
              portfolios.some((p) => p.id === lastImportBackup.portafoglioId)
            }
            onUndoLastImport={() => setConfirmModal({ type: 'undoLastImport' })}
            onSortChange={handleDashboardSortChange}
            importError={importError}
            onDismissImportError={() => setImportError(null)}
            onOpenPortfolio={handleOpenPortfolioFromDashboard}
            onOpenAlertsForPortfolio={handleOpenAlertsFromDashboard}
            alertsBannerDismissed={alertsBannerDismissed}
            onDismissAlertsBanner={() => setAlertsBannerDismissed(true)}
            onCreatePortfolio={() => setPortfolioFormModal({ mode: 'create' })}
            onEditPortfolio={(meta) =>
              setPortfolioFormModal({ mode: 'rename', meta })
            }
            onDeletePortfolio={(meta) =>
              setConfirmModal({ type: 'deletePortfolio', meta })
            }
            onOpenPortfolioNoteModal={(meta, field, currentValue) =>
              setNoteModalState({
                scope: 'portfolio',
                portfolioId: meta.id,
                field,
                targetLabel: meta.name,
                initialValue: currentValue,
              })
            }
          />
        ) : activeTab === 'strumenti-aspetto' ? (
          <StrumentiAspettoView tradingMode={isTradingView} />
        ) : activeTab === 'strumenti-brand-logo' ? (
          debugMode ? (
            <StrumentiBrandLogoView tradingMode={isTradingView} />
          ) : (
            <StrumentiAspettoView tradingMode={isTradingView} />
          )
        ) : activeTab === 'strumenti-backup' ? (
          <BackupSection
            backupMeta={backupMeta}
            restoreError={backupRestoreError}
            tradingMode={isTradingView}
            onClearRestoreError={() => setBackupRestoreError(null)}
            onExportNow={handleExportBackup}
            onSelectRestoreFile={handleBackupModalRestoreFile}
            onRequestReset={() => setBackupResetConfirmOpen(true)}
          />
        ) : activeTab === 'strumenti-profilo-test' ? (
          debugMode ? (
            <StrumentiProfiloTestView tradingMode={isTradingView} />
          ) : (
            <StrumentiAspettoView tradingMode={isTradingView} />
          )
        ) : activeTab === 'strumenti-backlog' ? (
          debugMode ? (
            <StrumentiBacklogView tradingMode={isTradingView} />
          ) : (
            <StrumentiAspettoView tradingMode={isTradingView} />
          )
        ) : activeTab === 'impara' ? (
          <ImparaView
            tradingMode={isTradingView}
            portfolioTerPct={
              activePortfolio && summary.valoreTotale > 0
                ? summary.costoAnnuoTotalePct
                : null
            }
            portfolioSogliaScostamento={
              activePortfolio ? sogliaScostamento : undefined
            }
          />
        ) : activeTab === 'cripto' ? (
          <CriptoView
            tradingMode={isTradingView}
            onClose={() => handleNavigateTab('dashboard')}
          />
        ) : activeTab === 'manuale' ? (
          <div className="mx-auto flex min-h-[60vh] max-w-2xl flex-col items-center justify-center px-6 py-16 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-slate-200/70 text-slate-500 dark:bg-slate-800 dark:text-[#C4A55A]">
              <FileText size={22} strokeWidth={2} aria-hidden={true} />
            </div>
            <h1 className="mt-4 text-lg font-semibold text-slate-900 dark:text-slate-100">
              Manuale
            </h1>
            <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
              In arrivo — Questa sezione sarà disponibile prossimamente.
            </p>
          </div>
        ) : !activePortfolio ? (
          <section className="mx-auto my-12 max-w-lg rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-xs dark:border-slate-700 dark:bg-slate-800">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-slate-100 text-slate-700 dark:bg-slate-700 dark:text-slate-200">
              <FolderPlus className="h-6 w-6" aria-hidden="true" />
            </div>
            <h1 className="mt-4 text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
              Nessun portafoglio presente
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
              Crea il tuo primo portafoglio per iniziare a tracciare strumenti,
              costi annui e confronto con un ETF globale, oppure importa un file
              di backup JSON.
            </p>
            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => setPortfolioFormModal({ mode: 'create' })}
                className="inline-flex min-h-[42px] cursor-pointer items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white transition-all duration-150 hover:bg-blue-700 hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:bg-[#C4A55A] dark:text-slate-900 dark:hover:bg-[#D4A574] dark:focus-visible:outline-[#C4A55A]"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>Crea il tuo primo portafoglio</span>
              </button>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex min-h-[42px] cursor-pointer items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-all duration-150 hover:border-slate-400 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-200 dark:hover:border-slate-500 dark:hover:bg-slate-600"
              >
                <Upload className="h-4 w-4" aria-hidden="true" />
                <span>Importa backup</span>
              </button>
            </div>
            {importError && (
              <div
                role="alert"
                className="mt-4 flex items-center justify-between gap-2 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-left text-xs font-medium text-red-700 dark:border-red-500/40 dark:bg-red-950/40 dark:text-red-200"
              >
                <span>{importError}</span>
                <button
                  type="button"
                  onClick={() => setImportError(null)}
                  aria-label="Chiudi errore importazione"
                  className="shrink-0 cursor-pointer text-red-500 hover:text-red-700 dark:text-red-300 dark:hover:text-red-100"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            )}
          </section>
        ) : (
          <>
            {/* Vista 1: Panoramica (KPI + Allocazione + Confronto Benchmark + Sintesi SGR) */}
            {activeTab === 'panoramica' && (
              <div className={tradingMode ? 'space-y-3' : 'space-y-6'}>
                {/* Intestazione vista Panoramica */}
                {tradingMode ? (
                  <div className="flex flex-wrap items-center justify-between gap-2 pr-24 text-xs text-slate-500 dark:text-slate-400">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <span className="text-sm font-bold text-slate-900 dark:text-slate-100">
                        Panoramica
                        <span className="font-normal text-slate-500 dark:text-slate-400">
                          {' '}
                          – {activePortfolio.name}
                          {activePortfolio.owner
                            ? ` (${activePortfolio.owner})`
                            : ''}
                        </span>
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {righe.length}{' '}
                        {righe.length === 1 ? 'strumento' : 'strumenti'}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>Salvataggio automatico nel browser</span>
                    </div>

                    <div className="flex items-center gap-2">
                      <label
                        htmlFor="data-ultimo-aggiornamento"
                        className="whitespace-nowrap text-xs font-medium text-slate-600 dark:text-slate-300"
                      >
                        Ultimo aggiornamento prezzi
                      </label>
                      <input
                        id="data-ultimo-aggiornamento"
                        type="date"
                        value={dataUltimoAggiornamento}
                        onChange={(e) => {
                          if (e.target.value) {
                            setDataUltimoAggiornamento(e.target.value);
                          }
                        }}
                        className="rounded-md border border-slate-300 bg-white px-2 py-1 font-mono text-xs tabular-nums text-slate-900 focus:border-slate-900 focus:outline-none dark:border-slate-600 dark:bg-slate-700 dark:text-slate-100 dark:focus:border-[#C4A55A]"
                      />
                    </div>
                  </div>
                ) : (
                  <section className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
                    <div>
                      <h1 className="text-balance text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
                        Panoramica
                        <span className="font-normal text-slate-500 dark:text-slate-400">
                          {' '}
                          – {activePortfolio.name}
                          {activePortfolio.owner
                            ? ` (${activePortfolio.owner})`
                            : ''}
                        </span>
                      </h1>
                      <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                        KPI principali, allocazione del patrimonio e confronto rendimento e costi rispetto al mercato.
                      </p>
                      <div className="mt-2.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                        <span>
                          {righe.length}{' '}
                          {righe.length === 1 ? 'strumento' : 'strumenti'} in elenco
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>Salvataggio automatico nel browser</span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 dark:border-slate-700 dark:bg-slate-800">
                      <label
                        htmlFor="data-ultimo-aggiornamento"
                        className="whitespace-nowrap text-xs font-medium text-slate-600 dark:text-slate-300"
                      >
                        Ultimo aggiornamento prezzi
                      </label>
                      <input
                        id="data-ultimo-aggiornamento"
                        type="date"
                        value={dataUltimoAggiornamento}
                        onChange={(e) => {
                          if (e.target.value) {
                            setDataUltimoAggiornamento(e.target.value);
                          }
                        }}
                        className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs tabular-nums text-slate-900 focus:border-slate-900 focus:outline-none dark:border-slate-600 dark:bg-slate-700 dark:text-slate-100 dark:focus:border-[#C4A55A]"
                      />
                    </div>
                  </section>
                )}

                {/* Sezione 1: KPI cards (4 card allineate: 1 col mobile, 2 tablet, 4 desktop) */}
                <section id="riepilogo" aria-label="Riepilogo metriche principali">
                  <div
                    className={
                      tradingMode
                        ? 'grid grid-cols-1 items-stretch gap-2 md:grid-cols-2 lg:grid-cols-4'
                        : 'grid grid-cols-1 items-stretch gap-4 md:grid-cols-2 lg:grid-cols-4'
                    }
                  >
                    {/* KPI 1: Valore totale */}
                    <div
                      className={`flex h-full flex-col justify-between rounded-xl border border-t-slate-200 border-r-slate-200 border-b-slate-200 border-l-4 border-l-blue-500 bg-white dark:border-t-slate-700 dark:border-r-slate-700 dark:border-b-slate-700 dark:border-l-blue-400 dark:bg-slate-800 ${
                        tradingMode ? 'p-2' : 'p-6'
                      }`}
                    >
                      <div>
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <p
                            className={
                              tradingMode
                                ? 'text-xs font-medium text-slate-500 dark:text-slate-400'
                                : 'text-sm font-medium text-slate-500 dark:text-slate-400'
                            }
                          >
                            Valore totale del portafoglio
                          </p>
                          {daysSincePriceUpdate > 7 && (
                            <span className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-md border border-amber-300 bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-900 dark:border-amber-500/40 dark:bg-amber-900/40 dark:text-amber-200">
                              <AlertTriangle
                                className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400"
                                aria-hidden="true"
                              />
                              <span>
                                Prezzi aggiornati a {daysSincePriceUpdate} giorni fa
                              </span>
                            </span>
                          )}
                        </div>

                        <p
                          className={`font-mono font-semibold tracking-tight tabular-nums text-slate-900 dark:text-slate-100 ${
                            tradingMode ? 'mt-0.5 text-xl' : 'mt-2 text-2xl xl:text-3xl'
                          }`}
                        >
                          {formatEuro(summary.valoreTotale)}
                        </p>
                      </div>

                      <div
                        className={`flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500 dark:text-slate-400 ${
                          tradingMode ? 'mt-1' : 'mt-3'
                        }`}
                      >
                        <span className="tabular-nums">
                          Carico: {formatEuro(summary.valoreCaricoTotale)}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span
                          className={`font-mono tabular-nums ${
                            summary.totalPlusMinusEuro > 0.004
                              ? 'font-bold text-green-600 dark:text-green-400'
                              : summary.totalPlusMinusEuro < -0.004
                                ? 'font-semibold text-red-600 dark:text-red-400'
                                : 'font-normal text-gray-500 dark:text-slate-400'
                          }`}
                        >
                          {formatSignedEuro(summary.totalPlusMinusEuro)}
                          {summary.plusMinusPct !== null
                            ? ` (${formatPercent(summary.plusMinusPct, true)})`
                            : ''}
                        </span>
                      </div>
                    </div>

                    {/* KPI 2: Costo annuo totale */}
                    <div
                      className={`flex h-full flex-col justify-between rounded-xl border border-t-slate-200 border-r-slate-200 border-b-slate-200 border-l-4 border-l-amber-500 bg-white dark:border-t-slate-700 dark:border-r-slate-700 dark:border-b-slate-700 dark:border-l-amber-400 dark:bg-slate-800 ${
                        tradingMode ? 'p-2' : 'p-6'
                      }`}
                    >
                      <div>
                        <div className="flex items-center gap-1.5">
                          <p
                            className={
                              tradingMode
                                ? 'text-xs font-medium text-slate-500 dark:text-slate-400'
                                : 'text-sm font-medium text-slate-500 dark:text-slate-400'
                            }
                          >
                            Costo annuo totale stimato (TER)
                          </p>
                          <InfoTooltip
                            label="Spiegazione TER"
                            content={GLOSSARY_TOOLTIPS.TER}
                          />
                        </div>

                        <div
                          className={`flex flex-wrap items-baseline gap-x-2 gap-y-0.5 ${
                            tradingMode ? 'mt-0.5' : 'mt-2'
                          }`}
                        >
                          <p
                            className={`font-mono font-semibold tracking-tight tabular-nums text-slate-900 dark:text-slate-100 ${
                              tradingMode ? 'text-xl' : 'text-2xl xl:text-3xl'
                            }`}
                          >
                            {formatEuro(summary.costoAnnuoTotaleEuro)}
                          </p>
                          <span
                            className={`font-mono font-medium tabular-nums text-slate-600 dark:text-slate-300 ${
                              tradingMode ? 'text-xs' : 'text-base'
                            }`}
                          >
                            {formatPercent(summary.costoAnnuoTotalePct)}
                          </span>
                        </div>
                      </div>

                      <div
                        className={`flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500 dark:text-slate-400 ${
                          tradingMode ? 'mt-1' : 'mt-3'
                        }`}
                      >
                        <span className="tabular-nums">
                          Con ETF globale ({formatPercent(GLOBAL_ETF_REFERENCE_FEE_PCT)}):{' '}
                          {formatEuro(summary.costoEtfRiferimentoEuro)}/anno
                        </span>
                      </div>
                    </div>

                    {/* KPI 3: Performance vs benchmark */}
                    <div
                      className={`flex h-full flex-col justify-between rounded-xl border border-t-slate-200 border-r-slate-200 border-b-slate-200 border-l-4 ${
                        !hasActivePortfolio
                          ? 'border-l-slate-400 dark:border-l-slate-400'
                          : isBeatingBenchmark
                            ? 'border-l-green-500 dark:border-l-green-400'
                            : isTrailingBenchmark
                              ? 'border-l-red-500 dark:border-l-red-400'
                              : 'border-l-slate-400 dark:border-l-slate-400'
                      } bg-white dark:border-t-slate-700 dark:border-r-slate-700 dark:border-b-slate-700 dark:bg-slate-800 ${
                        tradingMode ? 'p-2' : 'p-6'
                      }`}
                    >
                      <div>
                        <div className="flex items-center gap-1.5">
                          <p
                            className={
                              tradingMode
                                ? 'text-xs font-medium text-slate-500 dark:text-slate-400'
                                : 'text-sm font-medium text-slate-500 dark:text-slate-400'
                            }
                          >
                            Performance vs benchmark
                          </p>
                          <InfoTooltip
                            label="Spiegazione Benchmark"
                            content={GLOSSARY_TOOLTIPS.Benchmark}
                          />
                        </div>

                        <div className={tradingMode ? 'mt-1' : 'mt-2.5'}>
                          {!hasActivePortfolio ? (
                            <span className="inline-flex items-center rounded-md border border-slate-200 bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-300">
                              Inserisci i dati per vedere il confronto
                            </span>
                          ) : isBeatingBenchmark ? (
                            <span className="inline-flex items-center gap-1.5 rounded-md border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-800 dark:border-green-500/40 dark:bg-green-950/50 dark:text-green-400">
                              <TrendingUp className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                              <span className="font-mono tabular-nums">
                                Batte il benchmark {formatPercent(summary.deltaBenchmarkPct, true)}
                              </span>
                            </span>
                          ) : isTrailingBenchmark ? (
                            <span className="inline-flex items-center gap-1.5 rounded-md border border-red-200 bg-red-50 px-2.5 py-1 text-xs font-semibold text-red-800 dark:border-red-500/40 dark:bg-red-950/50 dark:text-red-400">
                              <TrendingDown className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                              <span className="font-mono tabular-nums">
                                Sotto il benchmark {formatPercent(summary.deltaBenchmarkPct, true)}
                              </span>
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-200">
                              <Minus className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                              <span>In linea con il benchmark</span>
                            </span>
                          )}
                        </div>
                      </div>

                      {hasActivePortfolio && (
                        <div
                          className={`flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500 dark:text-slate-400 ${
                            tradingMode ? 'mt-1' : 'mt-3'
                          }`}
                        >
                          <span className="tabular-nums">
                            Stima portafoglio {formatPercent(rendimentoPortafoglioPct)}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="tabular-nums">
                            ETF globale {formatPercent(rendimentoBenchmarkPct)}
                          </span>
                        </div>
                      )}
                    </div>

                    {/* KPI 4: Sintesi Confronto SGR */}
                    {(() => {
                      const vanguardRef = SGR_REFERENCES[0];
                      const deltaTerPct =
                        summary.costoAnnuoTotalePct - vanguardRef.terPct;
                      const absDeltaTerPct = Math.abs(deltaTerPct);
                      return (
                        <div
                          className={`flex h-full flex-col justify-between rounded-xl border border-t-slate-200 border-r-slate-200 border-b-slate-200 border-l-4 border-l-purple-500 bg-white dark:border-t-slate-700 dark:border-r-slate-700 dark:border-b-slate-700 dark:border-l-purple-400 dark:bg-slate-800 ${
                            tradingMode ? 'p-2' : 'p-6'
                          }`}
                        >
                          <div>
                            <div className="flex items-center gap-1.5">
                              <Landmark
                                className="h-3.5 w-3.5 shrink-0 text-slate-400 dark:text-[#C4A55A]"
                                aria-hidden="true"
                              />
                              <p className="text-xs font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400">
                                Confronto SGR
                              </p>
                            </div>

                            <p
                              className={`leading-snug text-slate-800 dark:text-slate-100 ${
                                tradingMode
                                  ? 'mt-1 text-xs font-medium'
                                  : 'mt-2.5 text-sm font-medium'
                              }`}
                            >
                              {!hasActivePortfolio ? (
                                'Confronta il tuo portafoglio con 4 riferimenti'
                              ) : absDeltaTerPct <= 0.01 ? (
                                <>
                                  Costi in linea con{' '}
                                  <span className="font-semibold">
                                    Vanguard LS60
                                  </span>{' '}
                                  ({vanguardRef.terLabel})
                                </>
                              ) : deltaTerPct > 0 ? (
                                <>
                                  Sei a{' '}
                                  <span className="font-mono font-semibold text-slate-900 dark:text-[#C4A55A]">
                                    +{formatPercent(absDeltaTerPct)}
                                  </span>{' '}
                                  dai costi di Vanguard LS60
                                </>
                              ) : (
                                <>
                                  Risparmi{' '}
                                  <span className="font-mono font-semibold text-emerald-700 dark:text-green-400">
                                    {formatPercent(absDeltaTerPct)}
                                  </span>{' '}
                                  rispetto ai costi di Vanguard LS60
                                </>
                              )}
                            </p>
                          </div>

                          <div className={tradingMode ? 'mt-1.5' : 'mt-3'}>
                            <button
                              type="button"
                              onClick={() => handleNavigateTab('confronto-sgr')}
                              className="inline-flex cursor-pointer items-center gap-1 text-xs font-semibold text-blue-600 transition-colors hover:text-blue-700 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:text-[#C4A55A] dark:hover:text-[#D4A574] dark:focus-visible:outline-[#C4A55A]"
                            >
                              <span>Vedi dettaglio</span>
                              <ArrowRight
                                className="h-3.5 w-3.5"
                                aria-hidden="true"
                              />
                            </button>
                          </div>
                        </div>
                      );
                    })()}
                  </div>
                </section>

                {/* Sezioni 2 + 3: Allocazione (torta) + Confronto benchmark affiancati 50/50 su desktop */}
                <div className="flex flex-col gap-4 lg:flex-row">
                {/* Sezione 2: Allocazione (Grafico a torta) */}
                <section
                  id="allocazione"
                  aria-label="Allocazione per tipo di strumento"
                  className={`flex w-full min-w-0 flex-col justify-between rounded-xl border border-slate-200 bg-white lg:w-1/2 dark:border-slate-700 dark:bg-slate-800 ${
                    tradingMode ? 'p-2' : 'p-6'
                  }`}
                >
                  <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <div className="flex items-center gap-1.5">
                        <h2
                          className={
                            tradingMode
                              ? 'text-base font-bold tracking-tight text-slate-900 dark:text-slate-100'
                              : 'text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100'
                          }
                        >
                          Allocazione per categoria
                        </h2>
                        <InfoTooltip
                          label="Spiegazione Allocazione"
                          content={GLOSSARY_TOOLTIPS.Allocazione}
                        />
                      </div>
                      {!tradingMode && (
                        <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
                          Ripartizione calcolata sul valore attuale delle posizioni inserite.
                        </p>
                      )}
                    </div>
                    <span className="font-mono text-xs font-medium tabular-nums text-slate-500 dark:text-slate-400">
                      Totale: {formatEuro(summary.valoreTotale)}
                    </span>
                  </div>

                  {summary.valoreTotale > 0 ? (
                    <div
                      className={`grid grid-cols-1 items-center sm:grid-cols-12 lg:grid-cols-1 xl:grid-cols-12 ${
                        tradingMode ? 'mt-2 gap-2' : 'mt-5 gap-6'
                      }`}
                    >
                      <div
                        className={`w-full min-w-0 sm:col-span-6 lg:col-span-1 xl:col-span-6 ${
                          tradingMode ? 'h-[180px]' : 'h-[250px]'
                        }`}
                      >
                        <ResponsiveContainer width="100%" height="100%">
                          <PieChart>
                            <Pie
                              data={summary.chartSlices}
                              dataKey="value"
                              nameKey="name"
                              cx="50%"
                              cy="50%"
                              innerRadius={tradingMode ? 44 : 58}
                              outerRadius={tradingMode ? 72 : 94}
                              paddingAngle={summary.chartSlices.length > 1 ? 2 : 0}
                              stroke="none"
                            >
                              {summary.chartSlices.map((entry) => (
                                <Cell key={entry.name} fill={entry.color} />
                              ))}
                            </Pie>
                            <Tooltip content={<AllocationTooltip />} />
                          </PieChart>
                        </ResponsiveContainer>
                      </div>

                      <div className="min-w-0 divide-y divide-slate-100 sm:col-span-6 lg:col-span-1 xl:col-span-6 dark:divide-slate-700">
                        {summary.chartSlices.map((cat) => (
                          <div
                            key={cat.name}
                            className={`flex items-center justify-between gap-3 first:pt-0 last:pb-0 ${
                              tradingMode ? 'py-1.5' : 'py-2.5'
                            }`}
                          >
                            <div className="flex items-center gap-2.5">
                              <span
                                className="h-3 w-3 shrink-0 rounded-sm"
                                style={{ backgroundColor: cat.color }}
                                aria-hidden="true"
                              />
                              <span className="text-sm font-medium text-slate-800 dark:text-slate-200">
                                {cat.name}
                              </span>
                            </div>
                            <div className="text-right font-mono tabular-nums">
                              <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                                {formatPercent(cat.sharePct)}
                              </div>
                              <div className="text-xs text-slate-500 dark:text-slate-400">
                                {formatEuro(cat.value)}
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  ) : (
                    <div className="mt-6 flex min-h-[220px] flex-col items-center justify-center rounded-lg border border-dashed border-slate-200 bg-slate-50/70 p-6 text-center dark:border-slate-700 dark:bg-slate-900/50">
                      <p className="text-sm font-medium text-slate-700 dark:text-slate-200">
                        Nessun valore da visualizzare nel grafico
                      </p>
                      <p className="mt-1 max-w-sm text-xs text-slate-500 dark:text-slate-400">
                        Inserisci almeno uno strumento con quantità e prezzo attuale maggiori di zero per vedere la ripartizione per categoria.
                      </p>
                    </div>
                  )}
                </section>

                {/* Sezione 3: Confronto rendimento vs benchmark */}
                <section
                  id="confronto"
                  aria-label="Confronto rendimento annuo"
                  className={`flex w-full min-w-0 flex-col justify-between rounded-xl border border-slate-200 bg-white lg:w-1/2 dark:border-slate-700 dark:bg-slate-800 ${
                    tradingMode ? 'p-2' : 'p-6'
                  }`}
                >
                  <div>
                    <div className="flex items-center gap-1.5">
                      <h2
                        className={
                          tradingMode
                            ? 'text-base font-bold tracking-tight text-slate-900 dark:text-slate-100'
                            : 'text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100'
                        }
                      >
                        Confronto rendimento vs benchmark
                      </h2>
                      <InfoTooltip
                        label="Spiegazione Benchmark"
                        content={GLOSSARY_TOOLTIPS.Benchmark}
                      />
                    </div>
                    <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                      Inserisci le stime di rendimento annuo per confrontare il portafoglio con un ETF azionario globale.
                    </p>

                    <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <div>
                        <label
                          htmlFor="input-rendimento-portafoglio"
                          className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                        >
                          Rendimento annuo stimato (%)
                        </label>
                        <div className="mt-1.5">
                          <NumericInput
                            id="input-rendimento-portafoglio"
                            value={rendimentoPortafoglioPct}
                            onChange={setRendimentoPortafoglioPct}
                            allowNegative
                            ariaLabel="Rendimento annuo stimato del portafoglio in percentuale"
                            suffix="%"
                            className="w-full rounded-lg border border-slate-300 bg-white py-2.5 pl-3 pr-8 font-mono text-sm tabular-nums text-slate-900 transition-colors focus:border-slate-900 focus:outline-none dark:border-slate-600 dark:bg-slate-700 dark:text-slate-100 dark:focus:border-[#C4A55A]"
                          />
                        </div>
                      </div>

                      <div>
                        <label
                          htmlFor="input-rendimento-benchmark"
                          className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                        >
                          Rendimento ETF globale (%)
                        </label>
                        <div className="mt-1.5">
                          <NumericInput
                            id="input-rendimento-benchmark"
                            value={rendimentoBenchmarkPct}
                            onChange={setRendimentoBenchmarkPct}
                            allowNegative
                            ariaLabel="Rendimento annuo del benchmark ETF globale in percentuale"
                            suffix="%"
                            className="w-full rounded-lg border border-slate-300 bg-white py-2.5 pl-3 pr-8 font-mono text-sm tabular-nums text-slate-900 transition-colors focus:border-slate-900 focus:outline-none dark:border-slate-600 dark:bg-slate-700 dark:text-slate-100 dark:focus:border-[#C4A55A]"
                          />
                        </div>
                      </div>
                    </div>

                    {/* Clean proportional comparison bars */}
                    <div className="mt-6 space-y-4 border-t border-slate-100 pt-5 dark:border-slate-700">
                      {(() => {
                        const maxScale = Math.max(
                          Math.abs(rendimentoPortafoglioPct),
                          Math.abs(rendimentoBenchmarkPct),
                          1
                        );
                        const portWidth = Math.min(
                          100,
                          Math.max(
                            4,
                            (Math.abs(rendimentoPortafoglioPct) / maxScale) * 100
                          )
                        );
                        const benchWidth = Math.min(
                          100,
                          Math.max(
                            4,
                            (Math.abs(rendimentoBenchmarkPct) / maxScale) * 100
                          )
                        );

                        return (
                          <>
                            <div>
                              <div className="flex items-center justify-between gap-2 text-xs">
                                <span className="font-medium text-slate-700 dark:text-slate-300">
                                  Rendimento annuo stimato (inserito da te)
                                </span>
                                <span className="shrink-0 font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                                  {formatPercent(rendimentoPortafoglioPct)}
                                </span>
                              </div>
                              <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-700">
                                <div
                                  className={`h-full rounded-full transition-all duration-200 ${
                                    isBeatingBenchmark
                                      ? 'bg-emerald-600 dark:bg-green-500'
                                      : 'bg-slate-800 dark:bg-[#C4A55A]'
                                  }`}
                                  style={{ width: `${portWidth}%` }}
                                />
                              </div>
                            </div>

                            <div>
                              <div className="flex items-center justify-between gap-2 text-xs">
                                <span className="font-medium text-slate-700 dark:text-slate-300">
                                  Benchmark ETF globale
                                </span>
                                <span className="shrink-0 font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                                  {formatPercent(rendimentoBenchmarkPct)}
                                </span>
                              </div>
                              <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-700">
                                <div
                                  className="h-full rounded-full bg-blue-600 transition-all duration-200 dark:bg-blue-500"
                                  style={{ width: `${benchWidth}%` }}
                                />
                              </div>
                            </div>
                          </>
                        );
                      })()}
                    </div>
                  </div>

                  <div className="mt-6 space-y-2.5 border-t border-slate-100 pt-4 text-xs text-slate-600 dark:border-slate-700 dark:text-slate-400">
                    <div className="flex items-center justify-between gap-4">
                      <span>Differenza stimata annua (sul capitale attuale)</span>
                      <span
                        className={`shrink-0 font-mono font-semibold tabular-nums ${
                          !hasActivePortfolio
                            ? 'text-slate-500 dark:text-slate-400'
                            : summary.differenzaRendimentoEuro > 0.004
                              ? 'text-emerald-700 dark:text-green-400'
                              : summary.differenzaRendimentoEuro < -0.004
                                ? 'text-red-700 dark:text-red-400'
                                : 'text-slate-900 dark:text-slate-100'
                        }`}
                      >
                        {hasActivePortfolio
                          ? `${formatSignedEuro(summary.differenzaRendimentoEuro)} / anno`
                          : '—'}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                      <span>Differenza costi vs ETF 0,20%</span>
                      <span className="text-right font-mono font-medium tabular-nums text-slate-900 dark:text-slate-100">
                        {!hasActivePortfolio
                          ? '—'
                          : summary.differenzaCostiEuro > 0.004
                            ? `+${formatEuro(summary.differenzaCostiEuro)} di costi extra (${formatPercent(summary.differenzaCostiPct, true)} del patrimonio)`
                            : summary.differenzaCostiEuro < -0.004
                              ? `${formatEuro(Math.abs(summary.differenzaCostiEuro))} di risparmio (${formatPercent(summary.differenzaCostiPct, true)} del patrimonio)`
                              : '0,00 € (0,00% del patrimonio)'}
                      </span>
                    </div>

                    <p className="pt-2 text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
                      Il rendimento del portafoglio è una tua stima, non il rendimento reale. Il rendimento reale si calcola dai prezzi (funzione in arrivo).
                    </p>
                  </div>
                </section>
                </div>
              </div>
            )}

        {/* Vista 4: Dettaglio titoli (Editable table) */}
        {activeTab === 'dettaglio' && (
        <section
          id="portafoglio"
          style={
            !tradingMode
              ? ({
                  '--title-bar-h': `${titleBarHeight}px`,
                  '--filter-bar-h': `${filterBarHeight}px`,
                } as React.CSSProperties)
              : undefined
          }
          className={
            tradingMode
              ? 'flex min-h-0 flex-1 flex-col gap-2'
              : 'space-y-4 md:flex md:min-h-0 md:flex-1 md:flex-col md:space-y-3'
          }
        >
          <div
            ref={titleBarRef}
            className={`flex shrink-0 flex-col lg:flex-row lg:items-center lg:justify-between ${
              tradingMode
                ? 'gap-2 pr-24'
                : 'sticky top-0 z-30 gap-4 border-b border-slate-200 bg-slate-50 py-2 md:static dark:border-slate-700 dark:bg-slate-900'
            }`}
          >
            <div>
              <div className="flex items-center gap-1.5">
                <h2
                  className={
                    tradingMode
                      ? 'text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100'
                      : 'text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100'
                  }
                >
                  Composizione del portafoglio{' '}
                  <span className="font-normal text-slate-500 dark:text-slate-400">
                    {activePortfolio.name}
                    {activePortfolio.owner ? ` (${activePortfolio.owner})` : ''}
                  </span>
                </h2>
                <InfoTooltip
                  label="Guida rapida tabella"
                  content="Le celle sono editabili. Clicca le intestazioni per ordinare."
                />
              </div>
              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                {(() => {
                  const createdFormatted = formatItalianDate(
                    extractIsoDate(activePortfolio.createdAt)
                  );
                  const ultimoImportFormatted = formatItalianDate(
                    extractIsoDate(ultimoImport)
                  );
                  const updatedFormatted = formatItalianDate(
                    extractIsoDate(dataUltimoAggiornamento)
                  );
                  const safeDays = Math.max(0, daysSincePriceUpdate);
                  const daysText =
                    safeDays === 1 ? '1 giorno fa' : `${safeDays} giorni fa`;
                  const updatedPart = updatedFormatted
                    ? `${updatedFormatted} (${daysText})`
                    : '—';
                  return `Portafoglio creato il ${createdFormatted ?? '—'} · Ultimo import: ${ultimoImportFormatted ?? '—'} · Ultimo aggiornamento prezzi: ${updatedPart}`;
                })()}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setTargetModalOpen(true)}
                className="inline-flex min-h-[40px] shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 transition-all duration-150 hover:border-slate-400 hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 dark:hover:border-slate-500 dark:hover:bg-slate-700 dark:hover:text-slate-100 dark:focus-visible:outline-[#C4A55A]"
              >
                <Target className="h-4 w-4" aria-hidden="true" />
                <span>Imposta target</span>
              </button>

              <button
                type="button"
                onClick={() => setUpdatePricesModalOpen(true)}
                className="inline-flex min-h-[40px] shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 transition-all duration-150 hover:border-slate-400 hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 dark:hover:border-slate-500 dark:hover:bg-slate-700 dark:hover:text-slate-100 dark:focus-visible:outline-[#C4A55A]"
              >
                <RefreshCw className="h-4 w-4" aria-hidden="true" />
                <span>Aggiorna prezzi</span>
              </button>

              {lastImportBackup !== null &&
                isLastImportBackupFresh(lastImportBackup.timestamp) &&
                lastImportBackup.portafoglioId === activePortfolioId && (
                  <button
                    type="button"
                    onClick={() => setConfirmModal({ type: 'undoLastImport' })}
                    className="inline-flex min-h-[40px] shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-sm font-medium text-amber-900 transition-all duration-150 hover:border-amber-400 hover:bg-amber-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-700 dark:border-amber-500/40 dark:bg-amber-900/30 dark:text-amber-200 dark:hover:border-amber-500/60 dark:hover:bg-amber-900/50"
                  >
                    <RotateCcw className="h-4 w-4" aria-hidden="true" />
                    <span>Annulla ultimo import</span>
                  </button>
                )}

              {righe.length > 0 && (
                <button
                  type="button"
                  onClick={() => setConfirmModal({ type: 'clear' })}
                  className="inline-flex min-h-[40px] shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg border border-red-300 bg-white px-3 py-2 text-sm font-medium text-red-600 transition-all duration-150 hover:border-red-400 hover:bg-red-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-600 dark:border-red-500/40 dark:bg-slate-800 dark:text-red-400 dark:hover:border-red-400 dark:hover:bg-red-950/50"
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                  <span>Svuota tabella</span>
                </button>
              )}
            </div>
          </div>

          {/* Excel import summary banner */}
          {excelImportSummary && (
            <div
              role="status"
              className="flex shrink-0 items-center justify-between gap-3 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-800 dark:border-green-500/40 dark:bg-green-950/40 dark:text-green-300"
            >
              <div className="flex items-center gap-2">
                <Check
                  className="h-4 w-4 shrink-0 text-emerald-600 dark:text-green-400"
                  aria-hidden="true"
                />
                <span>{excelImportSummary}</span>
              </div>
              <button
                type="button"
                onClick={() => setExcelImportSummary(null)}
                aria-label="Chiudi riepilogo importazione"
                className="inline-flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded text-emerald-700 transition-colors hover:bg-emerald-100 dark:text-green-300 dark:hover:bg-green-900/40"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          )}

          {/* Import error message */}
          {importError && (
            <div
              role="alert"
              className="flex shrink-0 items-start justify-between gap-3 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-800 dark:border-red-500/40 dark:bg-red-950/40 dark:text-red-200"
            >
              <div className="flex items-start gap-2">
                <AlertTriangle
                  className="mt-0.5 h-4 w-4 shrink-0 text-red-600 dark:text-red-400"
                  aria-hidden="true"
                />
                <span>{importError}</span>
              </div>
              <button
                type="button"
                onClick={() => setImportError(null)}
                aria-label="Chiudi messaggio di errore"
                className="shrink-0 cursor-pointer rounded p-0.5 text-red-700 hover:bg-red-100 dark:text-red-300 dark:hover:bg-red-900/40"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          )}

          {/* Search & Category chip filter (sticky right below title+dates bar in normal mode; pinned above scrolling grid in Trading Mode) */}
          <div
            ref={filterBarRef}
            className={`flex shrink-0 flex-col gap-3 border-b border-slate-200 bg-white px-2 py-2 lg:flex-row lg:items-center lg:justify-between dark:border-slate-700 dark:bg-slate-800 ${
              tradingMode
                ? 'mb-1 rounded-lg'
                : 'sticky top-[var(--title-bar-h)] z-20 mb-3 md:static md:mb-0 md:rounded-lg'
            }`}
          >
            <div
              role="group"
              aria-label="Filtra per categoria"
              className="flex flex-wrap gap-2"
            >
              {(['Tutti', ...CATEGORIES] as const).map((cat) => {
                const active = categoryFilter === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setCategoryFilter(cat)}
                    className={`shrink-0 whitespace-nowrap rounded-full px-3 py-1.5 text-sm transition-colors duration-150 cursor-pointer ${
                      active
                        ? 'border border-blue-600 bg-blue-600 font-semibold text-white shadow-sm dark:border-[#C4A55A] dark:bg-[#C4A55A] dark:text-slate-900'
                        : 'border border-slate-300 bg-white font-medium text-slate-600 hover:border-slate-400 hover:bg-slate-50 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-300 dark:hover:border-slate-500 dark:hover:bg-slate-600'
                    }`}
                  >
                    {cat}
                  </button>
                );
              })}
            </div>

            <div className="relative w-full lg:w-64">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cerca per ISIN o nome..."
                aria-label="Cerca strumento per ISIN o nome"
                className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none dark:border-slate-600 dark:bg-slate-700 dark:text-slate-100 dark:placeholder:text-slate-400 dark:focus:border-[#C4A55A]"
              />
            </div>
          </div>

          {/* Editable Data Grid */}
          <div className="flex min-h-0 flex-col overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-800">
            <div
              ref={tableScrollRef}
              onScroll={(e) => {
                if (!tradingMode) {
                  setShowScrollTop(e.currentTarget.scrollTop > 300);
                }
              }}
              className={
                tradingMode
                  ? 'min-h-0 w-full overflow-x-auto overflow-y-auto'
                  : 'w-full overflow-x-auto md:min-h-0 md:overflow-y-auto'
              }
            >
              <table
                className={`border-collapse text-left ${
                  tradingMode
                    ? 'w-auto table-auto text-base'
                    : 'w-full min-w-[1558px] table-fixed text-sm'
                }`}
              >
                {!tradingMode && (
                  <colgroup>
                    {/* Gruppo 1: carico (930px) */}
                    <col className="w-[150px]" />
                    <col className="w-[200px]" />
                    <col className="w-[100px]" />
                    <col className="w-[90px]" />
                    <col className="w-[100px]" />
                    <col className="w-[80px]" />
                    <col className="w-[110px]" />
                    <col className="w-[100px]" />
                    {/* Gruppo 2: cerniera costi (90px) */}
                    <col className="w-[90px]" />
                    {/* Gruppo 3: attuale + note + rimuovi (538px) */}
                    <col className="w-[100px]" />
                    <col className="w-[110px]" />
                    <col className="w-[140px]" />
                    <col className="w-[50px]" />
                    <col className="w-[60px]" />
                    <col className="w-[78px]" />
                  </colgroup>
                )}
                <thead>
                  <tr
                    className={`hidden h-10 text-center font-bold text-slate-800 md:table-row dark:text-slate-100 ${
                      tradingMode ? 'text-base' : 'text-sm'
                    }`}
                  >
                    <th
                      colSpan={8}
                      scope="colgroup"
                      className="sticky top-0 z-[11] h-10 border-b-2 border-slate-400 bg-slate-300 px-2 py-2 text-center shadow-[inset_0_-2px_0_0_#94a3b8] dark:border-slate-600 dark:bg-slate-700 dark:shadow-[inset_0_-2px_0_0_#475569]"
                    >
                      VALORI DI CARICO
                    </th>
                    <th
                      colSpan={1}
                      scope="colgroup"
                      className="sticky top-0 z-[11] h-10 border-b-2 border-l-2 border-r-2 border-slate-400 bg-slate-300 px-1.5 py-2 text-center shadow-[inset_0_-2px_0_0_#94a3b8] dark:border-slate-600 dark:bg-slate-700 dark:shadow-[inset_0_-2px_0_0_#475569]"
                    >
                      COSTI
                    </th>
                    <th
                      colSpan={3}
                      scope="colgroup"
                      className="sticky top-0 z-[11] h-10 border-b-2 border-slate-400 bg-slate-300 px-2 py-2 text-center shadow-[inset_0_-2px_0_0_#94a3b8] dark:border-slate-600 dark:bg-slate-700 dark:shadow-[inset_0_-2px_0_0_#475569]"
                    >
                      VALORI ATTUALI
                    </th>
                    <th
                      colSpan={2}
                      scope="colgroup"
                      className="sticky top-0 z-[11] h-10 border-b-2 border-l-2 border-slate-400 bg-slate-300 px-1 py-2 text-center shadow-[inset_0_-2px_0_0_#94a3b8] dark:border-slate-600 dark:bg-slate-700 dark:shadow-[inset_0_-2px_0_0_#475569]"
                    >
                      NOTE
                    </th>
                    <th
                      scope="col"
                      className="sticky top-0 z-[11] h-10 w-[78px] border-0 bg-white p-0 dark:bg-slate-800"
                      aria-label="Azioni"
                    />
                  </tr>
                  <tr
                    className={`font-semibold text-slate-700 dark:text-slate-200 ${
                      tradingMode ? 'text-sm' : 'text-xs'
                    }`}
                  >
                    <TooltipHeaderCell
                      ariaSort={getAriaSort('isin')}
                      tooltipContent={GLOSSARY_TOOLTIPS.ISIN}
                      className={`sticky top-0 z-10 border-b border-slate-300 bg-slate-200 px-1.5 py-2.5 text-center align-middle leading-tight whitespace-normal shadow-[inset_0_-1px_0_0_#cbd5e1] md:top-10 dark:border-slate-600 dark:bg-slate-700 dark:shadow-[inset_0_-1px_0_0_#475569] ${
                        tradingMode ? 'max-w-[164px] text-sm' : 'text-xs'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => handleToggleSort('isin')}
                        className={`inline-flex cursor-help items-center justify-center gap-0.5 whitespace-normal text-center leading-tight hover:text-slate-900 dark:hover:text-[#C4A55A] ${
                          tradingMode ? 'max-w-[152px]' : ''
                        }`}
                      >
                        <span>ISIN</span>
                        {renderSortIndicator('isin')}
                      </button>
                    </TooltipHeaderCell>

                    <th
                      aria-sort={getAriaSort('nome')}
                      className={`sticky top-0 z-10 border-b border-slate-300 bg-slate-200 px-1.5 py-2.5 text-center align-middle leading-tight whitespace-normal shadow-[inset_0_-1px_0_0_#cbd5e1] md:top-10 dark:border-slate-600 dark:bg-slate-700 dark:shadow-[inset_0_-1px_0_0_#475569] ${
                        tradingMode ? 'max-w-[230px] text-sm' : 'text-xs'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => handleToggleSort('nome')}
                        className={`inline-flex cursor-pointer items-center justify-center gap-0.5 whitespace-normal text-center leading-tight hover:text-slate-900 dark:hover:text-[#C4A55A] ${
                          tradingMode ? 'max-w-[218px]' : ''
                        }`}
                      >
                        <span>Nome</span>
                        {renderSortIndicator('nome')}
                      </button>
                    </th>

                    <th
                      aria-sort={getAriaSort('categoria')}
                      className={`sticky top-0 z-10 border-b border-slate-300 bg-slate-200 px-1.5 py-2.5 text-center align-middle leading-tight whitespace-normal shadow-[inset_0_-1px_0_0_#cbd5e1] md:top-10 dark:border-slate-600 dark:bg-slate-700 dark:shadow-[inset_0_-1px_0_0_#475569] ${
                        tradingMode ? 'max-w-[125px] text-sm' : 'text-xs'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => handleToggleSort('categoria')}
                        className={`inline-flex cursor-pointer items-center justify-center gap-0.5 whitespace-normal text-center leading-tight hover:text-slate-900 dark:hover:text-[#C4A55A] ${
                          tradingMode ? 'max-w-[113px]' : ''
                        }`}
                      >
                        <span>Categoria</span>
                        {renderSortIndicator('categoria')}
                      </button>
                    </th>

                    <th
                      className={`sticky top-0 z-10 border-b border-slate-300 bg-slate-200 px-1.5 py-2.5 text-center align-middle leading-tight whitespace-normal shadow-[inset_0_-1px_0_0_#cbd5e1] md:top-10 dark:border-slate-600 dark:bg-slate-700 dark:shadow-[inset_0_-1px_0_0_#475569] ${
                        tradingMode ? 'max-w-[110px] text-sm' : 'text-xs'
                      }`}
                    >
                      <span>Frequenza</span>
                    </th>

                    <th
                      aria-sort={getAriaSort('dataCarico')}
                      className={`sticky top-0 z-10 border-b border-slate-300 bg-slate-200 px-1.5 py-2.5 text-center align-middle leading-tight whitespace-normal shadow-[inset_0_-1px_0_0_#cbd5e1] md:top-10 dark:border-slate-600 dark:bg-slate-700 dark:shadow-[inset_0_-1px_0_0_#475569] ${
                        tradingMode ? 'max-w-[110px] text-sm' : 'text-xs'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => handleToggleSort('dataCarico')}
                        className={`inline-flex cursor-pointer items-center justify-center gap-0.5 whitespace-normal text-center leading-tight hover:text-slate-900 dark:hover:text-[#C4A55A] ${
                          tradingMode ? 'max-w-[98px]' : ''
                        }`}
                      >
                        <span>Data carico</span>
                        {renderSortIndicator('dataCarico')}
                      </button>
                    </th>

                    <th
                      aria-sort={getAriaSort('quantita')}
                      className={`sticky top-0 z-10 border-b border-slate-300 bg-slate-200 px-1.5 py-2.5 text-center align-middle leading-tight whitespace-normal shadow-[inset_0_-1px_0_0_#cbd5e1] md:top-10 dark:border-slate-600 dark:bg-slate-700 dark:shadow-[inset_0_-1px_0_0_#475569] ${
                        tradingMode ? 'max-w-[100px] text-sm' : 'text-xs'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => handleToggleSort('quantita')}
                        className={`inline-flex cursor-pointer items-center justify-center gap-0.5 whitespace-normal text-center leading-tight hover:text-slate-900 dark:hover:text-[#C4A55A] ${
                          tradingMode ? 'max-w-[88px]' : ''
                        }`}
                      >
                        <span>Quantità</span>
                        {renderSortIndicator('quantita')}
                      </button>
                    </th>

                    <TooltipHeaderCell
                      ariaSort={getAriaSort('prezzoCarico')}
                      tooltipContent={GLOSSARY_TOOLTIPS.PMC}
                      className={`sticky top-0 z-10 border-b border-slate-300 bg-slate-200 px-1.5 py-2.5 text-center align-middle leading-tight whitespace-normal shadow-[inset_0_-1px_0_0_#cbd5e1] md:top-10 dark:border-slate-600 dark:bg-slate-700 dark:shadow-[inset_0_-1px_0_0_#475569] ${
                        tradingMode ? 'max-w-[120px] text-sm' : 'text-xs'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => handleToggleSort('prezzoCarico')}
                        className={`inline-flex cursor-help items-center justify-center gap-0.5 whitespace-normal text-center leading-tight hover:text-slate-900 dark:hover:text-[#C4A55A] ${
                          tradingMode ? 'max-w-[108px]' : ''
                        }`}
                      >
                        <span>Prezzo Medio di Carico (€)</span>
                        {renderSortIndicator('prezzoCarico')}
                      </button>
                    </TooltipHeaderCell>

                    <th
                      aria-sort={getAriaSort('valoreCarico')}
                      className={`sticky top-0 z-10 border-b border-slate-300 bg-slate-200 px-1.5 py-2.5 text-center align-middle leading-tight whitespace-normal shadow-[inset_0_-1px_0_0_#cbd5e1] md:top-10 dark:border-slate-600 dark:bg-slate-700 dark:shadow-[inset_0_-1px_0_0_#475569] ${
                        tradingMode ? 'max-w-[115px] text-sm' : 'text-xs'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => handleToggleSort('valoreCarico')}
                        className={`inline-flex cursor-pointer items-center justify-center gap-0.5 whitespace-normal text-center leading-tight hover:text-slate-900 dark:hover:text-[#C4A55A] ${
                          tradingMode ? 'max-w-[103px]' : ''
                        }`}
                      >
                        <span>Investito (€)</span>
                        {renderSortIndicator('valoreCarico')}
                      </button>
                    </th>

                    <TooltipHeaderCell
                      ariaSort={getAriaSort('costoAnnuoPct')}
                      wide
                      tooltipContent={
                        <div className="space-y-2">
                          <p>{GLOSSARY_TOOLTIPS.TER}</p>
                          <div className="border-t border-slate-100 pt-1.5 dark:border-slate-700">
                            <p className="font-semibold text-slate-900 dark:text-slate-100">
                              Range consigliati per categoria
                            </p>
                            <ul className="mt-1 space-y-0.5 text-xs text-slate-600 dark:text-slate-300">
                              {FEE_SUGGESTIONS.map((item) => (
                                <li key={item.label}>
                                  • {item.label}: {item.range}
                                </li>
                              ))}
                            </ul>
                          </div>
                        </div>
                      }
                      className={`sticky top-0 z-10 border-b border-l-2 border-r-2 border-slate-300 bg-slate-200 px-1.5 py-2.5 text-center align-middle leading-tight whitespace-normal shadow-[inset_0_-1px_0_0_#cbd5e1] md:top-10 dark:border-slate-600 dark:bg-slate-700 dark:shadow-[inset_0_-1px_0_0_#475569] ${
                        tradingMode ? 'max-w-[105px] text-sm' : 'text-xs'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => handleToggleSort('costoAnnuoPct')}
                        className={`inline-flex cursor-help items-center justify-center gap-0.5 whitespace-normal text-center leading-tight hover:text-slate-900 dark:hover:text-[#C4A55A] ${
                          tradingMode ? 'max-w-[93px]' : ''
                        }`}
                      >
                        <span>Costo/TER (%)</span>
                        {renderSortIndicator('costoAnnuoPct')}
                      </button>
                    </TooltipHeaderCell>

                    <th
                      aria-sort={getAriaSort('prezzoAttuale')}
                      className={`sticky top-0 z-10 border-b border-slate-300 bg-slate-200 px-1.5 py-2.5 text-center align-middle leading-tight whitespace-normal shadow-[inset_0_-1px_0_0_#cbd5e1] md:top-10 dark:border-slate-600 dark:bg-slate-700 dark:shadow-[inset_0_-1px_0_0_#475569] ${
                        tradingMode ? 'max-w-[115px] text-sm' : 'text-xs'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => handleToggleSort('prezzoAttuale')}
                        className={`inline-flex cursor-pointer items-center justify-center gap-0.5 whitespace-normal text-center leading-tight hover:text-slate-900 dark:hover:text-[#C4A55A] ${
                          tradingMode ? 'max-w-[103px]' : ''
                        }`}
                      >
                        <span>Prezzo att. (€)</span>
                        {renderSortIndicator('prezzoAttuale')}
                      </button>
                    </th>

                    <th
                      aria-sort={getAriaSort('valoreAttuale')}
                      className={`sticky top-0 z-10 border-b border-slate-300 bg-slate-200 px-1.5 py-2.5 text-center align-middle leading-tight whitespace-normal shadow-[inset_0_-1px_0_0_#cbd5e1] md:top-10 dark:border-slate-600 dark:bg-slate-700 dark:shadow-[inset_0_-1px_0_0_#475569] ${
                        tradingMode ? 'max-w-[120px] text-sm' : 'text-xs'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => handleToggleSort('valoreAttuale')}
                        className={`inline-flex cursor-pointer items-center justify-center gap-0.5 whitespace-normal text-center leading-tight hover:text-slate-900 dark:hover:text-[#C4A55A] ${
                          tradingMode ? 'max-w-[108px]' : ''
                        }`}
                      >
                        <span>Valore att. (€)</span>
                        {renderSortIndicator('valoreAttuale')}
                      </button>
                    </th>

                    <TooltipHeaderCell
                      ariaSort={getAriaSort('plusMinusEuro')}
                      tooltipContent="Profitto o perdita in euro rispetto al prezzo di carico. Verde = guadagno, rosso = perdita."
                      className={`sticky top-0 z-10 border-b border-slate-300 bg-slate-200 px-1.5 py-2.5 text-center align-middle leading-tight whitespace-normal shadow-[inset_0_-1px_0_0_#cbd5e1] md:top-10 dark:border-slate-600 dark:bg-slate-700 dark:shadow-[inset_0_-1px_0_0_#475569] ${
                        tradingMode ? 'max-w-[140px] text-sm' : 'text-xs'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => handleToggleSort('plusMinusEuro')}
                        className={`inline-flex cursor-help items-center justify-center gap-0.5 whitespace-normal text-center leading-tight hover:text-slate-900 dark:hover:text-[#C4A55A] ${
                          tradingMode ? 'max-w-[128px]' : ''
                        }`}
                      >
                        <span>Profitto/Perdita (€)</span>
                        {renderSortIndicator('plusMinusEuro')}
                      </button>
                    </TooltipHeaderCell>

                    <th
                      className={`sticky top-0 z-10 border-b border-l-2 border-slate-300 bg-slate-200 px-1 py-2.5 text-center align-middle leading-tight whitespace-normal shadow-[inset_0_-1px_0_0_#cbd5e1] md:top-10 dark:border-slate-600 dark:bg-slate-700 dark:shadow-[inset_0_-1px_0_0_#475569] ${
                        tradingMode ? 'text-sm' : 'text-xs'
                      }`}
                    >
                      <span>Nota</span>
                    </th>

                    <th
                      className={`sticky top-0 z-10 border-b border-slate-300 bg-slate-200 px-1 py-2.5 text-center align-middle leading-tight whitespace-normal shadow-[inset_0_-1px_0_0_#cbd5e1] md:top-10 dark:border-slate-600 dark:bg-slate-700 dark:shadow-[inset_0_-1px_0_0_#475569] ${
                        tradingMode ? 'text-sm' : 'text-xs'
                      }`}
                    >
                      <span>Consiglio</span>
                    </th>

                    <th
                      className={`sticky top-0 z-10 w-[78px] border-0 bg-white p-0 md:top-10 dark:bg-slate-800 ${
                        tradingMode ? 'max-w-[84px]' : ''
                      }`}
                      aria-label="Azioni"
                    />
                  </tr>
                </thead>

                <tbody className="divide-y divide-slate-100 dark:divide-slate-700">
                  {displayedRows.length === 0 ? (
                    <tr>
                      <td colSpan={15} className="px-6 py-12 text-center">
                        {righe.length === 0 ? (
                          <div className="mx-auto max-w-md space-y-3">
                            <p className="text-sm font-medium text-slate-800 dark:text-slate-100">
                              Il portafoglio è vuoto
                            </p>
                            <p className="text-xs text-slate-500 dark:text-slate-400">
                              Aggiungi il primo strumento finanziario per iniziare l&apos;analisi.
                            </p>
                            <div className="pt-1">
                              <button
                                type="button"
                                onClick={handleAddRow}
                                className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-slate-800 dark:bg-[#C4A55A] dark:text-slate-900 dark:hover:bg-[#D4A574]"
                              >
                                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>Aggiungi primo strumento</span>
                              </button>
                            </div>
                          </div>
                        ) : (
                          <div className="mx-auto max-w-md space-y-2">
                            <p className="text-sm font-medium text-slate-800 dark:text-slate-100">
                              Nessuno strumento corrisponde ai filtri
                            </p>
                            <button
                              type="button"
                              onClick={() => {
                                setCategoryFilter('Tutti');
                                setSearchQuery('');
                              }}
                              className="cursor-pointer text-xs font-medium text-blue-700 underline-offset-2 hover:underline dark:text-[#C4A55A]"
                            >
                              Mostra tutti gli strumenti
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  ) : (
                    displayedRows.map((row) => {
                      const isinStatus = validateIsin(row.isin);
                      const duplicateInfo = duplicateInfoByRowId.get(row.id);
                      const clipClass = tradingMode
                        ? ''
                        : 'overflow-hidden text-ellipsis';
                      const spanClipClass = tradingMode
                        ? 'whitespace-nowrap'
                        : 'max-w-full overflow-hidden text-ellipsis whitespace-nowrap';
                      const cellPad = tradingMode
                        ? 'px-2 py-1.5'
                        : 'px-2 py-2 overflow-hidden text-ellipsis';
                      const numCellPad = tradingMode
                        ? 'px-2.5 py-1.5 whitespace-nowrap'
                        : 'px-2 py-2.5 overflow-hidden text-ellipsis';
                      const mainTextSize = tradingMode ? 'text-base' : 'text-sm';
                      const subTextSize = tradingMode ? 'text-sm' : 'text-xs';
                      const plEuroClass =
                        row.plusMinusEuro > 0.004
                          ? 'text-green-600 font-bold dark:text-green-400'
                          : row.plusMinusEuro < -0.004
                            ? 'text-red-600 font-semibold dark:text-red-400'
                            : 'text-gray-500 font-normal dark:text-slate-400';
                      const plPctClass =
                        row.plusMinusPct === null
                          ? 'text-gray-500 font-normal dark:text-slate-400'
                          : row.plusMinusPct > 0.004
                            ? 'text-green-600 font-bold dark:text-green-400'
                            : row.plusMinusPct < -0.004
                              ? 'text-red-600 font-semibold dark:text-red-400'
                              : 'text-gray-500 font-normal dark:text-slate-400';

                      return (
                        <React.Fragment key={row.id}>
                          <tr className="align-top transition-colors hover:bg-slate-50/70 dark:odd:bg-slate-800/50 dark:even:bg-slate-800 dark:hover:bg-slate-700/50">
                            <td className={tradingMode ? 'px-2 py-1.5' : 'px-2 py-2'}>
                              <input
                                type="text"
                                value={row.isin}
                                title={row.isin || 'ISIN'}
                                onChange={(e) =>
                                  handleUpdateRow(
                                    row.id,
                                    'isin',
                                    e.target.value.toUpperCase()
                                  )
                                }
                                placeholder="ISIN"
                                aria-label="Codice ISIN"
                                aria-invalid={isinStatus === 'invalid'}
                                className={`w-full whitespace-nowrap rounded-md border bg-white px-1.5 font-mono text-slate-900 placeholder:text-slate-400 focus:outline-none dark:bg-slate-700 dark:text-slate-100 dark:placeholder:text-slate-400 ${mainTextSize} ${
                                  tradingMode ? 'min-w-[156px] py-1' : 'py-1.5'
                                } ${
                                  isinStatus === 'invalid'
                                    ? 'border-red-500 ring-1 ring-red-500/20 focus:border-red-500 dark:border-red-500'
                                    : isinStatus === 'valid'
                                      ? 'border-green-400 ring-1 ring-green-400/25 focus:border-green-500 dark:border-green-500/60 dark:focus:border-green-400'
                                      : 'border-slate-200 focus:border-slate-900 dark:border-slate-600 dark:focus:border-[#C4A55A]'
                                }`}
                              />
                              {isinStatus === 'invalid' && (
                                <p className="mt-1 text-xs font-medium text-red-600 dark:text-red-400">
                                  ISIN non valido
                                </p>
                              )}
                              {isinStatus === 'valid' &&
                                duplicateInfo?.badgeLabel && (
                                  <div className="mt-1 flex items-center">
                                    <span
                                      title={
                                        duplicateInfo.badgeTooltip ?? undefined
                                      }
                                      className="inline-block max-w-full truncate rounded bg-yellow-100 px-1.5 py-0.5 text-xs font-medium text-yellow-800 dark:bg-amber-900/40 dark:text-amber-200"
                                    >
                                      {duplicateInfo.badgeLabel}
                                    </span>
                                  </div>
                                )}
                            </td>

                          <td className={cellPad}>
                            <EditableNameCell
                              value={row.nome}
                              compact={tradingMode}
                              onChange={(val) =>
                                handleUpdateRow(row.id, 'nome', val)
                              }
                            />
                          </td>

                          <td className={cellPad}>
                            <select
                              value={row.categoria}
                              onChange={(e) =>
                                handleUpdateRow(
                                  row.id,
                                  'categoria',
                                  e.target.value as AssetCategory
                                )
                              }
                              aria-label="Categoria strumento"
                              className={`w-full cursor-pointer rounded-md border border-slate-200 bg-white px-1.5 font-medium text-slate-800 focus:border-slate-900 focus:outline-none dark:border-slate-600 dark:bg-slate-700 dark:text-slate-100 dark:focus:border-[#C4A55A] ${clipClass} ${mainTextSize} ${
                                tradingMode ? 'min-w-[120px] py-1' : 'py-1.5'
                              }`}
                            >
                              {CATEGORIES.map((cat) => (
                                <option key={cat} value={cat}>
                                  {cat}
                                </option>
                              ))}
                            </select>
                          </td>

                          <td className={`${cellPad} text-center`}>
                            <select
                              value={sanitizeFrequenzaAcquisto(
                                row.frequenzaAcquisto
                              )}
                              onChange={(e) =>
                                handleUpdateRow(
                                  row.id,
                                  'frequenzaAcquisto',
                                  e.target.value as FrequenzaAcquisto
                                )
                              }
                              aria-label="Frequenza acquisto strumento"
                              className={`w-full cursor-pointer rounded-md border border-slate-200 bg-white px-1 text-center text-xs font-medium text-slate-700 focus:border-slate-900 focus:outline-none dark:border-slate-600 dark:bg-slate-700 dark:text-slate-100 dark:focus:border-[#C4A55A] ${clipClass} ${
                                tradingMode ? 'min-w-[96px] py-1' : 'py-1.5'
                              }`}
                            >
                              {FREQUENZA_ACQUISTO_OPTIONS.map((opt) => (
                                <option key={opt.value} value={opt.value}>
                                  {opt.label}
                                </option>
                              ))}
                            </select>
                          </td>

                          <td
                            className={`${cellPad} whitespace-nowrap text-center align-middle font-mono tabular-nums text-slate-600 dark:text-slate-400 ${mainTextSize}`}
                          >
                            {formatItalianDate(row.dataCarico) ?? '—'}
                          </td>

                          <td className={`${cellPad} text-right`}>
                            {row.hasMovimenti ? (
                              <div className="flex flex-col items-end gap-0.5 py-1">
                                <span
                                  className={`${spanClipClass} font-mono font-medium tabular-nums text-slate-700 dark:text-slate-200 ${mainTextSize}`}
                                >
                                  {row.quantita > 0
                                    ? formatItalianDecimal(row.quantita)
                                    : '—'}
                                </span>
                                <span className="rounded bg-slate-100 px-1.5 py-0.5 text-xs text-slate-500 dark:bg-slate-700 dark:text-slate-400">
                                  calcolato
                                </span>
                              </div>
                            ) : (
                              <NumericInput
                                value={row.quantita}
                                step="0.01"
                                onChange={(val) =>
                                  handleUpdateRow(row.id, 'quantita', val)
                                }
                                ariaLabel="Quantità"
                                className={`w-full rounded-md border border-slate-200 bg-white px-1.5 text-right font-mono tabular-nums text-slate-900 focus:border-slate-900 focus:outline-none dark:border-slate-600 dark:bg-slate-700 dark:text-slate-100 dark:focus:border-[#C4A55A] ${clipClass} ${mainTextSize} ${
                                  tradingMode ? 'min-w-[96px] py-1' : 'py-1.5'
                                }`}
                              />
                            )}
                          </td>

                          <td className={`${cellPad} text-right`}>
                            {row.hasMovimenti ? (
                              <div className="flex items-start justify-end gap-1 py-1">
                                <div className="flex min-w-0 flex-col items-end gap-0.5">
                                  <span
                                    className={`${spanClipClass} font-mono font-medium tabular-nums text-slate-700 dark:text-slate-200 ${mainTextSize}`}
                                  >
                                    {row.quantita > 0
                                      ? formatEuro(row.prezzoCarico)
                                      : '—'}
                                  </span>
                                  <span className="rounded bg-slate-100 px-1.5 py-0.5 text-xs text-slate-500 dark:bg-slate-700 dark:text-slate-400">
                                    calcolato
                                  </span>
                                </div>
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleOpenMovementsModal(row.id)
                                  }
                                  aria-label={`Apri movimenti di ${getRowDisplayLabel(row)}`}
                                  title="Vedi movimenti"
                                  className="inline-flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-md border border-slate-200 bg-slate-50 text-sm transition-colors hover:border-slate-300 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-blue-600 dark:border-slate-600 dark:bg-slate-700 dark:hover:border-slate-500 dark:hover:bg-slate-600"
                                >
                                  <span aria-hidden="true">📋</span>
                                </button>
                              </div>
                            ) : (
                              <NumericInput
                                value={row.prezzoCarico}
                                step="0.01"
                                onChange={(val) =>
                                  handleUpdateRow(row.id, 'prezzoCarico', val)
                                }
                                ariaLabel="Prezzo medio di carico in euro"
                                className={`w-full rounded-md border border-slate-200 bg-white px-2 text-right font-mono tabular-nums text-slate-900 focus:border-slate-900 focus:outline-none dark:border-slate-600 dark:bg-slate-700 dark:text-slate-100 dark:focus:border-[#C4A55A] ${clipClass} ${mainTextSize} ${
                                  tradingMode ? 'min-w-[108px] py-1' : 'py-1.5'
                                }`}
                              />
                            )}
                          </td>

                          <td
                            className={`${numCellPad} text-right font-mono font-normal tabular-nums text-slate-700 dark:text-slate-300 ${mainTextSize}`}
                          >
                            <span className={`block ${spanClipClass}`}>
                              {formatEuro(row.valoreCarico)}
                            </span>
                          </td>

                          <td
                            className={`${numCellPad} border-l-2 border-r-2 border-slate-200 bg-slate-50 text-right dark:border-slate-700 dark:bg-slate-900/40`}
                          >
                            <NumericInput
                              value={row.costoAnnuoPct}
                              step="0.01"
                              onChange={(val) =>
                                handleUpdateRow(row.id, 'costoAnnuoPct', val)
                              }
                              ariaLabel="Percentuale costo annuo"
                              suffix="%"
                              className={`w-full rounded-md border border-slate-200 bg-white pl-1.5 pr-5 text-right font-mono font-medium tabular-nums text-slate-900 focus:border-slate-900 focus:outline-none dark:border-slate-600 dark:bg-slate-700 dark:text-slate-100 dark:focus:border-[#C4A55A] ${clipClass} ${mainTextSize} ${
                                tradingMode ? 'min-w-[96px] py-1' : 'py-1.5'
                              }`}
                            />
                            <div
                              className={`mt-0.5 text-right font-mono font-medium tabular-nums text-slate-500 dark:text-slate-400 ${spanClipClass} ${subTextSize}`}
                            >
                              {formatEuro(row.costoAnnuoStimato)}
                            </div>
                            {row.terDaCompletare && (
                              <div className="mt-1 text-right">
                                <span
                                  title="TER lasciato vuoto durante l'importazione (impostato a 0%). Inserisci il TER effettivo dello strumento."
                                  className="inline-block max-w-full truncate rounded border border-amber-200 bg-amber-100 px-1 py-0.5 text-[10px] font-medium text-amber-900 dark:border-amber-500/40 dark:bg-amber-900/40 dark:text-amber-200"
                                >
                                  TER da completare
                                </span>
                              </div>
                            )}
                          </td>

                          <td className={`${cellPad} text-right`}>
                            <NumericInput
                              value={row.prezzoAttuale}
                              step="0.01"
                              onChange={(val) =>
                                handleUpdateRow(row.id, 'prezzoAttuale', val)
                              }
                              ariaLabel="Prezzo attuale in euro"
                              className={`w-full rounded-md border border-slate-200 bg-white px-2 text-right font-mono tabular-nums text-slate-900 focus:border-slate-900 focus:outline-none dark:border-slate-600 dark:bg-slate-700 dark:text-slate-100 dark:focus:border-[#C4A55A] ${clipClass} ${mainTextSize} ${
                                tradingMode ? 'min-w-[108px] py-1' : 'py-1.5'
                              }`}
                            />
                          </td>

                          <td
                            className={`${numCellPad} text-right font-mono tabular-nums`}
                          >
                            <div className="flex flex-col items-end leading-tight">
                              <span
                                className={`${spanClipClass} font-semibold text-slate-900 dark:text-slate-100 ${mainTextSize}`}
                              >
                                {formatEuro(row.valoreAttuale)}
                              </span>
                              <span
                                className={`mt-0.5 ${spanClipClass} ${subTextSize} ${
                                  row.plusMinusPct === null
                                    ? 'text-slate-400 dark:text-slate-500'
                                    : row.plusMinusPct > 0.004
                                      ? 'font-medium text-green-600 dark:text-green-400'
                                      : row.plusMinusPct < -0.004
                                        ? 'font-medium text-red-600 dark:text-red-400'
                                        : 'text-slate-500 dark:text-slate-400'
                                }`}
                              >
                                {row.plusMinusPct === null
                                  ? '—'
                                  : Math.abs(row.plusMinusPct) <= 0.004
                                    ? '0,00%'
                                    : formatPercent(row.plusMinusPct, true)}
                              </span>
                            </div>
                          </td>

                          <td
                            className={`${numCellPad} text-right font-mono tabular-nums`}
                          >
                            <div className="flex flex-col items-end leading-tight">
                              <span
                                className={`${spanClipClass} ${mainTextSize} ${plEuroClass}`}
                              >
                                {formatSignedEuro(row.plusMinusEuro)}
                              </span>
                              <span
                                className={`mt-0.5 ${spanClipClass} ${subTextSize} ${plPctClass}`}
                              >
                                {row.plusMinusPct === null
                                  ? '—'
                                  : Math.abs(row.plusMinusPct) <= 0.004
                                    ? '0,00%'
                                    : formatPercent(row.plusMinusPct, true)}
                              </span>
                            </div>
                          </td>

                          <td className="border-l-2 border-slate-200 px-1 py-1.5 text-center dark:border-slate-700">
                            <button
                              type="button"
                              onClick={() =>
                                setNoteModalState({
                                  scope: 'row',
                                  rowId: row.id,
                                  field: 'nota',
                                  targetLabel: getRowDisplayLabel(row),
                                  initialValue: row.nota ?? '',
                                })
                              }
                              aria-label={
                                (row.nota ?? '').trim()
                                  ? `Modifica nota di ${getRowDisplayLabel(row)}`
                                  : `Aggiungi nota a ${getRowDisplayLabel(row)}`
                              }
                              title={
                                (row.nota ?? '').trim()
                                  ? (row.nota ?? '').trim()
                                  : 'Aggiungi nota'
                              }
                              className={`inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-md border transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-blue-600 dark:focus-visible:outline-[#C4A55A] ${
                                (row.nota ?? '').trim()
                                  ? 'border-blue-400 bg-blue-100 text-blue-700 hover:border-blue-600 hover:text-blue-600 dark:border-[#C4A55A] dark:bg-[#C4A55A]/20 dark:text-[#C4A55A] dark:hover:border-[#D4A574] dark:hover:text-[#D4A574]'
                                  : 'border-slate-400 bg-white text-slate-500 hover:border-blue-600 hover:text-blue-600 dark:border-slate-500 dark:bg-slate-800 dark:text-slate-300 dark:hover:border-[#C4A55A] dark:hover:text-[#C4A55A]'
                              }`}
                            >
                              <MessageSquare size={18} aria-hidden="true" />
                            </button>
                          </td>

                          <td className="px-1 py-1.5 text-center">
                            <button
                              type="button"
                              onClick={() =>
                                setNoteModalState({
                                  scope: 'row',
                                  rowId: row.id,
                                  field: 'consiglio',
                                  targetLabel: getRowDisplayLabel(row),
                                  initialValue: row.consiglio ?? '',
                                })
                              }
                              aria-label={
                                (row.consiglio ?? '').trim()
                                  ? `Modifica consiglio di ${getRowDisplayLabel(row)}`
                                  : `Aggiungi consiglio a ${getRowDisplayLabel(row)}`
                              }
                              title={
                                (row.consiglio ?? '').trim()
                                  ? (row.consiglio ?? '').trim()
                                  : 'Aggiungi consiglio'
                              }
                              className={`inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-md border transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-blue-600 dark:focus-visible:outline-[#C4A55A] ${
                                (row.consiglio ?? '').trim()
                                  ? 'border-amber-400 bg-amber-100 text-amber-700 hover:border-blue-600 hover:text-blue-600 dark:border-[#C4A55A] dark:bg-[#C4A55A]/20 dark:text-[#C4A55A] dark:hover:border-[#D4A574] dark:hover:text-[#D4A574]'
                                  : 'border-slate-400 bg-white text-slate-500 hover:border-blue-600 hover:text-blue-600 dark:border-slate-500 dark:bg-slate-800 dark:text-slate-300 dark:hover:border-[#C4A55A] dark:hover:text-[#C4A55A]'
                              }`}
                            >
                              <Lightbulb size={18} aria-hidden="true" />
                            </button>
                          </td>

                          <td
                            className={`${tradingMode ? 'px-1.5 py-1' : 'overflow-hidden px-1 py-1'} border-t border-b border-l-2 border-t-slate-200 border-b-slate-200 border-l-slate-300 bg-slate-200 text-center dark:border-t-slate-700 dark:border-b-slate-700 dark:border-l-slate-600 dark:bg-slate-700`}
                          >
                            <div className="inline-flex items-center justify-center gap-1">
                              {!row.hasMovimenti && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleOpenMovementsModal(row.id)
                                  }
                                  aria-label={`Gestisci movimenti di ${getRowDisplayLabel(row)}`}
                                  title="Registra acquisto / movimenti"
                                  className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-md border border-slate-400 bg-white text-slate-500 transition-colors duration-150 hover:border-blue-500 hover:bg-blue-50 hover:text-blue-600 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-blue-600 dark:border-slate-500 dark:bg-slate-800 dark:text-slate-300 dark:hover:border-[#C4A55A] dark:hover:bg-[#C4A55A]/15 dark:hover:text-[#C4A55A] dark:focus-visible:outline-[#C4A55A]"
                                >
                                  <Plus size={18} aria-hidden="true" />
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => handleRemoveRow(row.id)}
                                aria-label={`Rimuovi ${row.nome || row.isin || 'strumento'}`}
                                title="Rimuovi riga"
                                className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-md border border-slate-400 bg-white text-slate-500 transition-colors duration-150 hover:border-red-500 hover:bg-red-50 hover:text-red-600 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-red-600 dark:border-slate-500 dark:bg-slate-800 dark:text-slate-300 dark:hover:border-red-400 dark:hover:bg-red-950/50 dark:hover:text-red-400 dark:focus-visible:outline-red-400"
                              >
                                <Trash2 size={18} aria-hidden="true" />
                              </button>
                            </div>
                          </td>
                        </tr>
                        {isinStatus === 'valid' &&
                          duplicateInfo?.bannerTarget && (
                            <tr className="!border-t-0 bg-yellow-50/30 dark:bg-amber-950/30">
                              <td colSpan={15} className="px-2.5 pb-2.5 pt-0">
                                <div
                                  role="alert"
                                  className="mt-1 flex max-w-2xl flex-wrap items-center justify-between gap-2 rounded border border-yellow-300 bg-yellow-50 p-2 text-xs text-yellow-800 dark:border-amber-500/40 dark:bg-amber-950/50 dark:text-amber-200"
                                >
                                  <div className="flex items-start gap-1.5">
                                    <span
                                      aria-hidden="true"
                                      className="shrink-0"
                                    >
                                      ⚠️
                                    </span>
                                    <span>
                                      ISIN già presente nella riga{' '}
                                      <strong className="font-semibold">
                                        {duplicateInfo.bannerTarget.rowNumber}
                                      </strong>{' '}
                                      ({duplicateInfo.bannerTarget.nome}). Cosa
                                      vuoi fare?
                                    </span>
                                  </div>
                                  <div className="flex flex-wrap items-center gap-1.5">
                                    <button
                                      type="button"
                                      onClick={() =>
                                        handleAddMovementToExistingFromDuplicate(
                                          row.id,
                                          duplicateInfo.bannerTarget!.id
                                        )
                                      }
                                      className="cursor-pointer rounded bg-blue-600 px-2.5 py-1 text-xs font-medium text-white transition-all duration-150 hover:bg-blue-700 hover:shadow-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:bg-[#C4A55A] dark:text-slate-900 dark:hover:bg-[#D4A574]"
                                    >
                                      Aggiungi movimento alla riga esistente
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        handleKeepSeparateDuplicateRow(
                                          row.id,
                                          duplicateInfo.normalizedIsin
                                        )
                                      }
                                      className="cursor-pointer rounded px-2.5 py-1 text-xs font-medium text-yellow-900 transition-all duration-150 hover:bg-yellow-200/70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-yellow-700 dark:text-amber-200 dark:hover:bg-amber-900/50"
                                    >
                                      Crea riga separata
                                    </button>
                                  </div>
                                </div>
                              </td>
                            </tr>
                          )}
                      </React.Fragment>
                      );
                    })
                  )}
                </tbody>

                {righe.length > 0 && (
                  <tfoot className="sticky bottom-0 z-10">
                    <tr
                      className={tradingMode ? 'text-base' : 'text-sm'}
                    >
                      <td
                        colSpan={7}
                        className={`sticky bottom-0 z-10 border-t-2 border-slate-300 bg-slate-200 shadow-[inset_0_2px_0_0_#cbd5e1] dark:border-slate-600 dark:bg-slate-700 dark:shadow-[inset_0_2px_0_0_#475569] ${
                          tradingMode
                            ? 'px-2.5 py-2 whitespace-nowrap'
                            : 'px-2 py-2.5 overflow-hidden text-ellipsis'
                        } font-semibold text-slate-700 dark:text-slate-100`}
                      >
                        {totalRowLabel}
                      </td>
                      <td
                        className={`sticky bottom-0 z-10 border-t-2 border-slate-300 bg-slate-200 shadow-[inset_0_2px_0_0_#cbd5e1] dark:border-slate-600 dark:bg-slate-700 dark:shadow-[inset_0_2px_0_0_#475569] ${
                          tradingMode
                            ? 'px-2.5 py-2 whitespace-nowrap'
                            : 'px-2 py-2.5 overflow-hidden text-ellipsis'
                        } text-right font-mono font-semibold tabular-nums text-slate-700 dark:text-slate-100`}
                      >
                        <span
                          className={`block whitespace-nowrap ${
                            tradingMode ? '' : 'overflow-hidden text-ellipsis'
                          }`}
                        >
                          {formatEuro(filteredTableSummary.valoreCaricoTotale)}
                        </span>
                      </td>
                      <td
                        className={`sticky bottom-0 z-10 border-t-2 border-l-2 border-r-2 border-t-slate-300 border-l-slate-300 border-r-slate-300 bg-slate-200 shadow-[inset_0_2px_0_0_#cbd5e1] dark:border-t-slate-600 dark:border-l-slate-600 dark:border-r-slate-600 dark:bg-slate-700 dark:shadow-[inset_0_2px_0_0_#475569] ${
                          tradingMode
                            ? 'px-2.5 py-2 whitespace-nowrap'
                            : 'px-2 py-2.5 overflow-hidden text-ellipsis'
                        } text-right font-mono tabular-nums`}
                      >
                        <div className="flex flex-col items-end leading-tight">
                          <span
                            className={`whitespace-nowrap font-medium text-slate-700 dark:text-slate-100 ${
                              tradingMode
                                ? ''
                                : 'max-w-full overflow-hidden text-ellipsis'
                            }`}
                          >
                            {formatPercent(
                              filteredTableSummary.costoAnnuoTotalePct
                            )}
                          </span>
                          <span
                            className={`mt-0.5 whitespace-nowrap font-medium text-slate-500 dark:text-slate-400 ${
                              tradingMode
                                ? 'text-sm'
                                : 'max-w-full overflow-hidden text-ellipsis text-xs'
                            }`}
                          >
                            {formatEuro(
                              filteredTableSummary.costoAnnuoTotaleEuro
                            )}
                          </span>
                        </div>
                      </td>
                      <td
                        className={`sticky bottom-0 z-10 border-t-2 border-slate-300 bg-slate-200 shadow-[inset_0_2px_0_0_#cbd5e1] dark:border-slate-600 dark:bg-slate-700 dark:shadow-[inset_0_2px_0_0_#475569] ${
                          tradingMode ? 'px-2 py-2' : 'px-2 py-2.5'
                        }`}
                      />
                      <td
                        className={`sticky bottom-0 z-10 border-t-2 border-slate-300 bg-slate-200 shadow-[inset_0_2px_0_0_#cbd5e1] dark:border-slate-600 dark:bg-slate-700 dark:shadow-[inset_0_2px_0_0_#475569] ${
                          tradingMode
                            ? 'px-2.5 py-2 whitespace-nowrap'
                            : 'px-2 py-2.5 overflow-hidden text-ellipsis'
                        } text-right font-mono tabular-nums`}
                      >
                        <div className="flex flex-col items-end leading-tight">
                          <span
                            className={`whitespace-nowrap font-semibold text-slate-900 dark:text-slate-100 ${
                              tradingMode
                                ? ''
                                : 'max-w-full overflow-hidden text-ellipsis'
                            }`}
                          >
                            {formatEuro(filteredTableSummary.valoreTotale)}
                          </span>
                          <span
                            className={`mt-0.5 whitespace-nowrap ${
                              tradingMode
                                ? 'text-sm'
                                : 'max-w-full overflow-hidden text-ellipsis text-xs'
                            } ${
                              filteredTableSummary.plusMinusPct === null
                                ? 'text-slate-400 dark:text-slate-500'
                                : filteredTableSummary.plusMinusPct > 0.004
                                  ? 'font-medium text-green-600 dark:text-green-400'
                                  : filteredTableSummary.plusMinusPct < -0.004
                                    ? 'font-medium text-red-600 dark:text-red-400'
                                    : 'text-slate-500 dark:text-slate-400'
                            }`}
                          >
                            {displayedRows.length === 0
                              ? '0,00%'
                              : filteredTableSummary.plusMinusPct === null
                                ? '—'
                                : Math.abs(
                                      filteredTableSummary.plusMinusPct
                                    ) <= 0.004
                                  ? '0,00%'
                                  : formatPercent(
                                      filteredTableSummary.plusMinusPct,
                                      true
                                    )}
                          </span>
                        </div>
                      </td>
                      <td
                        className={`sticky bottom-0 z-10 border-t-2 border-slate-300 bg-slate-200 shadow-[inset_0_2px_0_0_#cbd5e1] dark:border-slate-600 dark:bg-slate-700 dark:shadow-[inset_0_2px_0_0_#475569] ${
                          tradingMode
                            ? 'px-2.5 py-2 whitespace-nowrap'
                            : 'px-2 py-2.5 overflow-hidden text-ellipsis'
                        } text-right font-mono tabular-nums`}
                      >
                        <div className="flex flex-col items-end leading-tight">
                          <span
                            className={`whitespace-nowrap ${
                              tradingMode
                                ? ''
                                : 'max-w-full overflow-hidden text-ellipsis'
                            } ${
                              filteredTableSummary.totalPlusMinusEuro > 0.004
                                ? 'text-green-600 font-bold dark:text-green-400'
                                : filteredTableSummary.totalPlusMinusEuro <
                                    -0.004
                                  ? 'text-red-600 font-semibold dark:text-red-400'
                                  : 'text-gray-500 font-normal dark:text-slate-400'
                            }`}
                          >
                            {formatSignedEuro(
                              filteredTableSummary.totalPlusMinusEuro
                            )}
                          </span>
                          <span
                            className={`mt-0.5 whitespace-nowrap ${
                              tradingMode
                                ? 'text-sm'
                                : 'max-w-full overflow-hidden text-ellipsis text-xs'
                            } ${
                              filteredTableSummary.plusMinusPct === null
                                ? 'text-gray-500 font-normal dark:text-slate-400'
                                : filteredTableSummary.plusMinusPct > 0.004
                                  ? 'text-green-600 font-bold dark:text-green-400'
                                  : filteredTableSummary.plusMinusPct < -0.004
                                    ? 'text-red-600 font-semibold dark:text-red-400'
                                    : 'text-gray-500 font-normal dark:text-slate-400'
                            }`}
                          >
                            {displayedRows.length === 0
                              ? '0,00%'
                              : filteredTableSummary.plusMinusPct === null
                                ? '—'
                                : Math.abs(
                                      filteredTableSummary.plusMinusPct
                                    ) <= 0.004
                                  ? '0,00%'
                                  : formatPercent(
                                      filteredTableSummary.plusMinusPct,
                                      true
                                    )}
                          </span>
                        </div>
                      </td>
                      <td
                        className="sticky bottom-0 z-10 border-t-2 border-l-2 border-slate-300 bg-slate-200 shadow-[inset_0_2px_0_0_#cbd5e1] dark:border-slate-600 dark:bg-slate-700 dark:shadow-[inset_0_2px_0_0_#475569]"
                        aria-hidden="true"
                      />
                      <td
                        className="sticky bottom-0 z-10 border-t-2 border-slate-300 bg-slate-200 shadow-[inset_0_2px_0_0_#cbd5e1] dark:border-slate-600 dark:bg-slate-700 dark:shadow-[inset_0_2px_0_0_#475569]"
                        aria-hidden="true"
                      />
                      <td
                        className="sticky bottom-0 z-10 w-[78px] border-0 bg-white p-0 dark:bg-slate-800"
                        aria-hidden="true"
                      />
                    </tr>
                  </tfoot>
                )}
              </table>
            </div>
          </div>
        </section>
        )}

        {/* Vista 5: Confronto SGR (Confronto con 4 riferimenti di mercato) */}
        {activeTab === 'confronto-sgr' && (
          <ConfrontoSgrView
            portfolioName={activePortfolio.name}
            portfolioOwner={activePortfolio.owner}
            rows={enrichedRows.map((row) => ({
              categoria: row.categoria,
              valoreAttuale: row.valoreAttuale,
              costoAnnuoPct: row.costoAnnuoPct,
            }))}
            rendimentoPortafoglioPct={rendimentoPortafoglioPct}
            tradingMode={tradingMode}
            formatEuro={formatEuro}
            formatPercent={formatPercent}
          />
        )}

        {/* Vista 6: Avvisi automatici del portafoglio */}
        {activeTab === 'avvisi' && (
          <AlertsView
            portfolioId={activePortfolio.id}
            portfolioName={activePortfolio.name}
            portfolioOwner={activePortfolio.owner}
            portfolioCreatedAt={activePortfolio.createdAt}
            alerts={activePortfolioAlerts}
            rows={enrichedRows.map((row) => ({
              id: row.id,
              nome: row.nome,
              isin: row.isin,
              categoria: row.categoria,
              valoreAttuale: row.valoreAttuale,
              prezzoAttuale: row.prezzoAttuale,
              frequenzaAcquisto: row.frequenzaAcquisto,
            }))}
            targetAllocation={targetAllocation}
            sogliaScostamento={sogliaScostamento}
            liquiditaResidua={liquiditaResidua}
            liquiditaResiduaMese={liquiditaResiduaMese}
            consideraQuoteIntere={consideraQuoteIntere}
            tradingMode={tradingMode}
            consiglioPortafoglio={consiglioPortafoglio}
            consigliPosizioni={enrichedRows
              .filter((row) => (row.consiglio ?? '').trim() !== '')
              .map((row) => ({
                id: row.id,
                label: getRowDisplayLabel(row),
                consiglio: (row.consiglio ?? '').trim(),
              }))}
            onGoToPortfolio={() => handleNavigateTab('dettaglio')}
            onOpenTargetModal={() => setTargetModalOpen(true)}
            onToggleConsideraQuoteIntere={(nextVal) =>
              setConsideraQuoteIntere(nextVal)
            }
            onUpdateLiquiditaResidua={(nextResiduo, mese) => {
              setLiquiditaResidua(sanitizeLiquiditaResidua(nextResiduo));
              setLiquiditaResiduaMese(mese);
            }}
          />
        )}

        {/* Vista 7: Storico portafoglio */}
        {activeTab === 'storico' && (
          <StoricoView
            portfolioName={activePortfolio.name}
            portfolioOwner={activePortfolio.owner}
            snapshots={storicoSnapshots}
            tradingMode={tradingMode}
            onSaveSnapshotNow={handleSaveSnapshotNow}
            onDeleteManualSnapshots={handleDeleteManualSnapshots}
            onDeleteAllSnapshots={handleDeleteAllSnapshots}
            formatEuro={formatEuro}
            formatSignedEuro={formatSignedEuro}
            formatPercent={formatPercent}
          />
        )}

            {/* Nota metodologica statica */}
            <footer
              aria-label="Nota metodologica"
              className={
                tradingMode && activeTab === 'dettaglio'
                  ? 'shrink-0 py-1.5 text-center text-xs text-slate-400 dark:text-slate-500'
                  : activeTab === 'dettaglio'
                    ? 'py-3 text-center text-xs text-slate-400 md:shrink-0 md:py-1.5 dark:text-slate-500'
                    : 'py-4 text-center text-xs text-slate-400 dark:text-slate-500'
              }
            >
              <p>
                Questa app non fornisce consulenza finanziaria. I dati sono inseriti manualmente dall&apos;utente e servono solo per una analisi personale. I costi e i rendimenti sono stime inserite dall&apos;utente.
              </p>
            </footer>
          </>
        )}
        </div>
      </AppShell>

      {/* Floating Save Toast Notification (normal & Trading Mode) */}
      <SaveToast visible={saveIndicator} />

      {/* Note / Consiglio Modal (per posizione o per portafoglio) */}
      {noteModalState && (
        <NoteConsiglioModal
          isOpen={true}
          kind={noteModalState.field}
          targetLabel={noteModalState.targetLabel}
          initialValue={noteModalState.initialValue}
          onCancel={() => setNoteModalState(null)}
          onSave={(nextValue) => {
            if (noteModalState.scope === 'row') {
              setRighe((prev) =>
                prev.map((row) =>
                  row.id === noteModalState.rowId
                    ? {
                        ...row,
                        ...(noteModalState.field === 'nota'
                          ? { nota: nextValue }
                          : { consiglio: nextValue }),
                      }
                    : row
                )
              );
            } else {
              if (noteModalState.portfolioId === activePortfolioId) {
                if (noteModalState.field === 'nota') {
                  setNotaPortafoglio(nextValue);
                } else {
                  setConsiglioPortafoglio(nextValue);
                }
              } else {
                const stored = loadPortfolioData(noteModalState.portfolioId);
                savePortfolioData(noteModalState.portfolioId, {
                  ...stored,
                  ...(noteModalState.field === 'nota'
                    ? { notaPortafoglio: nextValue }
                    : { consiglioPortafoglio: nextValue }),
                });
                setPortfolioNotesRevision((prev) => prev + 1);
                triggerSaveToast();
              }
            }
            setNoteModalState(null);
          }}
        />
      )}

      {/* Create / Rename Portfolio Modal */}
      {portfolioFormModal && (
        <PortfolioFormModal
          mode={portfolioFormModal.mode}
          initialMeta={
            portfolioFormModal.mode === 'rename'
              ? portfolioFormModal.meta
              : undefined
          }
          onCancel={() => setPortfolioFormModal(null)}
          onSubmit={handlePortfolioFormSubmit}
        />
      )}

      {/* Insert Instrument Choice / Manual Entry Modal */}
      {insertModalMode && (
        <InsertInstrumentModal
          mode={insertModalMode}
          validateIsin={validateIsin}
          onSelectManual={() => setInsertModalMode('manual')}
          onSelectImport={() => {
            setInsertModalMode(null);
            setExcelImportModalOpen(true);
          }}
          onBackToChoice={() => setInsertModalMode('choice')}
          onSubmitManual={handleCreateManualInstrument}
          onCancel={() => setInsertModalMode(null)}
        />
      )}

      {/* Import Positions from Excel/CSV Modal */}
      {excelImportModalOpen && (
        <ExcelImportModal
          existingRows={enrichedRows.map((row) => ({
            id: row.id,
            isin: row.isin,
            nome: row.nome,
            quantita: row.quantita,
            pmc: row.prezzoCarico,
            investitoTotale: row.valoreCarico,
            prezzoAttuale: row.prezzoAttuale,
            costoAnnuoPct: row.costoAnnuoPct,
            movimentiCount: row.movimenti.length,
          }))}
          validateIsin={validateIsin}
          formatEuro={formatEuro}
          formatItalianDecimal={formatItalianDecimal}
          onCancel={() => setExcelImportModalOpen(false)}
          onConfirmImport={handleConfirmExcelImport}
        />
      )}

      {/* Update Prices Modal */}
      {updatePricesModalOpen && (
        <UpdatePricesModal
          existingRows={enrichedRows.map((row) => ({
            id: row.id,
            isin: row.isin,
            nome: row.nome,
            categoria: row.categoria,
            prezzoAttuale: row.prezzoAttuale,
          }))}
          formatEuro={formatEuro}
          formatItalianDecimal={formatItalianDecimal}
          onCancel={() => setUpdatePricesModalOpen(false)}
          onConfirmUpdate={handleConfirmPriceUpdate}
        />
      )}

      {/* Target Allocation Modal */}
      {targetModalOpen && activePortfolio && (
        <TargetAllocationModal
          portfolioName={activePortfolio.name}
          rows={enrichedRows.map((row) => ({
            id: row.id,
            nome: row.nome,
            isin: row.isin,
            categoria: row.categoria,
            valoreAttuale: row.valoreAttuale,
          }))}
          initialTargets={targetAllocation}
          initialSoglia={sogliaScostamento}
          onCancel={() => setTargetModalOpen(false)}
          onSave={(nextTargets, nextSoglia) => {
            setTargetAllocation(nextTargets);
            setSogliaScostamento(sanitizeSogliaScostamento(nextSoglia));
            setTargetModalOpen(false);
            triggerSaveToast();
          }}
        />
      )}

      {/* Movements Drill-Down Modal */}
      {activeMovementsRow && (
        <MovementsModal
          row={activeMovementsRow}
          onClose={handleCloseMovementsModal}
          onAddClick={() => {
            setEditingMovement(null);
            setAddMovementFormVersion((prev) => prev + 1);
            setAddMovementModalOpen(true);
          }}
          onRequestEditMovement={(movimento) => {
            setEditingMovement(movimento);
            setAddMovementFormVersion((prev) => prev + 1);
            setAddMovementModalOpen(true);
          }}
          onRequestDeleteMovement={(movimento) =>
            setConfirmModal({
              type: 'deleteMovement',
              rowId: activeMovementsRow.id,
              movimento,
            })
          }
        />
      )}

      {/* Add / Edit Purchase Movement Modal */}
      {activeMovementsRow && addMovementModalOpen && (
        <AddMovementModal
          key={`${activeMovementsRow.id}-${editingMovement?.id ?? 'new'}-${addMovementFormVersion}`}
          row={activeMovementsRow}
          mode={editingMovement ? 'edit' : 'create'}
          initialValues={editingMovement ?? undefined}
          onCancel={() => {
            setAddMovementModalOpen(false);
            setEditingMovement(null);
          }}
          onSubmit={
            editingMovement
              ? handleUpdateExistingMovement
              : handleSubmitNewMovement
          }
        />
      )}

      {/* Manual Data Conversion Sub-Modal */}
      {manualConversionModal && activeMovementsRow && (
        <ManualConversionModal
          manualQuantita={activeMovementsRow.quantita}
          manualPmc={activeMovementsRow.prezzoCarico}
          onCancel={() => setManualConversionModal(null)}
          onConfirmConvert={handleConfirmConvertToMovement}
          onConfirmDiscard={handleConfirmDiscardManual}
        />
      )}

      {/* Backup Restore Confirmation Modal */}
      {backupRestoreConfirm && (
        <ConfirmModal
          title="Ripristinare il backup?"
          description={`Ripristinare il backup del ${backupRestoreConfirm.dateLabel}? I dati attuali andranno persi.`}
          confirmLabel="Ripristina"
          destructive={true}
          onCancel={() => setBackupRestoreConfirm(null)}
          onConfirm={handleConfirmBackupRestore}
        />
      )}

      {/* Double-Confirmation Reset All Data Modal */}
      {backupResetConfirmOpen && (
        <ResetAllConfirmModal
          onCancel={() => setBackupResetConfirmOpen(false)}
          onConfirm={handleConfirmResetAllData}
        />
      )}

      {/* Internal Confirmation Modal (A1, A6, B5, Delete Portfolio, Delete Movement) */}
      {modalConfig && (
        <ConfirmModal
          title={modalConfig.title}
          description={modalConfig.description}
          confirmLabel={modalConfig.confirmLabel}
          destructive={modalConfig.destructive}
          onCancel={() => setConfirmModal(null)}
          onConfirm={handleConfirmModalAction}
        />
      )}
    </TooltipOverlayContext.Provider>
  );
}
