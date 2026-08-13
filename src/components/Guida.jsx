import { useState } from 'react'

const PASSI = [
  {
    titolo: 'Prima di tutto: il taglio',
    testo: [
      'Apri il video e portati sullo start della gara — lo sparo, il fischio, il primo movimento. Premi ⇤ inizio (o il tasto [ ).',
      'Quel punto diventa lo zero: tutti i tempi si contano da lì, non dall\'inizio del file. Se salti questo passaggio e il video parte tre secondi prima, tutto il referto è sbagliato di tre secondi.',
      'fine ⇥ (o ] ) chiude il pezzo utile.'
    ]
  },
  {
    titolo: 'In alto: stile e ripresa',
    testo: [
      'I due selettori in alto comandano tutto il resto.',
      'Lo stile e la distanza generano la sequenza dei passaggi da timbrare: per il 100 in vasca lunga sono 15, 25, 35, 45, muro, e così per la seconda vasca.',
      'La ripresa — laterale aereo, laterale subacquea, frontale subacquea — decide quali angoli ha senso misurare. Non è un dettaglio: dalla vista frontale leggi la simmetria, da quella laterale la presa. Sono cose diverse.'
    ]
  },
  {
    titolo: 'Segni: la gara',
    testo: [
      'Metti la velocità a 0,5×, guarda il video e batti la barra spaziatrice a ogni passaggio, senza fermarti. Il pannello a destra ti dice sempre qual è il prossimo segno.',
      'Seconda passata: clicca un segno nella lista per tornarci sopra, poi shift + ← → per spostarlo di un fotogramma. Rifinisci solo i muri e le rotture.',
      'B conta una bracciata, R timbra la prossima rottura. La frequenza si misura su tre cicli: "batti" all\'inizio di un ciclo, "chiudi" quando ne sono passati tre.'
    ]
  },
  {
    titolo: 'Tecnica: gli angoli',
    testo: [
      'Fermati sul fotogramma buono. In alto a destra sul video compare la barra: Angolo, Inclinazione, Distanza, Freccia, Calibra.',
      'Clicca lo strumento e poi clicca i punti sull\'immagine: tre per un angolo, con il vertice per secondo.',
      'A destra c\'è il protocollo per lo stile e la ripresa che hai scelto. Ogni voce dice quali punti cliccare e — la cosa che conta di più — su quale fotogramma fermarti. Un angolo del gomito senza l\'istante definito non è confrontabile con niente, nemmeno con te stesso.',
      'Calibrazione: clicca i due galleggianti della corsia e dichiara 2,5 m. Da lì le distanze escono in metri.'
    ]
  },
  {
    titolo: 'Traccia: l\'angolo nel tempo e il percorso',
    testo: [
      'Un angolo su un fotogramma è un numero. Lungo un ciclo è un segnale: massimo, minimo, escursione, e quando succedono.',
      'Clicca i punti, scegli per quanti secondi, premi Insegui. L\'app segue i punti da sola fotogramma per fotogramma.',
      'La traiettoria fa la stessa cosa con un punto solo — la mano, il piede — e ne disegna il percorso colorato dalla velocità.',
      'Se la camera segue il nuotatore, usa "Traiettoria · camera in movimento": clicchi prima la mano e poi un punto fermo in vasca, e l\'app sottrae il movimento della camera. Senza quel secondo punto il disegno è la somma di mano e camera, cioè niente.',
      'Quando il punto scappa — in acqua succede — vai lì, riclicca giusto e premi "Riprendi da qui". Quello che c\'è prima resta buono.'
    ]
  },
  {
    titolo: 'Confronto: due clip',
    testo: [
      'Due partenze non si allineano sul tempo del file: si allineano sull\'evento.',
      'Porta ciascuna clip sullo stacco dei piedi dal blocco (o sul tocco al muro) e premi "sincronizza qui" su entrambe. Poi "agganciate": da lì un solo comando le muove tutte e due, sempre allineate.',
      'Ogni lato ha la sua calibrazione, perché la camera non era nello stesso posto.'
    ]
  },
  {
    titolo: 'Dove finiscono i dati',
    testo: [
      'Il video non lascia mai il tuo dispositivo. L\'app legge i fotogrammi, non carica niente da nessuna parte.',
      '"Salva analisi" produce un file .json leggero da tenere accanto al video: riaprendolo ritrovi segni, misure e tracce esattamente com\'erano.',
      'Il ritaglio produce un file nuovo e non tocca l\'originale. In modalità precisa i segni si spostano da soli sul clip nuovo.'
    ]
  }
]

