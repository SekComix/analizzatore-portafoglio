import React, { useMemo, useState } from 'react';
import { AlertCircle, Plus, Target, Trash2, X } from 'lucide-react';
import {
  DEFAULT_SOGLIA_SCOSTAMENTO,
  KNOWN_ASSET_CATEGORIES,
  isCategoryTargetKey,
  resolveCurrentValueForTargetKey,
  sanitizeSogliaScostamento,
  type TargetAllocationItem,
  type TargetPortfolioRow,
} from './rebalancing';

type TargetMode = 'isin' | 'categoria';

interface DraftTargetRow {
  key: string;
  label: string;
  sublabel?: string;
  valoreAttuale: number;
  pesoAttualePct: number;
  targetInput: string;
  isCustom?: boolean;
}

interface TargetAllocationModalProps {
  portfolioName: string;
  rows: TargetPortfolioRow[];
  initialTargets: TargetAllocationItem[];
  initialSoglia: number;
  onCancel: () => void;
  onSave: (targets: TargetAllocationItem[], sogliaScostamento: number) => void;
}

const round2 = (value: number): number =>
  Math.round((value + Number.EPSILON) * 100) / 100;

const parsePercentInput = (raw: string): number => {
  const normalized = raw.replace(',', '.').trim();
  if (!normalized) return 0;
  const parsed = Number(normalized);
  if (!Number.isFinite(parsed) || parsed < 0) return 0;
  return parsed;
};

const formatItDecimal = (value: number, decimals = 1): string =>
  value.toLocaleString('it-IT', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });

const buildDraftRows = (
  mode: TargetMode,
  rows: TargetPortfolioRow[],
  savedTargets: TargetAllocationItem[]
): DraftTargetRow[] => {
  const totalValue = rows.reduce(
    (acc, r) =>
      acc + (Number.isFinite(r.valoreAttuale) ? Math.max(0, r.valoreAttuale) : 0),
    0
  );

  const savedMap = new Map<string, TargetAllocationItem>();
  for (const item of savedTargets) {
    savedMap.set(item.key.trim().toUpperCase(), item);
  }

  if (mode === 'categoria') {
    const categoryOrder: string[] = [...KNOWN_ASSET_CATEGORIES];
    for (const row of rows) {
      if (row.categoria && !categoryOrder.includes(row.categoria)) {
        categoryOrder.push(row.categoria);
      }
    }

    return categoryOrder.map((cat) => {
      const valoreAttuale = resolveCurrentValueForTargetKey(cat, rows);
      const pesoAttualePct =
        totalValue > 0 ? (valoreAttuale / totalValue) * 100 : 0;
      const saved = savedMap.get(cat.toUpperCase());
      return {
        key: cat,
        label: cat,
        valoreAttuale,
        pesoAttualePct,
        targetInput: saved ? String(saved.targetPercent) : '0',
      };
    });
  }

  // ISIN / instrument mode
  const grouped = new Map<
    string,
    { key: string; label: string; sublabel?: string; valoreAttuale: number }
  >();

  for (const row of rows) {
    const trimmedIsin = row.isin.trim().toUpperCase();
    const key = trimmedIsin || row.id;
    const mapKey = key.toUpperCase();
    const displayName = row.nome.trim() || trimmedIsin || 'Strumento senza nome';
    const val = Number.isFinite(row.valoreAttuale)
      ? Math.max(0, row.valoreAttuale)
      : 0;

    const existing = grouped.get(mapKey);
    if (existing) {
      existing.valoreAttuale += val;
    } else {
      grouped.set(mapKey, {
        key,
        label: displayName,
        sublabel: trimmedIsin && trimmedIsin !== displayName ? trimmedIsin : undefined,
        valoreAttuale: val,
      });
    }
  }

  // Include saved ISIN targets not currently present in portfolio rows
  for (const saved of savedTargets) {
    if (isCategoryTargetKey(saved.key)) continue;
    const mapKey = saved.key.trim().toUpperCase();
    if (!grouped.has(mapKey)) {
      grouped.set(mapKey, {
        key: saved.key.trim(),
        label: saved.label.trim() || saved.key.trim(),
        sublabel:
          saved.key.trim().toUpperCase() !== saved.label.trim().toUpperCase()
            ? saved.key.trim().toUpperCase()
            : undefined,
        valoreAttuale: 0,
      });
    }
  }

  return Array.from(grouped.values()).map((entry) => {
    const pesoAttualePct =
      totalValue > 0 ? (entry.valoreAttuale / totalValue) * 100 : 0;
    const saved = savedMap.get(entry.key.toUpperCase());
    return {
      key: entry.key,
      label: entry.label,
      sublabel: entry.sublabel,
      valoreAttuale: entry.valoreAttuale,
      pesoAttualePct,
      targetInput: saved ? String(saved.targetPercent) : '0',
      isCustom: entry.valoreAttuale === 0,
    };
  });
};

