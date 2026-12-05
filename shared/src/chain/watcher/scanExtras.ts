import {
  formatUnits,
  isAddress,
  type Address,
  type Hash,
  type PublicClient,
} from 'viem'
import {
  decodeSwapData,
  poolListensFor,
  quoteAmount,
  quotePairLeg,
  type WatchedPool,
} from '../pools'
import {
  bridgeBackupTokens,
  bridgeClaimKey,
  bridgeTransferSide,
  erc20TransferEvent,
  tokensBridgedEvent,
  tokensBridgingInitiatedEvent,
  type WatchedBridge,
} from '../bridges'
import { chainLogAmountFromArgs } from '../chainLogs'
import { burnEvent, mintEvent, swapEvent, ZERO_ADDRESS } from './abi'
import type { ChainLogRow } from './hydrate'
import { readTokenMeta } from './hydrate'
import type { PaymentEvent, WatcherOptions } from './types'

export type RememberFn = (
  id: string,
  hash: Hash,
  build: () =>
    | (PaymentEvent & { amount: number })
    | Promise<(PaymentEvent & { amount: number }) | null>,
) => Promise<void>

export type ExtrasScanHost = {
  client: PublicClient
  options: WatcherOptions
  pools: WatchedPool[]
  bridges: WatchedBridge[]
  chainLogs: ChainLogRow[]
  tokenMeta: Map<string, { decimals: number; symbol: string }>
  seen: Set<string>
  isSuccessfulTransaction(hash: Hash): Promise<boolean>
}

export async function scanExtras(
  host: ExtrasScanHost,
  fromBlock: bigint,
  toBlock: bigint,
): Promise<void> {
  type Cand = PaymentEvent & { amount: number }
  const candidates: Cand[] = []

  const remember: RememberFn = async (id, hash, build) => {
    if (host.seen.has(id)) return
    if (!(await host.isSuccessfulTransaction(hash))) return
    const next = await build()
    host.seen.add(id)
    if (!next) return
    candidates.push(next)
  }

  await collectPoolEvents(host, fromBlock, toBlock, remember)
  await collectBridgeEvents(host, fromBlock, toBlock, remember)
  await collectChainLogEvents(host, fromBlock, toBlock, remember)

  if (!candidates.length) return
  candidates.sort((a, b) => b.amount - a.amount)
  const cap = Math.max(1, host.options.maxPoolEventsPerTick ?? 6)
  for (const p of candidates.slice(0, cap)) {
    host.options.onPayment(p)
  }
}

