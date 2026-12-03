/**
 * Direct Lovense Web Bluetooth for desktop browsers.
 * ASCII UART (same protocol as Lovense BLE UART toys).
 *
 * Web Bluetooth only exposes services listed at requestDevice time.
 * Buttplug recommends gen1 + gen2 + 32 gen‑3 variants (34 total).
 * @see https://buttplug.io/stpihkal/protocols/lovense/
 */

export {
  blePickerOptions,
  extractMacAddress,
  isBlePickerCancel,
  webBluetoothShellBlocked,
  webBluetoothSupported,
  webBluetoothUnavailableMessage,
  BLE_PERSIST_FLAG_URL,
  bleSilentReconnectSupported,
  type WebBleToyInfo,
  type BleConnectHooks,
} from './webBluetooth/bleEnv'
export { LovenseWebBluetooth } from './webBluetooth/lovenseWebBluetooth'
