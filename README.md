# InnSyn v0.4.0

Race analysis del nuoto a partire dal video. Il video resta sul tuo
dispositivo: InnSyn ne legge i fotogrammi e salva solo un file `.json`
leggero con i tuoi segni.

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

**Esportazione.** "Esporta il fermo immagine" produce un PNG col fotogramma
e i disegni impressi, intestato con atleta, vista e data. È quello che fai
vedere all'atleta a bordo vasca.

## Cosa NON c'è ancora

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
