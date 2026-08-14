import { useEffect, useRef, useState } from 'react'
import Tela, { disegnaTutto } from './Tela'
import { valoreMisura, calcolaScala } from '../lib/geometria'
import { tempoParti } from '../lib/formato'
import { supportaFileSystem } from '../lib/file'

// Il confronto vive di una cosa sola: il punto di sincronismo.
// Due partenze non si allineano sul tempo del file, si allineano
// sull'evento — il distacco dei piedi dal blocco, il tocco al muro.
// Da lì in poi un solo comando muove entrambe.

export default function Confronto({ prova, setProva, videoA, onApriA }) {
  const refA = useRef(null)
  const refB = useRef(null)
  const inputB = useRef(null)

  const [videoB, setVideoB] = useState(null)
  const [tA, setTA] = useState(0)
  const [tB, setTB] = useState(0)
  const [agganciato, setAgganciato] = useState(false)
  const [strumento, setStrumento] = useState(null)
  const [lato, setLato] = useState('a')
  const [velocita, setVelocita] = useState(0.5)
  const [riquadri, setRiquadri] = useState({ a: { width: 1, height: 1 }, b: { width: 1, height: 1 } })

  const c = prova.confronto || vuoto()
  const fps = prova.fps || 60

  const aggiorna = (patch) =>
    setProva(p => ({ ...p, confronto: { ...(p.confronto || vuoto()), ...patch } }))

  const aggiornaLato = (quale, patch) =>
    setProva(p => {
      const cc = p.confronto || vuoto()
      return { ...p, confronto: { ...cc, [quale]: { ...cc[quale], ...patch } } }
    })

  // misura dei riquadri, per calcolare angoli in pixel veri
  useEffect(() => {
    const misura = () => {
      const r = {}
      for (const [k, ref] of [['a', refA], ['b', refB]]) {
        const el = ref.current
        if (el) {
          const b = el.getBoundingClientRect()
          if (b.width && b.height) r[k] = { width: b.width, height: b.height }
        }
      }
      if (Object.keys(r).length) setRiquadri(prev => ({ ...prev, ...r }))
    }
    misura()
    const id = setInterval(misura, 400)
    window.addEventListener('resize', misura)
    return () => { clearInterval(id); window.removeEventListener('resize', misura) }
  }, [videoA, videoB])

  // orologio: quando è agganciato, A comanda e B lo segue con lo scarto dei sincronismi
  useEffect(() => {
    let id
    const tic = () => {
      const a = refA.current
      const b = refB.current
      if (a) setTA(a.currentTime)
      if (b) setTB(b.currentTime)
      // Due video che riproducono insieme si allontanano piano piano:
      // se lo scarto supera un paio di fotogrammi, si riallinea B su A.
      if (agganciatoRef.current && a && b && !a.paused) {
        const atteso = a.currentTime + scartoRef.current
        if (Math.abs(b.currentTime - atteso) > 0.08) b.currentTime = atteso
      }
      id = requestAnimationFrame(tic)
    }
    id = requestAnimationFrame(tic)
    return () => cancelAnimationFrame(id)
  }, [])

  useEffect(() => {
    for (const ref of [refA, refB]) {
      if (ref.current) ref.current.playbackRate = velocita
    }
  }, [velocita, videoA, videoB])

  const scarto = (c.b?.sync ?? 0) - (c.a?.sync ?? 0)
  const scartoRef = useRef(scarto)
  const agganciatoRef = useRef(agganciato)
  useEffect(() => { scartoRef.current = scarto }, [scarto])
  useEffect(() => { agganciatoRef.current = agganciato }, [agganciato])

  const vaiA = (t) => {
    const a = refA.current
    const b = refB.current
    if (a) { a.pause(); a.currentTime = Math.max(0, t) }
    if (agganciato && b) { b.pause(); b.currentTime = Math.max(0, t + scarto) }
  }

  const passo = (n) => {
    if (!agganciato) {
      const ref = lato === 'a' ? refA : refB
      const v = ref.current
      if (v) { v.pause(); v.currentTime = Math.max(0, v.currentTime + n / fps) }
      return
    }
    vaiA((refA.current?.currentTime || 0) + n / fps)
  }

  const playPausa = () => {
    const a = refA.current
    const b = refB.current
    if (!a) return
    if (a.paused) {
      if (agganciato && b) {
        b.currentTime = a.currentTime + scarto
        b.play()
      }
      a.play()
    } else {
      a.pause()
      b?.pause()
    }
  }

  const sincronizza = (quale) => {
    const v = quale === 'a' ? refA.current : refB.current
    if (!v) return
    aggiornaLato(quale, { sync: v.currentTime })
  }

  const apriB = async () => {
    if (supportaFileSystem) {
      try {
        const [h] = await window.showOpenFilePicker({
          types: [{ description: 'Video', accept: { 'video/*': ['.mp4', '.mov', '.m4v', '.webm'] } }],
          multiple: false
        })
        const f = await h.getFile()
        setVideoB({ file: f, url: URL.createObjectURL(f) })
        return
      } catch (e) {
        if (e && e.name === 'AbortError') return
      }
    }
    inputB.current?.click()
  }

  const stessoVideo = () => {
    if (videoA) setVideoB({ file: videoA.file, url: videoA.url })
  }

  // La Tela smista la calibrazione su un canale suo: se non lo si aggancia,
  // il clic si perde e le distanze restano senza scala.
  const calibraLato = (quale) => (punti) => {
    aggiornaLato(quale, { calibrazione: { ...c[quale].calibrazione, punti } })
    setStrumento(null)
  }

  const completa = (quale) => ({ punti, valore }) => {
    if (!strumento) return
    const scala = calcolaScala(c[quale].calibrazione, riquadri[quale].width, riquadri[quale].height)
    const v = valoreMisura(strumento.tipo, punti, riquadri[quale].width, riquadri[quale].height, scala)
    aggiornaLato(quale, {
      misure: [
        ...c[quale].misure,
        { id: `m${Date.now()}`, nome: strumento.nome, tipo: strumento.tipo, unita: strumento.unita, punti, valore: v ?? valore }
      ]
    })
    setStrumento(null)
  }

  const pulisci = (quale) => aggiornaLato(quale, { misure: [] })

  const esporta = () => {
    const a = refA.current
    const b = refB.current
    if (!a?.videoWidth) return
    const sovrapposti = c.disposizione === 'sovrapposti'
    const W = a.videoWidth
    const H = a.videoHeight
    const tela = document.createElement('canvas')
    tela.width = sovrapposti ? W : W * 2
    tela.height = sovrapposti ? H * 2 : H
    const g = tela.getContext('2d')
    g.fillStyle = '#0b1116'
    g.fillRect(0, 0, tela.width, tela.height)
    const k = Math.max(1, W / 900)

    const disegnaLato = (video, dati, dx, dy) => {
      if (!video?.videoWidth) return
      g.save()
      g.translate(dx, dy)
      g.drawImage(video, 0, 0, W, H)
      disegnaTutto(g, { width: W, height: H }, dati.misure, dati.calibrazione, k)
      g.restore()
    }

    disegnaLato(a, c.a, 0, 0)
    disegnaLato(b, c.b, sovrapposti ? 0 : W, sovrapposti ? H : 0)

    g.strokeStyle = '#f5a524'
    g.lineWidth = 3 * k
    g.beginPath()
    if (sovrapposti) { g.moveTo(0, H); g.lineTo(tela.width, H) }
    else { g.moveTo(W, 0); g.lineTo(W, tela.height) }
    g.stroke()

    tela.toBlob(blob => {
      const el = document.createElement('a')
      el.href = URL.createObjectURL(blob)
      el.download = `${(prova.atleta || 'confronto').toLowerCase().replace(/\s+/g, '-')}-confronto.png`
      el.click()
      setTimeout(() => URL.revokeObjectURL(el.href), 3000)
    }, 'image/png')
  }

  const t = tempoParti(tA - (c.a?.sync ?? 0))
  const tb = tempoParti(tB - (c.b?.sync ?? 0))

  return (
    <>
      <div className={'confronto ' + (c.disposizione === 'sovrapposti' ? 'sovrapposti' : 'affiancati')}>
        <Meta
          etichetta="A"
          videoRef={refA}
          sorgente={videoA?.url}
          dati={c.a}
          strumento={strumento}
          attivo={lato === 'a'}
          onAttiva={() => setLato('a')}
          onCompleta={completa('a')}
          onCalibra={calibraLato('a')}
          tempo={t}
          sync={c.a?.sync}
          onSincronizza={() => sincronizza('a')}
          onApri={onApriA}
          onPulisci={() => pulisci('a')}
        />
        <Meta
          etichetta="B"
          videoRef={refB}
          sorgente={videoB?.url}
          dati={c.b}
          strumento={strumento}
          attivo={lato === 'b'}
          onAttiva={() => setLato('b')}
          onCompleta={completa('b')}
          onCalibra={calibraLato('b')}
          tempo={tb}
          sync={c.b?.sync}
          onSincronizza={() => sincronizza('b')}
          onApri={apriB}
          onStesso={stessoVideo}
          onPulisci={() => pulisci('b')}
        />
      </div>

      <div className="comandi">
        <div className="trasporto">
          <button className="b" onClick={playPausa} disabled={!videoA}>▶ ❚❚</button>
          <button className="b" onClick={() => passo(-10)} disabled={!videoA}>−10</button>
          <button className="b" onClick={() => passo(-1)} disabled={!videoA}>−1</button>
          <button className="b" onClick={() => passo(1)} disabled={!videoA}>+1</button>
          <button className="b" onClick={() => passo(10)} disabled={!videoA}>+10</button>
        </div>

        <div className="orologio">{t.grande}<span className="cent">{t.piccolo}</span></div>

        <button
          className={'b' + (agganciato ? ' forte' : '')}
          onClick={() => setAgganciato(x => !x)}
          disabled={!videoB}
          title="Con l'aggancio un solo comando muove tutte e due le clip"
        >
          {agganciato ? 'agganciate' : 'sganciate'}
        </button>

        <div className="fps">
          velocità
          <select className="s" value={velocita} onChange={e => setVelocita(Number(e.target.value))}>
            {[0.1, 0.25, 0.5, 1].map(v => <option key={v} value={v}>{v}×</option>)}
          </select>
        </div>

        <button
          className="b"
          onClick={() => aggiorna({ disposizione: c.disposizione === 'sovrapposti' ? 'affiancati' : 'sovrapposti' })}
        >
          {c.disposizione === 'sovrapposti' ? 'affianca' : 'sovrapponi'}
        </button>

        <div className="attrezzi statici">
          {[
            { tipo: 'angolo3', nome: 'Angolo', unita: '°', testo: 'Angolo' },
            { tipo: 'orizzontale', nome: 'Inclinazione', unita: '°', testo: 'Inclinaz.' },
            { tipo: 'distanza', nome: 'Distanza', unita: 'm', testo: 'Distanza' },
            { tipo: 'freccia', nome: 'Freccia', unita: '', testo: 'Freccia' },
            { tipo: 'calibrazione', nome: 'Calibrazione', testo: 'Calibra' }
          ].map(s => (
            <button
              key={s.tipo}
              className={strumento?.tipo === s.tipo ? 'on' : ''}
              onClick={() => setStrumento(strumento?.tipo === s.tipo ? null : s)}
              disabled={!videoA}
            >
              {s.testo}
            </button>
          ))}
        </div>

        <button className="b spinta" onClick={esporta} disabled={!videoA}>Esporta il confronto</button>
      </div>

      <input
        ref={inputB}
        type="file"
        accept="video/*"
        style={{ display: 'none' }}
        onChange={(e) => {
          const f = e.target.files?.[0]
          if (f) setVideoB({ file: f, url: URL.createObjectURL(f) })
        }}
      />
    </>
  )
}

