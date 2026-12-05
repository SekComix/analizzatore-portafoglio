import React, { useEffect, useState } from 'react';
import { CheckCircle2, RotateCcw, UserCheck } from 'lucide-react';
import { useRegiaContext } from './regia/RegiaContext';

interface StrumentiProfiloTestViewProps {
  tradingMode?: boolean;
}

export function StrumentiProfiloTestView({
  tradingMode = false,
}: StrumentiProfiloTestViewProps) {
  const {
    mode,
    clientProfile,
    activeSlug,
    activateClientProfile,
    returnToStudioMode,
  } = useRegiaContext();

  const [slugInput, setSlugInput] = useState<string>(() => activeSlug ?? '');
  const [inputError, setInputError] = useState<string | null>(null);

  useEffect(() => {
    setSlugInput(activeSlug ?? '');
  }, [activeSlug]);

  const handleActivateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = slugInput.trim();
    if (!trimmed) {
      setInputError('Inserisci un codice profilo valido.');
      return;
    }
    setInputError(null);
    activateClientProfile(trimmed);
  };

  const handleReturnStudio = () => {
    setInputError(null);
    setSlugInput('');
    returnToStudioMode();
  };

  return (
    <section
      aria-labelledby="strumenti-profilo-test-title"
      className={tradingMode ? 'space-y-3' : 'space-y-6'}
    >
      {/* Header */}
      <div className={tradingMode ? 'pr-24' : undefined}>
        <div className="flex items-center gap-2.5">
          <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-200/70 text-slate-700 dark:bg-slate-800 dark:text-[#C4A55A]">
            <UserCheck size={19} strokeWidth={2} aria-hidden={true} />
          </span>
          <div>
            <h1
              id="strumenti-profilo-test-title"
              className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100"
            >
              Profilo Cliente (test)
            </h1>
            {!tradingMode && (
              <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
                Usa questo campo per testare la modalità Cliente senza
                modificare l&apos;URL. In produzione, la modalità Cliente si
                attiva con{' '}
                <code className="rounded bg-slate-200/70 px-1 py-0.5 font-mono text-xs text-slate-800 dark:bg-slate-700 dark:text-slate-200">
                  ?profilo=&lt;codice&gt;
                </code>{' '}
                nell&apos;URL.
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Card test modalità Cliente */}
      <div
        className={`rounded-xl border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-800 ${
          tradingMode ? 'p-3' : 'p-6'
        }`}
      >
        {/* Stato attuale */}
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs dark:border-slate-700 dark:bg-slate-900/50">
          <div className="flex items-center gap-2">
            {mode === 'client' ? (
              <>
                <CheckCircle2
                  className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400"
                  aria-hidden="true"
                />
                <span className="font-semibold text-emerald-800 dark:text-emerald-300">
                  Modalità attiva: Cliente
                </span>
                {clientProfile && (
                  <span className="text-slate-600 dark:text-slate-300">
                    ({clientProfile.displayName} ·{' '}
                    <span className="font-mono">{activeSlug}</span>)
                  </span>
                )}
              </>
            ) : (
              <>
                <span
                  aria-hidden="true"
                  className="h-2.5 w-2.5 shrink-0 rounded-full bg-blue-600 dark:bg-[#C4A55A]"
                />
                <span className="font-semibold text-slate-800 dark:text-slate-200">
                  Modalità attiva: Studio (predefinita)
                </span>
              </>
            )}
          </div>
        </div>

        <form onSubmit={handleActivateSubmit} className="mt-5 space-y-4">
          <div>
            <label
              htmlFor="regia-test-profile-slug"
              className="block text-sm font-semibold text-slate-900 dark:text-slate-100"
            >
              Codice profilo
            </label>
            <input
              id="regia-test-profile-slug"
              type="text"
              value={slugInput}
              onChange={(e) => {
                setSlugInput(e.target.value);
                setInputError(null);
              }}
              placeholder="es. famiglia_personale"
              autoComplete="off"
              className="mt-1.5 w-full max-w-md rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 font-mono text-sm text-slate-900 placeholder:font-sans placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-100 dark:placeholder:text-slate-400 dark:focus:border-[#C4A55A] dark:focus:ring-[#C4A55A]/25"
            />
            {inputError && (
              <p
                role="alert"
                className="mt-1.5 text-xs font-medium text-red-600 dark:text-red-400"
              >
                {inputError}
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2.5 pt-1">
            <button
              type="submit"
              className="inline-flex min-h-[40px] cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white shadow-xs transition-colors hover:bg-blue-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:bg-[#C4A55A] dark:text-slate-900 dark:hover:bg-[#D4A574] dark:focus-visible:outline-[#C4A55A]"
            >
              <UserCheck className="h-4 w-4" aria-hidden="true" />
              <span>Attiva modalità Cliente</span>
            </button>

            <button
              type="button"
              onClick={handleReturnStudio}
              disabled={mode === 'studio' && !activeSlug}
              className="inline-flex min-h-[40px] cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:border-slate-400 hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-200 dark:hover:border-slate-500 dark:hover:bg-slate-600 dark:focus-visible:outline-[#C4A55A]"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              <span>Torna a modalità Studio</span>
            </button>
          </div>
        </form>

        <p className="mt-4 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
          Usa questo campo per testare la modalità Cliente senza modificare
          l&apos;URL. In produzione, la modalità Cliente si attiva con{' '}
          <span className="font-mono">?profilo=&lt;codice&gt;</span>{' '}
          nell&apos;URL. Il codice viene salvato in{' '}
          <span className="font-mono">sessionStorage</span> per mantenere attiva
          la sessione anche dopo un ricaricamento.
        </p>
      </div>
    </section>
  );
}
