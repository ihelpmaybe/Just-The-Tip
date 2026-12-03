import { isAddress } from 'viem'
import { activeBridges } from '../chain/bridges'
import { activeChainLogs } from '../chain/chainLogs'
import { parseRpcList } from '../chain/config'
import { activePools } from '../chain/pools'
import type { WatcherStatus } from '../chain/watcher'
import {
  LOVENSE_APPID_PLACEHOLDER,
  LOVENSE_HINT,
  LOVENSE_REMOTE_HINT,
  LOVENSE_LOCAL_IP_PLACEHOLDER,
  lovenseLocalIpFieldValue,
} from '../device/lovense'
import { bleSilentReconnectSupported } from '../device/webBluetooth'
import type { DeviceStatus } from '../device/controller'
import type { Saved } from '../state/settings'
import { PATTERNS } from '../utils/patterns'
import { short } from '../ui/dom'
import type { BuzzQueueStatus } from '../utils/buzzQueue'

export type SessionUiElements = {
  deviceUrl: HTMLInputElement
  appId: HTMLInputElement
  rpcList: HTMLTextAreaElement
  receive: HTMLInputElement
  chain: HTMLInputElement
}

export type SessionUiDeps = {
  $: <T extends HTMLElement>(id: string) => T
  elements: SessionUiElements
  getState: () => Saved
  getDeviceStatus: () => DeviceStatus
  getWatchStatus: () => WatcherStatus
  labelForAddress: (addr: string) => string
  isElectronShell: () => boolean
}

