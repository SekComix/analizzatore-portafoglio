import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  FileSpreadsheet,
  PenLine,
  X,
} from 'lucide-react';

export type InsertAssetCategory =
  | 'Azioni'
  | 'Obbligazioni'
  | 'ETF'
  | 'Fondi'
  | 'Polizze'
  | 'Liquidità'
  | 'Altro';

export interface ManualInstrumentValues {
  isin: string;
  nome: string;
  categoria: InsertAssetCategory;
  quantita: number;
  prezzoCarico: number;
  prezzoAttuale: number;
  costoAnnuoPct: number;
}

const INSERT_CATEGORIES: InsertAssetCategory[] = [
  'Azioni',
  'Obbligazioni',
  'ETF',
  'Fondi',
  'Polizze',
  'Liquidità',
  'Altro',
];

interface InsertInstrumentModalProps {
  mode: 'choice' | 'manual';
  validateIsin: (rawIsin: string) => 'neutral' | 'valid' | 'invalid';
  onSelectManual: () => void;
  onSelectImport: () => void;
  onBackToChoice: () => void;
  onSubmitManual: (values: ManualInstrumentValues) => void;
  onCancel: () => void;
}

function parseNumericField(raw: string): number {
  const normalized = raw.trim().replace(',', '.');
  if (!normalized) return 0;
  const parsed = Number(normalized);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;
}

