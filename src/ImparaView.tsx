import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Compass,
  FileText,
  Globe,
  HelpCircle,
  Percent,
  RotateCcw,
  Scale,
  Search,
  Shield,
  X,
} from 'lucide-react';
import {
  GLOSSARY_ITEMS,
  IMPARA_CARDS,
  RISK_QUIZ_QUESTIONS,
  evaluateRiskProfile,
  type ImparaCard,
} from './imparaData';

interface ImparaViewProps {
  tradingMode: boolean;
  portfolioTerPct?: number | null;
  portfolioSogliaScostamento?: number;
}

const CARD_ICONS: Record<
  ImparaCard['iconKey'],
  React.ComponentType<{ className?: string; 'aria-hidden'?: boolean }>
> = {
  globe: Globe,
  percent: Percent,
  shield: Shield,
  file: FileText,
  scale: Scale,
};

export function ImparaView({
  tradingMode,
  portfolioTerPct,
  portfolioSogliaScostamento,
}: ImparaViewProps) {
  // 1. Glossario state
  const [glossaryQuery, setGlossaryQuery] = useState('');
  const [expandedGlossaryIds, setExpandedGlossaryIds] = useState<Set<string>>(
    () => new Set()
  );

  // 2. Schede Impara modal state
  const [activeCard, setActiveCard] = useState<ImparaCard | null>(null);

  // 3. Quiz Profilo di Rischio state
  const [quizAnswers, setQuizAnswers] = useState<Record<number, number>>({});
  const [quizSubmitted, setQuizSubmitted] = useState(false);

  // Close article modal on Escape
  useEffect(() => {
    if (!activeCard) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setActiveCard(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [activeCard]);

  const filteredGlossary = useMemo(() => {
    const q = glossaryQuery.trim().toLowerCase();
    if (!q) return GLOSSARY_ITEMS;
    return GLOSSARY_ITEMS.filter(
      (item) =>
        item.term.toLowerCase().includes(q) ||
        item.fullName.toLowerCase().includes(q) ||
        item.definition.toLowerCase().includes(q) ||
        item.example.toLowerCase().includes(q)
    );
  }, [glossaryQuery]);

  const toggleGlossaryItem = (id: string) => {
    setExpandedGlossaryIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  const answeredCount = Object.keys(quizAnswers).length;
  const allQuestionsAnswered = answeredCount === RISK_QUIZ_QUESTIONS.length;
  const quizTotalScore = useMemo(
    () =>
      Object.values(quizAnswers).reduce(
        (sum: number, score: number) => sum + score,
        0
      ),
    [quizAnswers]
  );
  const quizResult = useMemo(
    () => (quizSubmitted ? evaluateRiskProfile(quizTotalScore) : null),
    [quizSubmitted, quizTotalScore]
  );

  const handleSelectOption = (questionId: number, score: number) => {
    setQuizAnswers((prev) => ({ ...prev, [questionId]: score }));
    if (quizSubmitted) {
      setQuizSubmitted(false);
    }
  };

  const handleResetQuiz = () => {
    setQuizAnswers({});
    setQuizSubmitted(false);
  };

  const scrollToSection = (sectionId: string) => {
    const el = document.getElementById(sectionId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const getResultBadgeClasses = (
    profileId: 'conservativo' | 'bilanciato' | 'aggressivo'
  ) => {
    if (profileId === 'conservativo') {
      return 'border-blue-200 bg-blue-50 text-blue-800 dark:border-blue-500/40 dark:bg-blue-950/50 dark:text-blue-300';
    }
    if (profileId === 'bilanciato') {
      return 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-500/40 dark:bg-emerald-950/50 dark:text-emerald-300';
    }
    return 'border-amber-200 bg-amber-50 text-amber-900 dark:border-[#C4A55A]/45 dark:bg-[#C4A55A]/15 dark:text-[#D4A574]';
  };

  return (
    <section
      id="impara"
      aria-label="Sezione didattica Impara"
      className={tradingMode ? 'space-y-4' : 'space-y-6'}
    >
      {/* Intestazione */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="flex items-center gap-2.5">
            <BookOpen
              className="h-6 w-6 shrink-0 text-blue-600 dark:text-[#C4A55A]"
              aria-hidden="true"
            />
            <h2
              className={
                tradingMode
                  ? 'text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100'
                  : 'text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100'
              }
            >
              Impara
            </h2>
          </div>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Glossario rapido, guide pratiche da 5 minuti e quiz sul profilo di
            rischio per comprendere meglio il tuo portafoglio.
          </p>
        </div>

        {/* Scorciatoie sezioni */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => scrollToSection('impara-glossario')}
            className="cursor-pointer rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:border-blue-300 hover:bg-blue-50/50 hover:text-blue-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:border-[#C4A55A]/50 dark:hover:text-[#C4A55A]"
          >
            Glossario ({GLOSSARY_ITEMS.length})
          </button>
          <button
            type="button"
            onClick={() => scrollToSection('impara-schede')}
            className="cursor-pointer rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:border-blue-300 hover:bg-blue-50/50 hover:text-blue-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:border-[#C4A55A]/50 dark:hover:text-[#C4A55A]"
          >
            Schede ({IMPARA_CARDS.length})
          </button>
          <button
            type="button"
            onClick={() => scrollToSection('impara-quiz')}
            className="cursor-pointer rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:border-blue-300 hover:bg-blue-50/50 hover:text-blue-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:border-[#C4A55A]/50 dark:hover:text-[#C4A55A]"
          >
            Quiz rischio
          </button>
        </div>
      </div>

      {/* ================================================================= */}
      {/* SEZIONE 1: GLOSSARIO INTERATTIVO                                  */}
      {/* ================================================================= */}
      <div
        id="impara-glossario"
        className={`rounded-xl border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-800 ${
          tradingMode ? 'p-4' : 'p-5 sm:p-6'
        }`}
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              1. Glossario interattivo
            </h3>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Clicca su un termine o sull&apos;icona{' '}
              <span className="font-semibold">?</span> per leggere un esempio
              pratico.
            </p>
          </div>

          <div className="relative w-full sm:w-64">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="text"
              value={glossaryQuery}
              onChange={(e) => setGlossaryQuery(e.target.value)}
              placeholder="Cerca termine (es. TER, PAC)..."
              aria-label="Filtra termini del glossario"
              className="w-full rounded-lg border border-slate-300 bg-white py-2 pr-8 pl-9 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-100 dark:placeholder:text-slate-400 dark:focus:border-[#C4A55A] dark:focus:ring-[#C4A55A]/25"
            />
            {glossaryQuery && (
              <button
                type="button"
                onClick={() => setGlossaryQuery('')}
                aria-label="Cancella ricerca glossario"
                className="absolute top-1/2 right-2 -translate-y-1/2 cursor-pointer rounded p-0.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>

        {filteredGlossary.length === 0 ? (
          <div className="mt-4 rounded-xl border border-dashed border-slate-200 bg-slate-50 px-4 py-8 text-center text-sm text-slate-500 dark:border-slate-700 dark:bg-slate-900/40 dark:text-slate-400">
            Nessun termine trovato per &ldquo;{glossaryQuery}&rdquo;.
          </div>
        ) : (
          <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
            {filteredGlossary.map((item) => {
              const isExpanded = expandedGlossaryIds.has(item.id);
              return (
                <div
                  key={item.id}
                  className={`rounded-xl border transition-colors ${
                    isExpanded
                      ? 'border-blue-300 bg-blue-50/40 dark:border-[#C4A55A]/50 dark:bg-[#C4A55A]/10'
                      : 'border-slate-200 bg-slate-50/60 hover:border-slate-300 dark:border-slate-700 dark:bg-slate-900/40 dark:hover:border-slate-600'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => toggleGlossaryItem(item.id)}
                    aria-expanded={isExpanded}
                    className="flex w-full cursor-pointer items-start justify-between gap-3 p-3.5 text-left"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-bold text-slate-900 dark:text-slate-100">
                          {item.term}
                        </span>
                        <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                          {item.fullName}
                        </span>
                      </div>
                      <p className="mt-1 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                        {item.definition}
                      </p>
                    </div>

                    <span
                      title={item.example}
                      className="mt-0.5 inline-flex shrink-0 items-center gap-1 text-slate-400 dark:text-slate-400"
                    >
                      <HelpCircle
                        className="h-4 w-4 text-blue-600 dark:text-[#C4A55A]"
                        aria-hidden="true"
                      />
                      {isExpanded ? (
                        <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                      ) : (
                        <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                    </span>
                  </button>

                  {isExpanded && (
                    <div className="border-t border-blue-200/70 px-3.5 py-2.5 text-xs leading-relaxed text-slate-600 dark:border-slate-700 dark:text-slate-300">
                      <span className="font-semibold text-blue-800 dark:text-[#D4A574]">
                        Esempio pratico:{' '}
                      </span>
                      {item.example}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* ================================================================= */}
      {/* SEZIONE 2: SCHEDE "IMPARA" (5 MINUTI CIASCUNA)                    */}
      {/* ================================================================= */}
      <div
        id="impara-schede"
        className={`rounded-xl border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-800 ${
          tradingMode ? 'p-4' : 'p-5 sm:p-6'
        }`}
      >
        <div>
          <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            2. Schede &ldquo;Impara&rdquo;
          </h3>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Cinque letture brevi da 5 minuti ciascuna, collegate ai dati reali
            del tuo portafoglio.
          </p>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {IMPARA_CARDS.map((card) => {
            const Icon = CARD_ICONS[card.iconKey];
            return (
              <button
                key={card.id}
                type="button"
                onClick={() => setActiveCard(card)}
                className="group flex cursor-pointer flex-col justify-between rounded-xl border border-slate-200 bg-slate-50/70 p-4 text-left transition-all hover:border-blue-300 hover:bg-white hover:shadow-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:border-slate-700 dark:bg-slate-900/40 dark:hover:border-[#C4A55A]/60 dark:hover:bg-slate-800 dark:focus-visible:outline-[#C4A55A]"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-blue-100/80 text-blue-700 dark:bg-[#C4A55A]/20 dark:text-[#C4A55A]">
                      <Icon className="h-4 w-4" aria-hidden={true} />
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-2 py-0.5 text-[11px] font-medium text-slate-600 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-300">
                      <Clock className="h-3 w-3" aria-hidden="true" />
                      {card.readTime}
                    </span>
                  </div>

                  <h4 className="mt-3 text-sm font-bold leading-snug text-slate-900 group-hover:text-blue-700 dark:text-slate-100 dark:group-hover:text-[#C4A55A]">
                    {card.title}
                  </h4>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                    {card.teaser}
                  </p>
                </div>

                <div className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-blue-600 dark:text-[#C4A55A]">
                  <span>Leggi scheda</span>
                  <ArrowRight
                    className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5"
                    aria-hidden="true"
                  />
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* ================================================================= */}
      {/* SEZIONE 3: QUIZ PROFILO DI RISCHIO                                */}
      {/* ================================================================= */}
      <div
        id="impara-quiz"
        className={`rounded-xl border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-800 ${
          tradingMode ? 'p-4' : 'p-5 sm:p-6'
        }`}
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <span className="mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-blue-100/80 text-blue-700 dark:bg-[#C4A55A]/20 dark:text-[#C4A55A]">
              <Compass className="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                3. Quiz profilo di rischio
              </h3>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Rispondi alle 5 domande per scoprire il tuo profilo orientativo
                (Conservativo, Bilanciato o Aggressivo).
              </p>
            </div>
          </div>

          <span className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 font-mono text-xs font-medium text-slate-600 dark:border-slate-700 dark:bg-slate-900/50 dark:text-slate-300">
            {answeredCount}/{RISK_QUIZ_QUESTIONS.length} risposte
          </span>
        </div>

        {/* Risultato quiz */}
        {quizResult ? (
          <div className="mt-5 space-y-4">
            <div
              className={`rounded-xl border p-5 ${getResultBadgeClasses(quizResult.id)}`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="h-5 w-5 shrink-0" aria-hidden="true" />
                  <span className="text-xs font-semibold uppercase tracking-wide">
                    Il tuo profilo orientativo
                  </span>
                </div>
                <span className="font-mono text-xs font-semibold">
                  Punteggio: {quizTotalScore} / 15
                </span>
              </div>

              <h4 className="mt-2 text-xl font-bold">{quizResult.label}</h4>
              <p className="mt-2 text-sm leading-relaxed">
                {quizResult.description}
              </p>
              <p className="mt-2 text-xs leading-relaxed opacity-90">
                {quizResult.allocationHint}
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Quiz puramente didattico: non sostituisce la profilazione MiFID
                o una consulenza finanziaria professionale.
              </p>
              <button
                type="button"
                onClick={handleResetQuiz}
                className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-200 dark:hover:bg-slate-600"
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                <span>Rifai il quiz</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="mt-5 space-y-4">
            {RISK_QUIZ_QUESTIONS.map((q) => {
              const selectedScore = quizAnswers[q.id];
              return (
                <fieldset
                  key={q.id}
                  className="rounded-xl border border-slate-200 bg-slate-50/60 p-4 dark:border-slate-700 dark:bg-slate-900/40"
                >
                  <legend className="px-1 text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {q.id}. {q.question}
                  </legend>

                  <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-3">
                    {q.options.map((opt) => {
                      const isSelected = selectedScore === opt.score;
                      return (
                        <button
                          key={opt.label}
                          type="button"
                          onClick={() => handleSelectOption(q.id, opt.score)}
                          aria-pressed={isSelected}
                          className={`flex min-h-[42px] cursor-pointer items-center justify-between gap-2 rounded-lg border px-3.5 py-2 text-left text-xs font-medium transition-colors ${
                            isSelected
                              ? 'border-blue-600 bg-blue-50 text-blue-800 shadow-2xs dark:border-[#C4A55A] dark:bg-[#C4A55A]/15 dark:text-[#D4A574]'
                              : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 dark:hover:border-slate-500 dark:hover:bg-slate-700/60'
                          }`}
                        >
                          <span>{opt.label}</span>
                          {isSelected && (
                            <CheckCircle2
                              className="h-4 w-4 shrink-0 text-blue-600 dark:text-[#C4A55A]"
                              aria-hidden="true"
                            />
                          )}
                        </button>
                      );
                    })}
                  </div>
                </fieldset>
              );
            })}

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <button
                type="button"
                onClick={handleResetQuiz}
                disabled={answeredCount === 0}
                className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-200 dark:hover:bg-slate-600"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Rifai il quiz</span>
              </button>

              <button
                type="button"
                disabled={!allQuestionsAnswered}
                onClick={() => setQuizSubmitted(true)}
                className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-lg bg-blue-600 px-5 py-2 text-sm font-medium text-white shadow-xs transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-[#C4A55A] dark:text-slate-900 dark:hover:bg-[#D4A574]"
              >
                <span>Scopri il tuo profilo</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* ================================================================= */}
      {/* MODALE LETTURA SCHEDA "IMPARA"                                    */}
      {/* ================================================================= */}
      {activeCard && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="impara-card-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-4 backdrop-blur-[1px] dark:bg-black/70"
          onClick={() => setActiveCard(null)}
        >
          <div
            className="flex max-h-[85vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl dark:border-slate-700 dark:bg-slate-800"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header modale */}
            <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-6 py-4 dark:border-slate-700">
              <div className="min-w-0">
                <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                  <span className="inline-flex items-center gap-1 font-medium text-blue-600 dark:text-[#C4A55A]">
                    <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                    Scheda Impara
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1">
                    <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                    {activeCard.readTime}
                  </span>
                </div>
                <h3
                  id="impara-card-modal-title"
                  className="mt-1 text-lg font-bold leading-snug text-slate-900 dark:text-slate-100"
                >
                  {activeCard.title}
                </h3>
              </div>

              <button
                type="button"
                onClick={() => setActiveCard(null)}
                aria-label="Chiudi scheda"
                className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-700 dark:hover:text-slate-200"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            {/* Corpo scorrevole */}
            <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
              {/* Contesto reale dal portafoglio attivo se pertinente */}
              {activeCard.id === 'costi-vs-rendimento' &&
                typeof portfolioTerPct === 'number' &&
                Number.isFinite(portfolioTerPct) && (
                  <div className="rounded-xl border border-blue-200 bg-blue-50/70 px-4 py-3 text-xs text-blue-900 dark:border-[#C4A55A]/40 dark:bg-[#C4A55A]/10 dark:text-[#D4A574]">
                    <strong>Nel tuo portafoglio attivo:</strong> il costo annuo
                    medio ponderato (TER) attuale è{' '}
                    <span className="font-mono font-bold">
                      {portfolioTerPct.toLocaleString('it-IT', {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2,
                      })}
                      %
                    </span>
                    .
                  </div>
                )}

              {activeCard.id === 'regola-5-punti' &&
                typeof portfolioSogliaScostamento === 'number' &&
                Number.isFinite(portfolioSogliaScostamento) && (
                  <div className="rounded-xl border border-blue-200 bg-blue-50/70 px-4 py-3 text-xs text-blue-900 dark:border-[#C4A55A]/40 dark:bg-[#C4A55A]/10 dark:text-[#D4A574]">
                    <strong>Nel tuo portafoglio attivo:</strong> la soglia di
                    scostamento configurata è{' '}
                    <span className="font-mono font-bold">
                      ±
                      {portfolioSogliaScostamento.toLocaleString('it-IT', {
                        minimumFractionDigits: 1,
                        maximumFractionDigits: 1,
                      })}{' '}
                      p.p.
                    </span>
                  </div>
                )}

              {activeCard.sections.map((section, idx) => (
                <div key={idx} className="space-y-2.5">
                  {section.heading && (
                    <h4 className="text-base font-bold text-slate-900 dark:text-slate-100">
                      {section.heading}
                    </h4>
                  )}
                  {section.paragraphs &&
                    section.paragraphs.map((p, pIdx) => (
                      <p key={pIdx}>{p}</p>
                    ))}
                  {section.bullets && section.bullets.length > 0 && (
                    <ul className="list-disc space-y-1.5 pl-5">
                      {section.bullets.map((b, bIdx) => (
                        <li key={bIdx}>{b}</li>
                      ))}
                    </ul>
                  )}
                  {section.callout && (
                    <div className="rounded-xl border border-amber-200 bg-amber-50/80 px-4 py-3 text-xs font-medium leading-relaxed text-amber-950 dark:border-[#C4A55A]/40 dark:bg-[#C4A55A]/10 dark:text-[#D4A574]">
                      {section.callout}
                    </div>
                  )}
                </div>
              ))}
            </div>

            {/* Footer modale */}
            <div className="flex items-center justify-end border-t border-slate-200 px-6 py-3.5 dark:border-slate-700">
              <button
                type="button"
                onClick={() => setActiveCard(null)}
                className="inline-flex min-h-[38px] cursor-pointer items-center justify-center rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-blue-700 dark:bg-[#C4A55A] dark:text-slate-900 dark:hover:bg-[#D4A574]"
              >
                Chiudi
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
