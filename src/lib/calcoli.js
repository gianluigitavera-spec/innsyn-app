// Tutti i calcoli della race analysis derivano dai marker timbrati.
// Niente qui è stimato: se un marker manca, il valore risulta null e
// l'interfaccia lo lascia vuoto invece di inventarlo.

// L'inizio del taglio è lo zero della gara. Prima di qualsiasi conto
// riportiamo i tempi lì: il video può cominciare quando gli pare.
export function normalizza(prova) {
  const z = prova.taglio?.inizio || 0
  if (!z) return prova
  const giu = t => (t == null ? null : t - z)
  return {
    ...prova,
    marker: prova.marker.map(m => ({ ...m, t: giu(m.t) })),
    rotture: prova.rotture.map(r => ({ ...r, t: giu(r.t) })),
    scatti: (prova.scatti || []).map(s => ({ ...s, t: giu(s.t) }))
  }
}

export function tempoA(marker, metri) {
  const m = marker.find(x => x.metri === metri)
  return m && m.t != null ? m.t : null
}

export function delta(a, b) {
  if (a == null || b == null) return null
  return b - a
}

export function velocita(metri, tempo) {
  if (tempo == null || tempo <= 0) return null
  return metri / tempo
}

// Tabella di tutti i passaggi: parziale, cumulativo, m/s del segmento.
export function tabellaMarker(prova) {
  const out = []
  let prevT = 0
  let prevM = 0
  for (const m of prova.marker) {
    const split = m.t == null ? null : m.t - prevT
    const dist = m.metri - prevM
    out.push({
      ...m,
      distanzaSegmento: dist,
      split,
      cumulativo: m.t,
      ms: velocita(dist, split)
    })
    if (m.t != null) {
      prevT = m.t
      prevM = m.metri
    }
  }
  return out
}

// Parziali per vasca.
export function tabellaVasche(prova) {
  // Il parziale si misura sempre dal muro precedente, mai da "l'ultimo tempo
  // che avevo". Se un muro non è stato timbrato il parziale resta vuoto:
  // meglio un buco dichiarato che un numero sbagliato che sembra giusto.
  return prova.vasche.map(v => {
    const tPrec = v.da === 0 ? 0 : tempoA(prova.marker, v.da)
    const t = tempoA(prova.marker, v.a)
    const split = delta(tPrec, t)
    return {
      ...v,
      split,
      cumulativo: t,
      ms: velocita(prova.vasca, split)
    }
  })
}

// Scomposizione tecnica di ogni vasca:
//   skills = primi 15 m (partenza o uscita dalla virata) + ultimi 5 m (ingresso al muro o arrivo)
//   free   = quello che resta, cioè la nuotata pulita
// È la stessa scomposizione dei referti di race analysis.
export function tabellaFreeSwim(prova) {
  const out = []
  const L = prova.vasca

  for (const v of prova.vasche) {
    const tMuroPrec = v.da === 0 ? 0 : tempoA(prova.marker, v.da)
    const t15 = tempoA(prova.marker, v.da + 15)
    const tFine = tempoA(prova.marker, v.a)
    const t5 = tempoA(prova.marker, v.a - 5)

    const split = delta(tMuroPrec, tFine)
    const segIniziale = delta(tMuroPrec, t15)          // 15 m
    const segFinale = delta(t5, tFine)                 // 5 m (se il marker a -5 esiste)
    const skills = segIniziale == null || segFinale == null ? null : segIniziale + segFinale
    const free = skills == null || split == null ? null : split - skills

    // metri di nuotata pulita: la vasca meno i 15 iniziali meno i 5 finali
    const metriFree = t5 == null ? L - 15 : L - 15 - 5

    out.push({
      n: v.n,
      da: v.da,
      a: v.a,
      split,
      free,
      skills,
      metriFree,
      freeMs: velocita(metriFree, free)
    })
  }
  return out
}

// DPS ricavata da velocità pulita e frequenza: DPS = v * 60 / SR.
// È il modo in cui la calcolano i referti di gara, non dividendo i metri
// per il numero di bracciate.
export function tabellaEfficienza(prova) {
  const free = tabellaFreeSwim(prova)
  return prova.vasche.map((v, i) => {
    const f = free[i]
    const sr = v.sr
    const dps = sr && f.freeMs ? (f.freeMs * 60) / sr : null
    return {
      n: v.n,
      da: v.da,
      a: v.a,
      sr,
      dps,
      bracciate: v.bracciate,
      freeMs: f.freeMs
    }
  })
}

// Virate: ingresso negli ultimi 5 m, uscita nei primi 15 m, totale sui 20 m.
export function tabellaVirate(prova) {
  const out = []
  for (let i = 1; i < prova.vasche.length; i++) {
    const muro = prova.vasche[i].da
    const tIn = tempoA(prova.marker, muro - 5)
    const tMuro = tempoA(prova.marker, muro)
    const tOut = tempoA(prova.marker, muro + 15)
    const dentro = delta(tIn, tMuro)
    const fuori = delta(tMuro, tOut)
    out.push({
      n: i,
      muro,
      dentro,
      fuori,
      totale: dentro == null || fuori == null ? null : dentro + fuori
    })
  }
  return out
}

// Subacquee: tempo dal muro alla rottura, distanza stimata inserita a mano.
export function tabellaSubacquee(prova) {
  return prova.rotture.map(r => {
    const tMuro = r.muro === 0 ? 0 : tempoA(prova.marker, r.muro)
    const tempo = delta(tMuro, r.t)
    return {
      ...r,
      tempo,
      ms: r.distanza != null && tempo ? r.distanza / tempo : null
    }
  })
}

// Riepilogo in testa al referto.
export function riepilogo(prova) {
  const marker = prova.marker
  const totale = marker.length ? marker[marker.length - 1].t : null
  const meta = prova.distanza / 2
  const tMeta = tempoA(marker, meta)
  const primaMeta = tMeta
  const secondaMeta = delta(tMeta, totale)
  const partenza = tempoA(marker, 15)

  // finale: ultimo segmento della prova
  const ultimi = marker.length >= 2 ? marker[marker.length - 2] : null
  const finale = ultimi ? delta(ultimi.t, totale) : null
  const metriFinale = ultimi ? prova.distanza - ultimi.metri : null

  const virate = tabellaVirate(prova).filter(v => v.totale != null)
  const virataMedia = virate.length
    ? virate.reduce((a, v) => a + v.totale, 0) / virate.length
    : null

  const eff = tabellaEfficienza(prova)
  const srValidi = eff.filter(e => e.sr != null)
  const dpsValidi = eff.filter(e => e.dps != null)
  const bracciate = prova.vasche.reduce(
    (a, v) => (v.bracciate != null ? a + v.bracciate : a),
    0
  )

  return {
    totale,
    primaMeta,
    secondaMeta,
    scarto: primaMeta == null || secondaMeta == null ? null : secondaMeta - primaMeta,
    partenza,
    finale,
    metriFinale,
    virataMedia,
    srMedia: srValidi.length ? srValidi.reduce((a, e) => a + e.sr, 0) / srValidi.length : null,
    dpsMedia: dpsValidi.length ? dpsValidi.reduce((a, e) => a + e.dps, 0) / dpsValidi.length : null,
    bracciateTotali: bracciate || null,
    msMedia: velocita(prova.distanza, totale)
  }
}

// Frequenza da due battute distanti n cicli.
export function frequenzaDaCicli(t0, t1, cicli) {
  if (t0 == null || t1 == null || t1 <= t0 || !cicli) return null
  return (cicli * 60) / (t1 - t0)
}
