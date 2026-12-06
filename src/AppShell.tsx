import React, { useEffect, useState } from 'react';
import {
  ArrowUp,
  BarChart3,
  Bell,
  BookOpen,
  Briefcase,
  Bug,
  ClipboardList,
  Coins,
  FileText,
  HardDrive,
  History,
  Image as ImageIcon,
  Landmark,
  LayoutDashboard,
  Library,
  Maximize2,
  Menu,
  Minimize2,
  Newspaper,
  Palette,
  PlusCircle,
  Table,
  TrendingUp,
  UserCheck,
  Wrench,
  X,
} from 'lucide-react';
import {
  CUSTOM_LOGO_EVENT,
  DEFAULT_BANNER_SUBTITLE,
  clientConfig,
  getLogoHeightClass,
  getStoredBannerLogo,
  getStoredFooterLogo,
} from './clientConfig';
import { developerConfig } from './developerConfig';
import {
  DEBUG_MODE_EVENT,
  getStoredDebugMode,
  setDebugMode,
} from './flags';

export type ShellTab =
  | 'dashboard'
  | 'panoramica'
  | 'dettaglio'
  | 'confronto-sgr'
  | 'avvisi'
  | 'storico'
  | 'impara'
  | 'cripto'
  | 'manuale'
  | 'strumenti-aspetto'
  | 'strumenti-brand-logo'
  | 'strumenti-backup'
  | 'strumenti-profilo-test'
  | 'strumenti-backlog';

export type MacroArea =
  | 'dashboard'
  | 'portafogli'
  | 'mercati'
  | 'notizie'
  | 'strumenti'
  | 'risorse';

const isStrumentiTab = (
  tab: ShellTab
): tab is
  | 'strumenti-aspetto'
  | 'strumenti-brand-logo'
  | 'strumenti-backup'
  | 'strumenti-profilo-test'
  | 'strumenti-backlog' =>
  tab === 'strumenti-aspetto' ||
  tab === 'strumenti-brand-logo' ||
  tab === 'strumenti-backup' ||
  tab === 'strumenti-profilo-test' ||
  tab === 'strumenti-backlog';

const isRisorseTab = (
  tab: ShellTab
): tab is 'impara' | 'cripto' | 'manuale' =>
  tab === 'impara' || tab === 'cripto' || tab === 'manuale';

interface AppShellProps {
  activeTab: ShellTab;
  navigationKey?: number;
  onNavigateTab: (tab: ShellTab) => void;
  mainScrollRef: React.RefObject<HTMLElement | null>;
  onMainScroll: (scrollTop: number) => void;
  showScrollTop: boolean;
  onScrollToTop: () => void;
  showTradingControls: boolean;
  isTradingView: boolean;
  onEnterTradingMode: () => void;
  onExitTradingMode: () => void;
  canInsertInstrument: boolean;
  onOpenInsertModal: () => void;
  backupBadge?: React.ReactNode;
  portfolioSelector?: React.ReactNode;
  activePortfolioAlertsCount?: number;
  debugMode?: boolean;
  children: React.ReactNode;
}

type LucideIconComponent = React.ComponentType<{
  size?: number | string;
  strokeWidth?: number | string;
  className?: string;
  'aria-hidden'?: boolean;
}>;

interface MacroAreaConfig {
  id: MacroArea;
  label: string;
  icon: LucideIconComponent;
  isPlaceholder?: boolean;
}

const MACRO_AREAS: MacroAreaConfig[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'portafogli', label: 'Portafogli', icon: Briefcase },
  { id: 'mercati', label: 'Mercati', icon: TrendingUp, isPlaceholder: true },
  { id: 'notizie', label: 'Notizie', icon: Newspaper, isPlaceholder: true },
  { id: 'strumenti', label: 'Strumenti', icon: Wrench },
  { id: 'risorse', label: 'Risorse', icon: Library },
];

type PortfolioTabId = Exclude<
  ShellTab,
  | 'dashboard'
  | 'impara'
  | 'cripto'
  | 'manuale'
  | 'strumenti-aspetto'
  | 'strumenti-brand-logo'
  | 'strumenti-backup'
  | 'strumenti-profilo-test'
  | 'strumenti-backlog'
>;

interface PortfolioNavItem {
  id: PortfolioTabId;
  label: string;
  icon: LucideIconComponent;
}

const PORTFOLIO_NAV_ITEMS: PortfolioNavItem[] = [
  { id: 'panoramica', label: 'Panoramica', icon: BarChart3 },
  { id: 'dettaglio', label: 'Dettaglio titoli', icon: Table },
  { id: 'confronto-sgr', label: 'Confronto SGR', icon: Landmark },
  { id: 'avvisi', label: 'Avvisi', icon: Bell },
  { id: 'storico', label: 'Storico', icon: History },
];

interface RisorseNavItem {
  id: 'impara' | 'cripto' | 'manuale';
  label: string;
  icon: LucideIconComponent;
  isPlaceholder?: boolean;
}

