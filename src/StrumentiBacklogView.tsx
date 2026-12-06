import React from 'react';
import { ClipboardList } from 'lucide-react';

interface StrumentiBacklogViewProps {
  tradingMode?: boolean;
}

interface RoadmapPhase {
  title: string;
  priorityBadge: string;
  priorityNote?: string;
  badgeClass: string;
  risk?: string;
  riskBadgeClass?: string;
  items: string[];
}

const CONTEXT_ITEMS: string[] = [
  'Primo cliente: Studio (tu)',
  'Tester: tu, per 2 settimane su GitHub Pages',
  'Modalità: test in produzione + sviluppo in parallelo (su AI Studio)',
  'Criterio: ogni upgrade nasce da un appunto reale (bug, dubbio, mancanza), non da "feature a caso"',
];

const ROADMAP_PHASES: RoadmapPhase[] = [
  {
    title: 'Fase 17 — Rifiniture post-test (entro 2 settimane)',
    priorityBadge: 'ALTA',
    priorityNote: 'da fare subito dopo i test',
    badgeClass:
      'bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300',
    risk: 'BASSO',
    riskBadgeClass:
      'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300',
    items: [
      '17a Bug fix segnalati durante i test',
      '17b UX/UI: testi poco chiari, pulsanti poco visibili, layout',
      "17c Performance: se l'app rallenta con molti titoli (memoizzazione, virtualizzazione)",
      '17d Accessibilità: contrasto, tastiera, aria-label (WCAG AA)',
      '17e PWA: manifest, service worker, icona installabile',
    ],
  },
  {
    title: 'FASE 18 — Feature "quasi pronte" (dopo i test)',
    priorityBadge: 'MEDIA',
    priorityNote: 'da fare se i test confermano il bisogno',
    badgeClass:
      'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300',
    items: [
      '18a Report PDF del portafoglio (brandizzato)',
      '18b Export CSV/PDF dello storico',
      '18c Info pubbliche (solo link a ISTAT, BCE, Bankitalia)',
      '18d Schede tecniche (link JustETF/Morningstar)',
    ],
  },
  {
    title: 'Fase 18d — KID / Schede tecniche PDF',
    priorityBadge: 'MEDIA',
    badgeClass:
      'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300',
    risk: 'MEDIO (parser PDF fragile)',
    riskBadgeClass:
      'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300',
    items: [
      'Upload del PDF del KID per ogni titolo (o link)',
      'Estrazione del TER (manuale o semi-automatica)',
      'Visualizzazione nella scheda del titolo (link al PDF, dati estratti)',
      'Confronto TER tra ETF simili (opzionale)',
    ],
  },
  {
    title: 'FASE 19 — Feature "avanzate" (dopo 1-2 mesi di uso reale)',
    priorityBadge: 'MEDIA-BASSA',
    priorityNote: 'solo se i test le richiedono',
    badgeClass:
      'bg-sky-100 text-sky-800 dark:bg-sky-950/60 dark:text-sky-300',
    items: [
      '19a AI assistente (Gemini, con cautela)',
      '19b Confronto side-by-side 2 portafogli',
      '19c Metriche avanzate (Max Drawdown, VaR)',
      '19d Vendite (LIFO, plusvalenze)',
    ],
  },
  {
    title: 'Fase 20 — Manutenzione continua',
    priorityBadge: 'CONTINUA',
    priorityNote: 'sempre',
    badgeClass:
      'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300',
    risk: 'BASSO',
    riskBadgeClass:
      'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300',
    items: [
      "20a Backup automatico (già c'è, ma migliorabile)",
      '20b Aggiornamento database ETF (nuovi ISIN)',
      '20c Aggiornamento SGR (dati dei 4 riferimenti)',
      '20d Documentazione (README, manuale PDF)',
    ],
  },
  {
    title: 'Fase 4b — Storico portafoglio (snapshot mensili)',
    priorityBadge: 'MEDIA',
    priorityNote: 'già implementato, ma va mappato',
    badgeClass:
      'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300',
    risk: 'BASSO',
    riskBadgeClass:
      'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300',
    items: [
      'Snapshot automatici mensili (già presenti)',
      'Snapshot manuali (già presenti)',
      'Grafico andamento nel tempo (già presente)',
      'Export CSV/PDF dello storico (da fare)',
    ],
  },
];

const WORKFLOW_STEPS: string[] = [
  "Usi l'app su GitHub Pages (2 settimane)",
  'Annoti bug, dubbi, mancanze (su un foglio)',
  'Torni qui, mi passi gli appunti',
  'Insieme, decidiamo cosa è prioritario (Fase 17, 18, 19)',
  'Implementiamo in AI Studio (1-2 feature alla volta)',
  'Testiamo in AI Studio',
  'Aggiorniamo GitHub Pages (una volta sola, a fine ciclo)',
  'Ripeti dal punto 1',
];

const PRIORITY_CRITERIA: Array<{
  level: string;
  description: string;
  badgeClass: string;
}> = [
  {
    level: 'ALTA',
    description:
      'Bug che rompono l\'app (es. "L\'import non funziona su Intesa")',
    badgeClass:
      'bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300',
  },
  {
    level: 'MEDIA',
    description:
      'Feature che ti servono davvero (es. "Voglio il report PDF per i familiari")',
    badgeClass:
      'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300',
  },
  {
    level: 'BASSA',
    description:
      'Feature "nice to have" (es. "Voglio il confronto tra 2 portafogli")',
    badgeClass:
      'bg-sky-100 text-sky-800 dark:bg-sky-950/60 dark:text-sky-300',
  },
  {
    level: 'MOLTO BASSA',
    description:
      'Feature "di lusso" (es. "Voglio le metriche avanzate")',
    badgeClass:
      'bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-300',
  },
];

