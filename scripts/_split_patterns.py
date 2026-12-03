#!/usr/bin/env python3
"""Split shared/src/utils/patterns.ts into modules under patterns/."""
from __future__ import annotations

from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT / "shared/src/utils/patterns.ts"
OUT = ROOT / "shared/src/utils/patterns"


def slice_lines(lines: list[str], start: int, end: int) -> str:
    return "".join(lines[start - 1 : end])


def main() -> None:
    text = SRC.read_text(encoding="utf-8-sig")
    lines = text.splitlines(keepends=True)

    OUT.mkdir(parents=True, exist_ok=True)
    # Remove stale slices from a prior run
    for p in OUT.glob("catalog*.ts"):
        p.unlink()

    header = (
        "/**\n"
        " * Vibration patterns from chain-haptic/src/menu.mjs (MENU).\n"
        " * Strength steps 0–8. Regenerated: scripts/import-chain-haptic-patterns.mjs\n"
        " */\n\n"
    )

    types_body = slice_lines(lines, 14, 62)
    types_import = "import type { ChannelNeed } from '../patternFit'\n\n"
    (OUT / "patternTypes.ts").write_text(
        header + types_import + types_body + "\n", encoding="utf-8"
    )

    motor_imports = "import type { StepMotorCode } from './patternTypes'\n\n"
    motor_body = slice_lines(lines, 64, 193)
    (OUT / "patternMotor.ts").write_text(
        header + motor_imports + motor_body, encoding="utf-8"
    )

    catalog_import = "import type { PatternDef } from './patternTypes'\n\n"
    (OUT / "catalogCore.ts").write_text(
        header + catalog_import + slice_lines(lines, 195, 1093) + "\n",
        encoding="utf-8",
    )

    (OUT / "catalogSpecialty.ts").write_text(
        header + catalog_import + slice_lines(lines, 1095, 1979) + "\n",
        encoding="utf-8",
    )

    catalog_all = f"""{header}import {{ applyHapticArchetypes }} from '../patternArchetypes'
import type {{ PatternDef }} from './patternTypes'
import {{ CATALOG_PATTERNS }} from './catalogCore'
import {{
  GEMINI_PUN_PATTERNS,
  GEMINI_SPLIT_PATTERNS,
  STABLECOIN_THRUST_PATTERNS,
  VIBE_PUN_PATTERNS,
  CRYPTO_PUN_PATTERNS,
  ROTATE_PUN_PATTERNS,
  ROMAN_STORM_PATTERNS,
  RICHARD_HEART_PATTERNS,
  GARY_GENSLER_PATTERNS,
  FEATURE_FOCUS_PATTERNS,
}} from './catalogSpecialty'

export {{ CATALOG_PATTERNS }}
export {{
  GEMINI_PUN_PATTERNS,
  GEMINI_SPLIT_PATTERNS,
  STABLECOIN_THRUST_PATTERNS,
  VIBE_PUN_PATTERNS,
  CRYPTO_PUN_PATTERNS,
  ROTATE_PUN_PATTERNS,
  ROMAN_STORM_PATTERNS,
  RICHARD_HEART_PATTERNS,
  GARY_GENSLER_PATTERNS,
  FEATURE_FOCUS_PATTERNS,
}}

/** Raw factory rows (metadata + legacy strengths); archetypes applied below. */
const RAW_CATALOG_PATTERNS_ALL: PatternDef[] = [
  ...CATALOG_PATTERNS,
  ...GEMINI_PUN_PATTERNS,
  ...GEMINI_SPLIT_PATTERNS,
  ...VIBE_PUN_PATTERNS,
  ...CRYPTO_PUN_PATTERNS,
  ...RICHARD_HEART_PATTERNS,
  ...GARY_GENSLER_PATTERNS,
  ...STABLECOIN_THRUST_PATTERNS,
  ...ROTATE_PUN_PATTERNS,
  ...ROMAN_STORM_PATTERNS,
  ...FEATURE_FOCUS_PATTERNS,
]

/** Built-in ids that can be reset to factory (haptic archetype waveforms). */
export const CATALOG_PATTERNS_ALL: PatternDef[] =
  applyHapticArchetypes(RAW_CATALOG_PATTERNS_ALL)

export const CATALOG_IDS = new Set(CATALOG_PATTERNS_ALL.map((x) => x.id))
"""
    (OUT / "patternCatalogAll.ts").write_text(catalog_all, encoding="utf-8")

    registry_body = slice_lines(lines, 2003, 2013)
    registry_body += slice_lines(lines, 2015, 2015)
    registry_body += slice_lines(lines, 2017, 2046)
    registry_body += slice_lines(lines, 2219, 2300)

    registry_imports = f"""{header}import {{
  inferPatternNeeds,
  normalizeNeeds,
  type ChannelNeed,
}} from '../patternFit'
import type {{ PatternDef, PatternId }} from './patternTypes'
import {{
  normalizeMotorStrengths,
  normalizeStepMotors,
}} from './patternMotor'
import {{ CATALOG_IDS, CATALOG_PATTERNS_ALL }} from './patternCatalogAll'

"""
    (OUT / "patternRegistry.ts").write_text(
        registry_imports + registry_body, encoding="utf-8"
    )

    norm_imports = f"""{header}import {{
  inferPatternNeeds,
  normalizeNeeds,
  productToken,
}} from '../patternFit'
import type {{ PatternDef, PatternKind }} from './patternTypes'
import {{
  normalizeMotorStrengths,
  normalizeStepMotors,
}} from './patternMotor'
import {{ CATALOG_IDS }} from './patternCatalogAll'
import {{ PATTERNS }} from './patternRegistry'

"""
    norm_body = slice_lines(lines, 2048, 2217)
    (OUT / "patternNormalize.ts").write_text(norm_imports + norm_body, encoding="utf-8")

    play_imports = f"""{header}import type {{ PatternId, StepMotorCode }} from './patternTypes'
import {{ stepMotorToMask }} from './patternMotor'
import {{ getPattern, PATTERNS }} from './patternRegistry'

"""
    play_body = slice_lines(lines, 2302, 2399)
    (OUT / "patternPlayback.ts").write_text(play_imports + play_body, encoding="utf-8")

    barrel = f"""{header}export type {{
  PatternKind,
  StepMotorCode,
  PatternDef,
  PatternId,
}} from './patternTypes'

export type {{ PatternDuplicateHit }} from './patternNormalize'
export type {{ PatternSegment }} from './patternPlayback'

export {{
  alternateStepMotors,
  normalizeStepMotors,
  normalizeMotorStrengths,
  patternMotorLanes,
  stepMotorToMask,
  combineMotorMasks,
}} from './patternMotor'

export {{
  CATALOG_PATTERNS,
  GEMINI_PUN_PATTERNS,
  GEMINI_SPLIT_PATTERNS,
  STABLECOIN_THRUST_PATTERNS,
  VIBE_PUN_PATTERNS,
  CRYPTO_PUN_PATTERNS,
  ROTATE_PUN_PATTERNS,
  ROMAN_STORM_PATTERNS,
  RICHARD_HEART_PATTERNS,
  GARY_GENSLER_PATTERNS,
  FEATURE_FOCUS_PATTERNS,
  CATALOG_PATTERNS_ALL,
  CATALOG_IDS,
}} from './patternCatalogAll'

export {{
  PATTERNS,
  PATTERN_IDS,
  isCatalogPattern,
  isCustomPattern,
  getCatalogPattern,
  patternNeeds,
  patternIsModified,
  newCustomPatternId,
  rebuildPatterns,
  getPattern,
  isPatternId,
  patternLabel,
}} from './patternRegistry'

export {{
  findPatternDuplicate,
  normalizePatternDef,
  normalizePatternDefList,
  normalizePatternOverrides,
}} from './patternNormalize'

export {{
  expandPattern,
  patternDurationMs,
  patternPeak01,
  patternTags,
}} from './patternPlayback'
"""
    (OUT / "index.ts").write_text(barrel, encoding="utf-8")

    SRC.write_text(header + "export * from './patterns/index'\n", encoding="utf-8")

    arch = ROOT / "shared/src/utils/patternArchetypes.ts"
    arch_text = arch.read_text(encoding="utf-8")
    if "from './patterns/patternTypes'" not in arch_text:
        arch_text = arch_text.replace(
            "import type { PatternDef, StepMotorCode } from './patterns'",
            "import type { PatternDef, StepMotorCode } from './patterns/patternTypes'",
        )
        arch.write_text(arch_text, encoding="utf-8")

    for p in sorted(OUT.glob("*.ts")):
        n = len(p.read_text(encoding="utf-8").splitlines())
        print(p.name, n)


if __name__ == "__main__":
    main()