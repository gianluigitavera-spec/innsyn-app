// Inseguimento dei punti attraverso i fotogrammi.
//
// Come funziona: attorno a ogni punto si ritaglia una finestrella di
// immagine; nel fotogramma successivo si cerca dove quella finestrella
// somiglia di più, usando la correlazione incrociata normalizzata (regge
// bene i cambi di luce, che in acqua sono continui). La posizione prevista
// tiene conto della velocità del punto, così anche una mano veloce non
// scappa dalla finestra di ricerca.
//
// Non è magia e non pretende di esserlo: in acqua il punto prima o poi
// deriva. Per questo l'inseguimento è pensato per essere corretto a mano
// e ripreso da lì.

export function inGrigio(imageData) {
  const { data, width, height } = imageData
  const g = new Float32Array(width * height)
  for (let i = 0, j = 0; i < data.length; i += 4, j++) {
    g[j] = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]
  }
  return g
}

export function estraiFinestra(g, w, h, cx, cy, r) {
  const lato = r * 2 + 1
  const out = new Float32Array(lato * lato)
  let k = 0
  for (let y = -r; y <= r; y++) {
    for (let x = -r; x <= r; x++) {
      const px = Math.max(0, Math.min(w - 1, Math.round(cx) + x))
      const py = Math.max(0, Math.min(h - 1, Math.round(cy) + y))
      out[k++] = g[py * w + px]
    }
  }
  return out
}

function media(a) {
  let s = 0
  for (let i = 0; i < a.length; i++) s += a[i]
  return s / a.length
}

// Correlazione incrociata normalizzata fra due finestrelle.
function ncc(a, b) {
  const ma = media(a)
  const mb = media(b)
  let num = 0, da = 0, db = 0
  for (let i = 0; i < a.length; i++) {
    const x = a[i] - ma
    const y = b[i] - mb
    num += x * y
    da += x * x
    db += y * y
  }
  const den = Math.sqrt(da * db)
  return den === 0 ? 0 : num / den
}

// Cerca la finestrella attorno a una posizione prevista.
// Il massimo viene poi raffinato sotto il pixel con una parabola sui tre
// punteggi vicini: senza questo passaggio il punto perde mezzo pixel a
// fotogramma e in due secondi è altrove.
export function cerca(g, w, h, modello, r, cxPrev, cyPrev, raggioRicerca) {
  const lato = raggioRicerca * 2 + 1
  const punteggi = new Float32Array(lato * lato).fill(-2)
  let migliore = { dx: 0, dy: 0, punteggio: -2 }
  const cx0 = Math.round(cxPrev)
  const cy0 = Math.round(cyPrev)

  for (let dy = -raggioRicerca; dy <= raggioRicerca; dy++) {
    for (let dx = -raggioRicerca; dx <= raggioRicerca; dx++) {
      const cx = cx0 + dx
      const cy = cy0 + dy
      if (cx < r || cy < r || cx >= w - r || cy >= h - r) continue
      const p = ncc(modello, estraiFinestra(g, w, h, cx, cy, r))
      punteggi[(dy + raggioRicerca) * lato + (dx + raggioRicerca)] = p
      if (p > migliore.punteggio) migliore = { dx, dy, punteggio: p }
    }
  }

  const leggi = (dx, dy) => {
    const ix = dx + raggioRicerca
    const iy = dy + raggioRicerca
    if (ix < 0 || iy < 0 || ix >= lato || iy >= lato) return -2
    return punteggi[iy * lato + ix]
  }

  const vertice = (sinistra, centro, destra) => {
    const den = sinistra - 2 * centro + destra
    if (den === 0 || sinistra < -1 || destra < -1) return 0
    const d = (0.5 * (sinistra - destra)) / den
    return Math.abs(d) <= 1 ? d : 0
  }

  const sx = vertice(leggi(migliore.dx - 1, migliore.dy), migliore.punteggio, leggi(migliore.dx + 1, migliore.dy))
  const sy = vertice(leggi(migliore.dx, migliore.dy - 1), migliore.punteggio, leggi(migliore.dx, migliore.dy + 1))

  return {
    x: cx0 + migliore.dx + sx,
    y: cy0 + migliore.dy + sy,
    punteggio: migliore.punteggio
  }
}

