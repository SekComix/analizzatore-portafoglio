export interface GlossaryItem {
  id: string;
  term: string;
  fullName: string;
  definition: string;
  example: string;
}

export interface ImparaCardSection {
  heading?: string;
  paragraphs?: string[];
  bullets?: string[];
  callout?: string;
}

export interface ImparaCard {
  id: string;
  title: string;
  teaser: string;
  readTime: string;
  iconKey: 'globe' | 'percent' | 'shield' | 'file' | 'scale';
  sections: ImparaCardSection[];
}

export interface RiskQuizOption {
  label: string;
  score: number;
}

export interface RiskQuizQuestion {
  id: number;
  question: string;
  options: RiskQuizOption[];
}

export interface RiskProfileResult {
  id: 'conservativo' | 'bilanciato' | 'aggressivo';
  label: string;
  description: string;
  allocationHint: string;
}

export const GLOSSARY_ITEMS: GlossaryItem[] = [
  {
    id: 'ter',
    term: 'TER',
    fullName: 'Total Expense Ratio',
    definition:
      'Total Expense Ratio: il costo annuo del fondo, in percentuale. Più è basso, meglio è.',
    example:
      'Su 50.000 €, un ETF con TER 0,20% costa circa 100 € all’anno; un fondo attivo all’1,80% ne costa 900 € ogni anno, indipendentemente dal rendimento.',
  },
  {
    id: 'pmc',
    term: 'PMC',
    fullName: 'Prezzo Medio di Carico',
    definition:
      'Prezzo Medio di Carico: quanto hai pagato in media ogni quota.',
    example:
      'Se compri 10 quote a 100 € e poi 10 quote a 120 €, il tuo PMC è 110 €: è il riferimento usato per calcolare il tuo guadagno o la tua perdita.',
  },
  {
    id: 'isin',
    term: 'ISIN',
    fullName: 'International Securities Identification Number',
    definition:
      'Codice di 12 caratteri che identifica lo strumento finanziario.',
    example:
      'Ad esempio IE00BK5BQT80 identifica univocamente l’ETF Vanguard FTSE All-World (VWCE) su qualsiasi banca o intermediario.',
  },
  {
    id: 'pl',
    term: 'P/L',
    fullName: 'Profit & Loss (Plusvalenza / Minusvalenza)',
    definition:
      'Profitto o Perdita: quanto stai guadagnando o perdendo rispetto a quanto hai pagato.',
    example:
      'Se hai investito 10.000 € e oggi il valore attuale è 11.200 €, il tuo P/L è +1.200 € (+12%). Finché non vendi, è un P/L potenziale.',
  },
  {
    id: 'benchmark',
    term: 'Benchmark',
    fullName: 'Indice di riferimento',
    definition:
      'Il termine di paragone. Di solito un ETF globale semplice.',
    example:
      'Confrontare il tuo portafoglio con un benchmark ti fa capire se la complessità o i costi extra che stai sostenendo stanno realmente creando valore.',
  },
  {
    id: 'allocazione',
    term: 'Allocazione',
    fullName: 'Asset Allocation',
    definition:
      'Come è distribuito il tuo denaro tra le categorie.',
    example:
      'Un portafoglio 60% Azioni / 35% Obbligazioni / 5% Liquidità ha un profilo di rischio molto diverso da un portafoglio 90% Azioni.',
  },
  {
    id: 'pac',
    term: 'PAC',
    fullName: 'Piano di Accumulo Capitale',
    definition:
      'Piano di Accumulo Capitale: investi una somma fissa ogni mese.',
    example:
      'Versare 500 € ogni mese ti permette di acquistare più quote quando i prezzi scendono e meno quando salgono, riducendo l’impatto del tempismo.',
  },
  {
    id: 'ribilanciamento',
    term: 'Ribilanciamento',
    fullName: 'Ribilanciamento del portafoglio',
    definition:
      'Riportare il portafoglio alle percentuali target, senza vendere (solo con nuovi acquisti).',
    example:
      'Se l’azionario è salito molto superando il target, indirizzi i nuovi versamenti mensili sulle componenti rimaste indietro, evitando tasse sulle vendite.',
  },
  {
    id: 'drawdown',
    term: 'Drawdown',
    fullName: 'Massima perdita da picco a minimo',
    definition:
      'La perdita massima da un picco a un minimo. Misura il rischio.',
    example:
      'Se un portafoglio passa da 100.000 € a 80.000 € prima di risalire, ha subito un drawdown del -20%. Conoscerlo aiuta a non farsi sorprendere.',
  },
  {
    id: 'volatilita',
    term: 'Volatilità',
    fullName: 'Oscillazione dei prezzi nel tempo',
    definition:
      'Quanto oscilla il prezzo. Più è alta, più il rischio è alto.',
    example:
      'Un ETF azionario globale può oscillare del ±15% in un anno, mentre un ETF obbligazionario a breve termine si muove in genere di pochi punti percentuali.',
  },
];

