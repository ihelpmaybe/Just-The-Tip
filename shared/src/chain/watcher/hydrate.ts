import { type Address, type PublicClient } from 'viem'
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
      if (
        (pairAtFactory as Address).toLowerCase() !== pool.address.toLowerCase()
      ) {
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
