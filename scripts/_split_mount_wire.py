#!/usr/bin/env python3
from __future__ import annotations

import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT / "src/overlay/operatorPanel/mount/index.ts"


def main() -> None:
    lines = SRC.read_text(encoding="utf-8-sig").splitlines(keepends=True)
    wire_start = next(
        i
        for i, ln in enumerate(lines)
        if i + 1 < len(lines)
        and ln.strip() == "document"
        and ".getElementById('btn-obs-branding')" in lines[i + 1]
    )
    wire_end = next(
        i for i, ln in enumerate(lines) if ln.strip().startswith("const poll = window.setInterval")
    )
    before = "".join(lines[:wire_start])
    wire = "".join(lines[wire_start:wire_end])
    after = "".join(lines[wire_end:])

    before = before.replace("from './pageHtml'", "from '../pageHtml'")
    before = before.replace("from './types'", "from '../types'")
    if "wireStreamTipAlertDom" not in before:
        before = before.replace(
            "import { FORM_IDS, type LookMode } from './constants'\n",
            "import { FORM_IDS, type LookMode } from './constants'\nimport { wireStreamTipAlertDom } from './wireDom'\n",
        )

    wire_src = (
        "import type { OverlayMenuStyle, OverlayStyle } from '../menuStyle'\n"
        "import type { OverlayQr } from '../qrState'\n"
        "import type { OverlayTipPayload } from '../publish'\n"
        "import { pulsePackStreamQrItems } from '../pulseBundle'\n"
        "import { onBackdropDismiss } from '../../utils/backdropDismiss'\n"
        "import { FORM_IDS } from './constants'\n"
        "import type { LookMode } from './constants'\n"
        "import type { StreamTipAlertHost } from '../types'\n\n"
        "export type WireDomCtx = {\n"
        "  $: StreamTipAlertHost['el']\n"
        "  paint: () => void\n"
        "  readStyle: () => OverlayStyle\n"
        "  saveStyle: () => void | Promise<void>\n"
        "  syncQr: () => void\n"
        "  readQr: () => OverlayQr\n"
        "  readMenuStyle: () => OverlayMenuStyle\n"
        "  saveMenuStyle: () => void | Promise<void>\n"
        "  syncHub: () => void\n"
        "  notify: (p: OverlayTipPayload) => void\n"
        "  refreshStatus: () => void | Promise<void>\n"
        "  syncQrFromForm: () => void\n"
        "  pushQrToHub: () => void | Promise<void>\n"
        "  openSlideEditor: (key: string) => void\n"
        "  closeSlideEditor: () => void\n"
        "  saveSlideHtmlFromEditor: () => void | Promise<void>\n"
        "  resetSlideHtml: () => void | Promise<void>\n"
        "  selectLookMode: (mode: LookMode) => void\n"
        "  openBrandingModal: () => void\n"
        "  closeBrandingModal: () => void\n"
        "  flashLookPreviews: () => void\n"
        "  publishOperatorTest: () => void | Promise<void>\n"
        "  currentMode: () => LookMode\n"
        "}\n\n"
        "export function wireStreamTipAlertDom(deps: WireDomCtx): void {\n"
        "  const {\n"
        "    $, paint, readStyle, saveStyle, syncQr, readQr, readMenuStyle,\n"
        "    saveMenuStyle, syncHub, notify, refreshStatus, syncQrFromForm,\n"
        "    pushQrToHub, openSlideEditor, closeSlideEditor, saveSlideHtmlFromEditor,\n"
        "    resetSlideHtml, selectLookMode, openBrandingModal, closeBrandingModal,\n"
        "    flashLookPreviews, publishOperatorTest, currentMode,\n"
        "  } = deps\n\n"
        + wire
        + "}\n"
    )

    (ROOT / "src/overlay/operatorPanel/mount/wireDom.ts").write_text(
        wire_src, encoding="utf-8"
    )

    insert = (
        "  wireStreamTipAlertDom({\n"
        "    $, paint, readStyle, saveStyle, syncQr, readQr, readMenuStyle,\n"
        "    saveMenuStyle, syncHub, notify, refreshStatus, syncQrFromForm,\n"
        "    pushQrToHub, openSlideEditor, closeSlideEditor, saveSlideHtmlFromEditor,\n"
        "    resetSlideHtml, selectLookMode, openBrandingModal, closeBrandingModal,\n"
        "    flashLookPreviews, publishOperatorTest, currentMode,\n"
        "  })\n\n"
    )
    SRC.write_text(before + insert + after, encoding="utf-8")
    n = len(SRC.read_text(encoding="utf-8").splitlines())
    print("mount/index lines", n)


if __name__ == "__main__":
    main()