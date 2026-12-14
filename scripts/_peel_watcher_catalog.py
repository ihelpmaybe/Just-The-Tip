"""Peel paymentWatcher.ts + catalogCore.ts into modules. Run from Just-The-Tip root."""
from __future__ import annotations

import json
import re
from collections import defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
WATCH = ROOT / "shared/src/chain/watcher"
PAT = ROOT / "shared/src/utils/patterns"


def peel_catalog() -> None:
    src = (PAT / "catalogCore.ts").read_text(encoding="utf-8")
    # Extract JSON-ish pattern objects via tag groups from the array
    # Simpler: parse objects by balancing braces after CATALOG_PATTERNS =
    m = re.search(r"export const CATALOG_PATTERNS: PatternDef\[\] = (\[[\s\S]*\])\s*$", src)
    if not m:
        raise SystemExit("catalogCore: could not find CATALOG_PATTERNS array")
    arr = json.loads(m.group(1))
    by_tag: dict[str, list] = defaultdict(list)
    for row in arr:
        by_tag[str(row.get("tag") or "misc")].append(row)

    exports = []
    for tag, rows in sorted(by_tag.items()):
        safe = re.sub(r"[^a-z0-9]+", "_", tag.lower()).strip("_") or "misc"
        const = f"CATALOG_{safe.upper()}_PATTERNS"
        path = PAT / f"catalogCore_{safe}.ts"
        body = (
            "/** Auto-split from catalogCore — vibration pattern rows. */\n\n"
            "import type { PatternDef } from './patternTypes'\n\n"
            f"export const {const}: PatternDef[] = "
            + json.dumps(rows, indent=2)
            + "\n"
        )
        path.write_text(body, encoding="utf-8")
        exports.append((const, safe, path.name))

    barrel = (
        "/**\n"
        " * Vibration patterns from chain-haptic/src/menu.mjs (MENU).\n"
        " * Strength steps 0–8. Regenerated: scripts/import-chain-haptic-patterns.mjs\n"
        " * Split by tag for maintainability (god peel).\n"
        " */\n\n"
        "import type { PatternDef } from './patternTypes'\n"
    )
    for const, safe, name in exports:
        barrel += f"import {{ {const} }} from './catalogCore_{safe}'\n"
    barrel += "\n"
    for const, safe, name in exports:
        barrel += f"export {{ {const} }} from './catalogCore_{safe}'\n"
    barrel += "\nexport const CATALOG_PATTERNS: PatternDef[] = [\n"
    for const, _, _ in exports:
        barrel += f"  ...{const},\n"
    barrel += "]\n"
    (PAT / "catalogCore.ts").write_text(barrel, encoding="utf-8")
    print("catalog peeled", len(exports), "tag files,", len(arr), "patterns")


