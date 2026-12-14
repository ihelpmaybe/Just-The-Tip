import fs from 'fs'

let msg = fs.readFileSync(0, 'utf8')
const subject = msg.split(/\r?\n/)[0] || ''

const map = new Map([
  [
    'Include Pages bundle asset produced by the settings peel build.',
    'Include Pages bundle asset from the settings module split.',
  ],
  [
    'Peel settings persistence into types, normalize, and merge modules.',
    'Split settings persistence into types, normalize, and merge modules.',
  ],
  [
    'Peel stream tip alert mount into look, menu, and QR handler modules.',
    'Split stream tip alert mount into look, menu, and QR handler modules.',
  ],
  [
    'Peel Lovense Web Bluetooth reconnect path into a subclass module.',
    'Extract Lovense Web Bluetooth reconnect path into a subclass module.',
  ],
  [
    'Peel pattern list UI into its own module and harden QR bar SVG inject.',
    'Extract pattern list UI into its own module and tighten QR bar SVG inject.',
  ],
  [
    'Harden Pages entry: dark-first flash guard and exact dependency pins.',
    'Harden Pages entry: black flash guard and exact dependency pins.',
  ],
  [
    'Peel tip menu pack format helpers out of pack.js.',
    'Extract tip menu pack format helpers out of pack.js.',
  ],
  [
    'Modularize app entry: peel wiring into src/app modules.',
    'Modularize app entry: move wiring into src/app modules.',
  ],
])

let rest = msg.split(/\r?\n/).slice(1).join('\n')
let sub = map.has(subject) ? map.get(subject) : subject

// Catch leftover process subjects not listed above
if (/^Peel /i.test(sub)) {
  sub = sub.replace(/^Peel /i, 'Extract ')
}
sub = sub
  .replace(/\bpeel build\b/gi, 'module split')
  .replace(/\bdark-first\b/gi, 'black flash')

rest = rest
  .replace(/\bpeel\b/gi, 'split')
  .replace(/\bdark-first\b/gi, 'black flash')
  .replace(/\bhell\b/gi, 'quality')

process.stdout.write(sub + (rest ? '\n' + rest : ''))
