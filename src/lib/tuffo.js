// Modulo Tuffo: dalla posa stimata dall'IA alle misure della partenza.
//
// Divisione dei compiti: l'IA (MediaPipe) dice dove stanno i punti del
// corpo in ogni fotogramma. Tutto quello che sta qui sotto è geometria
// esplicita, controllabile a mano: niente "voto" dell'IA, solo misure con
// la loro definizione scritta accanto.
//
// Coordinate: i punti arrivano normalizzati 0–1 sul fotogramma. Gli angoli si
// calcolano in pixel veri del video (videoWidth × videoHeight), altrimenti
// l'aspetto del video li deforma. Con la calibrazione si passa in metri:
//   X = metri in avanti dal bordo vasca, lungo la linea d'acqua
//   Y = metri sopra il pelo dell'acqua

import { angolo3 } from './geometria'

// Indici dei punti MediaPipe Pose (33 punti)
export const LM = {
  naso: 0, occhioS: 2, occhioD: 5, orecchioS: 7, orecchioD: 8,
  spallaS: 11, spallaD: 12, gomitoS: 13, gomitoD: 14,
  polsoS: 15, polsoD: 16, ditoS: 19, ditoD: 20,
  ancaS: 23, ancaD: 24, ginocchioS: 25, ginocchioD: 26,
  cavigliaS: 27, cavigliaD: 28, talloneS: 29, talloneD: 30,
  puntaS: 31, puntaD: 32
}

const GAMBA = {
  S: { ginocchio: LM.ginocchioS, caviglia: LM.cavigliaS, punta: LM.puntaS, tallone: LM.talloneS },
  D: { ginocchio: LM.ginocchioD, caviglia: LM.cavigliaD, punta: LM.puntaD, tallone: LM.talloneD }
}

// Linee dello scheletro da disegnare
export const OSSA = [
  [11, 12], [11, 13], [13, 15], [15, 19], [12, 14], [14, 16], [16, 20],
  [11, 23], [12, 24], [23, 24], [23, 25], [25, 27], [27, 29], [29, 31], [27, 31],
  [24, 26], [26, 28], [28, 30], [30, 32], [28, 32], [7, 11], [8, 12], [0, 7], [0, 8]
]

// Punti "virtuali": medie di più punti, correggibili a mano come un punto solo.
//   S spalle · A anche · H testa (centro fra le orecchie) · M mano che entra
export const VIRTUALI = {
  S: 'centro spalle',
  A: 'centro anche',
  H: 'testa (cinghia degli occhialini)',
  M: 'punta delle dita'
}

export const EVENTI = [
  { id: 'posizione', nome: 'Posizione', aiuto: 'posizione di attesa sul blocco, ultimo fotogramma da fermo' },
  { id: 'stacco', nome: 'Stacco', aiuto: 'ultimo fotogramma con il piede anteriore sul blocco' },
  { id: 'mani', nome: 'Ingresso mani', aiuto: 'primo contatto delle dita con l\'acqua' },
  { id: 'anche', nome: 'Ingresso anche', aiuto: 'le anche passano il pelo dell\'acqua' }
]

export function tuffoNuovo() {
  return {
    versione: 1,
    gambaAvanti: 'D',
    calibrazione: { bordo: null, cinque: null, metri: 5 },
    atleta: null,        // { punto: [x, y], t } — dove l'allenatore ha toccato l'atleta
    posa: null,          // { fps, da, a, modello, fotogrammi: [{ t, p: [x,y,v ×33] | null }] }
    eventi: {},          // id -> { i: indice fotogramma, auto: bool }
    correzioni: {}       // "i" -> { chiave: [x, y] }   chiave = indice LM o S/A/H/M
  }
}

// ---------------------------------------------------------------------------
// Accesso ai punti