export function vaiA(video, t) {
  return new Promise((risolvi) => {
    const fatto = () => {
      video.removeEventListener('seeked', fatto)
      risolvi()
    }
    video.addEventListener('seeked', fatto)
    video.currentTime = t
  })
}

// Insegue una lista di punti dal tempo `da` al tempo `a`.
// I punti in ingresso e in uscita sono normalizzati 0–1.
export async function insegui({
  video,
  fps,
  da,
  a,
  puntiIniziali,
  larghezzaLavoro = 640,
  raggioModello = 9,
  raggioRicerca = 14,
  sogliaAllarme = 0.55,
  sogliaRiancoraggio = 0.7,
  onAvanzamento,
  fermato
}) {
  video.pause()   // con la riproduzione attiva i salti fra fotogrammi si accavallano
  const rapporto = video.videoHeight / video.videoWidth
  const W = Math.min(larghezzaLavoro, video.videoWidth)
  const H = Math.round(W * rapporto)

  const tela = document.createElement('canvas')
  tela.width = W
  tela.height = H
  const g2d = tela.getContext('2d', { willReadFrequently: true })

  const nFotogrammi = Math.max(1, Math.round((a - da) * fps))
  const traccia = []       // per ogni fotogramma: { t, punti[], punteggi[] }

  await vaiA(video, da)
  g2d.drawImage(video, 0, 0, W, H)
  let grigio = inGrigio(g2d.getImageData(0, 0, W, H))

  // posizioni in pixel di lavoro
  let posizioni = puntiIniziali.map(p => ({ x: p.x * W, y: p.y * H }))
  let velocita = posizioni.map(() => ({ x: 0, y: 0 }))
  let modelli = posizioni.map(p => estraiFinestra(grigio, W, H, p.x, p.y, raggioModello))

  traccia.push({
    t: da,
    punti: posizioni.map(p => ({ x: p.x / W, y: p.y / H })),
    punteggi: posizioni.map(() => 1)
  })

  for (let i = 1; i <= nFotogrammi; i++) {
    if (fermato?.()) break
    const t = da + i / fps
    if (t > a + 1e-6) break

    await vaiA(video, t)
    g2d.drawImage(video, 0, 0, W, H)
    grigio = inGrigio(g2d.getImageData(0, 0, W, H))

    const nuove = []
    const punteggi = []
    for (let k = 0; k < posizioni.length; k++) {
      const previsto = {
        x: posizioni[k].x + velocita[k].x,
        y: posizioni[k].y + velocita[k].y
      }
      const trovato = cerca(
        grigio, W, H, modelli[k], raggioModello,
        previsto.x, previsto.y, raggioRicerca
      )
      velocita[k] = { x: trovato.x - posizioni[k].x, y: trovato.y - posizioni[k].y }
      nuove.push({ x: trovato.x, y: trovato.y })
      punteggi.push(trovato.punteggio)

      // Il modello resta quello di partenza. Aggiornarlo a ogni fotogramma
      // sembra sensato ma raddoppia la deriva: il punto impara pian piano a
      // inseguire qualcos'altro. Si riaggancia solo quando la somiglianza
      // cala davvero, cioè quando l'aspetto è cambiato per motivi veri.
      if (trovato.punteggio < sogliaRiancoraggio) {
        modelli[k] = estraiFinestra(grigio, W, H, trovato.x, trovato.y, raggioModello)
      }
    }
    posizioni = nuove

    traccia.push({
      t,
      punti: posizioni.map(p => ({ x: p.x / W, y: p.y / H })),
      punteggi
    })

    if (onAvanzamento && i % 3 === 0) onAvanzamento(i / nFotogrammi)
  }

  onAvanzamento?.(1)
  return traccia
}

// Statistiche sulla curva dei valori.
export function statistiche(valori) {
  const buoni = valori.filter(v => v.valore != null)
  if (!buoni.length) return null
  let min = buoni[0], max = buoni[0]
  for (const v of buoni) {
    if (v.valore < min.valore) min = v
    if (v.valore > max.valore) max = v
  }
  const somma = buoni.reduce((a, v) => a + v.valore, 0)
  return {
    min: min.valore,
    tMin: min.t,
    max: max.valore,
    tMax: max.t,
    escursione: max.valore - min.valore,
    media: somma / buoni.length,
    n: buoni.length
  }
}
