// Definizione delle prove e generazione della sequenza guidata di marker.
// La sequenza segue la convenzione della race analysis: per ogni vasca
// un passaggio a +15 m dal muro, poi ogni 10 m, poi il muro.

export const STILI = [
  { id: 'sl', nome: 'Stile libero', sigla: 'SL' },
  { id: 'do', nome: 'Dorso', sigla: 'DO' },
  { id: 'ra', nome: 'Rana', sigla: 'RA' },
  { id: 'df', nome: 'Delfino', sigla: 'DF' },
  { id: 'mx', nome: 'Misti', sigla: 'MX' }
]

export const VASCHE = [
  { id: 25, nome: 'Vasca corta — 25 m', sigla: 'SCM' },
  { id: 50, nome: 'Vasca lunga — 50 m', sigla: 'LCM' }
]

export const DISTANZE = [50, 100, 200, 400, 800, 1500]

export function nomeProva(p) {
  const stile = STILI.find(s => s.id === p.stile)
  const vasca = VASCHE.find(v => v.id === p.vasca)
  return `${p.distanza} m ${stile ? stile.nome : ''} — ${vasca ? vasca.sigla : ''}`
}

// Genera i marker di passaggio. Ogni marker ha:
//   metri     distanza assoluta dalla partenza
//   tipo      'uscita15' | 'passaggio' | 'muro' | 'arrivo'
//   vasca     numero della vasca (1-based) a cui appartiene
//   t         istante in secondi (null finché non timbrato)
export function generaMarker(distanza, vasca) {
  const nVasche = Math.round(distanza / vasca)
  const fitto = nVasche <= 8 // sopra le 8 vasche teniamo solo 15 m e muro
  const out = []

  for (let i = 0; i < nVasche; i++) {
    const muro = i * vasca
    const nv = i + 1

    // passaggio a 15 m dal muro (uscita dalla partenza o dalla virata)
    if (vasca - 15 > 0) {
      out.push(mk(muro + 15, 'uscita15', nv))
    }

    if (fitto) {
      for (let d = 25; d < vasca; d += 10) {
        out.push(mk(muro + d, 'passaggio', nv))
      }
    }

    const fine = muro + vasca
    out.push(mk(fine, i === nVasche - 1 ? 'arrivo' : 'muro', nv))
  }

  return out
}

function mk(metri, tipo, vasca) {
  return {
    id: `m${metri}`,
    metri,
    tipo,
    vasca,
    etichetta: etichetta(metri, tipo),
    t: null
  }
}

function etichetta(metri, tipo) {
  if (tipo === 'muro') return `${metri} m · muro`
  if (tipo === 'arrivo') return `${metri} m · arrivo`
  if (tipo === 'uscita15') return `${metri} m · uscita`
  return `${metri} m`
}

// Un record di rottura (breakout) per la partenza e per ogni virata.
// muro = 0 significa la partenza.
export function generaRotture(distanza, vasca) {
  const nVasche = Math.round(distanza / vasca)
  const out = [{ muro: 0, etichetta: 'Partenza', t: null, distanza: null }]
  for (let i = 1; i < nVasche; i++) {
    out.push({ muro: i * vasca, etichetta: `Virata ${i}`, t: null, distanza: null })
  }
  return out
}

// Una riga per vasca: conteggio bracciate e frequenza misurata su n cicli.
export function generaVasche(distanza, vasca) {
  const nVasche = Math.round(distanza / vasca)
  return Array.from({ length: nVasche }, (_, i) => ({
    n: i + 1,
    da: i * vasca,
    a: (i + 1) * vasca,
    bracciate: null,
    sr: null,        // frequenza in cicli/min
    srCicli: 3,      // su quanti cicli è stata misurata
    srT0: null       // appoggio per la misura in corso
  }))
}

export function provaNuova() {
  const distanza = 100
  const vasca = 50
  return {
    versione: 1,
    app: 'InnSyn',
    atleta: '',
    data: oggi(),
    stile: 'ra',
    vista: 'lat_sub',
    distanza,
    vasca,
    luogo: '',
    note: '',
    fps: 60,
    videoNome: '',
    marker: generaMarker(distanza, vasca),
    rotture: generaRotture(distanza, vasca),
    vasche: generaVasche(distanza, vasca),
    scatti: [],
    tracce: [],
    taglio: { inizio: 0, fine: null }
  }
}

export function rigeneraStruttura(p, distanza, vasca) {
  return {
    ...p,
    distanza,
    vasca,
    marker: generaMarker(distanza, vasca),
    rotture: generaRotture(distanza, vasca),
    vasche: generaVasche(distanza, vasca)
  }
}

function oggi() {
  const d = new Date()
  const gg = String(d.getDate()).padStart(2, '0')
  const mm = String(d.getMonth() + 1).padStart(2, '0')
  return `${gg}.${mm}.${d.getFullYear()}`
}
