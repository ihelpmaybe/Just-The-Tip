import { isEmptyLovenseLocalIp } from '../device/lovense'
import type {
  DeviceController,
  DeviceStatus,
  DeviceToy,
} from '../device/controller'
import {
  BLE_PERSIST_FLAG_URL,
  bleSilentReconnectSupported,
  isBlePickerCancel,
  LovenseWebBluetooth,
  webBluetoothShellBlocked,
  webBluetoothUnavailableMessage,
} from '../device/webBluetooth'
import type { Saved } from '../state/settings'
import { paintToyCard } from '../ui/toys'
import {
  identityKeysForToy,
  type ToyIdentityOverride,
} from '../utils/toyIdentity'
import { agentDbg } from '../debugAgentLog'

export type DeviceUiDeps = {
  $: <T extends HTMLElement>(id: string) => T
  deviceUrl: HTMLInputElement
  getState: () => Saved
  setState: (next: Saved) => void
  getDeviceStatus: () => DeviceStatus
  setDeviceStatus: (s: DeviceStatus) => void
  device: DeviceController
  persistSettings: (s: Saved) => boolean
  readForm: () => Saved
  showError: (msg: string) => void
  rosterToys: () => DeviceToy[]
  toysRecovering: () => boolean
  liveBluetoothCount: () => number
  isElectronShell: () => boolean
  getBusy: () => boolean
  setBusy: (on: boolean) => void
  paintSession: () => void
  paintPatterns: () => void
  getBleRelinkDismissed: () => boolean
  setBleRelinkDismissed: (v: boolean) => void
  bleTipDismissKey: string
  applyBusyToActions: () => void
}

