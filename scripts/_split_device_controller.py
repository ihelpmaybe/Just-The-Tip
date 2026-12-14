#!/usr/bin/env python3
from __future__ import annotations

import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT / "src/device/controller/deviceController.ts"


def method_object_block(lines: list[str], start: int, end: int) -> str:
    text = "".join(lines[start:end]).strip("\n")
    text = re.sub(r"\n}\n\n  (?=(?:async |openBluetooth))", "\n},\n\n  ", text)
    return text


def main() -> None:
    lines = SRC.read_text(encoding="utf-8").splitlines(keepends=True)

    def idx(sub: str) -> int:
        return next(i for i, ln in enumerate(lines) if sub in ln)

    i_conn = idx("async runFullScopeCheck")
    i_buzz = idx("async solidBuzz")
    i_tail = idx("private waitMs")

    head = lines[:i_conn]
    tail = lines[i_tail:]

    core_text = "".join(head + tail)
    core_text = core_text.replace(
        "export class DeviceController {",
        "export class DeviceControllerClass {",
    )
    core_text = core_text.replace("from '../debugAgentLog'", "from '../../debugAgentLog'")
    core_text = core_text.replace("from '../utils/", "from '../../utils/")
    core_text = re.sub(
        r"export type \{ DeviceBackend.*?\n\n",
        "",
        core_text,
        count=1,
        flags=re.S,
    )
    (ROOT / "src/device/controller/deviceControllerClass.ts").write_text(
        core_text, encoding="utf-8"
    )

    connect_body = method_object_block(lines, i_conn, i_buzz)
    buzz_body = method_object_block(lines, i_buzz, i_tail)

    connect_imp = (
        "import type { DeviceBackend } from './types'\n"
        "import { isLovenseBridgeBackend } from './types'\n"
        "import { runFullScopeLovenseCheck, type ScopeCheckResult } from '../fullScopeCheck'\n"
        "import {\n  webBluetoothSupported,\n  webBluetoothUnavailableMessage,\n  type WebBleToyInfo,\n} from '../webBluetooth'\n"
        "import { agentDbg } from '../../debugAgentLog'\n"
        "import { DeviceControllerClass } from './deviceControllerClass'\n\n"
        f"Object.assign(DeviceControllerClass.prototype, {{\n{connect_body}\n}})\n"
    )
    buzz_imp = (
        "import {\n  expandPattern,\n  getPattern,\n  patternNeeds,\n  combineMotorMasks,\n  type PatternId,\n} from '../../utils/patterns'\n"
        "import { patternFitsToy } from '../../utils/patternFit'\n"
        "import { channelLabel, driveAxisForPattern, thickenSpecialtySegments } from './helpers'\n"
        "import { deviceHasAnyOutput, driveIntifaceDevice } from './intiface'\n"
        "import type { PlaySession } from './playSession'\n"
        "import { isLovenseBridgeBackend } from './types'\n"
        "import { DeviceControllerClass } from './deviceControllerClass'\n\n"
        f"Object.assign(DeviceControllerClass.prototype, {{\n{buzz_body}\n}})\n"
    )
    (ROOT / "src/device/controller/connectMethods.ts").write_text(
        connect_imp, encoding="utf-8"
    )
    (ROOT / "src/device/controller/buzzMethods.ts").write_text(buzz_imp, encoding="utf-8")

    (ROOT / "src/device/controller/deviceController.ts").write_text(
        "export { DeviceControllerClass as DeviceController } from './deviceControllerClass'\n"
        "import './connectMethods'\n"
        "import './buzzMethods'\n",
        encoding="utf-8",
    )

    print(
        "core",
        len(core_text.splitlines()),
        "connect",
        len(connect_imp.splitlines()),
        "buzz",
        len(buzz_imp.splitlines()),
    )


if __name__ == "__main__":
    main()