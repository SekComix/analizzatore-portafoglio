import { getApps, initializeApp, type FirebaseApp } from 'firebase/app';
import {
  doc,
  getDoc,
  getFirestore,
  type Firestore,
} from 'firebase/firestore';

export const REGIA_APP_VERSION = '1.0.0';
export const REGIA_MODULE_CODE = 'portfolio-analyzer';
export const BRAND_CACHE_KEY = 'plancia_brand_global_cache_v1';
export const PROFILE_SLUG_SESSION_KEY = 'plancia_regia_profile_slug';
const CLIENT_PROFILE_CACHE_PREFIX = 'plancia_regia_profile_cache_';

const REGIA_FIREBASE_CONFIG = {
  projectId: 'gen-lang-client-0237180813',
  appId: '1:524909649950:web:7cf369b8dbddaa054ece0f',
  apiKey: 'AIzaSyAZw1ifds55of-zH7T5KrirKtbnoVLa5pA',
  authDomain: 'gen-lang-client-0237180813.firebaseapp.com',
};

const REGIA_FIRESTORE_DATABASE_ID =
  'ai-studio-gestionebusiness-bc2213af-bc0d-4303-a323-d0c0d4869aa6';

export interface RegiaBrandConfig {
  brandName: string;
  brandSubtitle: string;
  logoData: string;
  logoHeight: number;
  logoBgStyle: string;
  accentColor: string;
  bannerTheme: string;
  showPlanciaBackButton: boolean;
  planciaUrl: string;
  footerCompanyLine: string;
  footerContactLine: string;
  footerLegalNote: string;
  showFooterBrandSignatureOnClients: boolean;
}

export interface RegiaClientProfile {
  profileId: string;
  displayName: string;
  profileType: string;
  status: string;
  logoUrl: string;
  accentColor: string;
  enabledModules: string[];
  expiresAt: string | null;
}

export type LicenseBlockReason =
  | 'not_found'
  | 'inactive'
  | 'expired'
  | 'module_disabled';

export type ClientProfileCheckResult =
  | {
      status: 'active';
      profile: RegiaClientProfile;
      fromCache?: boolean;
    }
  | {
      status: 'blocked';
      reason: LicenseBlockReason;
      profile: RegiaClientProfile | null;
    }
  | {
      status: 'offline_fallback';
      profile: RegiaClientProfile | null;
    };

export const DEFAULT_BRAND_CONFIG: RegiaBrandConfig = {
  brandName: 'Plancia di Regia',
  brandSubtitle: 'Analizzatore di Portafoglio',
  logoData: '',
  logoHeight: 28,
  logoBgStyle: 'none',
  accentColor: '#2563eb',
  bannerTheme: 'dark',
  showPlanciaBackButton: false,
  planciaUrl: '',
  footerCompanyLine: 'Analizzatore di Portafoglio',
  footerContactLine: '',
  footerLegalNote: 'Uso informativo personale — nessuna consulenza finanziaria',
  showFooterBrandSignatureOnClients: true,
};

let cachedRegiaDb: Firestore | null = null;

function getRegiaDb(): Firestore | null {
  if (cachedRegiaDb) return cachedRegiaDb;
  try {
    const regiaApp: FirebaseApp =
      getApps().find((a) => a.name === 'plancia-regia-readonly') ||
      initializeApp(REGIA_FIREBASE_CONFIG, 'plancia-regia-readonly');
    cachedRegiaDb = getFirestore(regiaApp, REGIA_FIRESTORE_DATABASE_ID);
    return cachedRegiaDb;
  } catch {
    return null;
  }
}

export function sanitizeAccentColor(
  value: unknown,
  fallback = DEFAULT_BRAND_CONFIG.accentColor
): string {
  if (typeof value !== 'string') return fallback;
  const trimmed = value.trim();
  if (/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/.test(trimmed)) {
    return trimmed;
  }
  return fallback;
}

export function sanitizeSafeHttpUrl(value: unknown): string {
  if (typeof value !== 'string') return '';
  const trimmed = value.trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('/')) return trimmed;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
  } catch {
    // Invalid URL
  }
  return '';
}

export function sanitizeSafeImageSrc(value: unknown): string {
  if (typeof value !== 'string') return '';
  const trimmed = value.trim();
  if (!trimmed) return '';
  if (
    /^data:image\/(png|jpeg|jpg|webp|gif|svg\+xml);base64,[a-zA-Z0-9+/=\s]+$/i.test(
      trimmed
    )
  ) {
    return trimmed;
  }
  return sanitizeSafeHttpUrl(trimmed);
}

function sanitizeLogoHeight(value: unknown): number {
  const num = Number(value);
  if (!Number.isFinite(num)) return DEFAULT_BRAND_CONFIG.logoHeight;
  return Math.min(40, Math.max(18, Math.round(num)));
}

