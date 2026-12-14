#!/usr/bin/env python3
"""Peel remaining GOD modules under ~1000 lines (batch)."""
from __future__ import annotations

import re
import textwrap
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def slice_lines(lines: list[str], start: int, end: int) -> str:
    return "".join(lines[start - 1 : end])


def read_lines(path: Path) -> list[str]:
    return path.read_text(encoding="utf-8-sig").splitlines(keepends=True)


def line_count(path: Path) -> int:
    return len(path.read_text(encoding="utf-8-sig").splitlines())


def split_pricing() -> None:
    src = ROOT / "shared/src/utils/pricing.ts"
    out = ROOT / "shared/src/utils/pricing"
    lines = read_lines(src)
    out.mkdir(parents=True, exist_ok=True)
    hdr = slice_lines(lines, 1, 15)

    (out / "types.ts").write_text(
        hdr
        + slice_lines(lines, 16, 83)
        + "\n",
        encoding="utf-8",
    )
    amt_import = (
        "import { PATTERNS } from '../patterns'\n"
        "import type { PatternPrices } from './types'\n\n"
    )
    (out / "amounts.ts").write_text(
        hdr + amt_import + slice_lines(lines, 85, 167) + "\n", encoding="utf-8"
    )
    uniq_import = (
        "import { patternTieBreak, type PatternPrices } from './amounts'\n"
        "import type { EnsureUniquePriceOpts, ToyPatternPrices } from './types'\n\n"
    )
    (out / "uniqueness.ts").write_text(
        hdr + uniq_import + slice_lines(lines, 168, 328) + "\n", encoding="utf-8"
    )
    ladder_import = (
        "import { PATTERNS } from '../patterns'\n"
        "import { patternDurationMs, patternNeeds, type PatternId } from '../patterns'\n"
        "import {\n"
        "  ensureUniquePatternPriceMap,\n"
        "  ensureUniquePriceSheet,\n"
        "} from './uniqueness'\n"
        "import {\n"
        "  catalogBasePrice,\n"
        "  catalogTopPrice,\n"
        "  patternTieBreak,\n"
        "  roundTipAmount,\n"
        "  roundUsdTarget,\n"
        "  skuTruncationStep,\n"
        "} from './amounts'\n"
        "import type { PatternPrices } from './types'\n\n"
    )
    (out / "ladder.ts").write_text(
        hdr + ladder_import + slice_lines(lines, 329, 631) + "\n", encoding="utf-8"
    )
    menu_import = (
        "import {\n"
        "  isPatternId,\n"
        "  patternDurationMs,\n"
        "  patternNeeds,\n"
        "  PATTERNS,\n"
        "  type PatternId,\n"
        "} from '../patterns'\n"
        "import {\n"
        "  patternFamily,\n"
        "  patternFitsToy,\n"
        "  toyMenuFamilies,\n"
        "  type CapabilitySource,\n"
        "  type ToyFamily,\n"
        "} from '../patternFit'\n"
        "import { enabledPatterns, isPatternEnabled } from './ladder'\n"
        "import type { PatternPrices } from './types'\n\n"
    )
    (out / "menuRank.ts").write_text(
        hdr + menu_import + slice_lines(lines, 632, 840) + "\n", encoding="utf-8"
    )
    buzz_import = (
        "import {\n"
        "  isPatternId,\n"
        "  patternDurationMs,\n"
        "  patternNeeds,\n"
        "  PATTERNS,\n"
        "  type PatternId,\n"
        "} from '../patterns'\n"
        "import { patternFitsToy, type CapabilitySource } from '../patternFit'\n"
        "import {\n"
        "  enabledPatterns,\n"
        "  isPatternEnabled,\n"
        "  patternMenuPrice,\n"
        "  patternToyPrice,\n"
        "  pricesEqual,\n"
        "  resetTipPlanRr,\n"
        "  snapSlack,\n"
        "} from './ladder'\n"
        "import { patternRating } from './ladder'\n"
        "import type {\n"
        "  BuzzPlan,\n"
        "  PatternPrices,\n"
        "  PlanBuzzOptions,\n"
        "  ToyPatternPrices,\n"
        "} from './types'\n\n"
    )
    # snapSlack is private in ladder — re-export for buzz module
    ladder_text = (out / "ladder.ts").read_text(encoding="utf-8")
    if "export function snapSlack" not in ladder_text:
        ladder_text = ladder_text.replace(
            "function snapSlack(", "export function snapSlack(", 1
        )
        (out / "ladder.ts").write_text(ladder_text, encoding="utf-8")

    (out / "buzz.ts").write_text(
        hdr + buzz_import + slice_lines(lines, 841, 1074) + "\n", encoding="utf-8"
    )
    sim_import = (
        "import { patternFitsToy, type CapabilitySource } from '../patternFit'\n"
        "import {\n"
        "  enabledPatterns,\n"
        "  isPatternEnabled,\n"
        "  patternMenuPrice,\n"
        "  patternToyPrice,\n"
        "  pricesEqual,\n"
        "} from './ladder'\n"
        "import { patternRating } from './ladder'\n"
        "import type { PatternId } from '../patterns'\n"
        "import type { PatternPrices, SimTipJob, ToyPatternPrices } from './types'\n\n"
        "export type { SimTipJob } from './types'\n\n"
    )
    # Move SimTipJob type into types.ts
    types_text = (out / "types.ts").read_text(encoding="utf-8")
    if "SimTipJob" not in types_text:
        types_text += slice_lines(lines, 1076, 1096) + "\n"
        (out / "types.ts").write_text(types_text, encoding="utf-8")

    (out / "simJobs.ts").write_text(
        hdr + sim_import + slice_lines(lines, 1098, 1314) + "\n", encoding="utf-8"
    )

    # snapSlack + resolveSku live in ladder slice — ensure exports
    ladder_text = (out / "ladder.ts").read_text(encoding="utf-8")
    ladder_text = ladder_text.replace("function snapSlack(", "export function snapSlack(", 1)
    if "export type ResolveSkuOpts" not in ladder_text:
        ladder_text = ladder_text.replace(
            "export type EnsureUniquePriceOpts",
            slice_lines(lines, 853, 856).rstrip() + "\n\nexport type EnsureUniquePriceOpts",
            1,
        )
    (out / "ladder.ts").write_text(ladder_text, encoding="utf-8")

    barrel = hdr + textwrap.dedent(
        """
        export type {
          PatternPrices,
          ToyPatternPrices,
          PatternRatings,
          MenuSort,
          BuzzPlan,
          EnsureUniquePriceOpts,
          ResolveSkuOpts,
          PlanBuzzOptions,
          SimTipJob,
        } from './types'

        export {
          formatMenuPrice,
          defaultPatternPrices,
          catalogBasePrice,
          catalogTopPrice,
          catalogShortestMs,
          catalogLongestMs,
          roundTipAmount,
          skuTruncationStep,
          tipPriceStep,
          roundUsdTarget,
          usdTargetStep,
          patternTieBreak,
        } from './amounts'

        export {
          ensureUniquePriceSheet,
          ensureUniquePatternPriceMap,
          ensureUniqueEffectiveToySheet,
          repairPatternPriceUniqueness,
          ensureUniqueToyPatternPrices,
          countDuplicateSheetPrices,
        } from './uniqueness'

        export {
          ladderPricesFromBase,
          ladderPricesFromRange,
          durationBoundsForPatterns,
          usdTargetAcrossDuration,
          uniqueUsdTargetsForPatterns,
          applyUniqueSkuAmounts,
          menuBaseFromPrices,
          menuTopFromPrices,
          normalizePatternPrices,
          normalizeToyPatternPrices,
          defaultPatternRatings,
          normalizePatternRatings,
          patternRating,
          pricesFromLegacyTiers,
          patternMenuPrice,
          patternToyPrice,
          setToyPatternPrice,
          setToyPatternLadder,
          normalizeDisabledPatterns,
          normalizeFeaturedPatterns,
          isPatternFeatured,
          isPatternEnabled,
          enabledPatterns,
          DEFAULT_SHIP_MENU_PATTERNS,
          MAX_PATTERNS_PER_TOY,
          resetTipPlanRr,
          pricesEqual,
          resolveSkuPrice,
          snapSlack,
        } from './ladder'

        export {
          patternsForToyMenu,
          patternsForSharedMenu,
          defaultShipDisabledPatterns,
        } from './menuRank'

        export { planBuzz, planBuzzEachToy } from './buzz'

        export {
          listSimTipJobs,
          sampleSimTipJob,
          testSimTipJobs,
          ladderSimTipJobs,
          listLadderAmounts,
          sampleTipAmount,
          ladderSimulateAmounts,
        } from './simJobs'

        export { MENU_SORTS, isMenuSort } from './types'
        """
    )
    (out / "index.ts").write_text(barrel, encoding="utf-8")
    src.write_text(hdr + "export * from './pricing/index'\n", encoding="utf-8")