export function createSessionUi(deps: SessionUiDeps) {
  function paintRpcCount() {
    const n = parseRpcList(deps.elements.rpcList.value).length
    deps.$('rpc-count').textContent = n
      ? `(${n} active)`
      : '(using chain defaults when empty)'
  }

  function syncUrlField() {
    const state = deps.getState()
    const label = deps.$('url-label')
    const field = deps.$('url-field')
    const appField = deps.$('appid-field')
    const { deviceUrl, appId } = deps.elements
    const noEndpoint = state.backend === 'bluetooth'
    const noAppId = state.backend !== 'lovense'

    if (state.backend === 'bluetooth') {
      const inDesktop = deps.isElectronShell()
      deps.$('device-hint').textContent = inDesktop
        ? 'Bluetooth stays in this app. Link toy opens a picker — select several toys and link them together. Add toy links more without dropping the first.'
        : bleSilentReconnectSupported()
          ? 'Bluetooth in this browser window. After a refresh, Link toy brings them back. Same button adds the next one.'
          : 'Bluetooth in this browser window. After a refresh you pick each toy again — that is the Bluetooth picker, not Lovense Connect.'
    } else if (state.backend === 'intiface') {
      label.textContent = 'Intiface WebSocket'
      deviceUrl.placeholder = 'ws://127.0.0.1:12345'
      deviceUrl.value = state.intifaceUrl
      deps.$('device-hint').textContent =
        'Advanced multi-brand stack. Most people should use Lovense Connect.'
    } else if (state.backend === 'lovense-remote') {
      label.textContent = 'Local IP'
      deviceUrl.placeholder = LOVENSE_LOCAL_IP_PLACEHOLDER
      deviceUrl.value = lovenseLocalIpFieldValue(state.lovenseLocalIp)
      appId.placeholder = LOVENSE_APPID_PLACEHOLDER
      appId.value = state.lovenseAppId
      deps.$('device-hint').textContent = LOVENSE_REMOTE_HINT
    } else {
      label.textContent = 'Local IP'
      deviceUrl.placeholder = LOVENSE_LOCAL_IP_PLACEHOLDER
      deviceUrl.value = lovenseLocalIpFieldValue(state.lovenseLocalIp)
      appId.placeholder = LOVENSE_APPID_PLACEHOLDER
      appId.value = state.lovenseAppId
      deps.$('device-hint').textContent = LOVENSE_HINT
    }

    const lovenseOn = state.backend === 'lovense'
    deps.$('lovense-download').hidden = !lovenseOn

    field.hidden = noEndpoint
    appField.hidden = noAppId
    field.classList.remove('is-idle')
    appField.classList.remove('is-idle')
    deviceUrl.disabled = noEndpoint
    appId.disabled = noAppId
  }

  function paintAddressPill() {
    const raw = deps.elements.receive.value.trim()
    const pill = deps.$('address-pill')
    if (!raw) {
      pill.textContent = 'required'
      pill.classList.remove('on', 'bad')
      return
    }
    if (isAddress(raw)) {
      pill.textContent = 'valid'
      pill.classList.add('on')
      pill.classList.remove('bad')
    } else {
      pill.textContent = 'invalid'
      pill.classList.add('bad')
      pill.classList.remove('on')
    }
  }

  function paintSession() {
    const state = deps.getState()
    const deviceStatus = deps.getDeviceStatus()
    const watchStatus = deps.getWatchStatus()
    const backend =
      state.backend === 'bluetooth'
        ? 'Bluetooth'
        : state.backend === 'lovense'
          ? 'Lovense Connect'
          : state.backend === 'lovense-remote'
            ? 'Lovense Remote'
            : state.backend === 'intiface'
              ? 'Intiface'
              : 'Lovense Connect'
    const wallet = isAddress(state.receive)
      ? (() => {
          const lab = deps.labelForAddress(state.receive)
          return lab ? `${lab} (${short(state.receive)})` : short(state.receive)
        })()
      : 'wallet not set'
    const on = PATTERNS.length - state.disabledPatterns.length
    const deviceOn = deviceStatus.connected ? 'connected' : 'off'
    const watch = watchStatus.watching ? 'watching' : 'idle'
    const toysOn =
      deviceStatus.toys?.filter(
        (t) => t.id && !state.disabledToys.includes(t.id),
      ).length ?? 0
    const toysTotal = deviceStatus.toys?.length ?? 0

    deps.$('session-line').textContent = [
      wallet,
      `${backend} · ${deviceOn}`,
      watch,
      `${on} patterns on`,
    ].join(' · ')
    deps.$('device-summary').textContent = [
      backend,
      deviceOn,
      toysTotal
        ? `toys ${toysOn}/${toysTotal} buzz`
        : 'no toys yet',
    ].join(' · ')
  }

  function paintMode() {
    /* Practice toggle removed — Fake a tip is the test path. */
  }

  return {
    paintRpcCount,
    syncUrlField,
    paintAddressPill,
    paintSession,
    paintMode,
  }
}

export type WatchUiState = {
  wasWatching: boolean
  watchStartedAt: number | null
  liveFlashTimeout: ReturnType<typeof setTimeout> | null
  watchUptimeInterval: ReturnType<typeof setInterval> | null
}

export type WatchUiDeps = {
  $: <T extends HTMLElement>(id: string) => T
  getState: () => Saved
  getWatchStatus: () => WatcherStatus
  getTimings: () => WatchUiState
  setTimings: (patch: Partial<WatchUiState>) => void
  paintSession: () => void
}