async function collectPoolEvents(
  host: ExtrasScanHost,
  fromBlock: bigint,
  toBlock: bigint,
  remember: RememberFn,
): Promise<void> {
  for (const pool of host.pools) {
    if (poolListensFor(pool, 'swap')) {
      let logs: Array<{
        transactionHash?: Hash | null
        logIndex?: number | null
        blockNumber?: bigint | null
        data?: `0x${string}` | string
        args?: Record<string, unknown>
      }> = []
      try {
        logs = await host.client.getLogs({
          address: pool.address,
          event: swapEvent,
          fromBlock,
          toBlock,
        })
      } catch {
        logs = []
      }
      for (const log of logs) {
        if (!log.transactionHash || log.logIndex == null) continue
        const id = `${log.transactionHash}:pool:${pool.address}:${log.logIndex}`
        const args = log.args as {
          sender?: Address
          amount0In?: bigint
          amount1In?: bigint
          amount0Out?: bigint
          amount1Out?: bigint
          to?: Address
        }
        const amts =
          args.amount0In != null &&
          args.amount1In != null &&
          args.amount0Out != null &&
          args.amount1Out != null
            ? {
                amount0In: args.amount0In,
                amount1In: args.amount1In,
                amount0Out: args.amount0Out,
                amount1Out: args.amount1Out,
              }
            : decodeSwapData((log.data || '0x') as `0x${string}`)
        const sized = quoteAmount(pool, amts)
        if (pool.side === 'buy' && sized.side !== 'buy') continue
        if (pool.side === 'sell' && sized.side !== 'sell') continue
        if (sized.amountWei <= 0n) continue
        const amount = Number(formatUnits(sized.amountWei, pool.decimals))
        if (!Number.isFinite(amount) || amount < (pool.minAmount || 0)) continue
        await remember(id, log.transactionHash, () => ({
          id,
          hash: log.transactionHash!,
          from: args.sender || ZERO_ADDRESS,
          to: args.to || pool.address,
          amount,
          amountRaw: sized.amountWei,
          symbol: sized.quoteSymbol || pool.quoteSymbol,
          token: pool.quoteToken,
          blockNumber: log.blockNumber ?? fromBlock,
          timestamp: Date.now(),
          source: 'pool',
          poolLabel: pool.label,
          poolAddress: pool.address,
          poolSide: sized.side,
          eventKind: 'swap',
        }))
      }
    }

    for (const kind of ['mint', 'burn'] as const) {
      if (!poolListensFor(pool, kind)) continue
      const event = kind === 'mint' ? mintEvent : burnEvent
      let logs
      try {
        logs = await host.client.getLogs({
          address: pool.address,
          event,
          fromBlock,
          toBlock,
        })
      } catch {
        continue
      }
      for (const log of logs) {
        if (!log.transactionHash || log.logIndex == null) continue
        const id = `${log.transactionHash}:${kind}:${pool.address}:${log.logIndex}`
        const args = log.args as {
          sender?: Address
          amount0?: bigint
          amount1?: bigint
          to?: Address
        }
        const amount0 = args.amount0 ?? 0n
        const amount1 = args.amount1 ?? 0n
        const sized = quotePairLeg(pool, amount0, amount1)
        if (sized.amountWei <= 0n) continue
        const amount = Number(formatUnits(sized.amountWei, pool.decimals))
        if (!Number.isFinite(amount) || amount < (pool.minAmount || 0)) continue
        const side = kind === 'mint' ? 'add' : 'remove'
        await remember(id, log.transactionHash, () => ({
          id,
          hash: log.transactionHash!,
          from: args.sender || ZERO_ADDRESS,
          to: args.to || pool.address,
          amount,
          amountRaw: sized.amountWei,
          symbol: sized.quoteSymbol || pool.quoteSymbol,
          token: pool.quoteToken,
          blockNumber: log.blockNumber ?? fromBlock,
          timestamp: Date.now(),
          source: 'pool',
          poolLabel: pool.label,
          poolAddress: pool.address,
          poolSide: side,
          eventKind: kind,
        }))
      }
    }
  }
}

