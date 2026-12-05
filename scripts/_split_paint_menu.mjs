import fs from 'node:fs'

const path = 'src/app/tipMenu/registerPaintMenu.ts'
const raw = fs.readFileSync(path, 'utf8')
const lines = raw.split(/\r?\n/)
const marker = lines.findIndex((l) =>
  l.includes('studio.paintPatterns = function paintPatterns()'),
)
if (marker < 0) throw new Error('paintPatterns marker missing')

// Find end of import block / start of export function
const exportIdx = lines.findIndex((l) =>
  l.startsWith('export function registerPaintMenu'),
)
const imports = lines.slice(0, exportIdx).join('\n')
const before = lines.slice(exportIdx, marker) // includes "export function registerPaintMenu... {" through line before paintPatterns
const after = lines.slice(marker) // paintPatterns assignment through closing braces

// before ends with blank lines maybe; strip trailing blank inside function before paintPatterns
while (before.length && before[before.length - 1] === '') before.pop()

const coreBody = before
  .join('\n')
  // turn export registerPaintMenu into registerPaintMenuCore
  .replace(
    'export function registerPaintMenu(studio: TipMenuStudioBag): void {',
    'export function registerPaintMenuCore(studio: TipMenuStudioBag): void {',
  )

// after is paintPatterns + closing `}` of registerPaintMenu — need wrap
let patternsInner = after.join('\n')
// Remove the final closing brace of registerPaintMenu (last line should be `}`)
const trimmed = patternsInner.replace(/\n\}\s*$/, '\n')

const patternsFile = `${imports}

export function registerPaintMenuPatterns(studio: TipMenuStudioBag): void {
${trimmed}
}
`

const mainFile = `${imports}
import { registerPaintMenuCore } from './registerPaintMenuCore'
import { registerPaintMenuPatterns } from './registerPaintMenuPatterns'

export function registerPaintMenu(studio: TipMenuStudioBag): void {
  registerPaintMenuCore(studio)
  registerPaintMenuPatterns(studio)
}
`

fs.writeFileSync(
  'src/app/tipMenu/registerPaintMenuCore.ts',
  coreBody + '\n}\n',
)
fs.writeFileSync('src/app/tipMenu/registerPaintMenuPatterns.ts', patternsFile)
fs.writeFileSync(path, mainFile)
console.log({
  core: coreBody.split('\n').length,
  patterns: patternsFile.split('\n').length,
  main: mainFile.split('\n').length,
})
