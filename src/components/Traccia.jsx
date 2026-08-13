import { statistiche } from '../lib/inseguimento'
import { tempo, num } from '../lib/formato'

export default function Traccia({
  prova,
  tracciaAttiva,
  onSeleziona,
  onNuova,
  onCancella,
  onInsegui,
  onCorreggi,
  onRiprendi,
  onEsportaCsv,
  strumento,
  inCorso,
  avanzamento,
  durataInseguimento,
  onDurataInseguimento,
  tempoCorrente,
  onVaiA,
  haVideo
}) {
  const tr = (prova.tracce || []).find(x => x.id === tracciaAttiva) || null
  const st = tr ? statistiche(tr.valori || []) : null

  return (
    <div className="pannello">
      {!tr && (
        <div className="prossimo">
          <div className="etichetta">Angolo nel tempo</div>
          <div className="valore">Nessuna traccia</div>
          <div className="aiuto">
            Fermati sul fotogramma da cui vuoi partire, scegli l'angolo e
            clicca i tre punti. Da lì l'app li insegue da sola, fotogramma per
            fotogramma, e ti restituisce la curva.
          </div>
        </div>
      )}

      <div className="comandi" style={{ marginBottom: 14 }}>
        <button
          className={'b forte' + (strumento?.traccia && strumento.tipo === 'angolo3' ? ' attivo' : '')}
          onClick={() => onNuova('angolo3')}
          disabled={!haVideo || inCorso}
        >
          Nuovo angolo
        </button>
        <button
          className={'b' + (strumento?.traccia && strumento.tipo === 'orizzontale' ? ' attivo' : '')}
          onClick={() => onNuova('orizzontale')}
          disabled={!haVideo || inCorso}
        >
          Nuova inclinazione
        </button>
      </div>

      <div className="gruppo">
        <h3>Traiettoria — rispetto a cosa</h3>
        <div className="scelte">
          <button
            className={'scelta-riga' + (strumento?.tipo === 'traiettoria_vasca' ? ' on' : '')}
            onClick={() => onNuova('traiettoria_vasca')}
            disabled={!haVideo || inCorso}
          >
            <b>Rispetto alla vasca</b>
            <span>
              Clicchi la mano e poi un punto fermo in vasca. È il percorso vero
              nell'acqua: si vede quanto la mano scivola indietro, cioè quanto
              la presa fa presa.
            </span>
          </button>
          <button
            className={'scelta-riga' + (strumento?.tipo === 'traiettoria_corpo' ? ' on' : '')}
            onClick={() => onNuova('traiettoria_corpo')}
            disabled={!haVideo || inCorso}
          >
            <b>Rispetto al nuotatore</b>
            <span>
              Clicchi la mano e poi l'anca o la spalla. È la forma a S dei
              manuali, quella che si riconosce a colpo d'occhio.
            </span>
          </button>
          <button
            className={'scelta-riga' + (strumento?.tipo === 'traiettoria' ? ' on' : '')}
            onClick={() => onNuova('traiettoria')}
            disabled={!haVideo || inCorso}
          >
            <b>Rispetto alla camera</b>
            <span>
              Solo con la camera immobile sul cavalletto. Con un carrello
              spinto a mano no: la spinta non è mai uniforme e le
              irregolarità finiscono dentro la velocità.
            </span>
          </button>
        </div>
      </div>

      {strumento?.traccia && (
        <p className="allarme">
          {strumento.tipo === 'angolo3' && 'Clicca tre punti sul video: il vertice per secondo.'}
          {strumento.tipo === 'orizzontale' && 'Clicca i due punti del segmento.'}
          {strumento.tipo === 'traiettoria' && 'Clicca il punto da seguire: la mano, il piede, l\'anca.'}
          {strumento.tipo === 'traiettoria_vasca' && (
            <>
              Clicca <b>prima la mano</b>, <b>poi un punto fermo in vasca</b>:
              una piastrella, un galleggiante, il bordo.
            </>
          )}
          {strumento.tipo === 'traiettoria_corpo' && (
            <>
              Clicca <b>prima la mano</b>, <b>poi l'anca o la spalla</b> dello
              stesso nuotatore.
            </>
          )}
          {' '}Poi premi Insegui.
        </p>
      )}

      {(prova.tracce || []).length > 0 && (
        <div className="gruppo">
          <h3>Tracce</h3>
          <div className="lista">
            {prova.tracce.map(x => (
              <div
                key={x.id}
                className={'riga' + (x.id === tracciaAttiva ? ' selezionata' : '')}
                onClick={() => onSeleziona(x.id)}
              >
                <span className="nome">{x.nome}</span>
                <span className="t">
                  {x.valori?.length ? `${x.valori.length} fg` : 'da inseguire'}
                </span>
                <button className="x" onClick={(e) => { e.stopPropagation(); onCancella(x.id) }}>×</button>
              </div>
            ))}
          </div>
        </div>
      )}

      {tr && (
        <>
          <div className="gruppo">
            <h3>Inseguimento</h3>
            <div className="comandi">
              <span className="fps">per</span>
              <input
                className="i piccolo num"
                type="number"
                step="0.5"
                min="0.5"
                max="20"
                value={durataInseguimento}
                onChange={(e) => onDurataInseguimento(Number(e.target.value) || 2)}
                disabled={inCorso}
              />
              <span className="fps">secondi</span>
              <button className="b forte" onClick={() => onInsegui(tr.id)} disabled={inCorso || !tr.punti}>
                {tr.valori?.length ? 'Rifai' : 'Insegui'}
              </button>
            </div>

            {inCorso && (
              <div className="avanzamento">
                <div className="barra"><i style={{ width: `${Math.round(avanzamento * 100)}%` }} /></div>
                <span>{Math.round(avanzamento * 100)}%</span>
              </div>
            )}

            <p className="nota">
              Ogni fotogramma va decodificato e confrontato: un paio di secondi
              di video richiedono qualche decina di secondi di lavoro.
            </p>
          </div>

          {tr.valori?.length > 0 && (
            <>
              <div className="gruppo">
                <h3>{tr.tipo === 'traiettoria' ? 'Velocità nel tempo' : 'Curva'}</h3>
                <Curva
                  valori={tr.valori}
                  punteggi={tr.fotogrammi}
                  tempoCorrente={tempoCorrente}
                  unita={tr.tipo === 'orizzontale' ? '°' : '°'}
                  onVai={onVaiA}
                />
              </div>

              {tr.tipo === 'traiettoria' && tr.statistiche && (
                <div className="cifre">
                  <Cifra
                    k="Lunghezza percorso"
                    v={tr.statistiche.lunghezzaM ? `${num(tr.statistiche.lunghezzaM)} m` : '— m'}
                    grande
                  />
                  <Cifra k="Durata" v={tempo(tr.statistiche.durata)} />
                  <Cifra
                    k="Velocità max"
                    v={tr.statistiche.vMaxMs ? `${num(tr.statistiche.vMaxMs)} m/s` : '—'}
                  />
                  <Cifra k="a" v={tempo(tr.statistiche.tMax)} />
                  <Cifra k="Fotogrammi" v={tr.statistiche.n} />
                </div>
              )}

              {tr.tipo === 'traiettoria' && !tr.statistiche?.lunghezzaM && (
                <p className="nota">
                  Senza calibrazione il percorso si vede ma non si misura in
                  metri: i colori restano relativi, dal tratto più lento al più
                  veloce di questa stessa traiettoria.
                </p>
              )}

              {tr.tipo !== 'traiettoria' && st && (
                <div className="cifre">
                  <Cifra k="Massimo" v={`${Math.round(st.max)}°`} grande />
                  <Cifra k="a" v={tempo(st.tMax)} />
                  <Cifra k="Minimo" v={`${Math.round(st.min)}°`} />
                  <Cifra k="a" v={tempo(st.tMin)} />
                  <Cifra k="Escursione" v={`${Math.round(st.escursione)}°`} />
                  <Cifra k="Media" v={`${Math.round(st.media)}°`} />
                </div>
              )}

              <div className="gruppo">
                <h3>Correzione</h3>
                <p className="nota" style={{ marginTop: 0 }}>
                  In acqua il punto prima o poi scappa. Vai sul fotogramma dove
                  ha sbagliato, riclicca i punti giusti e riprendi da lì: quello
                  che c'è prima resta buono.
                </p>
                <div className="comandi">
                  <button className="b" onClick={() => onCorreggi(tr.id)} disabled={inCorso}>
                    Riclicca i punti qui
                  </button>
                  <button className="b" onClick={() => onRiprendi(tr.id)} disabled={inCorso || !tr.correzione}>
                    Riprendi da qui
                  </button>
                </div>
              </div>

              <button className="b" style={{ width: '100%' }} onClick={() => onEsportaCsv(tr.id)}>
                Esporta la curva in CSV
              </button>
            </>
          )}
        </>
      )}
    </div>
  )
}

