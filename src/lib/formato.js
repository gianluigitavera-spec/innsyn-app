// Tempi sempre nel formato del tabellone: m:ss.cc oppure ss.cc

export function tempo(s, { segno = false } = {}) {
  if (s == null || Number.isNaN(s)) return '—'
  const neg = s < 0
  const v = Math.abs(s)
  const min = Math.floor(v / 60)
  const sec = v - min * 60
  const testo = min > 0
    ? `${min}:${sec.toFixed(2).padStart(5, '0')}`
    : sec.toFixed(2)
  if (neg) return `-${testo}`
  return segno ? `+${testo}` : testo
}

export function num(v, dec = 2) {
  if (v == null || Number.isNaN(v)) return '—'
  return v.toFixed(dec)
}

export function metri(v) {
  if (v == null || Number.isNaN(v)) return '—'
  return `${v.toFixed(1)} m`
}

// Divide il tempo per mostrare i centesimi più piccoli, come sul tabellone.
export function tempoParti(s) {
  const t = tempo(s)
  if (t === '—') return { grande: '—', piccolo: '' }
  const i = t.lastIndexOf('.')
  if (i < 0) return { grande: t, piccolo: '' }
  return { grande: t.slice(0, i), piccolo: t.slice(i) }
}
