export interface SgrReference {
  id: string;
  nome: string;
  allocazione: string;
  azioniPct: number;
  obbligazioniPct: number;
  altroPct: number;
  terPct: number;
  terLabel: string;
  rendimentoAnnuoPct: number;
  rendimentoLabel: string;
  tipo: string;
}

export const SGR_DISCLAIMER =
  'Rendimenti storici stimati, non garanzia di rendimenti futuri.';

export const SGR_ETF_EQUIVALENT_TER_PCT = 0.15;
export const SGR_GLOBAL_BALANCED_AVG_RETURN_PCT = 6.5;

export const SGR_REFERENCES: SgrReference[] = [
  {
    id: 'vnga60',
    nome: 'Vanguard LifeStrategy 60% Equity (VNGA60)',
    allocazione: '60% azioni / 40% obbligazioni',
    azioniPct: 60,
    obbligazioniPct: 40,
    altroPct: 0,
    terPct: 0.25,
    terLabel: '0,25%',
    rendimentoAnnuoPct: 6.5,
    rendimentoLabel: '~6,5%',
    tipo: 'Bilanciato globale',
  },
  {
    id: 'aor',
    nome: 'iShares Core Growth Allocation (AOR)',
    allocazione: '60% azioni / 40% obbligazioni',
    azioniPct: 60,
    obbligazioniPct: 40,
    altroPct: 0,
    terPct: 0.25,
    terLabel: '0,25%',
    rendimentoAnnuoPct: 6.3,
    rendimentoLabel: '~6,3%',
    tipo: 'Bilanciato globale',
  },
  {
    id: 'bilanciato-bancario',
    nome: 'Bilanciato bancario tipico (Eurizon/Pioneer/Anima)',
    allocazione: '40% azioni / 55% obbligazioni / 5% liquidità',
    azioniPct: 40,
    obbligazioniPct: 55,
    altroPct: 5,
    terPct: 1.75,
    terLabel: '1,75% (1,50%–2,00%)',
    rendimentoAnnuoPct: 4.0,
    rendimentoLabel: '~4,0%',
    tipo: 'Bilanciato conservativo',
  },
  {
    id: 'fai-da-te-60-40',
    nome: '"Fai da te" 60% VWCE + 40% AGGH',
    allocazione: '60% azioni (VWCE) / 40% obbligazioni (AGGH)',
    azioniPct: 60,
    obbligazioniPct: 40,
    altroPct: 0,
    terPct: 0.12,
    terLabel: '0,12%',
    rendimentoAnnuoPct: 6.8,
    rendimentoLabel: '~6,8%',
    tipo: 'Bilanciato globale a basso costo',
  },
];
