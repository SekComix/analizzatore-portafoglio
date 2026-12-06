import { clientConfig } from './clientConfig';

export const DEBUG_MODE_STORAGE_KEY = 'debug_mode';
export const DEBUG_MODE_EVENT = 'pa-debug-mode-change';

export function hasDebugUrlParam(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    if (window.location.search.includes('debug=true')) return true;
    const params = new URLSearchParams(window.location.search);
    if (params.get('debug') === 'true') return true;
    if (window.location.hash && window.location.hash.includes('debug=true')) {
      return true;
    }
  } catch {
    // Ignore URL parsing errors
  }
  return false;
}

export function getStoredDebugMode(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(DEBUG_MODE_STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
}

export function isDebugMode(): boolean {
  if (typeof window === 'undefined') return false;
  return hasDebugUrlParam() || getStoredDebugMode();
}

export function setDebugMode(enabled: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      DEBUG_MODE_STORAGE_KEY,
      enabled ? 'true' : 'false'
    );
  } catch {
    // Ignore storage errors
  }
  window.dispatchEvent(new CustomEvent(DEBUG_MODE_EVENT));
}

export function isClientConfigEnabled(): boolean {
  return Boolean(
    clientConfig.logoUrl.trim() ||
      clientConfig.mottoBanner.trim() ||
      clientConfig.mottoFooter.trim()
  );
}
