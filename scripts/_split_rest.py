#!/usr/bin/env python3
"""Peel remaining GOD files (templates, layout, qr, watcher, exports, controller, mount, pools)."""
from __future__ import annotations

import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def sl(lines: list[str], a: int, b: int) -> str:
    return "".join(lines[a - 1 : b])


def read(p: Path) -> list[str]:
    return p.read_text(encoding="utf-8-sig").splitlines(keepends=True)


def split_templates() -> None:
    src = ROOT / "src/overlay/templates.ts"
    out = ROOT / "src/overlay/templates"
    lines = read(src)
    out.mkdir(parents=True, exist_ok=True)
    head = sl(lines, 1, 25).replace("from './style'", "from '../style'")
    (out / "shell.ts").write_text(
        head + "export const TEMPLATE_SHELL = " + lines[17].split("=", 1)[1],
        encoding="utf-8",
    )
    pack_head = head + "import { TEMPLATE_SHELL } from './shell'\nconst SHELL = TEMPLATE_SHELL\n\n"
    (out / "packsA.ts").write_text(
        pack_head
        + "export const OVERLAY_TEMPLATES_A: OverlayTemplate[] = [\n"
        + sl(lines, 27, 534),
        encoding="utf-8",
    )
    (out / "packsB.ts").write_text(
        pack_head
        + "export const OVERLAY_TEMPLATES_B: OverlayTemplate[] = [\n"
        + sl(lines, 535, 1110),
        encoding="utf-8",
    )
    idx = (
        head
        + "import { OVERLAY_TEMPLATES_A } from './packsA'\n"
        + "import { OVERLAY_TEMPLATES_B } from './packsB'\n\n"
        + "export const OVERLAY_TEMPLATES: OverlayTemplate[] = [\n"
        + "  ...OVERLAY_TEMPLATES_A,\n"
        + "  ...OVERLAY_TEMPLATES_B,\n"
        + "]\n\n"
        + sl(lines, 1112, 1118)
    )
    (out / "index.ts").write_text(idx, encoding="utf-8")
    src.write_text(
        "export type { OverlayTemplate } from './templates/index'\n"
        + "export {\n  OVERLAY_TEMPLATES,\n  getOverlayTemplate,\n  SAMPLE_CUSTOM_HTML,\n  SAMPLE_CUSTOM_CSS,\n} from './templates/index'\n",
        encoding="utf-8",
    )


def split_layout() -> None:
    src = ROOT / "src/ui/layout.ts"
    out = ROOT / "src/ui/layout"
    lines = read(src)
    out.mkdir(parents=True, exist_ok=True)
    imp = sl(lines, 1, 5)
    parts = [
        ("chrome", 6, 131),
        ("pageMain", 132, 341),
        ("pageLive", 342, 559),
        ("pageSettings", 560, 668),
        ("pageMenu", 669, 976),
        ("drawer", 977, 1034),
    ]
    for name, a, b in parts:
        (out / f"{name}.ts").write_text(
            imp
            + f"export function {name}Html(): string {{\n  return `\n"
            + sl(lines, a, b)
            + "  `\n}\n",
            encoding="utf-8",
        )
    idx = (
        imp
        + "import { chromeHtml } from './chrome'\n"
        + "import { pageMainHtml } from './pageMain'\n"
        + "import { pageLiveHtml } from './pageLive'\n"
        + "import { pageSettingsHtml } from './pageSettings'\n"
        + "import { pageMenuHtml } from './pageMenu'\n"
        + "import { drawerHtml } from './drawer'\n\n"
        + "/** Full app shell HTML (pages + drawer + footer). */\n"
        + "export function appShellHtml(): string {\n"
        + "  return (\n"
        + "    chromeHtml() + pageMainHtml() + pageLiveHtml()\n"
        + "    + pageSettingsHtml() + pageMenuHtml() + drawerHtml()\n"
        + "  )\n"
        + "}\n"
    )
    (out / "index.ts").write_text(idx, encoding="utf-8")
    src.write_text("export { appShellHtml } from './layout/index'\n", encoding="utf-8")


