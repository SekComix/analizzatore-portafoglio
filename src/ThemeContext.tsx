import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import { Check, Monitor, Moon, Sun } from 'lucide-react';

export type ThemePreference = 'light' | 'dark' | 'system';
export type ResolvedTheme = 'light' | 'dark';

export const THEME_STORAGE_KEY = 'tema_pref';

interface ThemeContextValue {
  theme: ThemePreference;
  resolvedTheme: ResolvedTheme;
  setTheme: (next: ThemePreference) => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

const isValidThemePreference = (value: unknown): value is ThemePreference =>
  value === 'light' || value === 'dark' || value === 'system';

const getSystemPrefersDark = (): boolean => {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-color-scheme: dark)').matches;
};

const readStoredThemePreference = (): ThemePreference => {
  if (typeof window === 'undefined') return 'system';
  try {
    const raw = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (isValidThemePreference(raw)) {
      return raw;
    }
  } catch {
    // Ignore localStorage access errors gracefully
  }
  return 'system';
};

const resolveThemePreference = (
  pref: ThemePreference,
  systemPrefersDark: boolean
): ResolvedTheme => {
  if (pref === 'dark') return 'dark';
  if (pref === 'light') return 'light';
  return systemPrefersDark ? 'dark' : 'light';
};

const applyResolvedThemeToDocument = (resolved: ResolvedTheme) => {
  if (typeof document === 'undefined') return;
  document.documentElement.classList.toggle('dark', resolved === 'dark');
};

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setThemeState] = useState<ThemePreference>(() =>
    readStoredThemePreference()
  );
  const [systemDark, setSystemDark] = useState<boolean>(() =>
    getSystemPrefersDark()
  );

  const resolvedTheme = resolveThemePreference(theme, systemDark);

  // Sync <html class="dark"> whenever resolvedTheme changes
  useEffect(() => {
    applyResolvedThemeToDocument(resolvedTheme);
  }, [resolvedTheme]);

  // Listen to OS prefers-color-scheme changes
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');

    const handleChange = (event: MediaQueryListEvent) => {
      setSystemDark(event.matches);
    };

    setSystemDark(mediaQuery.matches);
    mediaQuery.addEventListener('change', handleChange);
    return () => mediaQuery.removeEventListener('change', handleChange);
  }, []);

  const setTheme = useCallback((next: ThemePreference) => {
    setThemeState(next);
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, next);
    } catch {
      // Ignore storage errors gracefully
    }
    const nextResolved = resolveThemePreference(next, getSystemPrefersDark());
    applyResolvedThemeToDocument(nextResolved);
  }, []);

  return (
    <ThemeContext.Provider value={{ theme, resolvedTheme, setTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error('useTheme deve essere usato dentro ThemeProvider');
  }
  return ctx;
}

const THEME_OPTIONS: Array<{
  id: ThemePreference;
  label: string;
  icon: React.ComponentType<{ size?: number; strokeWidth?: number; className?: string; 'aria-hidden'?: boolean }>;
}> = [
  { id: 'light', label: 'Chiaro', icon: Sun },
  { id: 'dark', label: 'Scuro', icon: Moon },
  { id: 'system', label: 'Sistema', icon: Monitor },
];

export function ThemeSelector() {
  const { theme, setTheme } = useTheme();
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;

    const handlePointerDown = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        setOpen(false);
      }
    };

    document.addEventListener('mousedown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown, true);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown, true);
    };
  }, [open]);

  const ActiveIcon =
    theme === 'light' ? Sun : theme === 'dark' ? Moon : Monitor;
  const activeLabel =
    theme === 'light' ? 'Chiaro' : theme === 'dark' ? 'Scuro' : 'Sistema';

  return (
    <div ref={containerRef} className="relative shrink-0">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-label={`Tema: ${activeLabel}`}
        aria-haspopup="menu"
        aria-expanded={open}
        title={`Tema: ${activeLabel}`}
        className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-md border border-transparent bg-transparent text-slate-600 transition-all duration-150 hover:bg-white/60 hover:text-slate-900 hover:shadow-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900 dark:text-slate-300 dark:hover:bg-slate-700 dark:hover:text-[#C4A55A] dark:focus-visible:outline-[#C4A55A]"
      >
        <ActiveIcon size={18} strokeWidth={2} aria-hidden={true} />
      </button>

      {open && (
        <div
          role="menu"
          aria-label="Seleziona tema"
          className="absolute right-0 z-50 mt-1.5 w-40 overflow-hidden rounded-xl border border-slate-200 bg-white py-1 shadow-lg dark:border-slate-700 dark:bg-slate-800"
        >
          {THEME_OPTIONS.map((option) => {
            const Icon = option.icon;
            const isSelected = theme === option.id;
            return (
              <button
                key={option.id}
                type="button"
                role="menuitemradio"
                aria-checked={isSelected}
                onClick={() => {
                  setTheme(option.id);
                  setOpen(false);
                }}
                className={`flex w-full cursor-pointer items-center justify-between gap-2 px-3 py-2 text-left text-sm transition-colors ${
                  isSelected
                    ? 'bg-slate-100 font-semibold text-blue-700 dark:bg-slate-700/80 dark:text-[#C4A55A]'
                    : 'text-slate-700 hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-slate-700/50'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Icon
                    size={16}
                    strokeWidth={2}
                    className={
                      isSelected
                        ? 'text-blue-700 dark:text-[#C4A55A]'
                        : 'text-slate-500 dark:text-slate-400'
                    }
                    aria-hidden={true}
                  />
                  <span>{option.label}</span>
                </span>
                {isSelected && (
                  <Check
                    size={15}
                    strokeWidth={2.5}
                    className="shrink-0 text-blue-700 dark:text-[#C4A55A]"
                    aria-hidden={true}
                  />
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