function sanitizeString(value: unknown, fallback = ''): string {
  return typeof value === 'string' ? value.trim() : fallback;
}

function sanitizeBrandConfig(raw: unknown): RegiaBrandConfig {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ...DEFAULT_BRAND_CONFIG };
  }
  const obj = raw as Record<string, unknown>;
  return {
    brandName:
      sanitizeString(obj.brandName) || DEFAULT_BRAND_CONFIG.brandName,
    brandSubtitle: sanitizeString(
      obj.brandSubtitle,
      DEFAULT_BRAND_CONFIG.brandSubtitle
    ),
    logoData: sanitizeSafeImageSrc(obj.logoData),
    logoHeight: sanitizeLogoHeight(obj.logoHeight),
    logoBgStyle:
      sanitizeString(obj.logoBgStyle) || DEFAULT_BRAND_CONFIG.logoBgStyle,
    accentColor: sanitizeAccentColor(
      obj.accentColor,
      DEFAULT_BRAND_CONFIG.accentColor
    ),
    bannerTheme:
      sanitizeString(obj.bannerTheme).toLowerCase() ||
      DEFAULT_BRAND_CONFIG.bannerTheme,
    showPlanciaBackButton: Boolean(obj.showPlanciaBackButton),
    planciaUrl: sanitizeSafeHttpUrl(obj.planciaUrl),
    footerCompanyLine:
      sanitizeString(obj.footerCompanyLine) ||
      DEFAULT_BRAND_CONFIG.footerCompanyLine,
    footerContactLine: sanitizeString(obj.footerContactLine),
    footerLegalNote:
      sanitizeString(obj.footerLegalNote) ||
      DEFAULT_BRAND_CONFIG.footerLegalNote,
    showFooterBrandSignatureOnClients:
      typeof obj.showFooterBrandSignatureOnClients === 'boolean'
        ? obj.showFooterBrandSignatureOnClients
        : DEFAULT_BRAND_CONFIG.showFooterBrandSignatureOnClients,
  };
}

function parseExpiresAtIso(value: unknown): string | null {
  if (value === null || value === undefined || value === '') return null;
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (!trimmed) return null;
    const ms = Date.parse(trimmed);
    return Number.isFinite(ms) ? new Date(ms).toISOString() : null;
  }
  if (typeof value === 'number' && Number.isFinite(value)) {
    const ms = value > 1e12 ? value : value * 1000;
    return new Date(ms).toISOString();
  }
  if (typeof value === 'object') {
    const maybeTs = value as {
      toDate?: () => Date;
      seconds?: number;
    };
    if (typeof maybeTs.toDate === 'function') {
      try {
        const d = maybeTs.toDate();
        if (d instanceof Date && Number.isFinite(d.getTime())) {
          return d.toISOString();
        }
      } catch {
        return null;
      }
    }
    if (typeof maybeTs.seconds === 'number' && Number.isFinite(maybeTs.seconds)) {
      return new Date(maybeTs.seconds * 1000).toISOString();
    }
  }
  return null;
}

function sanitizeClientProfile(
  raw: unknown,
  fallbackSlug: string
): RegiaClientProfile | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const obj = raw as Record<string, unknown>;
  const enabledModules = Array.isArray(obj.enabledModules)
    ? obj.enabledModules
        .filter((item): item is string => typeof item === 'string')
        .map((item) => item.trim())
        .filter(Boolean)
    : [];

  return {
    profileId: sanitizeString(obj.profileId) || fallbackSlug,
    displayName: sanitizeString(obj.displayName) || fallbackSlug,
    profileType: sanitizeString(obj.profileType),
    status: sanitizeString(obj.status),
    logoUrl: sanitizeSafeImageSrc(obj.logoUrl),
    accentColor: sanitizeAccentColor(obj.accentColor, ''),
    enabledModules,
    expiresAt: parseExpiresAtIso(obj.expiresAt),
  };
}

