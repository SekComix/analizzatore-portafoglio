import React, { useEffect, useState } from 'react';
import { Check, ClipboardList, RotateCcw, Save } from 'lucide-react';
import { useRegiaContext } from './regia/RegiaContext';

export const BACKLOG_STORAGE_KEY = 'backlog_app';

export const DEFAULT_BACKLOG_TEXT = `# Backlog / Roadmap – Analizzatore di Portafoglio

- [Alta] Fase 13 — Manuale d'uso e Guida PDF integrata
  Note: Completare la sezione Risorse → Manuale e collegare il pulsante "Istruzioni / PDF" nella top banner.

- [Alta] Fase 10 — Reportistica avanzata & Export PDF portafoglio
  Note: Esportazione sintesi KPI, allocazione, confronto benchmark/SGR, note e consigli in formato pronto per il cliente.

- [Alta] Fase 12a — Sezione Mercati
  Note: Panoramica indici principali, rendimenti obbligazionari e contesto macro nella macro-area Mercati.

- [Media] Fase 12b — Sezione Notizie
  Note: Rassegna notizie finanziarie filtrate per categoria di investimento nella macro-area Notizie.

- [Media] Fase 2.6 — Arricchimento importazioni bancarie
  Note: Nuovi preset per intermediari italiani/europei e mappatura automatica migliorata di file Excel/CSV.

- [Media] Fase 11b — Plancia di Regia avanzata
  Note: Controllo granulare dei moduli per profilo cliente, personalizzazione estesa del branding e stato licenze.

- [Media] Fase 15a — Simulatore fiscale e zainetto minusvalenze
  Note: Stima impatto fiscale, compensazione minusvalenze tra azioni/obbligazioni/ETC ed ETF.

- [Media] Fase 15b — Simulatore PAC e proiezioni lungo termine
  Note: Simulazione versamenti periodici con scenari prudente, base e ottimistico.

- [Bassa] Fase 2c — Gestione avanzata movimenti
  Note: Supporto vendite parziali, cedole/dividendi e calcolo rendimento time-weighted (TWRR).

- [Bassa] Fase 15c — Vista aggregata multi-portafoglio
  Note: Analisi consolidata del patrimonio familiare su più portafogli selezionati.

- [Bassa] Fase 15d — Promemoria personalizzati di revisione
  Note: Scadenze periodiche configurabili per ribilanciamento e controllo prezzi.

- [Manutenzione] Fase 14 — Pulizia finale e controllo qualità produzione
  Note: Audit continuo di performance, accessibilità, rimozione elementi di debug e verifica anti-regressione.`;

interface StrumentiBacklogViewProps {
  tradingMode?: boolean;
}

function readStoredBacklog(): { value: string; hasSavedEntry: boolean } {
  try {
    const raw = window.localStorage.getItem(BACKLOG_STORAGE_KEY);
    if (raw === null) {
      return { value: DEFAULT_BACKLOG_TEXT, hasSavedEntry: false };
    }
    return { value: raw, hasSavedEntry: true };
  } catch {
    return { value: DEFAULT_BACKLOG_TEXT, hasSavedEntry: false };
  }
}

