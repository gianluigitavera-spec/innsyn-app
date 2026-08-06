import { tempo, num } from '../lib/formato'

export default function Sequenza({
  prova,
  prossimo,
  markerAttivo,
  onSelezionaMarker,
  onTimbra,
  onPulisci,
  onVaiA,
  onRottura,
  onDistanzaRottura,
  onBracciate,
  onSrBattuta,
  vascaCorrente,
  zero = 0
}) {
  return (
    <div className="pannello">
      <div className="prossimo">
        <div className="etichetta">Prossimo segno</div>
        <div className="valore">
          {prossimo ? prossimo.etichetta : 'Sequenza completata'}
        </div>
        <div className="aiuto">
          {prossimo ? (
            <>
              <kbd>spazio</kbd> timbra · <kbd>←</kbd><kbd>→</kbd> un fotogramma ·
              <kbd>B</kbd> bracciata · <kbd>R</kbd> rottura
            </>
          ) : (
            <>Tutti i passaggi sono timbrati. Passa al referto e rifinisci i muri.</>
          )}
        </div>
      </div>

      <div className="gruppo">
        <h3>Passaggi</h3>
        <div className="lista">
          {prova.marker.map(m => (
            <div
              key={m.id}
              className={
                'riga' +
                (m.t != null ? ' fatta' : '') +
                (markerAttivo === m.id ? ' selezionata' : '') +
                (prossimo && prossimo.id === m.id ? ' prossima' : '')
              }
              onClick={() => {
                onSelezionaMarker(m.id)
                if (m.t != null) onVaiA(m.t)
              }}
            >
              <span className="nome">{m.etichetta}</span>
              <span className={'t' + (m.t == null ? ' vuoto' : '')}>
                {m.t == null ? '· · ·' : tempo(m.t - zero)}
              </span>
              <button
                className="x"
                title="Cancella questo segno"
                onClick={(e) => { e.stopPropagation(); onPulisci(m.id) }}
              >
                ×
              </button>
            </div>
          ))}
        </div>
      </div>

      <div className="gruppo">
        <h3>Rotture — uscita dalla subacquea</h3>
        <div className="lista">
          {prova.rotture.map(r => (
            <div key={r.muro} className="riga" style={{ gridTemplateColumns: '1fr auto auto auto' }}>
              <span className="nome">{r.etichetta}</span>
              <input
                className="i piccolo num"
                type="number"
                step="0.5"
                placeholder="m"
                value={r.distanza ?? ''}
                onChange={(e) =>
                  onDistanzaRottura(r.muro, e.target.value === '' ? null : Number(e.target.value))
                }
                onClick={(e) => e.stopPropagation()}
                title="Distanza stimata di rottura, in metri"
              />
              <span
                className={'t' + (r.t == null ? ' vuoto' : '')}
                onClick={() => r.t != null && onVaiA(r.t)}
                style={{ cursor: r.t != null ? 'pointer' : 'default' }}
              >
                {r.t == null ? '· · ·' : tempo(r.t - zero)}
              </span>
              <button className="x" onClick={() => onRottura(r.muro)} title="Timbra qui la rottura">
                ⌖
              </button>
            </div>
          ))}
        </div>
      </div>

      <div className="gruppo">
        <h3>Bracciate e frequenza</h3>
        <table className="t">
          <thead>
            <tr>
              <th>Vasca</th>
              <th>Bracciate</th>
              <th>SR</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {prova.vasche.map(v => (
              <tr key={v.n}>
                <td style={{ color: v.n === vascaCorrente ? 'var(--ambra)' : undefined }}>
                  {v.da}–{v.a} m
                </td>
                <td>
                  <input
                    className="i piccolo num"
                    type="number"
                    min="0"
                    value={v.bracciate ?? ''}
                    onChange={(e) =>
                      onBracciate(v.n, e.target.value === '' ? null : Number(e.target.value))
                    }
                  />
                </td>
                <td>{v.sr == null ? '—' : num(v.sr, 1)}</td>
                <td>
                  <button
                    className="b"
                    style={{ padding: '4px 8px', fontSize: 12 }}
                    onClick={() => onSrBattuta(v.n)}
                    title={
                      v.srT0 == null
                        ? 'Batti all\'inizio di un ciclo'
                        : 'Ribatti dopo 3 cicli per chiudere la misura'
                    }
                  >
                    {v.srT0 == null ? 'batti' : 'chiudi'}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="nota">
          La frequenza si misura su 3 cicli: batti all'inizio di un ciclo,
          ribatti quando ne sono passati tre. La DPS esce da qui, non dal
          conteggio delle bracciate.
        </p>
      </div>

      <button className="b" onClick={onTimbra} disabled={!prossimo} style={{ width: '100%' }}>
        Timbra {prossimo ? prossimo.etichetta : ''}
      </button>
    </div>
  )
}
