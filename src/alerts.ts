import {
  calculateTargetDrifts,
  DEFAULT_SOGLIA_SCOSTAMENTO,
  sanitizeSogliaScostamento,
  type TargetAllocationItem,
} from './rebalancing';

export type AlertType = 'warning' | 'critical' | 'ok';

export interface PortfolioAlert {
  id: string;
  type: AlertType;
  title: string;
  description: string;
  action: string;
}

export interface AlertRowInput {
  id: string;
  nome: string;
  isin: string;
  categoria: string;
  valoreAttuale: number;
  costoAnnuoPct: number;
}

export interface AlertPortfolioInput {
  id: string;
  name: string;
  type: string;
  createdAt?: string;
  rendimentoPortafoglioPct: number;
  rows: AlertRowInput[];
  targetAllocation?: TargetAllocationItem[];
  sogliaScostamento?: number;
}

export interface AlertRuleInfo {
  id: string;
  title: string;
  threshold: string;
  description: string;
}

export const ALERT_RULES_INFO: AlertRuleInfo[] = [
  {
    id: 'cost-high',
    title: 'Costo alto (TER)',
    threshold: '> 1,0%',
    description:
      'Segnala quando il TER medio ponderato del portafoglio supera l’1,0% annuo rispetto a un portafoglio ETF (~0,15%).',
  },
  {
    id: 'concentration',
    title: 'Concentrazione eccessiva',
    threshold: '> 40%',
    description:
      'Segnala quando una singola posizione supera il 40% del valore complessivo del portafoglio.',
  },
  {
    id: 'below-benchmark',
    title: 'Rendimento sotto benchmark',
    threshold: '< 5,0%',
    description:
      'Segnala quando il rendimento annuo stimato inserito è inferiore al 5% rispetto alla media dei bilanciati globali (~6,5%).',
  },
  {
    id: 'category-imbalance',
    title: 'Categoria sbilanciata',
    threshold: '> 80%',
    description:
      'Segnala quando una singola categoria (es. Azioni, Obbligazioni, Fondi) pesa oltre l’80% del portafoglio.',
  },
  {
    id: 'idle-cash',
    title: 'Liquidità ferma',
    threshold: '> 15%',
    description:
      'Segnala quando la quota in categoria Liquidità supera il 15% del valore totale del portafoglio.',
  },
  {
    id: 'pac-de-risking',
    title: 'Riduzione rischio PAC',
    threshold: '> 15 anni',
    description:
      'Per i portafogli di tipo PAC con più di 15 anni dalla creazione, ricorda di valutare il progressivo spostamento dei nuovi acquisti su obbligazioni.',
  },
  {
    id: 'target-drift',
    title: 'Scostamento dal target',
    threshold: '> 5 p.p.',
    description:
      'Se hai impostato i target di allocazione, segnala quando una posizione o categoria si discosta dal target oltre la soglia scelta (default 5 punti percentuali).',
  },
];

const formatItNumber = (value: number, decimals = 2): string =>
  value.toLocaleString('it-IT', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });

const formatItEuro = (value: number): string =>
  `${value.toLocaleString('it-IT', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })} €`;

const ETF_BENCHMARK_TER_PCT = 0.15;

