// I punti sono salvati normalizzati (0–1) rispetto al riquadro del video,
// così sopravvivono a ridimensionamenti e cambi di schermo. Gli angoli però
// vanno calcolati in pixel veri, altrimenti l'aspetto del video li deforma.

export function aPixel(p, larghezza, altezza) {
  return { x: p.x * larghezza, y: p.y * altezza }
}

export function angolo3(a, b, c) {
  // angolo nel vertice b
  const v1 = { x: a.x - b.x, y: a.y - b.y }
  const v2 = { x: c.x - b.x, y: c.y - b.y }
  const n1 = Math.hypot(v1.x, v1.y)
  const n2 = Math.hypot(v2.x, v2.y)
  if (!n1 || !n2) return null
  let cos = (v1.x * v2.x + v1.y * v2.y) / (n1 * n2)
  cos = Math.max(-1, Math.min(1, cos))
  return (Math.acos(cos) * 180) / Math.PI
}

export function angoloOrizzontale(a, b) {
  // inclinazione del segmento a→b rispetto all'orizzontale, 0–90°
  const dx = b.x - a.x
  const dy = b.y - a.y
  if (!dx && !dy) return null
  const g = (Math.atan2(Math.abs(dy), Math.abs(dx)) * 180) / Math.PI
  return g
}

export function distanzaPx(a, b) {
  return Math.hypot(b.x - a.x, b.y - a.y)
}

// Calcola il valore di una misura a partire dai punti e dalla calibrazione.
export function valoreMisura(tipo, punti, larghezza, altezza, scala) {
  const p = punti.map(x => aPixel(x, larghezza, altezza))
  if (tipo === 'angolo3' && p.length === 3) return angolo3(p[0], p[1], p[2])
  if (tipo === 'orizzontale' && p.length === 2) return angoloOrizzontale(p[0], p[1])
  if (tipo === 'freccia') return null
  if (tipo === 'distanza' && p.length === 2) {
    if (!scala) return null
    return distanzaPx(p[0], p[1]) * scala
  }
  return null
}

export function puntiRichiesti(tipo) {
  if (tipo === 'angolo3') return 3
  if (tipo === 'freccia') return 2
  if (tipo === 'traiettoria') return 1
  if (tipo === 'traiettoria_vasca') return 2
  if (tipo === 'traiettoria_corpo') return 2
  if (tipo === 'linea') return 2
  return 2
}

// Scala in metri per pixel, da due punti a distanza nota.
export function calcolaScala(calibrazione, larghezza, altezza) {
  if (!calibrazione || !calibrazione.punti || calibrazione.punti.length !== 2) return null
  if (!calibrazione.metri) return null
  const [a, b] = calibrazione.punti.map(p => aPixel(p, larghezza, altezza))
  const px = distanzaPx(a, b)
  if (!px) return null
  return calibrazione.metri / px
}
