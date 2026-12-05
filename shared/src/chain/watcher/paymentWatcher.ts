import {
  createPublicClient,
  isAddress,
  type Address,
  type Hash,
  type PublicClient,
} from 'viem'
import type { WatchedPool } from '../pools'
import type { WatchedBridge } from '../bridges'
import { parseChainEventAbi } from '../chainLogs'
import { buildTransport, ZERO_ADDRESS } from './abi'
import {
  hydrateBridges,
  hydrateChainLogs,
  hydratePools,
  type ChainLogRow,
} from './hydrate'
import { scanExtras } from './scanExtras'
import { scanBlock, scanTokenTransfers } from './scanWallet'
import type { WatcherOptions } from './types'

export class PaymentWatcher {
  private client: PublicClient
  private options: WatcherOptions
  private timer: ReturnType<typeof setInterval> | null = null
  private lastBlock: bigint | null = null
  private seen = new Set<string>()
  private stopped = true
  private rpcCount: number
  private pools: WatchedPool[] = []
  private bridges: WatchedBridge[] = []
  private chainLogs: ChainLogRow[] = []
  private tokenMeta = new Map<string, { decimals: number; symbol: string }>()
  private receipts = new Map<Hash, Promise<boolean>>()
  private tipTokens: Array<{
    address: Address
    decimals: number
    symbol: string
  }> = []

  constructor(options: WatcherOptions) {
    this.options = options
    let urls = (options.rpcUrls || [])
      .map((u) => u.trim())
      .filter(Boolean)
    if (!urls.length) {
      urls = [...(options.chain.rpcUrls.default.http || [])]
    }
    this.rpcCount = urls.length || 1
    this.client = createPublicClient({
      chain: options.chain,
      transport: buildTransport(urls),
    })
    this.pools = options.poolWatch
      ? (options.pools || []).filter(
          (p) => isAddress(p.address) && p.enabled !== false,
        )
      : []
    this.bridges = options.poolWatch
      ? (options.bridges || []).filter(
          (b) => isAddress(b.address) && b.enabled !== false,
        )
      : []
    this.chainLogs = options.poolWatch
      ? (options.chainLogs || [])
          .filter((row) => isAddress(row.address) && row.enabled !== false)
          .map((row) => ({ ...row, abiEvent: parseChainEventAbi(row.eventAbi) }))
          .filter((row) => row.abiEvent)
      : []
    this.tipTokens = this.resolveTipTokens(options)
  }

  private resolveTipTokens(options: WatcherOptions) {
    const out: Array<{ address: Address; decimals: number; symbol: string }> =
      []
    const seen = new Set<string>()
    const push = (
      address: Address | undefined,
      decimals: number | undefined,
      symbol: string | undefined,
    ) => {
      if (!address || !isAddress(address)) return
      const key = address.toLowerCase()
      if (seen.has(key)) return
      seen.add(key)
      out.push({
        address,
        decimals:
          Number.isFinite(decimals) && (decimals as number) >= 0
            ? Math.min(36, Math.round(decimals as number))
            : 18,
        symbol: String(symbol || 'TOKEN').slice(0, 16) || 'TOKEN',
      })
    }
    for (const t of options.watchedTokens || []) {
      push(t.address, t.decimals, t.symbol)
    }
    push(options.tokenAddress, options.tokenDecimals, options.tokenSymbol)
    return out
  }

  get isWatching() {
    return !this.stopped
  }