def split_qr_page() -> None:
    src = ROOT / "src/overlay/qrPageHtml.ts"
    out = ROOT / "src/overlay/qrPage"
    lines = read(src)
    out.mkdir(parents=True, exist_ok=True)
    imp = sl(lines, 1, 3)
    (out / "pageStyle.ts").write_text(
        imp + "export function overlayQrPageStyle(): string {\n  return `\n" + sl(lines, 13, 631) + "  `\n}\n",
        encoding="utf-8",
    )
    (out / "pageBody.ts").write_text(
        imp + "export function overlayQrPageBody(): string {\n  return `\n" + sl(lines, 633, 641) + "  `\n}\n",
        encoding="utf-8",
    )
    (out / "pageScript.ts").write_text(
        imp
        + "export function overlayQrPageScript(brandFallback: string): string {\n  return `\n"
        + sl(lines, 642, len(lines) - 1).replace("${APP_NAME}", "${brandFallback}")
        + "  `\n}\n",
        encoding="utf-8",
    )
    (out / "index.ts").write_text(
        imp
        + "import { overlayQrPageStyle } from './pageStyle'\n"
        + "import { overlayQrPageBody } from './pageBody'\n"
        + "import { overlayQrPageScript } from './pageScript'\n\n"
        + "export function overlayQrPageHtml(): string {\n"
        + "  const brandFallback = JSON.stringify(APP_NAME)\n"
        + "  return `<!doctype html>\n<html lang=\"en\">\n<head>\n"
        + "  <meta charset=\"UTF-8\" />\n"
        + "  <meta name=\"viewport\" content=\"width=device-width, initial-scale=1\" />\n"
        + "  <meta name=\"robots\" content=\"noindex\" />\n"
        + "  <title>${APP_NAME} · Stream carousel</title>\n"
        + "${overlayQrPageStyle()}\n</head>\n"
        + "${overlayQrPageBody()}\n"
        + "${overlayQrPageScript(brandFallback)}\n</html>`\n}\n",
        encoding="utf-8",
    )
    src.write_text("export { overlayQrPageHtml } from './qrPage/index'\n", encoding="utf-8")


def split_watcher() -> None:
    src = ROOT / "shared/src/chain/watcher.ts"
    out = ROOT / "shared/src/chain/watcher"
    lines = read(src)
    out.mkdir(parents=True, exist_ok=True)
    head = sl(lines, 1, 37)
    (out / "types.ts").write_text(head + sl(lines, 38, 126), encoding="utf-8")
    abi = head + sl(lines, 128, 160)
    abi = abi.replace("function buildTransport", "export function buildTransport", 1)
    (out / "abi.ts").write_text(abi, encoding="utf-8")
    cls_imp = sl(lines, 1, 36) + "import { buildTransport, burnEvent, mintEvent, swapEvent, transferEvent, ZERO_ADDRESS } from './abi'\nimport type { PaymentEvent, WatcherOptions, WatcherStatus } from './types'\n"
    (out / "paymentWatcher.ts").write_text(cls_imp + sl(lines, 162, 1080), encoding="utf-8")
    (out / "simulate.ts").write_text(head + sl(lines, 1082, len(lines)), encoding="utf-8")
    (out / "index.ts").write_text(
        head
        + "export type { PaymentEvent, WatcherOptions, WatcherStatus } from './types'\n"
        + "export { PaymentWatcher } from './paymentWatcher'\n"
        + "export { simulatePayment } from './simulate'\n",
        encoding="utf-8",
    )
    src.write_text("export * from './watcher/index'\n", encoding="utf-8")


