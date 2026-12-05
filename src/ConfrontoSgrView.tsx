import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { HelpCircle, Landmark, MessageSquareText } from 'lucide-react';
import {
  SGR_DISCLAIMER,
  SGR_ETF_EQUIVALENT_TER_PCT,
  SGR_GLOBAL_BALANCED_AVG_RETURN_PCT,
  SGR_REFERENCES,
} from './sgrData';

export interface ConfrontoSgrRowInput {
  categoria: string;
  valoreAttuale: number;
  costoAnnuoPct: number;
}

interface ConfrontoSgrViewProps {
  portfolioName: string;
  portfolioOwner?: string;
  rows: ConfrontoSgrRowInput[];
  rendimentoPortafoglioPct: number;
  tradingMode: boolean;
  formatEuro: (value: number) => string;
  formatPercent: (value: number, signed?: boolean) => string;
}

type GlossaryTerm = 'TER' | 'Azioni' | 'Obbligazioni' | 'VWCE' | 'AGGH' | '60/40';

const SGR_GLOSSARY: Record<GlossaryTerm, string> = {
  TER: 'Total Expense Ratio: il costo annuo del fondo, in percentuale. Più è basso, meglio è.',
  Azioni: 'Quote di aziende. Possono crescere molto, ma oscillano di più.',
  Obbligazioni:
    'Prestiti a Stati o aziende. Rendono meno delle azioni, ma sono più stabili.',
  VWCE: "ETF che investe in ~3.700 aziende di tutto il mondo. È il 'motore' del portafoglio.",
  AGGH: 'ETF che investe in obbligazioni globali. Serve a stabilizzare il portafoglio.',
  '60/40':
    '60% del denaro in azioni, 40% in obbligazioni. È il classico portafoglio bilanciato.',
};

interface GlossaryHelpIconProps {
  term: GlossaryTerm;
}

function GlossaryHelpIcon({ term }: GlossaryHelpIconProps) {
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

  const updatePosition = useCallback(() => {
    const btn = triggerRef.current;
    if (!btn) return;
    const rect = btn.getBoundingClientRect();
    const halfWidth = 128;
    const clampedLeft = Math.min(
      Math.max(rect.left + rect.width / 2, halfWidth + 12),
      window.innerWidth - halfWidth - 12
    );
    const showBelow = rect.top < 180;
    setCoords({
      left: clampedLeft,
      top: showBelow ? rect.bottom + 8 : rect.top - 8,
      placement: showBelow ? 'bottom' : 'top',
    });
  }, []);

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

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopImmediatePropagation();
        setIsPinned(false);
        setIsHovered(false);
      }
    };

    const handleScrollOrResize = () => {
      setIsPinned(false);
      setIsHovered(false);
    };

    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('touchstart', handleOutside, { passive: true });
    window.addEventListener('keydown', handleKeyDown, true);
    window.addEventListener('scroll', handleScrollOrResize, true);
    window.addEventListener('resize', handleScrollOrResize);

    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('touchstart', handleOutside);
      window.removeEventListener('keydown', handleKeyDown, true);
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
        className="fixed z-[60] w-[256px] rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-left text-xs font-normal leading-relaxed text-slate-700 shadow-lg dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
      >
        <p className="font-semibold text-slate-900 dark:text-[#C4A55A]">{term}</p>
        <p className="mt-0.5">{SGR_GLOSSARY[term]}</p>
      </div>
    ) : null;

  return (
    <span
      ref={containerRef}
      className="relative ml-0.5 inline-flex shrink-0 items-center align-middle"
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
        aria-label={`Spiegazione ${term}`}
        aria-expanded={isVisible}
        onTouchStart={() => {
          lastTouchTimeRef.current = Date.now();
        }}
        onClick={(e) => {
          e.stopPropagation();
          updatePosition();
          setIsPinned((prev) => !prev);
        }}
        onFocus={() => {
          updatePosition();
          setIsHovered(true);
        }}
        onBlur={() => {
          setIsHovered(false);
        }}
        className="inline-flex h-4 w-4 cursor-help items-center justify-center rounded-full text-slate-400 transition-colors hover:text-slate-700 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-slate-900 dark:text-slate-500 dark:hover:text-[#C4A55A] dark:focus-visible:outline-[#C4A55A]"
      >
        <HelpCircle className="h-3.5 w-3.5" aria-hidden="true" />
      </button>
      {tooltipNode &&
        typeof document !== 'undefined' &&
        createPortal(tooltipNode, document.body)}
    </span>
  );
}

