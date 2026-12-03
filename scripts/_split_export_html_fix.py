#!/usr/bin/env python3
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT / "shared/src/utils/exportTipMenuHtml.ts"
OUT = ROOT / "shared/src/utils/exportTipMenuHtml"


def sl(lines: list[str], a: int, b: int) -> str:
    return "".join(lines[a - 1 : b])


def main() -> None:
    lines = SRC.read_text(encoding="utf-8-sig").splitlines(keepends=True)
    OUT.mkdir(parents=True, exist_ok=True)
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
        r"^export function resolveExportPaymentUri",
        "export function resolveExportPaymentUri",
        helpers,
        count=1,
    )
    (OUT / "helpers.ts").write_text(helpers, encoding="utf-8")
    card = (
        head
        + "import { paymentQrSvg } from '../exportQr'\n"
        + "import type { TipMenuExportRow } from '../tipMenuTypes'\n"
        + "import { esc, formatPrice, patternVizHtml, rowPaymentUri, tipUnitLine } from './helpers'\n\n"
        + sl(lines, 225, 684).replace("function cardHtml", "export function cardHtml", 1)
    )
    (OUT / "cardHtml.ts").write_text(card, encoding="utf-8")
    (OUT / "tipScript.ts").write_text(
        head + sl(lines, 690, 856).replace("function tipScript", "export function tipScript", 1),
        encoding="utf-8",
    )
    (OUT / "build.ts").write_text(
        head
        + "import type { TipMenuExportInput } from '../tipMenuTypes'\n"
        + "import { cardHtml } from './cardHtml'\n"
        + "import { esc, formatPrice, linkHref, resolveExportPaymentUri, tipUnitLine } from './helpers'\n"
        + "import { tipScript } from './tipScript'\n\n"
        + sl(lines, 861, 1048),
        encoding="utf-8",
    )
    (OUT / "names.ts").write_text(head + sl(lines, 1049, len(lines)), encoding="utf-8")
    (OUT / "index.ts").write_text(
        "export { resolveExportPaymentUri } from './helpers'\n"
        "export { buildTipMenuHtml } from './build'\n"
        "export { tipMenuDownloadName } from './names'\n",
        encoding="utf-8",
    )
    SRC.write_text("export * from './exportTipMenuHtml/index'\n", encoding="utf-8")
    for p in sorted(OUT.glob("*.ts")):
        print(p.name, len(p.read_text(encoding="utf-8").splitlines()))


if __name__ == "__main__":
    main()