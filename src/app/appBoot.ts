import { isAddress, type Address } from 'viem'
import { CHAINS } from '../chain/config'
import { simulatePayment } from '../chain/watcher'
import { isEmptyLovenseLocalIp } from '../device/lovense'
import type { DeviceController, DeviceStatus } from '../device/controller'
import { bleSilentReconnectSupported } from '../device/webBluetooth'
import type { Saved } from '../state/settings'
import { upsertSavedToys } from '../utils/tipFilterToys'
import {
  ladderSimTipJobs,
  sampleSimTipJob,
  testSimTipJobs,
} from '../utils/pricing'
import type { DeviceToy } from '../device/controller'
import { agentDbg } from '../debugAgentLog'
import { pageFromHash } from '../ui/navigation'
import type { PageView } from '../ui/navigation'

export type AppBootDeps = {
  $: <T extends HTMLElement>(id: string) => T
  getState: () => Saved
  setState: (next: Saved) => void
  persistSettings: (s: Saved) => boolean
  persist: () => void
  applyForm: () => void
  applyQueueSettings: () => void
  applyDeviceSettings: () => void
  device: DeviceController
  getDeviceStatus: () => DeviceStatus
  setDeviceStatus: (s: DeviceStatus) => void
  showError: (msg: string) => void
  rememberedBleToys: () => DeviceToy[]
  liveBluetoothCount: () => number
  rememberedBluetoothCount: () => number
  getHardwareRecovering: () => boolean
  setHardwareRecovering: (v: boolean) => void
  getWatchStartedAt: () => number | null
  setWatchStartedAt: (v: number | null) => void
  setUiReady: (v: boolean) => void
  paintMode: () => void
  paintDevice: () => void
  paintWatch: () => void
  paintFeed: () => void
  paintQueue: () => void
  paintSession: () => void
  scheduleStreamMenuPush: () => void
  showPage: (page: PageView, opts?: { fromHash?: boolean }) => void
  setDrawerOpen: (open: boolean) => void
  startWatch: () => Promise<void>
  tipBuzzToys: () => import('../utils/patternFit').CapabilitySource[]
  ensureDeviceReady: () => Promise<void>
  onPayment: (payment: import('../chain/watcher').PaymentEvent) => void | Promise<void>
}

export function runSpoofTips(
  deps: Pick<
    AppBootDeps,
    | '$'
    | 'getState'
    | 'persist'
    | 'showError'
    | 'ensureDeviceReady'
    | 'onPayment'
    | 'tipBuzzToys'
  >,
  mode: 'one' | 'everyToy' | 'ladder',
) {
  return async () => {
    deps.persist()
    const state = deps.getState()
    await deps.ensureDeviceReady()
    const to = isAddress(state.receive)
      ? (state.receive as Address)
      : ('0x0000000000000000000000000000000000000000' as Address)
    const symbol = CHAINS[state.chainKey].symbol
    const toys = deps.tipBuzzToys()
    const jobOpts = {
      prices: state.patternPrices,
      disabled: state.disabledPatterns,
      toyPrices: state.toyPatternPrices,
      toys,
      minAmount: 0,
      maxTips: Math.min(48, Math.max(12, state.maxQueue || 32)),
    }
    const jobs =
      mode === 'ladder'
        ? ladderSimTipJobs(jobOpts)
        : mode === 'everyToy'
          ? testSimTipJobs(jobOpts)
          : (() => {
              const one = sampleSimTipJob(jobOpts)
              return one ? [one] : []
            })()
    if (!jobs.length) {
      deps.showError(
        'No sim tips — enable patterns that fit a Buzz-on linked toy (rotate needs Nora, multi needs dual motors)',
      )
      return
    }
    for (const job of jobs) {
      void deps.onPayment(
        simulatePayment(to, job.amount, symbol, {
          pattern: job.pattern,
          toyId: job.toyId || undefined,
          name: job.name,
          price: job.price,
          toyLabel: job.toyLabel || undefined,
        }),
      )
    }
    if (mode === 'ladder') {
      deps.$('queue-status').textContent = `Spoofed ${jobs.length} forced tips (per-toy patterns, incl. rotate/thrust) · queue playing`
    } else if (mode === 'everyToy') {
      const names = jobs.map((j) => j.toyLabel || j.name).filter(Boolean)
      deps.$('queue-status').textContent = `Test · ${jobs.length} toy(s) playing${
        names.length ? ` · ${names.join(', ')}` : ''
      }`
    } else {
      deps.$('queue-status').textContent = `Test · ${jobs[0]!.name}${
        jobs[0]!.toyLabel ? ` · ${jobs[0]!.toyLabel}` : ''
      }`
    }
    deps.showError('')
  }
}

