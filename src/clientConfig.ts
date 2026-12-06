export interface ClientConfig {
  logoUrl: string;
  logoHeight: number;
  mottoBanner: string;
  mottoFooter: string;
  copyright: string;
  companyLine: string;
  contactLine: string;
}

export const DEFAULT_BANNER_SUBTITLE = 'Analisi personale investimenti';
export const DEFAULT_FOOTER_MOTTO =
  "Questa app non fornisce consulenza finanziaria. I dati sono inseriti manualmente dall'utente e servono solo per un'analisi personale.";
export const DEFAULT_COPYRIGHT =
  '© 2026 Analizzatore di Portafoglio. Tutti i diritti riservati.';

export const clientConfig: ClientConfig = {
  logoUrl: '', // DataURL o percorso (es. '/logo-cliente.png')
  logoHeight: 32, // px
  mottoBanner: '', // Sottotitolo del banner (se vuoto, usa il default)
  mottoFooter: '', // Motto del footer (se vuoto, usa il default)
  copyright: DEFAULT_COPYRIGHT,
  companyLine: '', // Riga azienda (opzionale)
  contactLine: '', // Riga contatti (opzionale)
};

export const LOGO_BANNER_STORAGE_KEY = 'logo_banner_url';
export const LOGO_FOOTER_STORAGE_KEY = 'logo_footer_url';
export const LOGO_SYNC_FOOTER_STORAGE_KEY = 'sync_footer_logo';
const LEGACY_SYNC_FOOTER_STORAGE_KEY = 'logo_sync_footer';
export const CUSTOM_LOGO_STORAGE_KEY = 'logo_custom';
export const CUSTOM_LOGO_EVENT = 'pa-custom-logo-change';

export function getStoredBannerLogo(): string {
  if (typeof window === 'undefined') return '';
  try {
    return (
      window.localStorage.getItem(LOGO_BANNER_STORAGE_KEY) ??
      window.localStorage.getItem(CUSTOM_LOGO_STORAGE_KEY) ??
      ''
    );
  } catch {
    return '';
  }
}

export function setStoredBannerLogo(dataUrl: string | null): boolean {
  if (typeof window === 'undefined') return false;
  try {
    // Rimuovi eventuale chiave legacy per evitare duplicati e quota exceeded
    window.localStorage.removeItem(CUSTOM_LOGO_STORAGE_KEY);
    if (dataUrl && dataUrl.trim().length > 0) {
      window.localStorage.setItem(LOGO_BANNER_STORAGE_KEY, dataUrl.trim());
    } else {
      window.localStorage.removeItem(LOGO_BANNER_STORAGE_KEY);
    }
    window.dispatchEvent(new CustomEvent(CUSTOM_LOGO_EVENT));
    return true;
  } catch {
    return false;
  }
}

export function getStoredFooterLogo(): string {
  if (typeof window === 'undefined') return '';
  try {
    return window.localStorage.getItem(LOGO_FOOTER_STORAGE_KEY) ?? '';
  } catch {
    return '';
  }
}

export function setStoredFooterLogo(dataUrl: string | null): boolean {
  if (typeof window === 'undefined') return false;
  try {
    if (dataUrl && dataUrl.trim().length > 0) {
      window.localStorage.setItem(LOGO_FOOTER_STORAGE_KEY, dataUrl.trim());
    } else {
      window.localStorage.removeItem(LOGO_FOOTER_STORAGE_KEY);
    }
    window.dispatchEvent(new CustomEvent(CUSTOM_LOGO_EVENT));
    return true;
  } catch {
    return false;
  }
}

export function getStoredSyncFooter(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    const raw =
      window.localStorage.getItem(LOGO_SYNC_FOOTER_STORAGE_KEY) ??
      window.localStorage.getItem(LEGACY_SYNC_FOOTER_STORAGE_KEY);
    return raw === null ? true : raw === 'true';
  } catch {
    return true;
  }
}

export function setStoredSyncFooter(enabled: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(LEGACY_SYNC_FOOTER_STORAGE_KEY);
    window.localStorage.setItem(
      LOGO_SYNC_FOOTER_STORAGE_KEY,
      enabled ? 'true' : 'false'
    );
  } catch {
    // Ignore storage errors
  }
}

/**
 * Converte clientConfig.logoHeight (px) in classi Tailwind responsive per il banner:
 * - Mobile: 40px (h-10)
 * - Desktop (sm+): almeno 64px (sm:h-16), fino a 72px (sm:h-[72px]) se configurato più grande
 */
export function getLogoHeightClass(heightPx: number): string {
  const numeric = Number.isFinite(heightPx) ? Math.round(heightPx) : 64;
  const desktopClass =
    numeric >= 72
      ? 'sm:h-[72px]'
      : numeric >= 68
        ? 'sm:h-[68px]'
        : 'sm:h-16';
  return `h-10 ${desktopClass}`;
}
