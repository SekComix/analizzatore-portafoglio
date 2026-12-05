import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  Camera,
  Check,
  History,
  LineChart as LineChartIcon,
  Trash2,
  X,
} from 'lucide-react';
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  getTodayIsoDateLocal,
  type PortfolioSnapshot,
} from './storico';
import { useTheme } from './ThemeContext';

interface StoricoViewProps {
  portfolioName: string;
  portfolioOwner?: string;
  snapshots: PortfolioSnapshot[];
  tradingMode: boolean;
  onSaveSnapshotNow: (customDate?: string) => void;
  onDeleteManualSnapshots: () => void;
  onDeleteAllSnapshots: () => void;
  formatEuro: (value: number) => string;
  formatSignedEuro: (value: number) => string;
  formatPercent: (value: number, showSign?: boolean) => string;
}

const formatIsoToItalian = (isoDate: string): string => {
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
};

const formatCompactAxisEuro = (value: number): string => {
  const abs = Math.abs(value);
  if (abs >= 1_000_000) {
    return `${(value / 1_000_000).toLocaleString('it-IT', {
      maximumFractionDigits: 1,
    })}M €`;
  }
  if (abs >= 1_000) {
    return `${(value / 1_000).toLocaleString('it-IT', {
      maximumFractionDigits: 1,
    })}k €`;
  }
  return `${Math.round(value)} €`;
};

interface ChartTooltipPoint {
  data: string;
  dateLabel: string;
  valoreTotale: number;
  investitoTotale: number;
  plTotale: number;
  plPerc: number;
}

interface CustomTooltipProps {
  active?: boolean;
  payload?: Array<{ payload: ChartTooltipPoint }>;
  formatEuro: (value: number) => string;
  formatSignedEuro: (value: number) => string;
  formatPercent: (value: number, showSign?: boolean) => string;
}

function StoricoChartTooltip({
  active,
  payload,
  formatEuro,
  formatSignedEuro,
  formatPercent,
}: CustomTooltipProps) {
  if (!active || !payload || payload.length === 0) {
    return null;
  }

  const point = payload[0]?.payload;
  if (!point) return null;

  const plColorClass =
    point.plTotale > 0.004
      ? 'text-green-600 dark:text-green-400'
      : point.plTotale < -0.004
        ? 'text-red-600 dark:text-red-400'
        : 'text-slate-600 dark:text-slate-400';

  return (
    <div className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs shadow-lg dark:border-slate-700 dark:bg-slate-800">
      <p className="font-semibold text-slate-900 dark:text-slate-100">{point.dateLabel}</p>
      <div className="mt-2 space-y-1 font-mono tabular-nums">
        <div className="flex items-center justify-between gap-4">
          <span className="font-sans text-slate-600 dark:text-slate-400">Valore totale:</span>
          <span className="font-semibold text-blue-700 dark:text-[#C4A55A]">
            {formatEuro(point.valoreTotale)}
          </span>
        </div>
        <div className="flex items-center justify-between gap-4">
          <span className="font-sans text-slate-600 dark:text-slate-400">Investito:</span>
          <span className="font-medium text-slate-700 dark:text-slate-200">
            {formatEuro(point.investitoTotale)}
          </span>
        </div>
        <div className="flex items-center justify-between gap-4 border-t border-slate-100 pt-1 dark:border-slate-700">
          <span className="font-sans text-slate-600 dark:text-slate-400">P/L:</span>
          <span className={`font-semibold ${plColorClass}`}>
            {formatSignedEuro(point.plTotale)} ({formatPercent(point.plPerc, true)})
          </span>
        </div>
      </div>
    </div>
  );
}