export function createDeviceUi(deps: DeviceUiDeps) {
  function showBlePickerError(e: unknown) {
    const deviceStatus = deps.getDeviceStatus()
    const linked = (deviceStatus.toys || []).filter(
      (t) => t.source === 'bluetooth' && t.connected !== false,
    )
    if (isBlePickerCancel(e) && linked.length) {
      deps.showError('')
      deps.$('device-status').textContent = `Linked · ${linked
        .map((t) => t.name)
        .join(' · ')} · ${linked.length} online · Add toy for the next one`
      return
    }
    deps.showError(e instanceof Error ? e.message : String(e))
  }

  function adoptDiscoveredLovenseIp() {
    const state = deps.getState()
    if (state.backend !== 'lovense' && state.backend !== 'lovense-remote') return
    const ip = deps.device.lovenseLocalIp.trim()
    if (isEmptyLovenseLocalIp(ip)) return
    if (
      deps.deviceUrl.value.trim() === ip &&
      state.lovenseLocalIp.trim() === ip
    ) {
      return
    }
    deps.deviceUrl.value = ip
    /* persist() from app after wire */
  }

  function paintLinkLights() {
    const deviceStatus = deps.getDeviceStatus()
    const state = deps.getState()
    const live = deviceStatus.connected ? deviceStatus.backend : ''
    const picked = state.backend
    const labels: Record<string, string> = {
      bluetooth: 'Bluetooth',
      lovense: 'Lovense Connect',
      'lovense-remote': 'Lovense Remote',
      intiface: 'Intiface',
    }
    for (const key of [
      'lovense',
      'lovense-remote',
      'bluetooth',
      'intiface',
    ] as const) {
      const on = live === key
      const isPicked = picked === key
      const name = labels[key]
      const title = on
        ? `${name} · connected`
        : isPicked
          ? `${name} · selected`
          : name
      const header = document.getElementById(`link-light-${key}`)
      if (header) {
        header.classList.toggle('is-on', on)
        header.classList.toggle('is-picked', isPicked && !on)
        header.title = title
      }
      const pick = document.getElementById(`backend-pick-${key}`)
      if (pick) {
        pick.classList.toggle('is-on', on)
        pick.classList.toggle('is-picked', isPicked && !on)
        pick.setAttribute('aria-pressed', isPicked || on ? 'true' : 'false')
        pick.title = title
      }
    }
  }

  function paintBleRelink() {
    const box = deps.$('ble-relink')
    const title = deps.$('ble-relink-title')
    const body = deps.$('ble-relink-body')
    const state = deps.getState()
    const live = deps.liveBluetoothCount()

    if (
      state.backend !== 'bluetooth' ||
      webBluetoothShellBlocked() ||
      deps.getBleRelinkDismissed() ||
      live > 0 ||
      deps.device.isReconnecting
    ) {
      box.hidden = true
      return
    }

    try {
      const cleaned = LovenseWebBluetooth.loadRememberedToys()
      if (cleaned.length) {
        localStorage.setItem(
          LovenseWebBluetooth.rememberedKey,
          JSON.stringify(cleaned),
        )
      }
      for (const key of LovenseWebBluetooth.rememberedKeyLegacy) {
        localStorage.removeItem(key)
      }
    } catch {
      /* ignore */
    }

    const remembered = LovenseWebBluetooth.loadRememberedNames()
    if (!remembered.length) {
      box.hidden = true
      return
    }

    box.hidden = false
    title.textContent = 'Re-link after refresh'
    const n = remembered.length
    body.textContent = bleSilentReconnectSupported()
      ? `Last session: ${n} Bluetooth toy${n === 1 ? '' : 's'}. Keep them powered on, then Link toy.`
      : deps.isElectronShell()
        ? `After refresh, Link toy again for each of your ${n} toy${n === 1 ? '' : 's'}.`
        : `This browser asks again after each refresh. Hit Link toy, then Add toy for each of your ${n} toy${n === 1 ? '' : 's'}.`
    deps.$('btn-ble-lovense').hidden = true
    deps.$('btn-ble-flag').hidden = deps.isElectronShell()
  }

  function paintDevice() {
    const state = deps.getState()
    const deviceStatus = deps.getDeviceStatus()
    const busy = deps.getBusy()
    const pill = deps.$('device-pill')
    const connectBtn = deps.$('btn-connect')
    const disconnectBtn = deps.$<HTMLButtonElement>('btn-disconnect')
    const scanBtn = deps.$<HTMLButtonElement>('btn-scan')
    const backendForUi = state.backend
    const on = deviceStatus.connected
    try {
      ;(window as unknown as { __jttBleLinked?: unknown }).__jttBleLinked = (
        deviceStatus.toys || []
      )
        .filter((t) => t.source === 'bluetooth' || t.source === 'ble')
        .map((t) => ({
          id: String(t.id || ''),
          name: String(t.name || t.toyType || ''),
          mac: t.extra?.mac != null ? String(t.extra.mac) : '',
          connected: t.connected !== false,
        }))
    } catch {
      /* ignore */
    }
    const recovering =
      backendForUi === 'bluetooth' && deps.toysRecovering() && !on
    pill.textContent =
      backendForUi === 'bluetooth'
        ? on
          ? 'bluetooth'
          : recovering
            ? 'linking'
            : 'off'
        : backendForUi === 'intiface'
          ? on
            ? 'intiface'
            : 'off'
          : on
            ? 'connected'
            : recovering
              ? 'linking'
              : 'off'
    pill.classList.toggle('on', on)
    connectBtn.textContent =
      backendForUi === 'bluetooth'
        ? on
          ? 'Add toy'
          : 'Link toy'
        : 'Connect'
    connectBtn.title =
      backendForUi === 'bluetooth' && on
        ? 'Open the Bluetooth picker to link another toy (keeps existing links)'
        : backendForUi === 'bluetooth'
          ? deps.isElectronShell()
            ? 'Open the Bluetooth picker and choose a toy'
            : 'Open the browser Bluetooth picker'
          : 'Find and link a toy'
    scanBtn.hidden = backendForUi === 'bluetooth' || !on
    scanBtn.textContent = 'Refresh'
    scanBtn.title = 'Refresh the toy list'

    const list = deps.$('toy-list')
    const empty = deps.$('toy-empty')
    const box = deps.$('toy-box')
    list.replaceChildren()

    const toys = deps.rosterToys()
    const show = toys.filter((t) => t.source !== 'preview')

    if (show.length) {
      box.classList.add('has-toys')
      empty.hidden = true
      const errEl = deps.$('err')
      if (
        !errEl.hidden &&
        /no device selected|cancelled · pick a toy/i.test(errEl.textContent || '') &&
        show.some((t) => t.source === 'bluetooth' && t.connected !== false)
      ) {
        deps.showError('')
      }
      const off = new Set(state.disabledToys)
      for (const toy of show) {
        list.append(
          paintToyCard(toy, {
            buzzOn: toy.id ? !off.has(toy.id) : true,
            testing: busy,
            motorMask: toy.id ? state.toyMotorMasks?.[toy.id] : undefined,
            onMotorMask: (id, motors) => {
              const next = { ...(state.toyMotorMasks || {}) }
              if (!motors.length) delete next[id]
              else next[id] = motors
              deps.setState({ ...deps.getState(), toyMotorMasks: next })
              deps.device.setToyMotorMasks(deps.getState().toyMotorMasks)
              deps.persistSettings({
                ...deps.readForm(),
                toyMotorMasks: deps.getState().toyMotorMasks,
              })
              paintDevice()
            },
            onToggleBuzz: (id, enabled) => {
              const set = new Set(state.disabledToys)
              if (enabled) set.delete(id)
              else set.add(id)
              const disabledToys = [...set]
              deps.setState({ ...deps.getState(), disabledToys })
              deps.device.setDisabledToys(disabledToys)
              deps.persistSettings({
                ...deps.readForm(),
                disabledToys,
              })
              paintDevice()
              deps.paintPatterns()
            },
            onIdentity: (id, product) => {
              const hit =
                (deviceStatus.toys || []).find((t) => t.id === id) ||
                ({ id } as { id: string; extra?: DeviceToy['extra'] })
              const keys = identityKeysForToy(hit)
              const next: Record<string, ToyIdentityOverride> = {
                ...(deps.getState().toyIdentity || {}),
              }
              const productId = String(product || '')
                .trim()
                .toLowerCase()
              for (const k of keys.length ? keys : [id]) {
                if (!productId || productId === 'auto') {
                  delete next[k]
                } else {
                  next[k] = { product: productId }
                }
              }
              deps.setState({ ...deps.getState(), toyIdentity: next })
              deps.device.setToyIdentity(next)
              deps.persistSettings({
                ...deps.readForm(),
                toyIdentity: next,
              })
              deps.device.refreshToys()
              deps.paintPatterns()
            },
            onTestFeature: (id, channel) => {
              if (busy) return
              const runTest = async (toyId: string) => {
                deps.setBusy(true)
                try {
                  const live = (deviceStatus.toys || []).map((t) => ({
                    id: t.id,
                    name: t.name,
                    connected: t.connected !== false,
                    source: t.source,
                  }))
                  agentDbg('E', 'deviceUi:onTestFeature', 'feature test click', {
                    id: toyId,
                    channel,
                    deviceConnected: deviceStatus.connected,
                    bleLinked: deps.device.isConnected,
                    live,
                  })
                  await deps.device.testFeature(toyId, channel, 3000)
                  deps.showError('')
                } catch (e) {
                  agentDbg('E', 'deviceUi:onTestFeature', 'feature test error', {
                    id: toyId,
                    channel,
                    err: e instanceof Error ? e.message : String(e),
                  })
                  deps.showError(e instanceof Error ? e.message : String(e))
                } finally {
                  deps.setBusy(false)
                }
              }
              const liveHit = (deviceStatus.toys || []).some(
                (t) => t.id === id && t.connected !== false,
              )
              if (state.backend === 'bluetooth' && !liveHit) {
                const pick = deps.device.openBluetoothPicker()
                void pick
                  .then((info) => {
                    const toyId =
                      (deviceStatus.toys || []).some(
                        (t) => t.id === id && t.connected !== false,
                      )
                        ? id
                        : info.id || id
                    return runTest(toyId)
                  })
                  .catch((e) => {
                    showBlePickerError(e)
                  })
                return
              }
              void runTest(id)
            },
          }),
        )
      }
    } else {
      box.classList.remove('has-toys')
      empty.hidden = false
      if (deviceStatus.connected) {
        empty.textContent = 'No toys online'
      } else {
        empty.textContent = 'Not connected'
      }
    }

    const bits = [deviceStatus.message || '']
    if (backendForUi === 'bluetooth' && webBluetoothShellBlocked()) {
      bits.unshift(webBluetoothUnavailableMessage())
    }
    if (
      deviceStatus.endpoint &&
      deviceStatus.backend !== 'bluetooth'
    ) {
      bits.push(`endpoint ${deviceStatus.endpoint}`)
    }
    const buzzN = show.filter(
      (t) => t.id && !state.disabledToys.includes(t.id),
    ).length
    if (show.length) {
      bits.push(`${buzzN}/${show.length} set to buzz`)
    }
    deps.$('device-status').textContent = bits.filter(Boolean).join(' · ')
    disconnectBtn.hidden = !show.length && !deviceStatus.connected
    const lovenseLink =
      backendForUi === 'lovense' || backendForUi === 'lovense-remote'
    disconnectBtn.textContent =
      deviceStatus.connected && !lovenseLink ? 'Disconnect all' : 'Disconnect'
    disconnectBtn.title = lovenseLink
      ? backendForUi === 'lovense-remote'
        ? 'Stop this page talking to Remote. Does not close the Lovense app. Stays off after refresh.'
        : 'Stop this page talking to Connect. Does not close the Lovense app. Stays off after refresh.'
      : deviceStatus.connected
        ? 'Drop every live toy'
        : 'Clear leftover toys from last session'
    paintLinkLights()
    paintBleRelink()
    deps.applyBusyToActions()
    deps.paintSession()
  }

  return {
    paintDevice,
    showBlePickerError,
    adoptDiscoveredLovenseIp,
    paintLinkLights,
    paintBleRelink,
    blePersistFlagUrl: BLE_PERSIST_FLAG_URL,
  }
}