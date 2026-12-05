import fs from 'node:fs'

const path = 'src/ui/patterns.ts'
let s = fs.readFileSync(path, 'utf8')
s = s.replace(/function toyMotorCount\([\s\S]*?\n\}\n/, '')
s = s.replace(
  /function durationSec\([\s\S]*?\n\}\n\nfunction sortPatterns\([\s\S]*?\n\}\n\n/,
  '',
)
s = s.replace(/^import \{[\s\S]*?\} from '\.\/patternViz'\n/m, '')
s = s.replace(
  /^import \{ tipAmountUsdTitle[\s\S]*?\} from '\.\.\/utils\/tipUsd'\n/m,
  '',
)
s = s.replace(/^import \{[\s\S]*?\} from '\.\.\/utils\/patterns'\n/m, '')
s = s.replace(
  /^import \{[\s\S]*?\} from '\.\.\/utils\/patternFit'\n/m,
  `import {
  channelLabel,
  toyChannelLabels,
} from '../utils/patternFit'
`,
)
s = s.replace(
  /^import \{[\s\S]*?\} from '\.\.\/utils\/pricing'\n/m,
  `import {
  MENU_SORTS,
  type MenuSort,
} from '../utils/pricing'
`,
)
fs.writeFileSync(path, s)
console.log('cleaned')