const RISORSE_NAV_ITEMS: RisorseNavItem[] = [
  { id: 'impara', label: 'Impara', icon: BookOpen },
  { id: 'cripto', label: 'Cripto', icon: Coins },
  { id: 'manuale', label: 'Manuale', icon: FileText, isPlaceholder: true },
];

type StrumentiTabId =
  | 'strumenti-aspetto'
  | 'strumenti-brand-logo'
  | 'strumenti-backup'
  | 'strumenti-profilo-test'
  | 'strumenti-backlog';

interface StrumentiNavItem {
  id: StrumentiTabId;
  label: string;
  icon: LucideIconComponent;
  debugOnly?: boolean;
}

const STRUMENTI_NAV_ITEMS: StrumentiNavItem[] = [
  { id: 'strumenti-aspetto', label: 'Tema', icon: Palette },
  {
    id: 'strumenti-brand-logo',
    label: 'Brand e logo',
    icon: ImageIcon,
    debugOnly: true,
  },
  { id: 'strumenti-backup', label: 'Backup e ripristino', icon: HardDrive },
  {
    id: 'strumenti-profilo-test',
    label: 'Profilo Cliente (test)',
    icon: UserCheck,
    debugOnly: true,
  },
  {
    id: 'strumenti-backlog',
    label: 'Backlog / Roadmap',
    icon: ClipboardList,
    debugOnly: true,
  },
];

const PLACEHOLDER_TITLES: Record<'mercati' | 'notizie', string> = {
  mercati: 'Mercati',
  notizie: 'Notizie',
};

function shouldShowDebugToggle(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    if (window.self !== window.top) return true;
  } catch {
    return true;
  }
  try {
    return window.location.search.includes('debug=true');
  } catch {
    return false;
  }
}

