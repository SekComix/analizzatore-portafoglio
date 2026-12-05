import React from 'react';
import {
  AlertTriangle,
  Ban,
  Building2,
  Check,
  Coins,
  Info,
  Landmark,
  ShieldAlert,
  TrendingDown,
} from 'lucide-react';

interface CriptoViewProps {
  tradingMode: boolean;
  onClose: () => void;
}

interface VolatilityPeriod {
  year: string;
  label: string;
  dropRange: string;
  barWidthClass: string;
  note: string;
}

const VOLATILITY_PERIODS: VolatilityPeriod[] = [
  {
    year: '2014',
    label: 'Crollo 2014',
    dropRange: '-70% / -80%',
    barWidthClass: 'w-[80%]',
    note: 'Forte contrazione dopo il primo grande ciclo speculativo.',
  },
  {
    year: '2018',
    label: 'Crollo 2018',
    dropRange: '-70% / -80%',
    barWidthClass: 'w-[82%]',
    note: 'Ribasso prolungato dopo il picco di fine 2017.',
  },
  {
    year: '2022',
    label: 'Crollo 2022',
    dropRange: '-70% / -80%',
    barWidthClass: 'w-[76%]',
    note: 'Calo marcato in un contesto di rialzo dei tassi e crisi del settore.',
  },
];

interface InstitutionGuidance {
  name: string;
  allocation: string;
  text: string;
}

const INSTITUTION_GUIDANCES: InstitutionGuidance[] = [
  {
    name: 'Bank of America',
    allocation: 'Fino al 4%',
    text: 'Bank of America: fino al 4% del portafoglio per diversificazione.',
  },
  {
    name: 'Morgan Stanley',
    allocation: 'Fino al 2%',
    text: 'Morgan Stanley: fino al 2% per portafogli bilanciati.',
  },
  {
    name: 'BlackRock',
    allocation: '1-2%',
    text: 'BlackRock: 1-2% del portafoglio.',
  },
  {
    name: 'Fidelity',
    allocation: '2-5%',
    text: 'Fidelity: 2-5% in generale.',
  },
];

const DO_NOT_LIST: string[] = [
  'Non investire i soldi che ti servono nei prossimi 5 anni.',
  'Non investire più del 2% del patrimonio.',
  "Non inseguire il 'momento giusto': il mercato cripto è imprevedibile.",
  'Non farti convincere da chi promette rendimenti garantiti.',
];

