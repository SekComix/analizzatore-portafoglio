import React, { useEffect, useRef, useState } from 'react';
import { Check, Copy, Image as ImageIcon, Trash2, Upload } from 'lucide-react';
import {
  CUSTOM_LOGO_EVENT,
  clientConfig,
  getStoredBannerLogo,
  getStoredFooterLogo,
  getStoredSyncFooter,
  setStoredBannerLogo,
  setStoredFooterLogo,
  setStoredSyncFooter,
} from './clientConfig';
import { developerConfig } from './developerConfig';

interface StrumentiBrandLogoViewProps {
  tradingMode?: boolean;
}

const MAX_LOGO_FILE_BYTES = 2 * 1024 * 1024; // 2 MB raw file input
const OPTIMIZE_THRESHOLD_BYTES = 150 * 1024; // Ottimizza raster > 150 KB per evitare quota exceeded in localStorage
const MAX_RASTER_HEIGHT_PX = 256;
const MAX_RASTER_WIDTH_PX = 1024;
const PREVIOUS_FOOTER_LOGO_SESSION_KEY = 'pa_previous_footer_logo';

function loadPreviousFooterLogo(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.sessionStorage.getItem(PREVIOUS_FOOTER_LOGO_SESSION_KEY);
  } catch {
    return null;
  }
}

function savePreviousFooterLogo(value: string | null): void {
  if (typeof window === 'undefined') return;
  try {
    if (value === null) {
      window.sessionStorage.removeItem(PREVIOUS_FOOTER_LOGO_SESSION_KEY);
    } else {
      window.sessionStorage.setItem(PREVIOUS_FOOTER_LOGO_SESSION_KEY, value);
    }
  } catch {
    // Ignore storage errors
  }
}

function optimizeRasterLogoDataUrl(
  dataUrl: string,
  mimeType: string
): Promise<string> {
  if (mimeType === 'image/svg+xml' || mimeType === 'image/gif') {
    return Promise.resolve(dataUrl);
  }
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      try {
        const naturalW = img.naturalWidth || img.width;
        const naturalH = img.naturalHeight || img.height;
        if (!naturalW || !naturalH) {
          resolve(dataUrl);
          return;
        }
        const scale = Math.min(
          1,
          MAX_RASTER_HEIGHT_PX / naturalH,
          MAX_RASTER_WIDTH_PX / naturalW
        );
        const targetW = Math.max(1, Math.round(naturalW * scale));
        const targetH = Math.max(1, Math.round(naturalH * scale));

        const canvas = document.createElement('canvas');
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(dataUrl);
          return;
        }
        ctx.clearRect(0, 0, targetW, targetH);
        ctx.drawImage(img, 0, 0, targetW, targetH);

        const outputMime =
          mimeType === 'image/jpeg' ? 'image/jpeg' : 'image/png';
        const optimized =
          outputMime === 'image/jpeg'
            ? canvas.toDataURL('image/jpeg', 0.88)
            : canvas.toDataURL('image/png');
        resolve(optimized.length < dataUrl.length ? optimized : dataUrl);
      } catch {
        resolve(dataUrl);
      }
    };
    img.onerror = () => resolve(dataUrl);
    img.src = dataUrl;
  });
}

