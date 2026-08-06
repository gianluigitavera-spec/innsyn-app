import { useState } from 'react'
import { ritaglia, nomeSpezzone, ffmpegDisponibile } from '../lib/ritaglio'
import { tempo } from '../lib/formato'
import { nomeProva } from '../lib/prove'
import { supportaFileSystem } from '../lib/file'

export default function Ritaglio({ prova, file, taglio, durata, onChiudi, onFatto }) {
  const [modo, setModo] = useState('veloce')
  const [stato, setStato] = useState('')
  const [avanzamento, setAvanzamento] = useState(0)
  const [inCorso, setInCorso] = useState(false)
  const [errore, setErrore] = useState('')

  const inizio = taglio?.inizio || 0
  const fine = taglio?.fine ?? durata
  const lunghezza = Math.max(0, fine - inizio)
  const possibile = ffmpegDisponibile()

  const vai = async () => {
    setInCorso(true)
    setErrore('')
    setAvanzamento(0)
    try {
      const blob = await ritaglia({
        file,
        inizio,
        fine,
        modo,
        onStato: setStato,
        onAvanzamento: setAvanzamento
      })
      setStato('Salvo…')
      const nome = nomeSpezzone(file.name, prova.atleta, nomeProva(prova))
      await salva(blob, nome)
      onFatto(modo)
    } catch (e) {
      setErrore(
        'Il ritaglio non è riuscito. Se il file è molto grande può essere ' +
        'finita la memoria del browser: prova con uno spezzone più corto.'
      )
      console.error(e)
    } finally {
      setInCorso(false)
      setStato('')
    }
  }

  return (
    <div className="velo" onClick={(e) => e.target === e.currentTarget && !inCorso && onChiudi()}>
      <div className="finestra">
        <h2>Ritaglia lo spezzone</h2>

        <p className="nota" style={{ marginTop: 0 }}>
          Da {tempo(inizio)} a {tempo(fine)} — {tempo(lunghezza)} di video.
          Il file originale non viene toccato: ne esce uno nuovo.
        </p>

        {!possibile && (
          <p className="allarme">
            Su iPad e iPhone il ritaglio non è affidabile: il motore del
            browser esaurisce la memoria. Fallo dal PC.
          </p>
        )}

        <div className="scelte">
          <label className={'scelta' + (modo === 'veloce' ? ' on' : '')}>
            <input
              type="radio"
              name="modo"
              checked={modo === 'veloce'}
              onChange={() => setModo('veloce')}
            />
            <div>
              <b>Veloce, senza ricodifica</b>
              <span>
                Qualità identica all'originale, pochi secondi di lavoro. Il
                clip però può cominciare fino a un paio di secondi prima del
                punto scelto, perché il taglio cade su un fotogramma chiave.
              </span>
            </div>
          </label>

          <label className={'scelta' + (modo === 'preciso' ? ' on' : '')}>
            <input
              type="radio"
              name="modo"
              checked={modo === 'preciso'}
              onChange={() => setModo('preciso')}
            />
            <div>
              <b>Preciso, con ricodifica</b>
              <span>
                Parte esattamente dal fotogramma che hai scelto. Ci mette più
                o meno quanto dura il clip e ricomprime l'immagine: per
                l'analisi tecnica va benissimo, per l'archivio è meglio il
                veloce.
              </span>
            </div>
          </label>
        </div>

        {inCorso && (
          <div className="avanzamento">
            <div className="barra"><i style={{ width: `${Math.round(avanzamento * 100)}%` }} /></div>
            <span>{stato || `${Math.round(avanzamento * 100)}%`}</span>
          </div>
        )}

        {errore && <p className="allarme">{errore}</p>}

        <div className="comandi" style={{ marginTop: 14, justifyContent: 'flex-end' }}>
          <button className="b" onClick={onChiudi} disabled={inCorso}>Annulla</button>
          <button className="b forte" onClick={vai} disabled={inCorso || lunghezza < 0.2}>
            {inCorso ? 'Lavoro…' : 'Ritaglia e salva'}
          </button>
        </div>

        <p className="nota">
          La prima volta il browser scarica il motore di ritaglio, una
          quarantina di megabyte. Poi resta in cache. Il video non esce dal
          tuo computer in nessun momento.
        </p>
      </div>
    </div>
  )
}

async function salva(blob, nome) {
  if (supportaFileSystem) {
    try {
      const handle = await window.showSaveFilePicker({
        suggestedName: nome,
        types: [{ description: 'Video', accept: { 'video/mp4': ['.mp4'] } }]
      })
      const w = await handle.createWritable()
      await w.write(blob)
      await w.close()
      return
    } catch (e) {
      if (e && e.name === 'AbortError') return
    }
  }
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = nome
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 5000)
}
