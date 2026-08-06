// Ritaglio del file video. Gira dentro il browser: il video non viene
// caricato da nessuna parte, ffmpeg è compilato in WebAssembly e lavora
// sulla macchina dell'utente.
//
// Due modalità, e la differenza conta:
//
// veloce  — copia i flussi senza ricodificare. Nessuna perdita di qualità,
//           pochi secondi anche su file grossi. Ma il taglio può cominciare
//           solo su un fotogramma chiave, quindi il clip parte fino a un paio
//           di secondi PRIMA del punto scelto.
//
// preciso — ricodifica. Parte esattamente dal fotogramma scelto, ma impiega
//           più o meno quanto dura il clip e comprime di nuovo l'immagine.

import { FFmpeg } from '@ffmpeg/ffmpeg'
import { fetchFile, toBlobURL } from '@ffmpeg/util'

const BASE = 'https://unpkg.com/@ffmpeg/core@0.12.10/dist/umd'

let istanza = null
let caricamento = null

export function ffmpegDisponibile() {
  // Su iPad e iPhone il motore è WebKit: ffmpeg.wasm gira male o esaurisce
  // la memoria. Meglio dirlo prima che scoprirlo a metà lavoro.
  const ua = navigator.userAgent || ''
  const iOS = /iPad|iPhone|iPod/.test(ua) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  return !iOS
}

async function carica(onStato) {
  if (istanza) return istanza
  if (caricamento) return caricamento
  caricamento = (async () => {
    const ff = new FFmpeg()
    ff.on('log', () => {})
    onStato?.('Scarico il motore di ritaglio (una volta sola)…')
    await ff.load({
      coreURL: await toBlobURL(`${BASE}/ffmpeg-core.js`, 'text/javascript'),
      wasmURL: await toBlobURL(`${BASE}/ffmpeg-core.wasm`, 'application/wasm')
    })
    istanza = ff
    return ff
  })()
  return caricamento
}

export async function ritaglia({ file, inizio, fine, modo, onStato, onAvanzamento }) {
  const ff = await carica(onStato)

  const durata = Math.max(0.1, (fine ?? 0) - (inizio ?? 0))
  const estensione = (file.name.split('.').pop() || 'mp4').toLowerCase()
  const dentro = `in.${estensione}`
  const fuori = 'out.mp4'

  const avanza = ({ progress }) => {
    if (onAvanzamento && Number.isFinite(progress)) {
      onAvanzamento(Math.max(0, Math.min(1, progress)))
    }
  }
  ff.on('progress', avanza)

  try {
    onStato?.('Leggo il file…')
    await ff.writeFile(dentro, await fetchFile(file))

    const comando =
      modo === 'preciso'
        ? [
            '-ss', String(inizio),
            '-i', dentro,
            '-t', String(durata),
            '-c:v', 'libx264',
            '-preset', 'veryfast',
            '-crf', '20',
            '-c:a', 'aac',
            '-movflags', '+faststart',
            fuori
          ]
        : [
            '-ss', String(inizio),
            '-i', dentro,
            '-t', String(durata),
            '-c', 'copy',
            '-avoid_negative_ts', 'make_zero',
            '-movflags', '+faststart',
            fuori
          ]

    onStato?.(modo === 'preciso' ? 'Ricodifico…' : 'Ritaglio…')
    await ff.exec(comando)

    const dati = await ff.readFile(fuori)
    const blob = new Blob([dati.buffer], { type: 'video/mp4' })

    await ff.deleteFile(dentro).catch(() => {})
    await ff.deleteFile(fuori).catch(() => {})

    return blob
  } finally {
    ff.off?.('progress', avanza)
  }
}

export function nomeSpezzone(nomeOriginale, atleta, prova) {
  const base = (nomeOriginale || 'clip').replace(/\.[^.]+$/, '')
  const pezzi = [atleta, prova, base].filter(Boolean).join('_')
  return `${pezzi.replace(/[^\w.\-]+/g, '-').toLowerCase()}.mp4`
}