export const IMPARA_CARDS: ImparaCard[] = [
  {
    id: 'vwce-mercato',
    title: 'Perché VWCE non batte il mercato? Perché È il mercato.',
    teaser:
      'La differenza tra gestione attiva e gestione passiva e perché replicare un indice globale spesso vince nel lungo periodo.',
    readTime: '5 min',
    iconKey: 'globe',
    sections: [
      {
        heading: 'Gestione attiva vs gestione passiva',
        paragraphs: [
          'Quando investi in un fondo a gestione attiva, paghi un team di gestori affinché selezioni i titoli migliori e cerchi di battere il mercato di riferimento. Per riuscirci, il gestore deve indovinare non solo quali aziende cresceranno di più, ma anche quando entrare e uscire, coprendo nel frattempo commissioni annue spesso comprese tra l’1,5% e il 2,5%.',
          'Un ETF passivo globale come VWCE (Vanguard FTSE All-World) fa l’esatto opposto: non tenta di prevedere il futuro, ma acquista migliaia di aziende di tutto il mondo in proporzione alla loro dimensione di mercato. Per questo non "batte" il mercato: ne cattura l’intero rendimento, al netto di un costo annuo minimo intorno allo 0,22%.',
        ],
      },
      {
        heading: 'Cosa dicono i dati storici',
        paragraphs: [
          'Gli studi indipendenti SPIVA (S&P Indices Versus Active), aggiornati ogni anno su Europa e Stati Uniti, mostrano un risultato costante: su orizzonti di 10–15 anni, oltre l’80–90% dei fondi azionari a gestione attiva rende meno del proprio indice di riferimento dopo i costi.',
          'Il motivo non è che i gestori siano incompetenti, ma aritmetico: l’insieme di tutti gli investitori costituisce il mercato stesso. Prima dei costi, il rendimento medio degli investitori attivi coincide con quello del mercato; dopo costi più alti, la media dei fondi attivi resta inevitabilmente indietro.',
        ],
        bullets: [
          'Diversificazione immediata su migliaia di titoli e decine di Paesi con un solo strumento.',
          'Nessun rischio di scegliere oggi il gestore che domani perderà terreno.',
          'Trasparenza totale: sai sempre cosa contiene l’ETF e quanto costa ogni anno.',
        ],
      },
      {
        callout:
          'In sintesi: accettare il rendimento del mercato a costi minimi significa collocarsi stabilmente nel 10–20% superiore degli investitori nel lungo termine, senza stress e senza dover rincorrere le mode del momento.',
      },
    ],
  },
  {
    id: 'costi-vs-rendimento',
    title: 'Perché i costi contano più del rendimento?',
    teaser:
      'I mercati non sono sotto il tuo controllo, i costi sì. Ecco l’impatto reale di 1,8% contro 0,2% su 20 anni.',
    readTime: '5 min',
    iconKey: 'percent',
    sections: [
      {
        heading: 'L’unica variabile certa del tuo investimento',
        paragraphs: [
          'Nessuno può sapere con certezza quanto renderanno le borse nei prossimi 12 mesi o nei prossimi 10 anni. C’è però una grandezza che conosci al centesimo fin dal primo giorno: il costo annuo (TER) degli strumenti che scegli.',
          'Una differenza di 1,6 punti percentuali all’anno può sembrare trascurabile su un foglio informativo, ma l’interesse composto agisce anche al contrario: ogni euro pagato in commissioni quest’anno non potrà generare rendimenti in tutti gli anni successivi.',
        ],
      },
      {
        heading: 'Esempio concreto: 1,8% vs 0,2% su 20 anni',
        paragraphs: [
          'Immagina due investitori che partono con 50.000 € e ottengono lo stesso identico rendimento lordo di mercato del 6,0% annuo per 20 anni:',
        ],
        bullets: [
          'Investitore A (ETF a basso costo, TER 0,2% → rendimento netto 5,8%): dopo 20 anni il capitale cresce fino a circa 154.400 €.',
          'Investitore B (fondo costoso, TER 1,8% → rendimento netto 4,2%): dopo 20 anni il capitale arriva a circa 113.800 €.',
          'Differenza finale: oltre 40.600 € lasciati sul tavolo in costi e mancati rendimenti composti, a parità di rischio assunto!',
        ],
      },
      {
        heading: 'Come usare i dati del tuo Analizzatore',
        paragraphs: [
          'Nella vista Riepilogo e nella sezione Confronto SGR puoi osservare subito il TER medio ponderato del tuo portafoglio e la stima del costo annuo in euro. Ridurre i costi strutturali senza cambiare livello di rischio è l’unico "rendimento gratuito" che esiste in finanza.',
        ],
        callout:
          'Regola pratica: prima di valutare le promesse di rendimento passato di un prodotto, guarda sempre il TER e gli eventuali costi di ingresso o di performance.',
      },
    ],
  },
  {
    id: 'mercato-crolla',
    title: 'Cosa fare quando il mercato crolla?',
    teaser:
      'Come gestire emotivamente un ribasso del -20% o -30% e perché continuare il PAC fa la differenza.',
    readTime: '5 min',
    iconKey: 'shield',
    sections: [
      {
        heading: 'I ribassi non sono un’anomalia, sono il prezzo del rendimento',
        paragraphs: [
          'Nel lungo periodo il mercato azionario cresce, ma non lo fa mai in linea retta. Correzioni del -10% avvengono quasi ogni anno e crolli del -20% o -30% si verificano più volte nell’arco di una vita da investitore (2008, 2020, 2022 ne sono esempi recenti).',
          'Il rendimento superiore delle azioni rispetto a un conto deposito esiste proprio perché gli investitori vengono compensati per la capacità di sopportare queste oscillazioni senza farsi prendere dal panico.',
        ],
      },
      {
        heading: 'L’errore più costoso: vendere sui minimi',
        paragraphs: [
          'Finché mantieni le tue quote di un ETF ben diversificato, una discesa del mercato è una perdita teorica. Se vendi durante il panico, trasformi quel calo temporaneo in una perdita definitiva e ti esponi al rischio di restare fuori dal mercato nei giorni migliori del rimbalzo.',
          'Storicamente, molti dei migliori rialzi giornalieri di borsa avvengono proprio a ridosso dei momenti di massima paura. Perdere anche solo i 10 giorni migliori in un decennio può dimezzare il rendimento complessivo.',
        ],
      },
      {
        heading: 'Il superpotere del PAC durante un crollo',
        paragraphs: [
          'Se stai accumulando capitale con un PAC mensile, un mercato in ribasso è paradossalmente una buona notizia per i tuoi acquisti futuri: con la stessa rata mensile compri più quote a prezzi scontati, abbassando il tuo Prezzo Medio di Carico (PMC).',
        ],
        bullets: [
          'Non guardare i prezzi ogni giorno durante le fasi di tensione.',
          'Verifica che il tuo fondo d’emergenza copra le spese impreviste così da non dover mai vendere per necessità.',
          'Mantieni invariata la rata del PAC e rispetta le percentuali target prefissate a mente fredda.',
        ],
        callout:
          'La disciplina nei mesi difficili vale molto di più di qualsiasi previsione nei mesi facili.',
      },
    ],
  },
  {
    id: 'leggere-kid',
    title: 'Come leggere un KID?',
    teaser:
      'I 4 punti essenziali del documento informativo chiave per valutare un ETF o un fondo in 2 minuti.',
    readTime: '5 min',
    iconKey: 'file',
    sections: [
      {
        heading: 'Cos’è il KID e perché è tuo alleato',
        paragraphs: [
          'Il KID (Key Information Document) è un documento standardizzato europeo di 2–3 pagine che ogni emittente è obbligato a fornire prima dell’acquisto di un fondo o di un ETF. È pensato per rendere confrontabili strumenti diversi usando le stesse regole.',
          'Non serve leggerlo come un trattato giuridico: basta concentrarsi su quattro sezioni chiave per avere subito il quadro completo.',
        ],
      },
      {
        heading: 'Le 4 sezioni da controllare sempre',
        paragraphs: [
          'Quando apri un KID, scorri rapidamente fino a individuare questi elementi:',
        ],
        bullets: [
          '1. Identità e politica d’investimento (pagina 1): verifica ISIN, indice replicato, valuta e se i dividendi sono ad accumulazione (reinvestiti automaticamente) o a distribuzione.',
          '2. Indicatore sintetico di rischio (scala da 1 a 7): indica quanto può oscillare il prezzo. Un ETF obbligazionario breve è spesso 2; un azionario globale è tipicamente 4 o 5.',
          '3. Tabella dei costi ("Quali sono i costi?"): guarda i "Costi di ingresso", i "Costi di uscita", le "Commissioni di gestione e altri costi amministrativi" (il TER) e i "Costi di transazione". Negli ETF efficienti ingresso e uscita sono 0% e i costi correnti stanno tra 0,07% e 0,30%.',
          '4. Scenari di performance: mostrano stime in caso di stress, scenario sfavorevole, moderato e favorevole su 1 anno e sul periodo raccomandato. Ricorda che sono simulazioni statistiche, non garanzie.',
        ],
      },
      {
        callout:
          'Consiglio pratico: se un fondo mostra costi di ingresso del 2–3%, commissioni di performance o costi correnti superiori all’1,5%, chiediti sempre se esiste un ETF sullo stesso mercato con costi dieci volte inferiori.',
      },
    ],
  },
  {
    id: 'regola-5-punti',
    title: 'Ribilanciamento: la regola dei 5 punti',
    teaser:
      'Come mantenere in ordine il profilo di rischio del tuo PAC senza vendere quote e senza pagare tasse inutili.',
    readTime: '5 min',
    iconKey: 'scale',
    sections: [
      {
        heading: 'Perché il portafoglio si sbilancia nel tempo',
        paragraphs: [
          'Supponiamo di aver impostato un’allocazione target del 70% Azionario e 30% Obbligazionario. Se l’azionario corre molto durante l’anno, il suo peso può salire al 77% mentre l’obbligazionario scende al 23%.',
          'Senza accorgertene, il tuo portafoglio è diventato più rischioso di quanto avevi deciso. Al contrario, dopo un forte ribasso azionario, rischi di essere troppo difensivo proprio quando i prezzi sono diventati più convenienti.',
        ],
      },
      {
        heading: 'La soglia dei ±5 punti percentuali',
        paragraphs: [
          'Ribilanciare ogni settimana sarebbe inefficiente; non farlo mai lascerebbe il rischio fuori controllo. La "regola dei 5 punti" offre un equilibrio semplice: intervieni solo quando una componente si discosta dal proprio target di oltre ±5 punti percentuali (ad esempio 75% invece di 70%).',
          'In questo modo eviti movimenti inutili dovuti al normale rumore di mercato, ma intervieni puntualmente quando lo scostamento diventa significativo.',
        ],
      },
      {
        heading: 'Ribilanciare solo con i nuovi acquisti del PAC',
        paragraphs: [
          'In fase di accumulo hai un grande vantaggio fiscale: invece di vendere lo strumento salito di più (pagando il 26% o 12,5% di tasse sulle plusvalenze), metti temporaneamente in pausa gli acquisti su quella voce e indirizzi la rata mensile sugli strumenti sottopesati.',
        ],
        bullets: [
          'Zero vendite forzate e zero tasse anticipate sulle plusvalenze.',
          'Compri automaticamente di più ciò che è rimasto indietro (principio del "compra basso").',
          'Nella vista Avvisi il calcolatore "Come distribuire i nuovi acquisti" applica esattamente questa regola al tuo versamento mensile, gestendo anche le quote intere e la liquidità residua.',
        ],
        callout:
          'Imposta il tuo target nella sezione Avvisi e lascia che la regola dei 5 punti trasformi il ribilanciamento in un gesto semplice e meccanico.',
      },
    ],
  },
];

