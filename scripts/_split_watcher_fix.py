#!/usr/bin/env python3
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT / "shared/src/chain/watcher.ts"
OUT = ROOT / "shared/src/chain/watcher"


def sl(lines: list[str], a: int, b: int) -> str:
    return "".join(lines[a - 1 : b])


def main() -> None:
    lines = SRC.read_text(encoding="utf-8-sig").splitlines(keepends=True)
    OUT.mkdir(parents=True, exist_ok=True)
    head = sl(lines, 1, 37)
    (OUT / "types.ts").write_text(head + sl(lines, 38, 126), encoding="utf-8")
  # abi.ts maintained manually (thin viem slice)
    cls = (
        head.replace("} from './pools'", "} from '../pools'")
        .replace("} from './bridges'", "} from '../bridges'")
        .replace("} from './chainLogs'", "} from '../chainLogs'")
        + "import {\n  buildTransport,\n  burnEvent,\n  mintEvent,\n  swapEvent,\n  transferEvent,\n  ZERO_ADDRESS,\n} from './abi'\n"
        + "import type { PaymentEvent, WatcherOptions, WatcherStatus } from './types'\n"
        + sl(lines, 162, 1080)
    )
    (OUT / "paymentWatcher.ts").write_text(cls, encoding="utf-8")
    (OUT / "simulate.ts").write_text(head + sl(lines, 1082, len(lines)), encoding="utf-8")
    (OUT / "index.ts").write_text(
        "export type { PaymentEvent, WatcherOptions, WatcherStatus } from './types'\n"
        "export { PaymentWatcher } from './paymentWatcher'\n"
        "export { simulatePayment } from './simulate'\n",
        encoding="utf-8",
    )
    SRC.write_text("export * from './watcher/index'\n", encoding="utf-8")
    for p in sorted(OUT.glob("*.ts")):
        print(p.name, len(p.read_text(encoding="utf-8").splitlines()))


if __name__ == "__main__":
    main()