export function TargetAllocationModal({
  portfolioName,
  rows,
  initialTargets,
  initialSoglia,
  onCancel,
  onSave,
}: TargetAllocationModalProps) {
  const initialMode: TargetMode = useMemo(() => {
    if (initialTargets.length > 0) {
      const allCategories = initialTargets.every((t) =>
        isCategoryTargetKey(t.key)
      );
      return allCategories ? 'categoria' : 'isin';
    }
    return rows.length > 0 ? 'isin' : 'categoria';
  }, [initialTargets, rows.length]);

  const [mode, setMode] = useState<TargetMode>(initialMode);
  const [draftRows, setDraftRows] = useState<DraftTargetRow[]>(() =>
    buildDraftRows(initialMode, rows, initialTargets)
  );
  const [sogliaInput, setSogliaInput] = useState<string>(() =>
    String(sanitizeSogliaScostamento(initialSoglia ?? DEFAULT_SOGLIA_SCOSTAMENTO))
  );
  const [showAddCustom, setShowAddCustom] = useState(false);
  const [customIsin, setCustomIsin] = useState('');
  const [customLabel, setCustomLabel] = useState('');
  const [customError, setCustomError] = useState<string | null>(null);

  const handleModeChange = (nextMode: TargetMode) => {
    if (nextMode === mode) return;
    setMode(nextMode);
    setShowAddCustom(false);
    setCustomError(null);
    setDraftRows(buildDraftRows(nextMode, rows, initialTargets));
  };

  const handleTargetChange = (key: string, value: string) => {
    setDraftRows((prev) =>
      prev.map((row) =>
        row.key === key ? { ...row, targetInput: value } : row
      )
    );
  };

  const handleCopyCurrentWeights = () => {
    const activeIndices: number[] = [];
    const rounded = draftRows.map((row, idx) => {
      const w = round2(row.pesoAttualePct);
      if (w > 0) activeIndices.push(idx);
      return w;
    });

    if (activeIndices.length === 0) return;

    const sum = round2(rounded.reduce((acc, v) => acc + v, 0));
    const diff = round2(100 - sum);
    const lastIdx = activeIndices[activeIndices.length - 1];
    rounded[lastIdx] = Math.max(0, round2(rounded[lastIdx] + diff));

    setDraftRows((prev) =>
      prev.map((row, idx) => ({
        ...row,
        targetInput: String(rounded[idx]),
      }))
    );
  };

  const handleAddCustomRow = () => {
    const cleanedKey = customIsin.trim().toUpperCase();
    const cleanedLabel = customLabel.trim() || cleanedKey;
    if (!cleanedKey) {
      setCustomError('Inserisci un ISIN o codice identificativo.');
      return;
    }
    if (draftRows.some((r) => r.key.toUpperCase() === cleanedKey)) {
      setCustomError('Questa voce è già presente nella tabella.');
      return;
    }

    setDraftRows((prev) => [
      ...prev,
      {
        key: cleanedKey,
        label: cleanedLabel,
        sublabel:
          cleanedLabel.toUpperCase() !== cleanedKey ? cleanedKey : undefined,
        valoreAttuale: 0,
        pesoAttualePct: 0,
        targetInput: '0',
        isCustom: true,
      },
    ]);
    setCustomIsin('');
    setCustomLabel('');
    setCustomError(null);
    setShowAddCustom(false);
  };

  const handleRemoveCustomRow = (key: string) => {
    setDraftRows((prev) => prev.filter((r) => r.key !== key));
  };

  const parsedSoglia = useMemo(() => {
    const val = parsePercentInput(sogliaInput);
    return val > 0 && val <= 100 ? round2(val) : DEFAULT_SOGLIA_SCOSTAMENTO;
  }, [sogliaInput]);

  const totalTargetPercent = useMemo(() => {
    const sum = draftRows.reduce(
      (acc, row) => acc + parsePercentInput(row.targetInput),
      0
    );
    return round2(sum);
  }, [draftRows]);

  const isTotalValid = Math.abs(totalTargetPercent - 100) <= 0.01;
  const diffFrom100 = round2(100 - totalTargetPercent);

  const hasCurrentWeights = useMemo(
    () => draftRows.some((r) => r.pesoAttualePct > 0),
    [draftRows]
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isTotalValid) return;

    const cleanedTargets: TargetAllocationItem[] = [];
    for (const row of draftRows) {
      const targetPercent = round2(parsePercentInput(row.targetInput));
      if (targetPercent > 0 || row.valoreAttuale > 0) {
        cleanedTargets.push({
          key: row.key,
          label: row.label,
          targetPercent,
        });
      }
    }

    onSave(cleanedTargets, parsedSoglia);
  };

  const handleClearTargets = () => {
    onSave([], parsedSoglia);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="target-allocation-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[1px] dark:bg-black/65"
      onClick={onCancel}
    >
      <div
        className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl dark:border-slate-700 dark:bg-slate-800"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 px-6 py-4 dark:border-slate-700">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <Target
                className="h-5 w-5 shrink-0 text-blue-600 dark:text-[#C4A55A]"
                aria-hidden="true"
              />
              <h2
                id="target-allocation-modal-title"
                className="text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100"
              >
                Imposta target di allocazione
              </h2>
            </div>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Portafoglio{' '}
              <span className="font-medium text-slate-700 dark:text-slate-200">
                {portfolioName}
              </span>{' '}
              · Assegna le percentuali obiettivo (la somma deve essere 100%).
            </p>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Chiudi modale target"
            className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-700 dark:hover:text-slate-100"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
          {/* Controls bar: mode toggle + threshold + helper */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 bg-slate-50/70 px-6 py-3 dark:border-slate-700 dark:bg-slate-900/50">
            <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5 dark:border-slate-600 dark:bg-slate-800">
              <button
                type="button"
                onClick={() => handleModeChange('isin')}
                className={`cursor-pointer rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                  mode === 'isin'
                    ? 'bg-blue-600 text-white shadow-xs dark:bg-[#C4A55A] dark:text-slate-900'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-slate-100'
                }`}
              >
                Per strumento (ISIN)
              </button>
              <button
                type="button"
                onClick={() => handleModeChange('categoria')}
                className={`cursor-pointer rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                  mode === 'categoria'
                    ? 'bg-blue-600 text-white shadow-xs dark:bg-[#C4A55A] dark:text-slate-900'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-slate-100'
                }`}
              >
                Per categoria
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400">
                <span className="font-medium text-slate-700 dark:text-slate-300">
                  Soglia alert (punti %):
                </span>
                <input
                  type="number"
                  min={0.5}
                  max={50}
                  step={0.5}
                  value={sogliaInput}
                  onFocus={(e) => e.target.select()}
                  onChange={(e) => setSogliaInput(e.target.value)}
                  className="w-16 rounded-lg border border-slate-300 bg-white px-2 py-1 text-right font-mono text-xs text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-100 dark:focus:border-[#C4A55A] dark:focus:ring-[#C4A55A]/25"
                />
              </label>

              {hasCurrentWeights && (
                <button
                  type="button"
                  onClick={handleCopyCurrentWeights}
                  className="cursor-pointer rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 transition-colors hover:border-slate-400 hover:bg-slate-100 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-200 dark:hover:border-slate-500 dark:hover:bg-slate-600"
                >
                  Copia pesi attuali
                </button>
              )}
            </div>
          </div>

          {/* Scrollable table body */}
          <div className="min-h-0 flex-1 overflow-y-auto px-6 py-4">
            {draftRows.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-6 text-center text-sm text-slate-600 dark:border-slate-600 dark:bg-slate-900/50 dark:text-slate-400">
                Nessuno strumento presente in portafoglio. Passa alla modalità{' '}
                <span className="font-medium text-slate-800 dark:text-slate-200">
                  Per categoria
                </span>{' '}
                oppure aggiungi un ISIN qui sotto.
              </div>
            ) : (
              <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-700">
                <table className="w-full border-collapse text-left text-sm">
                  <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-600 dark:bg-slate-700 dark:text-slate-200">
                    <tr>
                      <th className="border-b border-slate-200 px-3 py-2.5 dark:border-slate-600">
                        {mode === 'isin' ? 'Nome (ISIN)' : 'Categoria'}
                      </th>
                      <th className="border-b border-slate-200 px-3 py-2.5 text-right dark:border-slate-600">
                        Peso attuale (%)
                      </th>
                      <th className="border-b border-slate-200 px-3 py-2.5 text-right dark:border-slate-600">
                        Target (%)
                      </th>
                      <th className="border-b border-slate-200 px-3 py-2.5 text-right dark:border-slate-600">
                        Scostamento (%)
                      </th>
                      {mode === 'isin' && (
                        <th className="w-10 border-b border-slate-200 px-2 py-2.5 dark:border-slate-600" />
                      )}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-700">
                    {draftRows.map((row) => {
                      const targetVal = parsePercentInput(row.targetInput);
                      const drift = row.pesoAttualePct - targetVal;
                      const isOverThreshold = Math.abs(drift) > parsedSoglia;
                      const driftFormatted =
                        Math.abs(drift) < 0.05
                          ? '0,0%'
                          : `${drift > 0 ? '+' : ''}${formatItDecimal(drift, 1)}%`;

                      return (
                        <tr
                          key={row.key}
                          className="transition-colors hover:bg-slate-50/70 dark:odd:bg-slate-800/50 dark:even:bg-slate-800 dark:hover:bg-slate-700/60"
                        >
                          <td className="px-3 py-2.5">
                            <div className="font-medium text-slate-900 dark:text-slate-100">
                              {row.label}
                            </div>
                            {row.sublabel && (
                              <div className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                                {row.sublabel}
                              </div>
                            )}
                          </td>
                          <td className="px-3 py-2.5 text-right font-mono text-xs text-slate-700 tabular-nums dark:text-slate-300">
                            {formatItDecimal(row.pesoAttualePct, 1)}%
                          </td>
                          <td className="px-3 py-2.5 text-right">
                            <div className="inline-flex items-center justify-end gap-1">
                              <input
                                type="number"
                                min={0}
                                max={100}
                                step="any"
                                value={row.targetInput}
                                onFocus={(e) => e.target.select()}
                                onChange={(e) =>
                                  handleTargetChange(row.key, e.target.value)
                                }
                                aria-label={`Target percentuale per ${row.label}`}
                                className="w-20 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-right font-mono text-sm text-slate-900 tabular-nums focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-100 dark:focus:border-[#C4A55A] dark:focus:ring-[#C4A55A]/25"
                              />
                              <span className="text-xs text-slate-500 dark:text-slate-400">
                                %
                              </span>
                            </div>
                          </td>
                          <td
                            className={`px-3 py-2.5 text-right font-mono text-xs font-medium tabular-nums ${
                              isOverThreshold
                                ? 'text-amber-700 dark:text-[#D4A574]'
                                : 'text-slate-600 dark:text-slate-400'
                            }`}
                          >
                            {driftFormatted}
                          </td>
                          {mode === 'isin' && (
                            <td className="px-2 py-2.5 text-center">
                              {row.isCustom ? (
                                <button
                                  type="button"
                                  onClick={() => handleRemoveCustomRow(row.key)}
                                  title="Rimuovi voce personalizzata"
                                  aria-label={`Rimuovi ${row.label}`}
                                  className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-md text-slate-400 transition-colors hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/50 dark:hover:text-red-400"
                                >
                                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                                </button>
                              ) : null}
                            </td>
                          )}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}

            {/* Optional add custom ISIN row in ISIN mode */}
            {mode === 'isin' && (
              <div className="mt-3">
                {!showAddCustom ? (
                  <button
                    type="button"
                    onClick={() => setShowAddCustom(true)}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-2 py-1 text-xs font-medium text-blue-600 transition-colors hover:bg-blue-50 hover:text-blue-700 dark:text-[#C4A55A] dark:hover:bg-slate-700/60 dark:hover:text-[#D4A574]"
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Aggiungi ISIN non ancora in portafoglio</span>
                  </button>
                ) : (
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-900/50">
                    <div className="flex flex-wrap items-end gap-2">
                      <div className="min-w-[160px] flex-1">
                        <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                          ISIN
                        </label>
                        <input
                          type="text"
                          value={customIsin}
                          onChange={(e) => {
                            setCustomIsin(e.target.value);
                            setCustomError(null);
                          }}
                          placeholder="Es. IE00BK5BQT80"
                          className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs text-slate-900 uppercase focus:border-blue-500 focus:outline-none dark:border-slate-600 dark:bg-slate-700 dark:text-slate-100 dark:placeholder-slate-400 dark:focus:border-[#C4A55A]"
                        />
                      </div>
                      <div className="min-w-[160px] flex-1">
                        <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                          Nome / Ticker
                        </label>
                        <input
                          type="text"
                          value={customLabel}
                          onChange={(e) => setCustomLabel(e.target.value)}
                          placeholder="Es. VWCE"
                          className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-blue-500 focus:outline-none dark:border-slate-600 dark:bg-slate-700 dark:text-slate-100 dark:placeholder-slate-400 dark:focus:border-[#C4A55A]"
                        />
                      </div>
                      <button
                        type="button"
                        onClick={handleAddCustomRow}
                        className="inline-flex min-h-[32px] cursor-pointer items-center rounded-lg bg-slate-800 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-900 dark:bg-[#C4A55A] dark:text-slate-900 dark:hover:bg-[#D4A574]"
                      >
                        Aggiungi
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setShowAddCustom(false);
                          setCustomError(null);
                        }}
                        className="inline-flex min-h-[32px] cursor-pointer items-center rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-200 dark:hover:bg-slate-600"
                      >
                        Chiudi
                      </button>
                    </div>
                    {customError && (
                      <p className="mt-1.5 text-xs text-red-600 dark:text-red-400">
                        {customError}
                      </p>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Total validation summary & action buttons */}
          <div className="border-t border-slate-200 bg-slate-50/80 px-6 py-4 dark:border-slate-700 dark:bg-slate-900/60">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Totale target:{' '}
                  <span
                    className={`font-mono tabular-nums ${
                      isTotalValid
                        ? 'text-emerald-700 dark:text-green-400'
                        : 'text-red-600 dark:text-red-400'
                    }`}
                  >
                    {formatItDecimal(totalTargetPercent, 1)}%
                  </span>
                </span>
                {isTotalValid && (
                  <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-medium text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300">
                    Valido
                  </span>
                )}
              </div>

              {!isTotalValid && (
                <div
                  role="alert"
                  className="flex items-center gap-1.5 text-xs font-medium text-red-600 dark:text-red-400"
                >
                  <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>
                    La somma deve essere 100% (
                    {diffFrom100 > 0
                      ? `mancano ${formatItDecimal(diffFrom100, 1)}%`
                      : `in eccesso di ${formatItDecimal(Math.abs(diffFrom100), 1)}%`}
                    ).
                  </span>
                </div>
              )}
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                {initialTargets.length > 0 && (
                  <button
                    type="button"
                    onClick={handleClearTargets}
                    className="inline-flex min-h-[38px] cursor-pointer items-center rounded-lg border border-red-200 bg-white px-3 py-1.5 text-xs font-medium text-red-600 transition-colors hover:border-red-300 hover:bg-red-50 dark:border-red-500/40 dark:bg-slate-800 dark:text-red-400 dark:hover:bg-red-950/40"
                  >
                    Rimuovi target
                  </button>
                )}
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onCancel}
                  className="inline-flex min-h-[40px] cursor-pointer items-center justify-center rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:border-slate-400 hover:bg-slate-100 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-200 dark:hover:bg-slate-600"
                >
                  Annulla
                </button>
                <button
                  type="submit"
                  disabled={!isTotalValid || draftRows.length === 0}
                  className="inline-flex min-h-[40px] cursor-pointer items-center justify-center rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:text-slate-500 dark:bg-[#C4A55A] dark:text-slate-900 dark:hover:bg-[#D4A574] dark:disabled:bg-slate-700 dark:disabled:text-slate-500"
                >
                  Salva target
                </button>
              </div>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
