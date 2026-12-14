#!/usr/bin/env python3
from __future__ import annotations

from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT / "src/app/poolsUi/create.ts"


def main() -> None:
    lines = SRC.read_text(encoding="utf-8-sig").splitlines(keepends=True)
    fn_open = next(i for i, ln in enumerate(lines) if "export function createPoolsUi" in ln)
    start = next(i for i, ln in enumerate(lines) if ln.strip().startswith("function alertSummary("))
    end = next(i for i, ln in enumerate(lines) if ln.strip().startswith("function paintPoolPanel("))
    imp = "".join(lines[:fn_open + 1])
    block = "".join(lines[start:end])
    state = "".join(lines[fn_open + 1 : start])
    tail = "".join(lines[end:])

    editor = (
        "".join(lines[:start])
        .replace("export function createPoolsUi(ctx: PoolsUiContext) {\n\n", "")
        + block.replace("function alertSummary", "export function alertSummary")
        .replace("function paintRuleEditor", "export function paintRuleEditor")
        .replace("function patchRule", "export function patchRule")
    )
    # editor imports: reuse imp lines before createPoolsUi
    head = "".join(lines[:fn_open])
    editor_file = (
        head
        + "import type { PoolsUiContext } from './types'\n\n"
        + block.replace("function alertSummary", "export function alertSummary")
        .replace("function paintRuleEditor", "export function paintRuleEditor")
        .replace("function patchRule", "export function patchRule")
    )

    (ROOT / "src/app/poolsUi/poolRuleEditor.ts").write_text(editor_file, encoding="utf-8")

    create = (
        head
        + "import type { PoolsUiContext } from './types'\n"
        + "import { alertSummary, paintRuleEditor, patchRule } from './poolRuleEditor'\n\n"
        + "export function createPoolsUi(ctx: PoolsUiContext) {\n"
        + state
        + tail
    )
    SRC.write_text(create, encoding="utf-8")
    print("create", len(create.splitlines()), "editor", len(editor_file.splitlines()))


if __name__ == "__main__":
    main()