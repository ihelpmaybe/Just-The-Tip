#!/usr/bin/env python3
"""Split shared/src/utils/pricing.ts into shared/src/utils/pricing/*."""
from __future__ import annotations

from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT / "shared/src/utils/pricing.ts"
OUT = ROOT / "shared/src/utils/pricing"


def slice_lines(lines: list[str], start: int, end: int) -> str:
    return "".join(lines[start - 1 : end])


def main() -> None:
    lines = SRC.read_text(encoding="utf-8-sig").splitlines(keepends=True)
    OUT.mkdir(parents=True, exist_ok=True)

    base_import = slice_lines(lines, 1, 15)

    types = (
        base_import
        + slice_lines(lines, 16, 83)
        + slice_lines(lines, 183, 192)
        + slice_lines(lines, 853, 856)
        + slice_lines(lines, 929, 939)
        + slice_lines(lines, 1076, 1096)
        + "\n"
    )
    (OUT / "types.ts").write_text(types, encoding="utf-8")

    sheet = base_import + slice_lines(lines, 19, 631) + "\n"
    (OUT / "sheet.ts").write_text(sheet, encoding="utf-8")

    menu = (
        base_import
        + "import { enabledPatterns } from './sheet'\n"
        + "import type { PatternPrices } from './types'\n\n"
        + slice_lines(lines, 632, 835)
        + "\n"
    )
    (OUT / "menuRank.ts").write_text(menu, encoding="utf-8")

    buzz = (
        base_import
        + "import type {\n"
        "  BuzzPlan,\n"
        "  PatternPrices,\n"
        "  PlanBuzzOptions,\n"
        "  ResolveSkuOpts,\n"
        "  ToyPatternPrices,\n"
        "} from './types'\n"
        "import {\n"
        "  enabledPatterns,\n"
        "  isPatternEnabled,\n"
        "  patternMenuPrice,\n"
        "  patternToyPrice,\n"
        "  pricesEqual,\n"
        "} from './sheet'\n"
        "import { patternRating } from './sheet'\n"
        "import { patternFitsToy, type CapabilitySource } from '../patternFit'\n"
        "import { isPatternId, patternNeeds, PATTERNS, type PatternId } from '../patterns'\n\n"
        + slice_lines(lines, 837, 1074)
        + "\n"
    )
    (OUT / "buzz.ts").write_text(buzz, encoding="utf-8")

    sim = (
        base_import
        + "import type { PatternId } from '../patterns'\n"
        "import { patternFitsToy, type CapabilitySource } from '../patternFit'\n"
        "import {\n"
        "  enabledPatterns,\n"
        "  isPatternEnabled,\n"
        "  patternMenuPrice,\n"
        "  patternToyPrice,\n"
        "  pricesEqual,\n"
        "} from './sheet'\n"
        "import { patternRating } from './sheet'\n"
        "import type { PatternPrices, SimTipJob, ToyPatternPrices } from './types'\n\n"
        + slice_lines(lines, 1098, len(lines))
    )
    (OUT / "simJobs.ts").write_text(sim, encoding="utf-8")

    barrel = (
        base_import.split("import {")[0]
        + """export type {
  PatternPrices,
  ToyPatternPrices,
  PatternRatings,
  MenuSort,
  BuzzPlan,
  EnsureUniquePriceOpts,
  ResolveSkuOpts,
  PlanBuzzOptions,
  SimTipJob,
} from './types'

export { MENU_SORTS, isMenuSort } from './types'

export * from './sheet'
export {
  patternsForToyMenu,
  patternsForSharedMenu,
  defaultShipDisabledPatterns,
} from './menuRank'
export { planBuzz, planBuzzEachToy } from './buzz'
export {
  listSimTipJobs,
  sampleSimTipJob,
  testSimTipJobs,
  ladderSimTipJobs,
  listLadderAmounts,
  sampleTipAmount,
  ladderSimulateAmounts,
} from './simJobs'
"""
    )
    (OUT / "index.ts").write_text(barrel, encoding="utf-8")
    SRC.write_text("export * from './pricing/index'\n", encoding="utf-8")

    for p in sorted(OUT.glob("*.ts")):
        print(p.name, len(p.read_text(encoding="utf-8").splitlines()))


if __name__ == "__main__":
    main()