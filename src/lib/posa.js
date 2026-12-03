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
    numPoses: 1,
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

// Analizza i fotogrammi fra `da` e `a`. Restituisce un fotogramma per ogni
// passo di 1/fps, con i 33 punti appiattiti [x, y, visibilità, …] arrotondati.
export async function analizzaPosa({ video, fps, da, a, modello = 'full', onAvanzamento, fermato, onFase }) {
  onFase?.('Preparo l\'IA (solo la prima volta scarica il modello)…')
  const lm = await prepara(modello)
  onFase?.('Analizzo i fotogrammi…')

  video.pause()
  const n = Math.max(1, Math.round((a - da) * fps))
  const fotogrammi = []
  const base = ultimoTs + 1000

  for (let i = 0; i <= n; i++) {
    if (fermato?.()) break
    const t = da + i / fps
    await vaiA(video, t)
    const ts = base + (i * 1000) / fps
    const r = lm.detectForVideo(video, ts)
    ultimoTs = ts
    const posa = r?.landmarks?.[0]
    if (!posa) {
      fotogrammi.push({ t, p: null })
    } else {
      const p = []
      for (const q of posa) {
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