export function StrumentiBrandLogoView({
  tradingMode = false,
}: StrumentiBrandLogoViewProps) {
  const bannerInputRef = useRef<HTMLInputElement | null>(null);
  const footerInputRef = useRef<HTMLInputElement | null>(null);

  const [bannerLogo, setBannerLogo] = useState<string>(() =>
    getStoredBannerLogo()
  );
  const [footerLogo, setFooterLogo] = useState<string>(() =>
    getStoredFooterLogo()
  );
  const [syncFooterOnBannerUpload, setSyncFooterOnBannerUpload] =
    useState<boolean>(() => getStoredSyncFooter());
  const syncFooterRef = useRef<boolean>(syncFooterOnBannerUpload);
  const previousFooterLogoRef = useRef<string | null>(loadPreviousFooterLogo());

  const [bannerError, setBannerError] = useState<string | null>(null);
  const [footerError, setFooterError] = useState<string | null>(null);
  const [footerSyncMessage, setFooterSyncMessage] = useState<string | null>(
    null
  );
  const [copiedSlot, setCopiedSlot] = useState<null | 'banner' | 'footer'>(
    null
  );

  useEffect(() => {
    syncFooterRef.current = syncFooterOnBannerUpload;
  }, [syncFooterOnBannerUpload]);

  useEffect(() => {
    const syncLogos = () => {
      setBannerLogo(getStoredBannerLogo());
      setFooterLogo(getStoredFooterLogo());
    };
    window.addEventListener(CUSTOM_LOGO_EVENT, syncLogos);
    window.addEventListener('storage', syncLogos);
    return () => {
      window.removeEventListener(CUSTOM_LOGO_EVENT, syncLogos);
      window.removeEventListener('storage', syncLogos);
    };
  }, []);

  const readImageFile = (
    file: File,
    onSuccess: (dataUrl: string) => void,
    onError: (msg: string) => void
  ) => {
    if (!file.type.startsWith('image/')) {
      onError('Seleziona un file immagine valido (PNG, SVG, JPG, WebP).');
      return;
    }
    if (file.size > MAX_LOGO_FILE_BYTES) {
      onError('Immagine troppo pesante (massimo 2 MB).');
      return;
    }
    const reader = new FileReader();
    reader.onload = async () => {
      if (typeof reader.result !== 'string') {
        onError('Impossibile leggere il file selezionato.');
        return;
      }
      const finalDataUrl =
        file.size > OPTIMIZE_THRESHOLD_BYTES
          ? await optimizeRasterLogoDataUrl(reader.result, file.type)
          : reader.result;
      onSuccess(finalDataUrl);
    };
    reader.onerror = () => {
      onError('Impossibile leggere il file selezionato.');
    };
    reader.readAsDataURL(file);
  };

  const handleBannerFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setBannerError(null);
    setFooterError(null);
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    readImageFile(
      file,
      (dataUrl) => {
        const bannerSaved = setStoredBannerLogo(dataUrl);
        if (!bannerSaved) {
          setBannerError(
            'Spazio esaurito in localStorage: prova con un file immagine più leggero.'
          );
          return;
        }
        setBannerLogo(dataUrl);

        if (syncFooterRef.current) {
          if (previousFooterLogoRef.current === null) {
            const currentFooterBeforeOverwrite = getStoredFooterLogo();
            previousFooterLogoRef.current = currentFooterBeforeOverwrite;
            savePreviousFooterLogo(currentFooterBeforeOverwrite);
          }
          const footerSaved = setStoredFooterLogo(dataUrl);
          if (!footerSaved) {
            setFooterError(
              'Logo salvato nel banner, ma spazio esaurito in localStorage per copiarlo nel footer.'
            );
            return;
          }
          setFooterLogo(dataUrl);
          setFooterSyncMessage('Logo del banner copiato nel footer.');
        }
      },
      (msg) => setBannerError(msg)
    );
  };

  const handleFooterFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFooterError(null);
    setFooterSyncMessage(null);
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    readImageFile(
      file,
      (dataUrl) => {
        const footerSaved = setStoredFooterLogo(dataUrl);
        if (!footerSaved) {
          setFooterError(
            'Spazio esaurito in localStorage: prova con un file immagine più leggero.'
          );
          return;
        }
        previousFooterLogoRef.current = null;
        savePreviousFooterLogo(null);
        setFooterLogo(dataUrl);
      },
      (msg) => setFooterError(msg)
    );
  };

  const handleRemoveBannerLogo = () => {
    setBannerError(null);
    setFooterError(null);
    setFooterSyncMessage(null);
    setStoredBannerLogo(null);
    setBannerLogo('');
    if (syncFooterRef.current) {
      setStoredFooterLogo(null);
      setFooterLogo('');
      previousFooterLogoRef.current = null;
      savePreviousFooterLogo(null);
    }
  };

  const handleRemoveFooterLogo = () => {
    setFooterError(null);
    setFooterSyncMessage(null);
    previousFooterLogoRef.current = null;
    savePreviousFooterLogo(null);
    setStoredFooterLogo(null);
    setFooterLogo('');
  };

  const handleToggleSyncFooter = (checked: boolean) => {
    setFooterError(null);
    syncFooterRef.current = checked;
    setSyncFooterOnBannerUpload(checked);
    setStoredSyncFooter(checked);

    const currentBanner = bannerLogo || clientConfig.logoUrl.trim();

    if (checked) {
      const currentFooter = getStoredFooterLogo();
      previousFooterLogoRef.current = currentFooter;
      savePreviousFooterLogo(currentFooter);

      if (currentBanner) {
        const footerSaved = setStoredFooterLogo(currentBanner);
        if (!footerSaved) {
          setFooterError(
            'Spazio esaurito in localStorage per copiare il logo del banner nel footer.'
          );
          return;
        }
        setFooterLogo(currentBanner);
        setFooterSyncMessage('Logo del banner copiato nel footer.');
      } else {
        setFooterSyncMessage(
          'Sincronizzazione attiva: il logo del banner verrà copiato nel footer.'
        );
      }
    } else {
      const previousFooter = previousFooterLogoRef.current;
      previousFooterLogoRef.current = null;
      savePreviousFooterLogo(null);

      if (previousFooter !== null) {
        if (previousFooter.trim().length > 0) {
          const restored = setStoredFooterLogo(previousFooter);
          if (restored) {
            setFooterLogo(previousFooter);
          }
          setFooterSyncMessage(
            "Logo precedente ripristinato. Usa lo slot 'Logo footer' per cambiarlo."
          );
        } else {
          setStoredFooterLogo(null);
          setFooterLogo('');
          setFooterSyncMessage(
            "Logo di default ripristinato. Usa lo slot 'Logo footer' per cambiarlo."
          );
        }
      } else {
        // Prima disattivazione senza stato precedente salvato: ripristina il default se il footer corrisponde al banner
        const currentFooter = getStoredFooterLogo();
        if (!currentFooter || currentFooter === currentBanner) {
          setStoredFooterLogo(null);
          setFooterLogo('');
          setFooterSyncMessage(
            "Logo di default ripristinato. Usa lo slot 'Logo footer' per cambiarlo."
          );
        } else {
          setFooterSyncMessage(
            "Footer invariato. Usa lo slot 'Logo footer' per cambiarlo."
          );
        }
      }
    }
  };

  const handleCopyDataUrl = async (
    slot: 'banner' | 'footer',
    dataUrl: string
  ) => {
    if (!dataUrl) return;
    try {
      await navigator.clipboard.writeText(dataUrl);
      setCopiedSlot(slot);
      window.setTimeout(() => {
        setCopiedSlot((prev) => (prev === slot ? null : prev));
      }, 2000);
    } catch {
      if (slot === 'banner') {
        setBannerError('Copia negli appunti non disponibile in questo browser.');
      } else {
        setFooterError('Copia negli appunti non disponibile in questo browser.');
      }
    }
  };

  const activeBannerPreview = bannerLogo || clientConfig.logoUrl.trim();
  const activeFooterPreview =
    footerLogo || developerConfig.developerLogoUrl.trim();

  return (
    <section
      aria-labelledby="strumenti-brand-logo-title"
      className={tradingMode ? 'space-y-3' : 'space-y-6'}
    >
      <div className={tradingMode ? 'pr-24' : undefined}>
        <div className="flex items-center gap-2.5">
          <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-200/70 text-slate-700 dark:bg-slate-800 dark:text-[#C4A55A]">
            <ImageIcon size={19} strokeWidth={2} aria-hidden={true} />
          </span>
          <div>
            <h1
              id="strumenti-brand-logo-title"
              className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100"
            >
              Brand e logo
            </h1>
            {!tradingMode && (
              <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
                Gestisci separatamente il logo del banner (cliente/Studio) e il
                logo del footer (sviluppatore). Sezione visibile solo in
                modalità debug.
              </p>
            )}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* Slot 1: Logo banner */}
        <div
          className={`flex flex-col justify-between rounded-xl border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-800 ${
            tradingMode ? 'p-3' : 'p-6'
          }`}
        >
          <div>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Logo banner
                </h2>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Per il cliente (o per te in Studio). Salvato in localStorage
                  come <span className="font-mono">logo_banner_url</span>.
                </p>
              </div>
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-2">
              <input
                ref={bannerInputRef}
                type="file"
                accept="image/*"
                onChange={handleBannerFileChange}
                className="hidden"
                aria-label="Carica immagine logo banner"
              />
              <button
                type="button"
                onClick={() => bannerInputRef.current?.click()}
                className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:bg-[#C4A55A] dark:text-slate-900 dark:hover:bg-[#D4A574]"
              >
                <Upload size={15} strokeWidth={2} aria-hidden={true} />
                <span>Carica logo</span>
              </button>

              {bannerLogo && (
                <>
                  <button
                    type="button"
                    onClick={() => handleCopyDataUrl('banner', bannerLogo)}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-200 dark:hover:bg-slate-600"
                  >
                    {copiedSlot === 'banner' ? (
                      <>
                        <Check size={14} strokeWidth={2.5} aria-hidden={true} />
                        <span>Copiato</span>
                      </>
                    ) : (
                      <>
                        <Copy size={14} strokeWidth={2} aria-hidden={true} />
                        <span>Copia DataURL</span>
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={handleRemoveBannerLogo}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700 transition-colors hover:bg-rose-100 dark:border-rose-900/50 dark:bg-rose-950/40 dark:text-rose-300 dark:hover:bg-rose-900/50"
                  >
                    <Trash2 size={14} strokeWidth={2} aria-hidden={true} />
                    <span>Rimuovi logo</span>
                  </button>
                </>
              )}
            </div>

            {bannerError && (
              <p
                role="alert"
                className="mt-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700 dark:border-rose-900/50 dark:bg-rose-950/40 dark:text-rose-300"
              >
                {bannerError}
              </p>
            )}
          </div>

          <div className="mt-5 flex flex-col items-start gap-4 rounded-lg border border-dashed border-slate-300 bg-slate-50 p-4 dark:border-slate-600 dark:bg-slate-900/40 sm:flex-row sm:items-center">
            {activeBannerPreview ? (
              <img
                src={activeBannerPreview}
                alt="Anteprima logo banner"
                className="max-h-[200px] max-w-[200px] rounded-md border border-slate-200 bg-white object-contain p-2 dark:border-slate-700 dark:bg-slate-800"
              />
            ) : (
              <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-blue-600 text-base font-bold text-white shadow-xs dark:bg-[#C4A55A] dark:text-slate-900">
                AP
              </div>
            )}

            <div className="space-y-1 text-xs text-slate-600 dark:text-slate-400">
              <p className="font-semibold text-slate-800 dark:text-slate-200">
                {bannerLogo
                  ? 'Origine attiva: logo_banner_url (localStorage)'
                  : clientConfig.logoUrl.trim()
                    ? 'Origine attiva: clientConfig.logoUrl'
                    : 'Origine attiva: placeholder circolare (AP)'}
              </p>
              <p>Usato nel banner in alto.</p>
            </div>
          </div>
        </div>

        {/* Slot 2: Logo footer (sviluppatore) */}
        <div
          className={`flex flex-col justify-between rounded-xl border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-800 ${
            tradingMode ? 'p-3' : 'p-6'
          }`}
        >
          <div>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Logo footer (sviluppatore)
                </h2>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  La tua firma nel footer. Salvato in localStorage come{' '}
                  <span className="font-mono">logo_footer_url</span>; resta
                  indipendente quando la sincronizzazione è disattiva.
                </p>
              </div>
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-2">
              <input
                ref={footerInputRef}
                type="file"
                accept="image/*"
                onChange={handleFooterFileChange}
                className="hidden"
                aria-label="Carica immagine logo footer sviluppatore"
              />
              <button
                type="button"
                onClick={() => footerInputRef.current?.click()}
                className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:bg-[#C4A55A] dark:text-slate-900 dark:hover:bg-[#D4A574]"
              >
                <Upload size={15} strokeWidth={2} aria-hidden={true} />
                <span>Carica logo</span>
              </button>

              {footerLogo && (
                <>
                  <button
                    type="button"
                    onClick={() => handleCopyDataUrl('footer', footerLogo)}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-200 dark:hover:bg-slate-600"
                  >
                    {copiedSlot === 'footer' ? (
                      <>
                        <Check size={14} strokeWidth={2.5} aria-hidden={true} />
                        <span>Copiato</span>
                      </>
                    ) : (
                      <>
                        <Copy size={14} strokeWidth={2} aria-hidden={true} />
                        <span>Copia DataURL</span>
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={handleRemoveFooterLogo}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700 transition-colors hover:bg-rose-100 dark:border-rose-900/50 dark:bg-rose-950/40 dark:text-rose-300 dark:hover:bg-rose-900/50"
                  >
                    <Trash2 size={14} strokeWidth={2} aria-hidden={true} />
                    <span>Rimuovi logo</span>
                  </button>
                </>
              )}
            </div>

            {footerError && (
              <p
                role="alert"
                className="mt-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700 dark:border-rose-900/50 dark:bg-rose-950/40 dark:text-rose-300"
              >
                {footerError}
              </p>
            )}
          </div>

          <div className="mt-5 flex flex-col items-start gap-4 rounded-lg border border-dashed border-slate-300 bg-slate-50 p-4 dark:border-slate-600 dark:bg-slate-900/40 sm:flex-row sm:items-center">
            {activeFooterPreview ? (
              <img
                src={activeFooterPreview}
                alt="Anteprima logo footer sviluppatore"
                className="max-h-[200px] max-w-[200px] rounded-md border border-slate-200 bg-white object-contain p-2 dark:border-slate-700 dark:bg-slate-800"
              />
            ) : (
              <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-slate-700 text-base font-bold text-white shadow-xs dark:bg-[#C4A55A] dark:text-slate-900">
                AP
              </div>
            )}

            <div className="space-y-1.5 text-xs text-slate-600 dark:text-slate-400">
              <p className="font-semibold text-slate-800 dark:text-slate-200">
                {footerLogo
                  ? 'Origine attiva: logo_footer_url (localStorage)'
                  : developerConfig.developerLogoUrl.trim()
                    ? 'Origine attiva: developerConfig.developerLogoUrl'
                    : 'Origine attiva: monogramma fisso (AP)'}
              </p>
              <p
                role="status"
                aria-live="polite"
                className={`rounded-md px-2.5 py-1.5 font-medium ${
                  syncFooterOnBannerUpload
                    ? 'border border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900/50 dark:bg-emerald-950/40 dark:text-emerald-300'
                    : 'border border-slate-200 bg-white text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                }`}
              >
                {footerSyncMessage ??
                  (syncFooterOnBannerUpload
                    ? activeBannerPreview
                      ? 'Logo del banner copiato nel footer.'
                      : 'Sincronizzazione attiva: il logo del banner verrà copiato anche nel footer.'
                    : "Footer invariato. Usa lo slot 'Logo footer' per cambiarlo.")}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Checkbox sincronizzazione banner -> footer */}
      <div
        className={`rounded-xl border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-800 ${
          tradingMode ? 'p-3' : 'p-5'
        }`}
      >
        <label
          htmlFor="brand-logo-sync-footer"
          className="flex cursor-pointer items-start gap-3"
        >
          <input
            id="brand-logo-sync-footer"
            type="checkbox"
            checked={syncFooterOnBannerUpload}
            onChange={(e) => handleToggleSyncFooter(e.target.checked)}
            className="mt-0.5 h-4 w-4 shrink-0 cursor-pointer rounded border-slate-300 text-blue-600 focus:ring-2 focus:ring-blue-600 dark:border-slate-600 dark:bg-slate-900 dark:text-[#C4A55A] dark:focus:ring-[#C4A55A]"
          />
          <span className="min-w-0">
            <span className="flex flex-wrap items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
              <span>Aggiorna anche il logo nel footer</span>
              <span
                className={`inline-flex items-center rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                  syncFooterOnBannerUpload
                    ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                    : 'bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-300'
                }`}
              >
                {syncFooterOnBannerUpload ? 'Attiva' : 'Disattiva'}
              </span>
            </span>
            <span className="mt-0.5 block text-xs text-slate-500 dark:text-slate-400">
              Attiva per copiare il logo del banner anche nel footer. Disattiva
              per mantenere il footer separato.
            </span>
          </span>
        </label>
      </div>
    </section>
  );
}
