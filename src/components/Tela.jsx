import { useEffect, useRef, useState } from 'react'
import { aPixel, valoreMisura, puntiRichiesti } from '../lib/geometria'
import { estremiVelocita, coloreVelocita } from '../lib/traiettoria'

const COLORE = {
  fatta: '#2ba3c7',
  attiva: '#f5a524',
  calibra: '#9b7de0',
  testo: '#ffffff'
}

export default function Tela({
  videoRef,
  attiva,
  strumento,          // { tipo, misuraId, nome } oppure null
  annotazioni,
  calibrazione,
  scala,
  onCompleta,
  onCompletaCalibrazione
}) {
  const canvasRef = useRef(null)
  const [box, setBox] = useState(null)
  const [punti, setPunti] = useState([])

  // Il canvas insegue esattamente il riquadro in cui il video è disegnato
  useEffect(() => {
    const misura = () => {
      const v = videoRef.current
      const palco = v?.parentElement
      if (!v || !palco) return
      const rv = v.getBoundingClientRect()
      const rp = palco.getBoundingClientRect()
      if (!rv.width || !rv.height) return   // scheda nascosta: non azzerare il riquadro
      setBox({
        left: rv.left - rp.left,
        top: rv.top - rp.top,
        width: rv.width,
        height: rv.height
      })
    }
    misura()
    const ro = new ResizeObserver(misura)
    if (videoRef.current) ro.observe(videoRef.current)
    window.addEventListener('resize', misura)
    const id = setInterval(misura, 500)
    return () => {
      ro.disconnect()
      window.removeEventListener('resize', misura)
      clearInterval(id)
    }
  }, [videoRef])

  useEffect(() => { setPunti([]) }, [strumento])

  // Disegno
  useEffect(() => {
    const c = canvasRef.current
    if (!c || !box) return
    const dpr = window.devicePixelRatio || 1
    c.width = box.width * dpr
    c.height = box.height * dpr
    const g = c.getContext('2d')
    g.setTransform(dpr, 0, 0, dpr, 0, 0)
    g.clearRect(0, 0, box.width, box.height)

    disegnaTutto(g, box, annotazioni, calibrazione)

    if (punti.length) {
      disegnaInCorso(g, punti, box, COLORE.attiva)
    }
  }, [annotazioni, calibrazione, punti, box, scala])

  if (!box) return null

  const clic = (e) => {
    if (!attiva || !strumento) return
    const r = canvasRef.current.getBoundingClientRect()
    const p = {
      x: (e.clientX - r.left) / r.width,
      y: (e.clientY - r.top) / r.height
    }
    const serve = strumento.tipo === 'calibrazione'
      ? 2
      : puntiRichiesti(strumento.tipo)
    const nuovi = [...punti, p]

    if (nuovi.length < serve) {
      setPunti(nuovi)
      return
    }

    if (strumento.tipo === 'calibrazione') {
      onCompletaCalibrazione(nuovi)
    } else {
      const valore = valoreMisura(strumento.tipo, nuovi, box.width, box.height, scala)
      onCompleta({ punti: nuovi, valore })
    }
    setPunti([])
  }

  return (
    <canvas
      ref={canvasRef}
      className={'tela' + (attiva && strumento ? ' armata' : '')}
      style={{
        left: box.left,
        top: box.top,
        width: box.width,
        height: box.height
      }}
      onPointerDown={clic}
    />
  )
}

export function disegnaTutto(g, box, annotazioni, calibrazione, k = 1) {
  if (calibrazione?.punti?.length === 2) {
    disegnaSegmento(g, calibrazione.punti, box, COLORE.calibra,
      calibrazione.metri ? `${calibrazione.metri} m` : 'calibrazione', k)
  }
  for (const an of annotazioni || []) {
    const colore = an.incerto ? '#ef5350' : an.viva ? '#34d399' : COLORE.fatta
    disegnaAnnotazione(g, an, box, colore, k)
  }
}

function px(p, box) {
  return aPixel(p, box.width, box.height)
}

function disegnaSegmento(g, punti, box, colore, testo, k = 1) {
  const [a, b] = punti.map(p => px(p, box))
  g.strokeStyle = colore
  g.lineWidth = 2 * k
  g.beginPath()
  g.moveTo(a.x, a.y)
  g.lineTo(b.x, b.y)
  g.stroke()
  pallino(g, a, colore, k)
  pallino(g, b, colore, k)
  if (testo) etichetta(g, (a.x + b.x) / 2, (a.y + b.y) / 2, testo, colore, k)
}

function disegnaPercorso(g, an, box, k = 1) {
  const perc = an.percorso || []
  if (perc.length < 2) return
  const { min, max } = estremiVelocita(perc)

  // il nastro: ogni tratto colorato dalla sua velocità
  for (let i = 1; i < perc.length; i++) {
    const a = px(perc[i - 1], box)
    const b = px(perc[i], box)
    g.strokeStyle = coloreVelocita(perc[i].v, min, max)
    g.lineWidth = 4 * k
    g.lineCap = 'round'
    g.beginPath()
    g.moveTo(a.x, a.y)
    g.lineTo(b.x, b.y)
    g.stroke()
  }
  g.lineCap = 'butt'

  // assi di riferimento sul punto di partenza
  const p0 = px(perc[0], box)
  g.save()
  g.setLineDash([5 * k, 5 * k])
  g.strokeStyle = 'rgba(255,255,255,0.35)'
  g.lineWidth = 1 * k
  g.beginPath()
  g.moveTo(0, p0.y); g.lineTo(box.width, p0.y)
  g.moveTo(p0.x, 0); g.lineTo(p0.x, box.height)
  g.stroke()
  g.restore()

  // dove sta il punto adesso
  if (an.indiceCorrente != null && perc[an.indiceCorrente]) {
    const q = px(perc[an.indiceCorrente], box)
    g.fillStyle = '#ffffff'
    g.beginPath()
    g.arc(q.x, q.y, 5 * k, 0, Math.PI * 2)
    g.fill()
    g.strokeStyle = '#0b1116'
    g.lineWidth = 2 * k
    g.stroke()
  }
}

