import { VISTE, protocollo, protocolloSubacquea, etichettaVista } from '../lib/protocolli'
import { tempo, num } from '../lib/formato'

export default function Tecnica({
  prova,
  scattoAttivo,
  onNuovoScatto,
  onSelezionaScatto,
  onCancellaScatto,
  onCambiaVista,
  onArma,
  strumento,
  onCancellaMisura,
  onCalibra,
  onMetriCalibrazione,
  onEsportaImmagine,
  haVideo
}) {
  const scatto = prova.scatti.find(s => s.id === scattoAttivo) || null
  const voci = scatto
    ? (scatto.vista === 'sub_libera'
        ? protocolloSubacquea()
        : protocollo(prova.stile, scatto.vista))
    : []

  return (
    <div className="pannello">
      {!scatto && (
        <div className="prossimo">
          <div className="etichetta">Analisi tecnica</div>
          <div className="valore">Nessun fermo immagine</div>
          <div className="aiuto">
            Porta il video sul fotogramma che ti interessa e fermalo lì. Poi
            scegli la vista: il protocollo cambia, perché ogni vista misura
            cose diverse.
          </div>
        </div>
      )}

      <button
        className="b forte"
        style={{ width: '100%', marginBottom: 14 }}
        onClick={onNuovoScatto}
        disabled={!haVideo}
      >
        Ferma qui e annota
      </button>

      {prova.scatti.length > 0 && (
        <div className="gruppo">
          <h3>Fermi immagine</h3>
          <div className="lista">
            {prova.scatti.map(s => (
              <div
                key={s.id}
                className={'riga' + (s.id === scattoAttivo ? ' selezionata' : '')}
                onClick={() => onSelezionaScatto(s.id)}
              >
                <span className="nome">
                  {etichettaVista(s.vista)}
                  {s.misure.length ? ` · ${s.misure.length} misure` : ''}
                </span>
                <span className="t">{tempo(s.t)}</span>
                <button
                  className="x"
                  onClick={(e) => { e.stopPropagation(); onCancellaScatto(s.id) }}
                >
                  ×
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {scatto && (
        <>
          <div className="gruppo">
            <h3>Vista</h3>
            <select
              className="s"
              style={{ width: '100%' }}
              value={scatto.vista}
              onChange={(e) => onCambiaVista(scatto.id, e.target.value)}
            >
              {VISTE.map(v => <option key={v.id} value={v.id}>{v.nome}</option>)}
              <option value="sub_libera">Partenza, virata o subacquea</option>
            </select>
            {scatto.vista !== 'lat_aereo' && (
              <p className="nota">
                Riprese da vetrata: il vetro deforma ai bordi. Misura quando il
                nuotatore è al centro dell'inquadratura e il corpo è parallelo
                al vetro, altrimenti l'angolo che leggi non è quello vero.
              </p>
            )}
          </div>

          <div className="gruppo">
            <h3>Calibrazione</h3>
            <div className="comandi">
              <button
                className={'b' + (strumento?.tipo === 'calibrazione' ? ' attivo' : '')}
                onClick={onCalibra}
              >
                {scatto.calibrazione?.punti ? 'Ricalibra' : 'Calibra'}
              </button>
              <input
                className="i piccolo num"
                type="number"
                step="0.1"
                value={scatto.calibrazione?.metri ?? 2.5}
                onChange={(e) => onMetriCalibrazione(scatto.id, Number(e.target.value))}
              />
              <span className="fps">metri fra i due punti</span>
            </div>
            <p className="nota">
              Il righello è la larghezza della corsia: 2,5 m. Clicca i due
              galleggianti che la delimitano su questo fotogramma. Senza
              calibrazione gli angoli funzionano lo stesso, le distanze no.
            </p>
          </div>

          <div className="gruppo">
            <h3>Protocollo — {etichettaVista(scatto.vista)}</h3>
            <div className="lista">
              {voci.map(v => {
                const fatta = scatto.misure.find(m => m.misuraId === v.id)
                const armata = strumento?.misuraId === v.id
                return (
                  <div
                    key={v.id}
                    className={'misura' + (armata ? ' armata' : '') + (fatta ? ' fatta' : '')}
                    onClick={() => onArma(v)}
                  >
                    <div className="testa">
                      <span className="nome">{v.nome}</span>
                      <span className="valore num">
                        {fatta && fatta.valore != null
                          ? v.unita === 'm'
                            ? `${num(fatta.valore)} m`
                            : `${Math.round(fatta.valore)}°`
                          : armata ? 'clicca i punti' : '—'}
                      </span>
                      {fatta && (
                        <button
                          className="x"
                          onClick={(e) => { e.stopPropagation(); onCancellaMisura(scatto.id, v.id) }}
                        >
                          ×
                        </button>
                      )}
                    </div>
                    <div className="dettaglio">
                      <span className="punti">{v.punti}</span>
                      <span className="fotogramma">{v.fotogramma}</span>
                      {v.riferimento && (
                        <span className={'rif ' + (v.fonte === 'letteratura' ? 'studi' : 'campo')}>
                          {v.riferimento}
                          <em>{v.fonte === 'letteratura' ? 'da studi' : 'pratica di campo'}</em>
                        </span>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
            {voci.length === 0 && (
              <p className="nota">Nessun protocollo per questa combinazione.</p>
            )}
          </div>

          <div className="gruppo">
            <h3>Misure libere</h3>
            <div className="comandi">
              <button
                className={'b' + (strumento?.tipo === 'angolo3' && !strumento.misuraId ? ' attivo' : '')}
                onClick={() => onArma({ id: null, tipo: 'angolo3', nome: 'Angolo', unita: '°' })}
              >
                Angolo
              </button>
              <button
                className={'b' + (strumento?.tipo === 'orizzontale' && !strumento.misuraId ? ' attivo' : '')}
                onClick={() => onArma({ id: null, tipo: 'orizzontale', nome: 'Inclinazione', unita: '°' })}
              >
                Inclinazione
              </button>
              <button
                className={'b' + (strumento?.tipo === 'distanza' && !strumento.misuraId ? ' attivo' : '')}
                onClick={() => onArma({ id: null, tipo: 'distanza', nome: 'Distanza', unita: 'm' })}
              >
                Distanza
              </button>
              <button
                className={'b' + (strumento?.tipo === 'freccia' && !strumento.misuraId ? ' attivo' : '')}
                onClick={() => onArma({ id: null, tipo: 'freccia', nome: 'Freccia', unita: '' })}
              >
                Freccia
              </button>
            </div>
            {scatto.misure.filter(m => !m.misuraId).length > 0 && (
              <table className="t" style={{ marginTop: 10 }}>
                <tbody>
                  {scatto.misure.filter(m => !m.misuraId).map(m => (
                    <tr key={m.id}>
                      <td>{m.nome}</td>
                      <td>
                        {m.valore == null
                          ? '—'
                          : m.unita === 'm' ? `${num(m.valore)} m` : `${Math.round(m.valore)}°`}
                      </td>
                      <td style={{ width: 28 }}>
                        <button className="x" onClick={() => onCancellaMisura(scatto.id, m.id, true)}>×</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>

          <button className="b" style={{ width: '100%' }} onClick={() => onEsportaImmagine(scatto.id)}>
            Esporta il fermo immagine
          </button>
          <p className="nota">
            Esce un PNG col fotogramma e i disegni impressi: è quello che fai
            vedere all'atleta a bordo vasca.
          </p>
        </>
      )}
    </div>
  )
}
