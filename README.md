# InnSyn v0.9.2

Race analysis del nuoto a partire dal video. Il video resta sul tuo
dispositivo: InnSyn ne legge i fotogrammi e salva solo un file `.json`
leggero con i tuoi segni.

## Versione

La versione si scrive in un posto solo: `version` di `package.json`.
`sincronizza_versione.mjs` parte da solo con `npm run dev` e `npm run build`
(quindi anche su Vercel) e la copia in `src/versione.js`, che l'app mostra
accanto al logo, e nel nome della cache di `public/sw.js`.

## Avvio

```
npm install
npm run dev
```

Per pubblicarlo come CorsiaPro e Vigør: repo `innsyn-app` su GitHub,
progetto su Vercel, nessuna variabile d'ambiente da impostare — questa
versione non tocca Supabase.

**Il fatto che l'app stia su Vercel non significa che i video ci finiscano
sopra.** Su Vercel c'è solo il codice. I file restano sul tuo disco.

## Modulo Tuffo (v0.9)

Il bottone **✦ Tuffo** in alto apre l'analisi della partenza: video a tutto
schermo, pannelli che si aprono solo quando servono.

0. **Chi analizzare** — porta il video sull'atleta fermo sul blocco e
   **toccalo**: l'IA segue solo lui (ritaglio che lo insegue), le persone
   sui blocchi accanto restano fuori. L'analisi parte da quel fotogramma.
