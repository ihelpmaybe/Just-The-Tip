#!/usr/bin/env python3
from __future__ import annotations

from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT / "src/app/poolsUi/create.ts"
OUT = ROOT / "src/app/poolsUi/bridgeLogUi.ts"


def main() -> None:
    lines = SRC.read_text(encoding="utf-8-sig").splitlines(keepends=True)
    fn = next(i for i, ln in enumerate(lines) if "export function createPoolsUi" in ln)
    bridge_at = next(
        i for i, ln in enumerate(lines) if ln.strip().startswith("function updateBridge(")
    )
    head = "".join(lines[: fn + 1])
    core = "".join(lines[fn + 1 : bridge_at])
    bridge = "".join(lines[bridge_at:])
    imports = "".join(lines[:fn])

    repls = [
        ("editingAddress", "ui.state.editingAddress"),
        ("editingBridgeId", "ui.state.editingBridgeId"),
        ("editingLogId", "ui.state.editingLogId"),
        ("suggestNote", "ui.state.suggestNote"),
        ("suggestBusy", "ui.state.suggestBusy"),
        ("paintPoolPanel", "ui.paintPoolPanel"),
        ("restartWhenWatching", "ui.restartWhenWatching"),
        ("updatePool", "ui.updatePool"),
        ("patchRule", "ui.patchRule"),
        ("paintExtraRules", "ui.paintExtraRules"),
        ("extraAlertSummary", "ui.extraAlertSummary"),
    ]
    bridge_src = bridge
    for old, new in repls:
        bridge_src = bridge_src.replace(old, new)

    out = (
        imports
        + "import type { PoolsUiContext } from './types'\n\n"
        + "export type PoolUiState = {\n"
        + "  editingAddress: string | null\n"
        + "  editingBridgeId: string | null\n"
        + "  editingLogId: string | null\n"
        + "  suggestNote: Map<string, string>\n"
        + "  suggestBusy: Set<string>\n"
        + "}\n\n"
        + "export type PoolUiHooks = {\n"
        + "  ctx: PoolsUiContext\n"
        + "  state: PoolUiState\n"
        + "  paintPoolPanel: () => void\n"
        + "  restartWhenWatching: () => void\n"
        + "  updatePool: (index: number, patch: Partial<import('../../chain/pools').WatchedPool>) => void\n"
        + "  patchRule: (\n"
        + "    poolIndex: number,\n"
        + "    ruleIndex: number,\n"
        + "    patch: Partial<import('../../chain/pools').PoolBuzzRule>,\n"
        + "  ) => void\n"
        + "  paintExtraRules: (\n"
        + "    rules: import('../../chain/pools').PoolBuzzRule[],\n"
        + "    floor: number,\n"
        + "    onChange: (rules: import('../../chain/pools').PoolBuzzRule[]) => void,\n"
        + "    opts?: { label?: string },\n"
        + "  ) => HTMLElement\n"
        + "  extraAlertSummary: (row: {\n"
        + "    buzzRules?: import('../../chain/pools').PoolBuzzRule[]\n"
        + "    overlayAlert?: boolean\n"
        + "    overlayMinAmount?: number | null\n"
        + "  }) => string\n"
        + "}\n\n"
        + "export function mountBridgeLogUi(ui: PoolUiHooks) {\n"
        + "  const ctx = ui.ctx\n"
        + bridge_src.replace("function updateBridge", "  function updateBridge")
        + "\n  return { wire }\n}\n"
    )

    create = (
        head
        + "import type { PoolsUiContext } from './types'\n"
        + "import { mountBridgeLogUi } from './bridgeLogUi'\n\n"
        + core
        + "  const bridge = mountBridgeLogUi({\n"
        + "    ctx,\n"
        + "    state: { editingAddress, editingBridgeId, editingLogId, suggestNote, suggestBusy },\n"
        + "    paintPoolPanel,\n"
        + "    restartWhenWatching,\n"
        + "    updatePool,\n"
        + "    patchRule,\n"
        + "    paintExtraRules,\n"
        + "    extraAlertSummary,\n"
        + "  })\n"
        + "  const { wire } = bridge\n"
        + "}\n"
    )
    OUT.write_text(out, encoding="utf-8")
    SRC.write_text(create, encoding="utf-8")
    print(len(create.splitlines()), len(out.splitlines()))


if __name__ == "__main__":
    main()