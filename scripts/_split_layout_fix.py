#!/usr/bin/env python3
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT / "src/ui/layout.ts"
OUT = ROOT / "src/ui/layout"


def sl(lines: list[str], a: int, b: int) -> str:
    return "".join(lines[a - 1 : b])


def main() -> None:
    lines = SRC.read_text(encoding="utf-8-sig").splitlines(keepends=True)
    OUT.mkdir(parents=True, exist_ok=True)
    imp = sl(lines, 1, 5)
    parts = [
        ("chrome", 8, 131),
        ("pageMain", 132, 341),
        ("pageLive", 342, 559),
        ("pageSettings", 560, 668),
        ("pageMenu", 669, 976),
        ("drawer", 977, 1034),
    ]
    for name, a, b in parts:
        (OUT / f"{name}.ts").write_text(
            imp + f"export function {name}Html(): string {{\n  return `\n" + sl(lines, a, b) + "  `\n}\n",
            encoding="utf-8",
        )
    (OUT / "index.ts").write_text(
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
        + "}\n",
        encoding="utf-8",
    )
    SRC.write_text("export { appShellHtml } from './layout/index'\n", encoding="utf-8")
    for p in sorted(OUT.glob("*.ts")):
        print(p.name, len(p.read_text(encoding="utf-8").splitlines()))


if __name__ == "__main__":
    main()