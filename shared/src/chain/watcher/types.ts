import type { Address, Chain, Hash } from 'viem'
import type { ChainEventKind, WatchedPool } from '../pools'
import type { WatchedBridge } from '../bridges'
import type { WatchedChainLog } from '../chainLogs'

export type PaymentEvent = {
  id: string
  hash: Hash
  from: Address
  to: Address
  /** Human-readable amount in token units */
  amount: number
  amountRaw: bigint
  symbol: string
  /** Token address, or null for native / pool quote */
  token: Address | null
  blockNumber: bigint
  timestamp: number
  /** wallet tip (default) or UniswapV2-style pool / chain event */
  source?: 'wallet' | 'pool'
  poolLabel?: string
  /** Pair / mediator / log contract when source is pool */
  poolAddress?: Address
  poolSide?: string
  /** Distinguishes swap vs LP vs bridge vs custom log. */
  eventKind?: ChainEventKind
  /** Stable id for custom logs / bridges when address is shared. */
  triggerId?: string
  /**
   * Local Simulate only — skip ladder re-pick so Nora rotate (etc.)
   * actually plays the spoofed pattern.
   */
  force?: {
    pattern: string
    toyId?: string
    name?: string
    price?: number
    toyLabel?: string
  }
}

export type WatcherOptions = {
  chain: Chain
  /**
   * Tip jar for native + ERC-20 inbound. May be zero-address when pool-only.
   */
  receiveAddress: Address
  /**
   * RPC endpoints (first preferred). Empty → chain defaults from viem config.
   * Multiple URLs use viem `fallback` transport.
   */
  rpcUrls?: string[]
  /** Optional ERC-20 contract to also watch (e.g. USDC). Prefer watchedTokens for multi-coin menus. */
  tokenAddress?: Address
  tokenDecimals?: number
  tokenSymbol?: string
  /**
   * Additional / multi tip ERC-20s (coin reward matrix).
   * When set, each token is scanned; legacy tokenAddress is merged in if missing.
   */
  watchedTokens?: Array<{
    address: Address
    decimals?: number
    symbol?: string
  }>
  nativeSymbol: string
  /** Minimum amount (in whole units) to fire for wallet tips */
  minAmount: number
  pollMs?: number
  /** Optional: PulseX / UniV2 pair swaps + LP mint/burn */
  poolWatch?: boolean
  pools?: WatchedPool[]
  bridges?: WatchedBridge[]
  chainLogs?: WatchedChainLog[]
  /** Max extra chain events fired per poll (largest first) */
  maxPoolEventsPerTick?: number
  /** Completed blocks to wait before accepting an event (default: 2). */
  confirmations?: number
  /** Trusted UniV2/PulseX factory contracts for pool watches. */
  trustedPoolFactories?: readonly Address[]
  onPayment: (p: PaymentEvent) => void
  onStatus: (s: WatcherStatus) => void
  onError: (e: string) => void
}

export type WatcherStatus = {
  watching: boolean
  blockNumber: bigint | null
  lastPollAt: number | null
  /** How many RPC endpoints are configured */
  rpcCount: number
  poolWatch?: boolean
  poolCount?: number
}