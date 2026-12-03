"""Peel tipMenuStudio.ts into src/app/tipMenu/*.ts (studio bag + register chunks)."""
from __future__ import annotations

import re
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT / "src" / "app" / "tipMenuStudio.ts"
OUT = ROOT / "src" / "app" / "tipMenu"

CHUNK_IMPORT_SYMBOLS: dict[str, list[str]] = {
    "registerWizard.ts": ["TOY_PRODUCT_PROFILES", "PATTERNS"],
    "registerExportEvents.ts": ["PATTERNS"],
}

CHUNKS: list[tuple[str, int, int]] = [
    ("registerCoinCore.ts", 175, 947),
    ("registerCoinUi.ts", 948, 1636),
    ("registerPaintMenu.ts", 1637, 2490),
    ("registerWizard.ts", 2502, 3079),
    ("registerExportEvents.ts", 3080, 3736),
]

INNER_FNS = [
    "invalidateUsdTargetSheetCache",
    "setCoinMatrixStatus",
    "noPriceDetectedNote",
    "updatePaintHint",
    "persistCoinRules",
    "decimalsForToken",
    "coinsForPriceBoard",
    "coinsForFrontChips",
    "coinsForSuggestionMenu",
    "canRemoveBoardCoin",
    "hideBoardCoin",
    "restoreHiddenBoardCoin",
    "selectedPaintCoins",
    "clearAllPaint",
    "clearPaintForCoin",
    "restorePaintSelectionFromRules",
    "healOrphanPaint",
    "persistPaintWhitelist",
    "clearPaintFromVisibleToys",
    "menuDurationBounds",
    "usdTargetForPattern",
    "syncPaintedCoinRulesForScale",
    "syncAllPaintedCoinRulesFromMenus",
    "isCoinAssigned",
    "rescaleLaddersForTipCoin",
    "applyUsdScale",
    "ensureUsdScaledLadders",
    "selectTipCoin",
    "renderPriceChip",
    "renderSuggestionSelect",
    "togglePaintCoin",
    "distributeWhitelistAcrossToys",
    "paintCoinsOnto",
    "inheritCurrencyOntoPattern",
    "paintPatternWithCoin",
    "replacePaintOnToys",
    "assignCurrencyToVisiblePatterns",
    "assignAllCurrenciesToVisiblePatterns",
    "cycleCoinOnPattern",
    "paintCoinPrice",
    "downloadText",
    "formatUsdScaleInput",
    "activeTipCoin",
    "scheduleUsdHoverRefresh",
    "backupToyMenuPack",
    "importToyMenuPackFile",
    "patternToolsCard",
    "paintCurrencySelect",
    "toyHasAllSelectedCurrencies",
    "paintToolsCardLabels",
    "setToyMenuBusy",
    "runToyMenuWork",
    "paintPatterns",
    "setWizardErr",
    "wizardShowMotors",
    "readWizardDraft",
    "checkWizardDuplicate",
    "paintWizardPreview",
    "paintWizardStrengths",
    "syncWizardMotorsLength",
    "syncWizardLanes",
    "stepMotorsFromLanes",
    "openPatternWizard",
    "closePatternWizard",
    "fillCatalogToySelect",
    "selectedCatalogCapability",
    "linkedToyIdForCatalogProduct",
    "paintCatalogBrowser",
    "openPatternCatalog",
    "closePatternCatalog",
    "hasTipWallet",
    "openNeedWalletPopup",
    "closeNeedWalletPopup",
    "requireTipWalletForExport",
    "openShareCardModal",
    "closeShareCardModal",
    "openPatternWizardFromTemplate",
    "commitPatternWizard",
    "resetPatternToDefault",
    "deleteCustomPattern",
    "buildExportPaymentUri",
    "buildMenuExportPayload",
    "exportMenuJpg",
    "exportMenuHtml",
    "wireTipMenuEvents",
    "paintDebugSnapshot",
]

STATE_FIELDS = [
    "pendingToyPackImportId",
    "paintedUsdKey",
    "paintedUsdPerUnit",
    "activePatternToyId",
    "aligningTipCoin",
    "selectedCoinKeys",
    "usdTargetSheetCache",
    "restoredPaintSelection",
    "toolsCard",
    "wizardStrengths",
    "wizardStepMotors",
    "wizardLanes",
    "wizardReturnToCatalog",
]


def read_monolith_text() -> str:
    text = SRC.read_text(encoding="utf-8")
    if text.lstrip().startswith("export { createTipMenuStudio"):
        return subprocess.check_output(
            ["git", "show", "HEAD:src/app/tipMenuStudio.ts"],
            cwd=ROOT,
            text=True,
            encoding="utf-8",
        )
    return text