export function StoricoView({
  portfolioName,
  portfolioOwner,
  snapshots,
  tradingMode,
  onSaveSnapshotNow,
  onDeleteManualSnapshots,
  onDeleteAllSnapshots,
  formatEuro,
  formatSignedEuro,
  formatPercent,
}: StoricoViewProps) {
  const { resolvedTheme } = useTheme();
  const isDark = resolvedTheme === 'dark';
  const [savedFeedbackLabel, setSavedFeedbackLabel] = useState<string | null>(
    null
  );
  const [deleteStep, setDeleteStep] = useState<0 | 1 | 2>(0);
  const [deleteManualModalOpen, setDeleteManualModalOpen] = useState(false);
  const [saveModalOpen, setSaveModalOpen] = useState(false);
  const [selectedDate, setSelectedDate] = useState<string>(() =>
    getTodayIsoDateLocal()
  );
  const [overwriteConfirmDate, setOverwriteConfirmDate] = useState<
    string | null
  >(null);

  useEffect(() => {
    if (!savedFeedbackLabel) return;
    const timer = window.setTimeout(() => {
      setSavedFeedbackLabel(null);
    }, 3000);
    return () => window.clearTimeout(timer);
  }, [savedFeedbackLabel]);

  useEffect(() => {
    if (
      deleteStep === 0 &&
      !deleteManualModalOpen &&
      !saveModalOpen &&
      !overwriteConfirmDate
    ) {
      return;
    }
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        if (overwriteConfirmDate) {
          setOverwriteConfirmDate(null);
        } else if (saveModalOpen) {
          setSaveModalOpen(false);
        } else if (deleteManualModalOpen) {
          setDeleteManualModalOpen(false);
        } else if (deleteStep > 0) {
          setDeleteStep(0);
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [deleteStep, deleteManualModalOpen, saveModalOpen, overwriteConfirmDate]);

  const { autoCount, manualCount } = useMemo(() => {
    let auto = 0;
    let manual = 0;
    for (const snap of snapshots) {
      if (snap.tipo === 'automatica') {
        auto += 1;
      } else {
        manual += 1;
      }
    }
    return { autoCount: auto, manualCount: manual };
  }, [snapshots]);

  const chartData = useMemo<ChartTooltipPoint[]>(
    () =>
      snapshots.map((snap) => ({
        data: snap.data,
        dateLabel: formatIsoToItalian(snap.data),
        valoreTotale: snap.valoreTotale,
        investitoTotale: snap.investitoTotale,
        plTotale: snap.plTotale,
        plPerc: snap.plPerc,
      })),
    [snapshots]
  );

  // Newest to oldest with variation vs chronologically previous snapshot
  const tableRows = useMemo(() => {
    const withDelta = snapshots.map((snap, idx) => {
      const prev = idx > 0 ? snapshots[idx - 1] : null;
      const deltaEuro = prev ? snap.valoreTotale - prev.valoreTotale : null;
      const deltaPct =
        prev && prev.valoreTotale > 0 && deltaEuro !== null
          ? (deltaEuro / prev.valoreTotale) * 100
          : null;
      return {
        ...snap,
        dateLabel: formatIsoToItalian(snap.data),
        deltaEuro,
        deltaPct,
      };
    });
    return withDelta.reverse();
  }, [snapshots]);

  const handleOpenSaveModal = () => {
    setSelectedDate(getTodayIsoDateLocal());
    setOverwriteConfirmDate(null);
    setSaveModalOpen(true);
  };

  const commitSnapshotSave = (isoDate: string) => {
    onSaveSnapshotNow(isoDate);
    setSavedFeedbackLabel('Istantanea salvata');
  };

  const handleSubmitSaveDate = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedDate = selectedDate.trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmedDate)) return;

    const alreadyExists = snapshots.some(
      (snap) => snap.data === trimmedDate && snap.tipo === 'manuale'
    );
    if (alreadyExists) {
      setOverwriteConfirmDate(trimmedDate);
      return;
    }

    commitSnapshotSave(trimmedDate);
    setSaveModalOpen(false);
    setOverwriteConfirmDate(null);
  };

  const handleConfirmOverwrite = () => {
    if (!overwriteConfirmDate) return;
    commitSnapshotSave(overwriteConfirmDate);
    setOverwriteConfirmDate(null);
    setSaveModalOpen(false);
  };

  const handleConfirmDeleteManual = () => {
    onDeleteManualSnapshots();
    setDeleteManualModalOpen(false);
  };

  const handleConfirmFinalDelete = () => {
    onDeleteAllSnapshots();
    setDeleteStep(0);
  };

  return (
    <section
      id="storico"
      aria-label="Storico del portafoglio"
      className={tradingMode ? 'space-y-3' : 'space-y-5'}
    >
      {/* Intestazione + Pulsante Salva istantanea */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <History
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
              Storico –{' '}
              <span className="font-normal text-slate-500 dark:text-slate-400">
                {portfolioName}
                {portfolioOwner ? ` (${portfolioOwner})` : ''}
              </span>
            </h2>
          </div>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Andamento del portafoglio nel tempo. Istantanee salvate mensilmente.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {savedFeedbackLabel && (
            <span
              role="status"
              className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-950/60 dark:text-emerald-300"
            >
              <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{savedFeedbackLabel}</span>
            </span>
          )}
          <button
            type="button"
            onClick={handleOpenSaveModal}
            className="inline-flex min-h-[40px] shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white shadow-xs transition-colors hover:bg-blue-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:bg-[#C4A55A] dark:text-slate-900 dark:hover:bg-[#D4A574] dark:focus-visible:outline-[#C4A55A]"
          >
            <Camera className="h-4 w-4" aria-hidden="true" />
            <span>Salva istantanea</span>
          </button>
        </div>
      </div>

      {/* Sezione Grafico (Recharts LineChart) */}
      <div
        className={`rounded-xl border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-800 ${
          tradingMode ? 'p-3' : 'p-5'
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Andamento nel tempo
          </h3>
          {snapshots.length > 0 && (
            <span className="text-xs text-slate-500 dark:text-slate-400">
              {snapshots.length}{' '}
              {snapshots.length === 1
                ? 'istantanea salvata'
                : 'istantanee salvate'}
            </span>
          )}
        </div>

        {snapshots.length < 2 ? (
          <div className="mt-4 flex min-h-[220px] flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/70 p-6 text-center dark:border-slate-700 dark:bg-slate-900/50">
            <LineChartIcon
              className="h-8 w-8 text-slate-400 dark:text-slate-500"
              aria-hidden="true"
            />
            <p className="mt-3 text-sm font-medium text-slate-800 dark:text-slate-200">
              Salva almeno 2 istantanee per vedere il grafico
            </p>
            <p className="mt-1 max-w-md text-xs text-slate-500 dark:text-slate-400">
              Un&apos;istantanea viene salvata automaticamente al primo accesso
              di ogni mese, oppure puoi salvarne una in qualsiasi momento con il
              pulsante &ldquo;Salva istantanea&rdquo;.
            </p>
          </div>
        ) : (
          <div className="mt-4 h-[300px] w-full sm:h-[340px]">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart
                data={chartData}
                margin={{ top: 10, right: 16, left: 4, bottom: 4 }}
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke={isDark ? '#334155' : '#e2e8f0'}
                />
                <XAxis
                  dataKey="dateLabel"
                  tick={{ fontSize: 12, fill: isDark ? '#94a3b8' : '#475569' }}
                  tickMargin={8}
                  stroke={isDark ? '#475569' : '#cbd5e1'}
                />
                <YAxis
                  tickFormatter={formatCompactAxisEuro}
                  tick={{ fontSize: 12, fill: isDark ? '#94a3b8' : '#475569' }}
                  width={72}
                  stroke={isDark ? '#475569' : '#cbd5e1'}
                />
                <Tooltip
                  content={
                    <StoricoChartTooltip
                      formatEuro={formatEuro}
                      formatSignedEuro={formatSignedEuro}
                      formatPercent={formatPercent}
                    />
                  }
                />
                <Legend
                  wrapperStyle={{
                    fontSize: '12px',
                    paddingTop: '8px',
                    color: isDark ? '#cbd5e1' : '#334155',
                  }}
                />
                <Line
                  type="monotone"
                  dataKey="valoreTotale"
                  name="Valore totale"
                  stroke={isDark ? '#C4A55A' : '#2563eb'}
                  strokeWidth={2.5}
                  dot={{ r: 4, fill: isDark ? '#C4A55A' : '#2563eb', strokeWidth: 0 }}
                  activeDot={{ r: 6, fill: isDark ? '#D4A574' : '#1d4ed8' }}
                />
                <Line
                  type="monotone"
                  dataKey="investitoTotale"
                  name="Investito totale"
                  stroke={isDark ? '#94a3b8' : '#64748b'}
                  strokeWidth={2}
                  strokeDasharray="6 4"
                  dot={{ r: 3, fill: isDark ? '#94a3b8' : '#64748b', strokeWidth: 0 }}
                  activeDot={{ r: 5, fill: isDark ? '#cbd5e1' : '#475569' }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      {/* Tabella Istantanee */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-800">
        <div className="border-b border-slate-200 px-5 py-3.5 dark:border-slate-700">
          <div className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between">
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Elenco istantanee
            </h3>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              {snapshots.length === 0
                ? 'Nessuna istantanea'
                : `${autoCount} ${autoCount === 1 ? 'istantanea automatica' : 'istantanee automatiche'} · ${manualCount} ${manualCount === 1 ? 'manuale' : 'manuali'}`}
            </p>
          </div>
          <p className="mt-1 text-xs text-slate-400 dark:text-slate-500">
            Le istantanee automatiche vengono salvate una volta al mese, al
            primo accesso del mese.
          </p>
        </div>

        {tableRows.length === 0 ? (
          <div className="px-6 py-10 text-center">
            <p className="text-sm text-slate-600 dark:text-slate-400">
              Nessuna istantanea salvata. Clicca &apos;Salva istantanea&apos;
              per iniziare.
            </p>
          </div>
        ) : (
          <div className="max-h-[420px] w-full overflow-x-auto overflow-y-auto">
            <table className="w-full min-w-[780px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-300 bg-slate-200 text-xs font-semibold text-slate-700 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-200">
                  <th className="sticky top-0 z-10 border-b border-slate-300 bg-slate-200 px-4 py-2.5 shadow-[inset_0_-1px_0_0_#cbd5e1] dark:border-slate-600 dark:bg-slate-700 dark:shadow-[inset_0_-1px_0_0_#475569]">
                    Data
                  </th>
                  <th className="sticky top-0 z-10 border-b border-slate-300 bg-slate-200 px-4 py-2.5 shadow-[inset_0_-1px_0_0_#cbd5e1] dark:border-slate-600 dark:bg-slate-700 dark:shadow-[inset_0_-1px_0_0_#475569]">
                    Tipo
                  </th>
                  <th className="sticky top-0 z-10 border-b border-slate-300 bg-slate-200 px-4 py-2.5 text-right shadow-[inset_0_-1px_0_0_#cbd5e1] dark:border-slate-600 dark:bg-slate-700 dark:shadow-[inset_0_-1px_0_0_#475569]">
                    Valore totale (€)
                  </th>
                  <th className="sticky top-0 z-10 border-b border-slate-300 bg-slate-200 px-4 py-2.5 text-right shadow-[inset_0_-1px_0_0_#cbd5e1] dark:border-slate-600 dark:bg-slate-700 dark:shadow-[inset_0_-1px_0_0_#475569]">
                    Investito (€)
                  </th>
                  <th className="sticky top-0 z-10 border-b border-slate-300 bg-slate-200 px-4 py-2.5 text-right shadow-[inset_0_-1px_0_0_#cbd5e1] dark:border-slate-600 dark:bg-slate-700 dark:shadow-[inset_0_-1px_0_0_#475569]">
                    P/L (€)
                  </th>
                  <th className="sticky top-0 z-10 border-b border-slate-300 bg-slate-200 px-4 py-2.5 text-right shadow-[inset_0_-1px_0_0_#cbd5e1] dark:border-slate-600 dark:bg-slate-700 dark:shadow-[inset_0_-1px_0_0_#475569]">
                    P/L (%)
                  </th>
                  <th className="sticky top-0 z-10 border-b border-slate-300 bg-slate-200 px-4 py-2.5 text-right shadow-[inset_0_-1px_0_0_#cbd5e1] dark:border-slate-600 dark:bg-slate-700 dark:shadow-[inset_0_-1px_0_0_#475569]">
                    Variazione vs prec.
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-700">
                {tableRows.map((row) => {
                  const plClass =
                    row.plTotale > 0.004
                      ? 'font-semibold text-green-600 dark:text-green-400'
                      : row.plTotale < -0.004
                        ? 'font-semibold text-red-600 dark:text-red-400'
                        : 'text-slate-600 dark:text-slate-400';

                  const deltaClass =
                    row.deltaEuro === null
                      ? 'text-slate-400 dark:text-slate-500'
                      : row.deltaEuro > 0.004
                        ? 'font-medium text-green-600 dark:text-green-400'
                        : row.deltaEuro < -0.004
                          ? 'font-medium text-red-600 dark:text-red-400'
                          : 'text-slate-600 dark:text-slate-400';

                  const isAutomatica = row.tipo === 'automatica';

                  return (
                    <tr
                      key={row.id}
                      className="odd:bg-white even:bg-slate-50/70 transition-colors hover:bg-blue-50/40 dark:odd:bg-slate-800/50 dark:even:bg-slate-800 dark:hover:bg-slate-700/60"
                    >
                      <td className="whitespace-nowrap px-4 py-2.5 font-mono text-xs font-medium text-slate-800 tabular-nums dark:text-slate-200">
                        {row.dateLabel}
                      </td>
                      <td className="whitespace-nowrap px-4 py-2.5">
                        {isAutomatica ? (
                          <span className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-950/50 dark:text-emerald-300">
                            <span aria-hidden="true">🟢</span>
                            <span>Automatica</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-md border border-blue-200 bg-blue-50 px-2 py-0.5 text-xs font-medium text-blue-700 dark:border-blue-500/30 dark:bg-blue-950/50 dark:text-blue-300">
                            <span aria-hidden="true">🔵</span>
                            <span>Manuale</span>
                          </span>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-4 py-2.5 text-right font-mono font-semibold text-slate-900 tabular-nums dark:text-slate-100">
                        {formatEuro(row.valoreTotale)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-2.5 text-right font-mono text-slate-700 tabular-nums dark:text-slate-300">
                        {formatEuro(row.investitoTotale)}
                      </td>
                      <td
                        className={`whitespace-nowrap px-4 py-2.5 text-right font-mono tabular-nums ${plClass}`}
                      >
                        {formatSignedEuro(row.plTotale)}
                      </td>
                      <td
                        className={`whitespace-nowrap px-4 py-2.5 text-right font-mono tabular-nums ${plClass}`}
                      >
                        {formatPercent(row.plPerc, true)}
                      </td>
                      <td
                        className={`whitespace-nowrap px-4 py-2.5 text-right font-mono text-xs tabular-nums ${deltaClass}`}
                      >
                        {row.deltaEuro === null ? (
                          '—'
                        ) : (
                          <span>
                            {formatSignedEuro(row.deltaEuro)}
                            {row.deltaPct !== null
                              ? ` (${formatPercent(row.deltaPct, true)})`
                              : ''}
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Pulsanti eliminazione differenziata: manuali vs tutte */}
      {snapshots.length > 0 && (
        <div className="flex flex-wrap items-center justify-end gap-2.5">
          <button
            type="button"
            disabled={manualCount === 0}
            onClick={() => setDeleteManualModalOpen(true)}
            className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:border-slate-400 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 dark:hover:border-slate-500 dark:hover:bg-slate-700 dark:focus-visible:outline-[#C4A55A]"
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" />
            <span>Elimina istantanee manuali</span>
          </button>

          <button
            type="button"
            onClick={() => setDeleteStep(1)}
            className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-lg border border-red-300 bg-white px-4 py-2 text-sm font-medium text-red-600 transition-colors hover:border-red-400 hover:bg-red-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-600 dark:border-red-500/40 dark:bg-slate-800 dark:text-red-400 dark:hover:border-red-400 dark:hover:bg-red-950/40"
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" />
            <span>Elimina tutte le istantanee</span>
          </button>
        </div>
      )}

      {/* Modale Salva istantanea con data personalizzata */}
      {saveModalOpen && !overwriteConfirmDate && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="save-storico-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[1px] dark:bg-black/65"
          onClick={() => setSaveModalOpen(false)}
        >
          <div
            className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-700 dark:bg-slate-800"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-blue-100 text-blue-600 dark:bg-[#C4A55A]/20 dark:text-[#C4A55A]">
                  <Calendar className="h-5 w-5" aria-hidden="true" />
                </div>
                <div>
                  <h3
                    id="save-storico-modal-title"
                    className="text-base font-bold text-slate-900 dark:text-slate-100"
                  >
                    Salva istantanea
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Scegli la data da associare all&apos;istantanea attuale
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSaveModalOpen(false)}
                aria-label="Chiudi modale"
                className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-700 dark:hover:text-slate-200"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={handleSubmitSaveDate} className="mt-5 space-y-4">
              <div>
                <label
                  htmlFor="storico-snapshot-date"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                >
                  Data dell&apos;istantanea
                </label>
                <input
                  id="storico-snapshot-date"
                  type="date"
                  required
                  value={selectedDate}
                  onChange={(e) => setSelectedDate(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 shadow-2xs transition-colors focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-100 dark:focus:border-[#C4A55A] dark:focus:ring-[#C4A55A]/25"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setSaveModalOpen(false)}
                  className="inline-flex min-h-[40px] cursor-pointer items-center justify-center rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-200 dark:hover:bg-slate-600"
                >
                  Annulla
                </button>
                <button
                  type="submit"
                  disabled={!/^\d{4}-\d{2}-\d{2}$/.test(selectedDate.trim())}
                  className="inline-flex min-h-[40px] cursor-pointer items-center justify-center rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white shadow-xs transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-[#C4A55A] dark:text-slate-900 dark:hover:bg-[#D4A574]"
                >
                  Salva
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modale conferma sovrascrittura stessa data */}
      {overwriteConfirmDate && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="overwrite-storico-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[1px] dark:bg-black/65"
          onClick={() => setOverwriteConfirmDate(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-700 dark:bg-slate-800"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-amber-100 text-amber-600 dark:bg-[#C4A55A]/20 dark:text-[#C4A55A]">
                  <AlertTriangle className="h-5 w-5" aria-hidden="true" />
                </div>
                <div>
                  <h3
                    id="overwrite-storico-modal-title"
                    className="text-base font-bold text-slate-900 dark:text-slate-100"
                  >
                    Istantanea già presente
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Data: {formatIsoToItalian(overwriteConfirmDate)}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setOverwriteConfirmDate(null)}
                aria-label="Chiudi modale"
                className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-700 dark:hover:text-slate-200"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <p className="mt-4 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
              Esiste già un&apos;istantanea manuale per questa data.
              Sovrascrivere?
            </p>

            <div className="mt-6 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setOverwriteConfirmDate(null)}
                className="inline-flex min-h-[40px] cursor-pointer items-center justify-center rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-200 dark:hover:bg-slate-600"
              >
                Annulla
              </button>
              <button
                type="button"
                onClick={handleConfirmOverwrite}
                className="inline-flex min-h-[40px] cursor-pointer items-center justify-center rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white shadow-xs transition-colors hover:bg-blue-700 dark:bg-[#C4A55A] dark:text-slate-900 dark:hover:bg-[#D4A574]"
              >
                Conferma
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modale conferma eliminazione istantanee manuali */}
      {deleteManualModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-manual-storico-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[1px] dark:bg-black/65"
          onClick={() => setDeleteManualModalOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-700 dark:bg-slate-800"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-amber-100 text-amber-600 dark:bg-[#C4A55A]/20 dark:text-[#C4A55A]">
                  <AlertTriangle className="h-5 w-5" aria-hidden="true" />
                </div>
                <div>
                  <h3
                    id="delete-manual-storico-modal-title"
                    className="text-base font-bold text-slate-900 dark:text-slate-100"
                  >
                    Eliminare le istantanee manuali?
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Portafoglio: {portfolioName}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setDeleteManualModalOpen(false)}
                aria-label="Chiudi modale"
                className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-700 dark:hover:text-slate-200"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <p className="mt-4 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
              Eliminare{' '}
              <strong className="font-semibold text-slate-900 dark:text-slate-100">
                {manualCount}{' '}
                {manualCount === 1
                  ? 'istantanea manuale'
                  : 'istantanee manuali'}
              </strong>
              ? Le automatiche resteranno.
            </p>

            <div className="mt-6 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteManualModalOpen(false)}
                className="inline-flex min-h-[40px] cursor-pointer items-center justify-center rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-200 dark:hover:bg-slate-600"
              >
                Annulla
              </button>
              <button
                type="button"
                onClick={handleConfirmDeleteManual}
                className="inline-flex min-h-[40px] cursor-pointer items-center justify-center rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-slate-800 dark:bg-[#C4A55A] dark:text-slate-900 dark:hover:bg-[#D4A574]"
              >
                Elimina manuali
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modale doppia conferma eliminazione storico completo */}
      {deleteStep > 0 && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-storico-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[1px] dark:bg-black/65"
          onClick={() => setDeleteStep(0)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-700 dark:bg-slate-800"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-red-100 text-red-600 dark:bg-red-950/60 dark:text-red-400">
                  <AlertTriangle className="h-5 w-5" aria-hidden="true" />
                </div>
                <div>
                  <h3
                    id="delete-storico-modal-title"
                    className="text-base font-bold text-slate-900 dark:text-slate-100"
                  >
                    {deleteStep === 1
                      ? 'Eliminare tutte le istantanee?'
                      : 'Conferma eliminazione definitiva'}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Passaggio {deleteStep} di 2
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setDeleteStep(0)}
                aria-label="Chiudi modale"
                className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-700 dark:hover:text-slate-200"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            {deleteStep === 1 ? (
              <p className="mt-4 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                Eliminare{' '}
                <strong className="font-semibold text-slate-900 dark:text-slate-100">
                  TUTTE le istantanee ({autoCount}{' '}
                  {autoCount === 1 ? 'automatica' : 'automatiche'} +{' '}
                  {manualCount} {manualCount === 1 ? 'manuale' : 'manuali'})
                </strong>{' '}
                del portafoglio{' '}
                <strong className="font-semibold text-slate-900 dark:text-slate-100">
                  {portfolioName}
                </strong>
                ? L&apos;operazione è irreversibile.
              </p>
            ) : (
              <p className="mt-4 text-sm leading-relaxed text-red-700 dark:text-red-400">
                Confermi di voler cancellare definitivamente TUTTE le istantanee
                ({autoCount} {autoCount === 1 ? 'automatica' : 'automatiche'} +{' '}
                {manualCount} {manualCount === 1 ? 'manuale' : 'manuali'}) di{' '}
                <strong className="font-semibold">{portfolioName}</strong>?
                L&apos;operazione è irreversibile.
              </p>
            )}

            <div className="mt-6 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteStep(0)}
                className="inline-flex min-h-[40px] cursor-pointer items-center justify-center rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-200 dark:hover:bg-slate-600"
              >
                Annulla
              </button>
              {deleteStep === 1 ? (
                <button
                  type="button"
                  onClick={() => setDeleteStep(2)}
                  className="inline-flex min-h-[40px] cursor-pointer items-center justify-center rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-red-700"
                >
                  Continua
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleConfirmFinalDelete}
                  className="inline-flex min-h-[40px] cursor-pointer items-center justify-center rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-red-700"
                >
                  Elimina definitivamente
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
