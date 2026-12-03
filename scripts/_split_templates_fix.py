#!/usr/bin/env python3
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT / "src/overlay/templates.ts"
OUT = ROOT / "src/overlay/templates"


def sl(lines: list[str], a: int, b: int) -> str:
    return "".join(lines[a - 1 : b])


def main() -> None:
    lines = SRC.read_text(encoding="utf-8-sig").splitlines(keepends=True)
    OUT.mkdir(parents=True, exist_ok=True)
    head = sl(lines, 1, 15).replace("from './style'", "from '../style'")
    shell = head + "export const TEMPLATE_SHELL = " + sl(lines, 17, 24).split("=", 1)[1]
    (OUT / "shell.ts").write_text(shell, encoding="utf-8")
    meta = head + "import { TEMPLATE_SHELL } from './shell'\nconst SHELL = TEMPLATE_SHELL\n\n"
    (OUT / "packsA.ts").write_text(
        meta + "export const OVERLAY_TEMPLATES_A: OverlayTemplate[] = [\n" + sl(lines, 27, 534),
        encoding="utf-8",
    )
    (OUT / "packsB.ts").write_text(
        meta + "export const OVERLAY_TEMPLATES_B: OverlayTemplate[] = [\n" + sl(lines, 535, 1110),
        encoding="utf-8",
    )
    idx = (
        meta
        + "import { OVERLAY_TEMPLATES_A } from './packsA'\n"
        + "import { OVERLAY_TEMPLATES_B } from './packsB'\n\n"
        + "export const OVERLAY_TEMPLATES: OverlayTemplate[] = [\n"
        + "  ...OVERLAY_TEMPLATES_A,\n"
        + "  ...OVERLAY_TEMPLATES_B,\n"
        + "]\n\n"
        + sl(lines, 1112, 1118)
    )
    (OUT / "index.ts").write_text(idx, encoding="utf-8")
    SRC.write_text(
        "export type { OverlayTemplate } from './templates/index'\n"
        "export {\n"
        "  OVERLAY_TEMPLATES,\n"
        "  getOverlayTemplate,\n"
        "  SAMPLE_CUSTOM_HTML,\n"
        "  SAMPLE_CUSTOM_CSS,\n"
        "} from './templates/index'\n",
        encoding="utf-8",
    )
    for p in sorted(OUT.glob("*.ts")):
        print(p.name, len(p.read_text(encoding="utf-8").splitlines()))


if __name__ == "__main__":
    main()