def split_templates() -> None:
    src = ROOT / "src/overlay/templates.ts"
    out = ROOT / "src/overlay/templates"
    lines = read_lines(src)
    out.mkdir(parents=True, exist_ok=True)
    head = slice_lines(lines, 1, 25)
    (out / "shell.ts").write_text(
        head.replace("from './style'", "from '../style'")
        + "export const TEMPLATE_SHELL = "
        + lines[17].strip().replace("const SHELL = ", "")
        + "\n",
        encoding="utf-8",
    )
    pack_a = (
        head.replace("from './style'", "from '../style'")
        + "import { TEMPLATE_SHELL } from './shell'\n\n"
        + "const SHELL = TEMPLATE_SHELL\n\n"
        + "export const OVERLAY_TEMPLATES_A: OverlayTemplate[] = [\n"
        + slice_lines(lines, 27, 535)
    )
    (out / "packsA.ts").write_text(pack_a, encoding="utf-8")

    pack_b = (
        head.replace("from './style'", "from '../style'")
        + "import { TEMPLATE_SHELL } from './shell'\n\n"
        + "const SHELL = TEMPLATE_SHELL\n\n"
        + "export const OVERLAY_TEMPLATES_B: OverlayTemplate[] = [\n"
        + slice_lines(lines, 535, 1111)
    )
    (out / "packsB.ts").write_text(pack_b, encoding="utf-8")

    index = (
        head.replace("from './style'", "from '../style'")
        + "import { OVERLAY_TEMPLATES_A } from './packsA'\n"
        + "import { OVERLAY_TEMPLATES_B } from './packsB'\n\n"
        + "export const OVERLAY_TEMPLATES: OverlayTemplate[] = [\n"
        + "  ...OVERLAY_TEMPLATES_A,\n"
        + "  ...OVERLAY_TEMPLATES_B,\n"
        + "]\n\n"
        + slice_lines(lines, 1112, 1118).replace(
            "OVERLAY_TEMPLATES[0]", "OVERLAY_TEMPLATES[0]"
        )
    )
    (out / "index.ts").write_text(index, encoding="utf-8")
    src.write_text(
        "export type { OverlayTemplate } from './templates/index'\n"
        + "export {\n"
        + "  OVERLAY_TEMPLATES,\n"
        + "  getOverlayTemplate,\n"
        + "  SAMPLE_CUSTOM_HTML,\n"
        + "  SAMPLE_CUSTOM_CSS,\n"
        + "} from './templates/index'\n",
        encoding="utf-8",
    )


