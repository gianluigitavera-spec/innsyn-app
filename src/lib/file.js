// Tutto resta in locale. Il video non viene mai caricato da nessuna parte:
// l'app riceve solo un riferimento al file sul disco.
// Su Chrome per Windows usiamo la File System Access API, che permette di
// riscrivere il .json accanto al video. Su iPad il motore è WebKit e quella
// API non esiste: si ricade sull'apertura classica e sul download.

export const supportaFileSystem =
  typeof window !== 'undefined' && 'showOpenFilePicker' in window

export async function apriVideo() {
  if (supportaFileSystem) {
    const [handle] = await window.showOpenFilePicker({
      types: [
        {
          description: 'Video',
          accept: { 'video/*': ['.mp4', '.mov', '.m4v', '.webm', '.avi'] }
        }
      ],
      multiple: false
    })
    const file = await handle.getFile()
    return { file, handle, url: URL.createObjectURL(file) }
  }
  return null
}

export function daInput(file) {
  return { file, handle: null, url: URL.createObjectURL(file) }
}

// Salva il .json con lo stesso nome del video, accanto al video.
export async function salvaAnalisi(prova, videoHandle) {
  const testo = JSON.stringify(prova, null, 2)
  const nome = nomeAnalisi(prova)

  if (supportaFileSystem) {
    try {
      const handle = await window.showSaveFilePicker({
        suggestedName: nome,
        types: [{ description: 'Analisi InnSyn', accept: { 'application/json': ['.json'] } }]
      })
      const w = await handle.createWritable()
      await w.write(testo)
      await w.close()
      return { ok: true, modo: 'disco' }
    } catch (e) {
      if (e && e.name === 'AbortError') return { ok: false, modo: 'annullato' }
      // se il picker non è disponibile si continua col download
    }
  }

  scarica(nome, testo)
  return { ok: true, modo: 'download' }
}

export async function apriAnalisi() {
  if (supportaFileSystem) {
    const [handle] = await window.showOpenFilePicker({
      types: [{ description: 'Analisi InnSyn', accept: { 'application/json': ['.json'] } }],
      multiple: false
    })
    const file = await handle.getFile()
    return JSON.parse(await file.text())
  }
  return null
}

export async function daInputJson(file) {
  return JSON.parse(await file.text())
}

export function nomeAnalisi(p) {
  const base = [p.atleta || 'atleta', `${p.distanza}${p.stile}`, p.data]
    .join('_')
    .replace(/[^\w.\-]+/g, '-')
    .toLowerCase()
  return `${base}.innsyn.json`
}

function scarica(nome, testo) {
  const blob = new Blob([testo], { type: 'application/json' })
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = nome
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 2000)
}