export function creaLettore(tuffo, W, H) {
  const fotogrammi = tuffo.posa?.fotogrammi || []
  const corr = tuffo.correzioni || {}

  const grezzo = (i, k) => {
    const f = fotogrammi[i]
    if (!f || !f.p) return null
    return { x: f.p[k * 3] * W, y: f.p[k * 3 + 1] * H, v: f.p[k * 3 + 2] }
  }

  const corretto = (i, k) => {
    const c = corr[i]?.[k]
    return c ? { x: c[0] * W, y: c[1] * H, v: 1, manuale: true } : null
  }

  const medio = (i, a, b) => {
    const p = grezzo(i, a)
    const q = grezzo(i, b)
    if (!p || !q) return p || q
    return { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2, v: Math.min(p.v, q.v) }
  }

  const punto = (i, k) => {
    const c = corretto(i, k)
    if (c) return c
    if (k === 'S') return medio(i, LM.spallaS, LM.spallaD)
    if (k === 'A') return medio(i, LM.ancaS, LM.ancaD)
    if (k === 'H') return medio(i, LM.orecchioS, LM.orecchioD)
    if (k === 'M') return manoBassa(i)
    return grezzo(i, k)
  }

  // La mano che entra per prima: fra le due punte delle dita, la più bassa
  // nell'immagine. Se c'è la calibrazione, "bassa" è rispetto all'acqua.
  const manoBassa = (i) => {
    const a = grezzo(i, LM.ditoS)
    const b = grezzo(i, LM.ditoD)
    if (!a || !b) return a || b
    return a.y > b.y ? a : b
  }

  return { punto, n: fotogrammi.length, fotogrammi }
}

// ---------------------------------------------------------------------------
// Sistema di riferimento della vasca

// Dalla calibrazione: origine sul bordo a pelo d'acqua, asse X verso i 5 m,
// asse Y verso l'alto. Senza calibrazione si usa l'orizzontale dell'immagine
// e restano disponibili solo gli angoli.
export function riferimento(tuffo, W, H, direzioneDiRiserva = 1) {
  const c = tuffo.calibrazione || {}
  if (c.bordo && c.cinque && c.metri > 0) {
    const B = { x: c.bordo[0] * W, y: c.bordo[1] * H }
    const C = { x: c.cinque[0] * W, y: c.cinque[1] * H }
    const dx = C.x - B.x
    const dy = C.y - B.y
    const lung = Math.hypot(dx, dy)
    if (lung > 5) {
      const u = { x: dx / lung, y: dy / lung }
      let n = { x: u.y, y: -u.x }
      if (n.y > 0) n = { x: -n.x, y: -n.y }   // l'alto dell'immagine è y negativa
      const s = c.metri / lung                 // metri per pixel
      return {
        calibrato: true,
        B, u, n, s,
        aMetri: (p) => ({
          X: ((p.x - B.x) * u.x + (p.y - B.y) * u.y) * s,
          Y: ((p.x - B.x) * n.x + (p.y - B.y) * n.y) * s
        })
      }
    }
  }
  const u = { x: direzioneDiRiserva >= 0 ? 1 : -1, y: 0 }
  return {
    calibrato: false,
    B: { x: 0, y: 0 }, u, n: { x: 0, y: -1 }, s: null,
    // senza scala: "metri" finti in pixel, buoni solo per gli angoli
    aMetri: (p) => ({ X: p.x * u.x, Y: -p.y })
  }
}

// ---------------------------------------------------------------------------
// Riconoscimento degli eventi (proposte dell'IA, sempre correggibili)

const VIS_MIN = 0.5

function lunghezzaCorpo(L, indici) {
  const valori = []
  for (const i of indici) {
    const s = L.punto(i, 'S')
    const a = L.punto(i, 'A')
    const c1 = L.punto(i, LM.cavigliaS)
    const c2 = L.punto(i, LM.cavigliaD)
    if (!s || !a || !c1 || !c2) continue
    const c = { x: (c1.x + c2.x) / 2, y: (c1.y + c2.y) / 2 }
    valori.push(Math.hypot(s.x - a.x, s.y - a.y) + Math.hypot(a.x - c.x, a.y - c.y))
  }
  return mediana(valori)
}

function mediana(a) {
  if (!a.length) return null
  const s = [...a].sort((x, y) => x - y)
  const m = Math.floor(s.length / 2)
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2
}

