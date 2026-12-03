import type { TipMenuStudioCtx } from './types'
import { createTipMenuBag } from './studioState'
import { registerCoinCore } from './registerCoinCore'
import { registerCoinUi } from './registerCoinUi'
import { registerPaintMenu } from './registerPaintMenu'
import { registerWizard } from './registerWizard'
import { registerExportEvents } from './registerExportEvents'

export type { TipMenuStudioCtx } from './types'

export function createTipMenuStudio(ctx: TipMenuStudioCtx) {
  const studio = createTipMenuBag(ctx)
  registerCoinCore(studio)
  registerCoinUi(studio)
  registerPaintMenu(studio)
  registerWizard(studio)
  registerExportEvents(studio)

  const paintDebugSnapshot = studio.paintDebugSnapshot!
  ;(window as unknown as Record<string, unknown>).__paintDebug = paintDebugSnapshot

  return {
    paintPatterns: studio.paintPatterns!,
    openPatternWizard: studio.openPatternWizard!,
    closePatternWizard: studio.closePatternWizard!,
    openPatternCatalog: studio.openPatternCatalog!,
    closePatternCatalog: studio.closePatternCatalog!,
    openShareCardModal: studio.openShareCardModal!,
    closeShareCardModal: studio.closeShareCardModal!,
    closeNeedWalletPopup: studio.closeNeedWalletPopup!,
    wireTipMenuEvents: studio.wireTipMenuEvents!,
  }
}
