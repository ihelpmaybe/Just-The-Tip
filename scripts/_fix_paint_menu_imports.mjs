import fs from 'node:fs'

const main = fs.readFileSync('src/app/tipMenu/registerPaintMenu.ts', 'utf8')
const impEnd = main.indexOf('import { registerPaintMenuCore }')
if (impEnd < 0) throw new Error('main imports marker missing')
const imports = main.slice(0, impEnd)
for (const f of ['registerPaintMenuCore.ts', 'registerPaintMenuPatterns.ts']) {
  const p = `src/app/tipMenu/${f}`
  let body = fs.readFileSync(p, 'utf8')
  if (!body.startsWith('// @ts-nocheck') && !body.trimStart().startsWith('import')) {
    fs.writeFileSync(p, imports + body)
    console.log('fixed', f)
  } else {
    console.log('skip', f)
  }
}