export function validi(L) {
  const out = []
  for (let i = 0; i < L.n; i++) {
    const a = L.punto(i, 'A')
    const s = L.punto(i, 'S')
    if (a && s && a.v >= VIS_MIN && s.v >= VIS_MIN) out.push(i)
  }
  return out
}

// Quale gamba sta davanti: quella con la caviglia più avanti nel verso del tuffo.
export function gambaAnteriore(L, rif, i) {
  const s = L.punto(i, GAMBA.S.caviglia)
  const d = L.punto(i, GAMBA.D.caviglia)
  if (!s || !d) return null
  return rif.aMetri(s).X >= rif.aMetri(d).X ? 'S' : 'D'
}

export function direzioneStimata(L) {
  const v = validi(L)
  if (v.length < 2) return 1
  const a = L.punto(v[0], 'A')
  const b = L.punto(v[v.length - 1], 'A')
  return b.x >= a.x ? 1 : -1
}

export function proponiEventi(tuffo, W, H) {
  const L = creaLettore(tuffo, W, H)
  const rif = riferimento(tuffo, W, H, direzioneStimata(L))
  const v = validi(L)
  const out = {}
  if (v.length < 6) return out

  const corpo = lunghezzaCorpo(L, v.slice(0, 10)) || 100
  const X = (i, k) => {
    const p = L.punto(i, k)
    return p ? rif.aMetri(p).X : null
  }
  // le soglie sono in pixel: con la calibrazione X è in metri, si riconverte
  const px = (x) => (rif.calibrato ? x * rif.s : x)

  // Posizione: ultimo fotogramma prima che le anche partano davvero in avanti
  // (tre fotogrammi di fila oltre la soglia, per non scattare sul tremolio).
  const base = mediana(v.slice(0, 5).map(i => X(i, 'A')))
  const soglia = px(0.04 * corpo)
  let partenza = null
  for (let k = 0; k + 2 < v.length; k++) {
    const ok = [0, 1, 2].every(j => {
      const x = X(v[k + j], 'A')
      return x != null && Math.abs(x - base) > soglia
    })
    if (ok) { partenza = k; break }
  }
  const iPos = partenza != null ? v[Math.max(0, partenza - 1)] : v[0]
  out.posizione = { i: iPos, auto: true }

  // Stacco: il piede anteriore è l'ultimo a lasciare il blocco.
  const anteriore = gambaAnteriore(L, rif, iPos) || tuffo.gambaAvanti || 'D'
  const g = GAMBA[anteriore]
  const p0 = L.punto(iPos, g.punta)
  if (p0) {
    const sogliaPiede = 0.06 * corpo
    let lascia = null
    for (const i of v) {
      if (i <= iPos) continue
      const a = L.punto(i, g.punta)
      const b = L.punto(i + 1, g.punta)
      if (!a || !b) continue
      const via = (q) => Math.hypot(q.x - p0.x, q.y - p0.y) > sogliaPiede
      if (via(a) && via(b)) { lascia = i; break }
    }
    if (lascia != null) out.stacco = { i: Math.max(iPos, lascia - 1), auto: true }
  }

  // Ingressi: servono la linea d'acqua, cioè la calibrazione.
  if (rif.calibrato && out.stacco) {
    for (let i = out.stacco.i + 1; i < L.n; i++) {
      const m = L.punto(i, 'M')
      if (m && rif.aMetri(m).Y <= 0) { out.mani = { i, auto: true }; break }
    }
    if (out.mani) {
      for (let i = out.mani.i; i < L.n; i++) {
        const a = L.punto(i, 'A')
        if (a && rif.aMetri(a).Y <= 0) { out.anche = { i, auto: true }; break }
      }
    }
  }
  return out
}

// ---------------------------------------------------------------------------
// Misure