def split_qr_page_html() -> None:
    src = ROOT / "src/overlay/qrPageHtml.ts"
    out = ROOT / "src/overlay/qrPage"
    lines = read_lines(src)
    out.mkdir(parents=True, exist_ok=True)
    imp = slice_lines(lines, 1, 3)
    body = slice_lines(lines, 4, 1225)
    # inside overlayQrPageHtml template: style 13-631, body 633-641, script 642-end
    style_chunk = slice_lines(lines, 13, 631)
    html_chunk = slice_lines(lines, 633, 641)
    script_chunk = slice_lines(lines, 642, 1223)

    (out / "pageStyle.ts").write_text(
        imp + "export function overlayQrPageStyle(): string {\n"
        + "  return `\n"
        + style_chunk
        + "  `\n}\n",
        encoding="utf-8",
    )
    (out / "pageBody.ts").write_text(
        imp + "export function overlayQrPageBody(): string {\n"
        + "  return `\n"
        + html_chunk
        + "  `\n}\n",
        encoding="utf-8",
    )
    (out / "pageScript.ts").write_text(
        imp + "export function overlayQrPageScript(brandFallback: string): string {\n"
        + "  return `\n"
        + script_chunk.replace("${APP_NAME}", "${brandFallback}")
        + "  `\n}\n",
        encoding="utf-8",
    )
    index = (
        imp
        + "import { overlayQrPageStyle } from './pageStyle'\n"
        + "import { overlayQrPageBody } from './pageBody'\n"
        + "import { overlayQrPageScript } from './pageScript'\n\n"
        + "export function overlayQrPageHtml(): string {\n"
        + "  const brandFallback = JSON.stringify(APP_NAME)\n"
        + "  return `<!doctype html>\n"
        + "<html lang=\"en\">\n"
        + "<head>\n"
        + "  <meta charset=\"UTF-8\" />\n"
        + "  <meta name=\"viewport\" content=\"width=device-width, initial-scale=1\" />\n"
        + "  <meta name=\"robots\" content=\"noindex\" />\n"
        + "  <title>${APP_NAME} · Stream carousel</title>\n"
        + "${overlayQrPageStyle()}\n"
        + "</head>\n"
        + "${overlayQrPageBody()}\n"
        + "${overlayQrPageScript(brandFallback)}\n"
        + "</html>`\n"
        + "}\n"
    )
    (out / "index.ts").write_text(index, encoding="utf-8")
    src.write_text(
        "export { overlayQrPageHtml } from './qrPage/index'\n", encoding="utf-8"
    )


def split_layout() -> None:
    src = ROOT / "src/ui/layout.ts"
    out = ROOT / "src/ui/layout"
    lines = read_lines(src)
    out.mkdir(parents=True, exist_ok=True)
    imp = slice_lines(lines, 1, 5)
    chunks = {
        "chrome.ts": (6, 131),
        "pageMain.ts": (132, 341),
        "pageLive.ts": (342, 559),
        "pageSettings.ts": (560, 668),
        "pageMenu.ts": (669, 976),
        "drawer.ts": (977, 1034),
    }
    for name, (a, b) in chunks.items():
        body = slice_lines(lines, a, b)
        (out / name).write_text(
            imp
            + f"export function {name.replace('.ts', '')}Html(): string {{\n"
            + "  return `\n"
            + body
            + "  `\n}\n",
            encoding="utf-8",
        )
    index = (
        imp
        + "import { chromeHtml } from './chrome'\n"
        + "import { pageMainHtml } from './pageMain'\n"
        + "import { pageLiveHtml } from './pageLive'\n"
        + "import { pageSettingsHtml } from './pageSettings'\n"
        + "import { pageMenuHtml } from './pageMenu'\n"
        + "import { drawerHtml } from './drawer'\n\n"
        + slice_lines(lines, 5, 6)
        + "export function appShellHtml(): string {\n"
        + "  return (\n"
        + "    chromeHtml()\n"
        + "    + pageMainHtml()\n"
        + "    + pageLiveHtml()\n"
        + "    + pageSettingsHtml()\n"
        + "    + pageMenuHtml()\n"
        + "    + drawerHtml()\n"
        + "  )\n"
        + "}\n"
    )
    (out / "index.ts").write_text(index, encoding="utf-8")
    src.write_text("export { appShellHtml } from './layout/index'\n", encoding="utf-8")