export function createWatchUi(deps: WatchUiDeps) {
  function paintWatch() {
    const watchStatus = deps.getWatchStatus()
    const state = deps.getState()
    const timings = deps.getTimings()

    const pill = deps.$('watch-pill')
    pill.textContent = watchStatus.watching ? 'watching' : 'stopped'
    pill.classList.toggle('on', watchStatus.watching)

    const livePanel = deps.$('page-live')
    const watching = watchStatus.watching
    livePanel.classList.toggle('is-live', watching)
    if (watching && !timings.wasWatching) {
      const flashEl = deps.$('live-flash')
      flashEl.classList.add('flash-burst')
      if (timings.liveFlashTimeout) clearTimeout(timings.liveFlashTimeout)
      const liveFlashTimeout = setTimeout(() => {
        flashEl.classList.remove('flash-burst')
      }, 800)
      deps.setTimings({ liveFlashTimeout })

      let watchStartedAt = timings.watchStartedAt
      if (watchStartedAt == null) {
        watchStartedAt = state.watchLiveSince || Date.now()
      }
      if (timings.watchUptimeInterval) clearInterval(timings.watchUptimeInterval)
      const watchUptimeInterval = setInterval(() => {
        if (!deps.getWatchStatus().watching) return
        paintWatch()
      }, 30000)
      deps.setTimings({ watchStartedAt, watchUptimeInterval })
    } else if (!watching && timings.wasWatching) {
      if (timings.watchUptimeInterval) clearInterval(timings.watchUptimeInterval)
      deps.setTimings({
        watchStartedAt: null,
        watchUptimeInterval: null,
      })
    }
    deps.setTimings({ wasWatching: watching })

    const block =
      watchStatus.blockNumber != null
        ? ` · block ${watchStatus.blockNumber.toString()}`
        : ''
    const rpcs =
      watchStatus.rpcCount > 0 ? ` · ${watchStatus.rpcCount} RPC(s)` : ''
    const active = activePools(state.pools)
    const listed = state.pools?.length || 0
    const activeBr = activeBridges(state.bridges)
    const activeLogs = activeChainLogs(state.chainLogs)
    const extraCount = active.length + activeBr.length + activeLogs.length
    const extraListed =
      listed + (state.bridges?.length || 0) + (state.chainLogs?.length || 0)
    const poolBit =
      state.poolWatch && extraCount > 0
        ? ` · ${extraCount} chain event${extraCount === 1 ? '' : 's'}`
        : state.poolWatch && extraListed > 0
          ? ' · chain events on (none ticked)'
          : ''
    const recv = short(state.receive) || '…'

    const baseStatus = watchStatus.watching
      ? state.receive
        ? `Listening for wallet tips to ${recv}${block}${rpcs}${poolBit}`
        : state.poolWatch && extraCount
          ? `Listening for chain events only${block}${rpcs}`
          : `Listening${block}${rpcs}${poolBit}`
      : 'Not watching — press Start watching in the header when ready'

    const watchStartedAt = deps.getTimings().watchStartedAt
    const elapsedSec =
      watchStatus.watching && watchStartedAt != null
        ? Math.floor((Date.now() - watchStartedAt) / 1000)
        : 0
    const elapsedStr =
      watchStatus.watching && watchStartedAt != null
        ? (() => {
            const m = Math.floor(elapsedSec / 60)
            const s = elapsedSec % 60
            return m ? `${m}m ${s}s` : `${s}s`
          })()
        : ''

    deps.$('watch-status').textContent =
      baseStatus + (elapsedStr ? ` · ${elapsedStr}` : '')

    const watchBtn = deps.$('btn-watch')
    watchBtn.textContent = watchStatus.watching
      ? 'Stop watching'
      : 'Start watching'
    watchBtn.classList.toggle('is-watching', watchStatus.watching)
    watchBtn.setAttribute(
      'aria-pressed',
      watchStatus.watching ? 'true' : 'false',
    )

    deps.paintSession()
  }

  return { paintWatch }
}

export function createQueueUi(deps: {
  $: <T extends HTMLElement>(id: string) => T
  getState: () => Saved
  getQueueStatus: () => BuzzQueueStatus
}) {
  function paintQueue() {
    const queueStatus = deps.getQueueStatus()
    const state = deps.getState()
    const pill = deps.$('queue-pill')
    const on = queueStatus.busy || queueStatus.waiting > 0
    pill.textContent = on
      ? queueStatus.waiting > 0
        ? `queue ${queueStatus.waiting}`
        : 'playing'
      : 'ready'
    pill.classList.toggle('on', on)
    deps.$('queue-status').textContent =
      queueStatus.message && queueStatus.message !== 'idle'
        ? queueStatus.message
        : `Each toy buzzes its own queue · ${state.queueGapMs}ms gap`
  }
  return { paintQueue }
}