def split_export_html() -> None:
    src = ROOT / "shared/src/utils/exportTipMenuHtml.ts"
    out = ROOT / "shared/src/utils/exportTipMenuHtml"
    lines = read(src)
    out.mkdir(parents=True, exist_ok=True)
    head = sl(lines, 1, 17)
    helpers = head + sl(lines, 18, 223)
    for fn in (
        "esc",
        "formatPrice",
        "tipUnitLine",
        "linkHref",
        "patternBarsSvg",
        "patternVizHtml",
        "rowPaymentUri",
    ):
        helpers = re.sub(rf"^function {fn}\(", f"export function {fn}(", helpers, count=1)
    helpers = re.sub(
        r"^function fanTipUri\(",
        "function fanTipUri(",
        helpers,
        count=1,
    )
    helpers += sl(lines, 150, 223)
    # rebuild helpers cleanly from slice 18-223 with export resolve
    helpers = head + sl(lines, 18, 223)
    for fn in (
        "esc",
        "formatPrice",
        "tipUnitLine",
        "linkHref",
        "patternBarsSvg",
        "patternVizHtml",
    ):
        helpers = re.sub(rf"^function {fn}\(", f"export function {fn}(", helpers, count=1)
    resolve = sl(lines, 150, 223)
    helpers = head + sl(lines, 18, 149) + resolve.replace(
        "function rowPaymentUri", "export function rowPaymentUri", 1
    ).replace("export function resolveExportPaymentUri", "export function resolveExportPaymentUri", 1)
    helpers = re.sub(
        r"^export function resolveExportPaymentUri",
        "export function resolveExportPaymentUri",
        helpers,
        count=1,
    )
    if "export function resolveExportPaymentUri" not in helpers:
        helpers = helpers.replace(
            "export function resolveExportPaymentUri",
            "export function resolveExportPaymentUri",
        )
        helpers = re.sub(
            r"^export function resolveExportPaymentUri",
            "export function resolveExportPaymentUri",
            helpers,
            count=1,
        )
    (out / "helpers.ts").write_text(helpers, encoding="utf-8")

    card = (
        head
        + "import { paymentQrSvg } from '../exportQr'\n"
        + "import type { TipMenuExportRow } from '../tipMenuTypes'\n"
        + "import { esc, formatPrice, patternVizHtml, rowPaymentUri, tipUnitLine } from './helpers'\n\n"
        + sl(lines, 225, 684).replace("function cardHtml", "export function cardHtml", 1)
    )
    (out / "cardHtml.ts").write_text(card, encoding="utf-8")
    script = head + sl(lines, 690, 856).replace("function tipScript", "export function tipScript", 1)
    (out / "tipScript.ts").write_text(script, encoding="utf-8")
    build = (
        head
        + "import type { TipMenuExportInput } from '../tipMenuTypes'\n"
        + "import { cardHtml } from './cardHtml'\n"
        + "import { esc, formatPrice, linkHref, resolveExportPaymentUri, tipUnitLine } from './helpers'\n"
        + "import { tipScript } from './tipScript'\n\n"
        + sl(lines, 861, 1048)
    )
    (out / "build.ts").write_text(build, encoding="utf-8")
    (out / "names.ts").write_text(head + sl(lines, 1049, len(lines)), encoding="utf-8")
    (out / "index.ts").write_text(
        head
        + "export { resolveExportPaymentUri } from './helpers'\n"
        + "export { buildTipMenuHtml } from './build'\n"
        + "export { tipMenuDownloadName } from './names'\n",
        encoding="utf-8",
    )
    src.write_text("export * from './exportTipMenuHtml/index'\n", encoding="utf-8")


def split_export_jpg() -> None:
    src = ROOT / "src/utils/exportTipMenuJpg.ts"
    out = ROOT / "src/utils/exportTipMenuJpg"
    lines = read(src)
    out.mkdir(parents=True, exist_ok=True)
    head = sl(lines, 1, 9)
    (out / "types.ts").write_text(sl(lines, 10, 71), encoding="utf-8")
    (out / "theme.ts").write_text(head + sl(lines, 72, 138), encoding="utf-8")
    canvas = head + sl(lines, 140, len(lines))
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
        "drawTile",
    ):
        canvas = re.sub(rf"^function {fn}\(", f"export function {fn}(", canvas, count=1)
    (out / "canvas.ts").write_text(canvas, encoding="utf-8")
    export = (
        head
        + "import { paymentQrDataUrl } from '@pulsefans/domain/utils/exportQr'\n"
        + "import { resolveExportPaymentUri } from '@pulsefans/domain/utils/exportTipMenuHtml'\n"
        + "import { APP_SLUG } from '../../version'\n"
        + "import type { MenuExportOrientation, TipMenuExportInput, TipMenuExportRow, TipMenuLink } from './types'\n"
        + "import { C, FONT_DISPLAY, FONT_SANS, PRESETS, SCALE, VIZ_MAX } from './theme'\n"
        + "import {\n  drawPatternViz, drawTile, formatPrice, loadQrImage, measureHeaderH,\n  paintBackground, pickGrid, tipUnitLine, truncate, wrapLines,\n} from './canvas'\n\n"
        + "export type { MenuExportOrientation, TipMenuExportInput, TipMenuExportRow, TipMenuLink } from './types'\n\n"
        + sl(lines, 397, 931)
    )
    (out / "export.ts").write_text(export, encoding="utf-8")
    (out / "index.ts").write_text(
        head
        + "export type { MenuExportOrientation, TipMenuExportInput, TipMenuExportRow, TipMenuLink } from './types'\n"
        + "export { formatShareLinks } from './export'\n"
        + "export { exportTipMenuJpg } from './export'\n",
        encoding="utf-8",
    )
    src.write_text("export * from './exportTipMenuJpg/index'\n", encoding="utf-8")


