#!/usr/bin/env python3
from __future__ import annotations

from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT / "src/overlay/operatorPanel/mount/index.ts"


def main() -> None:
    lines = SRC.read_text(encoding="utf-8-sig").splitlines(keepends=True)
    start = next(
        i for i, ln in enumerate(lines) if "btn-obs-test" in ln and "addEventListener" in ln
    )
    end = next(i for i, ln in enumerate(lines) if ln.strip().startswith("const poll = window.setInterval"))
    head = "".join(lines[:start])
    dom = "".join(lines[start:end])
    tail = "".join(lines[end:])

    dom_src = (
        "import {\n"
        "  openOverlayPreview,\n"
        "  overlayBrowserUrl,\n"
        "  overlayMenuBrowserUrl,\n"
        "  overlayMenuPreviewUrl,\n"
        "  overlayPreviewUrl,\n"
        "  publishOverlayTipDetailed,\n"
        "  type OverlayTipPayload,\n"
        "} from '../../publish'\n"
        "import { copyTextToClipboard } from '../../../utils/clipboard'\n"
        "import { pulsePackStreamQrItems } from '../../pulseBundle'\n"
        "import { onBackdropDismiss } from '../../../utils/backdropDismiss'\n"
        "import { FORM_IDS } from './constants'\n"
        "import type { LookMode } from './constants'\n"
        "import type { StreamTipAlertHost } from '../types'\n\n"
        "export type MountDomDeps = {\n"
        "  $: StreamTipAlertHost['el']\n"
        "  host: StreamTipAlertHost\n"
        "  lookPreview: import('../../tipAlertPreview').LookPreviewHandle | null\n"
        "  boardPreview: import('../../tipAlertPreview').LookPreviewHandle | null\n"
        "  paint: () => void\n"
        "  readStyle: () => import('../../style').OverlayStyle\n"
        "  saveStyle: () => void | Promise<boolean>\n"
        "  syncQr: () => void\n"
        "  readQr: () => import('../../qrState').OverlayQr\n"
        "  readMenuStyle: () => import('../../menuStyle').OverlayMenuStyle\n"
        "  saveMenuStyle: () => void | Promise<boolean>\n"
        "  syncHub: () => void\n"
        "  notify: (p: OverlayTipPayload) => void\n"
        "  refreshStatus: () => void | Promise<unknown>\n"
        "  syncQrFromForm: () => void\n"
        "  pushQrToHub: () => void | Promise<boolean>\n"
        "  openSlideEditor: (key: string) => void\n"
        "  closeSlideEditor: () => void\n"
        "  saveSlideHtmlFromEditor: () => void | Promise<unknown>\n"
        "  resetSlideHtml: () => void | Promise<unknown>\n"
        "  selectLookMode: (mode: LookMode) => void\n"
        "  openBrandingModal: () => void\n"
        "  closeBrandingModal: () => void\n"
        "  flashLookPreviews: (parts: {\n"
        "    title: string\n"
        "    subtitle?: string\n"
        "    eyebrow: string\n"
        "    amount: number\n"
        "    symbol: string\n"
        "    source: string\n"
        "  }) => void\n"
        "  publishOperatorTest: (\n"
        "    tip: OverlayTipPayload,\n"
        "    opts: { eyebrow: string },\n"
        "  ) => Promise<unknown>\n"
        "  currentMode: () => LookMode\n"
        "  onTemplateChange: () => void\n"
        "  setModeUi: (mode: LookMode) => void\n"
        "}\n\n"
        "export function wireMountDom(deps: MountDomDeps): void {\n"
        "  const {\n"
        "    $, host, lookPreview, boardPreview, paint, readStyle, saveStyle, syncQr, readQr,\n"
        "    readMenuStyle, saveMenuStyle, syncHub, notify, refreshStatus, syncQrFromForm,\n"
        "    pushQrToHub, openSlideEditor, closeSlideEditor, saveSlideHtmlFromEditor,\n"
        "    resetSlideHtml, selectLookMode, openBrandingModal, closeBrandingModal,\n"
        "    flashLookPreviews, publishOperatorTest, currentMode, onTemplateChange, setModeUi,\n"
        "    brandingStatus,\n"
        "  } = deps\n\n"
        + dom
        + "}\n"
    )
    (ROOT / "src/overlay/operatorPanel/mount/wireDom.ts").write_text(dom_src, encoding="utf-8")

    if "wireMountDom" not in head:
        head = head.replace(
            "import { FORM_IDS, type LookMode } from './constants'\n",
            "import { FORM_IDS, type LookMode } from './constants'\nimport { wireMountDom } from './wireDom'\n",
        )

    insert = (
        "  wireMountDom({\n"
        "    $, host, lookPreview, boardPreview, paint, readStyle, saveStyle, syncQr, readQr,\n"
        "    readMenuStyle, saveMenuStyle, syncHub, notify, refreshStatus, syncQrFromForm,\n"
        "    pushQrToHub, openSlideEditor, closeSlideEditor, saveSlideHtmlFromEditor,\n"
        "    resetSlideHtml, selectLookMode, openBrandingModal, closeBrandingModal,\n"
        "    flashLookPreviews, publishOperatorTest, currentMode, onTemplateChange, setModeUi,\n"
        "    brandingStatus,\n"
        "  })\n\n"
    )
    SRC.write_text(head + insert + tail, encoding="utf-8")
    print("index", len((head + insert + tail).splitlines()))


if __name__ == "__main__":
    main()