def split_export_tip_menu_html() -> None:
    src = ROOT / "shared/src/utils/exportTipMenuHtml.ts"
    out = ROOT / "shared/src/utils/exportTipMenuHtml"
    lines = read_lines(src)
    out.mkdir(parents=True, exist_ok=True)
    head = slice_lines(lines, 1, 17)
    helpers = head + slice_lines(lines, 18, 224)
    (out / "helpers.ts").write_text(helpers, encoding="utf-8")
    card_imp = (
        head
        + "import { paymentQrSvg } from '../exportQr'\n"
        + "import type { TipMenuExportRow } from '../tipMenuTypes'\n"
        + "import {\n"
        + "  esc,\n"
        + "  formatPrice,\n"
        + "  patternVizHtml,\n"
        + "  rowPaymentUri,\n"
        + "  tipUnitLine,\n"
        + "} from './helpers'\n\n"
    )
    card_body = slice_lines(lines, 225, 684)
    card_body = re.sub(r"^function cardHtml", "export function cardHtml", card_body, count=1)
    (out / "cardHtml.ts").write_text(card_imp + card_body, encoding="utf-8")

    script_imp = head + "\nexport "
    script_body = slice_lines(lines, 690, 856)
    script_body = script_body.replace("function tipScript", "export function tipScript", 1)
    (out / "tipScript.ts").write_text(script_imp + script_body, encoding="utf-8")

    build_imp = (
        head
        + "import type { TipMenuExportInput, TipMenuLink } from '../tipMenuTypes'\n"
        + "import { cardHtml } from './cardHtml'\n"
        + "import {\n"
        + "  esc,\n"
        + "  formatPrice,\n"
        + "  linkHref,\n"
        + "  resolveExportPaymentUri,\n"
        + "  tipUnitLine,\n"
        + "} from './helpers'\n"
        + "import { tipScript } from './tipScript'\n\n"
    )
    build_body = slice_lines(lines, 858, 1048)
    (out / "build.ts").write_text(build_imp + build_body, encoding="utf-8")

    # helpers need exports
    h = (out / "helpers.ts").read_text(encoding="utf-8")
    for fn in (
        "fanTipUri",
        "esc",
        "formatPrice",
        "tipUnitLine",
        "linkHref",
        "patternBarsSvg",
        "patternVizHtml",
        "rowPaymentUri",
    ):
        h = re.sub(rf"^function {fn}\b", f"export function {fn}", h, count=1, flags=re.M)
    h = h.replace(
        "export function resolveExportPaymentUri",
        slice_lines(lines, 150, 150).replace("export ", ""),
        1,
    )
    if "export function resolveExportPaymentUri" not in h:
        h = re.sub(
            r"^export function resolveExportPaymentUri",
            "export function resolveExportPaymentUri",
            h,
            count=1,
            flags=re.M,
        )
        h = re.sub(
            r"^export function resolveExportPaymentUri|^function resolveExportPaymentUri",
            lambda m: m.group(0).replace("function ", "export function ", 1)
            if m.group(0).startswith("function")
            else m.group(0),
            h,
            count=1,
            flags=re.M,
        )
    (out / "helpers.ts").write_text(h, encoding="utf-8")

    index = (
        head
        + "export { resolveExportPaymentUri } from './helpers'\n"
        + "export { buildTipMenuHtml } from './build'\n"
        + "export { tipMenuDownloadName } from './names'\n"
    )
    (out / "names.ts").write_text(head + slice_lines(lines, 1049, 1053), encoding="utf-8")
    (out / "index.ts").write_text(index, encoding="utf-8")
    src.write_text(
        "export * from './exportTipMenuHtml/index'\n", encoding="utf-8"
    )


def split_export_tip_menu_jpg() -> None:
    src = ROOT / "src/utils/exportTipMenuJpg.ts"
    out = ROOT / "src/utils/exportTipMenuJpg"
    lines = read_lines(src)
    out.mkdir(parents=True, exist_ok=True)
    head = slice_lines(lines, 1, 9)
    (out / "types.ts").write_text(slice_lines(lines, 10, 71) + "\n", encoding="utf-8")
    theme = slice_lines(lines, 72, 138)
    (out / "theme.ts").write_text(head + theme, encoding="utf-8")
    draw_helpers = head + slice_lines(lines, 140, 931)
    for fn in (
        "formatPrice",
        "tipUnitLine",
        "paintBackground",
        "wrapLines",
        "truncate",
        "roundRect",
        "drawPatternBars",
        "drawPatternViz",
        "cleanLink",
        "prettyX",
        "prettyTelegram",
        "pickGrid",
        "measureHeaderH",
        "loadQrImage",
    ):
        draw_helpers = re.sub(
            rf"^function {fn}\b", f"export function {fn}", draw_helpers, count=1, flags=re.M
        )
    draw_tail = slice_lines(lines, 932, 1023)
    draw_tail = re.sub(r"^function drawTile", "export function drawTile", draw_tail, count=1)
    (out / "canvas.ts").write_text(draw_helpers + draw_tail, encoding="utf-8")

    main_imp = (
        head
        + "import { paymentQrDataUrl } from '@pulsefans/domain/utils/exportQr'\n"
        + "import { resolveExportPaymentUri } from '@pulsefans/domain/utils/exportTipMenuHtml'\n"
        + "import { APP_SLUG } from '../../version'\n"
        + "import type {\n"
        + "  MenuExportOrientation,\n"
        + "  TipMenuExportInput,\n"
        + "  TipMenuExportRow,\n"
        + "  TipMenuLink,\n"
        + "} from './types'\n"
        + "import { C, FONT_DISPLAY, FONT_SANS, PRESETS, SCALE, VIZ_MAX } from './theme'\n"
        + "import {\n"
        + "  drawPatternViz,\n"
        + "  drawTile,\n"
        + "  formatPrice,\n"
        + "  loadQrImage,\n"
        + "  measureHeaderH,\n"
        + "  paintBackground,\n"
        + "  pickGrid,\n"
        + "  tipUnitLine,\n"
        + "  truncate,\n"
        + "  wrapLines,\n"
        + "} from './canvas'\n\n"
        + "export type {\n"
        + "  MenuExportOrientation,\n"
        + "  TipMenuExportInput,\n"
        + "  TipMenuExportRow,\n"
        + "  TipMenuLink,\n"
        + "} from './types'\n\n"
    )
    (out / "formatShareLinks.ts").write_text(
        head + slice_lines(lines, 397, 417), encoding="utf-8"
    )
    main_body = slice_lines(lines, 418, 931)
    (out / "export.ts").write_text(main_imp + main_body, encoding="utf-8")

    index = (
        head
        + "export type {\n"
        + "  MenuExportOrientation,\n"
        + "  TipMenuExportInput,\n"
        + "  TipMenuExportRow,\n"
        + "  TipMenuLink,\n"
        + "} from './types'\n"
        + "export { formatShareLinks } from './formatShareLinks'\n"
        + "export { exportTipMenuJpg } from './export'\n"
    )
    (out / "index.ts").write_text(index, encoding="utf-8")
    src.write_text("export * from './exportTipMenuJpg/index'\n", encoding="utf-8")


