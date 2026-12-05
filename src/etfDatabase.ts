export type EtfCategory =
  | 'ETF'
  | 'Fondi'
  | 'Azioni'
  | 'Obbligazioni'
  | 'Polizze'
  | 'Liquidità'
  | 'Altro';

export interface EtfDatabaseEntry {
  isin: string;
  name: string;
  category: EtfCategory;
  ter?: number;
}

/**
 * Local database of common UCITS ETFs / ETCs used in Italy and Europe,
 * sorted alphabetically by ISIN.
 */
export const ETF_DATABASE: readonly EtfDatabaseEntry[] = [
  {
    isin: 'IE00B1FZS350',
    name: 'iShares Developed Markets Property Yield UCITS ETF',
    category: 'ETF',
    ter: 0.59,
  },
  {
    isin: 'IE00B3F81R35',
    name: 'iShares Core € Corp Bond UCITS ETF',
    category: 'ETF',
    ter: 0.2,
  },
  {
    isin: 'IE00B3RBWM25',
    name: 'Vanguard FTSE All-World UCITS ETF (Dist)',
    category: 'ETF',
    ter: 0.29,
  },
  {
    isin: 'IE00B3WJKG14',
    name: 'Vanguard S&P 500 UCITS ETF',
    category: 'ETF',
    ter: 0.07,
  },
  {
    isin: 'IE00B3XXRP09',
    name: 'Vanguard S&P 500 UCITS ETF (Dist)',
    category: 'ETF',
    ter: 0.07,
  },
  {
    isin: 'IE00B3YCGJ38',
    name: 'Invesco EQQQ Nasdaq-100 UCITS ETF',
    category: 'ETF',
    ter: 0.3,
  },
  {
    isin: 'IE00B3YLTY66',
    name: 'SPDR MSCI ACWI IMI UCITS ETF',
    category: 'ETF',
    ter: 0.17,
  },
  {
    isin: 'IE00B43QJJ40',
    name: 'Vanguard FTSE Emerging Markets UCITS ETF',
    category: 'ETF',
    ter: 0.22,
  },
  {
    isin: 'IE00B44Z5B48',
    name: 'SPDR MSCI ACWI UCITS ETF',
    category: 'ETF',
    ter: 0.12,
  },
  {
    isin: 'IE00B4K48X80',
    name: 'iShares Core MSCI Europe UCITS ETF',
    category: 'ETF',
    ter: 0.12,
  },
  {
    isin: 'IE00B4L5Y983',
    name: 'Vanguard FTSE Developed World UCITS ETF',
    category: 'ETF',
    ter: 0.12,
  },
  {
    isin: 'IE00B4L5YC18',
    name: 'Xtrackers MSCI Emerging Markets UCITS ETF',
    category: 'ETF',
    ter: 0.18,
  },
  {
    isin: 'IE00B4ND3602',
    name: 'WisdomTree Physical Gold',
    category: 'ETF',
    ter: 0.39,
  },
  {
    isin: 'IE00B4WXJD03',
    name: 'iShares Euro Government Bond 7-10yr UCITS ETF',
    category: 'ETF',
    ter: 0.2,
  },
  {
    isin: 'IE00B4WXJG34',
    name: 'iShares Core € Govt Bond UCITS ETF',
    category: 'ETF',
    ter: 0.07,
  },
  {
    isin: 'IE00B4WXJJ64',
    name: 'iShares Core Euro Corporate Bond UCITS ETF',
    category: 'ETF',
    ter: 0.2,
  },
  {
    isin: 'IE00B53SZB19',
    name: 'iShares Nasdaq 100 UCITS ETF (Acc)',
    category: 'ETF',
    ter: 0.33,
  },
  {
    isin: 'IE00B579F325',
    name: 'Invesco Physical Gold ETC',
    category: 'ETF',
    ter: 0.12,
  },
  {
    isin: 'IE00B5BMR087',
    name: 'iShares Core S&P 500 UCITS ETF',
    category: 'ETF',
    ter: 0.07,
  },
  {
    isin: 'IE00B6R52259',
    name: 'iShares Core MSCI World UCITS ETF',
    category: 'ETF',
    ter: 0.2,
  },
  {
    isin: 'IE00BCBJG560',
    name: 'SPDR S&P 500 UCITS ETF',
    category: 'ETF',
    ter: 0.03,
  },
  {
    isin: 'IE00BDBRDM35',
    name: 'Vanguard Global Aggregate Bond UCITS ETF (EUR Hedged)',
    category: 'ETF',
    ter: 0.1,
  },
  {
    isin: 'IE00BF4RFH31',
    name: 'iShares MSCI World Small Cap UCITS ETF',
    category: 'ETF',
    ter: 0.35,
  },
  {
    isin: 'IE00BFMXXD54',
    name: 'Vanguard S&P 500 UCITS ETF (Acc)',
    category: 'ETF',
    ter: 0.07,
  },
  {
    isin: 'IE00BG370F43',
    name: 'Vanguard Global Aggregate Bond UCITS ETF (EUR Hedged Acc)',
    category: 'ETF',
    ter: 0.1,
  },
  {
    isin: 'IE00BJ0KDQ92',
    name: 'Xtrackers MSCI World UCITS ETF',
    category: 'ETF',
    ter: 0.19,
  },
  {
    isin: 'IE00BK5BQT80',
    name: 'Vanguard FTSE All-World UCITS ETF',
    category: 'ETF',
    ter: 0.14,
  },
  {
    isin: 'IE00BK5BQV03',
    name: 'Vanguard FTSE Developed World UCITS ETF (Acc)',
    category: 'ETF',
    ter: 0.12,
  },
  {
    isin: 'IE00BK5BR733',
    name: 'Vanguard FTSE Emerging Markets UCITS ETF (Acc)',
    category: 'ETF',
    ter: 0.22,
  },
  {
    isin: 'IE00BKM4GZ66',
    name: 'iShares Core MSCI Emerging Markets IMI UCITS ETF',
    category: 'ETF',
    ter: 0.18,
  },
  {
    isin: 'IE00BMC38736',
    name: 'VanEck Semiconductor UCITS ETF',
    category: 'ETF',
    ter: 0.35,
  },
  {
    isin: 'IE00BMVB5K07',
    name: 'Vanguard LifeStrategy 20% Equity UCITS ETF (Acc)',
    category: 'ETF',
    ter: 0.25,
  },
  {
    isin: 'IE00BMVB5M21',
    name: 'Vanguard LifeStrategy 40% Equity UCITS ETF (Acc)',
    category: 'ETF',
    ter: 0.25,
  },
  {
    isin: 'IE00BMVB5P51',
    name: 'Vanguard LifeStrategy 60% Equity UCITS ETF (Acc)',
    category: 'ETF',
    ter: 0.25,
  },
  {
    isin: 'IE00BMVB5R75',
    name: 'Vanguard LifeStrategy 80% Equity UCITS ETF (Acc)',
    category: 'ETF',
    ter: 0.25,
  },
  {
    isin: 'IE00BQRQXQ92',
    name: 'VanEck Rare Earth and Strategic Metals UCITS ETF',
    category: 'ETF',
    ter: 0.59,
  },
  {
    isin: 'JE00BN2CJ301',
    name: 'WisdomTree Core Physical Gold',
    category: 'ETF',
    ter: 0.12,
  },
  {
    isin: 'LU0290355717',
    name: 'Xtrackers II Eurozone Government Bond UCITS ETF',
    category: 'ETF',
    ter: 0.15,
  },
  {
    isin: 'LU0290358497',
    name: 'Xtrackers II EUR Overnight Rate Swap UCITS ETF (XEON)',
    category: 'Liquidità',
    ter: 0.1,
  },
  {
    isin: 'LU0908500753',
    name: 'Amundi MSCI World UCITS ETF',
    category: 'ETF',
    ter: 0.38,
  },
  {
    isin: 'LU1190417599',
    name: 'Amundi EUR Overnight Return UCITS ETF (SMART)',
    category: 'Liquidità',
    ter: 0.05,
  },
  {
    isin: 'LU1437024729',
    name: 'Amundi Core Global Aggregate Bond UCITS ETF',
    category: 'ETF',
    ter: 0.1,
  },
  {
    isin: 'LU1681043599',
    name: 'Amundi MSCI World UCITS ETF (CW8)',
    category: 'ETF',
    ter: 0.38,
  },
  {
    isin: 'LU1737652583',
    name: 'Amundi MSCI Emerging Markets UCITS ETF',
    category: 'ETF',
    ter: 0.55,
  },
  {
    isin: 'LU1781541179',
    name: 'Amundi Core MSCI World UCITS ETF (LCWD)',
    category: 'ETF',
    ter: 0.12,
  },
];

const ETF_BY_ISIN = new Map<string, EtfDatabaseEntry>(
  ETF_DATABASE.map((entry) => [entry.isin.toUpperCase(), entry])
);

export function lookupEtf(
  isin: string
): { name: string; category: EtfCategory; ter?: number } | null {
  const normalized = isin.trim().toUpperCase();
  if (!normalized) return null;
  const entry = ETF_BY_ISIN.get(normalized);
  if (!entry) return null;
  return {
    name: entry.name,
    category: entry.category,
    ...(entry.ter !== undefined ? { ter: entry.ter } : {}),
  };
}
