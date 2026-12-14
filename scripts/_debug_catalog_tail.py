from pathlib import Path
import re
PAT = Path(__file__).resolve().parents[1] / "shared/src/utils/patterns"
src = (PAT / "catalogCore.ts").read_text(encoding="utf-8")
m = re.search(r"export const CATALOG_PATTERNS: PatternDef\[\] = (\[[\s\S]*\])\s*$", src)
raw = m.group(1)
print("len", len(raw))
print("tail:", repr(raw[-80:]))
print("around 12480:", repr(raw[12450:12520]))
# find last ] that closes the array — greedy match may include too much
# Find matching bracket from start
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
print("first-close end", end, "raw len", len(raw))
print("after close", repr(raw[end:end+40] if end is not None else None))
