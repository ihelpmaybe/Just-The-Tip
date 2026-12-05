import { isAddress } from 'viem'
import {
  defaultRpcs,
  formatRpcList,
  parseRpcList,
} from './chain/config'
import { type WatcherStatus } from './chain/watcher'
import { createWatchSession, stoppedWatchStatus } from './app/watchSession'
import { createTipPipeline } from './app/tipPipeline'
import { createTipMenuStudio } from './app/tipMenuStudio'
import { createWalletsUi } from './app/walletsUi'
import { createTokensUi } from './app/tokensUi'
import { createPoolsUi } from './app/poolsUi'
import { createPaymentsFeed } from './app/paymentsFeed'
import { createSettingsForm } from './app/settingsForm'
import { createToyRoster } from './app/toyRoster'
import { createOverlayBridge } from './app/overlayBridge'
import {
  createSessionUi,
  createWatchUi,
  createQueueUi,
  type WatchUiState,
} from './app/sessionUi'
import { createDeviceUi } from './app/deviceUi'
import { createBusyState } from './app/busyState'
import { createWatchControls } from './app/watchControls'
import {
  finishAppMount,
  registerAppEvents,
  runSpoofTips,
} from './app/appBoot'
import {
  DeviceController,
  type DeviceStatus,
} from './device/controller'
import {
  isEmptyLovenseLocalIp,
  lovenseLocalIpFieldValue,
  parseConnectPopupPaste,
} from './device/lovense'
import {
  bleSilentReconnectSupported,
  webBluetoothShellBlocked,
} from './device/webBluetooth'
import { loadSettings, saveSettings, type Saved } from './state/settings'
import { rememberWallet } from './state/wallets'
import {
  loadPaymentLog,
  type PaymentLogItem,
} from './state/paymentsLog'
import { qs } from './ui/dom'
import { appShellHtml } from './ui/layout'
import { isPagesShowcase, SHOWCASE_BANNER_HTML } from './pagesFace'
import {
  createPageNavigation,
  pageFromHash,
  type PageView,
} from './ui/navigation'
import { BuzzQueue, type BuzzQueueStatus } from './utils/buzzQueue'
import { enabledPatterns } from './utils/pricing'
import { mergeRpcLists, parseRpcImportText } from './utils/rpcImport'
import {
  normalizeOverlayStyle,
  defaultOverlayStyle,
  normalizeOverlayQr,
  defaultOverlayQr,
  normalizeOverlayMenuStyle,
  defaultOverlayMenuStyle,
} from './overlay'

type FeedItem = PaymentLogItem

