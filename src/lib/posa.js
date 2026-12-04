// Stima della posa con MediaPipe Pose Landmarker, tutta nel browser.
// Il video non esce dal dispositivo: al primo uso si scaricano solo il motore
// (wasm) e il modello, poi restano nella cache del browser.

import { FilesetResolver, PoseLandmarker } from '@mediapipe/tasks-vision'
import { vaiA } from './inseguimento'

const VERSIONE = '1.2.3'
const WASM = `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${VERSIONE}/wasm`
export const MODELLI = {
  full: {
    nome: 'Normale',
    url: 'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_full/float16/latest/pose_landmarker_full.task'
  },
  heavy: {
    nome: 'Precisa (più lenta)',
    url: 'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_heavy/float16/latest/pose_landmarker_heavy.task'
  }
}

let motore = null          // { modello, landmarker }
let ultimoTs = 0           // in modalità video i tempi devono solo crescere

async function prepara(modello) {
  if (motore?.modello === modello) return motore.landmarker
  motore?.landmarker?.close?.()
  const fileset = await FilesetResolver.forVisionTasks(WASM)
  const opzioni = (delegate) => ({
    baseOptions: { modelAssetPath: MODELLI[modello].url, delegate },
    runningMode: 'VIDEO',
    numPoses: 5,          // in vasca ci sono sempre altre persone: si sceglie l'atleta dopo
    minPoseDetectionConfidence: 0.4,
    minPosePresenceConfidence: 0.4,
    minTrackingConfidence: 0.4
  })
  let landmarker
  try {
    landmarker = await PoseLandmarker.createFromOptions(fileset, opzioni('GPU'))
  } catch (e) {
    // Alcuni iPad non danno la GPU al browser: si va di processore, più lento.
    landmarker = await PoseLandmarker.createFromOptions(fileset, opzioni('CPU'))
  }
  motore = { modello, landmarker }
  ultimoTs = 0
  return landmarker
}

// Centro del tronco (spalle + anche) in pixel, e ingombro della persona
function centro(posa, W, H) {
  const k = [11, 12, 23, 24]
  let x = 0, y = 0
  for (const i of k) { x += posa[i].x; y += posa[i].y }
  return { x: (x / 4) * W, y: (y / 4) * H }
}
function riquadro(posa, W, H) {
  let x0 = 1, y0 = 1, x1 = 0, y1 = 0
  for (const q of posa) {
    x0 = Math.min(x0, q.x); y0 = Math.min(y0, q.y)
    x1 = Math.max(x1, q.x); y1 = Math.max(y1, q.y)
  }
  return { x0: x0 * W, y0: y0 * H, x1: x1 * W, y1: y1 * H, area: (x1 - x0) * (y1 - y0) }
}

// Fra le persone trovate nel fotogramma, quella che è l'atleta:
//  - al primo fotogramma, quella che contiene il punto toccato (o la più vicina);
//    senza tocco, la più grande
//  - poi, quella col tronco più vicino al fotogramma prima. Se il salto è
//    troppo grande l'atleta è "perso" in quel fotogramma: meglio un buco che
//    lo scheletro di un altro.
function scegli(pose, W, H, prima, seme, allarga = 1) {
  if (!pose?.length) return null
  if (!prima) {
    if (seme) {
      const S = { x: seme[0] * W, y: seme[1] * H }
      const dentro = pose.filter(p => {
        const b = riquadro(p, W, H)
        return S.x >= b.x0 && S.x <= b.x1 && S.y >= b.y0 && S.y <= b.y1
      })
      const candidati = dentro.length ? dentro : pose
      let meglio = null, d = Infinity
      for (const p of candidati) {
        const c = centro(p, W, H)
        const dd = Math.hypot(c.x - S.x, c.y - S.y)
        if (dd < d) { d = dd; meglio = p }
      }
      return d < 0.3 * H ? meglio : null
    }
    return pose.reduce((a, b) => (riquadro(b, W, H).area > riquadro(a, W, H).area ? b : a))
  }
  let meglio = null, d = Infinity
  for (const p of pose) {
    const c = centro(p, W, H)
    const dd = Math.hypot(c.x - prima.x, c.y - prima.y)
    if (dd < d) { d = dd; meglio = p }
  }
  return d < Math.min(0.4, 0.12 * allarga) * H ? meglio : null
}

