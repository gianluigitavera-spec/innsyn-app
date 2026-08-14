import { useEffect, useRef, useState } from 'react'
import { tempoParti } from '../lib/formato'

const VELOCITA = [0.1, 0.25, 0.5, 1]

export default function Player({
  videoRef,
  children,
  taglio,
  onTaglio,
  sorgente,
  fps,
  onFps,
  tempoCorrente,
  onTempo,
  durata,
  onDurata,
  marker,
  rotture,
  markerAttivo,
  onCercaTempo,
  onApri
}) {
  const ref = videoRef
  const [inRiproduzione, setInRiproduzione] = useState(false)
  const [velocita, setVelocita] = useState(0.5)

  // Teniamo il tempo del video allineato allo stato, fotogramma per fotogramma
  useEffect(() => {
    const v = ref.current
    if (!v) return
    let id
    const tic = () => {
      onTempo(v.currentTime)
      id = requestAnimationFrame(tic)
    }
    const avvio = () => { setInRiproduzione(true); id = requestAnimationFrame(tic) }
    const stop = () => { setInRiproduzione(false); cancelAnimationFrame(id); onTempo(v.currentTime) }
    const cerca = () => onTempo(v.currentTime)
    const meta = () => onDurata(v.duration)

    v.addEventListener('play', avvio)
    v.addEventListener('pause', stop)
    v.addEventListener('ended', stop)
    v.addEventListener('seeked', cerca)
    v.addEventListener('loadedmetadata', meta)
    return () => {
      cancelAnimationFrame(id)
      v.removeEventListener('play', avvio)
      v.removeEventListener('pause', stop)
      v.removeEventListener('ended', stop)
      v.removeEventListener('seeked', cerca)
      v.removeEventListener('loadedmetadata', meta)
    }
  }, [sorgente, onTempo, onDurata])

  useEffect(() => {
    if (ref.current) ref.current.playbackRate = velocita
  }, [velocita, sorgente])

  // I comandi arrivano dal padre tramite l'oggetto video esposto
  useEffect(() => {
    if (onCercaTempo) onCercaTempo.current = (t) => {
      const v = ref.current
      if (!v) return
      v.pause()
      v.currentTime = Math.max(0, Math.min(t, v.duration || t))
    }
  }, [onCercaTempo])

  // Il video non esce mai dal taglio: fuori da lì non c'è gara
  useEffect(() => {
    const v = ref.current
    if (!v || !taglio) return
    const controlla = () => {
      // Solo durante la riproduzione. Da fermo devi poter andare dove vuoi,
      // altrimenti non puoi più spostare indietro lo start della gara.
      if (v.paused) return
      if (taglio.fine != null && v.currentTime > taglio.fine) {
        v.pause()
        v.currentTime = taglio.fine
      } else if (v.currentTime < taglio.inizio - 0.001) {
        v.currentTime = taglio.inizio
      }
    }
    v.addEventListener('timeupdate', controlla)
    return () => v.removeEventListener('timeupdate', controlla)
  }, [taglio, ref])

  const passo = (n) => {
    const v = ref.current
    if (!v) return
    v.pause()
    v.currentTime = Math.max(0, Math.min(v.currentTime + n / fps, v.duration))
  }

  const playPausa = () => {
    const v = ref.current
    if (!v) return
    if (v.paused) v.play()
    else v.pause()
  }

  const zero = taglio?.inizio || 0
  const t = tempoParti(tempoCorrente - zero)
  const frame = Math.round((tempoCorrente - zero) * fps)

  return (
    <>
      <div className="palco">
        {sorgente ? (
          <>
            <video ref={ref} src={sorgente} playsInline preload="metadata" />
            {children}
          </>
        ) : (
          <div className="vuoto">
            <h2>Nessun video aperto</h2>
            <p>
              Il video resta sul tuo disco: InnSyn ne legge solo i fotogrammi.
              Non viene caricato da nessuna parte.
            </p>
            <button className="b forte" onClick={onApri}>Apri un video</button>
          </div>
        )}
      </div>

      <LineaAcqua
        taglio={taglio}
        durata={durata}
        tempoCorrente={tempoCorrente}
        marker={marker}
        rotture={rotture}
        markerAttivo={markerAttivo}
        onVai={(t) => onCercaTempo.current && onCercaTempo.current(t)}
      />

      <div className="comandi">
        <div className="trasporto">
          <button className="b" onClick={playPausa} disabled={!sorgente}>
            {inRiproduzione ? '❚❚' : '▶'}
          </button>
          <button className="b" onClick={() => passo(-10)} disabled={!sorgente}>−10</button>
          <button className="b" onClick={() => passo(-1)} disabled={!sorgente}>−1</button>
          <button className="b" onClick={() => passo(1)} disabled={!sorgente}>+1</button>
          <button className="b" onClick={() => passo(10)} disabled={!sorgente}>+10</button>
        </div>

        <div className="orologio">
          {t.grande}<span className="cent">{t.piccolo}</span>
        </div>

        <span className="fps num">f {frame}</span>

        <div className="secondari">
          <div className="fps">
            velocità
            <select
              className="s"
              value={velocita}
              onChange={(e) => setVelocita(Number(e.target.value))}
            >
              {VELOCITA.map(v => <option key={v} value={v}>{v}×</option>)}
            </select>
          </div>

          <div className="fps">
            fps
            <input
              className="i piccolo num"
              type="number"
              min="1"
              max="480"
              value={fps}
              onChange={(e) => onFps(Number(e.target.value) || 60)}
            />
          </div>
        </div>

        <div className="taglio-comandi">
          <button
            className="b"
            onClick={() => onTaglio({ ...taglio, inizio: tempoCorrente })}
            disabled={!sorgente}
            title="Lo start della gara: da qui parte il cronometro"
          >
            ⇤ inizio
          </button>
          <button
            className="b"
            onClick={() => onTaglio({ ...taglio, fine: tempoCorrente })}
            disabled={!sorgente}
            title="Fine del pezzo utile"
          >
            fine ⇥
          </button>
          {(zero > 0 || taglio?.fine != null) && (
            <button
              className="b"
              onClick={() => onTaglio({ inizio: 0, fine: null })}
              title="Togli il taglio"
            >
              ↺
            </button>
          )}
        </div>

      </div>
    </>
  )
}

