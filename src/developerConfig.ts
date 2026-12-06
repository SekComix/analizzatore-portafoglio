export interface DeveloperConfig {
  developerLogoUrl: string;
  developerName: string;
  developerCopyright: string;
  developerCreditLine: string;
  developerFooterMotto: string;
  developerCompanyLine: string;
  developerContactLine: string;
}

export const developerConfig: DeveloperConfig = {
  developerLogoUrl: '', // Percorso statico (es. '/logo-sviluppatore.png') o DataURL fisso dello sviluppatore
  developerName: 'Analizzatore di Portafoglio',
  developerCopyright:
    '© 2026 Analizzatore di Portafoglio. Tutti i diritti riservati.',
  developerCreditLine: 'Piattaforma a cura di Analizzatore di Portafoglio',
  developerFooterMotto:
    "Questa app non fornisce consulenza finanziaria. I dati sono inseriti manualmente dall'utente e servono solo per un'analisi personale.",
  developerCompanyLine: '',
  developerContactLine: '',
};