export function mountApp(root: HTMLElement) {
  let state = loadSettings()
  let watchStatus: WatcherStatus = stoppedWatchStatus()
  let deviceStatus: DeviceStatus = {
    backend: state.backend,
    connected: false,
    devices: [],
    toys: [],
    message: '',
  }
  const feed: FeedItem[] = loadPaymentLog()
  let uiReady = false
  let view: PageView = pageFromHash()
  const BLE_TIP_DISMISS_KEY = 'pulsefans.ble.tipDismissed.v1'
  let bleRelinkDismissed = (() => {
    try {
      return localStorage.getItem(BLE_TIP_DISMISS_KEY) === '1'
    } catch {
      return false
    }
  })()
  let rosterForgotten = false
  let hardwareRecovering = false
  let paintPatterns: () => void = () => {}
  let scheduleStreamMenuPush: () => void = () => {}

  const watchTimings: WatchUiState = {
    wasWatching: false,
    watchStartedAt: null,
    liveFlashTimeout: null,
    watchUptimeInterval: null,
  }

  // Static trusted chrome only (layout modules). Untrusted feed/overlay strings use escapeHtml.
  root.innerHTML =
    (isPagesShowcase() ? SHOWCASE_BANNER_HTML : '') + appShellHtml()
  if (isPagesShowcase()) {
    document.documentElement.dataset.pagesShowcase = '1'
    root.classList.add('app--showcase')
  }
  const $ = <T extends HTMLElement>(id: string) => qs<T>(root, id)

  function showError(msg: string) {
    const el = $('err')
    if (!msg) {
      el.hidden = true
      el.textContent = ''
      return
    }
    el.hidden = false
    el.textContent = msg
  }

  const persistSettings = (s: Saved) => {
    const ok = saveSettings(s)
    if (!ok) {
      showError(
        'Could not save settings — browser storage may be full or blocked. Export a backup from Settings.',
      )
    }
    return ok
  }

  function isElectronShell(): boolean {
    return /\bElectron\//i.test(
      typeof navigator !== 'undefined' ? navigator.userAgent || '' : '',
    )
  }

  const roster = createToyRoster({
    getState: () => state,
    setState: (next) => {
      state = next
    },
    getDeviceToys: () => deviceStatus.toys || [],
    getDeviceStatusToys: () => deviceStatus.toys || [],
    isDeviceReconnecting: () => device.isReconnecting,
    getHardwareRecovering: () => hardwareRecovering,
    setHardwareRecovering: (v) => {
      hardwareRecovering = v
    },
    getRosterForgotten: () => rosterForgotten,
    setRosterForgotten: (v) => {
      rosterForgotten = v
    },
    persistSettings,
  })
  hardwareRecovering = roster.initialHardwareRecovering(state)

  const device = new DeviceController((s) => {
    deviceStatus = s
    roster.rememberHardwareToys(s.toys || [])
    if (uiReady) {
      paintDevice()
      if (view === 'menu') paintPatterns()
      scheduleStreamMenuPush()
    }
  })

  let queueStatus: BuzzQueueStatus = {
    depth: 0,
    waiting: 0,
    busy: false,
    playingId: null,
    playingLabel: null,
    playingToys: 0,
    message: 'idle',
  }

  const buzzQueue = new BuzzQueue({
    gapMs: state.queueGapMs,
    maxQueue: state.maxQueue,
    run: async (job) => {
      await device.buzz(
        job.intensity,
        job.durationMs,
        job.pattern ?? 'spark',
        job.toyId,
      )
    },
    onStatus: (s) => {
      queueStatus = s
      if (uiReady) paintQueue()
    },
  })

  const backendEl = $<HTMLSelectElement>('backend')
  const deviceUrlEl = $<HTMLInputElement>('device-url')
  const appIdEl = $<HTMLInputElement>('lovense-appid')
  const chainEl = $<HTMLInputElement>('chain')
  const rpcListEl = $<HTMLTextAreaElement>('rpc-list')
  const receiveEl = $<HTMLInputElement>('receive')
  const receiveLabelEl = $<HTMLInputElement>('receive-label')
  const minEl = $<HTMLInputElement>('min-amount')
  const tokenEl = $<HTMLInputElement>('token')
  const tokenDecEl = $<HTMLInputElement>('token-dec')
  const tokenSymEl = $<HTMLInputElement>('token-sym')
  const tokenLabelEl = $<HTMLInputElement>('token-label')
  const rpcFileEl = $<HTMLInputElement>('rpc-file')
  const pageMain = $<HTMLDivElement>('page-main')
  const pageLive = $<HTMLDivElement>('page-live')
  const pageSettings = $<HTMLDivElement>('page-settings')
  const pageMenu = $<HTMLDivElement>('page-menu')
  const pageObs = $<HTMLDivElement>('page-obs')
  const btnMenu = $<HTMLButtonElement>('btn-menu')
  const drawer = $<HTMLElement>('app-drawer')
  const drawerScrim = $<HTMLDivElement>('drawer-scrim')
  const setNight = $<HTMLInputElement>('set-night')
  const setQueueGap = $<HTMLInputElement>('set-queue-gap')
  const setMaxQueue = $<HTMLInputElement>('set-max-queue')
  const setPollMs = $<HTMLInputElement>('set-poll-ms')
  const settingsStatus = $<HTMLParagraphElement>('settings-status')
  const homeWalletStatus = $<HTMLParagraphElement>('home-wallet-status')
  const setImportFile = $<HTMLInputElement>('set-import-file')

  const actionButtons = [
    $('btn-connect'),
    $('btn-disconnect'),
    $('btn-test'),
    $('btn-scan'),
    $('btn-stop'),
    $('btn-watch'),
    $('btn-simulate'),
  ] as HTMLButtonElement[]

  let paintDevice = () => {}
  const busy = createBusyState({
    getUiReady: () => uiReady,
    onPaintDevice: () => paintDevice(),
    actionButtons,
    getDeviceConnected: () => deviceStatus.connected,
  })

  function applyDeviceSettings() {
    device.setIntifaceUrl(state.intifaceUrl)
    device.setLovenseLocalIp(state.lovenseLocalIp)
    device.setLovenseAppId(state.lovenseAppId)
    device.setDisabledToys(state.disabledToys)
    device.setToyMotorMasks(state.toyMotorMasks || {})
    device.setMaxVibeCaps(state.menuMaxVibe ?? 8, state.toyMaxVibe || {})
    device.setToyIdentity(state.toyIdentity || {})
  }

  function applyQueueSettings() {
    buzzQueue.setGapMs(state.queueGapMs)
    buzzQueue.setMaxQueue(state.maxQueue)
  }

  let labelForAddress: (addr: string) => string = () => ''
  let tokenLabelForAddress: (addr: string) => string = () => ''

  const sessionUi = createSessionUi({
    $,
    elements: {
      deviceUrl: deviceUrlEl,
      appId: appIdEl,
      rpcList: rpcListEl,
      receive: receiveEl,
      chain: chainEl,
    },
    getState: () => state,
    getDeviceStatus: () => deviceStatus,
    getWatchStatus: () => watchStatus,
    labelForAddress: (addr) => labelForAddress(addr),
    isElectronShell,
  })
  const {
    paintRpcCount,
    syncUrlField,
    paintAddressPill,
    paintSession,
    paintMode,
  } = sessionUi

  const overlay = createOverlayBridge({
    $,
    getState: () => state,
    setState: (next) => {
      state = next
    },
    persistSettings,
    getView: () => view,
    rosterToys: () => roster.rosterToys(),
    tokenLabelForAddress: (addr) => tokenLabelForAddress(addr),
    getTokenLabelFieldValue: () => tokenLabelEl.value,
  })
  ;({
    scheduleStreamMenuPush,
  } = {
    scheduleStreamMenuPush: overlay.scheduleStreamMenuPush,
  })
  const { tipAlert } = overlay

  let addPayment: (payment: FeedItem) => void = () => {
    throw new Error('Payments feed is not initialized')
  }
  let paintFeed: () => void = () => {}

  const tipPipeline = createTipPipeline({
    getState: () => state,
    getDeviceToys: () => deviceStatus.toys || [],
    device,
    applyDeviceSettings,
    buzzQueue,
    addPayment: (payment) => addPayment(payment),
    paintFeed: () => paintFeed(),
    setQueueStatus: (message) => {
      $('queue-status').textContent = message
    },
    getOverlayStyle: () =>
      normalizeOverlayStyle(state.overlayStyle || defaultOverlayStyle),
    notifyTip: (payload) => {
      void tipAlert.notify(payload)
    },
    showError,
  })
  const {
    tipBuzzToys,
    ensureDeviceReady,
    runPatternTest,
    onPayment,
  } = tipPipeline

  const paymentsFeed = createPaymentsFeed({
    $,
    getState: () => state,
    getFeed: () => feed,
    plansForPayment: tipPipeline.plansForPayment,
    feedFeelLine: tipPipeline.feedFeelLine,
    resolveToyFeedLabel: tipPipeline.resolveToyFeedLabel,
    showError,
  })
  ;({ addPayment, paintFeed } = paymentsFeed)

  const watchSession = createWatchSession({
    onPayment,
    onStatus: (status) => {
      watchStatus = status
      if (uiReady) paintWatch()
    },
    onError: showError,
  })

  const watchUi = createWatchUi({
    $,
    getState: () => state,
    getWatchStatus: () => watchStatus,
    getTimings: () => watchTimings,
    setTimings: (patch) => {
      Object.assign(watchTimings, patch)
    },
    paintSession,
  })
  const { paintWatch } = watchUi

  const queueUi = createQueueUi({
    $,
    getState: () => state,
    getQueueStatus: () => queueStatus,
  })
  const { paintQueue } = queueUi

  const watchControls = createWatchControls({
    getState: () => state,
    setState: (next) => {
      state = next
    },
    persistSettings,
    persist: () => persist(),
    showError,
    paintWatch,
    getWatchStatus: () => watchStatus,
    setWatchStatus: (s) => {
      watchStatus = s
    },
    watchSession,
  })
  const { startWatch, stopWatch } = watchControls

  if (isAddress(state.receive)) {
    const before = state.savedWallets.length
    state.savedWallets = rememberWallet(state.savedWallets, state.receive)
    if (state.savedWallets.length !== before) {
      persistSettings(state)
    }
  }

  const navigation = createPageNavigation({
    root,
    pageMain,
    pageLive,
    pageSettings,
    pageMenu,
    pageObs,
    menuButton: btnMenu,
    drawer,
    drawerScrim,
    onPage: (next) => {
      view = next
      if (next === 'main') {
        paintSession()
      } else if (next === 'live') {
        applyForm()
        paintSession()
        paintWatch()
        paintPoolPanel()
        paintFeed()
      } else if (next === 'settings') {
        applyForm()
        fillSettingsForm()
      } else if (next === 'obs') {
        tipAlert.paint()
      } else {
        applyForm()
        paintPatterns()
      }
    },
  })
  const setDrawerOpen = navigation.setDrawerOpen
  const showPage = navigation.showPage

  const walletsUi = createWalletsUi({
    $,
    elements: {
      receive: receiveEl,
      receiveLabel: receiveLabelEl,
      settingsStatus: homeWalletStatus,
    },
    getState: () => state,
    setState: (next) => {
      state = next
    },
    readForm: () => settingsForm.readForm(),
    save: persistSettings,
    showError,
    paintSession,
    paintWatch,
    paintAddressPill,
    syncQr: () => void tipAlert.syncQr(),
    onReceiveChange: () => {
      persist()
      paintAddressPill()
      paintRpcCount()
      paintSession()
    },
  })
  labelForAddress = walletsUi.labelForAddress

  const tokensUi = createTokensUi({
    $,
    elements: {
      token: tokenEl,
      symbol: tokenSymEl,
      decimals: tokenDecEl,
      label: tokenLabelEl,
      settingsStatus: document.getElementById(
        'menu-token-status',
      ) as HTMLParagraphElement | null,
    },
    getState: () => state,
    setState: (next) => {
      state = next
    },
    readForm: () => settingsForm.readForm(),
    save: persistSettings,
    showError,
    paintSession: () => {
      paintSession()
      paintPatterns()
    },
    onTokenFieldChange: () => {
      persist()
      paintAddressPill()
      paintRpcCount()
      paintSession()
      paintPatterns()
    },
  })
  tokenLabelForAddress = tokensUi.tokenLabelForAddress
  const { paintSavedTokens } = tokensUi

  const poolsUi = createPoolsUi({
    $,
    getState: () => state,
    setState: (next) => {
      state = next
    },
    readForm: () => settingsForm.readForm(),
    save: persistSettings,
    isWatching: () => watchStatus.watching,
    restartWatch: () => void startWatch(),
    getToys: () =>
      (deviceStatus.toys || [])
        .filter(
          (toy) =>
            Boolean(toy.id) &&
            toy.source !== 'preview' &&
            String(toy.status || '').toLowerCase() !== 'catalog',
        )
        .map((toy) => ({
          id: toy.id!,
          name: toy.name || '',
          toyType: toy.toyType,
          connected: toy.connected,
        })),
    getPatterns: () =>
      enabledPatterns(state.disabledPatterns).map((pattern) => ({
        id: pattern.id,
        name: pattern.name,
      })),
  })
  const { paintPoolPanel } = poolsUi

  const settingsForm = createSettingsForm({
    $,
    elements: {
      backend: backendEl,
      deviceUrl: deviceUrlEl,
      appId: appIdEl,
      chain: chainEl,
      rpcList: rpcListEl,
      receive: receiveEl,
      receiveLabel: receiveLabelEl,
      minAmount: minEl,
      token: tokenEl,
      tokenDecimals: tokenDecEl,
      tokenSymbol: tokenSymEl,
      tokenLabel: tokenLabelEl,
      night: setNight,
      queueGap: setQueueGap,
      maxQueue: setMaxQueue,
      pollMs: setPollMs,
      status: settingsStatus,
      importFile: setImportFile,
    },
    getState: () => state,
    setState: (next) => {
      state = next
    },
    save: persistSettings,
    getView: () => view,
    getOverlayStyle: () =>
      normalizeOverlayStyle(state.overlayStyle || defaultOverlayStyle),
    getOverlayQr: () =>
      normalizeOverlayQr({
        ...(state.overlayQr || defaultOverlayQr),
        address: state.receive || '',
        menuOffers: [],
      }),
    getOverlayMenu: () =>
      normalizeOverlayMenuStyle(
        state.overlayMenu || defaultOverlayMenuStyle,
      ),
    readOverlayStyle: () => tipAlert.readStyle(),
    readOverlayQr: () => tipAlert.readQr(),
    readOverlayMenu: () => tipAlert.readMenuStyle(),
    formatRpcList: (value) => formatRpcList(parseRpcList(value)),
    parseRpcList,
    syncUrlField,
    paintRpcCount,
    applyDeviceSettings,
    applyQueueSettings,
    paintAddressPill,
    paintSavedWallets: walletsUi.paintSavedWallets,
    paintSavedTokens,
    paintPoolPanel,
    paintSession,
    paintPatterns,
    paintMode,
    paintWatch,
    paintQueue,
    isWatching: () => watchStatus.watching,
    labelForAddress,
    tokenLabelForAddress,
  })
  const { readForm, persist, fillSettingsForm, applyForm } = settingsForm

  const deviceUi = createDeviceUi({
    $,
    deviceUrl: deviceUrlEl,
    getState: () => state,
    setState: (next) => {
      state = next
    },
    getDeviceStatus: () => deviceStatus,
    setDeviceStatus: (s) => {
      deviceStatus = s
    },
    device,
    persistSettings,
    readForm,
    showError,
    rosterToys: () => roster.rosterToys(),
    toysRecovering: () => roster.toysRecovering(),
    liveBluetoothCount: () => roster.liveBluetoothCount(),
    isElectronShell,
    getBusy: () => busy.getBusy(),
    setBusy: (on) => busy.setBusy(on),
    paintSession,
    paintPatterns: () => paintPatterns(),
    getBleRelinkDismissed: () => bleRelinkDismissed,
    setBleRelinkDismissed: (v) => {
      bleRelinkDismissed = v
    },
    bleTipDismissKey: BLE_TIP_DISMISS_KEY,
    applyBusyToActions: () => busy.applyBusyToActions(),
  })
  paintDevice = deviceUi.paintDevice

  const adoptDiscoveredLovenseIp = () => {
    deviceUi.adoptDiscoveredLovenseIp()
    persist()
  }

  const tipMenu = createTipMenuStudio({
    $,
    getState: () => state,
    readForm,
    saveSettings: persistSettings,
    getDeviceToys: () => roster.rosterToys(),
    resolvedFilterToyIds: overlay.resolvedFilterToyIds,
    menuFitToys: overlay.menuFitToys,
    tokenLabelForAddress,
    getTokenLabelFieldValue: () => tokenLabelEl.value,
    showError,
    goHome: () => showPage('main'),
    paintSession,
    runPatternTest,
    scheduleStreamMenuPush: overlay.scheduleStreamMenuPush,
    applyDeviceSettings,
  })
  paintPatterns = tipMenu.paintPatterns
  const {
    closePatternWizard,
    closePatternCatalog,
    closeShareCardModal,
    closeNeedWalletPopup,
  } = tipMenu

  registerAppEvents({
    $,
    backendEl,
    deviceUrlEl,
    appIdEl,
    chainEl,
    rpcListEl,
    minEl,
    rpcFileEl,
    btnMenu,
    drawer,
    drawerScrim,
    getState: () => state,
    setState: (next) => {
      state = next
    },
    persist,
    persistSettings,
    showError,
    paintAddressPill,
    paintRpcCount,
    paintSession,
    paintDevice,
    syncUrlField,
    getView: () => view,
    showPage,
    setDrawerOpen,
    navigation,
    device,
    getUiReady: () => uiReady,
    setHardwareRecovering: (v) => {
      hardwareRecovering = v
    },
    forgetHardwareRoster: () => roster.forgetHardwareRoster(),
    setBusy: (on) => busy.setBusy(on),
    getBusy: () => busy.getBusy(),
    showBlePickerError: deviceUi.showBlePickerError,
    adoptDiscoveredLovenseIp,
    applyDeviceSettings,
    liveBluetoothCount: () => roster.liveBluetoothCount(),
    bleSilentReconnectSupported,
    webBluetoothShellBlocked,
    bleTipDismissKey: BLE_TIP_DISMISS_KEY,
    getBleRelinkDismissed: () => bleRelinkDismissed,
    setBleRelinkDismissed: (v) => {
      bleRelinkDismissed = v
    },
    blePersistFlagUrl: deviceUi.blePersistFlagUrl,
    buzzQueue,
    paintQueue,
    getWatchStatus: () => watchStatus,
    getDeviceConnected: () => deviceStatus.connected,
    stopWatch,
    startWatch,
    runSpoofTips: (mode) =>
      runSpoofTips(
        {
          $,
          getState: () => state,
          persist,
          showError,
          ensureDeviceReady,
          onPayment,
          tipBuzzToys,
        },
        mode,
      )(),
    pageFromHash,
    parseConnectPopupPaste,
    isEmptyLovenseLocalIp,
    lovenseLocalIpFieldValue,
    formatRpcList,
    defaultRpcs,
    parseRpcImportText,
    mergeRpcLists,
    closePatternWizard,
    closePatternCatalog,
    closeNeedWalletPopup,
    closeShareCardModal,
    wireModules: () => {
      tipMenu.wireTipMenuEvents()
      walletsUi.wire()
      tokensUi.wire()
      poolsUi.wire()
      settingsForm.wire()
      paymentsFeed.wire()
    },
  })

  finishAppMount({
    $,
    getState: () => state,
    setState: (next) => {
      state = next
    },
    persistSettings,
    persist,
    applyForm,
    applyQueueSettings,
    applyDeviceSettings,
    device,
    getDeviceStatus: () => deviceStatus,
    setDeviceStatus: (s) => {
      deviceStatus = s
    },
    showError,
    rememberedBleToys: () => roster.rememberedBleToys(),
    liveBluetoothCount: () => roster.liveBluetoothCount(),
    rememberedBluetoothCount: () => roster.rememberedBluetoothCount(),
    getHardwareRecovering: () => hardwareRecovering,
    setHardwareRecovering: (v) => {
      hardwareRecovering = v
    },
    getWatchStartedAt: () => watchTimings.watchStartedAt,
    setWatchStartedAt: (v) => {
      watchTimings.watchStartedAt = v
    },
    setUiReady: (v) => {
      uiReady = v
    },
    paintMode,
    paintDevice,
    paintWatch,
    paintFeed,
    paintQueue,
    paintSession,
    scheduleStreamMenuPush: overlay.scheduleStreamMenuPush,
    showPage,
    setDrawerOpen,
    startWatch,
    tipBuzzToys,
    ensureDeviceReady,
    onPayment,
  })
}