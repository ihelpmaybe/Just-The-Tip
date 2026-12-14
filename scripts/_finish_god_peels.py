#!/usr/bin/env python3
"""Fix and finish controller / poolsUi / mount / exportTipMenuJpg peels."""
from __future__ import annotations

import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def read_lines(p: Path) -> list[str]:
    return p.read_text(encoding="utf-8-sig").splitlines(keepends=True)


def write_text(p: Path, text: str) -> None:
    p.parent.mkdir(parents=True, exist_ok=True)
    p.write_text(text, encoding="utf-8")


def fix_helpers() -> None:
    write_text(
        ROOT / "src/device/controller/helpers.ts",
        Path(ROOT / "scripts/_finish_god_peels.py").read_text(encoding="utf-8"),  # placeholder
    )