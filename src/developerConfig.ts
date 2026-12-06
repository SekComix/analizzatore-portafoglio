export interface DeveloperConfig {
  developerLogoUrl: string;
  developerName: string;
  developerCopyright: string;
  developerCreditLine: string;
  developerFooterMotto: string;
  developerCompanyLine: string;
  developerContactLine: string;
}

// ⚠️ INCOLLA QUI IL TUO LOGO SVILUPPATORE (DataURL base64)
export const LOGO_DEVELOPER_DATAURL = ''; // Es. 'data:image/png;base64,iVBORw0KG...'

export const developerConfig: DeveloperConfig = {
  developerLogoUrl: LOGO_DEVELOPER_DATAURL,
  developerName: 'Analizzatore di Portafoglio',
  developerCopyright: '© 2026 Analizzatore di Portafoglio. Tutti i diritti riservati.',
  developerCreditLine: 'Piattaforma a cura di Analizzatore di Portafoglio',
  developerFooterMotto:
    "Questa app non fornisce consulenza finanziaria. I dati sono inseriti manualmente dall'utente e servono solo per un'analisi personale.",
  developerCompanyLine: '',
  developerContactLine: '',
};
