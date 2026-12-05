export type FrequenzaAcquisto = 'mensile' | 'trimestrale' | 'annuale';

export const FREQUENZA_ACQUISTO_OPTIONS: ReadonlyArray<{
  value: FrequenzaAcquisto;
  label: string;
}> = [
  { value: 'mensile', label: 'Mensile' },
  { value: 'trimestrale', label: 'Trimestrale' },
  { value: 'annuale', label: 'Annuale' },
];

export const FREQUENZA_ACQUISTO_LABELS: Record<FrequenzaAcquisto, string> = {
  mensile: 'Mensile',
  trimestrale: 'Trimestrale',
  annuale: 'Annuale',
};

export const sanitizeFrequenzaAcquisto = (
  value: unknown
): FrequenzaAcquisto => {
  if (value === 'trimestrale' || value === 'annuale' || value === 'mensile') {
    return value;
  }
  return 'mensile';
};

export interface TargetAllocationItem {
  key: string;
  label: string;
  targetPercent: number;
}

export interface TargetPortfolioRow {
  id: string;
  nome: string;
  isin: string;
  categoria: string;
  valoreAttuale: number;
  prezzoAttuale?: number;
  frequenzaAcquisto?: FrequenzaAcquisto;
}

export interface TargetDriftItem {
  key: string;
  label: string;
  valoreAttuale: number;
  pesoAttualePct: number;
  targetPercent: number;
  scostamentoPct: number;
}

export interface RebalanceAllocationRow extends TargetDriftItem {
  frequenzaAcquisto: FrequenzaAcquisto;
  canBuyThisMonth: boolean;
  targetValue: number;
  deltaEuro: number;
  importoConsigliato: number;
  prezzoQuota: number | null;
  quoteIntere: number | null;
  importoEffettivoQuote: number | null;
  residuoQuote: number;
  note: string;
  noteKind: 'pause' | 'extra' | 'schedule' | 'ok';
}

export interface RebalanceDistributionResult {
  valoreTotaleAttuale: number;
  importoInvestire: number;
  valoreTotaleDopo: number;
  sogliaScostamento: number;
  consideraQuoteIntere: boolean;
  rows: RebalanceAllocationRow[];
  totaleConsigliato: number;
  totaleEffettivoQuote: number;
  totaleResiduo: number;
  summaryText: string;
}

export const DEFAULT_SOGLIA_SCOSTAMENTO = 5;

export const KNOWN_ASSET_CATEGORIES: ReadonlyArray<string> = [
  'Azioni',
  'Obbligazioni',
  'ETF',
  'Fondi',
  'Polizze',
  'Liquidità',
  'Altro',
];

const ITALIAN_MONTHS: ReadonlyArray<string> = [
  'gennaio',
  'febbraio',
  'marzo',
  'aprile',
  'maggio',
  'giugno',
  'luglio',
  'agosto',
  'settembre',
  'ottobre',
  'novembre',
  'dicembre',
];

const round2 = (value: number): number =>
  Math.round((value + Number.EPSILON) * 100) / 100;

export const sanitizeSogliaScostamento = (value: unknown): number => {
  const num = Number(value);
  if (!Number.isFinite(num) || num <= 0 || num > 100) {
    return DEFAULT_SOGLIA_SCOSTAMENTO;
  }
  return round2(num);
};

export const normalizeTargetAllocation = (
  raw: unknown
): TargetAllocationItem[] => {
  if (!Array.isArray(raw)) return [];
  const items: TargetAllocationItem[] = [];
  const seenKeys = new Set<string>();

  for (const entry of raw) {
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) continue;
    const obj = entry as Record<string, unknown>;
    const key = typeof obj.key === 'string' ? obj.key.trim() : '';
    const label = typeof obj.label === 'string' ? obj.label.trim() : key;
    const targetPercent = Number(obj.targetPercent);
    if (
      !key ||
      !Number.isFinite(targetPercent) ||
      targetPercent < 0 ||
      targetPercent > 100
    ) {
      continue;
    }
    const dedupeKey = key.toUpperCase();
    if (seenKeys.has(dedupeKey)) continue;
    seenKeys.add(dedupeKey);
    items.push({
      key,
      label: label || key,
      targetPercent: round2(targetPercent),
    });
  }

  return items;
};

export const isCategoryTargetKey = (key: string): boolean =>
  KNOWN_ASSET_CATEGORIES.includes(key.trim());

