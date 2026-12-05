import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  FileText,
  Loader2,
  ShieldAlert,
} from 'lucide-react';
import { RegiaContext, type RegiaContextValue, type RegiaMode } from './RegiaContext';
import {
  DEFAULT_BRAND_CONFIG,
  REGIA_APP_VERSION,
  REGIA_MODULE_CODE,
  clearProfileSlugFromSession,
  fetchClientProfile,
  fetchGlobalBrandConfig,
  readBrandConfigCache,
  resolveProfileSlugFromUrl,
  sanitizeAccentColor,
  saveProfileSlugToSession,
  type LicenseBlockReason,
  type RegiaBrandConfig,
  type RegiaClientProfile,
} from './regiaConnector';

export { useRegiaContext, type RegiaContextValue, type RegiaMode } from './RegiaContext';

interface RegiaShellProps {
  children: React.ReactNode;
}

interface BannerThemeClasses {
  bar: string;
  subtleText: string;
  mutedText: string;
  badge: string;
  actionButton: string;
  backButton: string;
  divider: string;
  licenseBadge: string;
  licenseIcon: string;
}

function getBannerThemeClasses(bannerTheme: string): BannerThemeClasses {
  const normalized = bannerTheme.trim().toLowerCase();
  if (normalized === 'light' || normalized === 'chiaro') {
    return {
      bar: 'bg-white text-slate-900 border-slate-200',
      subtleText: 'text-slate-600',
      mutedText: 'text-slate-500',
      badge: 'border-slate-200 bg-slate-100/90 text-slate-800',
      actionButton:
        'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 hover:text-slate-900',
      backButton:
        'border-slate-300 bg-white text-slate-800 hover:bg-slate-100',
      divider: 'bg-slate-200',
      licenseBadge: 'border-emerald-300 bg-emerald-50 text-emerald-800',
      licenseIcon: 'text-emerald-600',
    };
  }
  if (normalized === 'slate') {
    return {
      bar: 'bg-slate-800 text-slate-100 border-slate-700',
      subtleText: 'text-slate-300',
      mutedText: 'text-slate-400',
      badge: 'border-slate-600/80 bg-slate-900/60 text-slate-100',
      actionButton:
        'border-slate-600 bg-slate-700/60 text-slate-200 hover:bg-slate-700 hover:text-white',
      backButton:
        'border-slate-500/80 bg-slate-900/50 text-slate-100 hover:bg-slate-700',
      divider: 'bg-slate-700',
      licenseBadge: 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300',
      licenseIcon: 'text-emerald-400',
    };
  }
  // Default: 'dark' / 'navy' / 'scuro'
  return {
    bar: 'bg-slate-900 text-slate-100 border-slate-800',
    subtleText: 'text-slate-300',
    mutedText: 'text-slate-400',
    badge: 'border-slate-700/90 bg-slate-800/90 text-slate-100',
    actionButton:
      'border-slate-700 bg-slate-800/80 text-slate-200 hover:bg-slate-700 hover:text-white',
    backButton:
      'border-slate-600 bg-slate-800 text-slate-100 hover:bg-slate-700',
    divider: 'bg-slate-700',
    licenseBadge: 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300',
    licenseIcon: 'text-emerald-400',
  };
}

function getLogoWrapperClass(logoBgStyle: string): string {
  const normalized = logoBgStyle.trim().toLowerCase();
  if (normalized === 'white' || normalized === 'light') {
    return 'rounded-md bg-white px-2 py-0.5 shadow-2xs';
  }
  if (normalized === 'pill') {
    return 'rounded-full bg-white/95 px-2.5 py-0.5 shadow-2xs';
  }
  if (normalized === 'dark') {
    return 'rounded-md bg-slate-950 px-2 py-0.5 ring-1 ring-slate-700';
  }
  return '';
}

function getLicenseBlockCopy(
  reason: LicenseBlockReason,
  slug: string,
  profile: RegiaClientProfile | null
): { title: string; description: string } {
  switch (reason) {
    case 'not_found':
      return {
        title: 'Profilo non trovato',
        description: `Profilo '${slug}' non trovato. Verifica il link.`,
      };
    case 'inactive':
      return {
        title: 'Licenza non attiva',
        description: `La licenza per il profilo "${profile?.displayName ?? slug}" non è attualmente attiva (stato: ${profile?.status || 'non attivo'}).`,
      };
    case 'expired':
      return {
        title: 'Licenza scaduta',
        description: `La licenza associata al profilo "${profile?.displayName ?? slug}" è scaduta. Contatta il tuo studio di riferimento per il rinnovo.`,
      };
    case 'module_disabled':
      return {
        title: 'Modulo non abilitato',
        description: `Il modulo Analizzatore di Portafoglio (${REGIA_MODULE_CODE}) non è abilitato per il profilo "${profile?.displayName ?? slug}".`,
      };
  }
}