export function readBrandConfigCache(): RegiaBrandConfig | null {
  try {
    const raw = window.localStorage.getItem(BRAND_CACHE_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    return sanitizeBrandConfig(parsed);
  } catch {
    return null;
  }
}

export function writeBrandConfigCache(config: RegiaBrandConfig): void {
  try {
    window.localStorage.setItem(BRAND_CACHE_KEY, JSON.stringify(config));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

function readClientProfileCache(slug: string): RegiaClientProfile | null {
  try {
    const raw = window.sessionStorage.getItem(
      `${CLIENT_PROFILE_CACHE_PREFIX}${slug}`
    );
    if (!raw) return null;
    return sanitizeClientProfile(JSON.parse(raw), slug);
  } catch {
    return null;
  }
}

function writeClientProfileCache(
  slug: string,
  profile: RegiaClientProfile
): void {
  try {
    window.sessionStorage.setItem(
      `${CLIENT_PROFILE_CACHE_PREFIX}${slug}`,
      JSON.stringify(profile)
    );
  } catch {
    // Ignore storage errors gracefully
  }
}

export function saveProfileSlugToSession(slug: string): void {
  const clean = slug.trim();
  if (!clean) return;
  try {
    window.sessionStorage.setItem(PROFILE_SLUG_SESSION_KEY, clean);
  } catch {
    // Ignore sessionStorage errors
  }
}

export function clearProfileSlugFromSession(): void {
  try {
    window.sessionStorage.removeItem(PROFILE_SLUG_SESSION_KEY);
  } catch {
    // Ignore sessionStorage errors
  }
}

export function resolveProfileSlugFromUrl(): string | null {
  try {
    const params = new URLSearchParams(window.location.search);
    let rawSlug = params.get('profilo');

    // Fallback se i parametri sono nel hash (es. #/?profilo=slug in iframe)
    if (!rawSlug && window.location.hash && window.location.hash.includes('?')) {
      const hashQuery = window.location.hash.slice(
        window.location.hash.indexOf('?')
      );
      rawSlug = new URLSearchParams(hashQuery).get('profilo');
    }

    if (rawSlug && rawSlug.trim()) {
      const cleanSlug = rawSlug.trim();
      saveProfileSlugToSession(cleanSlug);
      return cleanSlug;
    }

    // Fallback su sessionStorage per mantenere la modalità Cliente al reload
    try {
      const storedSlug = window.sessionStorage.getItem(PROFILE_SLUG_SESSION_KEY);
      if (storedSlug && storedSlug.trim()) {
        return storedSlug.trim();
      }
    } catch {
      // Ignore sessionStorage errors
    }

    return null;
  } catch {
    return null;
  }
}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = window.setTimeout(() => {
      reject(new Error('Firestore read timeout'));
    }, ms);
    promise
      .then((value) => {
        window.clearTimeout(timer);
        resolve(value);
      })
      .catch((err) => {
        window.clearTimeout(timer);
        reject(err);
      });
  });
}

export function evaluateClientProfileLicense(
  profile: RegiaClientProfile | null
):
  | { allowed: true }
  | { allowed: false; reason: LicenseBlockReason } {
  if (!profile) {
    return { allowed: false, reason: 'not_found' };
  }

  if (profile.status.trim().toLowerCase() !== 'attivo') {
    return { allowed: false, reason: 'inactive' };
  }

  if (profile.expiresAt) {
    const expiresMs = Date.parse(profile.expiresAt);
    if (Number.isFinite(expiresMs) && expiresMs < Date.now()) {
      return { allowed: false, reason: 'expired' };
    }
  }

  if (!profile.enabledModules.includes(REGIA_MODULE_CODE)) {
    return { allowed: false, reason: 'module_disabled' };
  }

  return { allowed: true };
}

export async function fetchGlobalBrandConfig(): Promise<RegiaBrandConfig> {
  const cached = readBrandConfigCache();
  const db = getRegiaDb();
  if (!db) {
    return cached ?? { ...DEFAULT_BRAND_CONFIG };
  }

  try {
    const ref = doc(db, 'brandConfig', 'global');
    const snap = await withTimeout(getDoc(ref), 7000);
    if (snap.exists()) {
      const sanitized = sanitizeBrandConfig(snap.data());
      writeBrandConfigCache(sanitized);
      return sanitized;
    }
    return cached ?? { ...DEFAULT_BRAND_CONFIG };
  } catch {
    return cached ?? { ...DEFAULT_BRAND_CONFIG };
  }
}

export async function fetchClientProfile(
  slug: string
): Promise<ClientProfileCheckResult> {
  const cached = readClientProfileCache(slug);
  const db = getRegiaDb();

  if (!db) {
    if (cached) {
      const evalResult = evaluateClientProfileLicense(cached);
      return evalResult.allowed
        ? { status: 'active', profile: cached, fromCache: true }
        : { status: 'blocked', reason: evalResult.reason, profile: cached };
    }
    return { status: 'offline_fallback', profile: null };
  }

  try {
    const ref = doc(db, 'regiaProfiles', slug);
    const snap = await withTimeout(getDoc(ref), 7000);
    if (!snap.exists()) {
      return { status: 'blocked', reason: 'not_found', profile: null };
    }

    const profile = sanitizeClientProfile(snap.data(), slug);
    if (profile) {
      writeClientProfileCache(slug, profile);
    }

    const evalResult = evaluateClientProfileLicense(profile);
    if (!evalResult.allowed) {
      return { status: 'blocked', reason: evalResult.reason, profile };
    }

    return { status: 'active', profile: profile! };
  } catch {
    if (cached) {
      const evalResult = evaluateClientProfileLicense(cached);
      return evalResult.allowed
        ? { status: 'active', profile: cached, fromCache: true }
        : { status: 'blocked', reason: evalResult.reason, profile: cached };
    }
    return { status: 'offline_fallback', profile: null };
  }
}
