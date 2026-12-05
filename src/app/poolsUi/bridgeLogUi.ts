import {
  mergeBridgePresets,
  normalizeWatchedBridge,
  PULSECHAIN_OMNIBRIDGE_ADDRESS,
  type BridgeDirection,
  type WatchedBridge,
} from '../../chain/bridges'
import {
  normalizeWatchedChainLog,
  parseChainEventAbi,
  type WatchedChainLog,
} from '../../chain/chainLogs'
import type { PoolBuzzRule } from '../../chain/pools'
import type { PoolsUiContext } from './types'
import { appendFieldLabel } from '../../ui/labelSpan'

export type PoolUiState = {
  editingAddress: string | null
  editingBridgeId: string | null
  editingLogId: string | null
  suggestNote: Map<string, string>
  suggestBusy: Set<string>
}

export type PoolUiHooks = {
  ctx: PoolsUiContext
  state: PoolUiState
  paintPoolPanel: () => void
  restartWhenWatching: () => void
  paintExtraRules: (
    rules: import('../../chain/pools').PoolBuzzRule[],
    floor: number,
    onChange: (rules: import('../../chain/pools').PoolBuzzRule[]) => void,
    opts?: { label?: string },
  ) => HTMLElement
  extraAlertSummary: (row: {
    overlayAlert: boolean
    overlayMinAmount: number | null
    buzzRules: PoolBuzzRule[]
  }) => string
}