  async start() {
    const walletOk =
      isAddress(this.options.receiveAddress) &&
      this.options.receiveAddress.toLowerCase() !== ZERO_ADDRESS
    const extrasOk =
      this.pools.length > 0 ||
      this.bridges.length > 0 ||
      this.chainLogs.length > 0
    if (!walletOk && !extrasOk) {
      throw new Error(
        'Enter a receive wallet and/or enable chain-event watching with at least one pool, bridge, or custom event',
      )
    }
    this.stopped = false
    this.seen.clear()
    this.receipts.clear()
    this.tokenMeta.clear()

    try {
      if (this.pools.length) {
        this.pools = await hydratePools(this.client, this.pools, this.options)
      }
      if (this.bridges.length) {
        this.bridges = await hydrateBridges(
          this.client,
          this.bridges,
          this.options,
        )
      }
      if (this.chainLogs.length) {
        this.chainLogs = await hydrateChainLogs(
          this.client,
          this.chainLogs,
          this.options,
        )
      }
      if (
        !walletOk &&
        !this.pools.length &&
        !this.bridges.length &&
        !this.chainLogs.length
      ) {
        throw new Error(
          'No verified PulseX pools, bridges, or custom events are enabled.',
        )
      }
      this.lastBlock = await this.client.getBlockNumber()
      this.emitStatus()
      await this.tick()
    } catch (e) {
      const message = e instanceof Error ? e.message : String(e)
      this.options.onError(message)
      this.stopped = true
      this.emitStatus()
      // Re-throw so callers (watchSession) do not report a successful start.
      throw e instanceof Error ? e : new Error(message)
    }

    const pollMs = this.options.pollMs ?? 4000
    this.timer = setInterval(() => {
      void this.tick()
    }, pollMs)
  }

  stop() {
    this.stopped = true
    if (this.timer) {
      clearInterval(this.timer)
      this.timer = null
    }
    this.emitStatus()
  }

  private emitStatus() {
    this.options.onStatus({
      watching: !this.stopped,
      blockNumber: this.lastBlock,
      lastPollAt: Date.now(),
      rpcCount: this.rpcCount,
      poolWatch:
        Boolean(this.options.poolWatch) &&
        (this.pools.length > 0 ||
          this.bridges.length > 0 ||
          this.chainLogs.length > 0),
      poolCount: this.pools.length,
    })
  }

  private async tick() {
    if (this.stopped) return
    try {
      const tip = await this.client.getBlockNumber()
      if (this.lastBlock === null) {
        this.lastBlock = tip
        this.emitStatus()
        return
      }

      const confirmations = BigInt(Math.max(0, this.options.confirmations ?? 2))
      const finalizedTip = tip - confirmations
      const from = this.lastBlock + 1n
      const to =
        finalizedTip - from > 25n ? this.lastBlock + 25n : finalizedTip

      if (to < from) {
        this.emitStatus()
        return
      }

      const walletOk =
        isAddress(this.options.receiveAddress) &&
        this.options.receiveAddress.toLowerCase() !== ZERO_ADDRESS

      const walletHost = {
        client: this.client,
        options: this.options,
        tipTokens: this.tipTokens,
        seen: this.seen,
        isSuccessfulTransaction: (hash: Hash) =>
          this.isSuccessfulTransaction(hash),
      }

      if (walletOk) {
        for (let n = from; n <= to; n++) {
          await scanBlock(walletHost, n)
          this.lastBlock = n
        }
        if (this.tipTokens.length) {
          await scanTokenTransfers(walletHost, from, to)
        }
      } else {
        this.lastBlock = to
      }

      if (this.pools.length || this.bridges.length || this.chainLogs.length) {
        await scanExtras(
          {
            client: this.client,
            options: this.options,
            pools: this.pools,
            bridges: this.bridges,
            chainLogs: this.chainLogs,
            tokenMeta: this.tokenMeta,
            seen: this.seen,
            isSuccessfulTransaction: (hash: Hash) =>
              this.isSuccessfulTransaction(hash),
          },
          from,
          to,
        )
      }

      this.emitStatus()
    } catch (e) {
      this.options.onError(e instanceof Error ? e.message : String(e))
    }
  }

  private async isSuccessfulTransaction(hash: Hash): Promise<boolean> {
    let result = this.receipts.get(hash)
    if (!result) {
      result = this.client
        .getTransactionReceipt({ hash })
        .then((receipt) => receipt.status === 'success')
        .catch(() => false)
      this.receipts.set(hash, result)
    }
    return result
  }
}
