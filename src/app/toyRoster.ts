import type { DeviceToy } from '../device/controller'
import { LovenseWebBluetooth } from '../device/webBluetooth'
import { isEmptyLovenseLocalIp } from '../device/lovense'
import type { Saved } from '../state/settings'
import {
  mergeLiveWithSavedToys,
  upsertSavedToys,
  savedToysEqual,
  isPersistedHardwareToy,
} from '../utils/tipFilterToys'

export type ToyRosterDeps = {
  getState: () => Saved
  setState: (next: Saved) => void
  getDeviceToys: () => DeviceToy[]
  getDeviceStatusToys: () => DeviceToy[]
  isDeviceReconnecting: () => boolean
  getHardwareRecovering: () => boolean
  setHardwareRecovering: (v: boolean) => void
  getRosterForgotten: () => boolean
  setRosterForgotten: (v: boolean) => void
  persistSettings: (s: Saved) => boolean
}

export function createToyRoster(deps: ToyRosterDeps) {
  function rememberedBleToys(): DeviceToy[] {
    const state = deps.getState()
    if (state.backend !== 'bluetooth') return []
    if (!toysRecovering()) return []
    const recovering = toysRecovering()
    return LovenseWebBluetooth.loadRememberedToys()
      .map((row) => {
        const id = row.id || (row.mac ? `mac:${row.mac}` : '')
        if (!id || !row.name) return null
        const toy: DeviceToy = {
          id,
          name: row.tag ? `${row.name} ${row.tag}` : row.name,
          connected: false,
          status: recovering ? 'reconnecting' : 'offline',
          source: 'bluetooth',
          extra: row.mac ? { mac: row.mac } : undefined,
        }
        return toy
      })
      .filter((toy): toy is DeviceToy => Boolean(toy))
  }

  function liveToys(): DeviceToy[] {
    return deps.getDeviceStatusToys()
  }

  function toyMatchesPickedBackend(toy: DeviceToy): boolean {
    const state = deps.getState()
    const src = String(toy.source || '')
    if (state.backend === 'bluetooth') return src === 'bluetooth' || src === 'ble'
    if (state.backend === 'intiface') return src === 'intiface'
    return src === 'lovense' || src === 'emu'
  }

  function rosterToys(): DeviceToy[] {
    const state = deps.getState()
    const merged = mergeLiveWithSavedToys(liveToys(), [
      ...(state.savedToys || []),
      ...rememberedBleToys(),
    ]).filter(toyMatchesPickedBackend)
    if (state.backend !== 'bluetooth' || !toysRecovering()) return merged
    return merged.map((toy) => {
      if (toy.source !== 'bluetooth') return toy
      if (toy.connected !== false) return toy
      return { ...toy, status: 'reconnecting' }
    })
  }

  function liveBluetoothCount(): number {
    return (deps.getDeviceStatusToys() || []).filter(
      (t) => t.source === 'bluetooth' && t.connected !== false,
    ).length
  }

  function rememberedBluetoothCount(): number {
    return LovenseWebBluetooth.loadRememberedToys().length
  }

  function toysRecovering(): boolean {
    return deps.getHardwareRecovering() || deps.isDeviceReconnecting()
  }

  function forgetHardwareRoster() {
    deps.setRosterForgotten(true)
    const state = deps.getState()
    deps.setState({ ...state, savedToys: [] })
    deps.persistSettings({ ...state, savedToys: [] })
    LovenseWebBluetooth.clearRemembered()
  }

  function rememberHardwareToys(live: DeviceToy[]) {
    const state = deps.getState()
    if ((live || []).some(isPersistedHardwareToy)) deps.setRosterForgotten(false)
    const previous = deps.getRosterForgotten() ? [] : state.savedToys || []
    const next = upsertSavedToys(live, previous)
    if (savedToysEqual(next, state.savedToys || [])) return
    deps.setState({ ...state, savedToys: next })
    deps.persistSettings({ ...state, savedToys: next })
  }

  function initialHardwareRecovering(state: Saved): boolean {
    return (
      state.hardwareLive !== false &&
      (state.backend === 'bluetooth' ||
        state.backend === 'intiface' ||
        ((state.backend === 'lovense' || state.backend === 'lovense-remote') &&
          !isEmptyLovenseLocalIp(state.lovenseLocalIp || '')))
    )
  }

  return {
    rememberedBleToys,
    liveToys,
    rosterToys,
    liveBluetoothCount,
    rememberedBluetoothCount,
    toysRecovering,
    forgetHardwareRoster,
    rememberHardwareToys,
    initialHardwareRecovering,
  }
}