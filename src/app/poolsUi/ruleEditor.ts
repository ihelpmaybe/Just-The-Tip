import {
  createPoolBuzzRule,
  type PoolBuzzRule,
  type PoolSide,
  type WatchedPool,
} from '../../chain/pools'
import { shortToyLabel } from '../../utils/toySilhouettes'
import type { PoolsUiContext } from './types'
import { appendFieldLabel } from '../../ui/labelSpan'

  const RULE_SIDES: ReadonlyArray<readonly [PoolSide, string]> = [
    ['all', 'All'],
    ['buy', 'Buy'],
    ['sell', 'Sell'],
    ['add', 'Add LP'],
    ['remove', 'Remove LP'],
    ['in', 'Bridge in'],
    ['out', 'Bridge out'],
  ]

export type PoolRuleEditorDeps = {
  ctx: PoolsUiContext
  suggestBusy: Set<string>
  suggestNote: Map<string, string>
  updatePool: (index: number, patch: Partial<WatchedPool>) => void
  suggestTriggers: (pool: WatchedPool) => void | Promise<void>
}

export function createPoolRuleEditor(deps: PoolRuleEditorDeps) {
  const { ctx, suggestBusy, suggestNote, updatePool, suggestTriggers } = deps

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
      appendFieldLabel(sideField, 'Side')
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
      appendFieldLabel(amountField, 'Amount ≥')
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
      appendFieldLabel(patternField, 'Function')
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
      appendFieldLabel(multField, 'Multiples')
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
      appendFieldLabel(sideField, 'Side')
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
      appendFieldLabel(amountField, 'Amount ≥')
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
      appendFieldLabel(patternField, 'Function')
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

  return {
    paintRuleEditor,
    patchRule,
    paintExtraRules,
    extraAlertSummary,
    RULE_SIDES,
  }
}