export function StrumentiBacklogView({
  tradingMode = false,
}: StrumentiBacklogViewProps) {
  const { mode } = useRegiaContext();

  const [initialState] = useState(() => readStoredBacklog());
  const [content, setContent] = useState<string>(initialState.value);
  const [savedContent, setSavedContent] = useState<string>(initialState.value);
  const [savedFeedback, setSavedFeedback] = useState(false);
  const [storageError, setStorageError] = useState<string | null>(null);

  useEffect(() => {
    if (!savedFeedback) return;
    const timer = window.setTimeout(() => {
      setSavedFeedback(false);
    }, 3000);
    return () => window.clearTimeout(timer);
  }, [savedFeedback]);

  // Visibile esclusivamente in modalità Studio
  if (mode !== 'studio') {
    return null;
  }

  const isDirty = content !== savedContent;
  const isEmpty = content.trim().length === 0;

  const handleSave = () => {
    setStorageError(null);
    try {
      window.localStorage.setItem(BACKLOG_STORAGE_KEY, content);
      setSavedContent(content);
      setSavedFeedback(true);
    } catch {
      setStorageError(
        'Impossibile salvare nel localStorage del browser. Verifica lo spazio disponibile.'
      );
    }
  };

  const handleRestoreDefault = () => {
    setStorageError(null);
    setContent(DEFAULT_BACKLOG_TEXT);
    setSavedFeedback(false);
  };

  return (
    <section
      aria-labelledby="strumenti-backlog-title"
      className={tradingMode ? 'space-y-3' : 'space-y-6'}
    >
      {/* Header */}
      <div className={tradingMode ? 'pr-24' : undefined}>
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-200/70 text-slate-700 dark:bg-slate-800 dark:text-[#C4A55A]">
              <ClipboardList size={19} strokeWidth={2} aria-hidden={true} />
            </span>
            <div>
              <h1
                id="strumenti-backlog-title"
                className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100"
              >
                Backlog / Roadmap
              </h1>
              {!tradingMode && (
                <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
                  Feature opzionali per upgrade futuri. Visibile solo in
                  modalità Studio.
                </p>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Editor card */}
      <div
        className={`rounded-xl border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-800 ${
          tradingMode ? 'p-3' : 'p-6'
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label
            htmlFor="backlog-roadmap-textarea"
            className="text-sm font-semibold text-slate-900 dark:text-slate-100"
          >
            Elenco feature e note (testo o Markdown)
          </label>
          <div className="flex items-center gap-2 text-xs">
            {isDirty && (
              <span className="font-medium text-amber-600 dark:text-[#C4A55A]">
                Modifiche non salvate
              </span>
            )}
            {savedFeedback && (
              <span
                role="status"
                className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2.5 py-1 font-medium text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-950/60 dark:text-emerald-300"
              >
                <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Salvato</span>
              </span>
            )}
          </div>
        </div>

        <textarea
          id="backlog-roadmap-textarea"
          value={content}
          onChange={(e) => {
            setContent(e.target.value);
            if (savedFeedback) setSavedFeedback(false);
            if (storageError) setStorageError(null);
          }}
          rows={tradingMode ? 14 : 20}
          placeholder={DEFAULT_BACKLOG_TEXT}
          spellCheck={true}
          className="mt-3 w-full resize-y rounded-lg border border-slate-300 bg-slate-50/50 px-3.5 py-3 font-mono text-xs leading-relaxed text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 dark:border-slate-600 dark:bg-slate-900/50 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-[#C4A55A] dark:focus:bg-slate-900 dark:focus:ring-[#C4A55A]/25 sm:text-sm"
        />

        {storageError && (
          <p
            role="alert"
            className="mt-2 text-xs font-medium text-red-600 dark:text-red-400"
          >
            {storageError}
          </p>
        )}

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Salvato localmente nel browser (chiave{' '}
            <code className="rounded bg-slate-100 px-1 py-0.5 font-mono text-[11px] text-slate-700 dark:bg-slate-700 dark:text-slate-200">
              {BACKLOG_STORAGE_KEY}
            </code>
            ).
          </p>

          <div className="flex flex-wrap items-center gap-2">
            {isEmpty && (
              <button
                type="button"
                onClick={handleRestoreDefault}
                className="inline-flex min-h-[40px] cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 transition-colors hover:border-slate-400 hover:bg-slate-100 hover:text-slate-900 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-200 dark:hover:border-slate-500 dark:hover:bg-slate-600"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Carica backlog predefinito</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleSave}
              className="inline-flex min-h-[40px] cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white shadow-xs transition-colors hover:bg-blue-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:bg-[#C4A55A] dark:text-slate-900 dark:hover:bg-[#D4A574] dark:focus-visible:outline-[#C4A55A]"
            >
              <Save className="h-4 w-4" aria-hidden="true" />
              <span>Salva</span>
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
