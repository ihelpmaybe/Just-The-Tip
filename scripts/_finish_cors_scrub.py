"""One-shot finish-pass: loopback CORS + drop /api/debug-log. Run from repo root or here."""
from __future__ import annotations

import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def patch_host() -> None:
    p = ROOT / "server" / "host.ts"
    t = p.read_text(encoding="utf-8")
    t = t.replace(
        "import { handleLovensePost, handleAgentDebugPost, readBody, sendJson } from './api-common.ts'",
        "import { handleLovensePost, readBody, sendJson, applyLoopbackCors } from './api-common.ts'",
    )
    t2, n = re.subn(
        r"\n  if \(pathOnly === '/api/debug-log'\):.*?\n    return\n  \n",
        "\n",
        t,
        count=1,
        flags=re.S,
    )
    print("host debug-log removed", n)
    t = t2
    t = t.replace(
        "res.setHeader('Access-Control-Allow-Origin', '*')",
        "applyLoopbackCors(req, res)",
    )
    t = t.replace(
        "await handleLovensePost(body, res)",
        "await handleLovensePost(body, res, req)",
    )
    p.write_text(t, encoding="utf-8")


def patch_vite() -> None:
    p = ROOT / "vite.config.ts"
    t = p.read_text(encoding="utf-8")
    t = t.replace(
        "import { handleLovensePost, handleAgentDebugPost, readBody, sendJson } from './server/api-common.ts'",
        "import { handleLovensePost, readBody, sendJson, applyLoopbackCors } from './server/api-common.ts'",
    )
    t2, n = re.subn(
        r"\n    if \(pathOnly === '/api/debug-log'\):.*?\n      return\n    \n",
        "\n",
        t,
        count=1,
        flags=re.S,
    )
    print("vite debug-log removed", n)
    t = t2
    t = t.replace(
        "r.setHeader('Access-Control-Allow-Origin', '*')",
        "applyLoopbackCors(q, r)",
    )
    t = t.replace(
        "await handleLovensePost(body, r)",
        "await handleLovensePost(body, r, q)",
    )
    p.write_text(t, encoding="utf-8")


def patch_overlay() -> None:
    p = ROOT / "server" / "overlay-hub.ts"
    t = p.read_text(encoding="utf-8")
    if "applyLoopbackCors" not in t:
        if "import type { ServerResponse } from 'node:http'" in t:
            t = t.replace(
                "import type { ServerResponse } from 'node:http'",
                "import type { IncomingMessage, ServerResponse } from 'node:http'\n"
                "import { applyLoopbackCors } from './api-common.ts'",
            )
        elif "import type { IncomingMessage, ServerResponse } from 'node:http'" in t:
            t = t.replace(
                "import type { IncomingMessage, ServerResponse } from 'node:http'",
                "import type { IncomingMessage, ServerResponse } from 'node:http'\n"
                "import { applyLoopbackCors } from './api-common.ts'",
            )
        else:
            raise SystemExit("overlay-hub: unexpected imports")
    # attachOverlaySse(res) — no req; drop * CORS (same-origin SSE)
    t = t.replace(
        "  res.setHeader('Access-Control-Allow-Origin', '*')\n",
        "",
    )
    p.write_text(t, encoding="utf-8")
    print("overlay-hub CORS * removed")


def main() -> None:
    patch_host()
    patch_vite()
    patch_overlay()
    print("ok")


if __name__ == "__main__":
    main()