export function CriptoView({ tradingMode, onClose }: CriptoViewProps) {
  return (
    <section
      aria-labelledby="cripto-title"
      className={tradingMode ? 'space-y-4' : 'space-y-6'}
    >
      {/* Intestazione vista */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-700 dark:bg-slate-800 sm:p-6">
        <div className="flex items-start gap-3">
          <span
            aria-hidden="true"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-700 dark:bg-[#C4A55A]/15 dark:text-[#C4A55A]"
          >
            <Coins className="h-6 w-6" />
          </span>
          <div className="min-w-0">
            <h1
              id="cripto-title"
              className="text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100 sm:text-2xl"
            >
              Cripto – Cosa sono e come funzionano
            </h1>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              Guida introduttiva a scopo esclusivamente informativo sui rischi,
              la volatilità e l&apos;inquadramento istituzionale delle
              criptovalute.
            </p>
          </div>
        </div>
      </div>

      {/* Disclaimer fisso, ben visibile */}
      <aside
        role="note"
        aria-label="Avviso importante sui rischi delle criptovalute"
        className="sticky top-2 z-10 rounded-2xl border border-amber-300 border-l-4 border-l-red-600 bg-amber-50/95 p-4 shadow-sm backdrop-blur-[2px] dark:border-amber-500/40 dark:border-l-red-500 dark:bg-slate-800/95 sm:p-5"
      >
        <div className="flex items-start gap-3">
          <AlertTriangle
            className="mt-0.5 h-5 w-5 shrink-0 text-red-600 dark:text-amber-400"
            aria-hidden="true"
          />
          <div className="space-y-1">
            <p className="text-xs font-bold uppercase tracking-wide text-red-700 dark:text-amber-400">
              Avviso importante — Solo informazione, non consulenza
            </p>
            <p className="text-sm leading-relaxed text-amber-950 dark:text-slate-200">
              Questa sezione è informativa. Non è un consiglio di investimento.
              Le criptovalute sono un asset speculativo ad alta volatilità.
              Investi solo ciò che puoi permetterti di perdere. Le autorità di
              vigilanza (ESMA, CONSOB) ricordano che le cripto-attività
              presentano rischi elevati e tutele limitate.
            </p>
          </div>
        </div>
      </aside>

      {/* ================================================================= */}
      {/* SEZIONE 1 — COSA SONO LE CRIPTOVALUTE                             */}
      {/* ================================================================= */}
      <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-700 dark:bg-slate-800 sm:p-6">
        <div className="flex items-center gap-2.5">
          <span
            aria-hidden="true"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-700 dark:bg-[#C4A55A]/15 dark:text-[#C4A55A]"
          >
            <Info className="h-4 w-4" />
          </span>
          <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 sm:text-lg">
            1. Cosa sono le criptovalute
          </h2>
        </div>

        <div className="mt-4 space-y-3 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
          <p>
            Le criptovalute sono valute digitali, non emesse da una banca
            centrale. Il loro valore dipende dalla domanda e dall&apos;offerta,
            non da un&apos;autorità centrale.
          </p>
          <p>
            Non sono un investimento tradizionale: non producono reddito (come i
            dividendi), non hanno un sottostante (come le azioni), e il loro
            prezzo è molto volatile.
          </p>
        </div>
      </article>

      {/* ================================================================= */}
      {/* SEZIONE 2 — QUANTO SONO VOLATILI (CON DATI)                       */}
      {/* ================================================================= */}
      <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-700 dark:bg-slate-800 sm:p-6">
        <div className="flex items-center gap-2.5">
          <span
            aria-hidden="true"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-red-50 text-red-600 dark:bg-red-500/15 dark:text-red-400"
          >
            <TrendingDown className="h-4 w-4" />
          </span>
          <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 sm:text-lg">
            2. Quanto sono volatili
          </h2>
        </div>

        <div className="mt-4 space-y-3 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
          <p>
            Il Bitcoin, la criptovaluta più conosciuta, ha perso il 70-80% del
            suo valore in diversi periodi (2014, 2018, 2022). Ha anche
            guadagnato molto in altri periodi.
          </p>
          <p>
            Un investimento del 5% in cripto può perdere il 4% del suo valore in
            un crollo del 80%.
          </p>
        </div>

        {/* Grafico semplice e illustrativo della volatilità storica */}
        <div className="mt-5 rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-700 dark:bg-slate-900/50">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-400">
              Esempi storici di drawdown del Bitcoin (calo dai massimi)
            </h3>
            <span className="inline-flex items-center gap-1 rounded-md bg-red-100/80 px-2 py-0.5 text-[11px] font-semibold text-red-700 dark:bg-red-500/15 dark:text-red-300">
              <TrendingDown className="h-3.5 w-3.5" aria-hidden="true" />
              Alta volatilità
            </span>
          </div>

          <div className="mt-4 space-y-3.5" role="list" aria-label="Principali crolli storici del Bitcoin">
            {VOLATILITY_PERIODS.map((period) => (
              <div key={period.year} role="listitem" className="space-y-1.5">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-slate-800 dark:text-slate-200">
                    {period.label}
                  </span>
                  <span className="font-mono font-bold text-red-600 dark:text-red-400">
                    {period.dropRange}
                  </span>
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
                  <div
                    className={`h-full rounded-full bg-red-500/85 dark:bg-red-400/80 ${period.barWidthClass}`}
                  />
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {period.note}
                </p>
              </div>
            ))}
          </div>

          {/* Schema visivo impatto sul portafoglio */}
          <div className="mt-4 grid grid-cols-1 gap-3 border-t border-slate-200 pt-4 dark:border-slate-700 sm:grid-cols-3">
            <div className="rounded-lg border border-slate-200 bg-white p-3 dark:border-slate-700 dark:bg-slate-800">
              <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                Quota ipotetica
              </p>
              <p className="mt-0.5 font-mono text-base font-bold text-slate-900 dark:text-slate-100">
                5% cripto
              </p>
            </div>
            <div className="rounded-lg border border-slate-200 bg-white p-3 dark:border-slate-700 dark:bg-slate-800">
              <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                Scenario di crollo
              </p>
              <p className="mt-0.5 font-mono text-base font-bold text-red-600 dark:text-red-400">
                -80%
              </p>
            </div>
            <div className="rounded-lg border border-slate-200 bg-white p-3 dark:border-slate-700 dark:bg-slate-800">
              <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                Impatto sul portafoglio totale
              </p>
              <p className="mt-0.5 font-mono text-base font-bold text-red-600 dark:text-red-400">
                -4%
              </p>
            </div>
          </div>
        </div>
      </article>

      {/* ================================================================= */}
      {/* SEZIONE 3 — COSA DICONO LE ISTITUZIONI                            */}
      {/* ================================================================= */}
      <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-700 dark:bg-slate-800 sm:p-6">
        <div className="flex items-center gap-2.5">
          <span
            aria-hidden="true"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-700 dark:bg-slate-700 dark:text-[#C4A55A]"
          >
            <Building2 className="h-4 w-4" />
          </span>
          <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 sm:text-lg">
            3. Cosa dicono le istituzioni
          </h2>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
          {INSTITUTION_GUIDANCES.map((inst) => (
            <div
              key={inst.name}
              className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-700 dark:bg-slate-900/40"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  {inst.name}
                </span>
                <span className="rounded-md bg-blue-50 px-2 py-0.5 font-mono text-xs font-semibold text-blue-700 dark:bg-[#C4A55A]/15 dark:text-[#C4A55A]">
                  {inst.allocation}
                </span>
              </div>
              <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                {inst.text}
              </p>
            </div>
          ))}
        </div>

        {/* Citazione autorità di vigilanza */}
        <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50/70 p-4 dark:border-[#C4A55A]/40 dark:bg-[#C4A55A]/10">
          <div className="flex items-start gap-2.5">
            <Landmark
              className="mt-0.5 h-4 w-4 shrink-0 text-amber-800 dark:text-[#C4A55A]"
              aria-hidden="true"
            />
            <p className="text-sm leading-relaxed font-medium text-amber-950 dark:text-[#D4A574]">
              Le autorità di vigilanza europee (ESMA, EBA, EIOPA) e CONSOB
              ricordano che le cripto-attività presentano rischi elevati e
              tutele limitate per i risparmiatori.
            </p>
          </div>
        </div>

        <p className="mt-3 text-xs italic text-slate-500 dark:text-slate-400">
          Nota: Queste sono indicazioni per investitori istituzionali, non
          consigli personalizzati.
        </p>
      </article>

      {/* ================================================================= */}
      {/* SEZIONE 4 — COME ENTRARE (SE DECIDI)                              */}
      {/* ================================================================= */}
      <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-700 dark:bg-slate-800 sm:p-6">
        <div className="flex items-center gap-2.5">
          <span
            aria-hidden="true"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300"
          >
            <ShieldAlert className="h-4 w-4" />
          </span>
          <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 sm:text-lg">
            4. Come entrare (se decidi)
          </h2>
        </div>

        <div className="mt-4 space-y-3 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
          <p>
            Se decidi di investire in cripto, usa un ETF regolamentato (es.
            iShares Bitcoin Trust - IBIT, o Fidelity Wise Origin Bitcoin Fund -
            FBTC), acquistabile dal tuo broker in regime amministrato.
          </p>
          <p>
            Non comprare criptovalute &apos;sfuse&apos; su exchange oscuri: sono
            rischiose e poco trasparenti.
          </p>
          <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-3.5 text-sm text-slate-700 dark:border-slate-700 dark:bg-slate-900/40 dark:text-slate-300">
            La percentuale massima consigliata per un profilo come il tuo è 1-2%
            del patrimonio investito. Non è un consiglio personalizzato: è
            un&apos;indicazione generale basata sulle raccomandazioni delle
            principali istituzioni finanziarie.
          </div>
        </div>
      </article>

      {/* ================================================================= */}
      {/* SEZIONE 5 — COSA NON FARE                                         */}
      {/* ================================================================= */}
      <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-700 dark:bg-slate-800 sm:p-6">
        <div className="flex items-center gap-2.5">
          <span
            aria-hidden="true"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-red-50 text-red-600 dark:bg-red-500/15 dark:text-red-400"
          >
            <Ban className="h-4 w-4" />
          </span>
          <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 sm:text-lg">
            5. Cosa non fare
          </h2>
        </div>

        <ul className="mt-4 space-y-2.5">
          {DO_NOT_LIST.map((rule) => (
            <li
              key={rule}
              className="flex items-start gap-2.5 rounded-xl border border-red-100 bg-red-50/50 px-3.5 py-2.5 text-sm text-slate-800 dark:border-red-500/20 dark:bg-red-950/20 dark:text-slate-200"
            >
              <Ban
                className="mt-0.5 h-4 w-4 shrink-0 text-red-600 dark:text-red-400"
                aria-hidden="true"
              />
              <span>{rule}</span>
            </li>
          ))}
        </ul>
      </article>

      {/* Pulsante Secondary "Ho capito" in fondo → torna alla Dashboard */}
      <div className="flex items-center justify-end pt-1">
        <button
          type="button"
          onClick={onClose}
          className="inline-flex min-h-[42px] cursor-pointer items-center gap-2 rounded-lg border border-slate-300 bg-white px-5 py-2 text-sm font-semibold text-slate-700 shadow-2xs transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-200 dark:hover:bg-slate-600 dark:hover:text-white dark:focus-visible:outline-[#C4A55A]"
        >
          <Check className="h-4 w-4" aria-hidden="true" />
          <span>Ho capito</span>
        </button>
      </div>
    </section>
  );
}