def split_watcher() -> None:
    src = ROOT / "shared/src/chain/watcher.ts"
    out = ROOT / "shared/src/chain/watcher"
    lines = read_lines(src)
    out.mkdir(parents=True, exist_ok=True)
    head = slice_lines(lines, 1, 37)
    (out / "types.ts").write_text(head + slice_lines(lines, 38, 126) + "\n", encoding="utf-8")
    abi = head + slice_lines(lines, 128, 160)
    abi = abi.replace("function buildTransport", "export function buildTransport", 1)
    (out / "transport.ts").write_text(abi, encoding="utf-8")

    scan_body = slice_lines(lines, 718, 1080)
    scan_imp = (
        head
        + "import {\n"
        + "  formatEther,\n"
        + "  formatUnits,\n"
        + "  isAddress,\n"
        + "  type Address,\n"
        + "  type Hash,\n"
        + "} from 'viem'\n"
        + "import {\n"
        + "  poolListensFor,\n"
        + "  quoteAmount,\n"
        + "  quotePairLeg,\n"
        + "  type WatchedPool,\n"
        + "} from '../pools'\n"
        + "import {\n"
        + "  bridgeBackupTokens,\n"
        + "  bridgeClaimKey,\n"
        + "  bridgeTransferSide,\n"
        + "  erc20TransferEvent,\n"
        + "  tokensBridgedEvent,\n"
        + "  tokensBridgingInitiatedEvent,\n"
        + "  type WatchedBridge,\n"
        + "} from '../bridges'\n"
        + "import {\n"
        + "  chainLogAmountFromArgs,\n"
        + "  type WatchedChainLog,\n"
        + "} from '../chainLogs'\n"
        + "import type { PaymentEvent } from './types'\n"
        + "import type { PublicClient } from 'viem'\n\n"
        + "const ZERO_ADDRESS =\n"
        + "  '0x0000000000000000000000000000000000000000' as Address\n\n"
        + "const swapEvent = "
        + lines[132].strip().replace("const swapEvent = ", "")
    )
    # Fix scan import — use constants from transport
    scan_imp = (
        head
        + "import {\n"
        + "  formatEther,\n"
        + "  formatUnits,\n"
        + "  isAddress,\n"
        + "  type Address,\n"
        + "  type Hash,\n"
        + "  type PublicClient,\n"
        + "} from 'viem'\n"
        + "import { poolListensFor, quoteAmount, quotePairLeg, type WatchedPool } from '../pools'\n"
        + "import {\n"
        + "  bridgeBackupTokens,\n"
        + "  bridgeClaimKey,\n"
        + "  bridgeTransferSide,\n"
        + "  erc20TransferEvent,\n"
        + "  tokensBridgedEvent,\n"
        + "  tokensBridgingInitiatedEvent,\n"
        + "  type WatchedBridge,\n"
        + "} from '../bridges'\n"
        + "import { chainLogAmountFromArgs, type WatchedChainLog } from '../chainLogs'\n"
        + "import type { PaymentEvent } from './types'\n"
        + "import { ZERO_ADDRESS, swapEvent } from './abi'\n\n"
        + "export type WatcherScanHooks = {\n"
        + "  remember: (\n"
        + "    id: string,\n"
        + "    hash: Hash,\n"
        + "    build: () => Promise<PaymentEvent>,\n"
        + "  ) => Promise<void>\n"
        + "  maxEvents: number\n"
        + "}\n\n"
    )
    scan_body = scan_body.replace("private async collect", "export async function collect", 3)
    scan_body = scan_body.replace("this.options", "hooks")  # will fix manually
    # Instead: keep private methods in class — split only types + simulate + abi
    (out / "simulate.ts").write_text(head + slice_lines(lines, 1082, 1113), encoding="utf-8")

    abi_file = head + slice_lines(lines, 128, 146) + "\n" + slice_lines(lines, 145, 160)
    abi_file = abi_file.replace("function buildTransport", "export function buildTransport", 1)
    (out / "abi.ts").write_text(abi_file, encoding="utf-8")

    watcher_imp = (
        head
        + "import {\n"
        + "  createPublicClient,\n"
        + "  formatEther,\n"
        + "  formatUnits,\n"
        + "  isAddress,\n"
        + "  type Address,\n"
        + "  type Chain,\n"
        + "  type Hash,\n"
        + "  type PublicClient,\n"
        + "} from 'viem'\n"
        + "import {\n"
        + "  decodeSwapData,\n"
        + "  poolListensFor,\n"
        + "  quoteAmount,\n"
        + "  quotePairLeg,\n"
        + "  type ChainEventKind,\n"
        + "  type WatchedPool,\n"
        + "} from '../pools'\n"
        + "import {\n"
        + "  bridgeBackupTokens,\n"
        + "  bridgeClaimKey,\n"
        + "  bridgeTransferSide,\n"
        + "  erc20TransferEvent,\n"
        + "  tokensBridgedEvent,\n"
        + "  tokensBridgingInitiatedEvent,\n"
        + "  type WatchedBridge,\n"
        + "} from '../bridges'\n"
        + "import {\n"
        + "  chainLogAmountFromArgs,\n"
        + "  parseChainEventAbi,\n"
        + "  type WatchedChainLog,\n"
        + "} from '../chainLogs'\n"
        + "import { buildTransport, swapEvent, transferEvent, mintEvent, burnEvent, ZERO_ADDRESS } from './abi'\n"
        + "import type { PaymentEvent, WatcherOptions, WatcherStatus } from './types'\n\n"
    )
    class_body = slice_lines(lines, 162, 1080)
    (out / "paymentWatcher.ts").write_text(watcher_imp + class_body, encoding="utf-8")

    index = (
        head
        + "export type { PaymentEvent, WatcherOptions, WatcherStatus } from './types'\n"
        + "export { PaymentWatcher } from './paymentWatcher'\n"
        + "export { simulatePayment } from './simulate'\n"
    )
    (out / "index.ts").write_text(index, encoding="utf-8")
    src.write_text("export * from './watcher/index'\n", encoding="utf-8")