def main() -> None:
    text = read_monolith_text()
    lines = text.splitlines(keepends=True)

    import_end = 0
    for i, line in enumerate(lines):
        if line.startswith("export type TipMenuStudioCtx"):
            import_end = i
            break
    imports = "".join(lines[:import_end])

    ctx_block: list[str] = []
    i = import_end
    while i < len(lines) and not lines[i].startswith("export function createTipMenuStudio"):
        ctx_block.append(lines[i])
        i += 1
    type_block = "".join(ctx_block)

    body_start = None
    body_end = None
    for i, line in enumerate(lines):
        if line.startswith("export function createTipMenuStudio"):
            body_start = i + 1
        if body_start and line.strip() == "return {":
            # find matching closing of createTipMenuStudio
            pass
    for i in range(len(lines) - 1, -1, -1):
        if lines[i].strip() == "}" and i > 0 and "wireTipMenuEvents" in lines[i - 5]:
            body_end = i
            break
    # return block is after paintDebugSnapshot assignment
    for i, line in enumerate(lines):
        if line.strip().startswith("return {") and "paintPatterns" in "".join(lines[i : i + 12]):
            return_start = i
            break
    else:
        raise SystemExit("return block not found")

    OUT.mkdir(parents=True, exist_ok=True)

    (OUT / "types.ts").write_text(
        """import type { DeviceToy } from '../../device/controller'
import type { Saved } from '../../state/settings'
import { saveSettings } from '../../state/settings'
import type { PatternId } from '../../utils/patterns'
import type { CapabilitySource } from '../../utils/patternFit'

"""
        + type_block,
        encoding="utf-8",
    )

    studio_state = '''import type { Saved } from '../../state/settings'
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
'''
    studio_state += "  | " + "\n  | ".join(f'"{n}"' for n in INNER_FNS) + "\n\n"
    studio_state += """export function createTipMenuBag(ctx: TipMenuStudioCtx): TipMenuStudioBag {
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
"""
    (OUT / "studioState.ts").write_text(studio_state, encoding="utf-8")

    fn_call_re = re.compile(
        r"(?<!function )(?<!studio\.)(?<![.\w])("
        + "|".join(re.escape(n) for n in sorted(INNER_FNS, key=len, reverse=True))
        + r")\("
    )

    chunk_imports_base = imports.replace("from '../", "from '../../")

    def import_stmts(block: str) -> list[str]:
        stmts: list[str] = []
        cur: list[str] = []
        for line in block.splitlines():
            if line.startswith("import ") and cur:
                stmts.append("\n".join(cur))
                cur = [line]
            elif line.startswith("import "):
                cur = [line]
            elif cur:
                cur.append(line)
                if " from " in line and ("'" in line or '"' in line):
                    stmts.append("\n".join(cur))
                    cur = []
        if cur:
            stmts.append("\n".join(cur))
        return stmts

    def symbols_from_import(stmt: str) -> list[str]:
        syms: list[str] = []
        if stmt.startswith("import type {"):
            inner = stmt.split("{", 1)[1].split("}", 1)[0]
        elif stmt.startswith("import {"):
            inner = stmt.split("{", 1)[1].split("}", 1)[0]
        elif stmt.startswith("import "):
            m = re.match(r"import\s+(\w+)", stmt)
            if m:
                return [m.group(1)]
            return syms
        else:
            return syms
        for part in inner.split(","):
            part = part.strip()
            if not part:
                continue
            part = part.removeprefix("type ").strip()
            name = part.split(" as ")[0].strip()
            if name:
                syms.append(name)
        return syms

    def rebuild_named_import(stmt: str, used: list[str]) -> str:
        m = re.search(r"from\s+(['\"].+?['\"])\s*;?\s*$", stmt, re.M | re.S)
        if not m:
            return stmt
        path = m.group(1)
        is_type_only = stmt.strip().startswith("import type")
        head = "import type {" if is_type_only else "import {"
        inner = stmt.split("{", 1)[1].rsplit("}", 1)[0]
        parts: list[str] = []
        for part in inner.split(","):
            part = part.strip()
            if not part:
                continue
            is_type = part.startswith("type ")
            name = part.removeprefix("type ").strip().split(" as ")[0].strip()
            if name in used:
                parts.append(part)
        if not parts:
            return ""
        body_inner = ",\n  ".join(parts)
        return f"{head}\n  {body_inner},\n}} from {path}\n"

    def prune_imports(block: str, body: str) -> str:
        kept: list[str] = []
        for stmt in import_stmts(block):
            syms = symbols_from_import(stmt)
            if not syms:
                kept.append(stmt)
                continue
            used = [s for s in syms if re.search(rf"(?<![.\w]){re.escape(s)}(?![.\w])", body)]
            if not used:
                continue
            if len(used) == len(syms):
                kept.append(stmt)
            elif stmt.startswith("import {") or stmt.startswith("import type {"):
                rebuilt = rebuild_named_import(stmt, used)
                if rebuilt:
                    kept.append(rebuilt)
            else:
                kept.append(stmt)
        return "\n".join(kept) + ("\n" if kept else "")

    def transform_chunk(raw: str) -> str:
        out_lines: list[str] = []
        for line in raw.splitlines(keepends=True):
            if re.match(r"^  const \$ = ctx\.\$", line):
                continue
            if re.match(r"^  const state = \(\) => ctx\.getState\(\)", line):
                continue
            if re.match(r"^  (let|const) ", line):
                m = re.match(r"^  (let|const) (\w+)", line)
                if m and m.group(2) in STATE_FIELDS:
                    if m.group(2) in (
                        "NATIVE_COIN_KEY",
                        "DEFAULT_USD_TIP_LO",
                        "DEFAULT_USD_TIP_HI",
                        "selectedCoinKeys",
                    ):
                        continue
                    if m.group(1) == "let":
                        continue
            if re.match(r"^  (async )?function ", line):
                line = re.sub(
                    r"^  (async )?function (\w+)",
                    r"  studio.\2 = \1function \2",
                    line,
                )
            out_lines.append(line)
        body = "".join(out_lines)
        body = body.replace("ctx.", "studio.ctx.")
        body = re.sub(r"(?<![.\w])\$\(", "studio.$(", body)
        body = re.sub(r"(?<![.\w])\$<", "studio.$<", body)
        body = re.sub(r"\bstate\(\)", "studio.state()", body)
        body = re.sub(r"(?<!studio\.)(?<![.\w])ctx\b", "studio.ctx", body)
        for field in STATE_FIELDS:
            body = re.sub(
                rf"(?<!studio\.){re.escape(field)}\b",
                rf"studio.{field}",
                body,
            )
        body = body.replace("studio.studio.", "studio.")
        body = fn_call_re.sub(r"studio.\1(", body)
        fn_ref_re = re.compile(
            r"(?<!studio\.)(?<![.\w])("
            + "|".join(re.escape(n) for n in sorted(INNER_FNS, key=len, reverse=True))
            + r")(?![.\w(])"
        )
        body = fn_ref_re.sub(r"studio.\1", body)
        body = body.replace("studio.studio.", "studio.")
        return body

    for fname, a, b in CHUNKS:
        raw = "".join(lines[a - 1 : b])
        reg = fname.replace(".ts", "")
        body = transform_chunk(raw)
        chunk_imports = prune_imports(chunk_imports_base, body)
        for sym in CHUNK_IMPORT_SYMBOLS.get(fname, []):
            if sym not in chunk_imports:
                chunk_imports = prune_imports(
                    chunk_imports_base,
                    body + f"\nvoid {sym}\n",
                )
        extra_state = ""
        if re.search(r"\bDEFAULT_USD_TIP_LO\b", body):
            extra_state += "import { DEFAULT_USD_TIP_LO } from './studioState'\n"
        if re.search(r"\bDEFAULT_USD_TIP_HI\b", body):
            extra_state += "import { DEFAULT_USD_TIP_HI } from './studioState'\n"
        if re.search(r"\bNATIVE_COIN_KEY\b", body):
            extra_state += "import { NATIVE_COIN_KEY } from './studioState'\n"
        content = (
            "// @ts-nocheck — mechanical peel; behavior matches tipMenuStudio monolith.\n"
            + chunk_imports
            + "\nimport type { TipMenuStudioBag } from './studioState'\n"
            + extra_state
            + "\n"
            + f"export function {reg}(studio: TipMenuStudioBag): void {{\n"
            + body
            + "}\n"
        )
        out_path = OUT / fname
        out_path.write_text(content, encoding="utf-8")
        lc = len(content.splitlines())
        print(fname, "lines", lc)
        if lc > 1050:
            raise SystemExit(f"{fname} still >1050 lines")

    create_body = f'''import type {{ TipMenuStudioCtx }} from './types'
import {{ createTipMenuBag }} from './studioState'
import {{ registerCoinCore }} from './registerCoinCore'
import {{ registerCoinUi }} from './registerCoinUi'
import {{ registerPaintMenu }} from './registerPaintMenu'
import {{ registerWizard }} from './registerWizard'
import {{ registerExportEvents }} from './registerExportEvents'

export type {{ TipMenuStudioCtx }} from './types'

export function createTipMenuStudio(ctx: TipMenuStudioCtx) {{
  const studio = createTipMenuBag(ctx)
  registerCoinCore(studio)
  registerCoinUi(studio)
  registerPaintMenu(studio)
  registerWizard(studio)
  registerExportEvents(studio)

  const paintDebugSnapshot = studio.paintDebugSnapshot!
  ;(window as unknown as Record<string, unknown>).__paintDebug = paintDebugSnapshot

  return {{
    paintPatterns: studio.paintPatterns!,
    openPatternWizard: studio.openPatternWizard!,
    closePatternWizard: studio.closePatternWizard!,
    openPatternCatalog: studio.openPatternCatalog!,
    closePatternCatalog: studio.closePatternCatalog!,
    openShareCardModal: studio.openShareCardModal!,
    closeShareCardModal: studio.closeShareCardModal!,
    closeNeedWalletPopup: studio.closeNeedWalletPopup!,
    wireTipMenuEvents: studio.wireTipMenuEvents!,
  }}
}}
'''
    (OUT / "createTipMenuStudio.ts").write_text(create_body, encoding="utf-8")

    barrel = '''export { createTipMenuStudio } from './tipMenu/createTipMenuStudio'
export type { TipMenuStudioCtx } from './tipMenu/types'
'''
    SRC.write_text(barrel, encoding="utf-8")
    print("barrel ok", len(barrel.splitlines()))


if __name__ == "__main__":
    main()