function Meta({
  etichetta, videoRef, sorgente, dati, strumento, attivo, onAttiva,
  onCompleta, onCalibra, tempo, sync, onSincronizza, onApri, onStesso, onPulisci
}) {
  return (
    <div className={'meta' + (attivo ? ' attiva' : '')} onPointerDown={onAttiva}>
      <div className="palco">
        {sorgente ? (
          <>
            <video ref={videoRef} src={sorgente} playsInline preload="metadata" />
            <Tela
              videoRef={videoRef}
              attiva={attivo}
              strumento={attivo ? strumento : null}
              annotazioni={dati.misure}
              calibrazione={dati.calibrazione}
              scala={null}
              onCompleta={onCompleta}
              onCompletaCalibrazione={onCalibra}
            />
          </>
        ) : (
          <div className="vuoto">
            <h2>Clip {etichetta}</h2>
            <p>Due partenze, due virate, o la stessa nuotata a distanza di mesi.</p>
            <button className="b forte" onClick={onApri}>Apri un video</button>
            {onStesso && (
              <button className="b" style={{ marginTop: 8 }} onClick={onStesso}>
                Usa lo stesso video
              </button>
            )}
          </div>
        )}
      </div>

      <div className="riga-meta">
        <b>{etichetta}</b>
        <span className="num">{tempo.grande}{tempo.piccolo}</span>
        <button className="b" onClick={onSincronizza} disabled={!sorgente} title="Allinea qui l'evento comune">
          sincronizza qui
        </button>
        {sync > 0 && <span className="fps num">sync {sync.toFixed(2)}s</span>}
        {dati.misure.length > 0 && (
          <button className="b" onClick={onPulisci}>pulisci</button>
        )}
      </div>
    </div>
  )
}

function vuoto() {
  return {
    disposizione: 'affiancati',
    a: { sync: 0, misure: [], calibrazione: { punti: null, metri: 2.5 } },
    b: { sync: 0, misure: [], calibrazione: { punti: null, metri: 2.5 } }
  }
}