export function finishAppMount(deps: AppBootDeps) {
  deps.applyForm()
  deps.applyQueueSettings()
  const state = deps.getState()
  if (!(state.savedToys || []).length) {
    const remembered = deps.rememberedBleToys()
    if (remembered.length) {
      const savedToys = upsertSavedToys([], remembered)
      deps.setState({ ...state, savedToys })
      deps.persistSettings({ ...deps.getState(), savedToys })
    }
  }
  if (state.watchLive && state.watchLiveSince) {
    deps.setWatchStartedAt(state.watchLiveSince)
  }
  deps.setUiReady(true)
  deps.paintMode()
  deps.paintDevice()
  deps.paintWatch()
  deps.paintFeed()
  deps.paintQueue()
  deps.paintSession()
  deps.setDrawerOpen(false)
  deps.showPage(pageFromHash(), { fromHash: true })
  deps.scheduleStreamMenuPush()

  const runAfterWindowLoad = (fn: () => void) => {
    const kick = () => window.setTimeout(fn, 0)
    if (document.readyState === 'complete') kick()
    else window.addEventListener('load', kick, { once: true })
  }

  runAfterWindowLoad(() => {
    if (deps.getState().watchLive) void deps.startWatch()
    void recoverHardware(deps)
  })

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible') return
    const s = deps.getState()
    if (s.backend !== 'bluetooth') return
    if (deps.device.isReconnecting) return
    const remembered = deps.rememberedBluetoothCount()
    if (deps.device.isConnected && deps.liveBluetoothCount() >= Math.max(1, remembered)) {
      return
    }
    if (!bleSilentReconnectSupported() && !remembered) return
    void deps.device.connect('bluetooth', { skipPicker: true }).catch(() => {})
  })
}

export async function recoverHardware(deps: AppBootDeps) {
  const state = deps.getState()
  try {
    deps.applyDeviceSettings()

    if (state.hardwareLive === false) {
      deps.setHardwareRecovering(false)
      deps.setDeviceStatus({
        backend: state.backend,
        connected: false,
        devices: [],
        toys: [],
        message: 'Disconnected',
      })
      deps.paintDevice()
      return
    }

    if (state.backend === 'bluetooth') {
      try {
        await deps.device.connect('bluetooth', {
          skipPicker: true,
          waitForAds: true,
        })
        deps.showError('')
      } catch {
        /* first pass may miss toys still waking */
      }
      agentDbg('D', 'appBoot:bluetooth', 'boot reconnect done', {
        isConnected: deps.device.isConnected,
        activeBackend: deps.device.activeBackend,
        live: deps.liveBluetoothCount(),
        remembered: deps.rememberedBluetoothCount(),
        silentOk: bleSilentReconnectSupported(),
        status: deps.getDeviceStatus().message,
        toys: (deps.getDeviceStatus().toys || []).map((t) => ({
          id: t.id,
          name: t.name,
          connected: t.connected,
        })),
      })
      deps.paintDevice()
      return
    }

    const canAutoLovense =
      (state.backend === 'lovense' || state.backend === 'lovense-remote') &&
      !isEmptyLovenseLocalIp(state.lovenseLocalIp || '')
    const canAutoIntiface = state.backend === 'intiface'

    if (!canAutoLovense && !canAutoIntiface) {
      deps.setDeviceStatus({
        backend: state.backend,
        connected: false,
        devices: [],
        toys: [],
        message:
          state.backend === 'lovense'
            ? 'Open Connect, then click Connect'
            : state.backend === 'lovense-remote'
              ? 'Open Remote Game Mode, paste Local IP, then Connect'
              : 'Not connected',
      })
      deps.paintDevice()
      return
    }

    deps.setDeviceStatus({
      ...deps.getDeviceStatus(),
      backend: state.backend,
      connected: false,
      devices: [],
      toys: [],
      message: 'Reconnecting…',
    })
    deps.paintDevice()
    try {
      await deps.device.connect(state.backend)
      deps.showError('')
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e)
      deps.setDeviceStatus({
        backend: state.backend,
        connected: false,
        devices: [],
        toys: [],
        message: 'Not connected',
      })
      deps.paintDevice()
      if (
        !/could not reach|connect first|local ip required|not running/i.test(
          msg,
        )
      ) {
        deps.showError(msg)
      }
    }
  } finally {
    deps.setHardwareRecovering(deps.device.isReconnecting)
    deps.paintDevice()
  }
}


export type { RegisterAppEventsDeps } from './appBootEvents'
export { registerAppEvents } from './appBootEvents'