// Testa: angolo fra l'asse del tronco (anche→spalle) e la linea spalle→testa.
// 0° = testa in linea col tronco. Positivo = flessa (mento verso il petto),
// negativo = estesa. Il davanti del corpo lo dice il naso.
export function angoloTesta(L, i) {
  const S = L.punto(i, 'S')
  const A = L.punto(i, 'A')
  const T = L.punto(i, 'H')
  const N = L.punto(i, LM.naso)
  if (!S || !A || !T) return null
  const a = { x: S.x - A.x, y: S.y - A.y }
  const b = { x: T.x - S.x, y: T.y - S.y }
  const ang = angoloFra(a, b)
  if (ang == null) return null
  if (!N) return { valore: Math.abs(ang), punti: [A, S, T], vis: Math.min(S.v, A.v, T.v) }
  const f = { x: N.x - T.x, y: N.y - T.y }
  const segnoB = Math.sign(a.x * b.y - a.y * b.x)
  const segnoF = Math.sign(a.x * f.y - a.y * f.x)
  const valore = Math.abs(ang) * (segnoB === segnoF ? 1 : -1)
  return { valore, punti: [A, S, T], vis: Math.min(S.v, A.v, T.v, N.v) }
}

function angoloFra(a, b) {
  const na = Math.hypot(a.x, a.y)
  const nb = Math.hypot(b.x, b.y)
  if (!na || !nb) return null
  const c = Math.max(-1, Math.min(1, (a.x * b.x + a.y * b.y) / (na * nb)))
  return (Math.acos(c) * 180) / Math.PI
}