def split_controller() -> None:
    src = ROOT / "src/device/controller.ts"
    out = ROOT / "src/device/controller"
    lines = read(src)
    out.mkdir(parents=True, exist_ok=True)
    head = sl(lines, 1, 39)
    (out / "types.ts").write_text(
        "import type { DeviceToy as SharedDeviceToy } from '@pulsefans/domain/types/device'\n\n"
        + sl(lines, 40, 75),
        encoding="utf-8",
    )
    helpers = head + sl(lines, 77, 169)
    for fn in ("lovenseToDeviceToys", "channelLabel", "driveAxisForPattern", "thickenSpecialtySegments"):
        helpers = re.sub(rf"^function {fn}\(", f"export function {fn}(", helpers, count=1)
    (out / "helpers.ts").write_text(helpers, encoding="utf-8")
    (out / "playSession.ts").write_text(
        "import type { LovenseToy } from '../lovense'\n\n" + sl(lines, 171, 179),
        encoding="utf-8",
    )

    intiface = (
        head.replace("from './", "from '../")
        + "import {\n  DeviceOutput,\n  OutputType,\n  type ButtplugClient,\n  type ButtplugClientDevice,\n} from 'buttplug'\n"
        + "import type { LovenseToy } from '../lovense'\n"
        + "import type { DeviceToy } from './types'\n\n"
        + "export type DeviceStatusPush = (message: string) => void\n\n"
        + "export function deviceHasAnyOutput(d: ButtplugClientDevice): boolean {\n"
        + sl(lines, 1416, 1428)
        + "}\n\nexport async function driveIntifaceDevice(\n"
        + sl(lines, 1433, 1542).replace("  private async driveIntifaceDevice(\n", "")
        + "}\n\nexport function refreshIntifaceStatus(\n  client: ButtplugClient | null,\n  push: DeviceStatusPush,\n  message?: string,\n): void {\n"
        + sl(lines, 1546, 1554)
        .replace("this.client", "client")
        .replace("this.push(", "push(")
        .replace("  private refreshIntiface(message?: string) {\n", "")
        + "}\n\nexport function intifaceDeviceToys(client: ButtplugClient | null): DeviceToy[] {\n"
        + sl(lines, 1558, 1622)
        .replace("  private intifaceToys(): DeviceToy[] {\n", "")
        .replace("this.client", "client")
        + "}\n"
    )
    (out / "intiface.ts").write_text(intiface, encoding="utf-8")

    class_head = head.replace("from './", "from '../") + (
        "import {\n  channelLabel,\n  driveAxisForPattern,\n  lovenseToDeviceToys,\n  thickenSpecialtySegments,\n} from './helpers'\n"
        "import {\n  deviceHasAnyOutput,\n  driveIntifaceDevice,\n  intifaceDeviceToys,\n  refreshIntifaceStatus,\n} from './intiface'\n"
        "import type { PlaySession } from './playSession'\n"
        "import type { DeviceBackend, DeviceStatus, DeviceToy } from './types'\n"
        "import { isBluetoothBackend, isLovenseBridgeBackend } from './types'\n\n"
        "export type { DeviceBackend, DeviceStatus, DeviceToy } from './types'\n"
        "export { isBluetoothBackend, isLovenseBridgeBackend } from './types'\n\n"
    )
    body = sl(lines, 182, 1414) + sl(lines, 1625, len(lines))
    body = body.replace("this.intifaceToys()", "intifaceDeviceToys(this.client)")
    body = body.replace(
        "this.refreshIntiface(",
        "refreshIntifaceStatus(this.client, (m) => this.push(m), ",
    )
    body = body.replace("await this.driveIntifaceDevice(", "await driveIntifaceDevice(")
    body = body.replace("this.deviceHasAnyOutput(", "deviceHasAnyOutput(")
    (out / "deviceController.ts").write_text(class_head + body, encoding="utf-8")
    src.write_text(
        "export {\n  DeviceBackend,\n  DeviceStatus,\n  DeviceToy,\n  isBluetoothBackend,\n  isLovenseBridgeBackend,\n} from './controller/types'\n"
        "export { DeviceController } from './controller/deviceController'\n",
        encoding="utf-8",
    )


