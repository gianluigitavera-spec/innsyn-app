// Protocolli di misura: cosa si rileva, da quale vista, su quale fotogramma.
// La misura senza il fotogramma definito non vuol dire niente: per questo
// ogni voce dice ESATTAMENTE dove fermare il video.
//
// riferimento: valore o intervallo indicativo.
// fonte: 'letteratura' quando viene da studi controllati,
//        'campo' quando è pratica di allenamento diffusa ma non verificata.
// Serve per non confondere un numero misurato con uno tramandato.

export const VISTE = [
  { id: 'lat_aereo', nome: 'Laterale aereo', breve: 'Lat. aereo' },
  { id: 'lat_sub', nome: 'Laterale subacquea', breve: 'Lat. sub' },
  { id: 'front_sub', nome: 'Frontale subacquea', breve: 'Front. sub' }
]

// tipo: 'angolo3' (vertice + due estremi) | 'orizzontale' (due punti sull'orizzontale)
//       | 'distanza' (due punti, richiede calibrazione)
const P = {
  sl: {
    lat_sub: [
      a('gomito_presa', 'Gomito in presa', 'spalla · gomito · polso',
        'Fotogramma in cui l\'avambraccio è verticale', '90–120°', 'campo'),
      a('braccio_tronco', 'Braccio–tronco all\'inizio della trazione', 'anca · spalla · gomito',
        'Primo fotogramma in cui la mano preme indietro', null, null),
      a('gomito_meta', 'Gomito a metà trazione', 'spalla · gomito · polso',
        'Mano sotto la spalla', null, null),
      a('ginocchio_battuta', 'Ginocchio nella battuta', 'anca · ginocchio · caviglia',
        'Massima flessione della gambata discendente', null, null),
      o('assetto', 'Assetto del tronco', 'spalla → anca',
        'Fotogramma con il corpo disteso, fra due bracciate', null, null)
    ],
    front_sub: [
      o('rollio_spalle', 'Rollio delle spalle', 'spalla dx → spalla sx',
        'Massima rotazione verso un lato',
        '~50° per lato (97–111° sommando i due lati)', 'letteratura'),
      d('larghezza_entrata', 'Larghezza di entrata della mano', 'asse del corpo → mano',
        'Fotogramma dell\'ingresso in acqua', null, null),
      d('deviazione', 'Deviazione laterale della mano', 'punto più esterno → asse',
        'Punto più laterale della traiettoria', null, null)
    ],
    lat_aereo: [
      o('assetto_aereo', 'Assetto spalla–anca', 'spalla → anca',
        'Corpo disteso, testa in acqua', null, null),
      a('entrata_avambraccio', 'Angolo di entrata dell\'avambraccio', 'gomito · polso · orizzontale',
        'Contatto della mano con l\'acqua', null, null),
      a('testa_respiro', 'Rotazione della testa in respirazione', 'sterno · collo · mento',
        'Massima apertura in respirazione', null, null)
    ]
  },

  do: {
    lat_sub: [
      a('gomito_presa', 'Gomito in presa', 'spalla · gomito · polso',
        'Avambraccio verticale', 'più chiuso dello stile libero', 'campo'),
      d('profondita_presa', 'Profondità della presa', 'superficie → mano',
        'Punto più profondo della mano', null, null),
      a('ginocchio_battuta', 'Ginocchio nella battuta', 'anca · ginocchio · caviglia',
        'Massima flessione della gambata ascendente', null, null)
    ],
    front_sub: [
      o('rollio_spalle', 'Rollio delle spalle', 'spalla dx → spalla sx',
        'Massima rotazione verso un lato', null, null),
      d('larghezza_entrata', 'Larghezza di entrata', 'asse → mano',
        'Ingresso della mano (mignolo per primo)', null, null),
      o('allineamento_anche', 'Allineamento delle anche', 'anca dx → anca sx',
        'Stesso fotogramma del rollio massimo', null, null)
    ],
    lat_aereo: [
      o('assetto_aereo', 'Assetto spalla–anca', 'spalla → anca',
        'Corpo disteso', null, null),
      a('testa', 'Posizione della testa', 'sterno · collo · mento',
        'Fotogramma qualsiasi in nuotata stabile', null, null)
    ]
  },

  ra: {
    lat_sub: [
      a('ginocchio_richiamo', 'Ginocchio nel richiamo', 'anca · ginocchio · caviglia',
        'Massima flessione, gomito appena disteso',
        '~123° negli élite, ~129° negli amatori: gli élite piegano MENO', 'letteratura'),
      a('anca_richiamo', 'Anca nel richiamo', 'spalla · anca · ginocchio',
        'Stesso fotogramma del ginocchio',
        '~44° negli élite, ~34° negli amatori: gli élite piegano DI PIÙ', 'letteratura'),
      a('gomito_trazione', 'Gomito nella trazione', 'spalla · gomito · polso',
        'Massima apertura della trazione', null, null),
      o('assetto_scivolamento', 'Assetto nello scivolamento', 'spalla → anca',
        'Fase di massima distensione', null, null)
    ],
    front_sub: [
      o('abduzione_anca', 'Abduzione dell\'anca', 'coscia dx → coscia sx',
        'Inizio della spinta delle gambe',
        '~36° negli élite, ~45° negli amatori; sotto i 37° cresce il rischio al ginocchio',
        'letteratura'),
      d('apertura_ginocchia', 'Apertura delle ginocchia', 'ginocchio dx → ginocchio sx',
        'Massima apertura', null, null),
      d('apertura_piedi', 'Apertura dei piedi', 'piede dx → piede sx',
        'Massima eversione prima della spinta', null, null),
      d('apertura_braccia', 'Apertura delle braccia', 'mano dx → mano sx',
        'Massima apertura della trazione', null, null)
    ],
    lat_aereo: [
      o('tronco_risalita', 'Tronco all\'orizzontale nella risalita', 'spalla → anca',
        'Punto più alto delle spalle', 'più è alto, più freni', 'campo'),
      d('altezza_spalle', 'Altezza delle spalle sull\'acqua', 'linea d\'acqua → spalla',
        'Punto più alto', null, null),
      o('proiezione', 'Angolo di proiezione in avanti', 'spalla → mano',
        'Massima distensione delle braccia', null, null)
    ]
  },

  df: {
    lat_sub: [
      d('ampiezza_ondulazione', 'Ampiezza dell\'ondulazione', 'piede in alto → piede in basso',
        'Due fotogrammi opposti del ciclo di gambe',
        '~0,45 m negli élite a 1,8 m/s; ~0,60 m nei sedicenni a ~1,3 m/s. Cala al crescere della velocità',
        'letteratura'),
      a('ginocchio_gambata', 'Ginocchio nella gambata', 'anca · ginocchio · caviglia',
        'Massima flessione discendente',
        'l\'escursione massima di flessione-estensione è il predittore più forte della velocità subacquea',
        'letteratura'),
      a('anca', 'Anca in flesso-estensione', 'spalla · anca · ginocchio',
        'Massima flessione', null, null),
      a('gomito_presa', 'Gomito in presa', 'spalla · gomito · polso',
        'Avambraccio verticale', null, null)
    ],
    front_sub: [
      d('larghezza_entrata', 'Larghezza di entrata delle mani', 'mano dx → mano sx',
        'Ingresso in acqua', null, null),
      o('rollio_residuo', 'Rollio residuo', 'spalla dx → spalla sx',
        'Metà trazione', 'dovrebbe essere vicino a zero', 'campo')
    ],
    lat_aereo: [
      o('tronco_entrata', 'Tronco all\'entrata', 'spalla → anca',
        'Ingresso delle mani in acqua', null, null),
      d('altezza_risalita', 'Altezza della risalita in respirazione',
        'linea d\'acqua → mento', 'Punto più alto della testa', null, null)
    ]
  }
}