export function mountBridgeLogUi(ui: PoolUiHooks) {
  const ctx = ui.ctx
    function updateBridge(index: number, patch: Partial<WatchedBridge>) {
    const current = ctx.getState()
    const next = [...(current.bridges || [])]
    const selected = next[index]
    if (!selected) return
    next[index] = { ...selected, ...patch }
    ctx.setState({ ...current, bridges: next })
    ctx.save({ ...ctx.readForm(), bridges: next })
    ui.paintPoolPanel()
    ui.restartWhenWatching()
  }

  function updateLog(index: number, patch: Partial<WatchedChainLog>) {
    const current = ctx.getState()
    const next = [...(current.chainLogs || [])]
    const selected = next[index]
    if (!selected) return
    next[index] = { ...selected, ...patch }
    ctx.setState({ ...current, chainLogs: next })
    ctx.save({ ...ctx.readForm(), chainLogs: next })
    ui.paintPoolPanel()
    ui.restartWhenWatching()
  }

  function paintTriggerRow(
    list: HTMLElement,
    opts: {
      enabled: boolean
      title: string
      meta: string
      open: boolean
      onToggle: (on: boolean) => void
      onEdit: () => void
      onRemove: () => void
      panel?: HTMLElement
    },
  ) {
    const li = document.createElement('li')
    li.className = opts.enabled === false ? 'pool-row is-off' : 'pool-row'
    if (opts.open) li.classList.add('is-editing')
    const tickLabel = document.createElement('label')
    tickLabel.className = 'pool-enable'
    const tick = document.createElement('input')
    tick.type = 'checkbox'
    tick.checked = opts.enabled
    tick.addEventListener('change', () => opts.onToggle(tick.checked))
    const tickText = document.createElement('span')
    tickText.textContent = 'On'
    tickLabel.append(tick, tickText)
    const body = document.createElement('div')
    body.className = 'pool-body'
    const title = document.createElement('p')
    title.className = 'pool-title'
    title.textContent = opts.title
    const meta = document.createElement('p')
    meta.className = 'pool-meta'
    meta.textContent = opts.meta
    body.append(title, meta)
    const actions = document.createElement('div')
    actions.className = 'pool-row-actions'
    const edit = document.createElement('button')
    edit.type = 'button'
    edit.className = 'btn ghost tiny'
    edit.textContent = opts.open ? 'Done' : 'Alert'
    edit.addEventListener('click', opts.onEdit)
    const remove = document.createElement('button')
    remove.type = 'button'
    remove.className = 'btn ghost tiny'
    remove.textContent = 'Remove'
    remove.addEventListener('click', opts.onRemove)
    actions.append(edit, remove)
    li.append(tickLabel, body, actions)
    if (opts.panel) li.append(opts.panel)
    list.append(li)
  }

  function paintObsFields(
    overlayAlert: boolean,
    overlayMinAmount: number | null,
    onOverlay: (alert: boolean) => void,
    onMin: (n: number | null) => void,
  ): HTMLElement[] {
    const obsTick = document.createElement('label')
    obsTick.className = 'field settings-toggle-field pool-obs-toggle'
    const obsCheck = document.createElement('input')
    obsCheck.type = 'checkbox'
    obsCheck.checked = overlayAlert !== false
    obsCheck.addEventListener('change', () => onOverlay(obsCheck.checked))
    const obsSpan = document.createElement('span')
    obsSpan.textContent = 'Show on stream overlay'
    obsTick.append(obsSpan, obsCheck)
    const obsMin = document.createElement('label')
    obsMin.className = 'field narrow'
    appendFieldLabel(obsMin, 'OBS min')
    const obsMinInput = document.createElement('input')
    obsMinInput.type = 'number'
    obsMinInput.min = '0'
    obsMinInput.step = 'any'
    obsMinInput.placeholder = 'stream default'
    obsMinInput.value =
      overlayMinAmount != null ? String(overlayMinAmount) : ''
    obsMinInput.addEventListener('change', () => {
      const raw = obsMinInput.value.trim()
      if (!raw) {
        onMin(null)
        return
      }
      const n = Number(raw)
      onMin(Number.isFinite(n) && n >= 0 ? n : null)
    })
    obsMin.append(obsMinInput)
    return [obsTick, obsMin]
  }

  function paintBridgePanel() {
    const list = ctx.$('bridge-list')
    const empty = ctx.$('bridge-list-empty')
    if (!list || !empty) return
    const bridges = ctx.getState().bridges || []
    list.replaceChildren()
    for (let index = 0; index < bridges.length; index++) {
      const bridge = bridges[index]!
      const open = ui.state.editingBridgeId === bridge.id
      const panel = open ? document.createElement('div') : undefined
      if (panel) {
        panel.className = 'pool-alert-panel'
        const minField = document.createElement('label')
        minField.className = 'field narrow'
        appendFieldLabel(minField, 'Scan min')
        const minInput = document.createElement('input')
        minInput.type = 'number'
        minInput.min = '0'
        minInput.step = 'any'
        minInput.value = String(bridge.minAmount || 0)
        minInput.addEventListener('change', () => {
          const n = Number(minInput.value)
          updateBridge(index, {
            minAmount: Number.isFinite(n) && n >= 0 ? n : 0,
          })
        })
        minField.append(minInput)
        const dirField = document.createElement('label')
        dirField.className = 'field'
        appendFieldLabel(dirField, 'Direction')
        const dirSel = document.createElement('select')
        for (const [value, label] of [
          ['both', 'In and out'],
          ['in', 'Deposits in'],
          ['out', 'Withdrawals out'],
        ] as const) {
          const opt = document.createElement('option')
          opt.value = value
          opt.textContent = label
          if (bridge.direction === value) opt.selected = true
          dirSel.append(opt)
        }
        dirSel.addEventListener('change', () => {
          updateBridge(index, { direction: dirSel.value as BridgeDirection })
        })
        dirField.append(dirSel)
        const txTick = document.createElement('label')
        txTick.className = 'field settings-toggle-field pool-obs-toggle'
        const txCheck = document.createElement('input')
        txCheck.type = 'checkbox'
        txCheck.checked = bridge.tokenTxBackup !== false
        txCheck.addEventListener('change', () => {
          updateBridge(index, { tokenTxBackup: txCheck.checked })
        })
        const txSpan = document.createElement('span')
        txSpan.textContent = 'Token tx backup'
        txTick.append(txSpan, txCheck)
        const txHint = document.createElement('p')
        txHint.className = 'hint pool-alert-hint'
        txHint.textContent = bridge.token
          ? 'If OmniBridge logs miss, also watch Transfer mint/burn on the filtered token (same min / rules). Official bridge events still win for the same tx.'
          : 'If OmniBridge logs miss, also watch Transfer mint/burn on bridged HEX / WETH / USDC / USDT / DAI. Official bridge events still win for the same tx.'
        const [obsTick, obsMin] = paintObsFields(
          bridge.overlayAlert,
          bridge.overlayMinAmount,
          (alert) => updateBridge(index, { overlayAlert: alert }),
          (n) => updateBridge(index, { overlayMinAmount: n }),
        )
        panel.append(
          minField,
          dirField,
          txTick,
          txHint,
          obsTick,
          obsMin,
          ui.paintExtraRules(bridge.buzzRules || [], bridge.minAmount, (rules) =>
            updateBridge(index, { buzzRules: rules }),
          ),
        )
      }
      paintTriggerRow(list, {
        enabled: bridge.enabled !== false,
        title: bridge.label,
        meta: `${bridge.address.slice(0, 10)}… · ${bridge.direction} · min ${bridge.minAmount}${bridge.tokenTxBackup !== false ? ' · tx backup' : ''} · ${ui.extraAlertSummary(bridge)}`,
        open,
        onToggle: (on) => updateBridge(index, { enabled: on }),
        onEdit: () => {
          ui.state.editingBridgeId = open ? null : bridge.id
          ui.state.editingAddress = null
          ui.state.editingLogId = null
          ui.paintPoolPanel()
        },
        onRemove: () => {
          const current = ctx.getState()
          const next = (current.bridges || []).filter((_, i) => i !== index)
          if (ui.state.editingBridgeId === bridge.id) ui.state.editingBridgeId = null
          ctx.setState({ ...current, bridges: next })
          ctx.save({ ...ctx.readForm(), bridges: next })
          ui.paintPoolPanel()
          ui.restartWhenWatching()
        },
        panel,
      })
    }
    empty.hidden = bridges.length > 0
  }

  function paintLogPanel() {
    const list = ctx.$('log-list')
    const empty = ctx.$('log-list-empty')
    if (!list || !empty) return
    const logs = ctx.getState().chainLogs || []
    list.replaceChildren()
    for (let index = 0; index < logs.length; index++) {
      const row = logs[index]!
      const open = ui.state.editingLogId === row.id
      const panel = open ? document.createElement('div') : undefined
      if (panel) {
        panel.className = 'pool-alert-panel'
        const minField = document.createElement('label')
        minField.className = 'field narrow'
        appendFieldLabel(minField, 'Scan min')
        const minInput = document.createElement('input')
        minInput.type = 'number'
        minInput.min = '0'
        minInput.step = 'any'
        minInput.value = String(row.minAmount || 0)
        minInput.addEventListener('change', () => {
          const n = Number(minInput.value)
          updateLog(index, {
            minAmount: Number.isFinite(n) && n >= 0 ? n : 0,
          })
        })
        minField.append(minInput)
        const [obsTick, obsMin] = paintObsFields(
          row.overlayAlert,
          row.overlayMinAmount,
          (alert) => updateLog(index, { overlayAlert: alert }),
          (n) => updateLog(index, { overlayMinAmount: n }),
        )
        panel.append(
          minField,
          obsTick,
          obsMin,
          ui.paintExtraRules(row.buzzRules || [], row.minAmount, (rules) =>
            updateLog(index, { buzzRules: rules }),
          ),
        )
      }
      paintTriggerRow(list, {
        enabled: row.enabled !== false,
        title: row.label,
        meta: `${row.address.slice(0, 10)}… · ${row.eventAbi.slice(0, 42)}${row.eventAbi.length > 42 ? '…' : ''} · min ${row.minAmount} · ${ui.extraAlertSummary(row)}`,
        open,
        onToggle: (on) => updateLog(index, { enabled: on }),
        onEdit: () => {
          ui.state.editingLogId = open ? null : row.id
          ui.state.editingAddress = null
          ui.state.editingBridgeId = null
          ui.paintPoolPanel()
        },
        onRemove: () => {
          const current = ctx.getState()
          const next = (current.chainLogs || []).filter((_, i) => i !== index)
          if (ui.state.editingLogId === row.id) ui.state.editingLogId = null
          ctx.setState({ ...current, chainLogs: next })
          ctx.save({ ...ctx.readForm(), chainLogs: next })
          ui.paintPoolPanel()
          ui.restartWhenWatching()
        },
        panel,
      })
    }
    empty.hidden = logs.length > 0
  }

  function addBridge() {
    const status = ctx.$('bridge-form-status')
    const tokenRaw = ctx.$<HTMLInputElement>('bridge-token').value.trim()
    const raw = {
      address: ctx.$<HTMLInputElement>('bridge-address').value.trim(),
      label: ctx.$<HTMLInputElement>('bridge-label').value.trim(),
      minAmount: Number(ctx.$<HTMLInputElement>('bridge-min').value) || 0,
      direction: ctx.$<HTMLSelectElement>('bridge-dir').value,
      token: tokenRaw,
      quoteSymbol: 'TOKEN',
      decimals: 18,
      overlayAlert: true,
      overlayMinAmount: null,
      buzzRules: [],
      enabled: true,
      tokenTxBackup: true,
    }
    const bridge = normalizeWatchedBridge(raw)
    if (!bridge) {
      status.textContent = 'Invalid mediator address'
      return
    }
    const state = ctx.getState()
    if (
      (state.bridges || []).some(
        (saved) => saved.address.toLowerCase() === bridge.address.toLowerCase(),
      )
    ) {
      status.textContent = 'Bridge already listed'
      return
    }
    const bridges = [...(state.bridges || []), bridge]
    ctx.setState({ ...state, bridges })
    ctx.save({ ...ctx.readForm(), bridges })
    ctx.$<HTMLInputElement>('bridge-address').value = ''
    ctx.$<HTMLInputElement>('bridge-label').value = ''
    status.textContent = `Added ${bridge.label} (On)`
    ui.paintPoolPanel()
    if (!ctx.getState().poolWatch) {
      status.textContent = `Added ${bridge.label} — turn on Watch chain events to listen`
    }
  }

  function loadBridgePresets() {
    const state = ctx.getState()
    const { bridges, added } = mergeBridgePresets(state.bridges || [])
    ctx.setState({ ...state, bridges })
    ctx.save({ ...ctx.readForm(), bridges })
    ui.paintPoolPanel()
    ctx.$('bridge-form-status').textContent = added
      ? `Loaded ${added} OmniBridge preset (Off — tick to watch)`
      : 'OmniBridge already listed — tick On to watch'
    if (!ctx.$<HTMLInputElement>('bridge-address').value.trim()) {
      ctx.$<HTMLInputElement>('bridge-address').value =
        PULSECHAIN_OMNIBRIDGE_ADDRESS
      ctx.$<HTMLInputElement>('bridge-label').value = 'PulseChain OmniBridge'
    }
  }

  function addChainLog() {
    const status = ctx.$('log-form-status')
    const eventAbi = ctx.$<HTMLInputElement>('log-abi').value.trim()
    if (!parseChainEventAbi(eventAbi)) {
      status.textContent =
        'Invalid event ABI — example: Transfer(address indexed from, address indexed to, uint256 value)'
      return
    }
    const raw = {
      address: ctx.$<HTMLInputElement>('log-address').value.trim(),
      label: ctx.$<HTMLInputElement>('log-label').value.trim(),
      eventAbi,
      amountArg: ctx.$<HTMLInputElement>('log-amount-arg').value.trim(),
      minAmount: Number(ctx.$<HTMLInputElement>('log-min').value) || 0,
      decimals: Number(ctx.$<HTMLInputElement>('log-decimals').value) || 18,
      quoteSymbol: ctx.$<HTMLInputElement>('log-symbol').value.trim() || 'TOKEN',
      overlayAlert: true,
      overlayMinAmount: null,
      buzzRules: [],
      enabled: true,
    }
    const log = normalizeWatchedChainLog(raw)
    if (!log) {
      status.textContent = 'Invalid contract address or event ABI'
      return
    }
    const state = ctx.getState()
    if (
      (state.chainLogs || []).some(
        (saved) =>
          saved.address.toLowerCase() === log.address.toLowerCase() &&
          saved.eventAbi.toLowerCase() === log.eventAbi.toLowerCase(),
      )
    ) {
      status.textContent = 'Event already listed on that contract'
      return
    }
    const chainLogs = [...(state.chainLogs || []), log]
    ctx.setState({ ...state, chainLogs })
    ctx.save({ ...ctx.readForm(), chainLogs })
    ctx.$<HTMLInputElement>('log-address').value = ''
    ctx.$<HTMLInputElement>('log-label').value = ''
    status.textContent = `Added ${log.label} (On)`
    ui.paintPoolPanel()
    if (!ctx.getState().poolWatch) {
      status.textContent = `Added ${log.label} — turn on Watch chain events to listen`
    }
  }

  function wireBridgeLog() {
    ctx.$('btn-bridge-add').addEventListener('click', addBridge)
    ctx.$('btn-bridge-presets').addEventListener('click', loadBridgePresets)
    ctx.$('btn-log-add').addEventListener('click', addChainLog)
  }

  return { paintBridgePanel, paintLogPanel, wire: wireBridgeLog }
}