// Minimi quadrati: polinomio di grado 1 o 2
function adatta(ts, ys, grado) {
  const n = ts.length
  const m = grado + 1
  const A = Array.from({ length: m }, () => new Array(m).fill(0))
  const b = new Array(m).fill(0)
  for (let k = 0; k < n; k++) {
    const pot = [1]
    for (let j = 1; j < m; j++) pot.push(pot[j - 1] * ts[k])
    for (let r = 0; r < m; r++) {
      b[r] += pot[r] * ys[k]
      for (let c = 0; c < m; c++) A[r][c] += pot[r] * pot[c]
    }
  }
  // eliminazione di Gauss
  for (let c = 0; c < m; c++) {
    let p = c
    for (let r = c + 1; r < m; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r
    ;[A[c], A[p]] = [A[p], A[c]]
    ;[b[c], b[p]] = [b[p], b[c]]
    if (Math.abs(A[c][c]) < 1e-12) return null
    for (let r = c + 1; r < m; r++) {
      const f = A[r][c] / A[c][c]
      for (let k = c; k < m; k++) A[r][k] -= f * A[c][k]
      b[r] -= f * b[c]
    }
  }
  const x = new Array(m).fill(0)
  for (let r = m - 1; r >= 0; r--) {
    let s = b[r]
    for (let k = r + 1; k < m; k++) s -= A[r][k] * x[k]
    x[r] = s / A[r][r]
  }
  return x
}

// Istante (frazione di fotogramma) in cui un punto attraversa il pelo
// dell'acqua, interpolando fra il fotogramma prima e quello dopo.
function attraversamento(L, rif, i, chiave) {
  const p1 = L.punto(i, chiave)
  const p0 = L.punto(i - 1, chiave)
  if (!p1) return null
  const m1 = rif.aMetri(p1)
  if (!p0) return { X: m1.X, frazione: 0 }
  const m0 = rif.aMetri(p0)
  if (m0.Y <= 0 || m0.Y === m1.Y) return { X: m1.X, frazione: 0 }
  const f = m0.Y / (m0.Y - m1.Y)      // 0 = fotogramma prima, 1 = questo
  return { X: m0.X + f * (m1.X - m0.X), frazione: f }
}

// Calcola la scheda completa. Ogni voce ha: valore, unità, fotogramma su cui
// si misura, affidabilità (0–1), punti da correggere a mano.
export function calcolaScheda(tuffo, W, H) {
  const L = creaLettore(tuffo, W, H)
  const rif = riferimento(tuffo, W, H, direzioneStimata(L))
  const ev = tuffo.eventi || {}
  const fps = tuffo.posa?.fps || 60
  const voci = []
  const avvisi = []

  const voce = (o) => voci.push({ unita: '', valore: null, vis: null, ...o })

  // --- controlli sulla ripresa, prima delle misure
  if (L.n) {
    const trovati = L.fotogrammi.filter(f => f.p).length
    if (trovati / L.n < 0.7) {
      avvisi.push(
        `L'IA ha seguito l'atleta solo in ${trovati} fotogrammi su ${L.n}. ` +
        'Di solito vuol dire atleta piccolo nell\'inquadratura, coperto da altre persone o fuori campo.'
      )
    }
  }
  if (!ev.posizione) avvisi.push('Posizione sul blocco non trovata: portati sul fotogramma giusto e premi "qui".')
  else if (!ev.stacco) avvisi.push('Stacco non trovato: l\'IA non vede il piede lasciare il blocco. Segnalo a mano con "qui".')
  if (!rif.calibrato) avvisi.push('Senza calibrazione mancano ingressi, distanze e velocità: restano gli angoli.')

  // Vista laterale? Di profilo le due spalle quasi si sovrappongono; di tre
  // quarti o di fronte si allargano. Con la camera di sbieco gli angoli nel
  // piano dell'immagine NON sono gli angoli veri del corpo.
  let fattoreVista = 1
  const iV = ev.posizione?.i
  if (iV != null) {
    const s1 = L.punto(iV, LM.spallaS)
    const s2 = L.punto(iV, LM.spallaD)
    const S = L.punto(iV, 'S')
    const A = L.punto(iV, 'A')
    if (s1 && s2 && S && A) {
      const tronco = Math.hypot(S.x - A.x, S.y - A.y)
      const larghezza = Math.hypot(s1.x - s2.x, s1.y - s2.y)
      if (tronco > 0 && larghezza / tronco > 0.5) {
        fattoreVista = 0.45
        avvisi.push(
          'La ripresa non sembra di lato: le spalle si vedono larghe. Gli angoli misurati ' +
          'sull\'immagine sono deformati e non vanno confrontati con altre prove. ' +
          'Serve la camera perpendicolare alla corsia, con l\'atleta di profilo.'
        )
      }
    }
  }

  // --- posizione sul blocco
  const iP = ev.posizione?.i
  let anteriore = null
  if (iP != null) {
    anteriore = gambaAnteriore(L, rif, iP)
    if (anteriore && tuffo.gambaAvanti && anteriore !== tuffo.gambaAvanti) {
      avvisi.push(
        `La gamba avanti sembra la ${anteriore === 'D' ? 'destra' : 'sinistra'}, ` +
        `nell'anagrafica è la ${tuffo.gambaAvanti === 'D' ? 'destra' : 'sinistra'}. ` +
        'Controlla il fotogramma: in profilo l\'IA scambia spesso destra e sinistra.'
      )
    }
    const ant = GAMBA[anteriore || tuffo.gambaAvanti || 'D']
    const post = GAMBA[(anteriore || tuffo.gambaAvanti || 'D') === 'D' ? 'S' : 'D']
    const S = L.punto(iP, 'S')
    const A = L.punto(iP, 'A')
    const Ka = L.punto(iP, ant.ginocchio)
    const Ca = L.punto(iP, ant.caviglia)
    const Kp = L.punto(iP, post.ginocchio)
    const Cp = L.punto(iP, post.caviglia)

    voce({
      id: 'anca', gruppo: 'Sul blocco', nome: 'Anca', unita: '°', evento: 'posizione', i: iP,
      definizione: 'spalle – anche – ginocchio anteriore',
      valore: S && A && Ka ? angolo3(S, A, Ka) : null,
      vis: minVis(S, A, Ka), correggi: ['S', 'A', ant.ginocchio], disegno: S && A && Ka ? [S, A, Ka] : null
    })
    voce({
      id: 'ginocchioAnt', gruppo: 'Sul blocco', nome: 'Ginocchio anteriore', unita: '°', evento: 'posizione', i: iP,
      definizione: 'anche – ginocchio – caviglia, gamba davanti',
      valore: A && Ka && Ca ? angolo3(A, Ka, Ca) : null,
      vis: minVis(A, Ka, Ca), correggi: ['A', ant.ginocchio, ant.caviglia], disegno: A && Ka && Ca ? [A, Ka, Ca] : null
    })
    voce({
      id: 'ginocchioPost', gruppo: 'Sul blocco', nome: 'Ginocchio posteriore', unita: '°', evento: 'posizione', i: iP,
      definizione: 'anche – ginocchio – caviglia, gamba dietro',
      valore: A && Kp && Cp ? angolo3(A, Kp, Cp) : null,
      vis: minVis(A, Kp, Cp), correggi: ['A', post.ginocchio, post.caviglia], disegno: A && Kp && Cp ? [A, Kp, Cp] : null
    })
    voce({
      id: 'bacino', gruppo: 'Sul blocco', nome: 'Anche dal bordo', unita: 'cm', evento: 'posizione', i: iP,
      definizione: 'distanza orizzontale anche – bordo vasca; negativo = dietro il bordo',
      valore: rif.calibrato && A ? rif.aMetri(A).X * 100 : null,
      vis: minVis(A), correggi: ['A'], serveCalibrazione: !rif.calibrato
    })
    const th = angoloTesta(L, iP)
    voce({
      id: 'testaPos', gruppo: 'Sul blocco', nome: 'Testa', unita: '°', evento: 'posizione', i: iP,
      definizione: 'tronco – linea spalle-testa; + flessa, − estesa',
      valore: th?.valore ?? null, vis: th?.vis ?? null, correggi: ['H'], disegno: th?.punti || null
    })
  }

  // --- stacco e volo
  const iS = ev.stacco?.i
  const iM = ev.mani?.i
  if (iS != null) {
    const th = angoloTesta(L, iS)
    voce({
      id: 'testaStacco', gruppo: 'Stacco e volo', nome: 'Testa allo stacco', unita: '°', evento: 'stacco', i: iS,
      definizione: 'tronco – linea spalle-testa; + flessa, − estesa',
      valore: th?.valore ?? null, vis: th?.vis ?? null, correggi: ['H'], disegno: th?.punti || null
    })
  }

  let volo = null
  if (iS != null && iM != null && iM - iS >= 4) {
    const ts = []
    const xs = []
    const ys = []
    const vis = []
    for (let i = iS; i <= iM; i++) {
      const a = L.punto(i, 'A')
      if (!a || a.v < VIS_MIN) continue
      const m = rif.aMetri(a)
      ts.push((i - iS) / fps)
      xs.push(m.X)
      ys.push(m.Y)
      vis.push(a.v)
    }
    if (ts.length >= 4) {
      const cx = adatta(ts, xs, 1)
      const cy = adatta(ts, ys, 2)
      if (cx && cy) {
        const durata = (iM - iS) / fps
        const vx = cx[1]
        const vy = cy[1]
        const gStimata = -2 * cy[2]
        const tV = cy[2] < 0 ? -cy[1] / (2 * cy[2]) : null
        const yMax = tV != null && tV > 0 && tV < durata
          ? cy[0] + cy[1] * tV + cy[2] * tV * tV
          : Math.max(...ys)
        volo = { cx, cy, durata, ts, iS, iM }
        const visVolo = mediana(vis)

        // controllo di coerenza: la parabola delle anche deve "cadere" con g
        let gOk = null
        if (rif.calibrato) {
          gOk = gStimata > 7 && gStimata < 12.5
          if (!gOk) {
            avvisi.push(
              `La parabola delle anche cade con g = ${gStimata.toFixed(1)} m/s² invece di 9,8: ` +
              'calibrazione, fps o inseguimento non tornano. Le misure del volo sono da prendere con le pinze.'
            )
          }
        }
        const visG = gOk === false ? Math.min(visVolo, 0.4) : visVolo

        voce({
          id: 'angoloStacco', gruppo: 'Stacco e volo', nome: 'Angolo di stacco', unita: '°', evento: 'stacco', i: iS,
          definizione: 'direzione della velocità delle anche allo stacco, sull\'orizzontale',
          valore: (Math.atan2(vy, vx) * 180) / Math.PI, vis: visG
        })
        voce({
          id: 'velStacco', gruppo: 'Stacco e volo', nome: 'Velocità di stacco', unita: 'm/s', evento: 'stacco', i: iS,
          definizione: 'velocità delle anche allo stacco (centro di massa approssimato)',
          valore: rif.calibrato ? Math.hypot(vx, vy) : null, vis: visG, serveCalibrazione: !rif.calibrato
        })
        voce({
          id: 'durataVolo', gruppo: 'Stacco e volo', nome: 'Durata del volo', unita: 's', evento: 'mani', i: iM,
          definizione: 'dallo stacco all\'ingresso delle mani, dai fotogrammi',
          valore: durata, vis: 1
        })
        voce({
          id: 'altezzaMax', gruppo: 'Stacco e volo', nome: 'Altezza massima anche', unita: 'm', evento: 'stacco', i: iS,
          definizione: 'vertice della parabola delle anche, sopra l\'acqua',
          valore: rif.calibrato ? yMax : null, vis: visG, serveCalibrazione: !rif.calibrato
        })
      }
    }
  }

  // --- ingresso
  if (iM != null) {
    let xMani = null
    if (rif.calibrato) {
      const at = attraversamento(L, rif, iM, 'M')
      xMani = at?.X ?? null
    }
    const M = L.punto(iM, 'M')
    voce({
      id: 'distanza', gruppo: 'Ingresso', nome: 'Distanza d\'ingresso', unita: 'm', evento: 'mani', i: iM,
      definizione: 'bordo vasca – primo contatto delle dita, interpolato fra due fotogrammi',
      valore: xMani, vis: minVis(M), correggi: ['M'], serveCalibrazione: !rif.calibrato
    })

    const A = L.punto(iM, 'A')
    const S = L.punto(iM, 'S')
    if (A && M) {
      const ma = rif.aMetri(A)
      const mm = rif.aMetri(M)
      const dX = mm.X - ma.X
      const dY = ma.Y - mm.Y
      voce({
        id: 'angoloCorpo', gruppo: 'Ingresso', nome: 'Angolo del corpo', unita: '°', evento: 'mani', i: iM,
        definizione: 'linea anche – dita sull\'orizzontale, all\'ingresso delle mani',
        valore: (Math.atan2(dY, Math.abs(dX)) * 180) / Math.PI,
        vis: minVis(A, M), correggi: ['A', 'M'], disegno: [A, M]
      })
    }
    if (A && S && M) {
      const a = angolo3(A, S, M)
      voce({
        id: 'allineamento', gruppo: 'Ingresso', nome: 'Braccia – tronco', unita: '°', evento: 'mani', i: iM,
        definizione: 'quanto manca alla linea retta anche – spalle – dita (0° = streamline)',
        valore: a == null ? null : 180 - a,
        vis: minVis(A, S, M), correggi: ['A', 'S', 'M'], disegno: [A, S, M]
      })
    }
    const th = angoloTesta(L, iM)
    voce({
      id: 'testaIngresso', gruppo: 'Ingresso', nome: 'Testa all\'ingresso', unita: '°', evento: 'mani', i: iM,
      definizione: 'tronco – linea spalle-testa; + flessa, − estesa',
      valore: th?.valore ?? null, vis: th?.vis ?? null, correggi: ['H'], disegno: th?.punti || null
    })

    const iA = ev.anche?.i
    if (iA != null && rif.calibrato && xMani != null) {
      const at = attraversamento(L, rif, iA, 'A')
      voce({
        id: 'bucoUnico', gruppo: 'Ingresso', nome: 'Buco unico', unita: 'cm', evento: 'anche', i: iA,
        definizione: 'dove entrano le anche meno dove sono entrate le dita; vicino a 0 = un solo buco',
        valore: at ? (at.X - xMani) * 100 : null,
        vis: minVis(L.punto(iA, 'A')), correggi: ['A']
      })
    }
  }

  if (fattoreVista < 1) {
    for (const v of voci) {
      if (v.unita === '°' && v.vis != null) v.vis = Math.min(v.vis, fattoreVista)
    }
  }
  return { voci, avvisi, volo, rif, anteriore }
}

function minVis(...p) {
  const v = p.filter(Boolean).map(x => x.v)
  if (v.length < p.length) return null
  return Math.min(...v)
}

// Giudizio sull'affidabilità di una misura, dalla visibilità dei punti
export function affidabilita(vis) {
  if (vis == null) return 'manca'
  if (vis >= 0.8) return 'buona'
  if (vis >= 0.5) return 'verifica'
  return 'incerta'
}
