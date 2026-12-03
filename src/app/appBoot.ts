import { isAddress, type Address } from 'viem'
import { CHAINS } from '../chain/config'
import { simulatePayment, type WatcherStatus } from '../chain/watcher'
import { isEmptyLovenseLocalIp } from '../device/lovense'
import type { DeviceController, DeviceBackend, DeviceStatus } from '../device/controller'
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

export type RegisterAppEventsDeps = {
  $: <T extends HTMLElement>(id: string) => T
  backendEl: HTMLSelectElement
  deviceUrlEl: HTMLInputElement
  appIdEl: HTMLInputElement
  chainEl: HTMLInputElement
  rpcListEl: HTMLTextAreaElement
  minEl: HTMLInputElement
  rpcFileEl: HTMLInputElement
  btnMenu: HTMLButtonElement
  drawer: HTMLElement
  drawerScrim: HTMLDivElement
  getState: () => Saved
  setState: (next: Saved) => void
  persist: () => void
  persistSettings: (s: Saved) => boolean
  showError: (msg: string) => void
  paintAddressPill: () => void
  paintRpcCount: () => void
  paintSession: () => void
  paintDevice: () => void
  syncUrlField: () => void
  getView: () => PageView
  showPage: (page: PageView, opts?: { fromHash?: boolean }) => void
  setDrawerOpen: (open: boolean) => void
  navigation: {
    drawerOpen: boolean
    syncingHash: boolean
  }
  device: DeviceController
  getUiReady: () => boolean
  setHardwareRecovering: (v: boolean) => void
  forgetHardwareRoster: () => void
  setBusy: (on: boolean) => void
  getBusy: () => boolean
  showBlePickerError: (e: unknown) => void
  adoptDiscoveredLovenseIp: () => void
  applyDeviceSettings: () => void
  liveBluetoothCount: () => number
  bleSilentReconnectSupported: typeof bleSilentReconnectSupported
  webBluetoothShellBlocked: () => string | null
  bleTipDismissKey: string
  getBleRelinkDismissed: () => boolean
  setBleRelinkDismissed: (v: boolean) => void
  blePersistFlagUrl: string
  buzzQueue: { clear: () => void }
  paintQueue: () => void
  getWatchStatus: () => WatcherStatus
  getDeviceConnected: () => boolean
  stopWatch: () => void
  startWatch: () => Promise<void>
  runSpoofTips: (mode: 'one' | 'everyToy' | 'ladder') => Promise<void>
  pageFromHash: typeof pageFromHash
  parseConnectPopupPaste: (clip: string) => { localIp?: string; appId?: string }
  isEmptyLovenseLocalIp: (v: string) => boolean
  lovenseLocalIpFieldValue: (v: string) => string
  formatRpcList: (urls: string[]) => string
  defaultRpcs: (key: import('../chain/config').ChainKey) => string[]
  parseRpcImportText: (text: string) => string[]
  mergeRpcLists: (a: string, b: string[]) => string
  closePatternWizard: () => void
  closePatternCatalog: () => void
  closeNeedWalletPopup: () => void
  closeShareCardModal: () => void
  wireModules: () => void
}

