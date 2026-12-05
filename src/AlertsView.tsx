import React, { useEffect, useMemo, useState } from 'react';
import { Bell, CheckCircle2, Info, Lightbulb, Target } from 'lucide-react';
import { ALERT_RULES_INFO, type PortfolioAlert } from './alerts';
import {
  calculateRebalanceDistribution,
  FREQUENZA_ACQUISTO_LABELS,
  isCategoryTargetKey,
  type TargetAllocationItem,
  type TargetPortfolioRow,
} from './rebalancing';
import { getCurrentYearMonthLocal } from './storico';

export interface PositionAdviceReminder {
  id: string;
  label: string;
  consiglio: string;
}

interface AlertsViewProps {
  portfolioId: string;
  portfolioName: string;
  portfolioOwner?: string;
  portfolioCreatedAt?: string;
  alerts: PortfolioAlert[];
  rows: TargetPortfolioRow[];
  targetAllocation: TargetAllocationItem[];
  sogliaScostamento: number;
  liquiditaResidua: number;
  liquiditaResiduaMese?: string;
  consideraQuoteIntere: boolean;
  tradingMode: boolean;
  consigliPosizioni?: PositionAdviceReminder[];
  consiglioPortafoglio?: string;
  onGoToPortfolio: () => void;
  onOpenTargetModal: () => void;
  onToggleConsideraQuoteIntere: (nextValue: boolean) => void;
  onUpdateLiquiditaResidua: (nextResiduo: number, mese: string) => void;
}

const formatItDecimal = (value: number, decimals = 1): string =>
  value.toLocaleString('it-IT', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });

const formatItEuro = (value: number): string =>
  `${value.toLocaleString('it-IT', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })} €`;

const formatCompactEuro = (value: number): string => {
  const isWhole = Math.abs(value - Math.round(value)) < 0.005;
  return `${value.toLocaleString('it-IT', {
    minimumFractionDigits: isWhole ? 0 : 2,
    maximumFractionDigits: isWhole ? 0 : 2,
  })}€`;
};

const round2 = (value: number): number =>
  Math.round((value + Number.EPSILON) * 100) / 100;

