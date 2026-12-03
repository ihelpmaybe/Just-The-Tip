#!/usr/bin/env python3
"""Split src/overlay/operatorPanel.ts into overlay/operatorPanel/*."""
from __future__ import annotations

import re
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT / "src/overlay/operatorPanel.ts"
OUT = ROOT / "src/overlay/operatorPanel"

OVERLAY_SIBLINGS = (
    "style",
    "templates",
    "publish",
    "menuStyle",
    "stage",
    "menuPreview",
    "qrState",
    "qrPublish",
    "pulseBundle",
    "tipAlertPreview",
)


def slice_lines(lines: list[str], start: int, end: int) -> str:
    return "".join(lines[start - 1 : end])


def fix_overlay_imports(text: str) -> str:
    for name in OVERLAY_SIBLINGS:
        text = text.replace(f"from './{name}'", f"from '../{name}'")
    text = text.replace("from '../utils/", "from '../../utils/")
    text = text.replace("import './operatorPanel.css'", "import '../operatorPanel.css'")
    return text


def main() -> None:
    text = subprocess.check_output(
        ["git", "show", "HEAD:src/overlay/operatorPanel.ts"],
        cwd=ROOT,
        text=True,
        encoding="utf-8",
    )
    lines = text.splitlines(keepends=True)
    OUT.mkdir(parents=True, exist_ok=True)

    types_src = slice_lines(lines, 67, 98)
    types_src = re.sub(
        r"import\('\./qrState'\)",
        "import('../qrState')",
        types_src,
    )
    types_file = (
        slice_lines(lines, 1, 3)
        + "import type { OverlayStyle } from '../style'\n"
        + "import type { OverlayMenuStyle } from '../menuStyle'\n"
        + "import type { OverlayQr } from '../qrState'\n"
        + "import type { OverlayTipPayload } from '../publish'\n\n"
        + types_src
    )
    (OUT / "types.ts").write_text(types_file, encoding="utf-8")

    mount_imports = fix_overlay_imports(slice_lines(lines, 4, 65))
    html_imports = (
        "import { OVERLAY_TEMPLATES, type OverlayTemplate } from '../templates'\n"
        "import { OVERLAY_MENU_LAYOUTS } from '../menuStyle'\n"
        "import { BRAND_KIT_LINKS, pulsePackStreamQrItems } from '../pulseBundle'\n"
    )

    html_body = slice_lines(lines, 100, 701)
    if "export function findTemplateByContent" not in html_body:
        html_body = html_body.replace(
            "function findTemplateByContent(",
            "export function findTemplateByContent(",
            1,
        )
    (OUT / "pageHtml.ts").write_text(
        fix_overlay_imports(html_imports) + html_body,
        encoding="utf-8",
    )

    mount_body = slice_lines(lines, 702, 1782)
    mount_file = (
        fix_overlay_imports(mount_imports)
        + "import type { StreamTipAlertApi, StreamTipAlertHost } from './types'\n"
        + "import { findTemplateByContent } from './pageHtml'\n"
        + mount_body
    )
    (OUT / "mount.ts").write_text(mount_file, encoding="utf-8")

    barrel = (
        slice_lines(lines, 1, 3)
        + "export type { StreamTipAlertApi, StreamTipAlertHost } from './operatorPanel/types'\n"
        + "export { streamTipAlertPageHtml } from './operatorPanel/pageHtml'\n"
        + "export { mountStreamTipAlert } from './operatorPanel/mount'\n"
        + "import './operatorPanel.css'\n"
    )
    SRC.write_text(barrel, encoding="utf-8")

    for p in sorted(OUT.glob("*.ts")):
        print(p.name, len(p.read_text(encoding="utf-8").splitlines()))


if __name__ == "__main__":
    main()