import {
  normalizza,
  riepilogo,
  tabellaMarker,
  tabellaVasche,
  tabellaFreeSwim,
  tabellaVirate,
  tabellaSubacquee,
  tabellaEfficienza
} from '../lib/calcoli'
import { tempo, num } from '../lib/formato'
import { nomeProva } from '../lib/prove'
import { etichettaVista } from '../lib/protocolli'

export default function Referto({ prova: grezza }) {
  const prova = normalizza(grezza)
  const r = riepilogo(prova)
  const passaggi = tabellaMarker(prova)
  const vasche = tabellaVasche(prova)
  const free = tabellaFreeSwim(prova)
  const virate = tabellaVirate(prova)
  const sub = tabellaSubacquee(prova)
  const eff = tabellaEfficienza(prova)

  return (
    <div className="pannello">
      <div className="gruppo">
        <h3>
          {prova.atleta || 'Atleta'} · {nomeProva(prova)} · {prova.data}
        </h3>
        <div className="cifre">
          <Cifra k="Tempo finale" v={tempo(r.totale)} grande />
          <Cifra k="Prima metà" v={tempo(r.primaMeta)} />
          <Cifra k="Seconda metà" v={tempo(r.secondaMeta)} />
          <Cifra k="Scarto" v={r.scarto == null ? '—' : tempo(r.scarto, { segno: r.scarto > 0 })} />
          <Cifra k="Partenza 0–15" v={tempo(r.partenza)} />
          <Cifra
            k={r.metriFinale ? `Finale ${r.metriFinale} m` : 'Finale'}
            v={tempo(r.finale)}
          />
          <Cifra k="Virata media" v={tempo(r.virataMedia)} />
          <Cifra k="SR media" v={num(r.srMedia, 1)} />
          <Cifra k="DPS media" v={num(r.dpsMedia, 2)} />
          <Cifra k="Bracciate" v={r.bracciateTotali ?? '—'} />
        </div>
      </div>

      <div className="gruppo">
        <h3>Parziali per vasca</h3>
        <table className="t">
          <thead>
            <tr><th>Tratto</th><th>Parziale</th><th>Cumulativo</th><th>m/s</th></tr>
          </thead>
          <tbody>
            {vasche.map(v => (
              <tr key={v.n}>
                <td>{v.da}–{v.a} m</td>
                <td>{tempo(v.split)}</td>
                <td>{tempo(v.cumulativo)}</td>
                <td>{num(v.ms)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="gruppo">
        <h3>Nuotata pulita e parti tecniche</h3>
        <table className="t">
          <thead>
            <tr><th>Vasca</th><th>Parziale</th><th>Pulita</th><th>Tecnica</th><th>m/s pulita</th></tr>
          </thead>
          <tbody>
            {free.map(f => (
              <tr key={f.n}>
                <td>{f.da}–{f.a} m</td>
                <td>{tempo(f.split)}</td>
                <td>{tempo(f.free)}</td>
                <td>{tempo(f.skills)}</td>
                <td>{num(f.freeMs)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="nota">
          Tecnica = primi 15 m della vasca (partenza o uscita dalla virata) più
          gli ultimi 5 m verso il muro. Pulita = quello che resta.
        </p>
      </div>

      <div className="gruppo">
        <h3>Efficienza</h3>
        <table className="t">
          <thead>
            <tr><th>Vasca</th><th>SR</th><th>DPS</th><th>Bracciate</th></tr>
          </thead>
          <tbody>
            {eff.map(e => (
              <tr key={e.n}>
                <td>{e.da}–{e.a} m</td>
                <td>{num(e.sr, 1)}</td>
                <td>{num(e.dps)}</td>
                <td>{e.bracciate ?? '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {virate.length > 0 && (
        <div className="gruppo">
          <h3>Virate</h3>
          <table className="t">
            <thead>
              <tr><th>Virata</th><th>Ingresso 5 m</th><th>Uscita 15 m</th><th>Totale</th></tr>
            </thead>
            <tbody>
              {virate.map(v => (
                <tr key={v.n}>
                  <td>al {v.muro} m</td>
                  <td>{tempo(v.dentro)}</td>
                  <td>{tempo(v.fuori)}</td>
                  <td>{tempo(v.totale)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="gruppo">
        <h3>Subacquee</h3>
        <table className="t">
          <thead>
            <tr><th>Muro</th><th>Distanza</th><th>Tempo sotto</th><th>m/s</th></tr>
          </thead>
          <tbody>
            {sub.map(s => (
              <tr key={s.muro}>
                <td>{s.etichetta}</td>
                <td>{s.distanza == null ? '—' : `${num(s.distanza, 1)} m`}</td>
                <td>{tempo(s.tempo)}</td>
                <td>{num(s.ms)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="gruppo">
        <h3>Tutti i passaggi</h3>
        <table className="t">
          <thead>
            <tr><th>Segno</th><th>Parziale</th><th>Cumulativo</th><th>m/s</th></tr>
          </thead>
          <tbody>
            {passaggi.map(m => (
              <tr key={m.id}>
                <td>{m.etichetta}</td>
                <td>{tempo(m.split)}</td>
                <td>{tempo(m.cumulativo)}</td>
                <td>{num(m.ms)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {(prova.scatti || []).some(s => s.misure.length > 0) && (
        <div className="gruppo">
          <h3>Analisi tecnica</h3>
          {prova.scatti.filter(s => s.misure.length > 0).map(s => (
            <div key={s.id} style={{ marginBottom: 12 }}>
              <table className="t">
                <thead>
                  <tr>
                    <th>{etichettaVista(s.vista)} · {tempo(s.t)}</th>
                    <th>Valore</th>
                  </tr>
                </thead>
                <tbody>
                  {s.misure.map(m => (
                    <tr key={m.id}>
                      <td>{m.nome}</td>
                      <td>
                        {m.valore == null
                          ? '—'
                          : m.unita === 'm'
                            ? `${num(m.valore)} m`
                            : `${Math.round(m.valore)}°`}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ))}
          <p className="nota">
            Gli angoli valgono se il corpo era parallelo al piano della camera.
            Confronta lo stesso atleta nel tempo, non atleti diversi fra loro.
          </p>
        </div>
      )}

      <button className="b no-stampa" style={{ width: '100%' }} onClick={() => window.print()}>
        Stampa il referto
      </button>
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