// Protocollo comune a partenza, virata e subacquea, valido per tutti gli stili.
const SUBACQUEA = [
  a('streamline', 'Streamline braccia–tronco', 'mano · spalla · anca',
    'Fase di scivolamento dopo la spinta', 'vicino a 180°', 'campo'),
  d('ampiezza_ondulazione', 'Ampiezza dell\'ondulazione', 'piede in alto → piede in basso',
    'Due fotogrammi opposti del ciclo', null, null),
  a('ginocchio_gambata', 'Ginocchio nella gambata', 'anca · ginocchio · caviglia',
    'Massima flessione discendente', null, null),
  o('risalita', 'Angolo di risalita', 'anca → spalla',
    'Ultimo ciclo prima della rottura', null, null)
]

export function protocollo(stile, vista) {
  const perStile = P[stile] || P.sl
  return perStile[vista] || []
}

export function protocolloSubacquea() {
  return SUBACQUEA
}

export function etichettaVista(id) {
  const v = VISTE.find(x => x.id === id)
  return v ? v.nome : id
}

function a(id, nome, punti, fotogramma, riferimento, fonte) {
  return { id, nome, punti, fotogramma, riferimento, fonte, tipo: 'angolo3', unita: '°' }
}
function o(id, nome, punti, fotogramma, riferimento, fonte) {
  return { id, nome, punti, fotogramma, riferimento, fonte, tipo: 'orizzontale', unita: '°' }
}
function d(id, nome, punti, fotogramma, riferimento, fonte) {
  return { id, nome, punti, fotogramma, riferimento, fonte, tipo: 'distanza', unita: 'm' }
}
