#!/usr/bin/env python3
"""Split src/device/webBluetooth.ts into device/webBluetooth/*."""
from __future__ import annotations

import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT / "src/device/webBluetooth.ts"
OUT = ROOT / "src/device/webBluetooth"

EXPORT_FUNCS = {
    "optionalServiceUuids",
    "canWrite",
    "preferWrite",
    "firstGroupTail",
    "isLovenseGen3Service",
    "stripMacFromName",
    "buildInfo",
    "productFromTypeReply",
    "applyProductName",
    "preferNotify",
    "canNotify",
    "sleep",
    "withTimeout",
    "isGarbageModelCode",
    "looksLikeDeviceTypeReply",
    "blePickerPromptName",
    "mapBleError",
    "stableDeviceId",
}


def slice_lines(lines: list[str], start: int, end: int) -> str:
    return "".join(lines[start - 1 : end])


def export_env(text: str) -> str:
    out = []
    for line in text.splitlines(keepends=True):
        m = re.match(r"^function (\w+)", line)
        if m and m.group(1) in EXPORT_FUNCS:
            line = line.replace("function ", "export function ", 1)
        if re.match(r"^const (GEN1|GEN2|OPTIONAL_SERVICES|NAME_FILTERS|BLE_PERSIST_FLAG_URL)\b", line):
            line = "export " + line
        if re.match(r"^type Bound =", line):
            line = "export " + line
        out.append(line)
    return "".join(out)


UART_DELEGATES = """
  private handleRxEvent(id: string, ev: Event) {
    uartHandleRxEvent(this.uartHooks(), id, ev)
  }

  private async probeToy(id: string, delayMs = 400) {
    await uartProbeToy(this.uartHooks(), id, delayMs)
  }

  private async findPair(
    server: BluetoothRemoteGATTServer,
    preferUuid?: string,
    opts?: { quick?: boolean; recover?: boolean },
  ) {
    return uartFindPair(server, preferUuid, opts)
  }

  private async writeCmds(
    tx: BluetoothRemoteGATTCharacteristic,
    cmds: string[],
    timeoutMs = 2_000,
  ) {
    await uartWriteCmds(tx, cmds, timeoutMs)
  }

  private buildCmds(
    vibe01: number,
    opts?: {
      rotate01?: number
      thrust01?: number
      air01?: number
      toyIds?: string[]
      motors?: number[]
      motorLevels?: number[]
    },
  ) {
    return uartBuildCmds(vibe01, opts)
  }

  private uartHooks(): BleUartHooks {
    return {
      bounds: this.bounds,
      persistRemembered: () => this.persistRemembered(),
      emitInfo: () => this.emitInfo(),
    }
  }
"""


