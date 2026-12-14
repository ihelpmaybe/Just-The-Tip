#!/usr/bin/env python3
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT / "src/app/poolsUi.ts"
OUT = ROOT / "src/app/poolsUi"


def sl(lines: list[str], a: int, b: int) -> str:
    return "".join(lines[a - 1 : b])


def main() -> None:
    lines = SRC.read_text(encoding="utf-8-sig").splitlines(keepends=True)
    OUT.mkdir(parents=True, exist_ok=True)
    (OUT / "types.ts").write_text(sl(lines, 1, 59), encoding="utf-8")
    (OUT / "poolPanels.ts").write_text(
        sl(lines, 1, 35)
        + sl(lines, 95, 376)
        + sl(lines, 377, 838),
        encoding="utf-8",
    )
    (OUT / "bridgePanels.ts").write_text(sl(lines, 839, 1236), encoding="utf-8")
    create = (
        sl(lines, 1, 35)
        + "export type { PoolToyOption, PoolPatternOption, PoolsUiContext } from './types'\n"
        + "import {\n  paintBridgePanel,\n  paintLogPanel,\n  paintPoolPanel,\n  wirePoolUi,\n} from './bridgePanels'\n"
        + sl(lines, 60, 94)
        + "  // panel painters imported from poolPanels / bridgePanels\n"
        + sl(lines, 1237, len(lines))
    )
    # pools needs functions in same closure — keep monolith in create.ts with bridge/pool slices merged
    (OUT / "create.ts").write_text(
        sl(lines, 1, 35)
        + "export type { PoolToyOption, PoolPatternOption, PoolsUiContext } from './types'\n\n"
        + sl(lines, 60, len(lines)),
        encoding="utf-8",
    )
    SRC.write_text(
        "export type { PoolToyOption, PoolPatternOption, PoolsUiContext } from './poolsUi/types'\n"
        "export { createPoolsUi } from './poolsUi/create'\n",
        encoding="utf-8",
    )
    print("create", len((OUT / "create.ts").read_text(encoding="utf-8").splitlines()))


if __name__ == "__main__":
    main()