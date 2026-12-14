import fs from 'fs'

const path = 'src/app/appBoot.ts'
const lines = fs.readFileSync(path, 'utf8').split(/\r?\n/)

const head = lines.slice(0, 280).join('\n')
const eventsBody = lines.slice(280).join('\n')

const eventsFile = `import type { DeviceController, DeviceBackend } from '../device/controller'
import { bleSilentReconnectSupported } from '../device/webBluetooth'
import type { Saved } from '../state/settings'
import type { WatcherStatus } from '../chain/watcher'
import { pageFromHash } from '../ui/navigation'
import type { PageView } from '../ui/navigation'

${eventsBody}
`

const bootFile = `${head}

export type { RegisterAppEventsDeps } from './appBootEvents'
export { registerAppEvents } from './appBootEvents'
`

fs.writeFileSync('src/app/appBootEvents.ts', eventsFile)
fs.writeFileSync(path, bootFile)

console.log(
  'appBoot',
  bootFile.split('\n').length,
  'events',
  eventsFile.split('\n').length,
)
