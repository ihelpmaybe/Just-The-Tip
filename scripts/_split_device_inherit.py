#!/usr/bin/env python3
from __future__ import annotations

from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
GOD = ROOT / "src/device/_god_controller.ts"


def main() -> None:
    lines = GOD.read_text(encoding="utf-8-sig").splitlines(keepends=True)
    head = "".join(lines[:39])
    head = head.replace("from './", "from '../")

    def idx(sub: str) -> int:
        return next(i for i, ln in enumerate(lines) if sub in ln)

    i_class = idx("export class DeviceController")
    i_conn = idx("async runFullScopeCheck")
    i_buzz = idx("async solidBuzz")
    i_tail = idx("private waitMs")

    core_imports = (
        head
        + "import {\n  channelLabel,\n  driveAxisForPattern,\n  lovenseToDeviceToys,\n  thickenSpecialtySegments,\n} from './helpers'\n"
        + "import {\n  deviceHasAnyOutput,\n  driveIntifaceDevice,\n  intifaceDeviceToys,\n  refreshIntifaceStatus,\n} from './intiface'\n"
        + "import type { PlaySession } from './playSession'\n"
        + "import type { DeviceBackend, DeviceStatus, DeviceToy } from './types'\n"
        + "import { isLovenseBridgeBackend } from './types'\n\n"
    )

    core_body = "".join(lines[i_class:i_conn]).replace(
        "export class DeviceController {",
        "export class DeviceControllerCore {",
    )
    core_body = core_body.replace("from '../debugAgentLog'", "from '../../debugAgentLog'")
    core_body = core_body.replace("from '../utils/", "from '../../utils/")

    connect_body = "".join(lines[i_conn:i_buzz])
    buzz_body = "".join(lines[i_buzz:i_tail])
    tail_body = "".join(lines[i_tail:])

    (ROOT / "src/device/controller/deviceControllerCore.ts").write_text(
        core_imports + core_body + tail_body, encoding="utf-8"
    )

    connect_file = (
        "import { DeviceControllerCore } from './deviceControllerCore'\n\n"
        + "export class DeviceControllerConnect extends DeviceControllerCore {\n"
        + connect_body
        + "}\n"
    )
    (ROOT / "src/device/controller/deviceControllerConnect.ts").write_text(
        connect_file, encoding="utf-8"
    )

    buzz_file = (
        "import { DeviceControllerConnect } from './deviceControllerConnect'\n\n"
        + "export class DeviceController extends DeviceControllerConnect {\n"
        + buzz_body
        + "}\n"
    )
    (ROOT / "src/device/controller/deviceController.ts").write_text(
        buzz_file, encoding="utf-8"
    )

    for p in (
        ROOT / "src/device/controller/connectMethods.ts",
        ROOT / "src/device/controller/buzzMethods.ts",
        ROOT / "src/device/controller/deviceControllerClass.ts",
    ):
        if p.exists():
            p.unlink()

    print(
        "core",
        len((ROOT / "src/device/controller/deviceControllerCore.ts").read_text().splitlines()),
        "connect",
        len(connect_file.splitlines()),
        "device",
        len(buzz_file.splitlines()),
    )


if __name__ == "__main__":
    main()