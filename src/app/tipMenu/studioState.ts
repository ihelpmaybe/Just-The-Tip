import type { Saved } from '../../state/settings'
import type { StepMotorCode } from '../../utils/patterns'
import type { TipMenuStudioCtx } from './types'

export const NATIVE_COIN_KEY = 'native'
export const DEFAULT_USD_TIP_LO = 3.69
export const DEFAULT_USD_TIP_HI = 55.55

export type TipMenuStudioBag = {
  ctx: TipMenuStudioCtx
  $: TipMenuStudioCtx['$']
  state: () => Saved
  pendingToyPackImportId: string | null
  paintedUsdKey: string
  paintedUsdPerUnit: number | null
  activePatternToyId: string
  aligningTipCoin: boolean
  selectedCoinKeys: Set<string>
  usdTargetSheetCache: { key: string; sheet: Record<string, number> } | null
  restoredPaintSelection: boolean
  toolsCard: HTMLElement | null
  wizardStrengths: number[]
  wizardStepMotors: StepMotorCode[]
  wizardLanes: number[][]
  wizardReturnToCatalog: boolean
} & Record<string, any>

export type TipMenuStudioFn =
  | "invalidateUsdTargetSheetCache"
  | "setCoinMatrixStatus"
  | "noPriceDetectedNote"
  | "updatePaintHint"
  | "persistCoinRules"
  | "decimalsForToken"
  | "coinsForPriceBoard"
  | "coinsForFrontChips"
  | "coinsForSuggestionMenu"
  | "canRemoveBoardCoin"
  | "hideBoardCoin"
  | "restoreHiddenBoardCoin"
  | "selectedPaintCoins"
  | "clearAllPaint"
  | "clearPaintForCoin"
  | "restorePaintSelectionFromRules"
  | "healOrphanPaint"
  | "persistPaintWhitelist"
  | "clearPaintFromVisibleToys"
  | "menuDurationBounds"
  | "usdTargetForPattern"
  | "syncPaintedCoinRulesForScale"
  | "syncAllPaintedCoinRulesFromMenus"
  | "isCoinAssigned"
  | "rescaleLaddersForTipCoin"
  | "applyUsdScale"
  | "ensureUsdScaledLadders"
  | "selectTipCoin"
  | "renderPriceChip"
  | "renderSuggestionSelect"
  | "togglePaintCoin"
  | "distributeWhitelistAcrossToys"
  | "paintCoinsOnto"
  | "inheritCurrencyOntoPattern"
  | "paintPatternWithCoin"
  | "replacePaintOnToys"
  | "assignCurrencyToVisiblePatterns"
  | "assignAllCurrenciesToVisiblePatterns"
  | "cycleCoinOnPattern"
  | "paintCoinPrice"
  | "downloadText"
  | "formatUsdScaleInput"
  | "activeTipCoin"
  | "scheduleUsdHoverRefresh"
  | "backupToyMenuPack"
  | "importToyMenuPackFile"
  | "patternToolsCard"
  | "paintCurrencySelect"
  | "toyHasAllSelectedCurrencies"
  | "paintToolsCardLabels"
  | "setToyMenuBusy"
  | "runToyMenuWork"
  | "paintPatterns"
  | "setWizardErr"
  | "wizardShowMotors"
  | "readWizardDraft"
  | "checkWizardDuplicate"
  | "paintWizardPreview"
  | "paintWizardStrengths"
  | "syncWizardMotorsLength"
  | "syncWizardLanes"
  | "stepMotorsFromLanes"
  | "openPatternWizard"
  | "closePatternWizard"
  | "fillCatalogToySelect"
  | "selectedCatalogCapability"
  | "linkedToyIdForCatalogProduct"
  | "paintCatalogBrowser"
  | "openPatternCatalog"
  | "closePatternCatalog"
  | "hasTipWallet"
  | "openNeedWalletPopup"
  | "closeNeedWalletPopup"
  | "requireTipWalletForExport"
  | "openShareCardModal"
  | "closeShareCardModal"
  | "openPatternWizardFromTemplate"
  | "commitPatternWizard"
  | "resetPatternToDefault"
  | "deleteCustomPattern"
  | "buildExportPaymentUri"
  | "buildMenuExportPayload"
  | "exportMenuJpg"
  | "exportMenuHtml"
  | "wireTipMenuEvents"
  | "paintDebugSnapshot"

export function createTipMenuBag(ctx: TipMenuStudioCtx): TipMenuStudioBag {
  const bag = {
    ctx,
    $: ctx.$,
    state: () => ctx.getState(),
    pendingToyPackImportId: null,
    paintedUsdKey: '',
    paintedUsdPerUnit: null,
    activePatternToyId: '',
    aligningTipCoin: false,
    selectedCoinKeys: new Set<string>(),
    usdTargetSheetCache: null,
    restoredPaintSelection: false,
    toolsCard: null,
    wizardStrengths: [4, 4, 0],
    wizardStepMotors: [0, 0, 0],
    wizardLanes: [
      [4, 4, 0],
      [4, 4, 0],
    ],
    wizardReturnToCatalog: false,
  }
  return bag as TipMenuStudioBag
}