export function InsertInstrumentModal({
  mode,
  validateIsin,
  onSelectManual,
  onSelectImport,
  onBackToChoice,
  onSubmitManual,
  onCancel,
}: InsertInstrumentModalProps) {
  const pointerDownOnBackdropRef = useRef(false);
  const isinInputRef = useRef<HTMLInputElement | null>(null);

  const [isin, setIsin] = useState('');
  const [nome, setNome] = useState('');
  const [categoria, setCategoria] = useState<InsertAssetCategory>('ETF');
  const [quantitaStr, setQuantitaStr] = useState('');
  const [pmcStr, setPmcStr] = useState('');
  const [prezzoAttualeStr, setPrezzoAttualeStr] = useState('');
  const [prezzoAttualeTouched, setPrezzoAttualeTouched] = useState(false);
  const [terStr, setTerStr] = useState('0');
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (mode === 'manual') {
      requestAnimationFrame(() => {
        isinInputRef.current?.focus();
      });
    }
  }, [mode]);

  const normalizedIsin = isin.trim().toUpperCase();
  const isinStatus = validateIsin(normalizedIsin);

  const handlePmcChange = (value: string) => {
    setPmcStr(value);
    if (!prezzoAttualeTouched) {
      setPrezzoAttualeStr(value);
    }
    if (formError) setFormError(null);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (normalizedIsin.length > 0 && isinStatus === 'invalid') {
      setFormError(
        'ISIN non valido: controlla che abbia 12 caratteri alfanumerici e cifra di controllo corretta.'
      );
      isinInputRef.current?.focus();
      return;
    }

    const trimmedNome = nome.trim();
    if (!trimmedNome) {
      setFormError('Inserisci il nome dello strumento.');
      return;
    }

    const quantita = parseNumericField(quantitaStr);
    const prezzoCarico = parseNumericField(pmcStr);
    const prezzoAttuale =
      prezzoAttualeStr.trim() === ''
        ? prezzoCarico
        : parseNumericField(prezzoAttualeStr);
    const costoAnnuoPct = parseNumericField(terStr);

    onSubmitManual({
      isin: normalizedIsin,
      nome: trimmedNome,
      categoria,
      quantita,
      prezzoCarico,
      prezzoAttuale,
      costoAnnuoPct,
    });
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="insert-instrument-modal-title"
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
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[1px] dark:bg-black/65"
    >
      {mode === 'choice' ? (
        <div
          onClick={(e) => e.stopPropagation()}
          className="w-full max-w-lg rounded-xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-700 dark:bg-slate-800"
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <h3
                id="insert-instrument-modal-title"
                className="text-lg font-semibold text-slate-900 dark:text-slate-100"
              >
                Inserisci nuovo strumento
              </h3>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Scegli come vuoi aggiungere strumenti al portafoglio attivo.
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

          <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <button
              type="button"
              onClick={onSelectManual}
              className="group flex cursor-pointer flex-col items-start gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-5 text-left transition-all hover:border-blue-300 hover:bg-blue-50/60 hover:shadow-xs focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:border-slate-700 dark:bg-slate-900/50 dark:hover:border-[#C4A55A] dark:hover:bg-slate-700/60"
            >
              <span className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-white text-blue-600 shadow-xs ring-1 ring-slate-200 transition-colors group-hover:bg-blue-600 group-hover:text-white group-hover:ring-blue-600 dark:bg-slate-800 dark:text-[#C4A55A] dark:ring-slate-600 dark:group-hover:bg-[#C4A55A] dark:group-hover:text-slate-900 dark:group-hover:ring-[#C4A55A]">
                <PenLine className="h-5 w-5" aria-hidden="true" />
              </span>
              <div>
                <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Inserimento manuale
                </p>
                <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                  Compila ISIN, nome, categoria, quantità, PMC, prezzo attuale e TER.
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={onSelectImport}
              className="group flex cursor-pointer flex-col items-start gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-5 text-left transition-all hover:border-blue-300 hover:bg-blue-50/60 hover:shadow-xs focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:border-slate-700 dark:bg-slate-900/50 dark:hover:border-[#C4A55A] dark:hover:bg-slate-700/60"
            >
              <span className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-white text-blue-600 shadow-xs ring-1 ring-slate-200 transition-colors group-hover:bg-blue-600 group-hover:text-white group-hover:ring-blue-600 dark:bg-slate-800 dark:text-[#C4A55A] dark:ring-slate-600 dark:group-hover:bg-[#C4A55A] dark:group-hover:text-slate-900 dark:group-hover:ring-[#C4A55A]">
                <FileSpreadsheet className="h-5 w-5" aria-hidden="true" />
              </span>
              <div>
                <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Importa da file
                </p>
                <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                  Carica un file Excel o CSV dalla banca con mappatura e riconciliazione.
                </p>
              </div>
            </button>
          </div>

          <div className="mt-6 flex justify-end">
            <button
              type="button"
              onClick={onCancel}
              className="inline-flex min-h-[38px] cursor-pointer items-center justify-center rounded-lg px-4 py-2 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900 dark:text-slate-300 dark:hover:bg-slate-700 dark:hover:text-slate-100"
            >
              Annulla
            </button>
          </div>
        </div>
      ) : (
        <div
          onClick={(e) => e.stopPropagation()}
          className="w-full max-w-lg rounded-xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-700 dark:bg-slate-800"
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <h3
                id="insert-instrument-modal-title"
                className="text-lg font-semibold text-slate-900 dark:text-slate-100"
              >
                Inserimento manuale
              </h3>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Aggiungi un nuovo strumento finanziario nel portafoglio attivo.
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

          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="manual-isin-input"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  ISIN
                </label>
                <div className="relative mt-1">
                  <input
                    ref={isinInputRef}
                    id="manual-isin-input"
                    type="text"
                    maxLength={12}
                    value={isin}
                    onChange={(e) => {
                      setIsin(e.target.value.toUpperCase());
                      if (formError) setFormError(null);
                    }}
                    placeholder="es. IE00BK5BQT80"
                    className={`w-full rounded-lg border px-3 py-2 pr-8 font-mono text-sm uppercase text-slate-900 placeholder:font-sans placeholder:normal-case placeholder:text-slate-400 focus:outline-none dark:text-slate-100 dark:placeholder:text-slate-400 ${
                      isinStatus === 'invalid'
                        ? 'border-red-400 bg-red-50/40 focus:border-red-600 dark:border-red-500/60 dark:bg-red-950/30'
                        : isinStatus === 'valid'
                          ? 'border-emerald-400 bg-emerald-50/30 focus:border-emerald-600 dark:border-emerald-500/60 dark:bg-emerald-950/30'
                          : 'border-slate-300 focus:border-slate-900 dark:border-slate-600 dark:bg-slate-700 dark:focus:border-[#C4A55A]'
                    }`}
                  />
                  {isinStatus === 'valid' && (
                    <CheckCircle2
                      className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-emerald-600 dark:text-emerald-400"
                      aria-hidden="true"
                    />
                  )}
                  {isinStatus === 'invalid' && (
                    <AlertCircle
                      className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-red-500 dark:text-red-400"
                      aria-hidden="true"
                    />
                  )}
                </div>
                {isinStatus === 'invalid' && (
                  <p className="mt-1 text-[11px] font-medium text-red-600 dark:text-red-400">
                    ISIN non valido (controllo Luhn fallito)
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="manual-categoria-select"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  Categoria
                </label>
                <select
                  id="manual-categoria-select"
                  value={categoria}
                  onChange={(e) =>
                    setCategoria(e.target.value as InsertAssetCategory)
                  }
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none dark:border-slate-600 dark:bg-slate-700 dark:text-slate-100 dark:focus:border-[#C4A55A]"
                >
                  {INSERT_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label
                htmlFor="manual-nome-input"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Nome strumento <span className="text-red-600 dark:text-red-400">*</span>
              </label>
              <input
                id="manual-nome-input"
                type="text"
                value={nome}
                onChange={(e) => {
                  setNome(e.target.value);
                  if (formError) setFormError(null);
                }}
                placeholder="es. Vanguard FTSE All-World UCITS ETF"
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none dark:border-slate-600 dark:bg-slate-700 dark:text-slate-100 dark:placeholder:text-slate-400 dark:focus:border-[#C4A55A]"
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="manual-quantita-input"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  Quantità
                </label>
                <input
                  id="manual-quantita-input"
                  type="number"
                  step="0.01"
                  min="0"
                  value={quantitaStr}
                  onChange={(e) => {
                    setQuantitaStr(e.target.value);
                    if (formError) setFormError(null);
                  }}
                  placeholder="0"
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none dark:border-slate-600 dark:bg-slate-700 dark:text-slate-100 dark:placeholder:text-slate-400 dark:focus:border-[#C4A55A]"
                />
              </div>

              <div>
                <label
                  htmlFor="manual-pmc-input"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  PMC (€)
                </label>
                <input
                  id="manual-pmc-input"
                  type="number"
                  step="0.01"
                  min="0"
                  value={pmcStr}
                  onChange={(e) => handlePmcChange(e.target.value)}
                  placeholder="0.00"
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none dark:border-slate-600 dark:bg-slate-700 dark:text-slate-100 dark:placeholder:text-slate-400 dark:focus:border-[#C4A55A]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="manual-prezzo-input"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  Prezzo attuale (€)
                </label>
                <input
                  id="manual-prezzo-input"
                  type="number"
                  step="0.01"
                  min="0"
                  value={prezzoAttualeStr}
                  onChange={(e) => {
                    setPrezzoAttualeTouched(true);
                    setPrezzoAttualeStr(e.target.value);
                    if (formError) setFormError(null);
                  }}
                  placeholder={pmcStr || '0.00'}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none dark:border-slate-600 dark:bg-slate-700 dark:text-slate-100 dark:placeholder:text-slate-400 dark:focus:border-[#C4A55A]"
                />
              </div>

              <div>
                <label
                  htmlFor="manual-ter-input"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  Costo / TER (%)
                </label>
                <input
                  id="manual-ter-input"
                  type="number"
                  step="0.01"
                  min="0"
                  value={terStr}
                  onChange={(e) => {
                    setTerStr(e.target.value);
                    if (formError) setFormError(null);
                  }}
                  placeholder="0"
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none dark:border-slate-600 dark:bg-slate-700 dark:text-slate-100 dark:placeholder:text-slate-400 dark:focus:border-[#C4A55A]"
                />
              </div>
            </div>

            {formError && (
              <p
                role="alert"
                className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700 dark:border-red-500/40 dark:bg-red-950/40 dark:text-red-300"
              >
                {formError}
              </p>
            )}

            <div className="flex items-center justify-between gap-2 pt-2">
              <button
                type="button"
                onClick={onBackToChoice}
                className="inline-flex min-h-[38px] cursor-pointer items-center justify-center rounded-lg px-3 py-2 text-xs font-medium text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-slate-700 dark:hover:text-slate-100"
              >
                ← Indietro
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onCancel}
                  className="inline-flex min-h-[38px] cursor-pointer items-center justify-center rounded-lg px-4 py-2 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900 dark:text-slate-300 dark:hover:bg-slate-700 dark:hover:text-slate-100"
                >
                  Annulla
                </button>
                <button
                  type="submit"
                  className="inline-flex min-h-[38px] cursor-pointer items-center justify-center rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white transition-all hover:bg-blue-700 hover:shadow-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:bg-[#C4A55A] dark:text-slate-900 dark:hover:bg-[#D4A574]"
                >
                  Aggiungi
                </button>
              </div>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