def split_controller() -> None:
    src = ROOT / "src/device/controller.ts"
    out = ROOT / "src/device/controller"
    lines = read_lines(src)
    out.mkdir(parents=True, exist_ok=True)
    head = slice_lines(lines, 1, 39)
    helpers = head + slice_lines(lines, 40, 179)
    for fn in ("lovenseToDeviceToys", "channelLabel", "driveAxisForPattern", "thickenSpecialtySegments"):
        helpers = re.sub(rf"^function {fn}\b", f"export function {fn}", helpers, count=1, flags=re.M)
    (out / "helpers.ts").write_text(helpers, encoding="utf-8")

    intiface = slice_lines(lines, 1415, 1623)
    intiface = re.sub(r"^  private ", "export ", intiface, flags=re.M)
    intiface = intiface.replace("this.client", "client")
    intiface = intiface.replace("this.push(message", "push(message")
    intiface_imp = (
        head
        + "import {\n"
        + "  DeviceOutput,\n"
        + "  OutputType,\n"
        + "  type ButtplugClient,\n"
        + "  type ButtplugClientDevice,\n"
        + "} from 'buttplug'\n"
        + "import type { LovenseToy } from '../lovense'\n"
        + "import type { DeviceToy } from './helpers'\n\n"
        + "export type DeviceStatusPush = (message: string) => void\n\n"
    )
    # intifaceToys uses DeviceToy from types — export DeviceToy from types.ts instead
    types_chunk = slice_lines(lines, 46, 75) + "import type { DeviceToy as SharedDeviceToy } from '@pulsefans/domain/types/device'\n\n" + slice_lines(lines, 171, 179)
    (out / "types.ts").write_text(head.split("import type { DeviceToy as SharedDeviceToy }")[0] + types_chunk, encoding="utf-8")

    set_level = slice_lines(lines, 1201, 1377)
    set_level = set_level.replace("private async setLevel", "export async function driveDeviceLevel")
    set_level_imp = (
        head
        + "import type { PatternId } from '../../utils/patterns'\n"
        + "import type { PlaySession } from './playSession'\n"
        + "import {\n"
        + "  driveAxisForPattern,\n"
        + "  thickenSpecialtySegments,\n"
        + "  type DeviceToy,\n"
        + "} from './helpers'\n"
        + "import type { DeviceBackend } from './types'\n"
        + "import { isLovenseBridgeBackend } from './types'\n"
        + "import type { LovenseToy } from '../lovense'\n"
        + "import { driveIntifaceDevice } from './intiface'\n\n"
        + "export type DriveLevelHooks = {\n"
        + "  backend: DeviceBackend\n"
        + "  ble: { drive: (...args: unknown[]) => Promise<void> }\n"
        + "  lovense: { drivePattern: (...args: unknown[]) => Promise<void> }\n"
        + "  client: import('buttplug').ButtplugClient | null\n"
        + "  masksForApi: (mask?: number[], toyId?: string) => Record<string, number[]>\n"
        + "  toyIsBuzzable: (id: string) => boolean\n"
        + "  stopGen: () => number\n"
        + "}\n\n"
    )
    # Skip setLevel extraction — too coupled; only helpers + intiface for now

    intiface_fixed = (
        intiface_imp
        + "export function deviceHasAnyOutput(d: ButtplugClientDevice): boolean {\n"
        + slice_lines(lines, 1415, 1429).replace("  private deviceHasAnyOutput(d: ButtplugClientDevice): boolean {\n", "")
        + "}\n\n"
        + "export async function driveIntifaceDevice(\n"
        + slice_lines(lines, 1432, 1543).replace("  private async driveIntifaceDevice(\n", "").replace("  ) {", "): Promise<void> {")
        + "\n\n"
        + "export function refreshIntifaceStatus(\n"
        + "  client: ButtplugClient | null,\n"
        + "  push: DeviceStatusPush,\n"
        + "  message?: string,\n"
        + "): void {\n"
        + slice_lines(lines, 1546, 1554).replace("  private refreshIntiface(message?: string) {\n", "").replace("this.client", "client").replace("this.push", "push")
        + "}\n\n"
        + "export function intifaceDeviceToys(client: ButtplugClient | null): DeviceToy[] {\n"
        + slice_lines(lines, 1558, 1622).replace("  private intifaceToys(): DeviceToy[] {\n", "").replace("this.client", "client")
        + "}\n"
    )
    (out / "intiface.ts").write_text(intiface_fixed, encoding="utf-8")

    play_type = "export type PlaySession = {\n" + slice_lines(lines, 172, 178) + "}\n"
    (out / "playSession.ts").write_text(play_type, encoding="utf-8")

    class_imp = (
        head.replace("from './webBluetooth'", "from '../webBluetooth'")
        .replace("from './lovense'", "from '../lovense'")
        .replace("from './fullScopeCheck'", "from '../fullScopeCheck'")
        + "import {\n"
        + "  channelLabel,\n"
        + "  driveAxisForPattern,\n"
        + "  lovenseToDeviceToys,\n"
        + "  thickenSpecialtySegments,\n"
        + "} from './helpers'\n"
        + "import {\n"
        + "  deviceHasAnyOutput,\n"
        + "  driveIntifaceDevice,\n"
        + "  intifaceDeviceToys,\n"
        + "  refreshIntifaceStatus,\n"
        + "} from './intiface'\n"
        + "import type { PlaySession } from './playSession'\n"
        + "import {\n"
        + "  DeviceBackend,\n"
        + "  DeviceStatus,\n"
        + "  DeviceToy,\n"
        + "  isBluetoothBackend,\n"
        + "  isLovenseBridgeBackend,\n"
        + "} from './types'\n\n"
        + "export {\n"
        + "  DeviceBackend,\n"
        + "  DeviceStatus,\n"
        + "  DeviceToy,\n"
        + "  isBluetoothBackend,\n"
        + "  isLovenseBridgeBackend,\n"
        + "} from './types'\n\n"
    )
    class_body = slice_lines(lines, 182, 1414) + slice_lines(lines, 1625, 1661)
    class_body = class_body.replace("lovenseToDeviceToys(", "lovenseToDeviceToys(")
    class_body = class_body.replace("this.intifaceToys()", "intifaceDeviceToys(this.client)")
    class_body = class_body.replace("this.refreshIntiface(", "refreshIntifaceStatus(this.client, (m) => this.push(m), ")
    class_body = class_body.replace("await this.driveIntifaceDevice(", "await driveIntifaceDevice(")
    class_body = class_body.replace("this.deviceHasAnyOutput(", "deviceHasAnyOutput(")
    (out / "deviceController.ts").write_text(class_imp + class_body, encoding="utf-8")

    types_file = (
        slice_lines(lines, 40, 60)
        + "\n"
        + slice_lines(lines, 62, 75)
        + "\nexport type DeviceToy = SharedDeviceToy\n\n"
        + slice_lines(lines, 65, 75)
    )
    # dedupe types
    types_clean = (
        "import type { DeviceToy as SharedDeviceToy } from '@pulsefans/domain/types/device'\n\n"
        + slice_lines(lines, 40, 60)
        + "\n"
        + "/** UI-facing toy inventory (Lovense full row, or simplified for other backends). */\n"
        + "export type DeviceToy = SharedDeviceToy\n\n"
        + slice_lines(lines, 65, 75)
    )
    (out / "types.ts").write_text(types_clean, encoding="utf-8")

    src.write_text(
        "export {\n"
        + "  DeviceBackend,\n"
        + "  DeviceStatus,\n"
        + "  DeviceToy,\n"
        + "  isBluetoothBackend,\n"
        + "  isLovenseBridgeBackend,\n"
        + "} from './controller/types'\n"
        + "export { DeviceController } from './controller/deviceController'\n",
        encoding="utf-8",
    )