const resolveMatchingRowsForTargetKey = (
  key: string,
  rows: TargetPortfolioRow[]
): TargetPortfolioRow[] => {
  const trimmedKey = key.trim();
  if (!trimmedKey) return [];

  if (isCategoryTargetKey(trimmedKey)) {
    return rows.filter((row) => row.categoria === trimmedKey);
  }

  const upperKey = trimmedKey.toUpperCase();
  const byIsin = rows.filter(
    (row) => row.isin.trim().toUpperCase() === upperKey
  );
  if (byIsin.length > 0) {
    return byIsin;
  }

  return rows.filter((row) => row.id === trimmedKey);
};

export const resolveCurrentValueForTargetKey = (
  key: string,
  rows: TargetPortfolioRow[]
): number => {
  const matched = resolveMatchingRowsForTargetKey(key, rows);
  let sum = 0;
  for (const row of matched) {
    sum += Number.isFinite(row.valoreAttuale)
      ? Math.max(0, row.valoreAttuale)
      : 0;
  }
  return sum;
};

const resolveFrequencyForTargetKey = (
  key: string,
  rows: TargetPortfolioRow[]
): FrequenzaAcquisto => {
  const matched = resolveMatchingRowsForTargetKey(key, rows);
  if (matched.length === 0) return 'mensile';

  const freqs = matched.map((r) => sanitizeFrequenzaAcquisto(r.frequenzaAcquisto));
  const first = freqs[0];
  if (freqs.every((f) => f === first)) {
    return first;
  }
  // If multiple rows under the same category have mixed frequencies, allow monthly if any is monthly
  if (freqs.includes('mensile')) return 'mensile';
  if (freqs.includes('trimestrale')) return 'trimestrale';
  return 'annuale';
};

const resolveUnitPriceForTargetKey = (
  key: string,
  rows: TargetPortfolioRow[]
): number | null => {
  const matched = resolveMatchingRowsForTargetKey(key, rows);
  if (matched.length === 0) return null;

  const positivePrices = matched
    .map((r) => r.prezzoAttuale)
    .filter((p): p is number => typeof p === 'number' && Number.isFinite(p) && p > 0);

  if (positivePrices.length === 0) return null;
  if (matched.length === 1 || positivePrices.length === 1) {
    return positivePrices[0];
  }

  const first = positivePrices[0];
  if (positivePrices.every((p) => Math.abs(p - first) < 0.001)) {
    return first;
  }
  return null;
};

const getStartMonthFromCreatedAt = (portfolioCreatedAt?: string): number => {
  if (portfolioCreatedAt) {
    const parsedMs = Date.parse(portfolioCreatedAt);
    if (Number.isFinite(parsedMs)) {
      return new Date(parsedMs).getMonth() + 1; // 1..12
    }
  }
  return 1; // default gennaio
};

const evaluateFrequencyEligibility = (
  frequenza: FrequenzaAcquisto,
  portfolioCreatedAt?: string,
  referenceDate: Date = new Date()
): { canBuy: boolean; scheduleNote: string | null } => {
  if (frequenza === 'mensile') {
    return { canBuy: true, scheduleNote: null };
  }

  const startMonth = getStartMonthFromCreatedAt(portfolioCreatedAt);
  const currentMonth = referenceDate.getMonth() + 1; // 1..12

  if (frequenza === 'trimestrale') {
    // Mesi 1, 4, 7, 10 rispetto al mese di creazione del portafoglio (o gen/apr/lug/ott se assente)
    const offset = ((currentMonth - startMonth) % 3 + 3) % 3;
    if (offset === 0) {
      return { canBuy: true, scheduleNote: null };
    }
    return { canBuy: false, scheduleNote: "Non è il mese dell'acquisto" };
  }

  // Annuale: solo nel mese di creazione del portafoglio (o gennaio se assente)
  if (currentMonth === startMonth) {
    return { canBuy: true, scheduleNote: null };
  }
  const monthName = ITALIAN_MONTHS[startMonth - 1] ?? 'gennaio';
  return {
    canBuy: false,
    scheduleNote: `Acquisto annuale a ${monthName}`,
  };
};

export const calculateTargetDrifts = (
  rows: TargetPortfolioRow[],
  targetAllocation: TargetAllocationItem[]
): { valoreTotale: number; items: TargetDriftItem[] } => {
  let valoreTotale = 0;
  for (const row of rows) {
    valoreTotale += Number.isFinite(row.valoreAttuale)
      ? Math.max(0, row.valoreAttuale)
      : 0;
  }

  const items: TargetDriftItem[] = targetAllocation.map((target) => {
    const valoreAttuale = resolveCurrentValueForTargetKey(target.key, rows);
    const pesoAttualePct =
      valoreTotale > 0 ? (valoreAttuale / valoreTotale) * 100 : 0;
    const scostamentoPct = pesoAttualePct - target.targetPercent;
    return {
      key: target.key,
      label: target.label,
      valoreAttuale,
      pesoAttualePct,
      targetPercent: target.targetPercent,
      scostamentoPct,
    };
  });

  return { valoreTotale, items };
};

