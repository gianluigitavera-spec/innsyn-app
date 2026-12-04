import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  tuffoNuovo, proponiEventi, calcolaScheda, creaLettore, affidabilita,
  EVENTI, OSSA, VIRTUALI, LM
} from '../lib/tuffo'
import { analizzaPosa, MODELLI } from '../lib/posa'
import { VERSIONE } from '../versione'

// Modulo Tuffo: video a tutto schermo, pannelli piccoli che si aprono.
// L'IA propone posa ed eventi, l'allenatore conferma o corregge.

const NOMI_PUNTI = {
  ...VIRTUALI,
  [LM.ginocchioS]: 'ginocchio sinistro', [LM.ginocchioD]: 'ginocchio destro',
  [LM.cavigliaS]: 'caviglia sinistra', [LM.cavigliaD]: 'caviglia destra'
}

export default function Tuffo({ video, prova, setProva, onApri, onFileVideo, onChiudi, onSalva }) {
  const tuffo = prova.tuffo || tuffoNuovo()
  const aggiorna = useCallback(
    (fn) => setProva(p => ({ ...p, tuffo: fn(p.tuffo || tuffoNuovo()) })),
    [setProva]
  )

  const videoRef = useRef(null)
  const palcoRef = useRef(null)
  const telaRef = useRef(null)
  const ferma = useRef(false)
  const camera = useRef(null)
  const gesto = useRef({ puntatori: new Map(), inizio: 0, x0: 0, daF: null, daT: 0, mosso: false, due: false })

  const [t, setT] = useState(0)
  const [durata, setDurata] = useState(0)
  const [dim, setDim] = useState({ vw: 1920, vh: 1080 })
  const [riq, setRiq] = useState({ x: 0, y: 0, w: 1, h: 1, W: 1, H: 1 })
  const [inCorso, setInCorso] = useState(false)
  const [pannello, setPannello] = useState(null)      // 'setup' | 'scheda' | null
  const [barra, setBarra] = useState(true)
  const [scheletro, setScheletro] = useState(true)
  const [strumento, setStrumento] = useState(null)
  const [analisi, setAnalisi] = useState({ corso: false, avanz: 0, fase: '' })
  const [modello, setModello] = useState('full')
  const [eventoSel, setEventoSel] = useState('posizione')
  const [focus, setFocus] = useState(null)
  const [avviso, setAvviso] = useState('')

  const posa = tuffo.posa
  const fps = posa?.fps || prova.fps || 60

  const messaggio = (s) => { setAvviso(s); setTimeout(() => setAvviso(''), 2800) }

  // ---- video e riquadro -------------------------------------------------

  useEffect(() => {
    const v = videoRef.current
    if (!v) return
    let id
    const tic = () => { setT(v.currentTime); id = requestAnimationFrame(tic) }
    const avvio = () => { setInCorso(true); id = requestAnimationFrame(tic) }
    const stop = () => { setInCorso(false); cancelAnimationFrame(id); setT(v.currentTime) }
    const cerca = () => setT(v.currentTime)
    const meta = () => {
      setDurata(v.duration)
      setDim({ vw: v.videoWidth || 1920, vh: v.videoHeight || 1080 })
    }
    v.addEventListener('play', avvio)
    v.addEventListener('pause', stop)
    v.addEventListener('ended', stop)
    v.addEventListener('seeked', cerca)
    v.addEventListener('loadedmetadata', meta)
    v.playbackRate = 0.25
    return () => {
      cancelAnimationFrame(id)
      v.removeEventListener('play', avvio)
      v.removeEventListener('pause', stop)
      v.removeEventListener('ended', stop)
      v.removeEventListener('seeked', cerca)
      v.removeEventListener('loadedmetadata', meta)
    }
  }, [video?.url])

  // Il video sta "contenuto" nel palco: serve sapere dove cade davvero,
  // altrimenti i tocchi e i disegni scivolano sulle bande nere.
  useEffect(() => {
    const el = palcoRef.current
    if (!el) return
    const misura = () => {
      const W = el.clientWidth
      const H = el.clientHeight
      const k = Math.min(W / dim.vw, H / dim.vh)
      const w = dim.vw * k
      const h = dim.vh * k
      setRiq({ x: (W - w) / 2, y: (H - h) / 2, w, h, W, H })
    }
    misura()
    const ro = new ResizeObserver(misura)
    ro.observe(el)
    return () => ro.disconnect()
  }, [dim])

  // ---- navigazione per fotogrammi ---------------------------------------

  const indice = posa ? Math.round((t - posa.da) * fps) : null
  const iCorr = posa && indice >= 0 && indice < posa.fotogrammi.length ? indice : null

  const vaiTempo = (x) => {
    const v = videoRef.current
    if (!v) return
    v.pause()
    v.currentTime = Math.max(0, Math.min(x, v.duration || x))
  }
  const vaiFotogramma = (i) => {
    if (!posa) return
    const j = Math.max(0, Math.min(posa.fotogrammi.length - 1, i))
    vaiTempo(posa.fotogrammi[j].t)
  }
  const passo = (n) => {
    if (iCorr != null) vaiFotogramma(iCorr + n)
    else vaiTempo(t + n / fps)
  }
  const playPausa = () => {
    const v = videoRef.current
    if (!v) return
    if (v.paused) v.play(); else v.pause()
  }

  useEffect(() => {
    const tasto = (e) => {
      if (['INPUT', 'SELECT', 'TEXTAREA'].includes(e.target.tagName)) return
      if (e.code === 'ArrowLeft') { e.preventDefault(); passo(e.altKey ? -10 : -1) }
      else if (e.code === 'ArrowRight') { e.preventDefault(); passo(e.altKey ? 10 : 1) }
      else if (e.code === 'Space') { e.preventDefault(); playPausa() }
      else if (e.key === 's' || e.key === 'S') setScheletro(x => !x)
      else if (e.key === 'Escape') setStrumento(null)
    }
    window.addEventListener('keydown', tasto)
    return () => window.removeEventListener('keydown', tasto)
  })

  // ---- analisi con l'IA --------------------------------------------------

  const intervallo = () => {
    const tg = prova.taglio || {}
    // toccato l'atleta: si parte da lì, perché è lì che l'IA sa chi seguire
    if (tuffo.atleta) {
      const da = tuffo.atleta.t
      const fine = tg.fine != null && tg.fine > da ? tg.fine : da + 4
      return { da, a: Math.min(fine, durata || fine) }
    }
    if (tg.fine != null && tg.fine > (tg.inizio || 0)) return { da: tg.inizio || 0, a: tg.fine }
    // una clip corta, come quella appena ripresa, si analizza tutta
    if (durata && durata <= 8) return { da: 0, a: durata }
    return { da: t, a: Math.min(t + 3, durata || t + 3) }
  }

  // Ripresa: su iPad e iPhone apre direttamente la fotocamera. Il video nuovo
  // non ha niente a che fare con la posa vecchia: si tiene solo la postazione
  // (calibrazione e gamba avanti), perché la camera è rimasta lì.
  const ripreso = (e) => {
    if (!e.target.files?.[0]) return
    onFileVideo(e)
    aggiorna(tf => ({ ...tf, posa: null, eventi: {}, correzioni: {}, atleta: null }))
    setFocus(null)
    setPannello('setup')
    messaggio('Video pronto: controlla gli fps e premi Analizza')
    e.target.value = ''
  }

  const analizza = async () => {
    const v = videoRef.current
    if (!v || !v.videoWidth || analisi.corso) return
    const { da, a } = intervallo()
    ferma.current = false
    setAnalisi({ corso: true, avanz: 0, fase: '' })
    setPannello(null)
    try {
      const risultato = await analizzaPosa({
        video: v,
        fps: prova.fps || 60,
        da,
        a,
        seme: tuffo.atleta?.punto,
        modello,
        onAvanzamento: (x) => setAnalisi(s => ({ ...s, avanz: x })),
        onFase: (f) => setAnalisi(s => ({ ...s, fase: f })),
        fermato: () => ferma.current
      })
      const vw = v.videoWidth
      const vh = v.videoHeight
      aggiorna(tf => {
        const nuovo = { ...tf, posa: risultato, correzioni: {} }
        return { ...nuovo, eventi: proponiEventi(nuovo, vw, vh) }
      })
      const trovati = risultato.fotogrammi.filter(f => f.p).length
      messaggio(`Posa trovata in ${trovati} fotogrammi su ${risultato.fotogrammi.length}`)
      setPannello('scheda')
      vaiTempo(da)
    } catch (e) {
      console.error(e)
      messaggio('Analisi non riuscita: serve la rete la prima volta, per scaricare il modello')
    } finally {
      setAnalisi({ corso: false, avanz: 0, fase: '' })
    }
  }

  // Ripropone gli eventi automatici tenendo quelli confermati a mano
  const riproponi = (tf) => {
    const proposti = proponiEventi(tf, dim.vw, dim.vh)
    const eventi = { ...proposti }
    for (const [k, e] of Object.entries(tf.eventi || {})) if (!e.auto) eventi[k] = e
    return { ...tf, eventi }
  }

  const impostaEvento = (id) => {
    if (iCorr == null) { messaggio('Prima analizza: gli eventi stanno sui fotogrammi dell\'IA'); return }
    aggiorna(tf => {
      const conQuesto = { ...tf, eventi: { ...tf.eventi, [id]: { i: iCorr, auto: false } } }
      // spostata la posizione o lo stacco, gli eventi dopo vanno ricalcolati
      return id === 'posizione' || id === 'stacco' ? riproponi(conQuesto) : conQuesto
    })
    messaggio(`${EVENTI.find(e => e.id === id).nome}: confermato a mano`)
  }

  // ---- misure -------------------------------------------------------------

  const scheda = useMemo(
    () => (posa ? calcolaScheda(tuffo, dim.vw, dim.vh) : null),
    [tuffo, posa, dim]
  )
  const daConfermare = scheda
    ? scheda.voci.filter(v => v.valore != null && ['verifica', 'incerta'].includes(affidabilita(v.vis))).length
    : 0

  // ---- tocchi sul video ------------------------------------------------------

  const aVideo = (e) => {
    const r = palcoRef.current.getBoundingClientRect()
    const x = (e.clientX - r.left - riq.x) / riq.w
    const y = (e.clientY - r.top - riq.y) / riq.h
    return [Math.max(0, Math.min(1, x)), Math.max(0, Math.min(1, y))]
  }

  const tocco = (e) => {
    if (!strumento) return false
    const p = aVideo(e)
    if (strumento.tipo === 'atleta') {
      aggiorna(tf => ({ ...tf, atleta: { punto: p, t } }))
      setStrumento(null)
      setPannello('setup')
      messaggio('Atleta scelto: l\'analisi parte da questo fotogramma')
      return true
    }
    if (strumento.tipo === 'calibra') {
      if (strumento.passo === 0) {
        setStrumento({ tipo: 'calibra', passo: 1, bordo: p })
      } else {
        aggiorna(tf => riproponi({
          ...tf,
          calibrazione: { ...tf.calibrazione, bordo: strumento.bordo, cinque: p }
        }))
        setStrumento(null)
        messaggio('Calibrato: linea d\'acqua e metri a posto')
      }
      return true
    }
    if (strumento.tipo === 'correggi') {
      const punti = { ...strumento.punti, [strumento.chiavi[strumento.k]]: p }
      if (strumento.k + 1 < strumento.chiavi.length) {
        setStrumento({ ...strumento, punti, k: strumento.k + 1 })
      } else {
        aggiorna(tf => ({
          ...tf,
          correzioni: { ...tf.correzioni, [strumento.i]: { ...(tf.correzioni?.[strumento.i] || {}), ...punti } }
        }))
        setStrumento(null)
        messaggio('Punti corretti a mano: misura ricalcolata')
      }
      return true
    }
    return false
  }

  const giu = (e) => {
    const g = gesto.current
    g.puntatori.set(e.pointerId, { x: e.clientX })
    if (g.puntatori.size === 1) {
      g.inizio = performance.now()
      g.x0 = e.clientX
      g.daF = iCorr
      g.daT = t
      g.mosso = false
      g.due = false
    } else if (g.puntatori.size === 2) {
      g.due = true
    }
  }
  const muovi = (e) => {
    const g = gesto.current
    if (!g.puntatori.has(e.pointerId) || g.puntatori.size !== 1 || strumento) return
    const dx = e.clientX - g.x0
    if (Math.abs(dx) < 6 && !g.mosso) return
    g.mosso = true
    const fot = Math.round(dx / 7)          // trascinare = sfogliare i fotogrammi
    if (g.daF != null) vaiFotogramma(g.daF + fot)
    else vaiTempo(g.daT + fot / fps)
  }
  const su = (e) => {
    const g = gesto.current
    const breve = performance.now() - g.inizio < 350
    g.puntatori.delete(e.pointerId)
    if (g.puntatori.size > 0) return
    if (g.due && breve && !g.mosso) { setScheletro(x => !x); return }   // due dita: scheletro sì/no
    if (!g.mosso) tocco(e)
  }

  // ---- disegno -------------------------------------------------------------

  useEffect(() => {
    const c = telaRef.current
    if (!c) return
    const dpr = window.devicePixelRatio || 1
    c.width = riq.W * dpr
    c.height = riq.H * dpr
    const g = c.getContext('2d')
    g.setTransform(dpr, 0, 0, dpr, 0, 0)
    g.clearRect(0, 0, riq.W, riq.H)
    const k = riq.w / dim.vw
    const sx = (p) => riq.x + p.x * k
    const sy = (p) => riq.y + p.y * k
    const daNorm = (q) => ({ x: q[0] * dim.vw, y: q[1] * dim.vh })

    // linea d'acqua e punti di calibrazione
    const cal = tuffo.calibrazione || {}
    const bordo = strumento?.tipo === 'calibra' && strumento.bordo ? strumento.bordo : cal.bordo
    if (bordo && cal.cinque && !(strumento?.tipo === 'calibra')) {
      const B = daNorm(bordo)
      const C = daNorm(cal.cinque)
      const dx = C.x - B.x
      const dy = C.y - B.y
      g.strokeStyle = 'rgba(43,163,199,0.85)'
      g.lineWidth = 1.5
      g.setLineDash([8, 6])
      g.beginPath()
      g.moveTo(sx({ x: B.x - dx * 3 }), sy({ y: B.y - dy * 3 }))
      g.lineTo(sx({ x: B.x + dx * 3 }), sy({ y: B.y + dy * 3 }))
      g.stroke()
      g.setLineDash([])
      puntino(g, sx(C), sy(C), '#2ba3c7', `${cal.metri} m`)
    }
    if (bordo) puntino(g, sx(daNorm(bordo)), sy(daNorm(bordo)), '#2ba3c7', 'bordo')
    if (tuffo.atleta && !posa) {
      const p = daNorm(tuffo.atleta.punto)
      puntino(g, sx(p), sy(p), '#f5a524', 'atleta')
    }

    if (!posa) return
    const L = creaLettore(tuffo, dim.vw, dim.vh)

    // traiettoria delle anche nel volo e parabola adattata
    if (scheda?.volo) {
      const { volo, rif } = scheda
      g.fillStyle = 'rgba(245,165,36,0.55)'
      for (let i = volo.iS; i <= volo.iM; i++) {
        const a = L.punto(i, 'A')
        if (a) { g.beginPath(); g.arc(sx(a), sy(a), 2.2, 0, Math.PI * 2); g.fill() }
      }
      const daMetri = (X, Y) => rif.calibrato
        ? { x: rif.B.x + (X / rif.s) * rif.u.x + (Y / rif.s) * rif.n.x, y: rif.B.y + (X / rif.s) * rif.u.y + (Y / rif.s) * rif.n.y }
        : { x: X * rif.u.x, y: -Y }
      g.strokeStyle = '#f5a524'
      g.lineWidth = 2
      g.beginPath()
      for (let j = 0; j <= 30; j++) {
        const tt = (volo.durata * j) / 30
        const X = volo.cx[0] + volo.cx[1] * tt
        const Y = volo.cy[0] + volo.cy[1] * tt + volo.cy[2] * tt * tt
        const p = daMetri(X, Y)
        if (j === 0) g.moveTo(sx(p), sy(p)); else g.lineTo(sx(p), sy(p))
      }
      g.stroke()
      const ingresso = scheda.voci.find(v => v.id === 'distanza')
      if (ingresso?.valore != null && rif.calibrato) {
        const p = daMetri(ingresso.valore, 0)
        puntino(g, sx(p), sy(p), '#34d399', `${ingresso.valore.toFixed(2)} m`)
      }
    }

    if (iCorr == null) return

    if (scheletro) {
      g.lineWidth = 2.5
      for (const [a, b] of OSSA) {
        const p = L.punto(iCorr, a)
        const q = L.punto(iCorr, b)
        if (!p || !q) continue
        const v = Math.min(p.v, q.v)
        g.strokeStyle = v >= 0.8 ? 'rgba(52,211,153,0.9)' : v >= 0.5 ? 'rgba(245,165,36,0.9)' : 'rgba(239,83,80,0.8)'
        g.beginPath(); g.moveTo(sx(p), sy(p)); g.lineTo(sx(q), sy(q)); g.stroke()
      }
      for (const kk of ['S', 'A', 'H']) {
        const p = L.punto(iCorr, kk)
        if (!p) continue
        g.fillStyle = p.manuale ? '#f5a524' : '#e6edf2'
        g.beginPath(); g.arc(sx(p), sy(p), p.manuale ? 5 : 3.5, 0, Math.PI * 2); g.fill()
      }
    }

    // la misura selezionata, disegnata sul suo fotogramma
    const voce = scheda?.voci.find(v => v.id === focus)
    if (voce?.disegno && voce.i === iCorr) {
      g.strokeStyle = '#f5a524'
      g.lineWidth = 3
      g.beginPath()
      voce.disegno.forEach((p, j) => (j ? g.lineTo(sx(p), sy(p)) : g.moveTo(sx(p), sy(p))))
      g.stroke()
      const centro = voce.disegno[Math.min(1, voce.disegno.length - 1)]
      etichetta(g, sx(centro) + 10, sy(centro) - 10, `${voce.valore?.toFixed(0) ?? '—'}${voce.unita}`)
    }

    if (strumento?.tipo === 'correggi') {
      for (const [, q] of Object.entries(strumento.punti)) {
        const p = daNorm(q)
        puntino(g, sx(p), sy(p), '#f5a524')
      }
    }
  }, [tuffo, posa, iCorr, riq, dim, scheletro, scheda, focus, strumento])

  // ---- correzione di una misura -------------------------------------------

  const correggi = (voce) => {
    vaiFotogramma(voce.i)
    setFocus(voce.id)
    setStrumento({ tipo: 'correggi', i: voce.i, chiavi: voce.correggi, k: 0, punti: {} })
    setPannello(null)
  }
  const togliCorrezioni = (voce) => {
    aggiorna(tf => {
      const c = { ...(tf.correzioni || {}) }
      if (c[voce.i]) {
        const resto = { ...c[voce.i] }
        for (const k of voce.correggi || []) delete resto[k]
        c[voce.i] = resto
      }
      return { ...tf, correzioni: c }
    })
  }

  // ---- interfaccia -----------------------------------------------------------

  const testoStrumento = strumento?.tipo === 'atleta'
    ? 'Tocca l\'atleta sul blocco (sul tronco)'
    : strumento?.tipo === 'calibra'
    ? (strumento.passo === 0
        ? 'Tocca il bordo vasca, a pelo d\'acqua'
        : `Tocca il segno dei ${tuffo.calibrazione?.metri || 5} m a pelo d'acqua, sulla linea della corsia dell'atleta`)
    : strumento?.tipo === 'correggi'
      ? `Tocca: ${NOMI_PUNTI[strumento.chiavi[strumento.k]] || 'punto'} (${strumento.k + 1}/${strumento.chiavi.length})`
      : null

  const eventoT = (id) => {
    const e = tuffo.eventi?.[id]
    return e && posa ? posa.fotogrammi[e.i]?.t : null
  }
  const pct = (x) => (durata ? Math.max(0, Math.min(100, (x / durata) * 100)) : 0)

  return (
    <div className="tuffo">
      <div
        className="tuffo-palco"
        ref={palcoRef}
        onPointerDown={giu}
        onPointerMove={muovi}
        onPointerUp={su}
        onPointerCancel={su}
      >
        {video ? (
          <video ref={videoRef} src={video.url} playsInline preload="auto" muted />
        ) : (
          <div className="vuoto">
            <h2>Modulo Tuffo</h2>
            <p>Apri il video di una partenza ripresa di lato, con la camera ferma.</p>
            <div className="riga-scelta" style={{ justifyContent: 'center' }}>
              <button className="b forte" onClick={() => camera.current?.click()}>● Riprendi</button>
              <button className="b" onClick={onApri}>Apri un video</button>
            </div>
          </div>
        )}
        <canvas ref={telaRef} className="tuffo-tela" />
      </div>

      {/* in alto a sinistra: dove sono e cosa sta facendo l'IA */}
      <div className="tuffo-pillola">
        <button className="tondo" onClick={onChiudi} title="Torna a InnSyn">←</button>
        <b>Tuffo</b>
        <span className="versione">v{VERSIONE}</span>
        {posa ? (
          <span className="ia">✦ IA · {posa.fotogrammi.length} fot.{daConfermare ? ` · ${daConfermare} da verificare` : ''}</span>
        ) : (
          <span className="muto">nessuna analisi</span>
        )}
        {avviso && <span className="avviso">{avviso}</span>}
      </div>

      <div className="tuffo-tasti">
        <button className="tondo rec" onClick={() => camera.current?.click()} title="Riprendi: apre la fotocamera su iPad e iPhone">●</button>
        <button className={'tondo' + (pannello === 'setup' ? ' on' : '')} onClick={() => setPannello(p => (p === 'setup' ? null : 'setup'))} title="Impostazioni e analisi">⚙</button>
        <button className={'tondo' + (scheletro ? ' on' : '')} onClick={() => setScheletro(x => !x)} title="Scheletro (S, o tocco con due dita)">◎</button>
        <button className={'tondo' + (pannello === 'scheda' ? ' on' : '')} onClick={() => setPannello(p => (p === 'scheda' ? null : 'scheda'))} title="Scheda misure" disabled={!posa}>▤</button>
        <button className="tondo" onClick={onSalva} title="Salva l'analisi">⤓</button>
      </div>

      {testoStrumento && (
        <div className="tuffo-istruzione">
          {testoStrumento}
          <button onClick={() => setStrumento(null)}>annulla</button>
        </div>
      )}

      {analisi.corso && (
        <div className="tuffo-analisi">
          <div className="fase">{analisi.fase}</div>
          <div className="avanzamento"><div className="barra"><i style={{ width: `${analisi.avanz * 100}%` }} /></div></div>
          <button className="b" onClick={() => { ferma.current = true }}>Ferma</button>
        </div>
      )}

      {pannello === 'setup' && (
        <div className="tuffo-pannello sx">
          <h3>Atleta</h3>
          <input className="i" value={prova.atleta} placeholder="Cognome Nome" onChange={(e) => setProva(p => ({ ...p, atleta: e.target.value }))} />
          <div className="riga-scelta">
            <span>Gamba avanti</span>
            {['S', 'D'].map(x => (
              <button key={x} className={tuffo.gambaAvanti === x ? 'on' : ''} onClick={() => aggiorna(tf => ({ ...tf, gambaAvanti: x }))}>
                {x === 'S' ? 'Sinistra' : 'Destra'}
              </button>
            ))}
          </div>

          <h3>Chi analizzare</h3>
          <p className="nota">In vasca ci sono altre persone: porta il video sull'atleta fermo sul blocco e toccalo. L'IA segue lui da lì.</p>
          <div className="riga-scelta">
            <button className={strumento?.tipo === 'atleta' ? 'on' : ''} onClick={() => { setStrumento({ tipo: 'atleta' }); setPannello(null) }} disabled={!video}>
              {tuffo.atleta ? 'Cambia atleta' : 'Tocca l\'atleta'}
            </button>
            <span>{tuffo.atleta ? `✓ a ${tuffo.atleta.t.toFixed(2)} s` : 'non scelto'}</span>
          </div>

          <h3>Calibrazione</h3>
          <p className="nota">Due tocchi: bordo vasca a pelo d'acqua, poi il segno a distanza nota. Basta una volta per postazione.</p>
          <div className="riga-scelta">
            <button className={strumento?.tipo === 'calibra' ? 'on' : ''} onClick={() => { setStrumento({ tipo: 'calibra', passo: 0 }); setPannello(null) }} disabled={!video}>
              {tuffo.calibrazione?.cinque ? 'Rifai' : 'Calibra'}
            </button>
            <input className="i piccolo num" type="number" step="0.5" min="1" value={tuffo.calibrazione?.metri ?? 5}
              onChange={(e) => aggiorna(tf => riproponi({ ...tf, calibrazione: { ...tf.calibrazione, metri: Number(e.target.value) || 5 } }))} />
            <span>m</span>
          </div>
          <p className="nota">{tuffo.calibrazione?.cinque ? '✓ calibrato' : 'Senza calibrazione restano solo gli angoli.'}</p>

          <h3>✦ Analisi con l'IA</h3>
          <div className="riga-scelta">
            <span>fps</span>
            <input className="i piccolo num" type="number" min="1" max="480" value={prova.fps} onChange={(e) => setProva(p => ({ ...p, fps: Number(e.target.value) || 60 }))} />
            <select className="s" value={modello} onChange={(e) => setModello(e.target.value)}>
              {Object.entries(MODELLI).map(([k, m]) => <option key={k} value={k}>{m.nome}</option>)}
            </select>
          </div>
          <p className="nota">
            {(() => {
              const { da, a } = intervallo()
              return `Analizza da ${da.toFixed(2)} s a ${a.toFixed(2)} s` +
                (tuffo.atleta
                  ? ' (dal fotogramma dove hai toccato l\'atleta).'
                  : prova.taglio?.fine != null
                    ? ' (il taglio fatto in InnSyn).'
                  : durata && durata <= 8
                    ? ' (la clip intera).'
                    : ': porta il video poco prima della posizione di attesa.')
            })()}
          </p>
          <button className="b forte largo" onClick={analizza} disabled={!video || analisi.corso}>✦ Analizza il tuffo</button>
          <p className="nota">
            L'IA riconosce i punti del corpo e propone gli eventi. Le misure sono geometria
            esplicita: ogni voce dice come è calcolata e si corregge a mano.
          </p>
        </div>
      )}

      {pannello === 'scheda' && scheda && (
        <div className="tuffo-pannello dx">
          {scheda.avvisi.map((a, j) => <p key={j} className="nota attenzione">{a}</p>)}
          {['Sul blocco', 'Stacco e volo', 'Ingresso'].map(gr => (
            <div key={gr}>
              <h3>{gr}</h3>
              {scheda.voci.filter(v => v.gruppo === gr).map(v => {
                const aff = v.valore == null ? 'manca' : affidabilita(v.vis)
                const manuale = v.correggi?.some(k => tuffo.correzioni?.[v.i]?.[k])
                return (
                  <div key={v.id} className={'voce' + (focus === v.id ? ' on' : '')} onClick={() => { setFocus(v.id); vaiFotogramma(v.i) }}>
                    <span className={'punto ' + aff} title={aff} />
                    <span className="nome" title={v.definizione}>{v.nome}</span>
                    <span className="valore num">
                      {v.valore == null ? (v.serveCalibrazione ? 'calibra' : '—') : formato(v.valore, v.unita)}
                      <small>{v.valore == null ? '' : v.unita}</small>
                    </span>
                    {v.correggi && (
                      <button
                        title={manuale ? 'Togli la correzione e torna al valore dell\'IA' : 'Tocca tu i punti sul fotogramma'}
                        onClick={(e) => { e.stopPropagation(); manuale ? togliCorrezioni(v) : correggi(v) }}
                      >
                        {manuale ? '↺ IA' : 'correggi'}
                      </button>
                    )}
                  </div>
                )
              })}
            </div>
          ))}
          {focus && (
            <p className="nota">{scheda.voci.find(v => v.id === focus)?.definizione}</p>
          )}
        </div>
      )}

      <input
        ref={camera}
        type="file"
        accept="video/*"
        capture="environment"
        style={{ display: 'none' }}
        onChange={ripreso}
      />

      {/* in basso: trasporto e linea degli eventi, si nasconde */}
      <div className={'tuffo-barra' + (barra ? '' : ' chiusa')}>
        <button className="maniglia-barra" onClick={() => setBarra(x => !x)}>{barra ? '▾' : '▴'}</button>
        {barra && (
          <>
            <div className="linea" onPointerDown={(e) => {
              const r = e.currentTarget.getBoundingClientRect()
              vaiTempo(((e.clientX - r.left) / r.width) * durata)
            }}>
              {posa && (
                <div className="analizzato" style={{ left: `${pct(posa.da)}%`, width: `${pct(posa.a) - pct(posa.da)}%` }} />
              )}
              {EVENTI.map(ev => {
                const x = eventoT(ev.id)
                if (x == null) return null
                return (
                  <div key={ev.id}
                    className={'tacca-ev' + (tuffo.eventi[ev.id].auto ? ' auto' : '') + (eventoSel === ev.id ? ' sel' : '')}
                    style={{ left: `${pct(x)}%` }} title={ev.nome} />
                )
              })}
              <div className="testina" style={{ left: `${pct(t)}%` }} />
            </div>
            <div className="comandi-tuffo">
              <button className="b" onClick={() => passo(-1)}>−1</button>
              <button className="b" onClick={playPausa}>{inCorso ? '❚❚' : '▶'}</button>
              <button className="b" onClick={() => passo(1)}>+1</button>
              <span className="num orologio-piccolo">{t.toFixed(3)} s{iCorr != null ? ` · f ${iCorr}` : ''}</span>
              <div className="eventi">
                {EVENTI.map(ev => {
                  const e = tuffo.eventi?.[ev.id]
                  return (
                    <button key={ev.id} className={eventoSel === ev.id ? 'on' : ''} title={ev.aiuto}
                      onClick={() => { setEventoSel(ev.id); if (e) vaiFotogramma(e.i) }}>
                      {ev.nome}{e ? (e.auto ? ' ✦' : ' ✓') : ''}
                    </button>
                  )
                })}
                <button className="forte" onClick={() => impostaEvento(eventoSel)} disabled={iCorr == null}>
                  qui
                </button>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  )
}

function formato(v, unita) {
  if (unita === '°') return v.toFixed(0)
  if (unita === 'cm') return v.toFixed(0)
  if (unita === 's') return v.toFixed(2)
  return v.toFixed(2)
}

function puntino(g, x, y, colore, testo) {
  g.fillStyle = colore
  g.beginPath(); g.arc(x, y, 5, 0, Math.PI * 2); g.fill()
  g.strokeStyle = '#0b1116'; g.lineWidth = 1.5; g.stroke()
  if (testo) etichetta(g, x + 8, y - 8, testo)
}

function etichetta(g, x, y, testo) {
  g.font = '600 13px system-ui, sans-serif'
  const w = g.measureText(testo).width + 10
  g.fillStyle = 'rgba(11,17,22,0.8)'
  g.fillRect(x, y - 15, w, 20)
  g.fillStyle = '#e6edf2'
  g.textBaseline = 'middle'
  g.fillText(testo, x + 5, y - 5)
}