export function RegiaShell({ children }: RegiaShellProps) {
  const [locationSearch, setLocationSearch] = useState<string>(() =>
    typeof window !== 'undefined' ? window.location.search : ''
  );
  const [profileSlug, setProfileSlug] = useState<string | null>(() =>
    resolveProfileSlugFromUrl()
  );
  const mode: RegiaMode = profileSlug ? 'client' : 'studio';

  const [brand, setBrand] = useState<RegiaBrandConfig>(
    () => readBrandConfigCache() ?? DEFAULT_BRAND_CONFIG
  );
  const [clientProfile, setClientProfile] = useState<RegiaClientProfile | null>(
    null
  );
  const [licenseStatus, setLicenseStatus] = useState<
    'ready' | 'loading' | 'blocked'
  >(() => (profileSlug ? 'loading' : 'ready'));
  const [blockReason, setBlockReason] = useState<LicenseBlockReason | null>(
    null
  );

  // Ascolta eventuali cambi di URL (popstate / hashchange)
  useEffect(() => {
    const syncLocation = () => {
      setLocationSearch(window.location.search);
    };
    window.addEventListener('popstate', syncLocation);
    window.addEventListener('hashchange', syncLocation);
    return () => {
      window.removeEventListener('popstate', syncLocation);
      window.removeEventListener('hashchange', syncLocation);
    };
  }, []);

  // Rilegge il parametro ?profilo= ogni volta che cambia window.location.search
  const currentWindowSearch =
    typeof window !== 'undefined' ? window.location.search : '';

  useEffect(() => {
    const resolved = resolveProfileSlugFromUrl();
    setProfileSlug(resolved);
  }, [locationSearch, currentWindowSearch]);

  useEffect(() => {
    let cancelled = false;

    fetchGlobalBrandConfig().then((resolvedBrand) => {
      if (!cancelled) {
        setBrand(resolvedBrand);
      }
    });

    if (!profileSlug) {
      setClientProfile(null);
      setLicenseStatus('ready');
      setBlockReason(null);
      return () => {
        cancelled = true;
      };
    }

    setLicenseStatus('loading');
    fetchClientProfile(profileSlug).then((result) => {
      if (cancelled) return;
      if (result.status === 'active') {
        setClientProfile(result.profile);
        setLicenseStatus('ready');
        setBlockReason(null);
      } else if (result.status === 'blocked') {
        setClientProfile(result.profile);
        setBlockReason(result.reason);
        setLicenseStatus('blocked');
      } else {
        // Parametro ?profilo= presente ma profilo non recuperabile su Firestore:
        // mostra messaggio chiaro invece di restare silenziosamente in modalità Studio
        setClientProfile(null);
        setBlockReason('not_found');
        setLicenseStatus('blocked');
      }
    });

    return () => {
      cancelled = true;
    };
  }, [profileSlug]);

  const activateClientProfile = useCallback((slug: string) => {
    const cleanSlug = slug.trim();
    if (!cleanSlug) return;
    saveProfileSlugToSession(cleanSlug);
    setProfileSlug(cleanSlug);
  }, []);

  const returnToStudioMode = useCallback(() => {
    clearProfileSlugFromSession();
    try {
      const url = new URL(window.location.href);
      if (url.searchParams.has('profilo')) {
        url.searchParams.delete('profilo');
        window.history.replaceState({}, '', url.toString());
        setLocationSearch(window.location.search);
      }
    } catch {
      // Ignore history API errors in restricted iframes
    }
    setProfileSlug(null);
    setClientProfile(null);
    setBlockReason(null);
    setLicenseStatus('ready');
  }, []);

  const contextValue = useMemo<RegiaContextValue>(
    () => ({
      mode,
      brand,
      clientProfile,
      activeSlug: profileSlug,
      appVersion: REGIA_APP_VERSION,
      hasModule: (moduleCode: string) => {
        if (mode === 'studio') return true;
        if (!clientProfile) return false;
        return clientProfile.enabledModules.includes(moduleCode);
      },
      activateClientProfile,
      returnToStudioMode,
    }),
    [
      mode,
      brand,
      clientProfile,
      profileSlug,
      activateClientProfile,
      returnToStudioMode,
    ]
  );

  const isClientActive = mode === 'client' && clientProfile !== null && licenseStatus === 'ready';
  const effectiveAccentColor = sanitizeAccentColor(
    isClientActive && clientProfile?.accentColor
      ? clientProfile.accentColor
      : brand.accentColor,
    DEFAULT_BRAND_CONFIG.accentColor
  );
  const effectiveLogoSrc =
    isClientActive && clientProfile?.logoUrl
      ? clientProfile.logoUrl
      : brand.logoData;
  const effectiveBrandTitle =
    isClientActive && clientProfile?.displayName
      ? clientProfile.displayName
      : brand.brandName;
  const effectiveBrandSubtitle = isClientActive
    ? clientProfile?.profileType || ''
    : brand.brandSubtitle;

  const themeClasses = getBannerThemeClasses(brand.bannerTheme);
  const logoWrapperClass = getLogoWrapperClass(brand.logoBgStyle);

  const shellCssVars = {
    '--regia-accent': effectiveAccentColor,
    '--regia-logo-h': `${brand.logoHeight}px`,
  } as React.CSSProperties;

  const blockCopy =
    blockReason && profileSlug
      ? getLicenseBlockCopy(blockReason, profileSlug, clientProfile)
      : null;

  return (
    <RegiaContext.Provider value={contextValue}>
      <div
        style={shellCssVars}
        className="flex h-full w-full flex-col overflow-hidden"
      >
        {/* Top Banner Plancia di Regia */}
        <header
          aria-label="Intestazione Plancia di Regia"
          className={`sticky top-0 z-40 shrink-0 border-b border-t-2 border-t-[var(--regia-accent)] px-3 py-1.5 print:hidden sm:px-4 ${themeClasses.bar}`}
        >
          <div className="flex min-h-[38px] flex-wrap items-center justify-between gap-2">
            {/* Sinistra: Logo + Nome + Sottotitolo (Studio o Cliente) */}
            <div className="flex min-w-0 items-center gap-2.5">
              {effectiveLogoSrc && (
                <div
                  className={`flex shrink-0 items-center justify-center ${logoWrapperClass}`}
                >
                  <img
                    src={effectiveLogoSrc}
                    alt={effectiveBrandTitle}
                    className="h-[var(--regia-logo-h)] w-auto max-w-[140px] object-contain"
                  />
                </div>
              )}
              <div className="min-w-0 leading-tight">
                <div className="truncate text-xs font-bold tracking-tight sm:text-sm">
                  {effectiveBrandTitle}
                </div>
                {effectiveBrandSubtitle && (
                  <div
                    className={`hidden truncate text-[11px] sm:block ${themeClasses.subtleText}`}
                  >
                    {effectiveBrandSubtitle}
                  </div>
                )}
              </div>
            </div>

            {/* Centro: Badge Analizzatore di Portafoglio + versione */}
            <div
              className={`hidden items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium md:inline-flex ${themeClasses.badge}`}
            >
              <span
                aria-hidden="true"
                className="h-2 w-2 shrink-0 rounded-full bg-[var(--regia-accent)]"
              />
              <span>Analizzatore di Portafoglio</span>
              <span
                aria-hidden="true"
                className={`h-3 w-px ${themeClasses.divider}`}
              />
              <span className={`font-mono text-[10px] ${themeClasses.mutedText}`}>
                v{REGIA_APP_VERSION}
              </span>
            </div>

            {/* Destra: Istruzioni / PDF + Plancia (Studio) o Licenza Attiva (Cliente) */}
            <div className="flex shrink-0 items-center gap-2">
              <button
                type="button"
                title="Istruzioni / PDF (disponibile a breve)"
                aria-label="Istruzioni / PDF"
                onClick={() => {
                  // Placeholder per la guida PDF integrata
                }}
                className={`inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-md border px-2.5 text-[11px] font-medium transition-colors ${themeClasses.actionButton}`}
              >
                <FileText className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span className="hidden sm:inline">Istruzioni / PDF</span>
              </button>

              {mode === 'studio' && brand.showPlanciaBackButton && (
                brand.planciaUrl ? (
                  <a
                    href={brand.planciaUrl}
                    rel="noopener noreferrer"
                    className={`inline-flex h-7 items-center gap-1.5 rounded-md border px-2.5 text-[11px] font-semibold transition-colors ${themeClasses.backButton}`}
                  >
                    <ArrowLeft className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span className="whitespace-nowrap">Plancia di Regia</span>
                  </a>
                ) : (
                  <span
                    className={`inline-flex h-7 items-center gap-1.5 rounded-md border px-2.5 text-[11px] font-semibold opacity-75 ${themeClasses.backButton}`}
                  >
                    <ArrowLeft className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span className="whitespace-nowrap">Plancia di Regia</span>
                  </span>
                )
              )}

              {isClientActive && clientProfile && (
                <span
                  className={`inline-flex h-7 items-center gap-1.5 rounded-full border px-2.5 text-[11px] font-medium ${themeClasses.licenseBadge}`}
                >
                  <CheckCircle2
                    className={`h-3.5 w-3.5 shrink-0 ${themeClasses.licenseIcon}`}
                    aria-hidden="true"
                  />
                  <span className="whitespace-nowrap">Licenza Attiva</span>
                  <span className="hidden max-w-[140px] truncate opacity-85 lg:inline">
                    · {clientProfile.displayName}
                  </span>
                </span>
              )}
            </div>
          </div>
        </header>

        {/* Contenuto Applicazione / Verifica Licenza / Schermata Blocco */}
        <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
          {licenseStatus === 'loading' ? (
            <div className="flex flex-1 flex-col items-center justify-center gap-3 bg-slate-50 p-6 text-center dark:bg-slate-900">
              <Loader2
                className="h-7 w-7 animate-spin text-[var(--regia-accent)]"
                aria-hidden="true"
              />
              <p className="text-sm font-medium text-slate-700 dark:text-slate-200">
                Verifica della licenza in corso…
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Connessione alla Plancia di Regia per il profilo{' '}
                <span className="font-mono">{profileSlug}</span>
              </p>
            </div>
          ) : licenseStatus === 'blocked' && blockCopy ? (
            <div className="flex flex-1 flex-col items-center justify-center bg-slate-50 p-6 dark:bg-slate-900">
              <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-sm dark:border-slate-700 dark:bg-slate-800">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-red-100 text-red-600 dark:bg-red-950/60 dark:text-red-400">
                  <ShieldAlert className="h-6 w-6" aria-hidden="true" />
                </div>
                <h1 className="mt-4 text-lg font-bold text-slate-900 dark:text-slate-100">
                  {blockCopy.title}
                </h1>
                <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                  {blockCopy.description}
                </p>
                <div className="mt-5 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-600 dark:border-slate-700 dark:bg-slate-900/60 dark:text-slate-400">
                  <p className="font-semibold text-slate-800 dark:text-slate-200">
                    Hai bisogno di assistenza?
                  </p>
                  <p className="mt-1">
                    Contatta{' '}
                    <span className="font-medium text-slate-800 dark:text-slate-200">
                      {brand.brandName}
                    </span>
                    {brand.footerContactLine
                      ? ` — ${brand.footerContactLine}`
                      : ' per verificare o riattivare la tua licenza.'}
                  </p>
                </div>
              </div>
            </div>
          ) : (
            children
          )}
        </div>

        {/* Foot Banner Plancia di Regia */}
        <footer
          aria-label="Piè di pagina Plancia di Regia"
          className={`shrink-0 border-t px-3 py-1.5 text-[11px] print:hidden sm:px-4 ${themeClasses.bar}`}
        >
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
            {/* Sinistra: dati studio o cliente + firma opzionale */}
            <div className={`flex flex-wrap items-center gap-x-2 gap-y-0.5 ${themeClasses.subtleText}`}>
              {isClientActive && clientProfile ? (
                <>
                  <span className="font-medium">{clientProfile.displayName}</span>
                  {brand.showFooterBrandSignatureOnClients && (
                    <>
                      <span aria-hidden="true" className="opacity-50">
                        ·
                      </span>
                      <span className={themeClasses.mutedText}>
                        Piattaforma a cura di {brand.brandName}
                      </span>
                    </>
                  )}
                </>
              ) : (
                <>
                  {brand.footerCompanyLine && (
                    <span className="font-medium">{brand.footerCompanyLine}</span>
                  )}
                  {brand.footerCompanyLine && brand.footerContactLine && (
                    <span aria-hidden="true" className="opacity-50">
                      ·
                    </span>
                  )}
                  {brand.footerContactLine && (
                    <span className={themeClasses.mutedText}>
                      {brand.footerContactLine}
                    </span>
                  )}
                </>
              )}
            </div>

            {/* Destra: nota legale + versione */}
            <div className={`flex flex-wrap items-center gap-x-2 gap-y-0.5 ${themeClasses.mutedText}`}>
              {brand.footerLegalNote && <span>{brand.footerLegalNote}</span>}
              <span aria-hidden="true" className="opacity-50">
                ·
              </span>
              <span className="font-mono text-[10px]">v{REGIA_APP_VERSION}</span>
            </div>
          </div>
        </footer>
      </div>
    </RegiaContext.Provider>
  );
}