def main() -> None:
    # Resolve source: use git if working tree is already the barrel.
    import subprocess

    text = subprocess.check_output(
        ["git", "show", "HEAD:src/device/webBluetooth.ts"],
        cwd=ROOT,
        text=True,
        encoding="utf-8",
    )
    lines = text.splitlines(keepends=True)
    OUT.mkdir(parents=True, exist_ok=True)
    doc = slice_lines(lines, 1, 9)

    env_raw = slice_lines(lines, 12, 177) + slice_lines(lines, 180, 459)
    env = (
        doc
        + "import { productIdFromModelCode, normalizeModelCode } from '../../utils/toyIdentity'\n\n"
        + export_env(env_raw)
    )
    (OUT / "bleEnv.ts").write_text(env, encoding="utf-8")

    rem = slice_lines(lines, 968, 1107) + slice_lines(lines, 1149, 1158)
    rem = re.sub(r"^  static ", "export function ", rem, flags=re.M)
    rem = rem.replace("LovenseWebBluetooth.", "")
    remembered = (
        doc
        + "import { extractMacAddress } from './bleEnv'\n\n"
        + "export const rememberedKey = 'pulsefans.ble.remembered.v3'\n"
        + "export const rememberedKeyLegacy = [\n"
        + "  'pulsefans.ble.remembered.v2',\n"
        + "  'pulsefans.ble.remembered.v1',\n"
        + "] as const\n\n"
        + rem
    )
    (OUT / "bleRemembered.ts").write_text(remembered, encoding="utf-8")

    uart = (
        slice_lines(lines, 1541, 1585)
        + slice_lines(lines, 1302, 1529)
        + slice_lines(lines, 1597, 1677)
    )
    uart = re.sub(r"^  private async ", "export async function ", uart, flags=re.M)
    uart = re.sub(r"^  private ", "export function ", uart, flags=re.M)
    uart = uart.replace("this.bounds", "hooks.bounds")
    uart = uart.replace("this.persistRemembered()", "hooks.persistRemembered()")
    uart = uart.replace("this.emitInfo()", "hooks.emitInfo()")
    uart = uart.replace("this.handleReply(", "uartHandleReply(hooks, ")
    uart = uart.replace("await this.writeCmds(", "await uartWriteCmds(")

    uart = uart.replace(
        "export function handleRxEvent(id: string, ev: Event)",
        "export function uartHandleRxEvent(hooks: BleUartHooks, id: string, ev: Event)",
    )
    uart = uart.replace(
        "export function handleReply(id: string, part: string)",
        "export function uartHandleReply(hooks: BleUartHooks, id: string, part: string)",
    )
    uart = uart.replace(
        "export async function probeToy(id: string, delayMs = 400)",
        "export async function uartProbeToy(hooks: BleUartHooks, id: string, delayMs = 400)",
    )
    uart = uart.replace("export async function findPair(", "export async function uartFindPair(")
    uart = uart.replace("export async function writeCmds(", "export async function uartWriteCmds(")
    uart = uart.replace("export function buildCmds(", "export function uartBuildCmds(")

    uart_header = (
        doc
        + """import {
  GEN1,
  GEN2,
  OPTIONAL_SERVICES,
  applyProductName,
  canWrite,
  canNotify,
  extractMacAddress,
  firstGroupTail,
  isGarbageModelCode,
  isLovenseGen3Service,
  looksLikeDeviceTypeReply,
  preferNotify,
  preferWrite,
  productFromTypeReply,
  withTimeout,
  type Bound,
  type WebBleToyInfo,
} from './bleEnv'

export type BleUartHooks = {
  bounds: Map<string, Bound>
  persistRemembered: () => void
  emitInfo: () => void
}

"""
    )
    (OUT / "bleUart.ts").write_text(uart_header + uart, encoding="utf-8")

    class_body = slice_lines(lines, 461, 960)
    class_body += slice_lines(lines, 1113, 1147)
    class_body += slice_lines(lines, 1159, 1301)
    class_body += slice_lines(lines, 1530, 1540)
    class_body += slice_lines(lines, 1588, 1596)
    class_body += slice_lines(lines, 1679, 1850)

    class_body = class_body.replace(
        "LovenseWebBluetooth.loadRememberedToys",
        "loadRememberedToys",
    )
    class_body = class_body.replace(
        "LovenseWebBluetooth.dedupeRemembered",
        "dedupeRemembered",
    )
    class_body = class_body.replace(
        "LovenseWebBluetooth.rememberedKey",
        "rememberedKey",
    )
    class_body = class_body.replace(
        "LovenseWebBluetooth.rememberedKeyLegacy",
        "rememberedKeyLegacy",
    )

    static_assign = """  static loadRememberedToys = loadRememberedToys
  static dedupeRemembered = dedupeRemembered
  static loadRememberedNames = loadRememberedNames
  static clearRemembered = clearRemembered

"""
    class_body = class_body.replace(
        "  /**\n   * Snapshot linked toys into last-session storage.",
        static_assign + "  /**\n   * Snapshot linked toys into last-session storage.",
    )

    class_body = class_body.replace(
        "  private bindPageUnload() {",
        UART_DELEGATES + "\n  private bindPageUnload() {",
    )

    class_imports = (
        doc
        + """import { agentDbg } from '../../debugAgentLog'
import {
  blePickerOptions,
  buildInfo,
  extractMacAddress,
  mapBleError,
  sleep,
  stripMacFromName,
  stableDeviceId,
  webBluetoothShellBlocked,
  webBluetoothSupported,
  webBluetoothUnavailableMessage,
  withTimeout,
  type BleConnectHooks,
  type Bound,
  type WebBleToyInfo,
} from './bleEnv'
import {
  loadRememberedToys,
  dedupeRemembered,
  loadRememberedNames,
  clearRemembered,
  rememberedKey,
  rememberedKeyLegacy,
} from './bleRemembered'
import {
  uartBuildCmds,
  uartFindPair,
  uartHandleRxEvent,
  uartProbeToy,
  uartWriteCmds,
  type BleUartHooks,
} from './bleUart'

export type { WebBleToyInfo, BleConnectHooks } from './bleEnv'
export {
  blePickerOptions,
  extractMacAddress,
  isBlePickerCancel,
  webBluetoothShellBlocked,
  webBluetoothSupported,
  webBluetoothUnavailableMessage,
  BLE_PERSIST_FLAG_URL,
  bleSilentReconnectSupported,
} from './bleEnv'

"""
    )

    class_combined = class_imports + class_body
    class_combined = class_combined.replace(
        "export class LovenseWebBluetooth {",
        """export class LovenseWebBluetooth {
  static readonly rememberedKey = rememberedKey
  static readonly rememberedKeyLegacy = rememberedKeyLegacy
  static loadRememberedToys = loadRememberedToys
  static dedupeRemembered = dedupeRemembered
  static loadRememberedNames = loadRememberedNames
  static clearRemembered = clearRemembered
""",
        1,
    )
    (OUT / "lovenseWebBluetooth.ts").write_text(class_combined, encoding="utf-8")

    barrel = doc + """export {
  blePickerOptions,
  extractMacAddress,
  isBlePickerCancel,
  webBluetoothShellBlocked,
  webBluetoothSupported,
  webBluetoothUnavailableMessage,
  BLE_PERSIST_FLAG_URL,
  bleSilentReconnectSupported,
  type WebBleToyInfo,
  type BleConnectHooks,
} from './webBluetooth/bleEnv'
export { LovenseWebBluetooth } from './webBluetooth/lovenseWebBluetooth'
"""
    SRC.write_text(barrel, encoding="utf-8")

    for p in sorted(OUT.glob("*.ts")):
        n = len(p.read_text(encoding="utf-8").splitlines())
        print(p.name, n)


if __name__ == "__main__":
    main()