1. **⚙ Impostazioni** — atleta, gamba avanti, fps, calibrazione (due tocchi:
   bordo vasca a pelo d'acqua, poi il segno a distanza nota, di solito i 5 m),
   poi **✦ Analizza il tuffo**. Se in InnSyn hai fatto il taglio, analizza
   quello; altrimenti 3 secondi da dove si trova il video.
2. L'IA (MediaPipe Pose, gira nel browser) trova i punti del corpo in ogni
   fotogramma e propone quattro eventi: posizione, stacco, ingresso mani,
   ingresso anche (✦ = proposto dall'IA, ✓ = confermato da te). Per
   spostarne uno: vai sul fotogramma giusto, scegli l'evento, premi **qui**.
3. **▤ Scheda** — le misure, con un pallino: verde affidabile, ambra da
   verificare, rosso incerta. Tocchi una voce e il video va sul suo
   fotogramma con la misura disegnata. **correggi** ti fa toccare i punti a
   mano; **↺ IA** torna al valore dell'IA.

**● Riprendi** apre direttamente la fotocamera su iPad e iPhone: registri,
"Usa video", e sei già nel modulo. Da browser la ripresa è a 30 o 60 fps
(Impostazioni → Fotocamera → Registra video → 1080p a 60 fps): va bene per
gli angoli sul blocco, meno per stacco e ingresso. Per le misure di volo
conviene lo Slo-mo a 240 fps della fotocamera, aperto poi dalla Libreria.
Una clip ripresa tiene la calibrazione della postazione e azzera la posa.

Sul video: trascinare in orizzontale sfoglia i fotogrammi, un tocco con due
dita (o il tasto S) mostra/nasconde lo scheletro.

Al primo uso servono la rete e qualche secondo: si scaricano il motore
(da jsdelivr) e il modello (~9 MB, da Google). Poi restano in cache. Il video
non esce mai dal dispositivo.

**Limiti dichiarati.** Misure 2D sul piano della camera. Il centro di massa è
approssimato con le anche. Non ci sono ancora i tempi legati al segnale di
partenza (reazione, tempo sul blocco). La parabola delle anche si controlla da
sola: se "cade" con una g lontana da 9,8 m/s², l'app lo dice.

## Guida in-app

Il bottone **Guida** in alto apre il tutorial: sette passi, dal taglio al
confronto, con la spiegazione del perché di ogni cosa e non solo del come.
Si apre da sola la prima volta. Ha una seconda scheda, "Sul telefono", con le
istruzioni di installazione e il bottone **Installa** dove il browser lo
permette.

## I selettori in alto

Due scelte comandano tutto il resto, e stanno in cima allo schermo:

**Stile** (più distanza e vasca) genera la sequenza dei passaggi da timbrare.
Cambiando distanza o vasca la sequenza si rigenera: per questo l'app chiede
conferma se hai già timbrato qualcosa.

**Ripresa** — laterale aereo, laterale subacquea, frontale subacquea — decide
quali angoli ha senso misurare. Dalla vista frontale leggi la simmetria, da
quella laterale la presa: sono cose diverse, e il protocollo cambia di
conseguenza. I nuovi fermi immagine nascono già con la ripresa scelta qui.

## Installarla sul telefono

InnSyn è una PWA: si installa dal browser, senza store.

**iPhone e iPad** — apri il sito, tasto Condividi, "Aggiungi a Home".
Compare l'icona come una qualsiasi app, a tutto schermo, senza la barra del
browser.

**Android** — Chrome propone da solo "Installa app", oppure menu ⋮ →
Installa.

**PC Windows** — nella barra degli indirizzi di Chrome compare l'icona di
installazione a destra.

Una volta installata parte anche **senza rete**: il guscio dell'app resta in
cache. Restano fuori due cose che la rete la vogliono per forza: il motore
di ritaglio la prima volta che lo usi, e nient'altro. I video sono file
locali, non passano mai dalla rete.

Sul telefono ha senso per marcare e mostrare a bordo vasca. Il ritaglio e
l'esportazione restano lavoro da PC.

## Il taglio: dove comincia la gara

Il video quasi mai parte esattamente allo sparo. Porta il cursore sullo
start e premi **⇤ inizio** (o <kbd>[</kbd>): quel punto diventa lo **zero
della gara**. Tutti i tempi si contano da lì, non dall'inizio del file.
**fine ⇥** (o <kbd>]</kbd>) chiude il pezzo utile; fuori dal taglio il video
non va.

Non è un taglio distruttivo: il file non viene toccato, si sposta solo il
punto da cui si conta.

## Ritagliare lo spezzone

Con il taglio impostato, il bottone **Ritaglia** in alto salva quel pezzo
come file nuovo. L'originale non si tocca. Tutto avviene dentro il browser:
ffmpeg è compilato in WebAssembly e lavora sulla tua macchina, il video non
esce dal computer.

Due modalità, e la differenza è reale:

**Veloce, senza ricodifica** — copia i flussi così come sono. Qualità
identica, pochi secondi anche su file grossi. Il limite: il taglio può
cadere solo su un fotogramma chiave, quindi il clip può cominciare **fino a
un paio di secondi prima** del punto scelto. Per archiviare e condividere è
la scelta giusta.

**Preciso, con ricodifica** — parte esattamente dal fotogramma scelto.
Impiega più o meno quanto dura il clip e ricomprime l'immagine. Dopo un
ritaglio preciso l'app **riporta indietro tutti i segni**, così l'analisi
che hai già fatto resta valida sul clip nuovo: il file diventa davvero
pronto all'uso.

La prima volta il browser scarica il motore di ritaglio (una quarantina di
megabyte), poi resta in cache. Su iPad e iPhone non è affidabile: il motore
del browser esaurisce la memoria. Fallo dal PC.

## Come si mette un marker

Ci sono due tipi di marker e non vanno confusi.

**Marker di tempo (race analysis)** — scheda **Segni**. Non si mettono
"sul" video: si timbra l'istante in cui il nuotatore passa un riferimento.
<kbd>spazio</kbd> e via.

**Marker tecnici (motion analysis)** — scheda **Tecnica**. Questi sì che
stanno sul video. Con un video aperto compare in alto a destra la barra
**Angolo · Inclinazione · Distanza · Calibra**. Clicchi lo strumento, poi
clicchi i punti direttamente sull'immagine: tre punti per un angolo, due per
il resto. Il fermo immagine si crea da solo al primo strumento che scegli.

Se invece vuoi seguire il protocollo, clicca la voce nell'elenco a destra
(es. "Ginocchio nel richiamo"): arma lo strumento giusto e ti dice su quale
fotogramma fermarti.

## Come si lavora una gara

1. **Taglio** — porta il cursore sullo start e premi ⇤ inizio.
2. **Prova** — atleta, data, stile, distanza, vasca. L'app genera da sola
   la sequenza dei passaggi: per la vasca lunga sono 15, 25, 35, 45, muro,
   e così per ogni vasca.
3. **Apri un video** e imposta gli fps reali del file (60, 120, 240 se hai
   girato in slow motion).
4. **Prima passata** a 0,5×: batti <kbd>spazio</kbd> a ogni passaggio senza
   fermarti. Il pannello ti dice sempre qual è il prossimo segno.
5. **Seconda passata**: clicca un segno nella lista per tornarci sopra, poi
   <kbd>shift</kbd> + <kbd>←</kbd> <kbd>→</kbd> per spostarlo di un
   fotogramma. Rifinisci i muri e le rotture, il resto non sposta il referto.
6. **Rotture**: <kbd>R</kbd> timbra la prossima; la distanza stimata la
   scrivi a mano in metri.
7. **Frequenza**: nella riga della vasca, "batti" all'inizio di un ciclo e
   "chiudi" dopo tre cicli. Da qui esce la DPS.
8. **Referto**: tutto calcolato. "Stampa il referto" produce un PDF.

## Scorciatoie

| Tasto | Cosa fa |
|---|---|
| <kbd>spazio</kbd> | timbra il prossimo segno |
| <kbd>←</kbd> <kbd>→</kbd> | un fotogramma indietro / avanti |
| <kbd>alt</kbd> + <kbd>←</kbd> <kbd>→</kbd> | dieci fotogrammi |
| <kbd>shift</kbd> + <kbd>←</kbd> <kbd>→</kbd> | sposta il segno selezionato |
| <kbd>B</kbd> | una bracciata sulla vasca in corso |
| <kbd>R</kbd> | timbra la prossima rottura |
| <kbd>[</kbd> | segna qui lo start della gara |
| <kbd>]</kbd> | segna qui la fine |

## Cosa calcola

Parziali e cumulativi di ogni passaggio, velocità di segmento, parziali per
vasca, prima e seconda metà con lo scarto, partenza 0–15, finale, virate
(ingresso 5 m, uscita 15 m, totale), subacquee con velocità, nuotata pulita
separata dalle parti tecniche, frequenza e DPS per vasca, bracciate.

La DPS è ricavata da velocità pulita e frequenza (`v × 60 / SR`), come nei
referti di gara — non dividendo i metri per il numero di bracciate, che dà
un numero diverso e sbagliato.

I calcoli sono stati verificati sul referto reale del 100 rana di Jacopo:
tutti e diciassette i valori coincidono. Angoli e distanze sono verificati
su casi noti, comprese le coordinate normalizzate su video 16:9.

## Analisi tecnica (v0.2)

Scheda **Tecnica**. Fermi il video sul fotogramma che ti interessa e premi
"Ferma qui e annota": nasce un fermo immagine con la sua vista.

**La vista comanda il protocollo.** Laterale aereo, laterale subacquea e
frontale subacquea misurano cose diverse, e l'app ti propone solo quelle che
hanno senso per lo stile e la vista che hai scelto. Ogni voce dice quali tre
punti cliccare e — cosa che conta più del resto — **su quale fotogramma
fermarsi**: un angolo del gomito senza l'istante definito non vuol dire
niente.

**Calibrazione.** Il righello è la larghezza della corsia, 2,5 m: clicchi i
due galleggianti e da lì le distanze escono in metri. Gli angoli funzionano
anche senza; le distanze no.

**Riferimenti.** Dove c'è un valore indicativo, l'app dice se viene da studi
controllati o dalla pratica di campo. Non sono soglie: servono a orientarsi,
non a promuovere o bocciare. Il riferimento vero, fra due stagioni, saranno i
tuoi dati.

**Strumenti liberi:** angolo, inclinazione, distanza e freccia.

**Esportazione.** "Esporta il fermo immagine" produce un PNG col fotogramma
e i disegni impressi, intestato con atleta, vista e data. È quello che fai
vedere all'atleta a bordo vasca.

## L'angolo nel tempo (scheda Traccia)

Un angolo su un fotogramma è un numero. Un angolo lungo un ciclo è un
segnale: ti dice il massimo, il minimo, l'escursione e **quando** succedono.
È anche la forma in cui la letteratura misura le cose che contano — per la
subacquea il predittore più forte della velocità è l'escursione massima di
flessione-estensione del ginocchio, non un valore isolato.

**Come si usa.** Fermati sul fotogramma di partenza, premi "Nuovo angolo" e
clicca i tre punti (il vertice per secondo). Scegli per quanti secondi
inseguire e premi Insegui: l'app decodifica un fotogramma alla volta e segue
i punti da sola. Ne esce la curva, con massimo, minimo ed escursione.

**Come funziona sotto.** Attorno a ogni punto si ritaglia una finestrella di
immagine e nel fotogramma dopo si cerca dove somiglia di più, con la
correlazione incrociata normalizzata — che regge i cambi di luce, continui
in acqua. La posizione prevista tiene conto della velocità del punto, così
una mano veloce non scappa dalla finestra di ricerca.

**Il modello di riferimento resta quello di partenza.** Aggiornarlo a ogni
fotogramma sembra sensato ma raddoppia la deriva: misurato, l'errore passa
da 0,75 a 1,71 pixel. Si riaggancia solo quando la somiglianza cala davvero.

**La correzione è parte del metodo, non un ripiego.** In acqua il punto
prima o poi scappa. I fotogrammi in cui l'inseguimento è incerto sono segnati
in rosso sulla curva e i punti diventano rossi sul video: vai lì, riclicca i
punti giusti e premi "Riprendi da qui". Quello che c'è prima resta buono.

**Non si inseguono le distanze**, solo gli angoli. Con la camera che segue il
nuotatore la scala cambia a ogni fotogramma, e una distanza inseguita
sarebbe un numero senza significato.

La curva si esporta in CSV: tempo, valore, affidabilità.

### Traiettoria: il percorso della mano

Stessa macchina, un punto solo. Segui la mano (o il piede, o l'anca) e l'app
ne disegna il **percorso colorato dalla velocità**: acqua dove è lenta, ambra
dove accelera. Con gli assi di riferimento sul punto di partenza.

**Prima di tracciare devi dichiarare rispetto a cosa guardi il percorso.**
Non è un dettaglio tecnico: è la domanda che decide cosa stai misurando.

- **Rispetto alla vasca** — clicchi la mano e poi un punto fermo (piastrella,
  galleggiante, bordo). È il percorso vero nell'acqua: si vede quanto la mano
  scivola indietro, cioè quanto la presa fa presa.
- **Rispetto al nuotatore** — clicchi la mano e poi l'anca o la spalla. È la
  forma a S dei manuali, quella che si riconosce a colpo d'occhio.
- **Rispetto alla camera** — solo con la camera immobile sul cavalletto. Con
  un carrello spinto a mano no: la spinta non è mai uniforme e le
  irregolarità finiscono dentro la velocità.

Verificato su una traiettoria nota con la camera in traslazione: senza il
punto di riferimento il percorso risulta largo il doppio del vero, con il
punto di riferimento torna esatto.

Con la calibrazione escono lunghezza del percorso in metri e velocità in m/s;
senza, i colori restano relativi a quella stessa traiettoria.

## Confronto fra due clip

Due partenze, due virate, o la stessa nuotata a distanza di mesi, affiancate
o una sopra l'altra.

**Tutto sta nel punto di sincronismo.** Due partenze non si allineano sul
tempo del file: si allineano sull'**evento** — il distacco dei piedi dal
blocco, il tocco al muro, l'ingresso della mano. Porti ciascuna clip su
quell'istante, premi "sincronizza qui" su entrambe, poi "agganciate": da lì
un solo comando muove tutte e due, fotogramma per fotogramma, sempre allineate.

Gli orologi delle due clip segnano lo stesso valore, che è zero sull'evento.
Così "a +0,40 s dallo stacco" vuol dire la stessa cosa su entrambe.

Se le due prove stanno nello stesso file, "Usa lo stesso video": lavori sulla
stessa ripresa in due punti diversi.

**Ogni lato ha la sua calibrazione**, perché la camera non era nello stesso
posto e la scala non è la stessa.

"Esporta il confronto" salva l'immagine affiancata con i disegni e la riga di
separazione.

## Correzioni della 0.8.2 — il telefono

- **Il contenuto finiva sotto la barra di stato.** L'app dichiarava
  `viewport-fit=cover` ma non riservava i margini di sicurezza: il logo
  spariva sotto l'orologio di sistema e la tacca. Ora i margini ci sono, in
  alto, in basso e ai lati.
- **La barra andava a capo dove capitava.** Sotto i 760 px è una griglia
  fissa: logo, titolo, e a destra i due tasti Guida e File. Apri analisi,
  Salva analisi, Ritaglia e Cambia video sono dentro il menu File.
- **I selettori** stile, ripresa, distanza e vasca stanno in una striscia che
  scorre di lato, senza le etichette che rubano spazio.
- **I cinque tasti di trasporto** ora occupano una riga piena a colonne
  uguali: col dito bagnato serve un bersaglio prevedibile. Altezza minima
  42 px.
- **L'orologio** ha una riga tutta sua ed è il numero più grande dello
  schermo, come su un tabellone.
- **Le schede non coprono più i comandi:** restano appiccicate in cima al
  pannello invece di scivolarci sopra.
- **Altezza `100dvh`**, così la barra del browser che appare e scompare non
  taglia più il fondo.

## Correzioni della 0.7.1

- **Parziali sbagliati in silenzio.** Se un muro non veniva timbrato, la
  vasca successiva sommava due vasche e mostrava un numero plausibile ma
  falso. Ora il parziale si misura sempre dal muro precedente e, se manca,
  resta vuoto.
- **Il taglio impediva di tornare indietro.** Da fermo il cursore veniva
  ributtato in avanti, quindi non si poteva più spostare lo start prima del
  punto già scelto. Ora il vincolo vale solo durante la riproduzione.
- **La barra spaziatrice timbrava ovunque.** Anche stando su Tecnica o
  Confronto metteva segni di gara senza avvisare. Ora funziona solo sulla
  scheda Segni.
- **Esportazione del fermo immagine.** Usava il fotogramma corrente invece di
  quello dello scatto: se avevi mosso il video, esportavi un'altra scena.
- **Cambio scheda.** Il video ripartiva da zero perché il lettore veniva
  smontato. E uno strumento rimasto armato faceva clic che non producevano
  nulla, senza spiegazione.
- **Calibrazione nel confronto:** i clic si perdevano e le distanze restavano
  senza scala.
- **Deriva fra le due clip:** riproducendo insieme si allontanavano piano
  piano; ora si riallineano appena lo scarto supera due fotogrammi.
- **Inseguimento:** partiva anche col video in riproduzione, e i salti fra
  fotogrammi si accavallavano.

## Cosa NON c'è ancora

- Sovrapposizione trasparente delle due clip (il "fantasma")
- Rilevamento automatico dei punti del corpo (in acqua non è affidabile)
- Ricompressione per alleggerire un file senza tagliarlo
- Confronto affiancato e sincronizzato di due video
- Storico dell'atleta e collegamento a CorsiaPro
- Esportazione del video (non del fotogramma) con i disegni impressi
- Sequenze di fotogrammi per il ciclo completo

## Note sui dispositivi

Su **Chrome per Windows** funziona tutto, compreso il salvataggio del
`.json` nella cartella che scegli.

Su **iPad e iPhone** il motore del browser è WebKit anche dentro Chrome: il
salvataggio diretto su cartella non esiste, quindi il file finisce nei
download. L'analisi si fa comunque, ma la macchina buona resta il PC.

Se l'iPhone gira in HEVC e il video non si apre su Windows, metti
Impostazioni → Fotocamera → Formati → **Massima compatibilità**.