def split_mount() -> None:
    src = ROOT / "src/overlay/operatorPanel/mount.ts"
    out = ROOT / "src/overlay/operatorPanel/mount"
    lines = read(src)
    out.mkdir(parents=True, exist_ok=True)
    imp = sl(lines, 1, 63)
    wire = sl(lines, 763, 1126)
    core = (
        imp
        + "import { wireStreamTipAlertDom } from './wireDom'\n"
        + "import type { StreamTipAlertApi, StreamTipAlertHost } from '../types'\n\n"
        + sl(lines, 83, 87)
        + sl(lines, 88, 762)
        + "  wireStreamTipAlertDom({\n    host, $, paint, readStyle, saveStyle, syncQr, readQr,\n"
        + "    readMenuStyle, saveMenuStyle, syncHub, notify, refreshStatus, syncQrFromForm,\n"
        + "    pushQrToHub, openSlideEditor, closeSlideEditor, saveSlideHtmlFromEditor,\n"
        + "    resetSlideHtml, selectLookMode, openBrandingModal, closeBrandingModal,\n"
        + "    flashLookPreviews, publishOperatorTest, currentMode, saveStyle, readStyle,\n  })\n\n"
        + sl(lines, 1123, len(lines))
    )
    # wireDom uses closures — keep wire inline in index; only move constants
    const_block = sl(lines, 64, 87)
    (out / "constants.ts").write_text(
        imp.replace("from './pageHtml'", "from '../pageHtml'")
        + const_block.replace("type LookMode", "export type LookMode"),
        encoding="utf-8",
    )
    # Simpler peel: mount/index = full file, mount/domHandlers.ts = wire block as imported chunk with explicit deps type
    (out / "index.ts").write_text(imp + sl(lines, 64, len(lines)), encoding="utf-8")
    src.write_text("export { mountStreamTipAlert } from './mount/index'\n", encoding="utf-8")


def split_pools() -> None:
    src = ROOT / "src/app/poolsUi.ts"
    out = ROOT / "src/app/poolsUi"
    out.mkdir(parents=True, exist_ok=True)
    lines = read(src)
    (out / "types.ts").write_text(sl(lines, 1, 59), encoding="utf-8")
    (out / "create.ts").write_text(
        sl(lines, 1, 35)
        + "export type { PoolToyOption, PoolPatternOption, PoolsUiContext } from './types'\n\n"
        + sl(lines, 60, len(lines)),
        encoding="utf-8",
    )
    src.write_text(
        "export type { PoolToyOption, PoolPatternOption, PoolsUiContext } from './poolsUi/types'\n"
        "export { createPoolsUi } from './poolsUi/create'\n",
        encoding="utf-8",
    )


def main() -> None:
    split_templates()
    split_layout()
    split_qr_page()
    split_watcher()
    split_export_html()
    split_export_jpg()
    split_controller()
    split_mount()
    split_pools()
    targets = [
        ROOT / "src/overlay/templates",
        ROOT / "src/ui/layout",
        ROOT / "src/overlay/qrPage",
        ROOT / "shared/src/chain/watcher",
        ROOT / "shared/src/utils/exportTipMenuHtml",
        ROOT / "src/utils/exportTipMenuJpg",
        ROOT / "src/device/controller",
        ROOT / "src/overlay/operatorPanel/mount",
        ROOT / "src/app/poolsUi",
        ROOT / "shared/src/utils/pricing",
    ]
    for d in targets:
        if not d.exists():
            continue
        for p in sorted(d.glob("**/*.ts")):
            n = len(p.read_text(encoding="utf-8").splitlines())
            if n > 1000:
                print("OVER", p.relative_to(ROOT), n)


if __name__ == "__main__":
    main()