#!/usr/bin/env python3
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT / "src/overlay/qrPageHtml.ts"
OUT = ROOT / "src/overlay/qrPage"


def sl(lines: list[str], a: int, b: int) -> str:
    return "".join(lines[a - 1 : b])


def main() -> None:
    lines = SRC.read_text(encoding="utf-8-sig").splitlines(keepends=True)
    OUT.mkdir(parents=True, exist_ok=True)
    imp = sl(lines, 1, 3)
    (OUT / "pageStyle.ts").write_text(
        imp + "export function overlayQrPageStyle(): string {\n  return `\n" + sl(lines, 13, 631) + "  `\n}\n",
        encoding="utf-8",
    )
    (OUT / "pageBody.ts").write_text(
        imp + "export function overlayQrPageBody(): string {\n  return `\n" + sl(lines, 633, 641) + "  `\n}\n",
        encoding="utf-8",
    )
    script = sl(lines, 642, 1221)
    (OUT / "pageScript.ts").write_text(
        imp
        + "export function overlayQrPageScript(brandFallback: string): string {\n  return `\n"
        + script.replace("${APP_NAME}", "${brandFallback}")
        + "  `\n}\n",
        encoding="utf-8",
    )
    (OUT / "index.ts").write_text(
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
    SRC.write_text("export { overlayQrPageHtml } from './qrPage/index'\n", encoding="utf-8")
    for p in sorted(OUT.glob("*.ts")):
        print(p.name, len(p.read_text(encoding="utf-8").splitlines()))


if __name__ == "__main__":
    main()