// Ritaglio che segue l'atleta: l'IA guarda solo un quadrato intorno a lui.
// Serve per due motivi: l'atleta diventa più grande per il modello, e le
// persone sui blocchi accanto restano quasi sempre fuori.
function ritaglio(W, H, c, lato) {
  const w = Math.min(lato, W)
  const h = Math.min(lato, H)
  const x0 = Math.max(0, Math.min(W - w, c.x - w / 2))
  const y0 = Math.max(0, Math.min(H - h, c.y - h / 2))
  return { x0, y0, w, h }
}

// Analizza i fotogrammi fra `da` e `a`. Restituisce un fotogramma per ogni
// passo di 1/fps, con i 33 punti appiattiti [x, y, visibilità, …] arrotondati,
// sempre riferiti al fotogramma intero.
// `seme` è il punto toccato sull'atleta (0–1), al tempo `da`.
export async function analizzaPosa({ video, fps, da, a, seme, modello = 'full', onAvanzamento, fermato, onFase }) {
  onFase?.('Preparo l\'IA (solo la prima volta scarica il modello)…')
  const lm = await prepara(modello)
  onFase?.('Analizzo i fotogrammi…')

  video.pause()
  const n = Math.max(1, Math.round((a - da) * fps))
  const fotogrammi = []
  const base = ultimoTs + 1000
  const W = video.videoWidth || 1
  const H = video.videoHeight || 1
  const tela = document.createElement('canvas')
  const g = tela.getContext('2d', { willReadFrequently: false })

  let prima = seme ? { x: seme[0] * W, y: seme[1] * H } : null
  let lato = seme ? 0.7 * Math.min(W, H) : Math.max(W, H)
  let trovatoUnaVolta = false
  let persi = 0

  for (let i = 0; i <= n; i++) {
    if (fermato?.()) break
    const t = da + i / fps
    await vaiA(video, t)

    const r = prima ? ritaglio(W, H, prima, lato) : { x0: 0, y0: 0, w: W, h: H }
    const k = 640 / Math.max(r.w, r.h)
    tela.width = Math.round(r.w * k)
    tela.height = Math.round(r.h * k)
    g.drawImage(video, r.x0, r.y0, r.w, r.h, 0, 0, tela.width, tela.height)

    const ts = base + (i * 1000) / fps
    const ris = lm.detectForVideo(tela, ts)
    ultimoTs = ts

    // punti riportati al fotogramma intero
    const pose = (ris?.landmarks || []).map(posa => posa.map(q => ({
      x: (r.x0 + q.x * r.w) / W,
      y: (r.y0 + q.y * r.h) / H,
      visibility: q.visibility
    })))

    const scelta = trovatoUnaVolta
      ? scegli(pose, W, H, prima, null, 1 + persi / Math.max(1, fps * 0.05))
      : scegli(pose, W, H, null, seme)

    if (!scelta) {
      fotogrammi.push({ t, p: null })
      persi++
      lato = Math.min(Math.max(W, H), lato * 1.08)     // perso: si allarga lo sguardo
    } else {
      trovatoUnaVolta = true
      prima = centro(scelta, W, H)
      persi = 0
      const b = riquadro(scelta, W, H)
      const ingombro = Math.max(b.x1 - b.x0, b.y1 - b.y0)
      lato = Math.max(0.3 * Math.min(W, H), Math.min(Math.max(W, H), 2.4 * ingombro))
      const p = []
      for (const q of scelta) {
        p.push(arr(q.x), arr(q.y), arr(q.visibility ?? 0, 100))
      }
      fotogrammi.push({ t, p })
    }
    if (onAvanzamento && i % 2 === 0) onAvanzamento(i / n)
  }
  onAvanzamento?.(1)
  return { fps, da, a, modello, fotogrammi }
}

function arr(v, k = 10000) {
  return Math.round(v * k) / k
}