export function calculateAlerts(
  portafoglio: AlertPortfolioInput
): PortfolioAlert[] {
  const alerts: PortfolioAlert[] = [];

  let valoreTotale = 0;
  let weightedTerSum = 0;
  const categoryTotals = new Map<string, number>();

  for (const row of portafoglio.rows) {
    const val = Number.isFinite(row.valoreAttuale)
      ? Math.max(0, row.valoreAttuale)
      : 0;
    const ter = Number.isFinite(row.costoAnnuoPct)
      ? Math.max(0, row.costoAnnuoPct)
      : 0;

    valoreTotale += val;
    weightedTerSum += ter * val;

    const cat = row.categoria || 'Altro';
    categoryTotals.set(cat, (categoryTotals.get(cat) ?? 0) + val);
  }

  if (valoreTotale > 0) {
    // 1. ALERT COSTO ALTO (TER medio ponderato > 1,0%)
    const terMedioPonderato = weightedTerSum / valoreTotale;
    if (terMedioPonderato > 1.0) {
      const diffEuro =
        ((terMedioPonderato - ETF_BENCHMARK_TER_PCT) / 100) * valoreTotale;
      alerts.push({
        id: `${portafoglio.id}-cost-high`,
        type: 'warning',
        title: 'Costi annui elevati',
        description: `Stai pagando ${formatItNumber(terMedioPonderato, 2)}% di costi. Un portafoglio di ETF costerebbe ~0,15%. Differenza: ${formatItEuro(diffEuro)}/anno.`,
        action:
          'Confronta i fondi più costosi con ETF equivalenti nella vista Confronto SGR e verifica se esistono alternative a costo più contenuto.',
      });
    }

    // 2. ALERT CONCENTRAZIONE (singola posizione > 40% del valore totale)
    for (const row of portafoglio.rows) {
      const val = Number.isFinite(row.valoreAttuale)
        ? Math.max(0, row.valoreAttuale)
        : 0;
      const weightPct = (val / valoreTotale) * 100;
      if (weightPct > 40) {
        const displayName =
          row.nome.trim() || row.isin.trim() || 'Strumento senza nome';
        alerts.push({
          id: `${portafoglio.id}-concentration-${row.id}`,
          type: 'warning',
          title: 'Concentrazione su un solo strumento',
          description: `${displayName} pesa il ${formatItNumber(weightPct, 1)}% del portafoglio. Troppo concentrato su un solo strumento.`,
          action:
            'Valuta di diversificare gradualmente il capitale su più strumenti o aree geografiche per ridurre il rischio specifico.',
        });
      }
    }

    // 3. ALERT SOTTO BENCHMARK (rendimento annuo stimato < 5%)
    if (
      Number.isFinite(portafoglio.rendimentoPortafoglioPct) &&
      portafoglio.rendimentoPortafoglioPct < 5
    ) {
      alerts.push({
        id: `${portafoglio.id}-below-benchmark`,
        type: 'warning',
        title: 'Rendimento stimato sotto benchmark',
        description: `Il rendimento stimato (${formatItNumber(portafoglio.rendimentoPortafoglioPct, 2)}%) è sotto la media dei bilanciati globali (~6,5%).`,
        action:
          'Verifica nelle viste Confronto e Confronto SGR se il rendimento atteso e i costi sono coerenti con il tuo profilo di rischio.',
      });
    }

    // 4. ALERT CATEGORIA SBILANCIATA (una categoria > 80% del valore totale)
    for (const [categoria, catVal] of categoryTotals.entries()) {
      const catPct = (catVal / valoreTotale) * 100;
      if (catPct > 80) {
        alerts.push({
          id: `${portafoglio.id}-category-${categoria}`,
          type: 'warning',
          title: `Categoria sbilanciata (${categoria})`,
          description: `Hai l'${formatItNumber(catPct, 1)}% in ${categoria}. Coerente con il tuo orizzonte?`,
          action:
            'Controlla nella vista Allocazione se questa composizione rispecchia il tuo orizzonte temporale e la tua tolleranza alle oscillazioni.',
        });
      }
    }

    // 5. ALERT LIQUIDITÀ FERMA (Liquidità > 15% del valore totale)
    const cashVal = categoryTotals.get('Liquidità') ?? 0;
    const cashPct = (cashVal / valoreTotale) * 100;
    if (cashPct > 15) {
      alerts.push({
        id: `${portafoglio.id}-idle-cash`,
        type: 'warning',
        title: 'Liquidità ferma elevata',
        description: `Hai il ${formatItNumber(cashPct, 1)}% in liquidità. Quei soldi non rendono.`,
        action:
          'Valuta se questa quota serve come riserva di emergenza oppure se investire gradualmente la parte eccedente.',
      });
    }
  }

  // 6. ALERT TEMPORALI (PAC con età > 15 anni da createdAt)
  if (portafoglio.type === 'pac' && portafoglio.createdAt) {
    const createdMs = Date.parse(portafoglio.createdAt);
    if (Number.isFinite(createdMs)) {
      const ageYears = (Date.now() - createdMs) / (365.25 * 86_400_000);
      if (ageYears > 15) {
        const yearNumber = Math.floor(ageYears);
        alerts.push({
          id: `${portafoglio.id}-pac-derisk`,
          type: 'ok',
          title: 'Fase di riduzione del rischio (PAC)',
          description: `Anno ${yearNumber}: inizia la fase di riduzione del rischio. I nuovi acquisti vanno su obbligazioni.`,
          action:
            'Indirizza progressivamente i nuovi versamenti verso obbligazioni o strumenti a minore volatilità per consolidare il capitale.',
        });
      }
    }
  }

  // 7. ALERT SCOSTAMENTO DAL TARGET (se targetAllocation è impostato)
  if (
    valoreTotale > 0 &&
    Array.isArray(portafoglio.targetAllocation) &&
    portafoglio.targetAllocation.length > 0
  ) {
    const soglia = sanitizeSogliaScostamento(
      portafoglio.sogliaScostamento ?? DEFAULT_SOGLIA_SCOSTAMENTO
    );
    const { items: driftItems } = calculateTargetDrifts(
      portafoglio.rows,
      portafoglio.targetAllocation
    );

    for (const item of driftItems) {
      const absDiff = Math.abs(item.scostamentoPct);
      if (absDiff > soglia) {
        const pesoStr = formatItNumber(item.pesoAttualePct, 1);
        const targetStr = formatItNumber(item.targetPercent, 1);
        const diffStr = formatItNumber(absDiff, 1);

        if (item.scostamentoPct > 0) {
          alerts.push({
            id: `${portafoglio.id}-target-drift-over-${item.key}`,
            type: 'warning',
            title: `Sopra target: ${item.label}`,
            description: `${item.label} è al ${pesoStr}%, target ${targetStr}%. Sopra di ${diffStr} punti. Metti in pausa i suoi acquisti.`,
            action:
              'Metti in pausa i nuovi acquisti su questa voce e usa il calcolatore "Come distribuire i nuovi acquisti" per riequilibrare il portafoglio.',
          });
        } else {
          alerts.push({
            id: `${portafoglio.id}-target-drift-under-${item.key}`,
            type: 'warning',
            title: `Sotto target: ${item.label}`,
            description: `${item.label} è al ${pesoStr}%, target ${targetStr}%. Sotto di ${diffStr} punti. Aumenta i suoi acquisti.`,
            action:
              'Indirizza una quota maggiore dei prossimi acquisti verso questa voce usando il calcolatore "Come distribuire i nuovi acquisti".',
          });
        }
      }
    }
  }

  return alerts;
}