export const RISK_QUIZ_QUESTIONS: RiskQuizQuestion[] = [
  {
    id: 1,
    question: 'Se il tuo portafoglio perdesse il 20% in un mese, cosa faresti?',
    options: [
      { label: 'Venderei tutto', score: 1 },
      { label: 'Non farei nulla', score: 2 },
      { label: 'Comprerei di più', score: 3 },
    ],
  },
  {
    id: 2,
    question: 'Qual è il tuo orizzonte temporale?',
    options: [
      { label: 'Meno di 2 anni', score: 1 },
      { label: '2-5 anni', score: 2 },
      { label: 'Più di 5 anni', score: 3 },
    ],
  },
  {
    id: 3,
    question: 'Quanta perdita massima puoi sopportare?',
    options: [
      { label: '5%', score: 1 },
      { label: '15%', score: 2 },
      { label: '30%+', score: 3 },
    ],
  },
  {
    id: 4,
    question:
      'Preferisci un rendimento certo del 3% o uno possibile del 7% con rischio?',
    options: [
      { label: 'Certo', score: 1 },
      { label: 'Possibile', score: 3 },
    ],
  },
  {
    id: 5,
    question: 'Quanto conosci gli investimenti?',
    options: [
      { label: 'Poco', score: 1 },
      { label: 'Abbastanza', score: 2 },
      { label: 'Molto', score: 3 },
    ],
  },
];

