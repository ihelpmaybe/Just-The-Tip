"""Split catalogCore.ts by tag. Run from Just-The-Tip root."""
from __future__ import annotations

import json
import re
from collections import defaultdict
from pathlib import Path

PAT = Path(__file__).resolve().parents[1] / "shared/src/utils/patterns"
src = (PAT / "catalogCore.ts").read_text(encoding="utf-8")
m = re.search(r"export const CATALOG_PATTERNS: PatternDef\[\] = (\[[\s\S]*)", src)
if not m:
    raise SystemExit("CATALOG_PATTERNS array not found")
raw = m.group(1)
depth = 0
end = None
for i, ch in enumerate(raw):
    if ch == "[":
        depth += 1
    elif ch == "]":
        depth -= 1
        if depth == 0:
            end = i
            break
if end is None:
    raise SystemExit("unbalanced array")
cleaned = re.sub(r",(\s*[}\]])", r"\1", raw[: end + 1])
arr = json.loads(cleaned)
by: dict[str, list] = defaultdict(list)
for row in arr:
    by[str(row.get("tag") or "misc")].append(row)

exports: list[tuple[str, str]] = []
for tag, rows in sorted(by.items()):
    safe = re.sub(r"[^a-z0-9]+", "_", tag.lower()).strip("_") or "misc"
    const = f"CATALOG_{safe.upper()}_PATTERNS"
    path = PAT / f"catalogCore_{safe}.ts"
    path.write_text(
        "/** Auto-split from catalogCore — vibration pattern rows. */\n\n"
        "import type { PatternDef } from './patternTypes'\n\n"
        f"export const {const}: PatternDef[] = "
        + json.dumps(rows, indent=2)
        + "\n",
        encoding="utf-8",
    )
    exports.append((const, safe))

lines = [
    "/**",
    " * Vibration patterns from chain-haptic/src/menu.mjs (MENU).",
    " * Strength steps 0–8. Regenerated: scripts/import-chain-haptic-patterns.mjs",
    " * Split by tag for maintainability (god peel).",
    " */",
    "",
    "import type { PatternDef } from './patternTypes'",
]
for const, safe in exports:
    lines.append(f"import {{ {const} }} from './catalogCore_{safe}'")
lines.append("")
for const, safe in exports:
    lines.append(f"export {{ {const} }} from './catalogCore_{safe}'")
lines.append("")
lines.append("export const CATALOG_PATTERNS: PatternDef[] = [")
for const, _ in exports:
    lines.append(f"  ...{const},")
lines.append("]")
lines.append("")
(PAT / "catalogCore.ts").write_text("\n".join(lines), encoding="utf-8")
print(f"peeled {len(exports)} tag files, {len(arr)} patterns")
for const, safe in exports:
    count = sum(
        len(rows)
        for tag, rows in by.items()
        if (re.sub(r"[^a-z0-9]+", "_", tag.lower()).strip("_") or "misc") == safe
    )
    print(f"  {safe}: {count} -> {const}")