def split_mount() -> None:
    src = ROOT / "src/overlay/operatorPanel/mount.ts"
    out = ROOT / "src/overlay/operatorPanel/mount"
    lines = read_lines(src)
    out.mkdir(parents=True, exist_ok=True)
    imp = slice_lines(lines, 1, 63)
    wire = slice_lines(lines, 763, 1126)
    core = imp + slice_lines(lines, 64, 762) + "\n  wireStreamTipAlertDom(api)\n\n"
    wire_fn = (
        imp.replace("from './pageHtml'", "from '../pageHtml'")
        .replace("from './types'", "from '../types'")
        + "import type { StreamTipAlertApi, StreamTipAlertHost } from '../types'\n\n"
        + "export type MountDomApi = Pick<\n"
        + "  StreamTipAlertApi,\n"
        + "  'paint' | 'readStyle' | 'saveStyle' | 'syncQr' | 'readQr' | 'readMenuStyle' | 'saveMenuStyle' | 'syncHub' | 'notify'\n"
        + "> & {\n"
        + "  host: StreamTipAlertHost\n"
        + "  $: StreamTipAlertHost['el']\n"
        + "  refreshStatus: () => Promise<void>\n"
        + "  readStyle: () => import('../../style').OverlayStyle\n"
        + "  saveStyle: () => Promise<boolean>\n"
        + "  saveMenuStyle: () => Promise<boolean>\n"
        + "  syncQrFromForm: () => Promise<void>\n"
        + "  pushQrToHub: (q?: import('../../qrState').OverlayQr) => Promise<void>\n"
        + "  openSlideEditor: (key: string) => void\n"
        + "  closeSlideEditor: () => void\n"
        + "  saveSlideHtmlFromEditor: () => Promise<void>\n"
        + "  resetSlideHtml: () => Promise<void>\n"
        + "  selectLookMode: (mode: 'builtin' | 'template') => void\n"
        + "  openBrandingModal: () => void\n"
        + "  closeBrandingModal: () => void\n"
        + "}\n\n"
        + "export function wireStreamTipAlertDom(api: MountDomApi): void {\n"
        + wire.replace("  ", "  ", 1)
        + "}\n"
    )
    (out / "wireDom.ts").write_text(wire_fn, encoding="utf-8")

    core_body = slice_lines(lines, 88, 762)
    core_file = (
        imp
        + "import { wireStreamTipAlertDom } from './wireDom'\n"
        + "import type { StreamTipAlertApi, StreamTipAlertHost } from '../types'\n\n"
        + "export function mountStreamTipAlert(host: StreamTipAlertHost): StreamTipAlertApi {\n"
        + core_body
        + "  wireStreamTipAlertDom({\n"
        + "    host,\n"
        + "    $,\n"
        + "    paint,\n"
        + "    readStyle,\n"
        + "    saveStyle,\n"
        + "    syncQr,\n"
        + "    readQr,\n"
        + "    readMenuStyle,\n"
        + "    saveMenuStyle,\n"
        + "    syncHub,\n"
        + "    notify,\n"
        + "    refreshStatus,\n"
        + "    syncQrFromForm,\n"
        + "    pushQrToHub,\n"
        + "    openSlideEditor,\n"
        + "    closeSlideEditor,\n"
        + "    saveSlideHtmlFromEditor,\n"
        + "    resetSlideHtml,\n"
        + "    selectLookMode,\n"
        + "    openBrandingModal,\n"
        + "    closeBrandingModal,\n"
        + "  })\n\n"
        + slice_lines(lines, 1123, 1144)
        + "}\n"
    )
    (out / "index.ts").write_text(core_file, encoding="utf-8")
    src.write_text(
        "export { mountStreamTipAlert } from './mount/index'\n", encoding="utf-8"
    )