export function AppShell({
  activeTab,
  navigationKey = 0,
  onNavigateTab,
  mainScrollRef,
  onMainScroll,
  showScrollTop,
  onScrollToTop,
  showTradingControls,
  isTradingView,
  onEnterTradingMode,
  onExitTradingMode,
  canInsertInstrument,
  onOpenInsertModal,
  backupBadge,
  portfolioSelector,
  activePortfolioAlertsCount = 0,
  debugMode = false,
  children,
}: AppShellProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [placeholderArea, setPlaceholderArea] = useState<
    null | 'mercati' | 'notizie'
  >(null);
  const [storedBannerLogoUrl, setStoredBannerLogoUrl] = useState<string>(() =>
    getStoredBannerLogo()
  );
  const [storedFooterLogoUrl, setStoredFooterLogoUrl] = useState<string>(() =>
    getStoredFooterLogo()
  );
  const [storedDebugMode, setStoredDebugMode] = useState<boolean>(() =>
    getStoredDebugMode()
  );

  useEffect(() => {
    const syncStoredDebug = () => setStoredDebugMode(getStoredDebugMode());
    window.addEventListener(DEBUG_MODE_EVENT, syncStoredDebug);
    window.addEventListener('storage', syncStoredDebug);
    return () => {
      window.removeEventListener(DEBUG_MODE_EVENT, syncStoredDebug);
      window.removeEventListener('storage', syncStoredDebug);
    };
  }, []);

  useEffect(() => {
    const syncLogos = () => {
      setStoredBannerLogoUrl(getStoredBannerLogo());
      setStoredFooterLogoUrl(getStoredFooterLogo());
    };
    window.addEventListener(CUSTOM_LOGO_EVENT, syncLogos);
    window.addEventListener('storage', syncLogos);
    return () => {
      window.removeEventListener(CUSTOM_LOGO_EVENT, syncLogos);
      window.removeEventListener('storage', syncLogos);
    };
  }, []);

  // Banner: legge da logo_banner_url (localStorage) o da clientConfig.logoUrl (altrimenti placeholder)
  const effectiveLogoUrl =
    storedBannerLogoUrl.trim() || clientConfig.logoUrl.trim();
  const logoHeightClass = getLogoHeightClass(clientConfig.logoHeight);
  const bannerSubtitle =
    clientConfig.mottoBanner.trim() || DEFAULT_BANNER_SUBTITLE;

  // Footer: legge da logo_footer_url (localStorage) o da developerConfig.developerLogoUrl (mai da banner/clientConfig)
  const developerLogoUrl =
    storedFooterLogoUrl.trim() || developerConfig.developerLogoUrl.trim();
  const footerMotto = developerConfig.developerFooterMotto.trim();
  const footerCopyright = developerConfig.developerCopyright.trim();
  const developerCreditLine = developerConfig.developerCreditLine.trim();
  const developerCompanyLine = developerConfig.developerCompanyLine.trim();
  const developerContactLine = developerConfig.developerContactLine.trim();

  // Clear placeholder view whenever external tab navigation occurs (e.g. clicking BackupBadge)
  useEffect(() => {
    setPlaceholderArea(null);
  }, [activeTab, navigationKey]);

  const activeMacroArea: MacroArea = placeholderArea
    ? placeholderArea
    : activeTab === 'dashboard'
      ? 'dashboard'
      : isStrumentiTab(activeTab)
        ? 'strumenti'
        : isRisorseTab(activeTab)
          ? 'risorse'
          : 'portafogli';

  const isPlaceholderView = placeholderArea !== null;
  const showContextualSidebar =
    !isTradingView && activeMacroArea !== 'dashboard';

  // Close mobile drawer on Escape
  useEffect(() => {
    if (!mobileMenuOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMobileMenuOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [mobileMenuOpen]);

  // Close mobile drawer when entering Trading Mode
  useEffect(() => {
    if (isTradingView && mobileMenuOpen) {
      setMobileMenuOpen(false);
    }
  }, [isTradingView, mobileMenuOpen]);

  const handleSelectMacroArea = (area: MacroArea) => {
    setMobileMenuOpen(false);
    if (area === 'dashboard') {
      setPlaceholderArea(null);
      onNavigateTab('dashboard');
      return;
    }
    if (area === 'portafogli') {
      setPlaceholderArea(null);
      if (
        activeTab === 'dashboard' ||
        isStrumentiTab(activeTab) ||
        isRisorseTab(activeTab)
      ) {
        onNavigateTab('panoramica');
      } else {
        mainScrollRef.current?.scrollTo({ top: 0 });
        onMainScroll(0);
      }
      return;
    }
    if (area === 'strumenti') {
      setPlaceholderArea(null);
      if (!isStrumentiTab(activeTab)) {
        onNavigateTab('strumenti-aspetto');
      } else {
        mainScrollRef.current?.scrollTo({ top: 0 });
        onMainScroll(0);
      }
      return;
    }
    if (area === 'risorse') {
      setPlaceholderArea(null);
      if (!isRisorseTab(activeTab)) {
        onNavigateTab('impara');
      } else {
        mainScrollRef.current?.scrollTo({ top: 0 });
        onMainScroll(0);
      }
      return;
    }
    setPlaceholderArea(area);
    mainScrollRef.current?.scrollTo({ top: 0 });
    onMainScroll(0);
  };

  const handleSelectPortfolioNav = (tab: PortfolioTabId) => {
    setMobileMenuOpen(false);
    setPlaceholderArea(null);
    onNavigateTab(tab);
  };

  const handleSelectStrumentiNav = (tab: StrumentiTabId) => {
    setMobileMenuOpen(false);
    setPlaceholderArea(null);
    onNavigateTab(tab);
  };

  const handleSelectRisorseNav = (tab: 'impara' | 'cripto' | 'manuale') => {
    setMobileMenuOpen(false);
    setPlaceholderArea(null);
    onNavigateTab(tab);
  };

  const handleClickInsert = () => {
    setMobileMenuOpen(false);
    onOpenInsertModal();
  };

  const renderSidebarContent = (isMobileDrawer: boolean) => {
    const tileSizeClass = isMobileDrawer
      ? 'h-20 w-full px-1.5 py-2'
      : 'aspect-square w-full px-1 py-1.5 lg:h-20 lg:aspect-auto lg:px-1.5 lg:py-2';
    const tileLabelClass = isMobileDrawer
      ? 'text-center text-sm font-medium leading-tight'
      : 'text-center text-[11px] font-medium leading-tight lg:text-sm';

    if (activeMacroArea === 'portafogli') {
      return (
        <nav
          aria-label={
            isMobileDrawer
              ? 'Navigazione portafoglio mobile'
              : 'Navigazione portafoglio'
          }
          className="flex h-full flex-1 flex-col items-center gap-2 overflow-y-auto p-2"
        >
          {/* Tiles: Riepilogo, Confronto, Allocazione, Dettaglio titoli, Confronto SGR, Avvisi */}
          {PORTFOLIO_NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = !isPlaceholderView && activeTab === item.id;
            const showAlertBadge =
              item.id === 'avvisi' && activePortfolioAlertsCount > 0;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectPortfolioNav(item.id)}
                title={
                  showAlertBadge
                    ? `${item.label} (${activePortfolioAlertsCount} ${activePortfolioAlertsCount === 1 ? 'attivo' : 'attivi'})`
                    : item.label
                }
                aria-label={
                  showAlertBadge
                    ? `${item.label}, ${activePortfolioAlertsCount} ${activePortfolioAlertsCount === 1 ? 'avviso attivo' : 'avvisi attivi'}`
                    : item.label
                }
                aria-current={isActive ? 'page' : undefined}
                className={`relative flex shrink-0 cursor-pointer flex-col items-center justify-center gap-1 rounded-lg border transition-all duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900 dark:focus-visible:outline-[#C4A55A] ${tileSizeClass} ${
                  isActive
                    ? 'border-blue-200 bg-white font-semibold text-blue-700 shadow-sm dark:border-[#C4A55A]/40 dark:bg-slate-700/80 dark:text-[#C4A55A]'
                    : 'border-transparent bg-transparent text-slate-600 hover:bg-white/60 hover:text-slate-900 hover:shadow-sm dark:text-slate-400 dark:hover:bg-slate-700/50 dark:hover:text-slate-100'
                }`}
              >
                {showAlertBadge && (
                  <span
                    aria-hidden="true"
                    className="absolute top-1.5 right-1.5 inline-flex min-w-[20px] items-center justify-center rounded-full bg-amber-500 px-1.5 py-0.5 text-[11px] font-bold leading-none text-white shadow-xs dark:bg-[#C4A55A] dark:text-slate-900"
                  >
                    {activePortfolioAlertsCount}
                  </span>
                )}
                <Icon
                  size={24}
                  strokeWidth={2}
                  className={`shrink-0 ${
                    isActive
                      ? 'text-blue-700 dark:text-[#C4A55A]'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                  aria-hidden={true}
                />
                <span className={tileLabelClass}>{item.label}</span>
              </button>
            );
          })}

          <div
            className="w-full border-t border-slate-200 dark:border-slate-700"
            role="separator"
          />

          {/* Tile: Aggiungi titolo (apre modale, mantiene vista corrente sotto) */}
          <button
            type="button"
            disabled={!canInsertInstrument}
            onClick={handleClickInsert}
            title="Aggiungi titolo"
            aria-label="Aggiungi titolo"
            className={`flex shrink-0 flex-col items-center justify-center gap-1 rounded-lg border border-transparent bg-transparent transition-all duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:focus-visible:outline-[#C4A55A] ${tileSizeClass} ${
              canInsertInstrument
                ? 'cursor-pointer text-blue-700 hover:bg-white/60 hover:shadow-sm dark:text-[#C4A55A] dark:hover:bg-slate-700/50'
                : 'cursor-not-allowed text-slate-400 opacity-60 dark:text-slate-600'
            }`}
          >
            <PlusCircle
              size={24}
              strokeWidth={2}
              className={`shrink-0 ${
                canInsertInstrument
                  ? 'text-blue-700 dark:text-[#C4A55A]'
                  : 'text-slate-400 dark:text-slate-600'
              }`}
              aria-hidden={true}
            />
            <span className={tileLabelClass}>Aggiungi titolo</span>
          </button>
        </nav>
      );
    }

    if (activeMacroArea === 'strumenti') {
      const showDebugToggle = shouldShowDebugToggle();
      const showDebugItems = showDebugToggle && debugMode;
      const visibleStrumentiItems = showDebugItems
        ? STRUMENTI_NAV_ITEMS
        : STRUMENTI_NAV_ITEMS.filter((item) => !item.debugOnly);
      return (
        <nav
          aria-label={
            isMobileDrawer
              ? 'Navigazione strumenti mobile'
              : 'Navigazione strumenti'
          }
          className="flex h-full flex-1 flex-col items-center gap-2 overflow-y-auto p-2"
        >
          {showDebugToggle && (
            <>
              <button
                type="button"
                role="switch"
                aria-checked={storedDebugMode}
                aria-label="Modalità Debug"
                title={
                  storedDebugMode
                    ? 'Modalità Debug attiva (clicca per disattivare)'
                    : 'Modalità Debug disattiva (clicca per attivare)'
                }
                onClick={() => setDebugMode(!storedDebugMode)}
                className={`relative flex shrink-0 cursor-pointer flex-col items-center justify-center gap-1.5 rounded-lg border transition-all duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900 dark:focus-visible:outline-[#C4A55A] ${
                  isMobileDrawer
                    ? 'min-h-20 w-full px-1.5 py-2'
                    : 'min-h-20 w-full px-1 py-2 lg:px-1.5'
                } ${
                  storedDebugMode
                    ? 'border-amber-300 bg-amber-50 font-semibold text-amber-900 shadow-xs dark:border-[#C4A55A]/50 dark:bg-[#C4A55A]/15 dark:text-[#C4A55A]'
                    : 'border-slate-200 bg-white/70 text-slate-600 hover:bg-white hover:text-slate-900 hover:shadow-sm dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-300 dark:hover:bg-slate-700/70 dark:hover:text-slate-100'
                }`}
              >
                <div className="flex items-center gap-1.5">
                  <Bug
                    size={16}
                    strokeWidth={2}
                    className={
                      storedDebugMode
                        ? 'shrink-0 text-amber-700 dark:text-[#C4A55A]'
                        : 'shrink-0 text-slate-500 dark:text-slate-400'
                    }
                    aria-hidden={true}
                  />
                  <span
                    aria-hidden="true"
                    className={`relative inline-flex h-4 w-7 shrink-0 items-center rounded-full transition-colors ${
                      storedDebugMode
                        ? 'bg-amber-500 dark:bg-[#C4A55A]'
                        : 'bg-slate-300 dark:bg-slate-600'
                    }`}
                  >
                    <span
                      className={`inline-block h-3 w-3 transform rounded-full bg-white shadow-xs transition-transform ${
                        storedDebugMode ? 'translate-x-3.5' : 'translate-x-0.5'
                      }`}
                    />
                  </span>
                </div>
                <span className={tileLabelClass}>Modalità Debug</span>
              </button>
              <div
                className="w-full border-t border-slate-200 dark:border-slate-700"
                role="separator"
              />
            </>
          )}
          {visibleStrumentiItems.map((item) => {
            const Icon = item.icon;
            const isActive = !isPlaceholderView && activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectStrumentiNav(item.id)}
                title={item.label}
                aria-label={item.label}
                aria-current={isActive ? 'page' : undefined}
                className={`relative flex shrink-0 cursor-pointer flex-col items-center justify-center gap-1 rounded-lg border transition-all duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900 dark:focus-visible:outline-[#C4A55A] ${
                  isMobileDrawer
                    ? 'min-h-20 w-full px-1.5 py-2'
                    : 'min-h-20 w-full px-1 py-2 lg:px-1.5'
                } ${
                  isActive
                    ? 'border-blue-200 bg-white font-semibold text-blue-700 shadow-sm dark:border-[#C4A55A]/40 dark:bg-slate-700/80 dark:text-[#C4A55A]'
                    : 'border-transparent bg-transparent text-slate-600 hover:bg-white/60 hover:text-slate-900 hover:shadow-sm dark:text-slate-400 dark:hover:bg-slate-700/50 dark:hover:text-slate-100'
                }`}
              >
                <Icon
                  size={24}
                  strokeWidth={2}
                  className={`shrink-0 ${
                    isActive
                      ? 'text-blue-700 dark:text-[#C4A55A]'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                  aria-hidden={true}
                />
                <span className={tileLabelClass}>{item.label}</span>
              </button>
            );
          })}
        </nav>
      );
    }

    if (activeMacroArea === 'risorse') {
      return (
        <nav
          aria-label={
            isMobileDrawer
              ? 'Navigazione risorse mobile'
              : 'Navigazione risorse'
          }
          className="flex h-full flex-1 flex-col items-center gap-2 overflow-y-auto p-2"
        >
          {RISORSE_NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = !isPlaceholderView && activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectRisorseNav(item.id)}
                title={item.isPlaceholder ? `${item.label} (In arrivo)` : item.label}
                aria-label={
                  item.isPlaceholder ? `${item.label}, in arrivo` : item.label
                }
                aria-current={isActive ? 'page' : undefined}
                className={`relative flex shrink-0 cursor-pointer flex-col items-center justify-center gap-1 rounded-lg border transition-all duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900 dark:focus-visible:outline-[#C4A55A] ${tileSizeClass} ${
                  isActive
                    ? 'border-blue-200 bg-white font-semibold text-blue-700 shadow-sm dark:border-[#C4A55A]/40 dark:bg-slate-700/80 dark:text-[#C4A55A]'
                    : 'border-transparent bg-transparent text-slate-600 hover:bg-white/60 hover:text-slate-900 hover:shadow-sm dark:text-slate-400 dark:hover:bg-slate-700/50 dark:hover:text-slate-100'
                }`}
              >
                <Icon
                  size={24}
                  strokeWidth={2}
                  className={`shrink-0 ${
                    isActive
                      ? 'text-blue-700 dark:text-[#C4A55A]'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                  aria-hidden={true}
                />
                <span className={tileLabelClass}>{item.label}</span>
              </button>
            );
          })}
        </nav>
      );
    }

    if (isPlaceholderView) {
      return (
        <div className="flex h-full flex-col items-center overflow-hidden p-2 pt-4 text-center">
          <p
            title="In arrivo"
            className="text-xs font-medium text-slate-400 dark:text-slate-500 lg:text-sm"
          >
            In arrivo
          </p>
        </div>
      );
    }

    // Dashboard inside mobile drawer
    return (
      <div className="flex h-full flex-col items-center overflow-hidden p-2">
        <div
          className={`flex flex-col items-center justify-center gap-1 rounded-lg border border-blue-200 bg-white text-blue-700 shadow-sm dark:border-[#C4A55A]/40 dark:bg-slate-700/80 dark:text-[#C4A55A] ${tileSizeClass}`}
        >
          <LayoutDashboard
            size={24}
            strokeWidth={2}
            className="shrink-0 text-blue-700 dark:text-[#C4A55A]"
            aria-hidden={true}
          />
          <span className={tileLabelClass}>Dashboard</span>
        </div>
      </div>
    );
  };

  return (
    <div className="flex h-full w-full flex-col overflow-hidden bg-slate-50 text-slate-900 dark:bg-slate-900 dark:text-slate-100">
      {!isTradingView && (
        <header className="relative z-20 flex min-h-[80px] shrink-0 items-center justify-between gap-2 border-b border-slate-200 bg-slate-100 px-3 py-1.5 dark:border-slate-700 dark:bg-slate-800 sm:px-4 print:hidden">
          {/* Sinistra: Hamburger mobile + Logo + nome app + versione */}
          <div className="flex min-w-0 shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Apri menu di navigazione"
              aria-expanded={mobileMenuOpen}
              className="inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-md text-slate-600 transition-all duration-150 hover:bg-white/60 hover:text-slate-900 hover:shadow-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900 dark:text-slate-300 dark:hover:bg-slate-700 dark:hover:text-slate-100 dark:focus-visible:outline-[#C4A55A] md:hidden"
            >
              <Menu size={18} strokeWidth={2} aria-hidden={true} />
            </button>

            <button
              type="button"
              onClick={() => handleSelectMacroArea('dashboard')}
              title={`Analizzatore di Portafoglio — ${bannerSubtitle}`}
              className="flex min-w-0 shrink-0 cursor-pointer items-center rounded-lg text-left transition-colors duration-150 hover:text-blue-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900 dark:hover:text-[#C4A55A] dark:focus-visible:outline-[#C4A55A]"
            >
              {effectiveLogoUrl ? (
                <span className="mr-4 inline-flex shrink-0 items-center p-1 sm:p-2">
                  <img
                    src={effectiveLogoUrl}
                    alt="Analizzatore di Portafoglio"
                    className={`block w-auto max-w-none shrink-0 object-contain ${logoHeightClass}`}
                  />
                </span>
              ) : (
                <span
                  aria-hidden="true"
                  className="mr-4 flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-blue-600 text-xs font-bold text-white shadow-xs dark:bg-[#C4A55A] dark:text-slate-900 sm:h-11 sm:w-11"
                >
                  AP
                </span>
              )}
              <span className="hidden min-w-0 flex-col xl:inline-flex">
                <span className="inline-flex items-baseline gap-1.5">
                  <span className="truncate text-sm font-bold leading-tight tracking-tight text-slate-900 dark:text-slate-100">
                    Analizzatore di Portafoglio
                  </span>
                  <span className="shrink-0 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    v1.0.0
                  </span>
                </span>
                <span className="truncate text-[11px] leading-tight text-slate-500 dark:text-slate-400">
                  {bannerSubtitle}
                </span>
              </span>
              <span className="inline-flex min-w-0 flex-col md:hidden">
                <span className="inline-flex items-baseline gap-1.5">
                  <span className="truncate text-sm font-bold leading-tight tracking-tight text-slate-900 dark:text-slate-100">
                    Analizzatore di Portafoglio
                  </span>
                  <span className="shrink-0 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    v1.0.0
                  </span>
                </span>
                <span className="truncate text-[11px] leading-tight text-slate-500 dark:text-slate-400">
                  {bannerSubtitle}
                </span>
              </span>
            </button>
          </div>

          {/* Centro: Pulsanti MACRO-AREE direttamente sulla top bar grigia */}
          <nav
            aria-label="Macro-aree"
            className="hidden items-center gap-1 md:inline-flex"
          >
            {MACRO_AREAS.map((area) => {
              const Icon = area.icon;
              const isActive = activeMacroArea === area.id;
              return (
                <button
                  key={area.id}
                  type="button"
                  onClick={() => handleSelectMacroArea(area.id)}
                  title={area.label}
                  aria-current={isActive ? 'page' : undefined}
                  className={`flex shrink-0 cursor-pointer items-center gap-2 whitespace-nowrap rounded-md border px-2.5 py-1.5 text-sm transition-all duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900 dark:focus-visible:outline-[#C4A55A] lg:px-3 lg:py-2 lg:text-base ${
                    isActive
                      ? 'border-slate-200 bg-white font-semibold text-blue-700 shadow-sm dark:border-[#C4A55A]/40 dark:bg-slate-700/80 dark:text-[#C4A55A]'
                      : 'border-transparent bg-transparent font-medium text-slate-600 hover:bg-white/60 hover:text-slate-900 hover:shadow-sm dark:text-slate-300 dark:hover:bg-slate-700/50 dark:hover:text-slate-100'
                  }`}
                >
                  <Icon
                    size={18}
                    strokeWidth={2}
                    className={`shrink-0 ${
                      isActive
                        ? 'text-blue-700 dark:text-[#C4A55A]'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                    aria-hidden={true}
                  />
                  <span>{area.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Destra: Badge backup + Selettore portafoglio + Divider + Trading Mode */}
          <div className="flex shrink-0 items-center gap-2">
            {backupBadge && <div className="shrink-0">{backupBadge}</div>}

            {!isPlaceholderView && portfolioSelector && (
              <div className="min-w-0">{portfolioSelector}</div>
            )}

            {!isPlaceholderView && portfolioSelector && showTradingControls && (
              <span
                aria-hidden="true"
                className="mx-1 hidden h-6 w-px bg-slate-300 dark:bg-slate-600 sm:inline-block"
              />
            )}

            {!isPlaceholderView && showTradingControls && (
              <button
                type="button"
                onClick={onEnterTradingMode}
                title="Trading Mode"
                aria-label="Attiva Trading Mode"
                className="flex shrink-0 cursor-pointer items-center gap-2 whitespace-nowrap rounded-md bg-transparent px-2.5 py-1.5 text-sm font-medium text-slate-600 transition-all duration-150 hover:bg-white/60 hover:text-slate-900 hover:shadow-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900 dark:text-slate-300 dark:hover:bg-slate-700 dark:hover:text-slate-100 dark:focus-visible:outline-[#C4A55A] lg:px-3 lg:py-2 lg:text-base"
              >
                <Maximize2
                  size={18}
                  strokeWidth={2}
                  className="shrink-0 text-slate-600 dark:text-slate-400"
                  aria-hidden={true}
                />
                <span className="hidden xl:inline">Trading Mode</span>
              </button>
            )}
          </div>
        </header>
      )}

      {/* Mobile macro-aree strip (< 768px, su frame grigio unificato: solo icone + tooltip) */}
      {!isTradingView && (
        <div className="shrink-0 border-b border-slate-200 bg-slate-100 px-3 py-1.5 dark:border-slate-700 dark:bg-slate-800 md:hidden">
          <nav
            aria-label="Macro-aree mobile"
            className="inline-flex w-full items-center justify-between gap-1"
          >
            {MACRO_AREAS.map((area) => {
              const Icon = area.icon;
              const isActive = activeMacroArea === area.id;
              return (
                <button
                  key={area.id}
                  type="button"
                  onClick={() => handleSelectMacroArea(area.id)}
                  title={area.label}
                  aria-label={area.label}
                  aria-current={isActive ? 'page' : undefined}
                  className={`flex h-9 flex-1 cursor-pointer items-center justify-center rounded-md border transition-all duration-150 ${
                    isActive
                      ? 'border-slate-200 bg-white text-blue-700 shadow-sm dark:border-[#C4A55A]/40 dark:bg-slate-700/80 dark:text-[#C4A55A]'
                      : 'border-transparent bg-transparent text-slate-600 hover:bg-white/60 hover:text-slate-900 hover:shadow-sm dark:text-slate-400 dark:hover:bg-slate-700/50 dark:hover:text-slate-100'
                  }`}
                >
                  <Icon
                    size={18}
                    strokeWidth={2}
                    className={`shrink-0 ${
                      isActive
                        ? 'text-blue-700 dark:text-[#C4A55A]'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                    aria-hidden={true}
                  />
                </button>
              );
            })}
          </nav>
        </div>
      )}

      {/* Pulsante flottante "Esci Trading Mode" quando Top Bar e Sidebar sono nascoste */}
      {isTradingView && (
        <button
          type="button"
          onClick={onExitTradingMode}
          title="Esci da Trading Mode (Esc)"
          aria-label="Esci da Trading Mode"
          className="fixed top-2.5 right-3 z-40 inline-flex shrink-0 cursor-pointer items-center gap-2 whitespace-nowrap rounded-lg border border-slate-700 bg-slate-900/95 px-3 py-2 text-sm font-semibold text-white shadow-md backdrop-blur-[2px] transition-all duration-150 hover:bg-slate-800 hover:shadow-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900 dark:border-[#C4A55A]/50 dark:bg-[#C4A55A] dark:text-slate-900 dark:hover:bg-[#D4A574]"
        >
          <Minimize2
            size={18}
            strokeWidth={2}
            className="shrink-0 text-white dark:text-slate-900"
            aria-hidden={true}
          />
          <span>Esci</span>
        </button>
      )}

      {/* CORPO: SIDEBAR A TILE QUADRATI (w-24 desktop, w-20 tablet, senza scroll) + CONTENUTO (unico overflow-y-auto) */}
      <div className="flex min-h-0 flex-1 overflow-hidden">
        {showContextualSidebar && (
          <aside className="hidden h-full shrink-0 flex-col overflow-hidden border-r border-slate-200 bg-slate-100 dark:border-slate-700 dark:bg-slate-800 md:flex md:w-20 lg:w-24">
            {renderSidebarContent(false)}
          </aside>
        )}

        {/* Mobile Sidebar Overlay (< 768px) */}
        {!isTradingView && mobileMenuOpen && (
          <div
            className="fixed inset-0 z-40 flex md:hidden"
            role="dialog"
            aria-modal="true"
            aria-label="Menu di navigazione"
          >
            <div
              onClick={() => setMobileMenuOpen(false)}
              className="fixed inset-0 bg-slate-900/40 backdrop-blur-[1px] dark:bg-black/60"
              aria-hidden="true"
            />
            <aside className="relative z-10 flex h-full w-28 flex-col overflow-hidden border-r border-slate-200 bg-slate-100 shadow-xl dark:border-slate-700 dark:bg-slate-800">
              <div className="flex h-14 shrink-0 items-center justify-between border-b border-slate-200 bg-slate-100 px-3 dark:border-slate-700 dark:bg-slate-800">
                {effectiveLogoUrl ? (
                  <img
                    src={effectiveLogoUrl}
                    alt=""
                    aria-hidden="true"
                    className="h-7 w-auto max-w-[64px] shrink-0 object-contain"
                  />
                ) : (
                  <span
                    aria-hidden="true"
                    className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-blue-600 text-xs font-bold text-white dark:bg-[#C4A55A] dark:text-slate-900"
                  >
                    AP
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  aria-label="Chiudi menu di navigazione"
                  className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-md text-slate-500 transition-colors hover:bg-white/60 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-700 dark:hover:text-slate-100"
                >
                  <X size={18} strokeWidth={2} aria-hidden={true} />
                </button>
              </div>
              {renderSidebarContent(true)}
            </aside>
          </div>
        )}

        {/* CONTENUTO (unico contenitore con overflow-y-auto; in Trading Mode Dettaglio lo scroll è delegato solo alla tabella) */}
        <main
          ref={mainScrollRef}
          onScroll={(e) => onMainScroll(e.currentTarget.scrollTop)}
          className={`flex-1 bg-slate-50 dark:bg-slate-900 ${
            isTradingView && activeTab === 'dettaglio' && !isPlaceholderView
              ? 'overflow-hidden'
              : !isTradingView && activeTab === 'dettaglio' && !isPlaceholderView
                ? 'overflow-y-auto overflow-x-hidden md:overflow-hidden'
                : 'overflow-y-auto overflow-x-hidden'
          }`}
        >
          {isPlaceholderView ? (
            <div className="mx-auto flex min-h-[60vh] max-w-2xl flex-col items-center justify-center px-6 py-16 text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-slate-200/70 text-slate-500 dark:bg-slate-800 dark:text-[#C4A55A]">
                <Briefcase size={22} strokeWidth={2} aria-hidden={true} />
              </div>
              <h1 className="mt-4 text-lg font-semibold text-slate-900 dark:text-slate-100">
                {PLACEHOLDER_TITLES[placeholderArea]}
              </h1>
              <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
                Questa sezione sarà disponibile in futuro
              </p>
            </div>
          ) : (
            children
          )}
        </main>
      </div>

      {/* Foot Bar fisso dello sviluppatore (indipendente da clientConfig) */}
      {!isTradingView && (
        <footer className="flex min-h-[96px] shrink-0 items-center border-t border-slate-200 bg-slate-100 px-3 py-3 text-[11px] text-slate-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400 sm:px-4 print:hidden">
          <div className="flex w-full flex-col gap-2 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
            <div className="min-w-0 space-y-0.5 leading-snug">
              {(developerCompanyLine || developerContactLine) && (
                <p className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-slate-600 dark:text-slate-300">
                  {developerCompanyLine && (
                    <span className="font-semibold">{developerCompanyLine}</span>
                  )}
                  {developerCompanyLine && developerContactLine && (
                    <span aria-hidden="true">·</span>
                  )}
                  {developerContactLine && <span>{developerContactLine}</span>}
                </p>
              )}
              {footerMotto && <p>{footerMotto}</p>}
              {developerCreditLine && (
                <p className="font-medium text-slate-600 dark:text-slate-300">
                  {developerCreditLine}
                </p>
              )}
            </div>
            <div className="flex shrink-0 items-center leading-snug">
              {developerLogoUrl ? (
                <span className="mr-3 inline-flex shrink-0 items-center p-2">
                  <img
                    src={developerLogoUrl}
                    alt={developerConfig.developerName}
                    className="block h-8 w-auto max-w-none shrink-0 object-contain sm:h-12"
                  />
                </span>
              ) : (
                <span
                  aria-hidden="true"
                  className="mr-3 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-700 text-[11px] font-bold text-white shadow-xs dark:bg-[#C4A55A] dark:text-slate-900 sm:h-10 sm:w-10"
                >
                  AP
                </span>
              )}
              <p>{footerCopyright}</p>
            </div>
          </div>
        </footer>
      )}

      {/* Pulsante flottante "Torna su" (visibile solo quando <main> scrolla > 300px) */}
      {showScrollTop && (
        <button
          type="button"
          onClick={onScrollToTop}
          aria-label="Torna su"
          title="Torna su"
          className="fixed right-4 bottom-4 z-40 inline-flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center gap-2 rounded-full border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 shadow-lg transition-all hover:border-slate-300 hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:border-[#C4A55A]/50 dark:hover:bg-slate-700 dark:hover:text-[#C4A55A] dark:focus-visible:outline-[#C4A55A]"
        >
          <ArrowUp
            size={18}
            strokeWidth={2}
            className="shrink-0 text-slate-600 dark:text-[#C4A55A]"
            aria-hidden={true}
          />
          <span className="hidden sm:inline">Torna su</span>
        </button>
      )}
    </div>
  );
}
