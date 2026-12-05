import fs from 'node:fs'

const srcPath = 'src/device/webBluetooth/lovenseWebBluetooth.ts'
const raw = fs.readFileSync(srcPath, 'utf8')
const lines = raw.split(/\r?\n/)

const classStart = lines.findIndex((l) =>
  l.startsWith('export class LovenseWebBluetooth'),
)
if (classStart < 0) throw new Error('class not found')

const reconnectStart = lines.findIndex((l) =>
  l.includes('async tryReconnectKnown(opts?:'),
)
// Keep recovery timers + persistRemembered on the core (disconnectSync needs them).
const recoveryStart = lines.findIndex(
  (l, i) =>
    i > reconnectStart && l.trim().startsWith('private startBackgroundRecovery('),
)
if (reconnectStart < 0 || recoveryStart < 0) {
  throw new Error(`markers missing ${reconnectStart} ${recoveryStart}`)
}

const moveStart = reconnectStart
const moveEnd = recoveryStart

const importEnd = lines.findIndex((l) => l.startsWith('export type {'))
const imports = lines.slice(0, importEnd > 0 ? importEnd : classStart).join('\n')

const classHead = lines.slice(classStart, moveStart)
const moved = lines.slice(moveStart, moveEnd)
const classTail = lines.slice(moveEnd)

function protect(block) {
  return block.map((l) => l.replace(/^  private /, '  protected '))
}

const coreBody = protect([...classHead, ...classTail])
  .join('\n')
  .replace(
    'export class LovenseWebBluetooth {',
    'export class LovenseWebBluetoothCore {',
  )
  .replace(
    /ReturnType<LovenseWebBluetooth\['beginAdvertisementWatch'\]>/g,
    "ReturnType<LovenseWebBluetoothCore['beginAdvertisementWatch']>",
  )

const coreFile = `${imports}
${coreBody}
`

const movedProtected = protect(moved)
  .join('\n')
  .replace(
    /ReturnType<LovenseWebBluetooth\['beginAdvertisementWatch'\]>/g,
    "ReturnType<LovenseWebBluetoothCore['beginAdvertisementWatch']>",
  )

const mainFile = `/**
 * Lovense Web Bluetooth — reconnect entry on top of the GATT core.
 */
import { agentDbg } from '../../debugAgentLog'
import { webBluetoothSupported } from './bleEnv'
import { loadRememberedToys } from './bleRemembered'
import { LovenseWebBluetoothCore } from './lovenseWebBluetoothCore'

export type { WebBleToyInfo, BleConnectHooks } from './bleEnv'
export {
  blePickerOptions,
  extractMacAddress,
  isBlePickerCancel,
  webBluetoothShellBlocked,
  webBluetoothSupported,
  webBluetoothUnavailableMessage,
  BLE_PERSIST_FLAG_URL,
  bleSilentReconnectSupported,
} from './bleEnv'

export class LovenseWebBluetooth extends LovenseWebBluetoothCore {
  static readonly rememberedKey = LovenseWebBluetoothCore.rememberedKey
  static readonly rememberedKeyLegacy = LovenseWebBluetoothCore.rememberedKeyLegacy
  static loadRememberedToys = LovenseWebBluetoothCore.loadRememberedToys
  static dedupeRemembered = LovenseWebBluetoothCore.dedupeRemembered
  static loadRememberedNames = LovenseWebBluetoothCore.loadRememberedNames
  static clearRemembered = LovenseWebBluetoothCore.clearRemembered

${movedProtected}
}
`

fs.writeFileSync('src/device/webBluetooth/lovenseWebBluetoothCore.ts', coreFile)
fs.writeFileSync(srcPath, mainFile)
console.log({
  core: coreFile.split('\n').length,
  main: mainFile.split('\n').length,
  moved: moved.length,
})