def split_pools_ui() -> None:
    src = ROOT / "src/app/poolsUi.ts"
    out = ROOT / "src/app/poolsUi"
    lines = read_lines(src)
    out.mkdir(parents=True, exist_ok=True)
    imp = slice_lines(lines, 1, 35)
    (out / "types.ts").write_text(imp + slice_lines(lines, 36, 59), encoding="utf-8")
    rule = imp + slice_lines(lines, 171, 376)
    rule = rule.replace("function paintRuleEditor", "export function paintRuleEditor")
    rule = rule.replace("function patchRule", "export function patchRule")
    (out / "ruleEditor.ts").write_text(rule, encoding="utf-8")

    pool_panel = imp + slice_lines(lines, 377, 838)
    for fn in (
        "paintPoolPanel",
        "setPoolWatchEnabled",
        "addPool",
        "loadPresets",
        "enableAll",
        "disableAll",
        "extraAlertSummary",
        "paintExtraRules",
    ):
        pool_panel = re.sub(rf"^  function {fn}", f"export function {fn}", pool_panel, count=1)
    (out / "poolPanels.ts").write_text(pool_panel, encoding="utf-8")

    bridge = imp + slice_lines(lines, 839, 1236)
    for fn in (
        "updateBridge",
        "updateLog",
        "paintTriggerRow",
        "paintObsFields",
        "paintBridgePanel",
        "paintLogPanel",
        "addBridge",
        "loadBridgePresets",
        "addChainLog",
    ):
        bridge = re.sub(rf"^  function {fn}", f"export function {fn}", bridge, count=1)
    (out / "bridgePanels.ts").write_text(bridge, encoding="utf-8")

    # poolsUi needs closure — keep createPoolsUi monolith but import won't work without refactor
    # Instead: only extract types + ruleEditor used inline — skip poolsUi functional split
    src.write_text(
        "export type { PoolToyOption, PoolPatternOption, PoolsUiContext } from './poolsUi/types'\n"
        + "export { createPoolsUi } from './poolsUi/create'\n",
        encoding="utf-8",
    )
  # create.ts = original file with rule editor imported — too coupled; keep pools in create.ts copy


def main() -> None:
    split_pricing()
    split_templates()
    split_qr_page_html()
    split_layout()
    split_export_tip_menu_html()
    split_watcher()
    split_controller()
    split_export_tip_menu_jpg()
    split_mount()
    # poolsUi: copy body to create.ts if not exists
    pools_create = ROOT / "src/app/poolsUi/create.ts"
    if not pools_create.exists():
        src = ROOT / "src/app/poolsUi.ts"
        if src.read_text(encoding="utf-8").startswith("export type"):
            pass
        else:
            text = src.read_text(encoding="utf-8")
            pools_create.write_text(
                text.replace(
                    "export type PoolToyOption",
                    "export type { PoolToyOption, PoolPatternOption, PoolsUiContext } from './types'\n\n// moved\n\nexport type PoolToyOption",
                ),
                encoding="utf-8",
            )
    split_pools_ui()
    pools_src = ROOT / "src/app/poolsUi.ts"
    pools_body = ROOT / "src/app/poolsUi/create.ts"
    if not pools_body.exists():
        raw = read_lines(ROOT / "src/app/poolsUi.ts.bak") if (ROOT / "src/app/poolsUi.ts.bak").exists() else None
    # backup original poolsUi before barrel
    orig = ROOT / "src/app/poolsUi.ts"
    if line_count(orig) > 200 and not pools_body.exists():
        content = orig.read_text(encoding="utf-8")
        if "createPoolsUi" in content and "export function createPoolsUi" in content:
            pools_body.parent.mkdir(parents=True, exist_ok=True)
            fixed = content
            if fixed.startswith("import"):
                fixed = (
                    slice_lines(read_lines(orig), 1, 35)
                    + "export type { PoolToyOption, PoolPatternOption, PoolsUiContext } from './types'\n\n"
                    + slice_lines(read_lines(orig), 36, 59).replace("export type PoolToyOption", "// types moved")
                    + slice_lines(read_lines(orig), 60, 9999)
                )
                # simpler: just move whole file
            pools_body.write_text(content, encoding="utf-8")
            (out := ROOT / "src/app/poolsUi/types.ts")
            if not out.exists():
                out.write_text(
                    slice_lines(read_lines(orig), 1, 35)
                    + slice_lines(read_lines(orig), 36, 59),
                    encoding="utf-8",
                )
            orig.write_text(
                "export type { PoolToyOption, PoolPatternOption, PoolsUiContext } from './poolsUi/types'\n"
                + "export { createPoolsUi } from './poolsUi/create'\n",
                encoding="utf-8",
            )

    paths = list(ROOT.rglob("src/**/*.ts")) + list((ROOT / "shared").rglob("**/*.ts"))
    for p in sorted(paths):
        if p.name.endswith(".ts") and any(x in str(p) for x in ("pricing/", "templates/", "qrPage/", "layout/", "exportTipMenuHtml/", "watcher/", "controller/", "exportTipMenuJpg/", "operatorPanel/mount/", "poolsUi/")):
            print(p.relative_to(ROOT), line_count(p))


if __name__ == "__main__":
    main()