export function AlertsView({
  portfolioId,
  portfolioName,
  portfolioOwner,
  portfolioCreatedAt,
  alerts,
  rows,
  targetAllocation,
  sogliaScostamento,
  liquiditaResidua,
  liquiditaResiduaMese,
  consideraQuoteIntere,
  tradingMode,
  consigliPosizioni = [],
  consiglioPortafoglio = '',
  onGoToPortfolio,
  onOpenTargetModal,
  onToggleConsideraQuoteIntere,
  onUpdateLiquiditaResidua,
}: AlertsViewProps) {
  const [importoInput, setImportoInput] = useState<string>('600');
  const [appliedBaseImporto, setAppliedBaseImporto] = useState<number>(600);
  const [appliedCarryOver, setAppliedCarryOver] = useState<number>(0);
  const [hasCalculatedThisSession, setHasCalculatedThisSession] =
    useState<boolean>(false);
  const [importoError, setImportoError] = useState<string | null>(null);

  const currentMonth = getCurrentYearMonthLocal();

  // Residuo disponibile da un mese precedente (non si somma se generato nello stesso mese)
  const carryOverFromPrevMonth =
    liquiditaResidua > 0 && liquiditaResiduaMese !== currentMonth
      ? round2(liquiditaResidua)
      : 0;

  // Reset stato locale del calcolatore al cambio portafoglio
  useEffect(() => {
    setImportoInput('600');
    setAppliedBaseImporto(600);
    setAppliedCarryOver(0);
    setHasCalculatedThisSession(false);
    setImportoError(null);
  }, [portfolioId]);

  const effectiveImporto = useMemo(() => {
    const carry = hasCalculatedThisSession
      ? appliedCarryOver
      : carryOverFromPrevMonth;
    return round2(appliedBaseImporto + carry);
  }, [
    appliedBaseImporto,
    appliedCarryOver,
    carryOverFromPrevMonth,
    hasCalculatedThisSession,
  ]);

  const activeCarryOverShown = hasCalculatedThisSession
    ? appliedCarryOver
    : carryOverFromPrevMonth;

  const distribution = useMemo(() => {
    if (targetAllocation.length === 0) return null;
    return calculateRebalanceDistribution(
      rows,
      targetAllocation,
      effectiveImporto,
      sogliaScostamento,
      portfolioCreatedAt,
      new Date(),
      consideraQuoteIntere
    );
  }, [
    rows,
    targetAllocation,
    effectiveImporto,
    sogliaScostamento,
    portfolioCreatedAt,
    consideraQuoteIntere,
  ]);

  const handleCalculateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const normalized = importoInput.replace(',', '.').trim();
    const parsed = Number(normalized);
    if (!Number.isFinite(parsed) || parsed <= 0) {
      setImportoError('Inserisci un importo positivo in euro.');
      return;
    }
    setImportoError(null);

    // Aggiungi il residuo del mese precedente SOLO se non è già stato reinvestito in questo mese
    const carryToUse = carryOverFromPrevMonth;
    const totalToInvest = round2(parsed + carryToUse);

    setAppliedBaseImporto(parsed);
    setAppliedCarryOver(carryToUse);
    setHasCalculatedThisSession(true);

    if (targetAllocation.length > 0) {
      const nextDist = calculateRebalanceDistribution(
        rows,
        targetAllocation,
        totalToInvest,
        sogliaScostamento,
        portfolioCreatedAt,
        new Date(),
        consideraQuoteIntere
      );
      // Sovrascrive liquiditaResidua con il nuovo residuo (o 0 se toggle OFF / residuo 0),
      // resettando così il vecchio residuo appena reinvestito ed evitando doppi accumuli nello stesso mese
      const nextResidual = consideraQuoteIntere ? nextDist.totaleResiduo : 0;
      onUpdateLiquiditaResidua(nextResidual, currentMonth);
    }
  };

  const badgeResidual =
    consideraQuoteIntere && distribution && distribution.totaleResiduo > 0
      ? distribution.totaleResiduo
      : liquiditaResidua > 0
        ? liquiditaResidua
        : 0;

  const getSeverityVisual = (type: PortfolioAlert['type']) => {
    if (type === 'critical') {
      return {
        icon: '🔴',
        cardClass:
          'border-red-200 bg-red-50/40 dark:border-red-500/35 dark:bg-red-950/30',
        badgeClass:
          'bg-red-100 text-red-800 dark:bg-red-500/20 dark:text-red-300',
        badgeLabel: 'Critico',
      };
    }
    if (type === 'ok') {
      return {
        icon: '🟢',
        cardClass:
          'border-emerald-200 bg-emerald-50/40 dark:border-emerald-500/35 dark:bg-emerald-950/30',
        badgeClass:
          'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300',
        badgeLabel: 'Informativo',
      };
    }
    return {
      icon: '🟡',
      cardClass:
        'border-amber-200 bg-amber-50/40 dark:border-[#C4A55A]/40 dark:bg-[#C4A55A]/10',
      badgeClass:
        'bg-amber-100 text-amber-900 dark:bg-[#C4A55A]/20 dark:text-[#D4A574]',
      badgeLabel: 'Attenzione',
    };
  };

  return (
    <section
      id="avvisi"
      aria-label="Avvisi automatici del portafoglio"
      className={tradingMode ? 'space-y-3' : 'space-y-5'}
    >
      {/* Intestazione */}
      <div>
        <div className="flex items-center gap-2">
          <Bell
            className="h-6 w-6 shrink-0 text-amber-600 dark:text-[#C4A55A]"
            aria-hidden="true"
          />
          <h2
            className={
              tradingMode
                ? 'text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100'
                : 'text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100'
            }
          >
            Avvisi –{' '}
            <span className="font-normal text-slate-500 dark:text-slate-400">
              {portfolioName}
              {portfolioOwner ? ` (${portfolioOwner})` : ''}
            </span>
          </h2>
        </div>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Avvisi automatici basati sui dati del portafoglio. Non sono consigli di
          investimento.
        </p>
      </div>

      {/* Box Ribilanciamento (solo acquisti) in cima alla vista per immediata visibilità */}
      <div
        id="ribilanciamento-acquisti"
        className={`rounded-xl border border-blue-200 bg-blue-50/60 dark:border-[#C4A55A]/40 dark:bg-slate-800 ${
          tradingMode ? 'p-3' : 'p-4 sm:p-5'
        }`}
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
              💡 Come distribuire i nuovi acquisti
            </h3>
            <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
              Ribilanciamento solo con nuovi acquisti (nessuna vendita): calcola
              come ripartire il prossimo versamento per riavvicinarti al target.
            </p>
          </div>

          <button
            type="button"
            onClick={onOpenTargetModal}
            className="inline-flex min-h-[36px] shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border border-blue-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:border-blue-400 hover:bg-blue-50 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-200 dark:hover:border-[#C4A55A] dark:hover:bg-slate-600 dark:hover:text-[#C4A55A]"
          >
            <Target
              className="h-3.5 w-3.5 text-blue-600 dark:text-[#C4A55A]"
              aria-hidden="true"
            />
            <span>
              {targetAllocation.length > 0 ? 'Modifica target' : 'Imposta target'}
            </span>
          </button>
        </div>

        {targetAllocation.length === 0 ? (
          <div className="mt-3 flex flex-col items-start justify-between gap-3 rounded-xl border border-dashed border-blue-300 bg-white/90 p-4 dark:border-slate-600 dark:bg-slate-900/50 sm:flex-row sm:items-center">
            <p className="text-sm text-slate-700 dark:text-slate-300">
              Nessun target di allocazione configurato per questo portafoglio.
              Imposta le percentuali obiettivo per attivare gli alert di
              scostamento e ottenere la ripartizione dei nuovi acquisti.
            </p>
            <button
              type="button"
              onClick={onOpenTargetModal}
              className="inline-flex min-h-[38px] shrink-0 cursor-pointer items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-blue-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:bg-[#C4A55A] dark:text-slate-900 dark:hover:bg-[#D4A574]"
            >
              <Target className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Imposta target</span>
            </button>
          </div>
        ) : (
          <div className="mt-3 space-y-4">
            <form
              onSubmit={handleCalculateSubmit}
              className="space-y-3 rounded-xl border border-blue-200/80 bg-white p-3.5 dark:border-slate-700 dark:bg-slate-900/60"
            >
              <div className="flex flex-wrap items-end gap-3">
                <div>
                  <label
                    htmlFor="rebalance-importo-input"
                    className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                  >
                    Importo da investire (€)
                  </label>
                  <div className="mt-1 flex flex-wrap items-center gap-2">
                    <input
                      id="rebalance-importo-input"
                      type="number"
                      min={1}
                      step="any"
                      value={importoInput}
                      onFocus={(e) => e.target.select()}
                      onChange={(e) => {
                        setImportoInput(e.target.value);
                        setImportoError(null);
                      }}
                      className="w-40 rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900 tabular-nums focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-100 dark:placeholder-slate-400 dark:focus:border-[#C4A55A] dark:focus:ring-[#C4A55A]/25"
                    />

                    {badgeResidual > 0 && (
                      <span
                        title="Questo importo verrà aggiunto al mese successivo"
                        className="inline-flex items-center gap-1 rounded-full border border-amber-300 bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-900 dark:border-[#C4A55A]/50 dark:bg-[#C4A55A]/15 dark:text-[#D4A574]"
                      >
                        💡 Residuo: {formatCompactEuro(badgeResidual)}
                      </span>
                    )}
                  </div>
                </div>

                <button
                  type="submit"
                  className="inline-flex min-h-[38px] cursor-pointer items-center justify-center rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white shadow-xs transition-colors hover:bg-blue-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:bg-[#C4A55A] dark:text-slate-900 dark:hover:bg-[#D4A574]"
                >
                  Calcola distribuzione
                </button>

                <span className="text-xs text-slate-500 dark:text-slate-400 sm:ml-auto">
                  Soglia scostamento attiva:{' '}
                  <strong className="font-mono text-slate-700 dark:text-slate-200">
                    ±{formatItDecimal(sogliaScostamento, 1)} p.p.
                  </strong>
                </span>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2.5 dark:border-slate-700/80">
                <label className="inline-flex cursor-pointer items-center gap-2.5 select-none">
                  <button
                    type="button"
                    role="switch"
                    aria-checked={consideraQuoteIntere}
                    onClick={() =>
                      onToggleConsideraQuoteIntere(!consideraQuoteIntere)
                    }
                    className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:focus-visible:outline-[#C4A55A] ${
                      consideraQuoteIntere
                        ? 'bg-blue-600 dark:bg-[#C4A55A]'
                        : 'bg-slate-300 dark:bg-slate-600'
                    }`}
                  >
                    <span
                      className={`inline-block h-3.5 w-3.5 rounded-full bg-white shadow-xs transition-transform dark:bg-slate-900 ${
                        consideraQuoteIntere ? 'translate-x-4.5' : 'translate-x-0.5'
                      }`}
                    />
                  </button>
                  <span className="text-xs font-medium text-slate-700 dark:text-slate-200">
                    Considera solo quote intere
                  </span>
                </label>

                {activeCarryOverShown > 0 && (
                  <span className="text-xs text-blue-700 dark:text-[#D4A574]">
                    Incluso residuo mese precedente:{' '}
                    <strong className="font-mono tabular-nums">
                      {formatCompactEuro(appliedBaseImporto)} +{' '}
                      {formatCompactEuro(activeCarryOverShown)} ={' '}
                      {formatCompactEuro(effectiveImporto)}
                    </strong>
                  </span>
                )}
              </div>
            </form>

            {importoError && (
              <p role="alert" className="text-xs font-medium text-red-600 dark:text-red-400">
                {importoError}
              </p>
            )}

            {distribution && (
              <>
                {/* Piano sintetico in stile PAC */}
                <div className="rounded-xl border border-blue-200 bg-white px-4 py-3 dark:border-slate-700 dark:bg-slate-900/60">
                  <p className="text-sm font-semibold text-blue-950 dark:text-[#D4A574]">
                    {distribution.summaryText}
                  </p>
                  <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                    Valore attuale: {formatItEuro(distribution.valoreTotaleAttuale)}{' '}
                    → Dopo l&apos;acquisto:{' '}
                    {formatItEuro(distribution.valoreTotaleDopo)}
                  </p>
                </div>

                {/* Tabella distribuzione */}
                <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-800">
                  <table className="w-full border-collapse text-left text-sm">
                    <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-600 dark:bg-slate-700 dark:text-slate-200">
                      <tr>
                        <th className="border-b border-slate-200 px-3 py-2.5 dark:border-slate-600">
                          Nome
                        </th>
                        <th className="border-b border-slate-200 px-3 py-2.5 text-center dark:border-slate-600">
                          Frequenza
                        </th>
                        <th className="border-b border-slate-200 px-3 py-2.5 text-right dark:border-slate-600">
                          Peso attuale (%)
                        </th>
                        <th className="border-b border-slate-200 px-3 py-2.5 text-right dark:border-slate-600">
                          Target (%)
                        </th>
                        <th className="border-b border-slate-200 px-3 py-2.5 text-right dark:border-slate-600">
                          Scostamento (punti %)
                        </th>
                        <th className="border-b border-slate-200 px-3 py-2.5 text-right dark:border-slate-600">
                          {consideraQuoteIntere
                            ? 'Quote intere consigliate'
                            : 'Importo consigliato (€)'}
                        </th>
                        <th className="border-b border-slate-200 px-3 py-2.5 dark:border-slate-600">
                          Note
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-700">
                      {distribution.rows.map((row) => {
                        const showSublabel =
                          !isCategoryTargetKey(row.key) &&
                          row.key.trim().toUpperCase() !==
                            row.label.trim().toUpperCase();
                        const driftSign =
                          Math.abs(row.scostamentoPct) < 0.05
                            ? '0,0'
                            : `${row.scostamentoPct > 0 ? '+' : ''}${formatItDecimal(row.scostamentoPct, 1)}`;

                        const noteBadgeClass =
                          row.noteKind === 'schedule'
                            ? 'bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-300'
                            : row.noteKind === 'pause'
                              ? 'bg-amber-100 text-amber-900 dark:bg-[#C4A55A]/20 dark:text-[#D4A574]'
                              : row.noteKind === 'extra'
                                ? 'bg-blue-100 text-blue-800 dark:bg-blue-500/20 dark:text-blue-300'
                                : 'bg-slate-100 text-slate-600 dark:bg-slate-700 dark:text-slate-300';

                        return (
                          <tr
                            key={row.key}
                            className="transition-colors hover:bg-slate-50/70 dark:odd:bg-slate-800/50 dark:even:bg-slate-800 dark:hover:bg-slate-700/60"
                          >
                            <td className="px-3 py-2.5">
                              <div className="font-medium text-slate-900 dark:text-slate-100">
                                {row.label}
                              </div>
                              {showSublabel && (
                                <div className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                                  {row.key}
                                </div>
                              )}
                            </td>
                            <td className="px-3 py-2.5 text-center text-xs text-slate-600 dark:text-slate-300">
                              {FREQUENZA_ACQUISTO_LABELS[row.frequenzaAcquisto]}
                            </td>
                            <td className="px-3 py-2.5 text-right font-mono text-xs text-slate-700 tabular-nums dark:text-slate-300">
                              {formatItDecimal(row.pesoAttualePct, 1)}%
                            </td>
                            <td className="px-3 py-2.5 text-right font-mono text-xs text-slate-700 tabular-nums dark:text-slate-300">
                              {formatItDecimal(row.targetPercent, 1)}%
                            </td>
                            <td
                              className={`px-3 py-2.5 text-right font-mono text-xs font-medium tabular-nums ${
                                Math.abs(row.scostamentoPct) >
                                distribution.sogliaScostamento
                                  ? 'text-amber-700 dark:text-[#D4A574]'
                                  : 'text-slate-600 dark:text-slate-400'
                              }`}
                            >
                              {driftSign} p.p.
                            </td>
                            <td className="px-3 py-2.5 text-right font-mono text-sm font-semibold text-slate-900 tabular-nums dark:text-slate-100">
                              {consideraQuoteIntere ? (
                                row.importoConsigliato <= 0 ? (
                                  <span className="text-slate-400 dark:text-slate-500">
                                    0 quote
                                  </span>
                                ) : row.prezzoQuota !== null &&
                                  row.quoteIntere !== null ? (
                                  <div className="space-y-0.5">
                                    <div
                                      className={
                                        row.quoteIntere === 0
                                          ? 'text-amber-700 dark:text-[#D4A574]'
                                          : 'text-slate-900 dark:text-slate-100'
                                      }
                                    >
                                      {row.quoteIntere}{' '}
                                      {row.quoteIntere === 1 ? 'quota' : 'quote'}
                                    </div>
                                    <div className="font-sans text-[11px] font-normal text-slate-500 dark:text-slate-400">
                                      {row.quoteIntere === 0
                                        ? `${formatCompactEuro(row.importoConsigliato)} → 0 quote (importo insufficiente per 1 quota)`
                                        : row.residuoQuote > 0
                                          ? `${formatCompactEuro(row.importoConsigliato)} → ${row.quoteIntere} ${row.quoteIntere === 1 ? 'quota' : 'quote'} ${row.label}, avanzano ${formatCompactEuro(row.residuoQuote)}`
                                          : `${formatCompactEuro(row.importoConsigliato)} → ${row.quoteIntere} ${row.quoteIntere === 1 ? 'quota' : 'quote'} ${row.label}`}
                                    </div>
                                  </div>
                                ) : (
                                  <div className="space-y-0.5">
                                    <div>{formatItEuro(row.importoConsigliato)}</div>
                                    <div className="font-sans text-[11px] font-normal text-slate-400 dark:text-slate-500">
                                      Prezzo quota non disponibile
                                    </div>
                                  </div>
                                )
                              ) : (
                                formatItEuro(row.importoConsigliato)
                              )}
                            </td>
                            <td className="px-3 py-2.5">
                              <span
                                className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium ${noteBadgeClass}`}
                              >
                                {row.note}
                              </span>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                    <tfoot className="bg-slate-50 font-semibold text-slate-900 dark:bg-slate-700 dark:text-slate-100">
                      <tr>
                        <td
                          colSpan={2}
                          className="border-t border-slate-200 px-3 py-2.5 text-xs uppercase tracking-wide text-slate-600 dark:border-slate-600 dark:text-slate-200"
                        >
                          Totale
                        </td>
                        <td className="border-t border-slate-200 px-3 py-2.5 text-right font-mono text-xs text-slate-700 tabular-nums dark:border-slate-600 dark:text-slate-200">
                          {formatItDecimal(
                            distribution.rows.reduce(
                              (acc, r) => acc + r.pesoAttualePct,
                              0
                            ),
                            1
                          )}
                          %
                        </td>
                        <td className="border-t border-slate-200 px-3 py-2.5 text-right font-mono text-xs text-slate-700 tabular-nums dark:border-slate-600 dark:text-slate-200">
                          {formatItDecimal(
                            distribution.rows.reduce(
                              (acc, r) => acc + r.targetPercent,
                              0
                            ),
                            1
                          )}
                          %
                        </td>
                        <td className="border-t border-slate-200 px-3 py-2.5 dark:border-slate-600" />
                        <td className="border-t border-slate-200 px-3 py-2.5 text-right font-mono text-sm font-bold text-slate-900 tabular-nums dark:border-slate-600 dark:text-[#C4A55A]">
                          {consideraQuoteIntere ? (
                            <div>
                              <div>
                                {distribution.rows.reduce(
                                  (acc, r) => acc + (r.quoteIntere ?? 0),
                                  0
                                )}{' '}
                                {distribution.rows.reduce(
                                  (acc, r) => acc + (r.quoteIntere ?? 0),
                                  0
                                ) === 1
                                  ? 'quota'
                                  : 'quote'}
                              </div>
                              <div className="font-mono text-[11px] font-medium text-slate-500 dark:text-slate-300">
                                {formatItEuro(distribution.totaleEffettivoQuote)}
                              </div>
                            </div>
                          ) : (
                            formatItEuro(distribution.totaleConsigliato)
                          )}
                        </td>
                        <td className="border-t border-slate-200 px-3 py-2.5 dark:border-slate-600" />
                      </tr>
                    </tfoot>
                  </table>
                </div>

                {/* Riepilogo liquidità residua in fondo al box */}
                {consideraQuoteIntere && (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200/90 bg-amber-50/70 px-4 py-2.5 text-xs text-amber-950 dark:border-[#C4A55A]/35 dark:bg-[#C4A55A]/10 dark:text-[#D4A574]">
                    {distribution.totaleResiduo > 0 ? (
                      <p>
                        💡 Liquidità residua questo mese:{' '}
                        <strong className="font-mono font-semibold tabular-nums">
                          {formatCompactEuro(distribution.totaleResiduo)}
                        </strong>
                        . Verrà reinvestita il mese prossimo.
                      </p>
                    ) : (
                      <p>
                        Liquidità residua questo mese:{' '}
                        <strong className="font-mono font-semibold tabular-nums">
                          0€
                        </strong>
                        . Tutto l&apos;importo è investito in quote intere.
                      </p>
                    )}
                    <span className="font-mono text-[11px] text-amber-800/80 tabular-nums dark:text-[#C4A55A]/80">
                      Investito effettivo:{' '}
                      {formatItEuro(distribution.totaleEffettivoQuote)} /{' '}
                      {formatItEuro(distribution.importoInvestire)}
                    </span>
                  </div>
                )}
              </>
            )}
          </div>
        )}
      </div>

      {/* Sezione Consigli attivi (promemoria dalle note/consigli salvati) */}
      {(consigliPosizioni.length > 0 || consiglioPortafoglio.trim() !== '') && (
        <div
          className={`rounded-xl border border-amber-200 bg-amber-50/50 dark:border-[#C4A55A]/40 dark:bg-slate-800 ${
            tradingMode ? 'p-3' : 'p-5'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Lightbulb
                className="h-4.5 w-4.5 text-amber-600 dark:text-[#C4A55A]"
                aria-hidden="true"
              />
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Consigli attivi (
                {consigliPosizioni.length +
                  (consiglioPortafoglio.trim() !== '' ? 1 : 0)}
                )
              </h3>
            </div>
            <button
              type="button"
              onClick={onGoToPortfolio}
              className="inline-flex min-h-[34px] cursor-pointer items-center rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:border-slate-400 hover:bg-slate-100 hover:text-slate-900 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-200 dark:hover:bg-slate-600"
            >
              Vai al portafoglio
            </button>
          </div>

          <ul className="mt-3 space-y-2">
            {consiglioPortafoglio.trim() !== '' && (
              <li className="rounded-lg border border-amber-200/80 bg-white px-3.5 py-2.5 text-sm text-slate-800 dark:border-[#C4A55A]/30 dark:bg-slate-900/50 dark:text-slate-200">
                <span className="font-semibold text-amber-900 dark:text-[#C4A55A]">
                  Consiglio per {portfolioName}:
                </span>{' '}
                &lsquo;{consiglioPortafoglio.trim()}&rsquo;
              </li>
            )}
            {consigliPosizioni.map((item) => (
              <li
                key={item.id}
                className="rounded-lg border border-amber-200/80 bg-white px-3.5 py-2.5 text-sm text-slate-800 dark:border-[#C4A55A]/30 dark:bg-slate-900/50 dark:text-slate-200"
              >
                <span className="font-semibold text-amber-900 dark:text-[#C4A55A]">
                  Consiglio per {item.label}:
                </span>{' '}
                &lsquo;{item.consiglio}&rsquo;
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Sezione 1: Avvisi attivi / Sezione 2: Tutto ok */}
      {alerts.length > 0 ? (
        <div
          className={`rounded-xl border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-800 ${
            tradingMode ? 'p-3' : 'p-5'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Avvisi attivi ({alerts.length})
            </h3>
            <button
              type="button"
              onClick={onGoToPortfolio}
              className="inline-flex min-h-[36px] cursor-pointer items-center rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:border-slate-400 hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-200 dark:hover:border-slate-500 dark:hover:bg-slate-600"
            >
              Vai al portafoglio
            </button>
          </div>

          <div className="mt-4 space-y-3">
            {alerts.map((alert) => {
              const visual = getSeverityVisual(alert.type);
              return (
                <article
                  key={alert.id}
                  className={`rounded-xl border p-4 ${visual.cardClass}`}
                >
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span aria-hidden="true" className="text-base leading-none">
                          {visual.icon}
                        </span>
                        <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                          {alert.title}
                        </h4>
                        <span
                          className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium ${visual.badgeClass}`}
                        >
                          {visual.badgeLabel}
                        </span>
                      </div>

                      <p className="text-sm leading-relaxed text-slate-800 dark:text-slate-200">
                        {alert.description}
                      </p>

                      <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                        <span className="font-semibold text-slate-700 dark:text-slate-300">
                          Azione consigliata:
                        </span>{' '}
                        {alert.action}
                      </p>
                    </div>

                    <div className="shrink-0">
                      <button
                        type="button"
                        onClick={onGoToPortfolio}
                        className="inline-flex min-h-[34px] cursor-pointer items-center rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:border-slate-400 hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-200 dark:hover:border-slate-500 dark:hover:bg-slate-600"
                      >
                        Vai al portafoglio
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      ) : (
        <div
          className={`flex flex-col items-start justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50/70 dark:border-emerald-500/35 dark:bg-emerald-950/30 sm:flex-row sm:items-center ${
            tradingMode ? 'p-4' : 'p-6'
          }`}
        >
          <div className="flex items-center gap-3">
            <CheckCircle2
              className="h-6 w-6 shrink-0 text-emerald-600 dark:text-emerald-400"
              aria-hidden="true"
            />
            <div>
              <h3 className="text-base font-semibold text-emerald-950 dark:text-emerald-200">
                Tutto ok
              </h3>
              <p className="mt-0.5 text-sm text-emerald-800 dark:text-emerald-300">
                ✅ Nessun avviso. Il portafoglio sembra a posto.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onGoToPortfolio}
            className="inline-flex min-h-[36px] shrink-0 cursor-pointer items-center rounded-lg border border-emerald-300 bg-white px-3 py-1.5 text-xs font-medium text-emerald-900 transition-colors hover:bg-emerald-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 dark:border-emerald-500/40 dark:bg-slate-800 dark:text-emerald-300 dark:hover:bg-emerald-950/60"
          >
            Vai al portafoglio
          </button>
        </div>
      )}

      {/* Sezione 3: Regole degli avvisi (informativa) */}
      <div
        className={`rounded-xl border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-800 ${
          tradingMode ? 'p-3' : 'p-5'
        }`}
      >
        <div className="flex items-center gap-2">
          <Info
            className="h-4 w-4 shrink-0 text-slate-500 dark:text-[#C4A55A]"
            aria-hidden="true"
          />
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Regole degli avvisi
          </h3>
        </div>

        <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
          {ALERT_RULES_INFO.map((rule) => (
            <div
              key={rule.id}
              className="rounded-lg border border-slate-200 bg-slate-50/70 p-3 dark:border-slate-700 dark:bg-slate-900/50"
            >
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                  {rule.title}
                </p>
                <span className="shrink-0 rounded bg-slate-200/80 px-1.5 py-0.5 font-mono text-[11px] font-medium text-slate-700 dark:bg-slate-700 dark:text-[#C4A55A]">
                  {rule.threshold}
                </span>
              </div>
              <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                {rule.description}
              </p>
            </div>
          ))}
        </div>

        <p className="mt-3 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
          Gli avvisi sono generati automaticamente in base a queste regole. Non
          sostituiscono il parere di un consulente finanziario.
        </p>
      </div>
    </section>
  );
}
