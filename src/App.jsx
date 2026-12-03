import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import Player from './components/Player'
import Sequenza from './components/Sequenza'
import Referto from './components/Referto'
import Tela, { disegnaTutto } from './components/Tela'
import Tecnica from './components/Tecnica'
import Ritaglio from './components/Ritaglio'
import Traccia from './components/Traccia'
import Confronto from './components/Confronto'
import Guida from './components/Guida'
import Tuffo from './components/Tuffo'
import { VERSIONE } from './versione'
import {
  provaNuova,
  rigeneraStruttura,
  nomeProva,
  STILI,
  VASCHE,
  DISTANZE
} from './lib/prove'
import { frequenzaDaCicli } from './lib/calcoli'
import { valoreMisura, calcolaScala } from './lib/geometria'
import { insegui as inseguiPunti } from './lib/inseguimento'
import { costruisciPercorso, liscia, statisticheTraiettoria } from './lib/traiettoria'
import { etichettaVista, VISTE } from './lib/protocolli'
import {
  apriVideo,
  daInput,
  daInputJson,
  salvaAnalisi,
  apriAnalisi,
  supportaFileSystem
} from './lib/file'

export default function App() {
  const [prova, setProva] = useState(provaNuova)
  const [video, setVideo] = useState(null)
  const [t, setT] = useState(0)
  const [durata, setDurata] = useState(0)
  const [scheda, setScheda] = useState('segni')
  const [markerAttivo, setMarkerAttivo] = useState(null)
  const [avviso, setAvviso] = useState('')
  const [scattoAttivo, setScattoAttivo] = useState(null)
  const [strumento, setStrumento] = useState(null)
  const [riquadro, setRiquadro] = useState({ width: 1, height: 1 })
  const [ritaglioAperto, setRitaglioAperto] = useState(false)
  const [guidaAperta, setGuidaAperta] = useState(false)
  const [tuffoAperto, setTuffoAperto] = useState(false)
  const [menuAperto, setMenuAperto] = useState(false)
  const [promptInstallazione, setPromptInstallazione] = useState(null)
  const [tracciaAttiva, setTracciaAttiva] = useState(null)
  const [inseguendo, setInseguendo] = useState(false)
  const [avanzamentoTraccia, setAvanzamentoTraccia] = useState(0)
  const [durataInseguimento, setDurataInseguimento] = useState(2)
  const fermaInseguimento = useRef(false)

  const videoRef = useRef(null)
  const vaiA = useRef(null)
  const inputVideo = useRef(null)
  const inputJson = useRef(null)

  const prossimo = useMemo(
    () => prova.marker.find(m => m.t == null) || null,
    [prova.marker]
  )

  const vascaCorrente = useMemo(() => {
    const fatti = prova.marker.filter(m => m.t != null)
    if (!fatti.length) return 1
    return fatti[fatti.length - 1].vasca
  }, [prova.marker])

  // Uno strumento armato non deve sopravvivere al cambio di scheda: restava
  // attivo e i clic sul video non producevano niente, senza spiegazione.
  useEffect(() => { setStrumento(null) }, [scheda])

  useEffect(() => {
    if (!menuAperto) return
    const chiudi = (e) => { if (!e.target.closest('.azioni')) setMenuAperto(false) }
    document.addEventListener('pointerdown', chiudi)
    return () => document.removeEventListener('pointerdown', chiudi)
  }, [menuAperto])

  const messaggio = (testo) => {
    setAvviso(testo)
    setTimeout(() => setAvviso(''), 2600)
  }

  // Chrome offre l'installazione una sola volta: se non la si intercetta,
  // l'occasione passa e il bottone non si può più mostrare.
  useEffect(() => {
    const intercetta = (e) => {
      e.preventDefault()
      setPromptInstallazione(e)
    }
    window.addEventListener('beforeinstallprompt', intercetta)
    return () => window.removeEventListener('beforeinstallprompt', intercetta)
  }, [])

  useEffect(() => {
    try {
      if (!localStorage.getItem('innsyn.guida.vista')) {
        setGuidaAperta(true)
        localStorage.setItem('innsyn.guida.vista', '1')
      }
    } catch (e) { /* navigazione privata: pazienza */ }
  }, [])

  const installa = async () => {
    if (!promptInstallazione) return
    promptInstallazione.prompt()
    await promptInstallazione.userChoice
    setPromptInstallazione(null)
  }

  // ---- apertura video --------------------------------------------------

  const apri = useCallback(async () => {
    try {
      if (supportaFileSystem) {
        const v = await apriVideo()
        if (v) {
          setVideo(v)
          setProva(p => ({ ...p, videoNome: v.file.name }))
          return
        }
      }
      inputVideo.current?.click()
    } catch (e) {
      if (e && e.name !== 'AbortError') inputVideo.current?.click()
    }
  }, [])

  const daFileVideo = (e) => {
    const f = e.target.files?.[0]
    if (!f) return
    const v = daInput(f)
    setVideo(v)
    setProva(p => ({ ...p, videoNome: f.name }))
  }

  // ---- marker ----------------------------------------------------------

  const timbra = useCallback(() => {
    if (!prossimo) return
    const id = prossimo.id
    setProva(p => ({
      ...p,
      marker: p.marker.map(m => (m.id === id ? { ...m, t } : m))
    }))
    setMarkerAttivo(id)
  }, [prossimo, t])

  const pulisci = (id) => {
    setProva(p => ({
      ...p,
      marker: p.marker.map(m => (m.id === id ? { ...m, t: null } : m))
    }))
  }

  const spostaAttivo = useCallback((fotogrammi) => {
    if (!markerAttivo) return false
    setProva(p => ({
      ...p,
      marker: p.marker.map(m =>
        m.id === markerAttivo && m.t != null
          ? { ...m, t: Math.max(0, m.t + fotogrammi / p.fps) }
          : m
      )
    }))
    return true
  }, [markerAttivo])

  const rottura = (muro) => {
    setProva(p => ({
      ...p,
      rotture: p.rotture.map(r => (r.muro === muro ? { ...r, t } : r))
    }))
  }

  const rotturaProssima = useCallback(() => {
    const r = prova.rotture.find(x => x.t == null)
    if (!r) return
    rottura(r.muro)
    messaggio(`Rottura ${r.etichetta} segnata`)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [prova.rotture, t])

  const distanzaRottura = (muro, valore) => {
    setProva(p => ({
      ...p,
      rotture: p.rotture.map(r => (r.muro === muro ? { ...r, distanza: valore } : r))
    }))
  }

  // ---- bracciate e frequenza ------------------------------------------

  const bracciate = (n, valore) => {
    setProva(p => ({
      ...p,
      vasche: p.vasche.map(v => (v.n === n ? { ...v, bracciate: valore } : v))
    }))
  }

  const contaBracciata = useCallback(() => {
    const n = vascaCorrente
    setProva(p => ({
      ...p,
      vasche: p.vasche.map(v =>
        v.n === n ? { ...v, bracciate: (v.bracciate ?? 0) + 1 } : v
      )
    }))
  }, [vascaCorrente])

  const srBattuta = (n) => {
    setProva(p => ({
      ...p,
      vasche: p.vasche.map(v => {
        if (v.n !== n) return v
        if (v.srT0 == null) return { ...v, srT0: t }
        const sr = frequenzaDaCicli(v.srT0, t, v.srCicli)
        return { ...v, sr: sr ?? v.sr, srT0: null }
      })
    }))
  }

  // ---- tastiera --------------------------------------------------------

  useEffect(() => {
    const suTasto = (e) => {
      const dentroUnCampo =
        e.target.tagName === 'INPUT' ||
        e.target.tagName === 'TEXTAREA' ||
        e.target.tagName === 'SELECT'
      if (dentroUnCampo) return
      if (tuffoAperto) return   // il modulo Tuffo ha i suoi tasti

      const passo = (n) => {
        if (e.shiftKey && spostaAttivo(n)) return
        if (vaiA.current) vaiA.current(t + n / prova.fps)
      }

      // Timbra solo dove ha senso: sulle altre schede la barra spaziatrice
      // metteva segni senza che te ne accorgessi.
      if (e.code === 'Space') {
        e.preventDefault()
        if (scheda === 'segni') timbra()
        return
      }
      if (e.code === 'ArrowLeft') { e.preventDefault(); passo(e.altKey ? -10 : -1); return }
      if (e.code === 'ArrowRight') { e.preventDefault(); passo(e.altKey ? 10 : 1); return }
      if (e.key === 'b' || e.key === 'B') { e.preventDefault(); contaBracciata(); return }
      if (e.key === 'r' || e.key === 'R') { e.preventDefault(); rotturaProssima(); return }
      if (e.key === '[') { e.preventDefault(); setProva(p => ({ ...p, taglio: { ...p.taglio, inizio: t } })); return }
      if (e.key === ']') { e.preventDefault(); setProva(p => ({ ...p, taglio: { ...p.taglio, fine: t } })) }
    }
    window.addEventListener('keydown', suTasto)
    return () => window.removeEventListener('keydown', suTasto)
  }, [timbra, spostaAttivo, contaBracciata, rotturaProssima, t, prova.fps, tuffoAperto])

  // ---- analisi tecnica -------------------------------------------------

  const scatto = prova.scatti?.find(s => s.id === scattoAttivo) || null

  const scala = useMemo(() => {
    if (!scatto?.calibrazione) return null
    return calcolaScala(scatto.calibrazione, riquadro.width, riquadro.height)
  }, [scatto, riquadro])

  useEffect(() => {
    const v = videoRef.current
    if (!v) return
    const misura = () => {
      const r = v.getBoundingClientRect()
      if (r.width && r.height) setRiquadro({ width: r.width, height: r.height })
    }
    misura()
    const ro = new ResizeObserver(misura)
    ro.observe(v)
    return () => ro.disconnect()
  }, [video])

  const cambiaGara = (distanza, vasca) => {
    if (
      prova.marker.some(m => m.t != null) &&
      !confirm('Cambiare distanza o vasca azzera i segni già presi. Procedo?')
    ) return
    setProva(p => rigeneraStruttura(p, distanza, vasca))
    setMarkerAttivo(null)
  }

  const impostaTaglio = (taglio) => setProva(p => ({ ...p, taglio }))

  // Dopo un ritaglio preciso il nuovo file parte dallo zero della gara,
  // quindi i segni vanno riportati indietro: l'analisi resta valida sul clip.
  const dopoRitaglio = (modo) => {
    setRitaglioAperto(false)
    if (modo === 'preciso') {
      const z = prova.taglio?.inizio || 0
      if (z > 0) {
        const giu = (x) => (x == null ? null : Math.max(0, x - z))
        setProva(p => ({
          ...p,
          marker: p.marker.map(m => ({ ...m, t: giu(m.t) })),
          rotture: p.rotture.map(r => ({ ...r, t: giu(r.t) })),
          scatti: (p.scatti || []).map(s => ({ ...s, t: giu(s.t) })),
          taglio: { inizio: 0, fine: p.taglio?.fine != null ? p.taglio.fine - z : null }
        }))
      }
      messaggio('Spezzone salvato: i segni ora valgono sul clip nuovo')
    } else {
      messaggio('Spezzone salvato')
    }
  }

  // Crea il fermo immagine se non c'è e arma subito lo strumento:
  // un clic solo invece di tre.
  const armaSubito = (voce) => {
    if (!video) return
    if (!scatto) {
      const id = `s${Date.now()}`
      setProva(p => ({
        ...p,
        scatti: [
          ...(p.scatti || []),
          { id, t, vista: p.vista || 'lat_sub', calibrazione: { punti: null, metri: 2.5 }, misure: [] }
        ]
      }))
      setScattoAttivo(id)
      videoRef.current?.pause()
      setStrumento({ tipo: voce.tipo, misuraId: voce.id, nome: voce.nome, unita: voce.unita })
      return
    }
    arma(voce)
  }

  const nuovoScatto = () => {
    const id = `s${Date.now()}`
    const nuovo = {
      id,
      t,
      vista: prova.vista || 'lat_sub',
      calibrazione: { punti: null, metri: 2.5 },
      misure: []
    }
    setProva(p => ({ ...p, scatti: [...(p.scatti || []), nuovo] }))
    setScattoAttivo(id)
    setScheda('tecnica')
    videoRef.current?.pause()
  }

  const selezionaScatto = (id) => {
    setScattoAttivo(id)
    setStrumento(null)
    const s = prova.scatti.find(x => x.id === id)
    if (s && vaiA.current) vaiA.current(s.t)
  }

  const cancellaScatto = (id) => {
    setProva(p => ({ ...p, scatti: p.scatti.filter(s => s.id !== id) }))
    if (scattoAttivo === id) { setScattoAttivo(null); setStrumento(null) }
  }

  const cambiaVista = (id, vista) => {
    setProva(p => ({
      ...p,
      scatti: p.scatti.map(s => (s.id === id ? { ...s, vista } : s))
    }))
    setStrumento(null)
  }

  const arma = (voce) => {
    if (strumento && strumento.misuraId === voce.id && strumento.tipo === voce.tipo) {
      setStrumento(null)
      return
    }
    setStrumento({ tipo: voce.tipo, misuraId: voce.id, nome: voce.nome, unita: voce.unita })
  }

  const completaMisura = ({ punti, valore }) => {
    if (!strumento) return
    if (strumento.traccia) {
      if (strumento.correzioneDi) salvaCorrezione(punti)
      else creaTracciaConPunti(punti)
      return
    }
    if (!scatto) return
    const nuova = {
      id: `m${Date.now()}`,
      misuraId: strumento.misuraId,
      nome: strumento.nome,
      tipo: strumento.tipo,
      unita: strumento.unita,
      punti,
      valore
    }
    setProva(p => ({
      ...p,
      scatti: p.scatti.map(s =>
        s.id !== scatto.id
          ? s
          : {
              ...s,
              misure: [
                ...s.misure.filter(m => !(m.misuraId && m.misuraId === nuova.misuraId)),
                nuova
              ]
            }
      )
    }))
    if (nuova.valore == null && strumento.tipo === 'distanza') {
      messaggio('Serve la calibrazione per misurare una distanza')
    }
    setStrumento(null)
  }

  const cancellaMisura = (idScatto, rif, libera = false) => {
    setProva(p => ({
      ...p,
      scatti: p.scatti.map(s =>
        s.id !== idScatto
          ? s
          : {
              ...s,
              misure: s.misure.filter(m => (libera ? m.id !== rif : m.misuraId !== rif))
            }
      )
    }))
  }

  const calibra = () => {
    if (strumento?.tipo === 'calibrazione') { setStrumento(null); return }
    setStrumento({ tipo: 'calibrazione', misuraId: null, nome: 'Calibrazione' })
  }

  const completaCalibrazione = (punti) => {
    if (!scatto) return
    setProva(p => ({
      ...p,
      scatti: p.scatti.map(s =>
        s.id === scatto.id
          ? { ...s, calibrazione: { ...s.calibrazione, punti } }
          : s
      )
    }))
    setStrumento(null)
    messaggio('Calibrato: ora le distanze escono in metri')
  }

  const metriCalibrazione = (id, metri) => {
    setProva(p => ({
      ...p,
      scatti: p.scatti.map(s =>
        s.id === id ? { ...s, calibrazione: { ...s.calibrazione, metri } } : s
      )
    }))
  }

  // Ricalcola le distanze quando cambia la calibrazione
  useEffect(() => {
    if (!scatto) return
    const daRifare = scatto.misure.filter(
      m => m.tipo === 'distanza' && ((m.valore == null && scala) || (m.valore != null && !scala))
    )
    if (!daRifare.length) return
    setProva(p => ({
      ...p,
      scatti: p.scatti.map(s =>
        s.id !== scatto.id
          ? s
          : {
              ...s,
              misure: s.misure.map(m =>
                m.tipo !== 'distanza'
                  ? m
                  : {
                      ...m,
                      valore: valoreMisura(m.tipo, m.punti, riquadro.width, riquadro.height, scala)
                    }
              )
            }
      )
    }))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scala])

  const esportaImmagine = async (id) => {
    const s = prova.scatti.find(x => x.id === id)
    const v = videoRef.current
    if (!s || !v || !v.videoWidth) return

    // Il fotogramma da esportare è quello dello scatto, non quello dove ti
    // trovi adesso: se nel frattempo hai mosso il video, esportavi un'altra cosa.
    if (Math.abs(v.currentTime - s.t) > 0.005) {
      v.pause()
      await new Promise(ok => {
        const fatto = () => { v.removeEventListener('seeked', fatto); ok() }
        v.addEventListener('seeked', fatto)
        v.currentTime = s.t
      })
    }

    const c = document.createElement('canvas')
    c.width = v.videoWidth
    c.height = v.videoHeight
    const g = c.getContext('2d')
    g.drawImage(v, 0, 0, c.width, c.height)
    const k = Math.max(1, c.width / 900)
    disegnaTutto(g, { width: c.width, height: c.height }, s.misure, s.calibrazione, k)

    // riga di intestazione in basso
    const h = 34 * k
    g.fillStyle = 'rgba(11,17,22,0.82)'
    g.fillRect(0, c.height - h, c.width, h)
    g.fillStyle = '#e6edf2'
    g.font = `600 ${15 * k}px system-ui, sans-serif`
    g.textAlign = 'left'
    g.textBaseline = 'middle'
    g.fillText(
      `${prova.atleta || 'Atleta'} · ${etichettaVista(s.vista)} · ${prova.data}`,
      12 * k,
      c.height - h / 2
    )
    g.textAlign = 'right'
    g.fillStyle = '#f5a524'
    g.fillText('InnSyn', c.width - 12 * k, c.height - h / 2)

    c.toBlob(b => {
      const a = document.createElement('a')
      a.href = URL.createObjectURL(b)
      a.download = `${(prova.atleta || 'atleta').toLowerCase().replace(/\s+/g, '-')}-${s.vista}-${Math.round(s.t * 100)}.png`
      a.click()
      setTimeout(() => URL.revokeObjectURL(a.href), 3000)
    }, 'image/png')
  }

  // ---- inseguimento degli angoli ---------------------------------------

  const traccia = (prova.tracce || []).find(x => x.id === tracciaAttiva) || null

  // I punti da mostrare sul video: quelli inseguiti al fotogramma corrente
  const puntiVivi = useMemo(() => {
    if (scheda !== 'traccia' || !traccia?.fotogrammi?.length) return null
    let vicino = traccia.fotogrammi[0]
    let dist = Math.abs(vicino.t - t)
    for (const f of traccia.fotogrammi) {
      const d = Math.abs(f.t - t)
      if (d < dist) { dist = d; vicino = f }
    }
    if (dist > 0.5) return null
    const i = traccia.fotogrammi.indexOf(vicino)

    if (traccia.tipo === 'traiettoria') {
      return [{
        id: 'perc',
        tipo: 'traiettoria',
        nome: traccia.nome,
        punti: vicino.punti,
        percorso: traccia.percorso || [],
        indiceCorrente: i
      }]
    }

    const v = traccia.valori?.[i]
    return [{
      id: 'viva',
      tipo: traccia.tipo,
      nome: traccia.nome,
      unita: '°',
      punti: vicino.punti,
      viva: true,
      valore: v?.valore ?? null,
      incerto: Math.min(...(vicino.punteggi || [1])) < 0.55
    }]
  }, [scheda, traccia, t])

  const nuovaTraccia = (tipo) => {
    if (!video) return
    const nomi = {
      angolo3: 'Angolo',
      orizzontale: 'Inclinazione',
      traiettoria: 'Traiettoria',
      traiettoria_vasca: 'Traiettoria',
      traiettoria_corpo: 'Traiettoria'
    }
    setStrumento({ tipo, misuraId: null, traccia: true, nome: nomi[tipo] || 'Traccia' })
  }

  const creaTracciaConPunti = (punti) => {
    const id = `tr${Date.now()}`
    const suffisso = {
      traiettoria_vasca: ' · vasca',
      traiettoria_corpo: ' · nuotatore',
      traiettoria: ' · camera'
    }[strumento.tipo] || ''
    const conRiferimento =
      strumento.tipo === 'traiettoria_vasca' || strumento.tipo === 'traiettoria_corpo'
    const nuova = {
      id,
      nome: `${strumento.nome}${suffisso} · ${t.toFixed(2)} s`,
      tipo: strumento.tipo.startsWith('traiettoria') ? 'traiettoria' : strumento.tipo,
      riferimento: strumento.tipo.replace('traiettoria_', '') || 'camera',
      conRiferimento,
      da: t,
      punti,
      fotogrammi: [],
      valori: [],
      correzione: null
    }
    setProva(p => ({ ...p, tracce: [...(p.tracce || []), nuova] }))
    setTracciaAttiva(id)
    setStrumento(null)
  }

  const cancellaTraccia = (id) => {
    setProva(p => ({ ...p, tracce: (p.tracce || []).filter(x => x.id !== id) }))
    if (tracciaAttiva === id) setTracciaAttiva(null)
  }

  const eseguiInseguimento = async (id, daTempo, puntiPartenza, tieniPrima = false) => {
    const v = videoRef.current
    if (!v || !v.videoWidth) return
    setInseguendo(true)
    setAvanzamentoTraccia(0)
    fermaInseguimento.current = false
    const tornaA = v.currentTime
    try {
      const fine = Math.min(
        daTempo + durataInseguimento,
        prova.taglio?.fine ?? v.duration
      )
      const fotogrammi = await inseguiPunti({
        video: v,
        fps: prova.fps,
        da: daTempo,
        a: fine,
        puntiIniziali: puntiPartenza,
        onAvanzamento: setAvanzamentoTraccia,
        fermato: () => fermaInseguimento.current
      })

      setProva(p => ({
        ...p,
        tracce: p.tracce.map(x => {
          if (x.id !== id) return x
          const prima = tieniPrima
            ? (x.fotogrammi || []).filter(f => f.t < daTempo - 1e-6)
            : []
          const tutti = [...prima, ...fotogrammi]

          if (x.tipo === 'traiettoria') {
            const percorso = liscia(
              costruisciPercorso(tutti, { conRiferimento: x.conRiferimento, scala: x.scala || null })
            )
            return {
              ...x,
              fotogrammi: tutti,
              percorso,
              valori: percorso.map(p => ({ t: p.t, valore: p.v })),
              statistiche: statisticheTraiettoria(percorso, x.scala || null),
              correzione: null
            }
          }

          const valori = tutti.map(f => ({
            t: f.t,
            valore: valoreMisura(x.tipo, f.punti, riquadro.width, riquadro.height, null)
          }))
          return { ...x, fotogrammi: tutti, valori, correzione: null }
        })
      }))
      messaggio('Inseguimento fatto')
    } catch (e) {
      messaggio('Inseguimento non riuscito')
      console.error(e)
    } finally {
      setInseguendo(false)
      if (vaiA.current) vaiA.current(tornaA)
    }
  }

  const avviaInseguimento = (id) => {
    const tr = prova.tracce.find(x => x.id === id)
    if (tr) eseguiInseguimento(id, tr.da, tr.punti, false)
  }

  const correggiTraccia = (id) => {
    const tr = prova.tracce.find(x => x.id === id)
    if (!tr) return
    setStrumento({
      tipo: tr.tipo,
      misuraId: null,
      traccia: true,
      correzioneDi: id,
      nome: 'Correzione'
    })
  }

  const salvaCorrezione = (punti) => {
    const id = strumento.correzioneDi
    setProva(p => ({
      ...p,
      tracce: p.tracce.map(x => (x.id === id ? { ...x, correzione: { t, punti } } : x))
    }))
    setStrumento(null)
    messaggio('Punti corretti: ora premi "Riprendi da qui"')
  }

  const riprendiTraccia = (id) => {
    const tr = prova.tracce.find(x => x.id === id)
    if (!tr?.correzione) return
    eseguiInseguimento(id, tr.correzione.t, tr.correzione.punti, true)
  }

  const esportaCsv = (id) => {
    const tr = prova.tracce.find(x => x.id === id)
    if (!tr) return
    const zero = prova.taglio?.inizio || 0
    const righe = [
      'tempo_s;valore_gradi;affidabilita',
      ...tr.valori.map((v, i) => {
        const p = Math.min(...(tr.fotogrammi[i]?.punteggi || [1]))
        return `${(v.t - zero).toFixed(3)};${v.valore == null ? '' : v.valore.toFixed(2)};${p.toFixed(3)}`
      })
    ].join('\n')
    const blob = new Blob([righe], { type: 'text/csv;charset=utf-8' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `${(prova.atleta || 'atleta').toLowerCase().replace(/\s+/g, '-')}-${tr.tipo}-${Math.round(tr.da * 100)}.csv`
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 3000)
  }

  // ---- salvataggio -----------------------------------------------------

  const salva = async () => {
    const esito = await salvaAnalisi(prova)
    if (esito.ok) {
      messaggio(
        esito.modo === 'disco'
          ? 'Analisi salvata accanto al video'
          : 'Analisi scaricata nella cartella dei download'
      )
    }
  }

  const carica = async () => {
    try {
      if (supportaFileSystem) {
        const p = await apriAnalisi()
        if (p) {
          setProva({ ...p, scatti: p.scatti || [], tracce: p.tracce || [], confronto: p.confronto || undefined, taglio: p.taglio || { inizio: 0, fine: null } })
          setMarkerAttivo(null)
          setScattoAttivo(null)
          messaggio('Analisi caricata')
          return
        }
      }
      inputJson.current?.click()
    } catch (e) {
      if (e && e.name !== 'AbortError') inputJson.current?.click()
    }
  }

  const daFileJson = async (e) => {
    const f = e.target.files?.[0]
    if (!f) return
    const letto = await daInputJson(f)
    setProva({ ...letto, scatti: letto.scatti || [], tracce: letto.tracce || [], confronto: letto.confronto || undefined, taglio: letto.taglio || { inizio: 0, fine: null } })
    setMarkerAttivo(null)
    setScattoAttivo(null)
    messaggio('Analisi caricata')
  }

  // ---- interfaccia -----------------------------------------------------

  return (
    <div className="app">
      <div className="barra">
        <div className="logo">Inn<b>Syn</b><span className="versione">v{VERSIONE}</span></div>

        <div className="scelte-alto">
          <label>
            <span>Stile</span>
            <select
              className="s"
              value={prova.stile}
              onChange={(e) => setProva(p => ({ ...p, stile: e.target.value }))}
            >
              {STILI.map(x => <option key={x.id} value={x.id}>{x.nome}</option>)}
            </select>
          </label>

          <label>
            <span>Ripresa</span>
            <select
              className="s"
              value={prova.vista || 'lat_sub'}
              onChange={(e) => {
                const vista = e.target.value
                setProva(p => ({
                  ...p,
                  vista,
                  scatti: (p.scatti || []).map(x =>
                    x.id === scattoAttivo ? { ...x, vista } : x
                  )
                }))
              }}
            >
              {VISTE.map(x => <option key={x.id} value={x.id}>{x.nome}</option>)}
              <option value="sub_libera">Partenza, virata, subacquea</option>
            </select>
          </label>

          <label>
            <span>Distanza</span>
            <select
              className="s"
              value={prova.distanza}
              onChange={(e) => cambiaGara(Number(e.target.value), prova.vasca)}
            >
              {DISTANZE.map(d => <option key={d} value={d}>{d} m</option>)}
            </select>
          </label>

          <label>
            <span>Vasca</span>
            <select
              className="s"
              value={prova.vasca}
              onChange={(e) => cambiaGara(prova.distanza, Number(e.target.value))}
            >
              {VASCHE.map(v => <option key={v.id} value={v.id}>{v.sigla}</option>)}
            </select>
          </label>
        </div>

        <div className="spinta" />
        {avviso && <span className="titolo-prova" style={{ color: 'var(--menta)' }}>{avviso}</span>}
        <div className="azioni">
          <button
            className="b forte"
            onClick={() => { videoRef.current?.pause(); setTuffoAperto(true) }}
            title="Analisi della partenza con l'IA"
          >
            ✦ Tuffo
          </button>
          <button className="b" onClick={() => setGuidaAperta(true)} title="Guida">
            <span className="lungo">Guida</span><span className="corto">?</span>
          </button>
          {promptInstallazione && (
            <button className="b forte" onClick={installa}>Installa</button>
          )}
          <button
            className="b"
            onClick={() => setMenuAperto(x => !x)}
            title="File e ritaglio"
            aria-expanded={menuAperto}
          >
            <span className="lungo">File</span><span className="corto">≡</span>
          </button>
          {menuAperto && (
            <div className="menu-file">
              <button onClick={() => { setMenuAperto(false); carica() }}>Apri analisi</button>
              <button onClick={() => { setMenuAperto(false); salva() }}>Salva analisi</button>
              <button
                onClick={() => { setMenuAperto(false); setRitaglioAperto(true) }}
                disabled={!video || ((prova.taglio?.inizio || 0) === 0 && prova.taglio?.fine == null)}
              >
                Ritaglia lo spezzone
              </button>
              <button onClick={() => { setMenuAperto(false); apri() }}>
                {video ? 'Cambia video' : 'Apri un video'}
              </button>
            </div>
          )}
        </div>
      </div>

      <div className="corpo">
        <div className="sinistra">
          {scheda === 'confronto' && (
            <Confronto
              prova={prova}
              setProva={setProva}
              videoA={video}
              onApriA={apri}
            />
          )}

          <div className="pila" style={{ display: scheda === 'confronto' ? 'none' : 'flex' }}>
          <Player
            sorgente={video?.url}
            fps={prova.fps}
            onFps={(f) => setProva(p => ({ ...p, fps: f }))}
            tempoCorrente={t}
            onTempo={setT}
            durata={durata}
            onDurata={setDurata}
            marker={prova.marker}
            rotture={prova.rotture}
            markerAttivo={markerAttivo}
            onCercaTempo={vaiA}
            onApri={apri}
            videoRef={videoRef}
            taglio={prova.taglio || { inizio: 0, fine: null }}
            onTaglio={impostaTaglio}
          >
            {scheda === 'tecnica' && video && (
              <div className="attrezzi">
                {[
                  { id: null, tipo: 'angolo3', nome: 'Angolo', unita: '°', testo: 'Angolo' },
                  { id: null, tipo: 'orizzontale', nome: 'Inclinazione', unita: '°', testo: 'Inclinazione' },
                  { id: null, tipo: 'distanza', nome: 'Distanza', unita: 'm', testo: 'Distanza' },
                  { id: null, tipo: 'freccia', nome: 'Freccia', unita: '', testo: 'Freccia' }
                ].map(v => (
                  <button
                    key={v.tipo}
                    className={strumento?.tipo === v.tipo && !strumento.misuraId ? 'on' : ''}
                    onClick={() => armaSubito(v)}
                  >
                    {v.testo}
                  </button>
                ))}
                <button
                  className={strumento?.tipo === 'calibrazione' ? 'on' : ''}
                  onClick={() => (scatto ? calibra() : armaSubito({ id: null, tipo: 'calibrazione', nome: 'Calibrazione' }))}
                >
                  Calibra
                </button>
              </div>
            )}

            {scheda === 'traccia' && video && (
              <Tela
                videoRef={videoRef}
                attiva
                strumento={strumento}
                annotazioni={puntiVivi || []}
                calibrazione={null}
                scala={null}
                onCompleta={completaMisura}
                onCompletaCalibrazione={() => {}}
              />
            )}

            {scheda === 'tecnica' && scatto && (
              <>
                <Tela
                  videoRef={videoRef}
                  attiva
                  strumento={strumento}
                  annotazioni={scatto.misure}
                  calibrazione={scatto.calibrazione}
                  scala={scala}
                  onCompleta={completaMisura}
                  onCompletaCalibrazione={completaCalibrazione}
                />
                <div className="striscia-scatto">
                  <b>{etichettaVista(scatto.vista)}</b>
                  <span className="num">{scatto.t.toFixed(2)} s</span>
                  {strumento && <span>· {strumento.nome}: clicca i punti</span>}
                  {strumento && <button onClick={() => setStrumento(null)}>annulla</button>}
                </div>
              </>
            )}
          </Player>
          </div>
        </div>

        <div className="destra">
          <div className="schede">
            <button className={scheda === 'prova' ? 'on' : ''} onClick={() => setScheda('prova')}>
              Prova
            </button>
            <button className={scheda === 'segni' ? 'on' : ''} onClick={() => setScheda('segni')}>
              Segni
            </button>
            <button className={scheda === 'tecnica' ? 'on' : ''} onClick={() => setScheda('tecnica')}>
              Tecnica
            </button>
            <button className={scheda === 'traccia' ? 'on' : ''} onClick={() => setScheda('traccia')}>
              Traccia
            </button>
            <button className={scheda === 'confronto' ? 'on' : ''} onClick={() => setScheda('confronto')}>
              Confronto
            </button>
            <button className={scheda === 'referto' ? 'on' : ''} onClick={() => setScheda('referto')}>
              Referto
            </button>
          </div>

          {scheda === 'prova' && (
            <SchedaProva prova={prova} setProva={setProva} />
          )}

          {scheda === 'segni' && (
            <Sequenza
              prova={prova}
              prossimo={prossimo}
              markerAttivo={markerAttivo}
              onSelezionaMarker={setMarkerAttivo}
              onTimbra={timbra}
              onPulisci={pulisci}
              onVaiA={(x) => vaiA.current && vaiA.current(x)}
              onRottura={rottura}
              onDistanzaRottura={distanzaRottura}
              onBracciate={bracciate}
              onSrBattuta={srBattuta}
              vascaCorrente={vascaCorrente}
              zero={prova.taglio?.inizio || 0}
            />
          )}

          {scheda === 'tecnica' && (
            <Tecnica
              prova={prova}
              scattoAttivo={scattoAttivo}
              onNuovoScatto={nuovoScatto}
              onSelezionaScatto={selezionaScatto}
              onCancellaScatto={cancellaScatto}
              onCambiaVista={cambiaVista}
              onArma={arma}
              strumento={strumento}
              onCancellaMisura={cancellaMisura}
              onCalibra={calibra}
              onMetriCalibrazione={metriCalibrazione}
              onEsportaImmagine={esportaImmagine}
              haVideo={!!video}
            />
          )}

          {scheda === 'traccia' && (
            <Traccia
              prova={prova}
              tracciaAttiva={tracciaAttiva}
              onSeleziona={setTracciaAttiva}
              onNuova={nuovaTraccia}
              onCancella={cancellaTraccia}
              onInsegui={avviaInseguimento}
              onCorreggi={correggiTraccia}
              onRiprendi={riprendiTraccia}
              onEsportaCsv={esportaCsv}
              strumento={strumento}
              inCorso={inseguendo}
              avanzamento={avanzamentoTraccia}
              durataInseguimento={durataInseguimento}
              onDurataInseguimento={setDurataInseguimento}
              tempoCorrente={t}
              onVaiA={(x) => vaiA.current && vaiA.current(x)}
              haVideo={!!video}
            />
          )}

          {scheda === 'confronto' && (
            <div className="pannello">
              <div className="prossimo">
                <div className="etichetta">Confronto</div>
                <div className="valore">Due clip, un solo comando</div>
                <div className="aiuto">
                  Il confronto vive del punto di sincronismo. Due partenze non
                  si allineano sul tempo del file: si allineano sull'evento.
                </div>
              </div>
              <div className="gruppo">
                <h3>Come si fa</h3>
                <p className="nota" style={{ marginTop: 0 }}>
                  1. Apri la clip A e la clip B. Se le due prove stanno nello
                  stesso file, premi "Usa lo stesso video": lavori sulla stessa
                  ripresa in due punti diversi.
                </p>
                <p className="nota">
                  2. Porta ciascuna clip sull'evento comune — il distacco dei
                  piedi dal blocco, il tocco al muro, l'ingresso della mano — e
                  premi "sincronizza qui" su entrambe.
                </p>
                <p className="nota">
                  3. Premi "agganciate": da lì in poi un solo comando muove
                  tutte e due, fotogramma per fotogramma, sempre allineate
                  sull'evento.
                </p>
                <p className="nota">
                  4. Misura su una o sull'altra: clicchi la meta per renderla
                  attiva, poi lo strumento. Ogni lato ha la sua calibrazione,
                  perché la camera non era nello stesso punto.
                </p>
                <p className="nota">
                  "Esporta il confronto" salva l'immagine affiancata con i
                  disegni e la riga di separazione: è quella che mandi
                  all'atleta.
                </p>
              </div>
            </div>
          )}

          {scheda === 'referto' && <Referto prova={prova} />}
        </div>
      </div>

      {guidaAperta && (
        <Guida
          onChiudi={() => setGuidaAperta(false)}
          promptInstallazione={promptInstallazione}
          onInstalla={installa}
        />
      )}

      {tuffoAperto && (
        <Tuffo
          video={video}
          prova={prova}
          setProva={setProva}
          onApri={apri}
          onFileVideo={daFileVideo}
          onChiudi={() => setTuffoAperto(false)}
          onSalva={salva}
        />
      )}

      {ritaglioAperto && video && (
        <Ritaglio
          prova={prova}
          file={video.file}
          taglio={prova.taglio || { inizio: 0, fine: null }}
          durata={durata}
          onChiudi={() => setRitaglioAperto(false)}
          onFatto={dopoRitaglio}
        />
      )}

      <input
        ref={inputVideo}
        type="file"
        accept="video/*"
        style={{ display: 'none' }}
        onChange={daFileVideo}
      />
      <input
        ref={inputJson}
        type="file"
        accept="application/json,.json"
        style={{ display: 'none' }}
        onChange={daFileJson}
      />
    </div>
  )
}

function SchedaProva({ prova, setProva }) {
  const cambia = (k, v) => setProva(p => ({ ...p, [k]: v }))

  const cambiaStruttura = (distanza, vasca) => {
    if (
      prova.marker.some(m => m.t != null) &&
      !confirm('Cambiare distanza o vasca azzera i segni già presi. Procedo?')
    ) return
    setProva(p => rigeneraStruttura(p, distanza, vasca))
  }

  return (
    <div className="pannello">
      <div className="gruppo">
        <h3>Chi e cosa</h3>
        <div className="campi">
          <div className="campo">
            <label>Atleta</label>
            <input
              className="i"
              value={prova.atleta}
              onChange={(e) => cambia('atleta', e.target.value)}
              placeholder="Cognome Nome"
            />
          </div>
          <div className="due">
            <div className="campo">
              <label>Data</label>
              <input
                className="i"
                value={prova.data}
                onChange={(e) => cambia('data', e.target.value)}
                placeholder="gg.mm.aaaa"
              />
            </div>
            <div className="campo">
              <label>Luogo</label>
              <input
                className="i"
                value={prova.luogo}
                onChange={(e) => cambia('luogo', e.target.value)}
              />
            </div>
          </div>
        </div>
      </div>

      <div className="gruppo">
        <h3>Prova</h3>
        <div className="campi">
          <div className="campo">
            <label>Stile</label>
            <select
              className="s"
              value={prova.stile}
              onChange={(e) => cambia('stile', e.target.value)}
            >
              {STILI.map(s => <option key={s.id} value={s.id}>{s.nome}</option>)}
            </select>
          </div>
          <div className="due">
            <div className="campo">
              <label>Distanza</label>
              <select
                className="s"
                value={prova.distanza}
                onChange={(e) => cambiaStruttura(Number(e.target.value), prova.vasca)}
              >
                {DISTANZE.map(d => <option key={d} value={d}>{d} m</option>)}
              </select>
            </div>
            <div className="campo">
              <label>Vasca</label>
              <select
                className="s"
                value={prova.vasca}
                onChange={(e) => cambiaStruttura(prova.distanza, Number(e.target.value))}
              >
                {VASCHE.map(v => <option key={v.id} value={v.id}>{v.sigla}</option>)}
              </select>
            </div>
          </div>
          <div className="campo">
            <label>Note</label>
            <input
              className="i"
              value={prova.note}
              onChange={(e) => cambia('note', e.target.value)}
              placeholder="Allenamento, gara, condizioni…"
            />
          </div>
        </div>
      </div>

      <div className="gruppo">
        <h3>Come si lavora</h3>
        <p className="nota">
          Prima passata: metti la velocità a 0,5× e batti <kbd>spazio</kbd> a
          ogni passaggio, senza fermarti. L'app ti dice sempre qual è il
          prossimo segno.
        </p>
        <p className="nota">
          Seconda passata: clicca un segno nella lista, ti porta lì. Con
          <kbd>shift</kbd> + <kbd>←</kbd><kbd>→</kbd> lo sposti di un
          fotogramma alla volta. Rifinisci solo i muri e le rotture: gli altri
          passaggi non cambiano il referto in modo sensibile.
        </p>
        <p className="nota">
          Il video non lascia mai il tuo dispositivo. Il salvataggio produce un
          file .json leggero da tenere accanto al video.
        </p>
      </div>
    </div>
  )
}
