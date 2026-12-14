import fs from 'fs'

const path = 'src/app/poolsUi/create.ts'
const lines = fs.readFileSync(path, 'utf8').split(/\r?\n/)

const RULE_SIDES = lines.slice(36, 45).join('\n') // 37-45
const ruleEditorFns = lines.slice(138, 343).join('\n') // paintRuleEditor + patchRule
const extraFns = lines.slice(652, 805).join('\n') // extraAlertSummary + paintExtraRules

const ruleFile = `import {
  createPoolBuzzRule,
  type PoolBuzzRule,
  type WatchedPool,
} from '../../chain/pools'
import { shortToyLabel } from '../../utils/toySilhouettes'
import type { PoolsUiContext } from './types'

${RULE_SIDES}

export type PoolRuleEditorDeps = {
  ctx: PoolsUiContext
  suggestBusy: Set<string>
  suggestNote: Map<string, string>
  updatePool: (index: number, patch: Partial<WatchedPool>) => void
  suggestTriggers: (pool: WatchedPool) => void | Promise<void>
}

export function createPoolRuleEditor(deps: PoolRuleEditorDeps) {
  const { ctx, suggestBusy, suggestNote, updatePool, suggestTriggers } = deps

${ruleEditorFns}

${extraFns}

  return {
    paintRuleEditor,
    patchRule,
    paintExtraRules,
    extraAlertSummary,
    RULE_SIDES,
  }
}
`

// Rebuild create.ts without extracted chunks; wire createPoolRuleEditor.
const beforeSides = lines.slice(0, 36).join('\n')
const afterSidesBeforeRules = lines.slice(45, 138).join('\n') // 46-138
const afterRulesBeforeExtra = lines.slice(343, 652).join('\n') // 344-652
const afterExtra = lines.slice(805).join('\n') // 806-EOF

const createFile = `${beforeSides}
  const {
    paintRuleEditor,
    paintExtraRules,
    extraAlertSummary,
  } = createPoolRuleEditor({
    ctx,
    suggestBusy,
    suggestNote,
    updatePool,
    suggestTriggers,
  })

${afterSidesBeforeRules}
${afterRulesBeforeExtra}
${afterExtra}
`.replace(
  "import type { PoolsUiContext } from './types'\nimport { mountBridgeLogUi } from './bridgeLogUi'",
  "import type { PoolsUiContext } from './types'\nimport { mountBridgeLogUi } from './bridgeLogUi'\nimport { createPoolRuleEditor } from './ruleEditor'",
)

// Fix order: updatePool and suggestTriggers are defined AFTER we need them for createPoolRuleEditor.
// So place the createPoolRuleEditor call after suggestTriggers ends (after line 137).
const createFixed = (() => {
  const head = lines.slice(0, 25).join('\n') // through export function createPoolsUi(ctx) {
  const stateBlock = lines.slice(25, 36).join('\n') // let editing... through RULE_SIDES start-1
  // skip RULE_SIDES
  const mid = lines.slice(45, 138).join('\n') // restartWhenWatching through end of suggestTriggers
  const afterRules = lines.slice(343, 652).join('\n') // paintPoolPanel through disableAll
  // skip extra
  const tail = lines.slice(805).join('\n')

  return `import {
  CHAINS,
  defaultRpcs,
  parseRpcList,
  type ChainKey,
} from '../../chain/config'
import {
  mergePoolPresets,
  normalizeWatchedPool,
  WPLS_ADDRESS,
  type PoolListenKind,
  type WatchedPool,
} from '../../chain/pools'
import {
  createPoolSampleClient,
  suggestPoolTriggers,
} from '../../chain/poolSuggest'
import type { PoolsUiContext } from './types'
import { mountBridgeLogUi } from './bridgeLogUi'
import { createPoolRuleEditor } from './ruleEditor'

export function createPoolsUi(ctx: PoolsUiContext) {
${stateBlock}
${mid}

  const {
    paintRuleEditor,
    paintExtraRules,
    extraAlertSummary,
  } = createPoolRuleEditor({
    ctx,
    suggestBusy,
    suggestNote,
    updatePool,
    suggestTriggers,
  })

${afterRules}
${tail}
`
})()

fs.writeFileSync('src/app/poolsUi/ruleEditor.ts', ruleFile)
fs.writeFileSync(path, createFixed)

console.log(
  'ruleEditor',
  ruleFile.split('\n').length,
  'create',
  createFixed.split('\n').length,
)
