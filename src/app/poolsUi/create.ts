import {
  CHAINS,
  defaultRpcs,
  parseRpcList,
  type ChainKey,
} from '../../chain/config'
import {
  createPoolBuzzRule,
  mergePoolPresets,
  normalizeWatchedPool,
  WPLS_ADDRESS,
  type PoolBuzzRule,
  type PoolListenKind,
  type PoolSide,
  type WatchedPool,
} from '../../chain/pools'
import {
  createPoolSampleClient,
  suggestPoolTriggers,
} from '../../chain/poolSuggest'
import { shortToyLabel } from '../../utils/toySilhouettes'
import type { PoolsUiContext } from './types'
import { mountBridgeLogUi } from './bridgeLogUi'

export function createPoolsUi(ctx: PoolsUiContext) {
  /** Which pool row has the alert/edit panel open (by address). */
  let editingAddress: string | null = null
  let editingBridgeId: string | null = null
  let editingLogId: string | null = null
  /** Suggest status / busy keyed by pool address (lowercase). */
  const suggestNote = new Map<string, string>()
  const suggestBusy = new Set<string>()
  let paintBridgePanel: () => void = () => {}
  let paintLogPanel: () => void = () => {}
  let wireBridgeLog: () => void = () => {}

  const RULE_SIDES: ReadonlyArray<readonly [PoolSide, string]> = [
    ['all', 'All'],
    ['buy', 'Buy'],
    ['sell', 'Sell'],
    ['add', 'Add LP'],
    ['remove', 'Remove LP'],
    ['in', 'Bridge in'],
    ['out', 'Bridge out'],
  ]

  function restartWhenWatching() {
    if (ctx.isWatching() && ctx.getState().poolWatch) ctx.restartWatch()
  }

  function updatePool(index: number, patch: Partial<WatchedPool>) {
    const current = ctx.getState()
    const nextPools = [...(current.pools || [])]
    const selected = nextPools[index]
    if (!selected) return
    nextPools[index] = { ...selected, ...patch }
    ctx.setState({ ...current, pools: nextPools })
    ctx.save({ ...ctx.readForm(), pools: nextPools })
    paintPoolPanel()
    restartWhenWatching()
  }

  function alertSummary(pool: WatchedPool): string {
    const bits: string[] = []
    const listen = pool.listen?.length ? pool.listen : (['swap'] as PoolListenKind[])
    bits.push(listen.join('+'))
    if (pool.overlayAlert === false) bits.push('OBS off')
    else if (pool.overlayMinAmount != null && pool.overlayMinAmount > 0) {
      bits.push(`OBS ≥${pool.overlayMinAmount}`)
    } else bits.push('OBS on')
    const n = pool.buzzRules?.length || 0
    if (n) bits.push(`${n} rule${n === 1 ? '' : 's'}`)
    return bits.join(' · ')
  }

  async function suggestTriggers(pool: WatchedPool) {
    const key = pool.address.toLowerCase()
    if (suggestBusy.has(key)) return
    suggestBusy.add(key)
    suggestNote.set(key, 'Sampling recent buy/sell swaps…')
    paintPoolPanel()
    try {
      const state = ctx.getState()
      const chainKey = state.chainKey as ChainKey
      const chain = CHAINS[chainKey]
      const configured = parseRpcList(state.rpcList)
      const rpcUrls =
        configured.length > 0 ? configured : defaultRpcs(chainKey)
      const client = createPoolSampleClient({
        chain: chain.chain,
        rpcUrls,
      })
      const suggestion = await suggestPoolTriggers(client, pool, {
        lookbackBlocks: 900,
        maxSwaps: 120,
      })
      if (!suggestion.rules.length) {
        suggestNote.set(key, suggestion.summary)
        return
      }
      const live = ctx.getState().pools || []
      const index = live.findIndex((row) => row.address.toLowerCase() === key)
      if (index < 0) {
        suggestNote.set(
          key,
          'Pool was removed before suggestions could apply.',
        )
        return
      }
      const patch: Partial<WatchedPool> = {
        buzzRules: suggestion.rules,
        token0: suggestion.pool.token0,
        token1: suggestion.pool.token1,
        decimals: suggestion.pool.decimals,
      }
      if (suggestion.preferPoolSideAll) {
        patch.side = 'all'
      }
      if (suggestion.scanMinAmount > 0) {
        patch.minAmount = suggestion.scanMinAmount
      }
      if (
        suggestion.overlayMinAmount != null &&
        suggestion.overlayMinAmount > 0
      ) {
        patch.overlayMinAmount = suggestion.overlayMinAmount
      }
      updatePool(index, patch)
      suggestNote.set(key, suggestion.summary)
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err)
      suggestNote.set(key, `Suggest failed: ${msg.slice(0, 160)}`)
    } finally {
      suggestBusy.delete(key)
      paintPoolPanel()
    }
  }

  function paintRuleEditor(poolIndex: number, pool: WatchedPool): HTMLElement {
    const wrap = document.createElement('div')
    wrap.className = 'pool-rules'
    const key = pool.address.toLowerCase()
    const head = document.createElement('div')
    head.className = 'pool-rules-head'
    const title = document.createElement('p')
    title.className = 'pool-rules-title'
    title.textContent = 'Buzz rules'
    const actions = document.createElement('div')
    actions.className = 'pool-rules-actions'
    const suggest = document.createElement('button')
    suggest.type = 'button'
    suggest.className = 'btn ghost tiny'
    suggest.textContent = suggestBusy.has(key)
      ? 'Sampling…'
      : 'Suggest from recent'
    suggest.disabled = suggestBusy.has(key)
    suggest.title =
      'Sample recent pair swaps and propose buy/sell amount triggers (replaces current rules)'
    suggest.addEventListener('click', () => {
      void suggestTriggers(pool)
    })
    const add = document.createElement('button')
    add.type = 'button'
    add.className = 'btn ghost tiny'
    add.textContent = 'Add rule'
    add.title = 'Add amount → toy / pattern / multiples'
    add.addEventListener('click', () => {
      const rules = [
        ...(pool.buzzRules || []),
        createPoolBuzzRule({ minAmount: pool.minAmount || 0 }),
      ]
      updatePool(poolIndex, { buzzRules: rules })
    })
    actions.append(suggest, add)
    head.append(title, actions)
    wrap.append(head)

    const noteText = suggestNote.get(key)
    if (noteText) {
      const note = document.createElement('p')
      note.className = 'hint pool-suggest-status'
      note.textContent = noteText
      wrap.append(note)
    }

    const toys = ctx.getToys()
    const patterns = ctx.getPatterns()
    const rules = pool.buzzRules || []
    if (!rules.length) {
      const empty = document.createElement('p')
      empty.className = 'hint'
      empty.textContent =
        'No rules yet — swaps use the tip menu ladder. Suggest from recent, or add a rule for toys, side, function, amount, and repeats.'
      wrap.append(empty)
      return wrap
    }

    for (let ruleIndex = 0; ruleIndex < rules.length; ruleIndex++) {
      const rule = rules[ruleIndex]!
      const row = document.createElement('div')
      row.className = 'pool-rule-row'

      const sideField = document.createElement('label')
      sideField.className = 'field narrow'
      sideField.innerHTML = '<span>Side</span>'
      const sideSel = document.createElement('select')
      for (const [value, label] of RULE_SIDES) {
        const opt = document.createElement('option')
        opt.value = value
        opt.textContent = label
        if ((rule.side || 'all') === value) opt.selected = true
        sideSel.append(opt)
      }
      sideSel.addEventListener('change', () => {
        patchRule(poolIndex, pool, ruleIndex, {
          side: sideSel.value as PoolSide,
        })
      })
      sideField.append(sideSel)

      const amountField = document.createElement('label')
      amountField.className = 'field narrow'
      amountField.innerHTML = '<span>Amount ≥</span>'
      const amountInput = document.createElement('input')
      amountInput.type = 'number'
      amountInput.min = '0'
      amountInput.step = 'any'
      amountInput.value = String(rule.minAmount || 0)
      amountInput.addEventListener('change', () => {
        const n = Number(amountInput.value)
        patchRule(poolIndex, pool, ruleIndex, {
          minAmount: Number.isFinite(n) && n >= 0 ? n : 0,
        })
      })
      amountField.append(amountInput)

      const patternField = document.createElement('label')
      patternField.className = 'field'
      patternField.innerHTML = '<span>Function</span>'
      const patternSel = document.createElement('select')
      const auto = document.createElement('option')
      auto.value = ''
      auto.textContent = 'Tip ladder (auto)'
      patternSel.append(auto)
      for (const pattern of patterns) {
        const opt = document.createElement('option')
        opt.value = pattern.id
        opt.textContent = pattern.name
        if (rule.patternId === pattern.id) opt.selected = true
        patternSel.append(opt)
      }
      if (rule.patternId && !patterns.some((p) => p.id === rule.patternId)) {
        const orphan = document.createElement('option')
        orphan.value = rule.patternId
        orphan.textContent = `${rule.patternId} (missing)`
        orphan.selected = true
        patternSel.append(orphan)
      }
      patternSel.addEventListener('change', () => {
        patchRule(poolIndex, pool, ruleIndex, { patternId: patternSel.value })
      })
      patternField.append(patternSel)

      const multField = document.createElement('label')
      multField.className = 'field narrow'
      multField.innerHTML = '<span>Multiples</span>'
      const multInput = document.createElement('input')
      multInput.type = 'number'
      multInput.min = '1'
      multInput.max = '8'
      multInput.step = '1'
      multInput.value = String(rule.multiples || 1)
      multInput.title = 'How many times to play on each selected toy (1–8)'
      multInput.addEventListener('change', () => {
        const n = Math.round(Number(multInput.value))
        patchRule(poolIndex, pool, ruleIndex, {
          multiples: Number.isFinite(n) ? Math.min(8, Math.max(1, n)) : 1,
        })
      })
      multField.append(multInput)

      const remove = document.createElement('button')
      remove.type = 'button'
      remove.className = 'btn ghost tiny'
      remove.textContent = 'Remove'
      remove.addEventListener('click', () => {
        const next = (pool.buzzRules || []).filter((_, i) => i !== ruleIndex)
        updatePool(poolIndex, { buzzRules: next })
      })

      const toysBox = document.createElement('div')
      toysBox.className = 'pool-rule-toys'
      const toysLabel = document.createElement('p')
      toysLabel.className = 'pool-rule-toys-label'
      toysLabel.textContent = toys.length
        ? 'Toys (tick one or more)'
        : 'Toys — connect a toy on Home to target'
      toysBox.append(toysLabel)
      if (toys.length) {
        for (const toy of toys) {
          const lab = document.createElement('label')
          lab.className = 'pool-rule-toy'
          const check = document.createElement('input')
          check.type = 'checkbox'
          check.checked = rule.toyIds.includes(toy.id)
          check.addEventListener('change', () => {
            const set = new Set(rule.toyIds)
            if (check.checked) set.add(toy.id)
            else set.delete(toy.id)
            patchRule(poolIndex, pool, ruleIndex, { toyIds: [...set] })
          })
          const span = document.createElement('span')
          span.textContent = shortToyLabel(toy.name || '', toy.toyType, toy.id)
          lab.append(check, span)
          toysBox.append(lab)
        }
      }

      row.append(
        sideField,
        amountField,
        patternField,
        multField,
        remove,
        toysBox,
      )
      wrap.append(row)
    }
    return wrap
  }

  function patchRule(
    poolIndex: number,
    pool: WatchedPool,
    ruleIndex: number,
    patch: Partial<PoolBuzzRule>,
  ) {
    const rules = [...(pool.buzzRules || [])]
    const current = rules[ruleIndex]
    if (!current) return
    rules[ruleIndex] = { ...current, ...patch }
    updatePool(poolIndex, { buzzRules: rules })
  }

  function paintPoolPanel() {
    const enabled = ctx.$<HTMLInputElement>('pool-watch-enabled')
    const hint = ctx.$('pool-watch-hint')
    const list = ctx.$('pool-list')
    const empty = ctx.$('pool-list-empty')
    const state = ctx.getState()
    enabled.checked = Boolean(state.poolWatch)
    const pools = state.pools || []
    const count = pools.length
    const enabledCount = pools.filter((pool) => pool.enabled !== false).length
    hint.textContent = state.poolWatch
      ? count
        ? `On · ${enabledCount}/${count} pool${count === 1 ? '' : 's'} ticked`
        : 'On · listening for ticked pools, bridges, and custom events'
      : 'Off · not listening for chain events'
    list.replaceChildren()
    for (let index = 0; index < count; index++) {
      const pool = pools[index]!
      const li = document.createElement('li')
      li.className = pool.enabled === false ? 'pool-row is-off' : 'pool-row'
      if (editingAddress === pool.address.toLowerCase()) {
        li.classList.add('is-editing')
      }

      const tickLabel = document.createElement('label')
      tickLabel.className = 'pool-enable'
      tickLabel.title =
        pool.enabled === false
          ? 'Disabled — not watched'
          : 'Enabled for watching'
      const tick = document.createElement('input')
      tick.type = 'checkbox'
      tick.checked = pool.enabled !== false
      tick.setAttribute('aria-label', `Watch ${pool.label}`)
      tick.addEventListener('change', () => {
        updatePool(index, { enabled: tick.checked })
      })
      const tickText = document.createElement('span')
      tickText.textContent = 'On'
      tickLabel.append(tick, tickText)

      const body = document.createElement('div')
      body.className = 'pool-body'
      const title = document.createElement('p')
      title.className = 'pool-title'
      title.textContent = pool.label
      const meta = document.createElement('p')
      meta.className = 'pool-meta'
      meta.textContent = `${pool.address.slice(0, 10)}… · min ${pool.minAmount} ${pool.quoteSymbol} · ${pool.side} · ${alertSummary(pool)}`
      body.append(title, meta)

      const actions = document.createElement('div')
      actions.className = 'pool-row-actions'

      const edit = document.createElement('button')
      edit.type = 'button'
      edit.className = 'btn ghost tiny'
      const open = editingAddress === pool.address.toLowerCase()
      edit.textContent = open ? 'Done' : 'Alert'
      edit.title = open
        ? 'Close alert settings'
        : 'Edit OBS alerts and buzz rules (toy, amount, function, multiples)'
      edit.addEventListener('click', () => {
        editingAddress = open ? null : pool.address.toLowerCase()
        editingBridgeId = null
        editingLogId = null
        paintPoolPanel()
      })

      const remove = document.createElement('button')
      remove.type = 'button'
      remove.className = 'btn ghost tiny'
      remove.textContent = 'Remove'
      remove.addEventListener('click', () => {
        const current = ctx.getState()
        const nextPools = (current.pools || []).filter((_, item) => item !== index)
        if (editingAddress === pool.address.toLowerCase()) editingAddress = null
        ctx.setState({ ...current, pools: nextPools })
        ctx.save({ ...ctx.readForm(), pools: nextPools })
        paintPoolPanel()
        restartWhenWatching()
      })
      actions.append(edit, remove)

      li.append(tickLabel, body, actions)

      if (open) {
        const panel = document.createElement('div')
        panel.className = 'pool-alert-panel'
        panel.setAttribute('role', 'region')
        panel.setAttribute('aria-label', `Alerts for ${pool.label}`)

        const buzzMin = document.createElement('label')
        buzzMin.className = 'field narrow'
        buzzMin.innerHTML = '<span>Scan min</span>'
        const buzzInput = document.createElement('input')
        buzzInput.type = 'number'
        buzzInput.min = '0'
        buzzInput.step = 'any'
        buzzInput.value = String(pool.minAmount || 0)
        buzzInput.title = 'Ignore swaps below this quote size'
        buzzInput.addEventListener('change', () => {
          const n = Number(buzzInput.value)
          updatePool(index, {
            minAmount: Number.isFinite(n) && n >= 0 ? n : 0,
          })
        })
        buzzMin.append(buzzInput)

        const sideField = document.createElement('label')
        sideField.className = 'field'
        sideField.innerHTML = '<span>Side</span>'
        const sideSel = document.createElement('select')
        for (const [value, label] of [
          ['all', 'All swaps'],
          ['buy', 'Buy (spend quote)'],
          ['sell', 'Sell (receive quote)'],
        ] as const) {
          const opt = document.createElement('option')
          opt.value = value
          opt.textContent = label
          if (pool.side === value) opt.selected = true
          sideSel.append(opt)
        }
        sideSel.addEventListener('change', () => {
          updatePool(index, { side: sideSel.value as PoolSide })
        })
        sideField.append(sideSel)

        const obsTick = document.createElement('label')
        obsTick.className = 'field settings-toggle-field pool-obs-toggle'
        const obsCheck = document.createElement('input')
        obsCheck.type = 'checkbox'
        obsCheck.checked = pool.overlayAlert !== false
        obsCheck.addEventListener('change', () => {
          updatePool(index, { overlayAlert: obsCheck.checked })
        })
        const obsSpan = document.createElement('span')
        obsSpan.textContent = 'Show on stream overlay'
        obsTick.append(obsSpan, obsCheck)

        const obsMin = document.createElement('label')
        obsMin.className = 'field narrow'
        obsMin.innerHTML = '<span>OBS min</span>'
        const obsMinInput = document.createElement('input')
        obsMinInput.type = 'number'
        obsMinInput.min = '0'
        obsMinInput.step = 'any'
        obsMinInput.placeholder = 'stream default'
        obsMinInput.value =
          pool.overlayMinAmount != null ? String(pool.overlayMinAmount) : ''
        obsMinInput.title =
          'OBS alert minimum for this pool only. Empty = use Stream tip alert “Pool / chain event alert minimum”.'
        obsMinInput.addEventListener('change', () => {
          const raw = obsMinInput.value.trim()
          if (!raw) {
            updatePool(index, { overlayMinAmount: null })
            return
          }
          const n = Number(raw)
          updatePool(index, {
            overlayMinAmount: Number.isFinite(n) && n >= 0 ? n : null,
          })
        })
        obsMin.append(obsMinInput)

        const note = document.createElement('p')
        note.className = 'hint pool-alert-hint'
        note.textContent =
          'Scan min gates detection. Matching events also fire the OBS tip alert (same card as wallet tips) unless “Show on stream overlay” is off.'

        const listenBox = document.createElement('div')
        listenBox.className = 'pool-listen'
        const listenLabel = document.createElement('p')
        listenLabel.className = 'pool-listen-label'
        listenLabel.textContent = 'Listen'
        listenBox.append(listenLabel)
        const currentListen = new Set(
          pool.listen?.length ? pool.listen : (['swap'] as PoolListenKind[]),
        )
        for (const [kind, label] of [
          ['swap', 'Swaps'],
          ['mint', 'Add LP'],
          ['burn', 'Remove LP'],
        ] as const) {
          const lab = document.createElement('label')
          lab.className = 'pool-rule-toy'
          const check = document.createElement('input')
          check.type = 'checkbox'
          check.checked = currentListen.has(kind)
          check.addEventListener('change', () => {
            const next = new Set(currentListen)
            if (check.checked) next.add(kind)
            else next.delete(kind)
            updatePool(index, {
              listen: [...next] as PoolListenKind[],
            })
          })
          const span = document.createElement('span')
          span.textContent = label
          lab.append(check, span)
          listenBox.append(lab)
        }

        panel.append(
          listenBox,
          buzzMin,
          sideField,
          obsTick,
          obsMin,
          note,
          paintRuleEditor(index, pool),
        )
        li.append(panel)
      }

      list.append(li)
    }
    empty.hidden = count > 0
    paintBridgePanel()
    paintLogPanel()
  }

  function setPoolWatchEnabled() {
    const state = ctx.getState()
    const poolWatch = ctx.$<HTMLInputElement>('pool-watch-enabled').checked
    ctx.setState({ ...state, poolWatch })
    ctx.save({ ...ctx.readForm(), poolWatch })
    paintPoolPanel()
    if (ctx.isWatching()) ctx.restartWatch()
  }

  function addPool() {
    const address = ctx.$<HTMLInputElement>('pool-address').value.trim()
    const quoteToken = ctx.$<HTMLInputElement>('pool-quote').value.trim()
    const raw = {
      address,
      label: ctx.$<HTMLInputElement>('pool-label').value.trim(),
      minAmount: Number(ctx.$<HTMLInputElement>('pool-min').value) || 0,
      quoteSymbol:
        ctx.$<HTMLInputElement>('pool-quote-sym').value.trim() || 'WPLS',
      quoteToken: quoteToken || WPLS_ADDRESS,
      side: ctx.$<HTMLSelectElement>('pool-side').value,
      decimals: 18,
      overlayAlert: true,
      overlayMinAmount: null,
      buzzRules: [],
      listen: ['swap'],
    }
    const pool = normalizeWatchedPool(raw)
    const status = ctx.$('pool-form-status')
    if (!pool) {
      status.textContent = 'Invalid pair address'
      return
    }
    const state = ctx.getState()
    if (
      (state.pools || []).some(
        (saved) => saved.address.toLowerCase() === pool.address.toLowerCase(),
      )
    ) {
      status.textContent = 'Pool already listed'
      return
    }
    const pools = [...(state.pools || []), { ...pool, enabled: true }]
    ctx.setState({ ...state, pools })
    ctx.save({ ...ctx.readForm(), pools })
    ctx.$<HTMLInputElement>('pool-address').value = ''
    ctx.$<HTMLInputElement>('pool-label').value = ''
    status.textContent = `Added ${pool.label} (On)`
    paintPoolPanel()
    if (!ctx.getState().poolWatch) {
      status.textContent = `Added ${pool.label} — turn on Watch chain events to listen`
    }
  }

  function loadPresets() {
    const state = ctx.getState()
    const { pools, added } = mergePoolPresets(state.pools || [])
    ctx.setState({ ...state, pools })
    ctx.save({ ...ctx.readForm(), pools })
    paintPoolPanel()
    ctx.$('pool-form-status').textContent = added
      ? `Loaded ${added} presets (all Off — tick the ones you want)`
      : 'Presets already loaded — tick pools On to watch'
  }

  function enableAll() {
    const state = ctx.getState()
    const pools = (state.pools || []).map((pool) => ({ ...pool, enabled: true }))
    ctx.setState({ ...state, pools })
    ctx.save({ ...ctx.readForm(), pools })
    paintPoolPanel()
    restartWhenWatching()
  }

  function disableAll() {
    const state = ctx.getState()
    const pools = (state.pools || []).map((pool) => ({
      ...pool,
      enabled: false,
    }))
    ctx.setState({ ...state, pools })
    ctx.save({ ...ctx.readForm(), pools })
    paintPoolPanel()
    restartWhenWatching()
  }

  function extraAlertSummary(row: {
    overlayAlert: boolean
    overlayMinAmount: number | null
    buzzRules: PoolBuzzRule[]
  }): string {
    const bits: string[] = []
    if (row.overlayAlert === false) bits.push('OBS off')
    else if (row.overlayMinAmount != null && row.overlayMinAmount > 0) {
      bits.push(`OBS ≥${row.overlayMinAmount}`)
    } else bits.push('OBS on')
    const n = row.buzzRules?.length || 0
    if (n) bits.push(`${n} rule${n === 1 ? '' : 's'}`)
    return bits.join(' · ')
  }

  function paintExtraRules(
    rules: PoolBuzzRule[],
    minAmount: number,
    apply: (next: PoolBuzzRule[]) => void,
  ): HTMLElement {
    const wrap = document.createElement('div')
    wrap.className = 'pool-rules'
    const head = document.createElement('div')
    head.className = 'pool-rules-head'
    const title = document.createElement('p')
    title.className = 'pool-rules-title'
    title.textContent = 'Buzz rules'
    const add = document.createElement('button')
    add.type = 'button'
    add.className = 'btn ghost tiny'
    add.textContent = 'Add rule'
    add.addEventListener('click', () => {
      apply([
        ...rules,
        createPoolBuzzRule({ minAmount: minAmount || 0 }),
      ])
    })
    head.append(title, add)
    wrap.append(head)
    if (!rules.length) {
      const empty = document.createElement('p')
      empty.className = 'hint'
      empty.textContent =
        'No rules yet — matching events use the tip menu ladder. Add a rule to target toys, side, function, amount, and repeats.'
      wrap.append(empty)
      return wrap
    }
    const toys = ctx.getToys()
    const patterns = ctx.getPatterns()
    for (let ruleIndex = 0; ruleIndex < rules.length; ruleIndex++) {
      const rule = rules[ruleIndex]!
      const row = document.createElement('div')
      row.className = 'pool-rule-row'
      const sideField = document.createElement('label')
      sideField.className = 'field narrow'
      sideField.innerHTML = '<span>Side</span>'
      const sideSel = document.createElement('select')
      for (const [value, label] of RULE_SIDES) {
        const opt = document.createElement('option')
        opt.value = value
        opt.textContent = label
        if ((rule.side || 'all') === value) opt.selected = true
        sideSel.append(opt)
      }
      sideSel.addEventListener('change', () => {
        const next = [...rules]
        next[ruleIndex] = { ...rule, side: sideSel.value as PoolSide }
        apply(next)
      })
      sideField.append(sideSel)

      const amountField = document.createElement('label')
      amountField.className = 'field narrow'
      amountField.innerHTML = '<span>Amount ≥</span>'
      const amountInput = document.createElement('input')
      amountInput.type = 'number'
      amountInput.min = '0'
      amountInput.step = 'any'
      amountInput.value = String(rule.minAmount || 0)
      amountInput.addEventListener('change', () => {
        const n = Number(amountInput.value)
        const next = [...rules]
        next[ruleIndex] = {
          ...rule,
          minAmount: Number.isFinite(n) && n >= 0 ? n : 0,
        }
        apply(next)
      })
      amountField.append(amountInput)

      const patternField = document.createElement('label')
      patternField.className = 'field'
      patternField.innerHTML = '<span>Function</span>'
      const patternSel = document.createElement('select')
      const auto = document.createElement('option')
      auto.value = ''
      auto.textContent = 'Tip ladder (auto)'
      patternSel.append(auto)
      for (const pattern of patterns) {
        const opt = document.createElement('option')
        opt.value = pattern.id
        opt.textContent = pattern.name
        if (rule.patternId === pattern.id) opt.selected = true
        patternSel.append(opt)
      }
      patternSel.addEventListener('change', () => {
        const next = [...rules]
        next[ruleIndex] = { ...rule, patternId: patternSel.value }
        apply(next)
      })
      patternField.append(patternSel)

      const remove = document.createElement('button')
      remove.type = 'button'
      remove.className = 'btn ghost tiny'
      remove.textContent = 'Remove'
      remove.addEventListener('click', () => {
        apply(rules.filter((_, i) => i !== ruleIndex))
      })

      const toysBox = document.createElement('div')
      toysBox.className = 'pool-rule-toys'
      const toysLabel = document.createElement('p')
      toysLabel.className = 'pool-rule-toys-label'
      toysLabel.textContent = toys.length
        ? 'Toys (tick one or more)'
        : 'Toys — connect a toy on Home to target'
      toysBox.append(toysLabel)
      for (const toy of toys) {
        const lab = document.createElement('label')
        lab.className = 'pool-rule-toy'
        const check = document.createElement('input')
        check.type = 'checkbox'
        check.checked = rule.toyIds.includes(toy.id)
        check.addEventListener('change', () => {
          const set = new Set(rule.toyIds)
          if (check.checked) set.add(toy.id)
          else set.delete(toy.id)
          const next = [...rules]
          next[ruleIndex] = { ...rule, toyIds: [...set] }
          apply(next)
        })
        const span = document.createElement('span')
        span.textContent = shortToyLabel(toy.name || '', toy.toyType, toy.id)
        lab.append(check, span)
        toysBox.append(lab)
      }

      row.append(sideField, amountField, patternField, remove, toysBox)
      wrap.append(row)
    }
    return wrap
  }

  ;({
    paintBridgePanel,
    paintLogPanel,
    wire: wireBridgeLog,
  } = mountBridgeLogUi({
    ctx,
    state: { editingAddress, editingBridgeId, editingLogId, suggestNote, suggestBusy },
    paintPoolPanel,
    restartWhenWatching,
    paintExtraRules,
    extraAlertSummary,
  }))

  function wire() {
    ctx.$('pool-watch-enabled').addEventListener('change', setPoolWatchEnabled)
    ctx.$('btn-pool-add').addEventListener('click', addPool)
    ctx.$('btn-pool-presets').addEventListener('click', loadPresets)
    ctx.$('btn-pools-all').addEventListener('click', enableAll)
    ctx.$('btn-pools-none').addEventListener('click', disableAll)
    wireBridgeLog()
  }

  return { paintPoolPanel, wire }
}
