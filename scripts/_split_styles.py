"""Split src/style.css into styles/*.css on top-level rule boundaries (~1100 lines each).

Cut points (1-based, inclusive end) were chosen by scanning brace depth === 0
after closing `}` so no chunk starts mid-rule. Re-run only on the monolith; abort
if style.css is already an @import aggregator.

Chunks:
  base.css      L1–1104    showcase, tokens, early shell (~1104 lines)
  chrome.css    L1105–2204 menus, settings blocks, header chrome
  panels.css    L2205–3305 wizard / strength / overlay panels
  devices.css   L3306–4405 device coop, toy grid, connect UI
  utilities.css L4406–5390 buttons, responsive, misc tail
"""
from __future__ import annotations

from pathlib import Path

root = Path(__file__).resolve().parents[1] / "src"
src = root / "style.css"
text = src.read_text(encoding="utf-8")
if text.lstrip().startswith("@import"):
    raise SystemExit("style.css is already an aggregator; restore monolith first")

lines = text.splitlines(keepends=True)
cuts: list[tuple[str, int, int]] = [
    ("styles/base.css", 1, 1104),
    ("styles/chrome.css", 1105, 2204),
    ("styles/panels.css", 2205, 3305),
    ("styles/devices.css", 3306, 4405),
    ("styles/utilities.css", 4406, len(lines)),
]

(styles_dir := root / "styles").mkdir(exist_ok=True)
for name, a, b in cuts:
    chunk = "".join(lines[a - 1 : b])
    first = next((ln for ln in chunk.splitlines() if ln.strip()), "")
    if first.startswith((" ", "\t")) and not first.lstrip().startswith(("/*", "*")):
        raise SystemExit(f"{name}: cut starts mid-rule: {first!r}")
    out = root / name
    out.write_text(f"/* from style.css L{a}-{b} */\n" + chunk, encoding="utf-8")
    print(name, "lines", len(chunk.splitlines()), "starts", first[:72])

agg = "\n".join(
    [
        "/* Aggregator — imports preserve single entry via main.ts */",
        '@import url("./styles/base.css");',
        '@import url("./styles/chrome.css");',
        '@import url("./styles/panels.css");',
        '@import url("./styles/devices.css");',
        '@import url("./styles/utilities.css");',
        "",
    ]
)
src.write_text(agg, encoding="utf-8")
print("aggregator ok", len(lines), "total source lines")