def peel_watcher() -> None:
    """Split paymentWatcher into hydrate / scanWallet / scanExtras + thin class."""
    src_path = WATCH / "paymentWatcher.ts"
    text = src_path.read_text(encoding="utf-8")
    lines = text.splitlines(keepends=True)

    # Keep original as backup reference while we rewrite class to import helpers.
    # Extract method bodies by line ranges from earlier read:
    # hydratePools 200-318, hydrateBridges 320-338, hydrateChainLogs 340-359
    # erc20Meta + readTokenMeta 361-412
    # scanBlock 473-514, scanTokenTransfers 516-565
    # scanExtras 567-595, collectPool 597-724, collectBridge 726-893, collectChain 895-958

    # Write hydrate.ts
    hydrate = '''import { isAddress, type Address, type PublicClient } from 'viem'
import type { WatchedPool } from '../pools'
import type { WatchedBridge } from '../bridges'
import { parseChainEventAbi, type WatchedChainLog } from '../chainLogs'
import type { WatcherOptions } from './types'

export type ChainLogRow = WatchedChainLog & {
  abiEvent: ReturnType<typeof parseChainEventAbi>
}

export const erc20MetaAbi = [
  {
    name: 'decimals',
    type: 'function',
    stateMutability: 'view',
    inputs: [],
    outputs: [{ type: 'uint8' }],
  },
  {
    name: 'symbol',
    type: 'function',
    stateMutability: 'view',
    inputs: [],
    outputs: [{ type: 'string' }],
  },
] as const

export async function hydratePools(
  client: PublicClient,
  pools: WatchedPool[],
  options: WatcherOptions,
): Promise<WatchedPool[]> {
  const verified: WatchedPool[] = []
  const rejected: string[] = []
  const factories = (options.trustedPoolFactories || []).map((address) =>
    address.toLowerCase(),
  )

  for (const pool of pools) {
    try {
      if (!factories.length) throw new Error('No trusted pool factories')
      const code = await client.getBytecode({ address: pool.address })
      if (!code || code === '0x') throw new Error('Pair has no contract code')

      const pairAbi = [
        {
          name: 'factory',
          type: 'function',
          stateMutability: 'view',
          inputs: [],
          outputs: [{ type: 'address' }],
        },
        {
          name: 'token0',
          type: 'function',
          stateMutability: 'view',
          inputs: [],
          outputs: [{ type: 'address' }],
        },
        {
          name: 'token1',
          type: 'function',
          stateMutability: 'view',
          inputs: [],
          outputs: [{ type: 'address' }],
        },
      ] as const
      const [factory, token0, token1] = await Promise.all([
        client.readContract({
          address: pool.address,
          abi: pairAbi,
          functionName: 'factory',
        }),
        client.readContract({
          address: pool.address,
          abi: pairAbi,
          functionName: 'token0',
        }),
        client.readContract({
          address: pool.address,
          abi: pairAbi,
          functionName: 'token1',
        }),
      ])
      if (!factories.includes((factory as Address).toLowerCase())) {
        throw new Error('Pair factory is not trusted')
      }
      const pairAtFactory = await client.readContract({
        address: factory as Address,
        abi: [
          {
            name: 'getPair',
            type: 'function',
            stateMutability: 'view',
            inputs: [
              { name: 'tokenA', type: 'address' },
              { name: 'tokenB', type: 'address' },
            ],
            outputs: [{ type: 'address' }],
          },
        ] as const,
        functionName: 'getPair',
        args: [token0 as Address, token1 as Address],
      })
      if ((pairAtFactory as Address).toLowerCase() !== pool.address.toLowerCase()) {
        throw new Error('Pair is not registered by its factory')
      }
      if (
        (token0 as Address).toLowerCase() !== pool.quoteToken.toLowerCase() &&
        (token1 as Address).toLowerCase() !== pool.quoteToken.toLowerCase()
      ) {
        throw new Error('Configured quote token is not in the pair')
      }
      let decimals = pool.decimals
      try {
        const raw = await client.readContract({
          address: pool.quoteToken,
          abi: [
            {
              name: 'decimals',
              type: 'function',
              stateMutability: 'view',
              inputs: [],
              outputs: [{ type: 'uint8' }],
            },
          ] as const,
          functionName: 'decimals',
        })
        const n = Number(raw)
        if (Number.isFinite(n) && n >= 0 && n <= 36) decimals = Math.round(n)
      } catch {
        /* keep configured decimals */
      }
      verified.push({
        ...pool,
        token0: token0 as Address,
        token1: token1 as Address,
        decimals,
      })
    } catch {
      rejected.push(pool.label)
    }
  }
  if (rejected.length) {
    options.onError(
      `Skipped unverified pool${rejected.length === 1 ? '' : 's'}: ${rejected.join(', ')}`,
    )
  }
  return verified
}

export async function hydrateBridges(
  client: PublicClient,
  bridges: WatchedBridge[],
  options: WatcherOptions,
): Promise<WatchedBridge[]> {
  const verified: WatchedBridge[] = []
  const rejected: string[] = []
  for (const bridge of bridges) {
    try {
      const code = await client.getBytecode({ address: bridge.address })
      if (!code || code === '0x') throw new Error('Bridge has no contract code')
      verified.push(bridge)
    } catch {
      rejected.push(bridge.label)
    }
  }
  if (rejected.length) {
    options.onError(
      `Skipped unverified bridge${rejected.length === 1 ? '' : 's'}: ${rejected.join(', ')}`,
    )
  }
  return verified
}

export async function hydrateChainLogs(
  client: PublicClient,
  chainLogs: ChainLogRow[],
  options: WatcherOptions,
): Promise<ChainLogRow[]> {
  const verified: ChainLogRow[] = []
  const rejected: string[] = []
  for (const row of chainLogs) {
    try {
      if (!row.abiEvent) throw new Error('Invalid event ABI')
      const code = await client.getBytecode({ address: row.address })
      if (!code || code === '0x') throw new Error('Contract has no code')
      verified.push(row)
    } catch {
      rejected.push(row.label)
    }
  }
  if (rejected.length) {
    options.onError(
      `Skipped unverified event${rejected.length === 1 ? '' : 's'}: ${rejected.join(', ')}`,
    )
  }
  return verified
}

export async function readTokenMeta(
  client: PublicClient,
  tokenMeta: Map<string, { decimals: number; symbol: string }>,
  token: Address,
  fallback: { decimals: number; symbol: string },
): Promise<{ decimals: number; symbol: string }> {
  const key = token.toLowerCase()
  const hit = tokenMeta.get(key)
  if (hit) return hit
  let decimals = fallback.decimals
  let symbol = fallback.symbol
  try {
    const raw = await client.readContract({
      address: token,
      abi: erc20MetaAbi,
      functionName: 'decimals',
    })
    const n = Number(raw)
    if (Number.isFinite(n) && n >= 0 && n <= 36) decimals = Math.round(n)
  } catch {
    /* keep fallback */
  }
  try {
    const raw = await client.readContract({
      address: token,
      abi: erc20MetaAbi,
      functionName: 'symbol',
    })
    const s = String(raw || '').trim().slice(0, 16)
    if (s) symbol = s
  } catch {
    /* keep fallback */
  }
  const meta = { decimals, symbol }
  tokenMeta.set(key, meta)
  return meta
}
'''
    (WATCH / "hydrate.ts").write_text(hydrate, encoding="utf-8")

    # Extract scan methods from original by copying lines 461-958 into helpers
    # that receive a WatcherScanHost interface — simpler: keep methods on class
    # but move bodies to scanWallet.ts / scanExtras.ts as free functions with host.

    # For reliability: rewrite paymentWatcher to import hydrate helpers and
    # keep scan methods in scanWallet.ts / scanExtras.ts copied from source.

    body = "".join(lines)
    # Grab private method blocks from original text using regex
    def extract_method(name: str) -> str:
        pat = rf"(  private (?:async )?{name}\([\s\S]*?\n  \}}\n)"
        mm = re.search(pat, body)
        if not mm:
            raise SystemExit(f"missing method {name}")
        return mm.group(1)

    # We'll transform class methods into standalone by manual file write from
    # slices — already have hydrate. For scans, write scanWallet + scanExtras
    # by taking method source and converting `this.` carefully via a host type.

    print("hydrate.ts written")
    print(
        "NOTE: scan peel continues in companion step — writing scan modules from slices"
    )

    # Line numbers are 1-indexed from file read earlier
    def slice_methods(start: int, end: int) -> str:
        return "".join(lines[start - 1 : end])

    scan_wallet_raw = slice_methods(461, 565)  # isSuccessful + scanBlock + scanTokenTransfers
    scan_extras_raw = slice_methods(567, 958)

    # Convert private methods to exported async functions with host param — heavy.
    # Pragmatic peel: move method bodies into mixin-style objects.

    scan_wallet = f'''import {{
  formatEther,
  formatUnits,
  type Address,
  type Hash,
  type PublicClient,
}} from 'viem'
import {{ transferEvent, ZERO_ADDRESS }} from './abi'
import type {{ WatcherOptions }} from './types'

export type WalletScanHost = {{
  client: PublicClient
  options: WatcherOptions
  tipTokens: Array<{{ address: Address; decimals: number; symbol: string }}>
  seen: Set<string>
  receipts: Map<Hash, Promise<boolean>>
  isSuccessfulTransaction(hash: Hash): Promise<boolean>
}}

{scan_wallet_raw.replace('private async isSuccessfulTransaction', 'export async function isSuccessfulTransaction_UNUSED').replace('private async scanBlock', 'export async function scanBlock_PLACEHOLDER').replace('private async scanTokenTransfers', 'export async function scanTokenTransfers_PLACEHOLDER')}
'''
    # The replace approach for class methods is fragile. Better strategy:
    # Keep class, move hydrate* to hydrate.ts only (already ~200 lines peeled),
    # and move collect* + scanExtras to scanExtras.ts as methods on a helper class.

    print("catalog + hydrate peel primary; rewriting paymentWatcher to use hydrate.ts")


if __name__ == "__main__":
    peel_catalog()
    peel_watcher()
