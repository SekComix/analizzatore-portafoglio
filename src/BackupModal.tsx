import React, { useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  HardDrive,
  RotateCcw,
  Trash2,
  Upload,
  X,
} from 'lucide-react';

export const BACKUP_META_KEY = 'backup_meta';

export interface BackupMeta {
  ultimoBackup: string;
  dataDati: string;
  numeroBackup: number;
}

function parseBackupDate(input: string | number): Date | null {
  if (typeof input === 'string') {
    const trimmed = input.trim();
    const dateOnlyMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
    if (dateOnlyMatch) {
      const year = Number(dateOnlyMatch[1]);
      const month = Number(dateOnlyMatch[2]);
      const day = Number(dateOnlyMatch[3]);
      const localDate = new Date(year, month - 1, day, 12, 0, 0);
      return Number.isNaN(localDate.getTime()) ? null : localDate;
    }
    const parsed = new Date(trimmed);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  }
  const parsed = new Date(input);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

export function loadBackupMeta(): BackupMeta | null {
  try {
    const raw = window.localStorage.getItem(BACKUP_META_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return null;
    }
    const obj = parsed as Record<string, unknown>;
    if (
      typeof obj.ultimoBackup !== 'string' ||
      !parseBackupDate(obj.ultimoBackup)
    ) {
      return null;
    }
    const dataDati =
      typeof obj.dataDati === 'string' && parseBackupDate(obj.dataDati)
        ? obj.dataDati
        : obj.ultimoBackup;
    const numeroBackup =
      typeof obj.numeroBackup === 'number' &&
      Number.isFinite(obj.numeroBackup) &&
      obj.numeroBackup >= 0
        ? Math.floor(obj.numeroBackup)
        : 1;
    return {
      ultimoBackup: obj.ultimoBackup,
      dataDati,
      numeroBackup,
    };
  } catch {
    return null;
  }
}

export function recordBackupMeta(dataDatiIso?: string): BackupMeta {
  const prev = loadBackupMeta();
  const nowIso = new Date().toISOString();
  const parsedDataDate =
    typeof dataDatiIso === 'string' && dataDatiIso.trim() !== ''
      ? parseBackupDate(dataDatiIso)
      : null;
  const resolvedDataDati = parsedDataDate
    ? parsedDataDate.toISOString()
    : nowIso;
  const next: BackupMeta = {
    ultimoBackup: nowIso,
    dataDati: resolvedDataDati,
    numeroBackup: (prev?.numeroBackup ?? 0) + 1,
  };
  try {
    window.localStorage.setItem(BACKUP_META_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage errors gracefully
  }
  return next;
}

export function getDaysSinceBackup(isoDate: string): number {
  const parsed = parseBackupDate(isoDate);
  if (!parsed) return 0;
  const now = new Date();
  const backupDay = new Date(
    parsed.getFullYear(),
    parsed.getMonth(),
    parsed.getDate()
  );
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const diffMs = today.getTime() - backupDay.getTime();
  return Math.max(0, Math.floor(diffMs / 86_400_000));
}

export function formatBackupAgeLabel(days: number): string {
  if (days <= 0) return 'oggi';
  if (days === 1) return 'ieri';
  return `${days} giorni fa`;
}

export function formatBackupSmartDate(isoDate: string): string {
  const parsed = parseBackupDate(isoDate);
  if (!parsed) return 'data sconosciuta';
  const days = getDaysSinceBackup(isoDate);
  if (days <= 0) return 'oggi';
  if (days === 1) return 'ieri';
  if (days <= 7) return `${days} giorni fa`;
  const day = String(parsed.getDate()).padStart(2, '0');
  const month = String(parsed.getMonth() + 1).padStart(2, '0');
  if (days > 365) {
    return `${day}/${month}/${parsed.getFullYear()}`;
  }
  return `${day}/${month}`;
}

export function formatBackupDateItalian(input: string | number): string {
  const date = parseBackupDate(input);
  if (!date) return 'data sconosciuta';
  return new Intl.DateTimeFormat('it-IT', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(date);
}

interface BackupBadgeProps {
  backupMeta: BackupMeta | null;
  onClick: () => void;
}

export function BackupBadge({ backupMeta, onClick }: BackupBadgeProps) {
  const days = backupMeta ? getDaysSinceBackup(backupMeta.ultimoBackup) : null;
  const isNever = backupMeta === null;
  const isOverdue = days !== null && days > 7;

  const backupDateText = backupMeta
    ? formatBackupSmartDate(backupMeta.ultimoBackup)
    : null;
  const dataDateText = backupMeta
    ? formatBackupSmartDate(backupMeta.dataDati)
    : null;

  const tooltip = isNever
    ? 'Nessun backup effettuato — clicca per gestire backup e ripristino'
    : `Ultimo backup: ${formatBackupDateItalian(backupMeta.ultimoBackup)} (${backupDateText}) · Dati: ${formatBackupDateItalian(backupMeta.dataDati)} (${dataDateText}) — clicca per gestire backup e ripristino`;

  const colorClasses =
    isNever || isOverdue
      ? 'border-amber-300 bg-amber-50 text-amber-900 hover:border-amber-400 hover:bg-amber-100 dark:border-[#C4A55A]/50 dark:bg-[#C4A55A]/15 dark:text-[#D4A574] dark:hover:border-[#C4A55A] dark:hover:bg-[#C4A55A]/25'
      : 'border-emerald-200 bg-emerald-50 text-emerald-800 hover:border-emerald-300 hover:bg-emerald-100 dark:border-emerald-500/40 dark:bg-emerald-950/50 dark:text-emerald-300 dark:hover:border-emerald-400 dark:hover:bg-emerald-950/80';

  return (
    <button
      type="button"
      onClick={onClick}
      title={tooltip}
      aria-label={tooltip}
      className={`inline-flex shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg border px-2.5 py-1.5 text-xs font-medium shadow-xs transition-all duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900 dark:focus-visible:outline-[#C4A55A] sm:text-sm ${colorClasses}`}
    >
      {!isNever && !isOverdue && (
        <CheckCircle2
          size={15}
          strokeWidth={2}
          className="hidden shrink-0 text-emerald-600 dark:text-emerald-400 sm:inline-block"
          aria-hidden={true}
        />
      )}
      {isNever && (
        <HardDrive
          size={15}
          strokeWidth={2}
          className="shrink-0 text-amber-700 dark:text-[#C4A55A]"
          aria-hidden={true}
        />
      )}
      {isNever ? (
        <>
          <span className="hidden sm:inline">Nessun backup</span>
          <span className="sm:hidden">Backup</span>
        </>
      ) : (
        <>
          <span className="hidden sm:inline">
            {isOverdue ? '⚠️ ' : ''}Backup: {backupDateText}
            <span className="font-normal text-slate-500 dark:text-slate-400">
              {' '}
              · Dati: {dataDateText}
            </span>
          </span>
          <span className="sm:hidden">
            {isOverdue ? `⚠️ ${backupDateText}` : backupDateText}
          </span>
        </>
      )}
    </button>
  );
}

interface BackupModalProps {
  backupMeta: BackupMeta | null;
  restoreError: string | null;
  onClearRestoreError: () => void;
  onExportNow: () => void;
  onSelectRestoreFile: (file: File) => void;
  onRequestReset: () => void;
  onClose: () => void;
}

export function BackupModal({
  backupMeta,
  restoreError,
  onClearRestoreError,
  onExportNow,
  onSelectRestoreFile,
  onRequestReset,
  onClose,
}: BackupModalProps) {
  const pointerDownOnBackdropRef = useRef(false);
  const restoreInputRef = useRef<HTMLInputElement | null>(null);
  const [justExported, setJustExported] = useState(false);

  const days = backupMeta ? getDaysSinceBackup(backupMeta.ultimoBackup) : null;

  const handleExportClick = () => {
    onExportNow();
    setJustExported(true);
    window.setTimeout(() => setJustExported(false), 2500);
  };

  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    onSelectRestoreFile(file);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="backup-modal-title"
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
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[1px] dark:bg-black/65"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg rounded-xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-700 dark:bg-slate-800"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-700 dark:bg-slate-700 dark:text-[#C4A55A]">
              <HardDrive size={18} strokeWidth={2} aria-hidden={true} />
            </span>
            <div>
              <h3
                id="backup-modal-title"
                className="text-lg font-semibold text-slate-900 dark:text-slate-100"
              >
                Backup e ripristino
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Proteggi i tuoi dati locali esportando copie periodiche.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Chiudi"
            className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-700 dark:hover:text-slate-200"
          >
            <X size={18} strokeWidth={2} aria-hidden={true} />
          </button>
        </div>

        <div className="mt-5 space-y-4">
          {/* Sezione 1: Esporta backup */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-700 dark:bg-slate-900/50">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Esporta backup
                </h4>
                <p className="mt-0.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                  Salva una copia di tutti i portafogli in un file JSON.
                  Consigliato: una volta a settimana.
                </p>
              </div>
              <button
                type="button"
                onClick={handleExportClick}
                className="inline-flex min-h-[38px] shrink-0 cursor-pointer items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white transition-all hover:bg-blue-700 hover:shadow-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:bg-[#C4A55A] dark:text-slate-900 dark:hover:bg-[#D4A574]"
              >
                <Download size={16} strokeWidth={2} aria-hidden={true} />
                <span>{justExported ? 'Esportato ✓' : 'Esporta ora'}</span>
              </button>
            </div>

            <div className="mt-3 border-t border-slate-200/80 pt-2.5 text-xs text-slate-600 dark:border-slate-700 dark:text-slate-400">
              {backupMeta && days !== null ? (
                <span>
                  Ultimo backup:{' '}
                  <span className="font-semibold text-slate-800 dark:text-slate-200">
                    {formatBackupDateItalian(backupMeta.ultimoBackup)}
                  </span>{' '}
                  ({formatBackupAgeLabel(days)})
                </span>
              ) : (
                <span className="font-medium text-amber-800 dark:text-[#D4A574]">
                  Nessun backup effettuato
                </span>
              )}
            </div>
          </div>

          {/* Sezione 2: Ripristina da backup */}
          <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-900/30">
            <input
              ref={restoreInputRef}
              type="file"
              accept=".json,application/json"
              onChange={handleFileInputChange}
              className="hidden"
              aria-hidden="true"
            />
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Ripristina da backup
                </h4>
                <p className="mt-0.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                  Carica un file JSON di backup. ATTENZIONE: i dati attuali
                  verranno sovrascritti.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  onClearRestoreError();
                  restoreInputRef.current?.click();
                }}
                className="inline-flex min-h-[38px] shrink-0 cursor-pointer items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:border-slate-400 hover:bg-slate-50 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-200 dark:hover:border-slate-500 dark:hover:bg-slate-600"
              >
                <Upload size={16} strokeWidth={2} aria-hidden={true} />
                <span>Scegli file</span>
              </button>
            </div>

            {restoreError && (
              <div
                role="alert"
                className="mt-3 flex items-start justify-between gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700 dark:border-red-500/40 dark:bg-red-950/50 dark:text-red-300"
              >
                <div className="flex items-start gap-2">
                  <AlertTriangle
                    size={15}
                    strokeWidth={2}
                    className="mt-0.5 shrink-0 text-red-600 dark:text-red-400"
                    aria-hidden={true}
                  />
                  <span>{restoreError}</span>
                </div>
                <button
                  type="button"
                  onClick={onClearRestoreError}
                  aria-label="Chiudi errore"
                  className="shrink-0 cursor-pointer rounded p-0.5 text-red-500 hover:bg-red-100 hover:text-red-700 dark:text-red-400 dark:hover:bg-red-900/60"
                >
                  <X size={14} strokeWidth={2} aria-hidden={true} />
                </button>
              </div>
            )}
          </div>

          {/* Sezione 3: Reset dati */}
          <div className="rounded-xl border border-red-200 bg-red-50/50 p-4 dark:border-red-500/35 dark:bg-red-950/30">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h4 className="text-sm font-semibold text-red-900 dark:text-red-300">
                  Reset dati
                </h4>
                <p className="mt-0.5 text-xs leading-relaxed text-red-700 dark:text-red-400">
                  Cancella tutti i portafogli e riparti da zero. Irreversibile.
                </p>
              </div>
              <button
                type="button"
                onClick={onRequestReset}
                className="inline-flex min-h-[38px] shrink-0 cursor-pointer items-center justify-center gap-2 rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-red-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-600"
              >
                <Trash2 size={16} strokeWidth={2} aria-hidden={true} />
                <span>Reset</span>
              </button>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="mt-6 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex min-h-[38px] cursor-pointer items-center justify-center rounded-lg px-4 py-2 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900 dark:text-slate-300 dark:hover:bg-slate-700 dark:hover:text-slate-100"
          >
            Chiudi
          </button>
        </div>
      </div>
    </div>
  );
}

interface BackupSectionProps {
  backupMeta: BackupMeta | null;
  restoreError: string | null;
  tradingMode?: boolean;
  onClearRestoreError: () => void;
  onExportNow: () => void;
  onSelectRestoreFile: (file: File) => void;
  onRequestReset: () => void;
}

export function BackupSection({
  backupMeta,
  restoreError,
  tradingMode = false,
  onClearRestoreError,
  onExportNow,
  onSelectRestoreFile,
  onRequestReset,
}: BackupSectionProps) {
  const restoreInputRef = useRef<HTMLInputElement | null>(null);
  const [justExported, setJustExported] = useState(false);

  const days = backupMeta ? getDaysSinceBackup(backupMeta.ultimoBackup) : null;

  const handleExportClick = () => {
    onExportNow();
    setJustExported(true);
    window.setTimeout(() => setJustExported(false), 2500);
  };

  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    onSelectRestoreFile(file);
  };

  return (
    <section
      aria-labelledby="strumenti-backup-title"
      className={tradingMode ? 'space-y-3' : 'space-y-6'}
    >
      {/* Header */}
      <div className={tradingMode ? 'pr-24' : undefined}>
        <div className="flex items-center gap-2.5">
          <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-200/70 text-slate-700 dark:bg-slate-800 dark:text-[#C4A55A]">
            <HardDrive size={19} strokeWidth={2} aria-hidden={true} />
          </span>
          <div>
            <h1
              id="strumenti-backup-title"
              className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100"
            >
              Backup e ripristino
            </h1>
            {!tradingMode && (
              <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
                Proteggi i tuoi dati locali esportando copie periodiche o
                ripristina un salvataggio precedente.
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Card principale con le 3 sezioni inline */}
      <div
        className={`rounded-xl border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-800 ${
          tradingMode ? 'space-y-3 p-3' : 'space-y-4 p-6'
        }`}
      >
        {/* Sezione 1: Esporta backup */}
        <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-700 dark:bg-slate-900/50">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Esporta backup
              </h2>
              <p className="mt-0.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                Salva una copia di tutti i portafogli in un file JSON.
                Consigliato: una volta a settimana.
              </p>
            </div>
            <button
              type="button"
              onClick={handleExportClick}
              className="inline-flex min-h-[38px] shrink-0 cursor-pointer items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white transition-all hover:bg-blue-700 hover:shadow-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:bg-[#C4A55A] dark:text-slate-900 dark:hover:bg-[#D4A574] dark:focus-visible:outline-[#C4A55A]"
            >
              <Download size={16} strokeWidth={2} aria-hidden={true} />
              <span>{justExported ? 'Esportato ✓' : 'Esporta ora'}</span>
            </button>
          </div>

          <div className="mt-3 border-t border-slate-200/80 pt-2.5 text-xs text-slate-600 dark:border-slate-700 dark:text-slate-400">
            {backupMeta && days !== null ? (
              <span>
                Ultimo backup:{' '}
                <span className="font-semibold text-slate-800 dark:text-slate-200">
                  {formatBackupDateItalian(backupMeta.ultimoBackup)}
                </span>{' '}
                ({formatBackupAgeLabel(days)})
              </span>
            ) : (
              <span className="font-medium text-amber-800 dark:text-[#D4A574]">
                Nessun backup effettuato
              </span>
            )}
          </div>
        </div>

        {/* Sezione 2: Ripristina da backup */}
        <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-900/30">
          <input
            ref={restoreInputRef}
            type="file"
            accept=".json,application/json"
            onChange={handleFileInputChange}
            className="hidden"
            aria-hidden="true"
          />
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Ripristina da backup
              </h2>
              <p className="mt-0.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                Carica un file JSON di backup. ATTENZIONE: i dati attuali
                verranno sovrascritti.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                onClearRestoreError();
                restoreInputRef.current?.click();
              }}
              className="inline-flex min-h-[38px] shrink-0 cursor-pointer items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:border-slate-400 hover:bg-slate-50 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-200 dark:hover:border-slate-500 dark:hover:bg-slate-600 dark:focus-visible:outline-[#C4A55A]"
            >
              <Upload size={16} strokeWidth={2} aria-hidden={true} />
              <span>Scegli file</span>
            </button>
          </div>

          {restoreError && (
            <div
              role="alert"
              className="mt-3 flex items-start justify-between gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700 dark:border-red-500/40 dark:bg-red-950/50 dark:text-red-300"
            >
              <div className="flex items-start gap-2">
                <AlertTriangle
                  size={15}
                  strokeWidth={2}
                  className="mt-0.5 shrink-0 text-red-600 dark:text-red-400"
                  aria-hidden={true}
                />
                <span>{restoreError}</span>
              </div>
              <button
                type="button"
                onClick={onClearRestoreError}
                aria-label="Chiudi errore"
                className="shrink-0 cursor-pointer rounded p-0.5 text-red-500 hover:bg-red-100 hover:text-red-700 dark:text-red-400 dark:hover:bg-red-900/60"
              >
                <X size={14} strokeWidth={2} aria-hidden={true} />
              </button>
            </div>
          )}
        </div>

        {/* Sezione 3: Reset dati */}
        <div className="rounded-xl border border-red-200 bg-red-50/50 p-4 dark:border-red-500/35 dark:bg-red-950/30">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-sm font-semibold text-red-900 dark:text-red-300">
                Reset dati
              </h2>
              <p className="mt-0.5 text-xs leading-relaxed text-red-700 dark:text-red-400">
                Cancella tutti i portafogli e riparti da zero. Irreversibile.
              </p>
            </div>
            <button
              type="button"
              onClick={onRequestReset}
              className="inline-flex min-h-[38px] shrink-0 cursor-pointer items-center justify-center gap-2 rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-red-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-600"
            >
              <Trash2 size={16} strokeWidth={2} aria-hidden={true} />
              <span>Reset</span>
            </button>
          </div>
        </div>

        {/* Nota in fondo */}
        <p className="pt-1 text-xs text-slate-500 dark:text-slate-400">
          I backup sono file JSON. Conservali in un luogo sicuro.
        </p>
      </div>
    </section>
  );
}

interface ResetAllConfirmModalProps {
  onCancel: () => void;
  onConfirm: () => void;
}

export function ResetAllConfirmModal({
  onCancel,
  onConfirm,
}: ResetAllConfirmModalProps) {
  const pointerDownOnBackdropRef = useRef(false);
  const [doubleConfirmed, setDoubleConfirmed] = useState(false);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="reset-all-confirm-title"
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
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-4 backdrop-blur-[1px] dark:bg-black/70"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-xl border border-red-200 bg-white p-6 shadow-xl dark:border-red-500/40 dark:bg-slate-800"
      >
        <div className="flex items-start gap-3">
          <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-red-100 text-red-600 dark:bg-red-950/60 dark:text-red-400">
            <RotateCcw size={18} strokeWidth={2} aria-hidden={true} />
          </span>
          <div>
            <h3
              id="reset-all-confirm-title"
              className="text-base font-semibold text-slate-900 dark:text-slate-100"
            >
              Reset completo dei dati
            </h3>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              Sei sicuro? Questa operazione cancellerà TUTTI i portafogli. Non è
              reversibile.
            </p>
          </div>
        </div>

        <label className="mt-4 flex cursor-pointer items-start gap-2.5 rounded-lg border border-red-200 bg-red-50/70 p-3 text-xs font-medium text-red-900 select-none dark:border-red-500/35 dark:bg-red-950/40 dark:text-red-300">
          <input
            type="checkbox"
            checked={doubleConfirmed}
            onChange={(e) => setDoubleConfirmed(e.target.checked)}
            className="mt-0.5 h-4 w-4 shrink-0 cursor-pointer rounded border-red-300 accent-red-600"
          />
          <span>
            Confermo di voler cancellare definitivamente tutti i portafogli
            salvati in questo browser.
          </span>
        </label>

        <div className="mt-6 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="inline-flex min-h-[38px] cursor-pointer items-center justify-center rounded-lg px-4 py-2 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900 dark:text-slate-300 dark:hover:bg-slate-700 dark:hover:text-slate-100"
          >
            Annulla
          </button>
          <button
            type="button"
            disabled={!doubleConfirmed}
            onClick={onConfirm}
            className="inline-flex min-h-[38px] cursor-pointer items-center justify-center rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-45 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-600"
          >
            Sì, cancella tutto
          </button>
        </div>
      </div>
    </div>
  );
}