export function registerAppEvents(deps: RegisterAppEventsDeps) {
  deps.wireModules()

  for (const pick of document.querySelectorAll<HTMLButtonElement>('.backend-pick')) {
    pick.addEventListener('click', () => {
      const next = pick.dataset.backend as DeviceBackend
      if (!next || next === deps.backendEl.value) return
      deps.backendEl.value = next
      deps.backendEl.dispatchEvent(new Event('change', { bubbles: true }))
    })
  }
  deps.backendEl.addEventListener('change', () => {
    const next = deps.backendEl.value as DeviceBackend
    const state = deps.getState()
    const switched = next !== state.backend
    deps.setState({ ...state, backend: next })
    if (switched) {
      deps.setHardwareRecovering(false)
      deps.setState({ ...deps.getState(), hardwareLive: false })
    }
    deps.syncUrlField()
    deps.persist()
    deps.paintSession()
    deps.paintDevice()
    if (!switched) return
    deps.showError('')
    void (async () => {
      try {
        await deps.device.disconnect()
      } catch {
        /* already down */
      }
      if (deps.getUiReady()) deps.paintDevice()
    })()
  })

  deps.deviceUrlEl.addEventListener('paste', (e) => {
    const state = deps.getState()
    if (state.backend !== 'lovense' && state.backend !== 'lovense-remote') return
    const clip = e.clipboardData?.getData('text') || ''
    const parsed = deps.parseConnectPopupPaste(clip)
    if (!parsed.localIp && !parsed.appId) return
    e.preventDefault()
    if (parsed.localIp) {
      deps.deviceUrlEl.value = /^https?:\/\//i.test(parsed.localIp)
        ? parsed.localIp
        : parsed.localIp.includes('lovense.club')
          ? `https://${parsed.localIp}`
          : parsed.localIp
    }
    if (
      state.backend === 'lovense' &&
      parsed.appId &&
      !deps.appIdEl.value.trim()
    ) {
      deps.appIdEl.value = parsed.appId
    }
    deps.persist()
  })

  deps.deviceUrlEl.addEventListener('focus', () => {
    const state = deps.getState()
    if (state.backend !== 'lovense' && state.backend !== 'lovense-remote') return
    if (!deps.isEmptyLovenseLocalIp(deps.deviceUrlEl.value)) return
    deps.deviceUrlEl.value = deps.lovenseLocalIpFieldValue('')
    deps.deviceUrlEl.select()
  })

  deps.deviceUrlEl.addEventListener('blur', () => {
    const state = deps.getState()
    if (state.backend !== 'lovense' && state.backend !== 'lovense-remote') return
    if (!deps.isEmptyLovenseLocalIp(deps.deviceUrlEl.value)) return
    deps.deviceUrlEl.value = deps.lovenseLocalIpFieldValue('')
  })

  deps.chainEl.addEventListener('change', () => {
    deps.setState({ ...deps.getState(), chainKey: 'pulsechain' })
    deps.chainEl.value = 'pulsechain'
    deps.persist()
    deps.paintSession()
  })

  for (const el of [deps.deviceUrlEl, deps.appIdEl, deps.rpcListEl, deps.minEl]) {
    el.addEventListener('change', () => {
      deps.persist()
      deps.paintAddressPill()
      deps.paintRpcCount()
      deps.paintSession()
    })
    el.addEventListener('input', () => {
      if (el === deps.rpcListEl) deps.paintRpcCount()
    })
  }

  deps.$('btn-rpc-defaults').addEventListener('click', () => {
    deps.rpcListEl.value = deps.formatRpcList(
      deps.defaultRpcs(deps.chainEl.value as import('../chain/config').ChainKey),
    )
    deps.persist()
    deps.paintRpcCount()
  })

  deps.$('btn-rpc-clear').addEventListener('click', () => {
    deps.rpcListEl.value = ''
    deps.persist()
    deps.paintRpcCount()
  })

  deps.rpcFileEl.addEventListener('change', () => {
    const file = deps.rpcFileEl.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => {
      const incoming = deps.parseRpcImportText(String(reader.result || ''))
      deps.rpcListEl.value = deps.mergeRpcLists(deps.rpcListEl.value, incoming)
      deps.persist()
      deps.paintRpcCount()
      deps.showError('')
    }
    reader.onerror = () => deps.showError('Could not read RPC file')
    reader.readAsText(file)
    deps.rpcFileEl.value = ''
  })

  deps.btnMenu.addEventListener('click', (e) => {
    e.stopPropagation()
    deps.setDrawerOpen(!deps.navigation.drawerOpen)
  })
  deps.drawerScrim.addEventListener('click', () => deps.setDrawerOpen(false))
  for (const a of deps.drawer.querySelectorAll<HTMLAnchorElement>(
    'a.nav-item-link',
  )) {
    a.addEventListener('click', () => deps.setDrawerOpen(false))
  }
  deps.$('nav-home').addEventListener('click', () => deps.showPage('main'))
  deps.$('btn-home-brand').addEventListener('click', () => deps.showPage('main'))
  deps.$('nav-live').addEventListener('click', () => deps.showPage('live'))
  deps.$('nav-tip-menu').addEventListener('click', () => deps.showPage('menu'))
  deps.$('nav-obs').addEventListener('click', () => deps.showPage('obs'))
  deps.$('nav-settings').addEventListener('click', () => deps.showPage('settings'))

  const DEVICE_MIN_KEY = 'pulsefans.devicePanelMin'
  const devicePanel = deps.$('device-panel')
  const deviceMinBtn = deps.$<HTMLButtonElement>('btn-device-min')
  const deviceMinLabel = deps.$('device-min-label')
  function applyDeviceMinimized(min: boolean) {
    devicePanel.classList.toggle('is-minimized', min)
    deviceMinBtn.setAttribute('aria-expanded', min ? 'false' : 'true')
    deviceMinBtn.title = min ? 'Expand Device' : 'Minimize Device'
    deviceMinLabel.textContent = min ? 'Expand Device' : 'Minimize Device'
  }
  applyDeviceMinimized(localStorage.getItem(DEVICE_MIN_KEY) === '1')
  deviceMinBtn.addEventListener('click', () => {
    const next = !devicePanel.classList.contains('is-minimized')
    applyDeviceMinimized(next)
    try {
      localStorage.setItem(DEVICE_MIN_KEY, next ? '1' : '0')
    } catch {
      /* ignore quota */
    }
  })

  const WATCH_MIN_KEY = 'pulsefans.watchPanelMin'
  const watchPanel = deps.$('watch-panel')
  const watchMinBtn = deps.$<HTMLButtonElement>('btn-watch-min')
  const watchMinLabel = deps.$('watch-min-label')
  function applyWatchMinimized(min: boolean) {
    watchPanel.classList.toggle('is-minimized', min)
    watchMinBtn.setAttribute('aria-expanded', min ? 'false' : 'true')
    watchMinBtn.title = min ? 'Expand Go live' : 'Minimize Go live'
    watchMinLabel.textContent = min ? 'Expand Go live' : 'Minimize Go live'
  }
  applyWatchMinimized(localStorage.getItem(WATCH_MIN_KEY) === '1')
  watchMinBtn.addEventListener('click', () => {
    const next = !watchPanel.classList.contains('is-minimized')
    applyWatchMinimized(next)
    try {
      localStorage.setItem(WATCH_MIN_KEY, next ? '1' : '0')
    } catch {
      /* ignore quota */
    }
  })

  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return
    if (!deps.$('pattern-wizard').hidden) {
      deps.closePatternWizard()
      return
    }
    if (!deps.$('pattern-catalog').hidden) {
      deps.closePatternCatalog()
      return
    }
    if (!deps.$('export-need-wallet-modal').hidden) {
      deps.closeNeedWalletPopup()
      return
    }
    if (!deps.$('menu-share-modal').hidden) {
      deps.closeShareCardModal()
      return
    }
    const branding = document.getElementById('obs-branding-modal')
    if (branding && !branding.hidden) {
      branding.hidden = true
      return
    }
    if (deps.navigation.drawerOpen) deps.setDrawerOpen(false)
    else if (deps.getView() !== 'main') deps.showPage('main')
  })

  deps.$('btn-connect').addEventListener('click', () => {
    if (deps.getBusy()) return
    const state = deps.getState()
    deps.setState({ ...state, hardwareLive: true })
    const backend = (deps.backendEl.value as DeviceBackend) || state.backend

    if (backend === 'bluetooth') {
      deps.setState({ ...deps.getState(), backend: 'bluetooth' })
      const shellBlock = deps.webBluetoothShellBlocked()
      if (shellBlock) {
        deps.showError(shellBlock)
        void fetch('/api/open-chrome', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ url: `${location.origin}/` }),
        })
          .then(async (r) => {
            const j = (await r.json().catch(() => ({}))) as {
              ok?: boolean
              via?: string
            }
            if (j.ok) {
              deps.showError(`${shellBlock} · opened ${j.via || 'browser'}`)
            }
          })
          .catch(() => {})
        return
      }

      const startPicker = () => {
        const pick = deps.device.openBluetoothPicker()
        void pick
          .then(async () => {
            deps.setBusy(true)
            deps.persist()
            const s = deps.getState()
            deps.device.setDisabledToys(s.disabledToys)
            deps.device.setToyMotorMasks(s.toyMotorMasks || {})
            if (deps.bleSilentReconnectSupported()) {
              await deps.device.connect('bluetooth', { skipPicker: true }).catch(() => {})
            }
            const linked = deps.liveBluetoothCount()
            deps.showError('')
            if (linked > 0) {
              deps.$('device-status').textContent =
                linked >= 6
                  ? `Linked ${linked}`
                  : `Linked ${linked} · Add toy anytime for more`
            }
          })
          .catch((e) => {
            deps.showBlePickerError(e)
          })
          .finally(() => {
            deps.setBusy(false)
          })
      }
      startPicker()
      return
    }

    void (async () => {
      deps.setBusy(true)
      try {
        deps.persist()
        const s = deps.getState()
        deps.device.setDisabledToys(s.disabledToys)
        deps.device.setToyMotorMasks(s.toyMotorMasks || {})
        await deps.device.connect(state.backend)
        deps.adoptDiscoveredLovenseIp()
        deps.persist()
        deps.showError('')
      } catch (e) {
        deps.showError(e instanceof Error ? e.message : String(e))
      } finally {
        deps.setBusy(false)
      }
    })()
  })

  deps.$('btn-disconnect').addEventListener('click', () => {
    void (async () => {
      deps.setHardwareRecovering(false)
      const state = deps.getState()
      deps.setState({ ...state, hardwareLive: false })
      deps.forgetHardwareRoster()
      deps.persistSettings({ ...deps.getState(), hardwareLive: false, savedToys: [] })
      deps.setBusy(true)
      try {
        await deps.device.disconnect()
      } catch {
        /* already down */
      } finally {
        deps.setBusy(false)
        deps.showError('')
        deps.$('device-status').textContent = 'Disconnected'
        deps.paintDevice()
      }
    })()
  })

  deps.$('btn-ble-dismiss').addEventListener('click', () => {
    deps.setBleRelinkDismissed(true)
    try {
      localStorage.setItem(deps.bleTipDismissKey, '1')
    } catch {
      /* ignore */
    }
    deps.$('ble-relink').hidden = true
  })

  deps.$('btn-ble-flag').addEventListener('click', () => {
    const btn = deps.$('btn-ble-flag')
    void navigator.clipboard
      ?.writeText(deps.blePersistFlagUrl)
      .then(() => {
        btn.textContent = 'Copied — paste in Chrome address bar'
        deps.$('ble-relink-body').textContent =
          'Paste the copied link in Chrome, set it to Enabled, restart Chrome, then link your toys once. They come back on every refresh after that.'
      })
      .catch(() => {
        deps.$('ble-relink-body').textContent = `Open this in Chrome, set Enabled, restart: ${deps.blePersistFlagUrl}`
      })
  })

  deps.$('btn-ble-lovense').addEventListener('click', () => {
    deps.backendEl.value = 'lovense'
    deps.backendEl.dispatchEvent(new Event('change', { bubbles: true }))
    deps.showError('')
    deps.$('device-status').textContent =
      'Lovense Connect keeps toys linked across refreshes — open Connect, then click Connect'
  })

  deps.$('btn-scan').addEventListener('click', () => {
    if (deps.getBusy()) return
    if (!deps.getDeviceConnected()) return
    const state = deps.getState()
    const backend = (deps.backendEl.value as DeviceBackend) || state.backend

    if (backend === 'bluetooth') {
      deps.setState({ ...state, backend: 'bluetooth' })
      const shellBlock = deps.webBluetoothShellBlocked()
      if (shellBlock) {
        deps.showError(shellBlock)
        void fetch('/api/open-chrome', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ url: `${location.origin}/` }),
        }).catch(() => {})
        return
      }
      const pick = deps.device.openBluetoothPicker()
      void pick
        .then(async () => {
          deps.setBusy(true)
          deps.persist()
          deps.showError('')
          if (deps.bleSilentReconnectSupported()) {
            await deps.device.connect('bluetooth', { skipPicker: true }).catch(() => {})
          }
        })
        .catch((e) => {
          deps.showBlePickerError(e)
        })
        .finally(() => {
          deps.setBusy(false)
        })
      return
    }

    void (async () => {
      deps.setBusy(true)
      try {
        deps.persist()
        deps.applyDeviceSettings()
        await deps.device.scan(state.backend)
        deps.adoptDiscoveredLovenseIp()
        deps.persist()
        deps.showError('')
      } catch (e) {
        deps.showError(e instanceof Error ? e.message : String(e))
      } finally {
        deps.setBusy(false)
      }
    })()
  })

  deps.$('btn-test').addEventListener('click', () => {
    if (deps.getBusy()) return
    void (async () => {
      deps.setBusy(true)
      try {
        await deps.runSpoofTips('everyToy')
      } catch (e) {
        deps.showError(e instanceof Error ? e.message : String(e))
      } finally {
        deps.setBusy(false)
      }
    })()
  })

  deps.$('btn-stop').addEventListener('click', () => {
    deps.buzzQueue.clear()
    void deps.device.stopAll()
    deps.paintQueue()
  })

  deps.$('btn-watch').addEventListener('click', () => {
    if (deps.getBusy()) return
    void (async () => {
      if (deps.getWatchStatus().watching) {
        deps.stopWatch()
        return
      }
      deps.setBusy(true)
      try {
        await deps.startWatch()
      } catch (e) {
        deps.showError(e instanceof Error ? e.message : String(e))
      } finally {
        deps.setBusy(false)
      }
    })()
  })

  deps.$('btn-simulate').addEventListener('click', (ev) => {
    if (deps.getBusy()) return
    const fullLadder = (ev as MouseEvent).shiftKey
    void (async () => {
      deps.setBusy(true)
      try {
        await deps.runSpoofTips(fullLadder ? 'ladder' : 'one')
      } catch (e) {
        deps.showError(e instanceof Error ? e.message : String(e))
      } finally {
        deps.setBusy(false)
      }
    })()
  })

  window.addEventListener('hashchange', () => {
    if (deps.navigation.syncingHash) return
    const next = deps.pageFromHash()
    if (next !== deps.getView()) deps.showPage(next, { fromHash: true })
  })
}