function disegnaAnnotazione(g, an, box, colore, k = 1) {
  if (an.tipo === 'traiettoria') {
    disegnaPercorso(g, an, box, k)
    return
  }
  const p = an.punti.map(x => px(x, box))
  g.strokeStyle = colore
  g.lineWidth = 2 * k
  g.beginPath()
  g.moveTo(p[0].x, p[0].y)
  for (let i = 1; i < p.length; i++) g.lineTo(p[i].x, p[i].y)
  g.stroke()
  p.forEach(q => pallino(g, q, colore, k))

  if (an.tipo === 'freccia' && p.length === 2) {
    punta(g, p[0], p[1], colore, k)
    return
  }

  if (an.tipo === 'angolo3' && p.length === 3) {
    arco(g, p[0], p[1], p[2], colore, k)
    etichetta(g, p[1].x, p[1].y - 16 * k, formatta(an), colore, k)
  } else if (p.length >= 2) {
    // per l'inclinazione mostriamo anche l'orizzontale di riferimento
    if (an.tipo === 'orizzontale') {
      g.save()
      g.setLineDash([4, 4])
      g.strokeStyle = 'rgba(255,255,255,0.45)'
      g.lineWidth = 1 * k
      g.beginPath()
      g.moveTo(p[0].x - 30 * k, p[0].y)
      g.lineTo(p[1].x + 30 * k, p[0].y)
      g.stroke()
      g.restore()
    }
    etichetta(g, (p[0].x + p[1].x) / 2, (p[0].y + p[1].y) / 2 - 14 * k, formatta(an), colore, k)
  }
}

function disegnaInCorso(g, punti, box, colore) {
  const p = punti.map(x => px(x, box))
  g.strokeStyle = colore
  g.lineWidth = 2
  g.setLineDash([5, 4])
  if (p.length > 1) {
    g.beginPath()
    g.moveTo(p[0].x, p[0].y)
    for (let i = 1; i < p.length; i++) g.lineTo(p[i].x, p[i].y)
    g.stroke()
  }
  g.setLineDash([])
  p.forEach(q => pallino(g, q, colore))
}

function punta(g, a, b, colore, k = 1) {
  const ang = Math.atan2(b.y - a.y, b.x - a.x)
  const L = 16 * k
  g.strokeStyle = colore
  g.fillStyle = colore
  g.lineWidth = 3 * k
  g.beginPath()
  g.moveTo(a.x, a.y)
  g.lineTo(b.x, b.y)
  g.stroke()
  g.beginPath()
  g.moveTo(b.x, b.y)
  g.lineTo(b.x - L * Math.cos(ang - 0.42), b.y - L * Math.sin(ang - 0.42))
  g.lineTo(b.x - L * Math.cos(ang + 0.42), b.y - L * Math.sin(ang + 0.42))
  g.closePath()
  g.fill()
}

function pallino(g, p, colore, k = 1) {
  g.fillStyle = colore
  g.beginPath()
  g.arc(p.x, p.y, 4 * k, 0, Math.PI * 2)
  g.fill()
  g.strokeStyle = 'rgba(0,0,0,0.55)'
  g.lineWidth = 1 * k
  g.stroke()
}

function arco(g, a, b, c, colore, k = 1) {
  const r = Math.min(34 * k, Math.hypot(a.x - b.x, a.y - b.y) * 0.5)
  const a1 = Math.atan2(a.y - b.y, a.x - b.x)
  const a2 = Math.atan2(c.y - b.y, c.x - b.x)
  g.strokeStyle = colore
  g.lineWidth = 1.5 * k
  g.beginPath()
  g.arc(b.x, b.y, r, a1, a2, differenzaAntioraria(a1, a2))
  g.stroke()
}

function differenzaAntioraria(a1, a2) {
  let d = a2 - a1
  while (d < -Math.PI) d += Math.PI * 2
  while (d > Math.PI) d -= Math.PI * 2
  return d < 0
}

function etichetta(g, x, y, testo, colore, k = 1) {
  if (!testo) return
  g.font = `600 ${13 * k}px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace`
  const w = g.measureText(testo).width + 10 * k
  g.fillStyle = 'rgba(11,17,22,0.82)'
  g.beginPath()
  g.roundRect(x - w / 2, y - 10 * k, w, 20 * k, 4 * k)
  g.fill()
  g.strokeStyle = colore
  g.lineWidth = 1 * k
  g.stroke()
  g.fillStyle = COLORE.testo
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.fillText(testo, x, y)
}

function formatta(an) {
  if (an.valore == null) return an.nome || ''
  const u = an.unita || (an.tipo === 'distanza' ? 'm' : '°')
  return u === 'm' ? `${an.valore.toFixed(2)} m` : `${Math.round(an.valore)}°`
}