export function evaluateRiskProfile(totalScore: number): RiskProfileResult {
  if (totalScore <= 8) {
    return {
      id: 'conservativo',
      label: 'Conservativo',
      description:
        'Privilegi la protezione del capitale e la stabilità rispetto alla ricerca di rendimenti elevati. Oscillazioni marcate potrebbero metterti a disagio e spingerti a vendere nel momento sbagliato.',
      allocationHint:
        'Un’impostazione prudente predilige strumenti a bassa volatilità (obbligazioni governative a breve/media scadenza, liquidità) con una quota azionaria contenuta.',
    };
  }
  if (totalScore <= 12) {
    return {
      id: 'bilanciato',
      label: 'Bilanciato',
      description:
        'Cerchi un equilibrio tra crescita del capitale nel medio-lungo periodo e controllo delle oscillazioni. Accetti fasi di ribasso temporanee purché contenute e coerenti con il tuo piano.',
      allocationHint:
        'Un portafoglio diversificato tra azionario globale e obbligazionario consente di partecipare alla crescita dei mercati mantenendo drawdown più gestibili.',
    };
  }
  return {
    id: 'aggressivo',
    label: 'Aggressivo',
    description:
      'Hai un orizzonte temporale lungo, una solida tolleranza alla volatilità e riesci a mantenere la disciplina durante i crolli di mercato, vedendoli anche come opportunità di acquisto.',
    allocationHint:
      'Una prevalenza di azionario globale diversificato a basso costo, supportata da un fondo d’emergenza separato, massimizza il potenziale di crescita nel lungo termine.',
  };
}