interface SgrPresentation {
  displayName: string;
  renderSubtitle: () => React.ReactNode;
  renderAllocation: () => React.ReactNode;
}

const SGR_PRESENTATION_BY_ID: Record<string, SgrPresentation> = {
  vnga60: {
    displayName: 'Vanguard LifeStrategy 60',
    renderSubtitle: () => (
      <>
        Bilanciato pronto all&apos;uso: 60% azioni
        <GlossaryHelpIcon term="Azioni" />, 40% obbligazioni
        <GlossaryHelpIcon term="Obbligazioni" />. Costo annuo 0,25%.
      </>
    ),
    renderAllocation: () => (
      <span className="inline-flex flex-wrap items-center gap-x-1">
        <span>
          60% azioni
          <GlossaryHelpIcon term="Azioni" />
        </span>
        <span className="text-slate-400">/</span>
        <span>
          40% obbligazioni
          <GlossaryHelpIcon term="Obbligazioni" />
        </span>
      </span>
    ),
  },
  aor: {
    displayName: 'iShares Core Growth Allocation',
    renderSubtitle: () => (
      <>
        Bilanciato pronto all&apos;uso (BlackRock): 60% azioni
        <GlossaryHelpIcon term="Azioni" />, 40% obbligazioni
        <GlossaryHelpIcon term="Obbligazioni" />. Costo annuo 0,25%.
      </>
    ),
    renderAllocation: () => (
      <span className="inline-flex flex-wrap items-center gap-x-1">
        <span>
          60% azioni
          <GlossaryHelpIcon term="Azioni" />
        </span>
        <span className="text-slate-400">/</span>
        <span>
          40% obbligazioni
          <GlossaryHelpIcon term="Obbligazioni" />
        </span>
      </span>
    ),
  },
  'bilanciato-bancario': {
    displayName: 'Fondo bilanciato bancario tipico',
    renderSubtitle: () => (
      <>
        Quello che la banca ti propone di solito (Eurizon, Pioneer, Anima).
        Costo annuo 1,5-2,0%.
      </>
    ),
    renderAllocation: () => (
      <span className="inline-flex flex-wrap items-center gap-x-1">
        <span>
          40% azioni
          <GlossaryHelpIcon term="Azioni" />
        </span>
        <span className="text-slate-400">/</span>
        <span>
          55% obbligazioni
          <GlossaryHelpIcon term="Obbligazioni" />
        </span>
        <span className="text-slate-400">/</span>
        <span>5% liquidità</span>
      </span>
    ),
  },
  'fai-da-te-60-40': {
    displayName: 'Fai da te con 2 ETF',
    renderSubtitle: () => (
      <>
        60% azioni
        <GlossaryHelpIcon term="Azioni" /> globali (VWCE
        <GlossaryHelpIcon term="VWCE" />) + 40% obbligazioni
        <GlossaryHelpIcon term="Obbligazioni" /> (AGGH
        <GlossaryHelpIcon term="AGGH" />
        ). Costo annuo 0,12%.
      </>
    ),
    renderAllocation: () => (
      <span className="inline-flex flex-wrap items-center gap-x-1">
        <span>
          60% azioni
          <GlossaryHelpIcon term="Azioni" /> (VWCE
          <GlossaryHelpIcon term="VWCE" />)
        </span>
        <span className="text-slate-400">/</span>
        <span>
          40% obbligazioni
          <GlossaryHelpIcon term="Obbligazioni" /> (AGGH
          <GlossaryHelpIcon term="AGGH" />)
        </span>
      </span>
    ),
  },
};

