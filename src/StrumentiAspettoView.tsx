import React from 'react';
import { Check, Monitor, Moon, Palette, Sun } from 'lucide-react';
import { useTheme, type ThemePreference } from './ThemeContext';

interface StrumentiAspettoViewProps {
  tradingMode?: boolean;
}

interface ThemeCardOption {
  id: ThemePreference;
  label: string;
  description: string;
  icon: React.ComponentType<{
    size?: number;
    strokeWidth?: number;
    className?: string;
    'aria-hidden'?: boolean;
  }>;
}

const THEME_CARD_OPTIONS: ThemeCardOption[] = [
  {
    id: 'light',
    label: 'Chiaro',
    description: 'Usa sempre il tema chiaro',
    icon: Sun,
  },
  {
    id: 'dark',
    label: 'Scuro',
    description: 'Usa sempre il tema scuro (oro caldo su sfondo scuro)',
    icon: Moon,
  },
  {
    id: 'system',
    label: 'Sistema',
    description: 'Segui le preferenze del sistema operativo',
    icon: Monitor,
  },
];

export function StrumentiAspettoView({
  tradingMode = false,
}: StrumentiAspettoViewProps) {
  const { theme, setTheme } = useTheme();

  return (
    <section
      aria-labelledby="strumenti-aspetto-title"
      className={tradingMode ? 'space-y-3' : 'space-y-6'}
    >
      {/* Header */}
      <div className={tradingMode ? 'pr-24' : undefined}>
        <div className="flex items-center gap-2.5">
          <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-200/70 text-slate-700 dark:bg-slate-800 dark:text-[#C4A55A]">
            <Palette size={19} strokeWidth={2} aria-hidden={true} />
          </span>
          <div>
            <h1
              id="strumenti-aspetto-title"
              className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100"
            >
              Tema
            </h1>
            {!tradingMode && (
              <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
                Scegli il tema dell&apos;interfaccia. La preferenza viene
                salvata automaticamente nel browser.
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Card contenitore selezione tema */}
      <div
        className={`rounded-xl border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-800 ${
          tradingMode ? 'p-3' : 'p-6'
        }`}
      >
        <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
          Tema colore
        </h2>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          Seleziona la modalità preferita tra chiaro, scuro o automatica di
          sistema.
        </p>

        <div
          role="radiogroup"
          aria-label="Seleziona tema dell'interfaccia"
          className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3"
        >
          {THEME_CARD_OPTIONS.map((option) => {
            const Icon = option.icon;
            const isSelected = theme === option.id;
            return (
              <button
                key={option.id}
                type="button"
                role="radio"
                aria-checked={isSelected}
                onClick={() => setTheme(option.id)}
                className={`relative flex cursor-pointer flex-col items-start gap-3 rounded-xl border-2 p-4 text-left transition-all duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:focus-visible:outline-[#C4A55A] ${
                  isSelected
                    ? 'border-blue-600 bg-blue-50/40 shadow-xs dark:border-[#C4A55A] dark:bg-[#C4A55A]/10'
                    : 'border-slate-200 bg-slate-50/60 hover:border-slate-300 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900/40 dark:hover:border-slate-600 dark:hover:bg-slate-700/40'
                }`}
              >
                <div className="flex w-full items-center justify-between gap-2">
                  <span
                    className={`inline-flex h-10 w-10 items-center justify-center rounded-lg ${
                      isSelected
                        ? 'bg-blue-100 text-blue-700 dark:bg-[#C4A55A]/20 dark:text-[#C4A55A]'
                        : 'bg-white text-slate-600 shadow-xs dark:bg-slate-800 dark:text-slate-400'
                    }`}
                  >
                    <Icon size={20} strokeWidth={2} aria-hidden={true} />
                  </span>

                  {isSelected && (
                    <span
                      aria-hidden="true"
                      className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-blue-600 text-white dark:bg-[#C4A55A] dark:text-slate-900"
                    >
                      <Check size={14} strokeWidth={2.5} aria-hidden={true} />
                    </span>
                  )}
                </div>

                <div>
                  <span
                    className={`block text-sm font-semibold ${
                      isSelected
                        ? 'text-blue-700 dark:text-[#C4A55A]'
                        : 'text-slate-900 dark:text-slate-100'
                    }`}
                  >
                    {option.label}
                  </span>
                  <span className="mt-1 block text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                    {option.description}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