async function collectBridgeEvents(
  host: ExtrasScanHost,
  fromBlock: bigint,
  toBlock: bigint,
  remember: RememberFn,
): Promise<void> {
  for (const bridge of host.bridges) {
    const wantIn = bridge.direction === 'both' || bridge.direction === 'in'
    const wantOut = bridge.direction === 'both' || bridge.direction === 'out'
    const claimed = new Set<string>()
    const jobs: Array<{
      event: typeof tokensBridgedEvent | typeof tokensBridgingInitiatedEvent
      kind: 'bridge-in' | 'bridge-out'
      side: 'in' | 'out'
    }> = []
    if (wantIn) {
      jobs.push({
        event: tokensBridgedEvent,
        kind: 'bridge-in',
        side: 'in',
      })
    }
    if (wantOut) {
      jobs.push({
        event: tokensBridgingInitiatedEvent,
        kind: 'bridge-out',
        side: 'out',
      })
    }
    for (const job of jobs) {
      let logs
      try {
        logs = await host.client.getLogs({
          address: bridge.address,
          event: job.event,
          fromBlock,
          toBlock,
        })
      } catch {
        continue
      }
      for (const log of logs) {
        if (!log.transactionHash || log.logIndex == null) continue
        const args = log.args as {
          token?: Address
          recipient?: Address
          sender?: Address
          value?: bigint
        }
        const token = args.token
        if (!token) continue
        if (
          bridge.token &&
          token.toLowerCase() !== bridge.token.toLowerCase()
        ) {
          continue
        }
        const value = args.value ?? 0n
        if (value <= 0n) continue
        claimed.add(bridgeClaimKey(log.transactionHash, job.kind, token))
        const id = `${log.transactionHash}:${job.kind}:${bridge.address}:${log.logIndex}`
        await remember(id, log.transactionHash, async () => {
          const meta = await readTokenMeta(
            host.client,
            host.tokenMeta,
            token,
            {
              decimals: bridge.decimals,
              symbol: bridge.quoteSymbol,
            },
          )
          const amount = Number(formatUnits(value, meta.decimals))
          if (!Number.isFinite(amount) || amount < (bridge.minAmount || 0)) {
            return null
          }
          const party =
            job.kind === 'bridge-in'
              ? args.recipient || ZERO_ADDRESS
              : args.sender || ZERO_ADDRESS
          return {
            id,
            hash: log.transactionHash!,
            from: party,
            to: bridge.address,
            amount,
            amountRaw: value,
            symbol: meta.symbol,
            token,
            blockNumber: log.blockNumber ?? fromBlock,
            timestamp: Date.now(),
            source: 'pool',
            poolLabel: bridge.label,
            poolAddress: bridge.address,
            poolSide: job.side,
            eventKind: job.kind,
            triggerId: bridge.id,
          }
        })
      }
    }

    if (bridge.tokenTxBackup === false) continue
    const backupTokens = bridgeBackupTokens(bridge)
    for (const token of backupTokens) {
      let logs
      try {
        logs = await host.client.getLogs({
          address: token,
          event: erc20TransferEvent,
          fromBlock,
          toBlock,
        })
      } catch {
        continue
      }
      for (const log of logs) {
        if (!log.transactionHash || log.logIndex == null) continue
        const args = log.args as {
          from?: Address
          to?: Address
          value?: bigint
        }
        const from = args.from || ZERO_ADDRESS
        const to = args.to || ZERO_ADDRESS
        const side = bridgeTransferSide(from, to, bridge.address)
        if (!side) continue
        if (side === 'in' && !wantIn) continue
        if (side === 'out' && !wantOut) continue
        const value = args.value ?? 0n
        if (value <= 0n) continue
        const kind = side === 'in' ? 'bridge-in' : 'bridge-out'
        if (claimed.has(bridgeClaimKey(log.transactionHash, kind, token))) {
          continue
        }
        const id = `${log.transactionHash}:bridgetx:${kind}:${token}:${log.logIndex}`
        await remember(id, log.transactionHash, async () => {
          const meta = await readTokenMeta(
            host.client,
            host.tokenMeta,
            token,
            {
              decimals: bridge.decimals,
              symbol: bridge.quoteSymbol,
            },
          )
          const amount = Number(formatUnits(value, meta.decimals))
          if (!Number.isFinite(amount) || amount < (bridge.minAmount || 0)) {
            return null
          }
          claimed.add(bridgeClaimKey(log.transactionHash!, kind, token))
          return {
            id,
            hash: log.transactionHash!,
            from,
            to,
            amount,
            amountRaw: value,
            symbol: meta.symbol,
            token,
            blockNumber: log.blockNumber ?? fromBlock,
            timestamp: Date.now(),
            source: 'pool',
            poolLabel: `${bridge.label} · token tx`,
            poolAddress: bridge.address,
            poolSide: side,
            eventKind: kind,
            triggerId: bridge.id,
          }
        })
      }
    }
  }
}

async function collectChainLogEvents(
  host: ExtrasScanHost,
  fromBlock: bigint,
  toBlock: bigint,
  remember: RememberFn,
): Promise<void> {
  for (const row of host.chainLogs) {
    if (!row.abiEvent) continue
    let logs
    try {
      logs = await host.client.getLogs({
        address: row.address,
        event: row.abiEvent,
        fromBlock,
        toBlock,
      })
    } catch {
      continue
    }
    for (const log of logs) {
      if (!log.transactionHash || log.logIndex == null) continue
      const id = `${log.transactionHash}:log:${row.id}:${log.logIndex}`
      const args = (log.args || {}) as Record<string, unknown>
      const rawAmt = chainLogAmountFromArgs(args, row.amountArg)
      if (rawAmt == null) continue
      const amount =
        rawAmt === 0n && !row.amountArg
          ? 0
          : Number(formatUnits(rawAmt, row.decimals))
      if (!Number.isFinite(amount) || amount < (row.minAmount || 0)) continue
      const fromArg = args.from
      const toArg = args.to
      await remember(id, log.transactionHash, () => ({
        id,
        hash: log.transactionHash!,
        from:
          typeof fromArg === 'string' && isAddress(fromArg)
            ? fromArg
            : ZERO_ADDRESS,
        to:
          typeof toArg === 'string' && isAddress(toArg) ? toArg : row.address,
        amount,
        amountRaw: rawAmt,
        symbol: row.quoteSymbol,
        token: row.address,
        blockNumber: log.blockNumber ?? fromBlock,
        timestamp: Date.now(),
        source: 'pool',
        poolLabel: row.label,
        poolAddress: row.address,
        poolSide: 'all',
        eventKind: 'custom',
        triggerId: row.id,
      }))
    }
  }
}