function LineaAcqua({ taglio, durata, tempoCorrente, marker, rotture, markerAttivo, onVai }) {
  const ref = useRef(null)
  const pct = (t) => (durata ? Math.max(0, Math.min(100, (t / durata) * 100)) : 0)

  const clic = (e) => {
    const el = ref.current
    if (!el || !durata) return
    const r = el.getBoundingClientRect()
    const x = (e.clientX ?? e.touches?.[0]?.clientX) - r.left
    onVai((x / r.width) * durata)
  }

  return (
    <div className="acqua" ref={ref} onPointerDown={clic} title="Clicca per spostarti nel video">
      {taglio && taglio.inizio > 0 && (
        <div className="fuori" style={{ left: 0, width: `${pct(taglio.inizio)}%` }} />
      )}
      {taglio && taglio.fine != null && (
        <div
          className="fuori"
          style={{ left: `${pct(taglio.fine)}%`, right: 0, width: 'auto' }}
        />
      )}
      {taglio && taglio.inizio > 0 && (
        <div className="maniglia" style={{ left: `${pct(taglio.inizio)}%` }} title="Start della gara" />
      )}
      {taglio && taglio.fine != null && (
        <div className="maniglia" style={{ left: `${pct(taglio.fine)}%` }} title="Fine" />
      )}
      {marker.filter(m => m.t != null).map(m => (
        <div
          key={m.id}
          className={
            'tacca ' +
            (m.tipo === 'arrivo' ? 'arrivo ' : m.tipo === 'muro' ? 'muro ' : '') +
            (markerAttivo === m.id ? 'attivo' : '')
          }
          style={{ left: `${pct(m.t)}%` }}
          title={`${m.etichetta} · ${m.t.toFixed(2)} s`}
        />
      ))}
      {rotture.filter(r => r.t != null).map(r => (
        <div
          key={`r${r.muro}`}
          className="tacca rottura"
          style={{ left: `${pct(r.t)}%` }}
          title={`Rottura ${r.etichetta}`}
        />
      ))}
      <div className="testina" style={{ left: `${pct(tempoCorrente)}%` }} />
    </div>
  )
}