const formatCompactEuroForSummary = (value: number): string => {
  const isWhole = Math.abs(value - Math.round(value)) < 0.005;
  return `${value.toLocaleString('it-IT', {
    minimumFractionDigits: isWhole ? 0 : 2,
    maximumFractionDigits: isWhole ? 0 : 2,
  })}€`;
};

export const calculateRebalanceDistribution = (
  rows: TargetPortfolioRow[],
  targetAllocation: TargetAllocationItem[],
  importoInvestireRaw: number,
  sogliaScostamentoRaw = DEFAULT_SOGLIA_SCOSTAMENTO,
  portfolioCreatedAt?: string,
  referenceDate: Date = new Date(),
  consideraQuoteIntere = false
): RebalanceDistributionResult => {
  const importoInvestire =
    Number.isFinite(importoInvestireRaw) && importoInvestireRaw > 0
      ? round2(importoInvestireRaw)
      : 0;
  const sogliaScostamento = sanitizeSogliaScostamento(sogliaScostamentoRaw);

  const { valoreTotale, items } = calculateTargetDrifts(rows, targetAllocation);
  const valoreTotaleDopo = valoreTotale + importoInvestire;

  // Step 2 & 3: compute targetValue, delta, and purchase frequency eligibility
  const baseItems = items.map((item) => {
    const frequenzaAcquisto = resolveFrequencyForTargetKey(item.key, rows);
    const { canBuy, scheduleNote } = evaluateFrequencyEligibility(
      frequenzaAcquisto,
      portfolioCreatedAt,
      referenceDate
    );
    const targetValue = (item.targetPercent / 100) * valoreTotaleDopo;
    const deltaEuro = targetValue - item.valoreAttuale;
    const positiveNeed = canBuy && deltaEuro > 0 ? deltaEuro : 0;
    return {
      ...item,
      frequenzaAcquisto,
      canBuyThisMonth: canBuy,
      scheduleNote,
      targetValue,
      deltaEuro,
      positiveNeed,
    };
  });

  // Step 4 & 5: purchase-only distribution across eligible positions with delta > 0
  const totalPositiveNeed = baseItems.reduce(
    (acc, item) => acc + item.positiveNeed,
    0
  );

  // Fallback weights if eligible items exist but none has delta > 0 (e.g., all under-target items are locked by schedule)
  const totalEligibleTargetPct =
    totalPositiveNeed <= 0
      ? baseItems.reduce(
          (acc, item) =>
            acc + (item.canBuyThisMonth && item.targetPercent > 0 ? item.targetPercent : 0),
          0
        )
      : 0;

  const effectiveWeights = baseItems.map((item) => {
    if (importoInvestire <= 0 || !item.canBuyThisMonth) return 0;
    if (totalPositiveNeed > 0) return item.positiveNeed;
    if (totalEligibleTargetPct > 0) return Math.max(0, item.targetPercent);
    return 0;
  });

  const totalEffectiveWeight = effectiveWeights.reduce((acc, w) => acc + w, 0);

  const rawBuys = effectiveWeights.map((weight) => {
    if (importoInvestire <= 0 || weight <= 0 || totalEffectiveWeight <= 0) {
      return 0;
    }
    return (weight / totalEffectiveWeight) * importoInvestire;
  });

  // Step 6: round to 2 decimals and adjust last positive eligible item so sum === importoInvestire
  const roundedBuys = rawBuys.map((val) => round2(val));
  if (importoInvestire > 0 && totalEffectiveWeight > 0) {
    const roundedSum = round2(roundedBuys.reduce((acc, v) => acc + v, 0));
    const diff = round2(importoInvestire - roundedSum);

    if (Math.abs(diff) >= 0.005) {
      let adjustIndex = -1;
      for (let i = baseItems.length - 1; i >= 0; i -= 1) {
        if (effectiveWeights[i] > 0 && roundedBuys[i] + diff >= 0) {
          adjustIndex = i;
          break;
        }
      }
      if (adjustIndex === -1) {
        let maxVal = -1;
        for (let i = 0; i < roundedBuys.length; i += 1) {
          if (roundedBuys[i] > maxVal) {
            maxVal = roundedBuys[i];
            adjustIndex = i;
          }
        }
      }
      if (adjustIndex >= 0) {
        roundedBuys[adjustIndex] = Math.max(
          0,
          round2(roundedBuys[adjustIndex] + diff)
        );
      }
    }
  }

  const resultRows: RebalanceAllocationRow[] = baseItems.map((item, idx) => {
    const importoConsigliato = roundedBuys[idx] ?? 0;
    let note = 'In linea';
    let noteKind: 'pause' | 'extra' | 'schedule' | 'ok' = 'ok';

    if (!item.canBuyThisMonth && item.scheduleNote) {
      note = item.scheduleNote;
      noteKind = 'schedule';
    } else if (
      item.scostamentoPct > sogliaScostamento ||
      (importoInvestire > 0 && importoConsigliato === 0 && item.deltaEuro <= 0)
    ) {
      note = 'Pausa acquisti';
      noteKind = 'pause';
    } else if (item.scostamentoPct < -sogliaScostamento) {
      note = 'Acquisto extra';
      noteKind = 'extra';
    }

    const prezzoQuota = resolveUnitPriceForTargetKey(item.key, rows);
    let quoteIntere: number | null = null;
    let importoEffettivoQuote: number | null = null;
    let residuoQuote = 0;

    if (consideraQuoteIntere) {
      if (prezzoQuota !== null && prezzoQuota > 0) {
        if (importoConsigliato > 0) {
          quoteIntere = Math.floor(importoConsigliato / prezzoQuota);
          importoEffettivoQuote = round2(quoteIntere * prezzoQuota);
          residuoQuote = Math.max(
            0,
            round2(importoConsigliato - importoEffettivoQuote)
          );
        } else {
          quoteIntere = 0;
          importoEffettivoQuote = 0;
          residuoQuote = 0;
        }
      }
    }

    return {
      key: item.key,
      label: item.label,
      valoreAttuale: item.valoreAttuale,
      pesoAttualePct: item.pesoAttualePct,
      targetPercent: item.targetPercent,
      scostamentoPct: item.scostamentoPct,
      frequenzaAcquisto: item.frequenzaAcquisto,
      canBuyThisMonth: item.canBuyThisMonth,
      targetValue: item.targetValue,
      deltaEuro: item.deltaEuro,
      importoConsigliato,
      prezzoQuota,
      quoteIntere,
      importoEffettivoQuote,
      residuoQuote,
      note,
      noteKind,
    };
  });

  const totaleConsigliato = round2(
    resultRows.reduce((acc, row) => acc + row.importoConsigliato, 0)
  );

  const totaleResiduo = consideraQuoteIntere
    ? round2(resultRows.reduce((acc, row) => acc + row.residuoQuote, 0))
    : 0;

  const totaleEffettivoQuote = consideraQuoteIntere
    ? round2(
        resultRows.reduce(
          (acc, row) =>
            acc +
            (row.importoEffettivoQuote !== null
              ? row.importoEffettivoQuote
              : row.importoConsigliato),
          0
        )
      )
    : totaleConsigliato;

  const valoreTotaleDopoEffettivo = consideraQuoteIntere
    ? round2(valoreTotale + totaleEffettivoQuote)
    : valoreTotaleDopo;

  const summaryText =
    resultRows.length > 0
      ? `Questo mese: ${resultRows
          .map((row) => {
            if (consideraQuoteIntere && row.quoteIntere !== null) {
              if (row.importoConsigliato <= 0) {
                return `0 quote ${row.label}`;
              }
              if (row.quoteIntere === 0) {
                return `0 quote ${row.label} (importo insufficiente)`;
              }
              const qLabel = row.quoteIntere === 1 ? 'quota' : 'quote';
              return row.residuoQuote > 0
                ? `${row.quoteIntere} ${qLabel} ${row.label} (avanzano ${formatCompactEuroForSummary(row.residuoQuote)})`
                : `${row.quoteIntere} ${qLabel} ${row.label}`;
            }
            return `${formatCompactEuroForSummary(row.importoConsigliato)} ${row.label}`;
          })
          .join(', ')}`
      : '';

  return {
    valoreTotaleAttuale: valoreTotale,
    importoInvestire,
    valoreTotaleDopo: valoreTotaleDopoEffettivo,
    sogliaScostamento,
    consideraQuoteIntere,
    rows: resultRows,
    totaleConsigliato,
    totaleEffettivoQuote,
    totaleResiduo,
    summaryText,
  };
};