export function ConfrontoSgrView({
  portfolioName,
  portfolioOwner,
  rows,
  rendimentoPortafoglioPct,
  tradingMode,
  formatEuro,
  formatPercent,
}: ConfrontoSgrViewProps) {
  const portfolioMetrics = useMemo(() => {
    let valoreTotale = 0;
    let azioniValue = 0;
    let obbligazioniValue = 0;
    let altroValue = 0;
    let weightedTerSum = 0;

    for (const row of rows) {
      const val = Number.isFinite(row.valoreAttuale)
        ? Math.max(0, row.valoreAttuale)
        : 0;
      const ter = Number.isFinite(row.costoAnnuoPct)
        ? Math.max(0, row.costoAnnuoPct)
        : 0;

      valoreTotale += val;
      weightedTerSum += ter * val;

      if (row.categoria === 'Azioni') {
        azioniValue += val;
      } else if (row.categoria === 'Obbligazioni') {
        obbligazioniValue += val;
      } else {
        altroValue += val;
      }
    }

    const terMedioPonderato =
      valoreTotale > 0 ? weightedTerSum / valoreTotale : 0;

    if (valoreTotale <= 0) {
      return {
        valoreTotale: 0,
        terMedioPonderato: 0,
        azioniPctExact: 0,
        azioniPct: 0,
        obbligazioniPct: 0,
        altroPct: 0,
      };
    }

    const azioniPctExact = (azioniValue / valoreTotale) * 100;
    const obbligazioniPctExact = (obbligazioniValue / valoreTotale) * 100;
    const azioniPct = Math.round(azioniPctExact);
    let obbligazioniPct = Math.round(obbligazioniPctExact);
    let altroPct = 0;

    if (altroValue > 0) {
      altroPct = Math.max(0, 100 - azioniPct - obbligazioniPct);
      if (azioniPct + obbligazioniPct > 100) {
        obbligazioniPct = Math.max(0, 100 - azioniPct);
        altroPct = 0;
      }
    } else if (azioniPct + obbligazioniPct !== 100) {
      obbligazioniPct = Math.max(0, 100 - azioniPct);
    }

    return {
      valoreTotale,
      terMedioPonderato,
      azioniPctExact,
      azioniPct,
      obbligazioniPct,
      altroPct,
    };
  }, [rows]);

  const renderPortfolioAllocation = () => {
    const { valoreTotale, azioniPct, obbligazioniPct, altroPct } =
      portfolioMetrics;
    if (valoreTotale <= 0) {
      return <span className="text-slate-400">Portafoglio vuoto</span>;
    }

    const segments: React.ReactNode[] = [];
    if (azioniPct > 0) {
      segments.push(
        <span key="azioni">
          {azioniPct}% azioni
          <GlossaryHelpIcon term="Azioni" />
        </span>
      );
    }
    if (obbligazioniPct > 0) {
      segments.push(
        <span key="obbligazioni">
          {obbligazioniPct}% obbligazioni
          <GlossaryHelpIcon term="Obbligazioni" />
        </span>
      );
    }
    if (altroPct > 0) {
      segments.push(<span key="altro">{altroPct}% altro</span>);
    }

    if (segments.length === 0) {
      return <span>0%</span>;
    }

    return (
      <span className="inline-flex flex-wrap items-center gap-x-1">
        {segments.map((seg, idx) => (
          <React.Fragment key={idx}>
            {idx > 0 && <span className="text-slate-400">/</span>}
            {seg}
          </React.Fragment>
        ))}
      </span>
    );
  };

  const automaticComments = useMemo<React.ReactNode[]>(() => {
    const comments: React.ReactNode[] = [];
    const { valoreTotale, terMedioPonderato, azioniPctExact, azioniPct } =
      portfolioMetrics;

    // 1. Commento sui costi (TER)
    if (valoreTotale > 0) {
      if (terMedioPonderato > 1.0) {
        const extraCostEuro =
          ((terMedioPonderato - SGR_ETF_EQUIVALENT_TER_PCT) / 100) *
          valoreTotale;
        comments.push(
          <span key="costs-high">
            Stai pagando{' '}
            <strong className="font-semibold text-slate-900 dark:text-slate-100">
              {formatPercent(terMedioPonderato)}
            </strong>{' '}
            di costi all&apos;anno (TER
            <GlossaryHelpIcon term="TER" />
            ). Un portafoglio di ETF con la stessa allocazione costerebbe{' '}
            <strong className="font-semibold text-slate-900 dark:text-slate-100">~0,15%</strong>. Su{' '}
            <strong className="font-semibold text-slate-900 dark:text-slate-100">
              {formatEuro(valoreTotale)}
            </strong>{' '}
            investiti, la differenza è di{' '}
            <strong className="font-semibold text-slate-900 dark:text-slate-100">
              {formatEuro(extraCostEuro)}/anno
            </strong>
            .
          </span>
        );
      } else if (terMedioPonderato < 0.5) {
        comments.push(
          <span key="costs-low">
            I tuoi costi sono bassi (
            <strong className="font-semibold text-slate-900 dark:text-slate-100">
              {formatPercent(terMedioPonderato)}
            </strong>
            ). Ottimo: più soldi restano a te.
          </span>
        );
      } else {
        const extraCostEuro =
          ((terMedioPonderato - SGR_ETF_EQUIVALENT_TER_PCT) / 100) *
          valoreTotale;
        comments.push(
          <span key="costs-mid">
            I tuoi costi annui sono pari a{' '}
            <strong className="font-semibold text-slate-900 dark:text-slate-100">
              {formatPercent(terMedioPonderato)}
            </strong>
            : più bassi di un fondo bancario tipico (
            <strong className="font-semibold text-slate-900 dark:text-slate-100">~1,75%</strong>),
            ma con ETF a basso costo (~0,15%) potresti risparmiare circa{' '}
            <strong className="font-semibold text-slate-900 dark:text-slate-100">
              {formatEuro(extraCostEuro)}/anno
            </strong>
            .
          </span>
        );
      }
    } else {
      comments.push(
        <span key="costs-empty">
          Aggiungi almeno uno strumento al portafoglio per calcolare allocazione,
          costi annui (TER
          <GlossaryHelpIcon term="TER" />) e potenziale risparmio.
        </span>
      );
    }

    // 2. Commento sul rendimento stimato
    if (rendimentoPortafoglioPct < 5) {
      comments.push(
        <span key="return-low">
          Il tuo rendimento stimato (
          <strong className="font-semibold text-slate-900 dark:text-slate-100">
            {formatPercent(rendimentoPortafoglioPct)}
          </strong>
          ) è sotto la media dei bilanciati globali (
          <strong className="font-semibold text-slate-900 dark:text-slate-100">
            ~{SGR_GLOBAL_BALANCED_AVG_RETURN_PCT.toFixed(1).replace('.', ',')}%
          </strong>
          ).
        </span>
      );
    } else if (rendimentoPortafoglioPct >= SGR_GLOBAL_BALANCED_AVG_RETURN_PCT) {
      comments.push(
        <span key="return-high">
          Il tuo rendimento stimato (
          <strong className="font-semibold text-slate-900 dark:text-slate-100">
            {formatPercent(rendimentoPortafoglioPct)}
          </strong>
          ) è in linea o superiore alla media dei bilanciati globali (
          <strong className="font-semibold text-slate-900 dark:text-slate-100">~6,5%</strong>).
        </span>
      );
    } else {
      comments.push(
        <span key="return-mid">
          Il tuo rendimento stimato (
          <strong className="font-semibold text-slate-900 dark:text-slate-100">
            {formatPercent(rendimentoPortafoglioPct)}
          </strong>
          ) è vicino alla media dei bilanciati globali (
          <strong className="font-semibold text-slate-900 dark:text-slate-100">~6,5%</strong>).
        </span>
      );
    }

    // 3. Commento sull'allocazione rispetto al 60/40
    if (valoreTotale > 0) {
      if (azioniPctExact > 60) {
        comments.push(
          <span key="alloc-aggressive">
            Sei più aggressivo del classico{' '}
            <strong className="font-semibold text-slate-900 dark:text-slate-100">60/40</strong>
            <GlossaryHelpIcon term="60/40" /> (
            <strong className="font-semibold text-slate-900 dark:text-slate-100">
              {azioniPct}% azioni
            </strong>
            ). Va bene se hai un orizzonte lungo (
            <strong className="font-semibold text-slate-900 dark:text-slate-100">10+ anni</strong>).
          </span>
        );
      } else if (azioniPctExact < 60) {
        comments.push(
          <span key="alloc-conservative">
            Sei più conservativo del classico{' '}
            <strong className="font-semibold text-slate-900 dark:text-slate-100">60/40</strong>
            <GlossaryHelpIcon term="60/40" /> (
            <strong className="font-semibold text-slate-900 dark:text-slate-100">
              {azioniPct}% azioni
            </strong>
            ). Va bene se hai un orizzonte breve (
            <strong className="font-semibold text-slate-900 dark:text-slate-100">
              meno di 5 anni
            </strong>
            ).
          </span>
        );
      } else {
        comments.push(
          <span key="alloc-balanced">
            La tua quota di azioni (
            <strong className="font-semibold text-slate-900 dark:text-slate-100">60%</strong>)
            coincide con il classico{' '}
            <strong className="font-semibold text-slate-900 dark:text-slate-100">60/40</strong>
            <GlossaryHelpIcon term="60/40" />, un buon equilibrio tra crescita e
            stabilità.
          </span>
        );
      }
    }

    // 4. Sintesi rispetto al "Fai da te con 2 ETF" (VWCE + AGGH)
    const diyRef = SGR_REFERENCES[SGR_REFERENCES.length - 1];
    if (diyRef) {
      const diffVsDiy = diyRef.rendimentoAnnuoPct - rendimentoPortafoglioPct;
      if (diffVsDiy > 0.05) {
        comments.push(
          <span key="diy-gap">
            Rispetto al <strong className="font-semibold text-slate-900 dark:text-slate-100">Fai da te con 2 ETF</strong>{' '}
            (VWCE
            <GlossaryHelpIcon term="VWCE" /> + AGGH
            <GlossaryHelpIcon term="AGGH" />, costo{' '}
            <strong className="font-semibold text-slate-900 dark:text-slate-100">0,12%</strong>), la
            differenza stimata di rendimento è{' '}
            <strong className="font-semibold text-slate-900 dark:text-slate-100">
              {formatPercent(diffVsDiy, true)}
            </strong>{' '}
            all&apos;anno.
          </span>
        );
      } else if (diffVsDiy < -0.05) {
        comments.push(
          <span key="diy-beat">
            Il tuo rendimento stimato supera di{' '}
            <strong className="font-semibold text-slate-900 dark:text-slate-100">
              {formatPercent(Math.abs(diffVsDiy))}
            </strong>{' '}
            all&apos;anno il{' '}
            <strong className="font-semibold text-slate-900 dark:text-slate-100">
              Fai da te con 2 ETF
            </strong>{' '}
            (VWCE
            <GlossaryHelpIcon term="VWCE" /> + AGGH
            <GlossaryHelpIcon term="AGGH" />
            ).
          </span>
        );
      } else {
        comments.push(
          <span key="diy-aligned">
            Il tuo rendimento stimato è in linea con il{' '}
            <strong className="font-semibold text-slate-900 dark:text-slate-100">
              Fai da te con 2 ETF
            </strong>{' '}
            (VWCE
            <GlossaryHelpIcon term="VWCE" /> + AGGH
            <GlossaryHelpIcon term="AGGH" />, rendimento{' '}
            <strong className="font-semibold text-slate-900 dark:text-slate-100">~6,8%</strong>).
          </span>
        );
      }
    }

    return comments;
  }, [portfolioMetrics, rendimentoPortafoglioPct, formatEuro, formatPercent]);

  return (
    <section
      id="confronto-sgr"
      aria-label="Confronto con il mercato (4 SGR)"
      className={tradingMode ? 'space-y-3' : 'space-y-5'}
    >
      {/* Intestazione */}
      <div>
        <div className="flex items-center gap-2">
          <Landmark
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
            Confronto con il mercato –{' '}
            <span className="font-normal text-slate-500 dark:text-slate-400">
              {portfolioName}
              {portfolioOwner ? ` (${portfolioOwner})` : ''}
            </span>
          </h2>
        </div>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Confronta il tuo portafoglio con 4 riferimenti di mercato.{' '}
          {SGR_DISCLAIMER}
        </p>
      </div>

      {/* Tabella comparativa a 5 righe */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-800">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-100 text-xs font-semibold text-slate-700 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-200">
                <th className="px-4 py-3">Nome</th>
                <th className="px-4 py-3">Allocazione</th>
                <th className="px-4 py-3 text-right">
                  <span className="inline-flex items-center justify-end gap-0.5">
                    <span>TER (%)</span>
                    <GlossaryHelpIcon term="TER" />
                  </span>
                </th>
                <th className="px-4 py-3 text-right">
                  Rendimento annuo stimato (%)
                </th>
                <th className="px-4 py-3 text-right">
                  Differenza vs tuo portafoglio
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-700">
              {/* Riga 1: Portafoglio attivo */}
              <tr className="bg-blue-50/50 dark:bg-[#C4A55A]/10">
                <td className="px-4 py-3.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-slate-900 dark:text-slate-100">
                      {portfolioName}
                    </span>
                    <span className="inline-flex items-center rounded-full border border-blue-200 bg-blue-100 px-2 py-0.5 text-xs font-semibold text-blue-800 dark:border-[#C4A55A]/50 dark:bg-[#C4A55A]/20 dark:text-[#C4A55A]">
                      Il tuo
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                    Il tuo portafoglio attuale
                  </p>
                </td>
                <td className="px-4 py-3.5 text-slate-700 dark:text-slate-300">
                  {renderPortfolioAllocation()}
                </td>
                <td className="px-4 py-3.5 text-right font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                  {formatPercent(portfolioMetrics.terMedioPonderato)}
                </td>
                <td className="px-4 py-3.5 text-right font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                  {formatPercent(rendimentoPortafoglioPct)}
                </td>
                <td className="px-4 py-3.5 text-right font-mono tabular-nums text-slate-400 dark:text-slate-500">
                  —
                </td>
              </tr>

              {/* Righe 2-5: 4 riferimenti SGR */}
              {SGR_REFERENCES.map((ref) => {
                const presentation = SGR_PRESENTATION_BY_ID[ref.id];
                const diffPct =
                  ref.rendimentoAnnuoPct - rendimentoPortafoglioPct;
                const isHigher = diffPct > 0.004;
                const isLower = diffPct < -0.004;

                return (
                  <tr
                    key={ref.id}
                    className="transition-colors hover:bg-slate-50/80 dark:odd:bg-slate-800/50 dark:even:bg-slate-800 dark:hover:bg-slate-700/60"
                  >
                    <td className="px-4 py-3.5">
                      <p className="font-medium text-slate-900 dark:text-slate-100">
                        {presentation ? presentation.displayName : ref.nome}
                      </p>
                      <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                        {presentation ? presentation.renderSubtitle() : ref.tipo}
                      </p>
                    </td>
                    <td className="px-4 py-3.5 text-slate-700 dark:text-slate-300">
                      {presentation
                        ? presentation.renderAllocation()
                        : ref.allocazione}
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono tabular-nums text-slate-800 dark:text-slate-200">
                      {ref.terLabel}
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono font-medium tabular-nums text-slate-900 dark:text-slate-100">
                      {ref.rendimentoLabel}
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono tabular-nums">
                      <span
                        className={
                          isHigher
                            ? 'font-semibold text-emerald-700 dark:text-green-400'
                            : isLower
                              ? 'font-semibold text-red-700 dark:text-red-400'
                              : 'font-medium text-slate-500 dark:text-slate-400'
                        }
                      >
                        {formatPercent(diffPct, true)}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <div className="border-t border-slate-100 bg-slate-50/70 px-4 py-2.5 text-xs text-slate-500 dark:border-slate-700 dark:bg-slate-900/50 dark:text-slate-400">
          {SGR_DISCLAIMER} I dati dei riferimenti rappresentano stime storiche a
          10 anni indicative (al netto dei costi per il bilanciato bancario).
        </div>
      </div>

      {/* Box Commento automatico */}
      <div
        className={`rounded-xl border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-800 ${
          tradingMode ? 'p-3' : 'p-5'
        }`}
      >
        <div className="flex items-center gap-2">
          <MessageSquareText
            className="h-4 w-4 shrink-0 text-blue-600 dark:text-[#C4A55A]"
            aria-hidden="true"
          />
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Commento automatico
          </h3>
        </div>
        <ul className="mt-3 space-y-2 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
          {automaticComments.map((sentence, idx) => (
            <li key={idx} className="flex items-start gap-2">
              <span
                aria-hidden="true"
                className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-blue-500 dark:bg-[#C4A55A]"
              />
              <span>{sentence}</span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