function Cifra({ k, v, grande }) {
  return (
    <div className={'cifra' + (grande ? ' grande' : '')}>
      <div className="k">{k}</div>
      <div className="v">{v}</div>
    </div>
  )
}

function Curva({ valori, punteggi, tempoCorrente, onVai }) {
  const buoni = valori.filter(v => v.valore != null)
  if (buoni.length < 2) return <p className="nota">Curva troppo corta.</p>

  const W = 340, H = 130, mx = 30, my = 12
  const t0 = buoni[0].t
  const t1 = buoni[buoni.length - 1].t
  let vmin = Math.min(...buoni.map(v => v.valore))
  let vmax = Math.max(...buoni.map(v => v.valore))
  const margine = Math.max(3, (vmax - vmin) * 0.12)
  vmin -= margine
  vmax += margine

  const px = (t) => mx + ((t - t0) / (t1 - t0 || 1)) * (W - mx - 6)
  const py = (v) => my + (1 - (v - vmin) / (vmax - vmin || 1)) * (H - my * 2)

  const d = buoni.map((v, i) => `${i ? 'L' : 'M'}${px(v.t).toFixed(1)},${py(v.valore).toFixed(1)}`).join(' ')

  // tratti in cui l'inseguimento era incerto
  const incerti = []
  if (punteggi) {
    punteggi.forEach((f, i) => {
      const peggiore = Math.min(...(f.punteggi || [1]))
      if (peggiore < 0.55 && valori[i]?.valore != null) incerti.push(valori[i])
    })
  }

  const clic = (e) => {
    const r = e.currentTarget.getBoundingClientRect()
    const x = ((e.clientX - r.left) / r.width) * W
    const t = t0 + ((x - mx) / (W - mx - 6)) * (t1 - t0)
    onVai(Math.max(t0, Math.min(t1, t)))
  }

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="curva" onPointerDown={clic}>
      <line x1={mx} y1={my} x2={mx} y2={H - my} stroke="#22323d" />
      <line x1={mx} y1={H - my} x2={W - 6} y2={H - my} stroke="#22323d" />
      <text x={mx - 5} y={py(vmax - margine)} className="tacca-testo" textAnchor="end">
        {Math.round(vmax - margine)}
      </text>
      <text x={mx - 5} y={py(vmin + margine)} className="tacca-testo" textAnchor="end">
        {Math.round(vmin + margine)}
      </text>
      <path d={d} fill="none" stroke="#2ba3c7" strokeWidth="2" />
      {incerti.map((v, i) => (
        <circle key={i} cx={px(v.t)} cy={py(v.valore)} r="2.5" fill="#ef5350" />
      ))}
      {tempoCorrente >= t0 && tempoCorrente <= t1 && (
        <line
          x1={px(tempoCorrente)} y1={my - 4}
          x2={px(tempoCorrente)} y2={H - my + 4}
          stroke="#f5a524" strokeWidth="1.5"
        />
      )}
    </svg>
  )
}