export default function Guida({ onChiudi, promptInstallazione, onInstalla }) {
  const [i, setI] = useState(0)
  const [scheda, setScheda] = useState('uso')
  const passo = PASSI[i]
  const iOS = /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)

  return (
    <div className="velo" onClick={(e) => e.target === e.currentTarget && onChiudi()}>
      <div className="finestra guida">
        <div className="schede" style={{ marginBottom: 14 }}>
          <button className={scheda === 'uso' ? 'on' : ''} onClick={() => setScheda('uso')}>
            Come si usa
          </button>
          <button className={scheda === 'installa' ? 'on' : ''} onClick={() => setScheda('installa')}>
            Sul telefono
          </button>
        </div>

        {scheda === 'uso' && (
          <>
            <div className="passo-numero">{i + 1} di {PASSI.length}</div>
            <h2>{passo.titolo}</h2>
            {passo.testo.map((t, k) => <p key={k} className="passo-testo">{t}</p>)}

            <div className="pallini">
              {PASSI.map((_, k) => (
                <button
                  key={k}
                  className={k === i ? 'on' : ''}
                  onClick={() => setI(k)}
                  aria-label={`passo ${k + 1}`}
                />
              ))}
            </div>

            <div className="comandi" style={{ marginTop: 14, justifyContent: 'space-between' }}>
              <button className="b" onClick={() => setI(x => Math.max(0, x - 1))} disabled={i === 0}>
                indietro
              </button>
              {i < PASSI.length - 1 ? (
                <button className="b forte" onClick={() => setI(x => x + 1)}>avanti</button>
              ) : (
                <button className="b forte" onClick={onChiudi}>ho capito</button>
              )}
            </div>
          </>
        )}

        {scheda === 'installa' && (
          <>
            <h2>Installare InnSyn sul telefono</h2>
            <p className="passo-testo">
              InnSyn si installa dal browser, senza store. Una volta installata
              parte anche senza rete: a bordo vasca il segnale spesso non c'è.
            </p>

            {promptInstallazione && (
              <button className="b forte" style={{ width: '100%', margin: '6px 0 14px' }} onClick={onInstalla}>
                Installa adesso
              </button>
            )}

            <div className="gruppo">
              <h3>iPhone e iPad</h3>
              <p className="passo-testo">
                Apri l'indirizzo dell'app in Safari o Chrome, tocca il tasto
                Condividi in basso, scorri e scegli <b>Aggiungi a Home</b>.
                Compare l'icona come una qualsiasi app.
              </p>
            </div>

            <div className="gruppo">
              <h3>Android</h3>
              <p className="passo-testo">
                Chrome propone da solo "Installa app". Altrimenti menu ⋮ →
                Installa app.
              </p>
            </div>

            <div className="gruppo">
              <h3>PC Windows</h3>
              <p className="passo-testo">
                Nella barra degli indirizzi di Chrome compare a destra l'icona
                di installazione.
              </p>
            </div>

            <p className="allarme">
              L'installazione funziona solo dall'indirizzo pubblicato (quello di
              Vercel), non da localhost del PC. E sul telefono conviene usarla
              per marcare e mostrare all'atleta: ritaglio ed esportazione
              restano lavoro da computer.
            </p>

            {iOS && (
              <p className="nota">
                Su iPhone e iPad il motore del browser è sempre quello di
                Safari, anche dentro Chrome. Alcune cose — il ritaglio del
                video, il salvataggio diretto in una cartella — lì non
                funzionano e l'app te lo dice quando serve.
              </p>
            )}

            <div className="comandi" style={{ marginTop: 14, justifyContent: 'flex-end' }}>
              <button className="b forte" onClick={onChiudi}>chiudi</button>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
