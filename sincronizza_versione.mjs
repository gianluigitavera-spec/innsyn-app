// La versione si scrive in un posto solo: "version" di package.json.
// Questo script la copia dove serve, prima di ogni avvio e di ogni build:
//   src/versione.js  → la mostra l'app, accanto al logo
//   public/sw.js     → il nome della cache, così i telefoni scaricano l'aggiornamento
import { readFileSync, writeFileSync } from 'node:fs'

const { version } = JSON.parse(readFileSync('package.json', 'utf8'))

writeFileSync(
  'src/versione.js',
  `// Generato da sincronizza_versione.mjs: non modificare a mano.\nexport const VERSIONE = '${version}'\n`
)

const sw = readFileSync('public/sw.js', 'utf8')
const nuovo = sw.replace(/const CACHE = 'innsyn-v[^']*'/, `const CACHE = 'innsyn-v${version}'`)
if (nuovo !== sw) writeFileSync('public/sw.js', nuovo)

console.log(`InnSyn v${version}`)
