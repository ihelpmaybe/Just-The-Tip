#!/usr/bin/env python3
from __future__ import annotations

from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT / "src/app/poolsUi/create.ts"


def main() -> None:
    lines = SRC.read_text(encoding="utf-8-sig").splitlines(keepends=True)
    imp_end = next(i for i, ln in enumerate(lines) if "export function createPoolsUi" in ln)
    bridge_at = next(i for i, ln in enumerate(lines) if ln.strip() == "function updateBridge(index: number, patch: Partial<WatchedBridge>) {")
    imports = "".join(lines[:imp_end])
    pool_inner = "".join(lines[imp_end + 1 : bridge_at])
    bridge_inner = "".join(lines[bridge_at:])

    pool_file = (
        imports
        + "import type { PoolsUiContext } from './types'\n\n"
        + "export function createPoolPanels(ctx: PoolsUiContext) {\n"
        + pool_inner
        + "\n  return {\n"
        + "    paintPoolPanel,\n"
        + "    restartWhenWatching,\n"
        + "    updatePool,\n"
        + "    patchRule,\n"
        + "  }\n"
        + "}\n"
    )
    (ROOT / "src/app/poolsUi/poolPanels.ts").write_text(pool_file, encoding="utf-8")

    create_file = (
        imports
        + "import type { PoolsUiContext } from './types'\n"
        + "import { createPoolPanels } from './poolPanels'\n\n"
        + "export function createPoolsUi(ctx: PoolsUiContext) {\n"
        + "  const { paintPoolPanel, restartWhenWatching, updatePool, patchRule } =\n"
        + "    createPoolPanels(ctx)\n\n"
        + bridge_inner
        + "}\n"
    )
    SRC.write_text(create_file, encoding="utf-8")
    print(
        "poolPanels",
        len(pool_file.splitlines()),
        "create",
        len(create_file.splitlines()),
    )


if __name__ == "__main__":
    main()