export function StrumentiBacklogView({
  tradingMode = false,
}: StrumentiBacklogViewProps) {
  return (
    <section
      aria-labelledby="strumenti-backlog-title"
      className={tradingMode ? 'space-y-3' : 'space-y-6'}
    >
      {/* Header */}
      <div className={tradingMode ? 'pr-24' : undefined}>
        <div className="flex items-center gap-2.5">
          <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-200/70 text-slate-700 dark:bg-slate-800 dark:text-[#C4A55A]">
            <ClipboardList size={19} strokeWidth={2} aria-hidden={true} />
          </span>
          <div>
            <h1
              id="strumenti-backlog-title"
              className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100"
            >
              ROADMAP UPGRADE — Post-pubblicazione
            </h1>
            {!tradingMode && (
              <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
                Backlog e piano di evoluzione post-rilascio. Visibile solo in
                modalità debug.
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Contesto */}
      <div
        className={`rounded-xl border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-800 ${
          tradingMode ? 'p-3' : 'p-5'
        }`}
      >
        <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
          Contesto
        </h2>
        <ul className="mt-3 space-y-1.5 text-sm text-slate-700 dark:text-slate-300">
          {CONTEXT_ITEMS.map((item) => (
            <li key={item} className="flex items-start gap-2">
              <span
                aria-hidden="true"
                className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-blue-600 dark:bg-[#C4A55A]"
              />
              <span>{item}</span>
            </li>
          ))}
        </ul>
      </div>

      {/* Fasi Roadmap */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {ROADMAP_PHASES.map((phase) => (
          <article
            key={phase.title}
            className={`flex flex-col justify-between rounded-xl border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-800 ${
              tradingMode ? 'p-3' : 'p-5'
            }`}
          >
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                {phase.title}
              </h2>
              <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
                <span
                  className={`inline-flex items-center rounded-md px-2 py-0.5 font-semibold ${phase.badgeClass}`}
                >
                  Priorità: {phase.priorityBadge}
                </span>
                {phase.priorityNote && (
                  <span className="text-slate-500 dark:text-slate-400">
                    — {phase.priorityNote}
                  </span>
                )}
              </div>
              <ul className="mt-3 space-y-1.5 text-sm text-slate-700 dark:text-slate-300">
                {phase.items.map((item) => (
                  <li key={item} className="flex items-start gap-2">
                    <span
                      aria-hidden="true"
                      className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-slate-400 dark:bg-slate-500"
                    />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
            {phase.risk && (
              <div className="mt-3 pt-2.5 border-t border-slate-100 dark:border-slate-700/70">
                <span
                  className={`inline-flex items-center rounded-md px-2 py-0.5 text-xs font-semibold ${
                    phase.riskBadgeClass ??
                    'bg-slate-100 text-slate-700 dark:bg-slate-700 dark:text-slate-300'
                  }`}
                >
                  Rischio: {phase.risk}
                </span>
              </div>
            )}
          </article>
        ))}
      </div>

      {/* Ciclo di lavoro + Criteri */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div
          className={`rounded-xl border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-800 ${
            tradingMode ? 'p-3' : 'p-5'
          }`}
        >
          <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
            Ciclo di lavoro (test + sviluppo in parallelo)
          </h2>
          <ol className="mt-3 space-y-2 text-sm text-slate-700 dark:text-slate-300">
            {WORKFLOW_STEPS.map((step, idx) => (
              <li key={step} className="flex items-start gap-2.5">
                <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-slate-100 text-xs font-bold text-slate-700 dark:bg-slate-700 dark:text-[#C4A55A]">
                  {idx + 1}
                </span>
                <span>{step}</span>
              </li>
            ))}
          </ol>
        </div>

        <div
          className={`flex flex-col justify-between rounded-xl border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-800 ${
            tradingMode ? 'p-3' : 'p-5'
          }`}
        >
          <div>
            <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              Criteri per decidere cosa fare (in ordine di priorità)
            </h2>
            <ul className="mt-3 space-y-2.5 text-sm text-slate-700 dark:text-slate-300">
              {PRIORITY_CRITERIA.map((criterion) => (
                <li
                  key={criterion.level}
                  className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:gap-2"
                >
                  <span
                    className={`inline-flex w-fit shrink-0 items-center rounded-md px-2 py-0.5 text-xs font-semibold ${criterion.badgeClass}`}
                  >
                    {criterion.level}
                  </span>
                  <span>{criterion.description}</span>
                </li>
              ))}
            </ul>
          </div>

          <p className="mt-4 rounded-lg border border-blue-200 bg-blue-50/70 px-3 py-2 text-xs font-semibold text-blue-900 dark:border-[#C4A55A]/40 dark:bg-[#C4A55A]/10 dark:text-[#C4A55A]">
            Regola d&apos;oro: prima i bug, poi le feature.
          </p>
        </div>
      </div>
    </section>
  );
}
