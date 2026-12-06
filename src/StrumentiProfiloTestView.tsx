import React, { useState } from 'react';
import { RotateCcw, UserCheck } from 'lucide-react';
import {
  DEFAULT_BANNER_SUBTITLE,
  DEFAULT_COPYRIGHT,
  DEFAULT_FOOTER_MOTTO,
  clientConfig,
} from './clientConfig';
import { getStoredDebugMode, isClientConfigEnabled, isDebugMode } from './flags';

interface StrumentiProfiloTestViewProps {
  tradingMode?: boolean;
}

export function StrumentiProfiloTestView({
  tradingMode = false,
}: StrumentiProfiloTestViewProps) {
  const [profileCode, setProfileCode] = useState('');
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const debugActive = isDebugMode();
  const storedDebugActive = getStoredDebugMode();
  const customBrandActive = isClientConfigEnabled();

  const handleActivateClientPlaceholder = () => {
    const trimmed = profileCode.trim();
    setStatusMessage(
      trimmed
        ? `Placeholder: l'attivazione della modalità Cliente per "${trimmed}" non è attiva in questa versione.`
        : 'Placeholder: la modalità Cliente non è attiva in questa versione.'
    );
  };

  const handleBackToStudio = () => {
    setProfileCode('');
    setStatusMessage('Modalità Studio attiva.');
  };

  const configRows: Array<{ label: string; value: string; isDefault?: boolean }> =
    [
      {
        label: 'logoUrl',
        value: clientConfig.logoUrl.trim()
          ? clientConfig.logoUrl.slice(0, 64) +
            (clientConfig.logoUrl.length > 64 ? '…' : '')
          : '(vuoto → placeholder circolare AP)',
        isDefault: !clientConfig.logoUrl.trim(),
      },
      {
        label: 'logoHeight',
        value: `${clientConfig.logoHeight} px`,
      },
      {
        label: 'mottoBanner',
        value:
          clientConfig.mottoBanner.trim() ||
          `${DEFAULT_BANNER_SUBTITLE} (default)`,
        isDefault: !clientConfig.mottoBanner.trim(),
      },
      {
        label: 'mottoFooter',
        value:
          clientConfig.mottoFooter.trim() || `${DEFAULT_FOOTER_MOTTO} (default)`,
        isDefault: !clientConfig.mottoFooter.trim(),
      },
      {
        label: 'copyright',
        value: clientConfig.copyright.trim() || `${DEFAULT_COPYRIGHT} (default)`,
        isDefault: !clientConfig.copyright.trim(),
      },
      {
        label: 'companyLine',
        value: clientConfig.companyLine.trim() || '(non impostata)',
        isDefault: !clientConfig.companyLine.trim(),
      },
      {
        label: 'contactLine',
        value: clientConfig.contactLine.trim() || '(non impostata)',
        isDefault: !clientConfig.contactLine.trim(),
      },
    ];

  return (
    <section
      aria-labelledby="strumenti-profilo-test-title"
      className={tradingMode ? 'space-y-3' : 'space-y-6'}
    >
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
                Sezione di test locale (visibile solo con ?debug=true).
                Simulazione profilo disattivata in questa versione.
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Controlli placeholder Profilo Cliente */}
      <div
        className={`rounded-xl border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-800 ${
          tradingMode ? 'p-3' : 'p-6'
        }`}
      >
        <div className="max-w-md space-y-4">
          <div>
            <label
              htmlFor="profilo-test-codice"
              className="block text-sm font-semibold text-slate-900 dark:text-slate-100"
            >
              Codice profilo
            </label>
            <input
              id="profilo-test-codice"
              type="text"
              value={profileCode}
              onChange={(e) => {
                setProfileCode(e.target.value);
                setStatusMessage(null);
              }}
              placeholder="es. studio-demo"
              className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-[#C4A55A]"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handleActivateClientPlaceholder}
              className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900 dark:bg-slate-700 dark:text-slate-200 dark:hover:bg-slate-600"
            >
              <span>Attiva modalità Cliente</span>
            </button>

            <button
              type="button"
              onClick={handleBackToStudio}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <RotateCcw size={14} strokeWidth={2} aria-hidden={true} />
              <span>Torna a modalità Studio</span>
            </button>
          </div>

          {statusMessage && (
            <p
              role="status"
              className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-700 dark:border-slate-700 dark:bg-slate-900/50 dark:text-slate-300"
            >
              {statusMessage}
            </p>
          )}
        </div>
      </div>

      {/* Stato feature flags */}
      <div
        className={`grid grid-cols-1 sm:grid-cols-3 ${
          tradingMode ? 'gap-2' : 'gap-4'
        }`}
      >
        <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-800">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            isDebugMode()
          </p>
          <p className="mt-1 text-base font-bold text-slate-900 dark:text-slate-100">
            {debugActive ? 'true' : 'false'}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-800">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            localStorage debug_mode
          </p>
          <p className="mt-1 text-base font-bold text-slate-900 dark:text-slate-100">
            {storedDebugActive ? 'true' : 'false'}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-800">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            isClientConfigEnabled()
          </p>
          <p className="mt-1 text-base font-bold text-slate-900 dark:text-slate-100">
            {customBrandActive ? 'true' : 'false'}
          </p>
        </div>
      </div>

      {/* Riepilogo valori clientConfig */}
      <div
        className={`rounded-xl border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-800 ${
          tradingMode ? 'p-3' : 'p-6'
        }`}
      >
        <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
          Configurazione attiva (src/clientConfig.ts)
        </h2>

        <dl className="mt-4 divide-y divide-slate-200 dark:divide-slate-700">
          {configRows.map((row) => (
            <div
              key={row.label}
              className="grid grid-cols-1 gap-1 py-2.5 sm:grid-cols-3 sm:gap-4"
            >
              <dt className="font-mono text-xs font-semibold text-slate-700 dark:text-slate-300">
                {row.label}
              </dt>
              <dd
                className={`text-xs sm:col-span-2 ${
                  row.isDefault
                    ? 'italic text-slate-500 dark:text-slate-400'
                    : 'text-slate-900 dark:text-slate-100'
                }`}
              >
                {row.value}
              </dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}
