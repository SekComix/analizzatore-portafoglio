export type SnapshotTipo = 'automatica' | 'manuale';

export interface PortfolioSnapshot {
  id: string;
  data: string; // ISO date YYYY-MM-DD
  tipo: SnapshotTipo;
  valoreTotale: number;
  investitoTotale: number;
  plTotale: number;
  plPerc: number;
  allocazione: Record<string, number>;
  savedAt?: string;
}

export interface SnapshotInput {
  data?: string;
  tipo?: SnapshotTipo;
  valoreTotale: number;
  investitoTotale: number;
  plTotale: number;
  plPerc: number;
  allocazione: Record<string, number>;
}

export const STORICO_STORAGE_PREFIX = 'portafoglio_storico_';

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

const round2 = (value: number): number =>
  Math.round((value + Number.EPSILON) * 100) / 100;

export const getTodayIsoDateLocal = (): string => {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

export const getCurrentYearMonthLocal = (): string =>
  getTodayIsoDateLocal().slice(0, 7);

const sanitizeAllocazione = (raw: unknown): Record<string, number> => {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return {};
  }
  const result: Record<string, number> = {};
  for (const [key, val] of Object.entries(raw as Record<string, unknown>)) {
    const num = Number(val);
    if (key.trim() && Number.isFinite(num) && num >= 0) {
      result[key] = round2(num);
    }
  }
  return result;
};

const sanitizeSnapshot = (
  raw: unknown,
  fallbackIndex: number
): PortfolioSnapshot | null => {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return null;
  }
  const obj = raw as Record<string, unknown>;
  const dataStr =
    typeof obj.data === 'string' && ISO_DATE_RE.test(obj.data.trim())
      ? obj.data.trim()
      : null;
  if (!dataStr) return null;

  const valoreTotale = Number(obj.valoreTotale);
  const investitoTotale = Number(obj.investitoTotale);
  const plTotale = Number(obj.plTotale);
  const plPerc = Number(obj.plPerc);

  if (
    !Number.isFinite(valoreTotale) ||
    !Number.isFinite(investitoTotale) ||
    !Number.isFinite(plTotale) ||
    !Number.isFinite(plPerc)
  ) {
    return null;
  }

  const id =
    typeof obj.id === 'string' && obj.id.trim()
      ? obj.id.trim()
      : `snap-${dataStr}-${fallbackIndex}`;

  const savedAt =
    typeof obj.savedAt === 'string' && obj.savedAt.trim()
      ? obj.savedAt.trim()
      : undefined;

  const tipo: SnapshotTipo =
    obj.tipo === 'automatica' ? 'automatica' : 'manuale';

  return {
    id,
    data: dataStr,
    tipo,
    valoreTotale: round2(valoreTotale),
    investitoTotale: round2(investitoTotale),
    plTotale: round2(plTotale),
    plPerc: round2(plPerc),
    allocazione: sanitizeAllocazione(obj.allocazione),
    ...(savedAt ? { savedAt } : {}),
  };
};

const sortSnapshotsChronologically = (
  items: PortfolioSnapshot[]
): PortfolioSnapshot[] =>
  [...items].sort((a, b) => {
    if (a.data !== b.data) {
      return a.data.localeCompare(b.data);
    }
    return (a.savedAt ?? '').localeCompare(b.savedAt ?? '');
  });

export function getSnapshots(portafoglioId: string): PortfolioSnapshot[] {
  if (!portafoglioId) return [];
  try {
    const raw = window.localStorage.getItem(
      `${STORICO_STORAGE_PREFIX}${portafoglioId}`
    );
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];

    const sanitized: PortfolioSnapshot[] = [];
    for (let i = 0; i < parsed.length; i += 1) {
      const snap = sanitizeSnapshot(parsed[i], i);
      if (snap) sanitized.push(snap);
    }
    return sortSnapshotsChronologically(sanitized);
  } catch {
    return [];
  }
}

export function hasSnapshotForMonth(
  portafoglioId: string,
  yearMonth: string = getCurrentYearMonthLocal()
): boolean {
  const snapshots = getSnapshots(portafoglioId);
  return snapshots.some(
    (snap) => snap.tipo === 'automatica' && snap.data.startsWith(yearMonth)
  );
}

export function saveSnapshot(
  portafoglioId: string,
  data: SnapshotInput
): PortfolioSnapshot[] {
  if (!portafoglioId) return [];

  const dateStr =
    data.data && ISO_DATE_RE.test(data.data.trim())
      ? data.data.trim()
      : getTodayIsoDateLocal();

  const existing = getSnapshots(portafoglioId);
  const tipo: SnapshotTipo =
    data.tipo === 'automatica' ? 'automatica' : 'manuale';

  const nextSnapshot: PortfolioSnapshot = {
    id: `snap-${dateStr}-${Date.now()}`,
    data: dateStr,
    tipo,
    valoreTotale: round2(Number.isFinite(data.valoreTotale) ? data.valoreTotale : 0),
    investitoTotale: round2(
      Number.isFinite(data.investitoTotale) ? data.investitoTotale : 0
    ),
    plTotale: round2(Number.isFinite(data.plTotale) ? data.plTotale : 0),
    plPerc: round2(Number.isFinite(data.plPerc) ? data.plPerc : 0),
    allocazione: sanitizeAllocazione(data.allocazione),
    savedAt: new Date().toISOString(),
  };

  // Replace existing snapshot for the exact same date (YYYY-MM-DD) and tipo, or append
  const sameDayIdx = existing.findIndex(
    (s) => s.data === dateStr && s.tipo === tipo
  );
  const updated =
    sameDayIdx >= 0
      ? existing.map((item, idx) => (idx === sameDayIdx ? nextSnapshot : item))
      : [...existing, nextSnapshot];

  const sorted = sortSnapshotsChronologically(updated);

  try {
    window.localStorage.setItem(
      `${STORICO_STORAGE_PREFIX}${portafoglioId}`,
      JSON.stringify(sorted)
    );
  } catch {
    // Ignore storage quota errors gracefully
  }

  return sorted;
}

export function deleteSnapshots(
  portafoglioId: string,
  tipoFilter?: SnapshotTipo
): PortfolioSnapshot[] {
  if (!portafoglioId) return [];
  const storageKey = `${STORICO_STORAGE_PREFIX}${portafoglioId}`;
  try {
    if (!tipoFilter) {
      window.localStorage.removeItem(storageKey);
      return [];
    }
    const existing = getSnapshots(portafoglioId);
    const remaining = existing.filter((snap) => snap.tipo !== tipoFilter);
    if (remaining.length === 0) {
      window.localStorage.removeItem(storageKey);
    } else {
      window.localStorage.setItem(storageKey, JSON.stringify(remaining));
    }
    return remaining;
  } catch {
    // Ignore storage errors gracefully
    return [];
  }
}
