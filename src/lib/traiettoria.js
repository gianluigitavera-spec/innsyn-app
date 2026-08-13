// Percorso di un punto nel tempo — la traiettoria della mano, del piede,
// dell'anca.
//
// Due problemi da risolvere, e il secondo è quello che conta davvero:
//
// 1. La velocità lungo il percorso. È la derivata della posizione: quanto
//    spazio in quanto tempo. Serve a colorare il percorso e a vedere dove
//    la mano accelera e dove si ferma.
//
// 2. Rispetto a cosa si guarda il percorso. Questa non è una questione
//    tecnica, è la domanda che decide cosa stai misurando:
//
//    - riferimento VASCA (punto fisso: piastrella, galleggiante, bordo)
//      Il percorso è quello vero nell'acqua. La mano scivola all'indietro
//      pochissimo: è lì che si legge quanto la presa fa presa.
//
//    - riferimento NUOTATORE (punto sul corpo: anca o spalla)
//      Il percorso è quello che vede il nuotatore. È la forma a S dei
//      manuali, ed è quella che si riconosce a colpo d'occhio.
//
//    - nessun riferimento
//      Va bene solo con la camera immobile su cavalletto. Con un carrello
//      spinto a mano non va bene nemmeno se il carrello "segue" il
//      nuotatore: la spinta non è mai perfettamente uniforme, e quello che
//      resta è rumore che finisce dentro la velocità.

export function costruisciPercorso(fotogrammi, { conRiferimento = false, scala = null } = {}) {
  if (!fotogrammi?.length) return []

  const rif0 = conRiferimento ? fotogrammi[0].punti[1] : null
  const punti = fotogrammi.map(f => {
    const p = f.punti[0]
    if (!conRiferimento) return { t: f.t, x: p.x, y: p.y, punteggio: Math.min(...(f.punteggi || [1])) }
    const r = f.punti[1]
    // sottrazione del movimento della camera
    return {
      t: f.t,
      x: p.x - (r.x - rif0.x),
      y: p.y - (r.y - rif0.y),
      punteggio: Math.min(...(f.punteggi || [1]))
    }
  })

  // velocità: differenze centrate, meno rumorose di quelle in avanti
  for (let i = 0; i < punti.length; i++) {
    const a = punti[Math.max(0, i - 1)]
    const b = punti[Math.min(punti.length - 1, i + 1)]
    const dt = b.t - a.t
    if (!dt) { punti[i].v = 0; continue }
    const dx = b.x - a.x
    const dy = b.y - a.y
    const d = Math.hypot(dx, dy)          // in unità normalizzate
    punti[i].v = d / dt
    punti[i].vms = scala ? (d * scala) / dt : null
  }
  return punti
}

// Lisciatura leggera: l'inseguimento fa saltellare la velocità di un
// pixel a fotogramma, e a occhio sembra rumore vero. Media mobile su tre.
export function liscia(percorso, finestra = 3) {
  if (percorso.length < finestra) return percorso
  const r = Math.floor(finestra / 2)
  return percorso.map((p, i) => {
    let s = 0, n = 0
    for (let k = Math.max(0, i - r); k <= Math.min(percorso.length - 1, i + r); k++) {
      s += percorso[k].v; n++
    }
    return { ...p, v: s / n }
  })
}

export function estremiVelocita(percorso) {
  const v = percorso.map(p => p.v).filter(x => Number.isFinite(x))
  if (!v.length) return { min: 0, max: 1 }
  return { min: Math.min(...v), max: Math.max(...v) }
}

// Colore dal lento al veloce: acqua -> menta -> ambra.
export function coloreVelocita(v, min, max) {
  const q = max > min ? (v - min) / (max - min) : 0
  const tappe = [
    [0.0, [43, 163, 199]],
    [0.5, [52, 211, 153]],
    [1.0, [245, 165, 36]]
  ]
  for (let i = 0; i < tappe.length - 1; i++) {
    const [q0, c0] = tappe[i]
    const [q1, c1] = tappe[i + 1]
    if (q <= q1 || i === tappe.length - 2) {
      const f = q1 === q0 ? 0 : Math.max(0, Math.min(1, (q - q0) / (q1 - q0)))
      const c = c0.map((x, k) => Math.round(x + (c1[k] - x) * f))
      return `rgb(${c[0]},${c[1]},${c[2]})`
    }
  }
  return '#2ba3c7'
}

export function statisticheTraiettoria(percorso, scala) {
  if (!percorso.length) return null
  let lunghezza = 0
  for (let i = 1; i < percorso.length; i++) {
    lunghezza += Math.hypot(percorso[i].x - percorso[i - 1].x, percorso[i].y - percorso[i - 1].y)
  }
  const { min, max } = estremiVelocita(percorso)
  const piuVeloce = percorso.reduce((a, p) => (p.v > a.v ? p : a), percorso[0])
  const piuLento = percorso.reduce((a, p) => (p.v < a.v ? p : a), percorso[0])
  return {
    durata: percorso[percorso.length - 1].t - percorso[0].t,
    lunghezza,
    lunghezzaM: scala ? lunghezza * scala : null,
    vMax: max,
    vMaxMs: scala ? max * scala : null,
    vMin: min,
    tMax: piuVeloce.t,
    tMin: piuLento.t,
    n: percorso.length
  }
}
