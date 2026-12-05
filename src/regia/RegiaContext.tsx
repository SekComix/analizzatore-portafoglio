import React, { createContext, useContext } from 'react';
import {
  DEFAULT_BRAND_CONFIG,
  REGIA_APP_VERSION,
  type RegiaBrandConfig,
  type RegiaClientProfile,
} from './regiaConnector';

export type RegiaMode = 'studio' | 'client';

export interface RegiaContextValue {
  mode: RegiaMode;
  brand: RegiaBrandConfig;
  clientProfile: RegiaClientProfile | null;
  activeSlug: string | null;
  appVersion: string;
  hasModule: (moduleCode: string) => boolean;
  activateClientProfile: (slug: string) => void;
  returnToStudioMode: () => void;
}

const DEFAULT_REGIA_CONTEXT: RegiaContextValue = {
  mode: 'studio',
  brand: DEFAULT_BRAND_CONFIG,
  clientProfile: null,
  activeSlug: null,
  appVersion: REGIA_APP_VERSION,
  hasModule: () => true,
  activateClientProfile: () => {},
  returnToStudioMode: () => {},
};

export const RegiaContext = createContext<RegiaContextValue>(
  DEFAULT_REGIA_CONTEXT
);

export function useRegiaContext(): RegiaContextValue {
  return useContext(RegiaContext);
}
