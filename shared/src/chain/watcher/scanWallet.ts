import {
  formatEther,
  formatUnits,
  type Address,
  type Hash,
  type PublicClient,
} from 'viem'
import { transferEvent } from './abi'
import type { WatcherOptions } from './types'

export type WalletScanHost = {
  client: PublicClient
  options: WatcherOptions
  tipTokens: Array<{ address: Address; decimals: number; symbol: string }>
  seen: Set<string>
  isSuccessfulTransaction(hash: Hash): Promise<boolean>
}

export async function scanBlock(
  host: WalletScanHost,
  blockNumber: bigint,
): Promise<void> {
  const block = await host.client.getBlock({
    blockNumber,
    includeTransactions: true,
  })

  const receive = host.options.receiveAddress.toLowerCase()
  const minRaw = BigInt(Math.floor(host.options.minAmount * 1e18))

  for (const tx of block.transactions) {
    if (typeof tx === 'string') continue
    if (!tx.to || tx.to.toLowerCase() !== receive) continue
    if (tx.from.toLowerCase() === receive) continue
    if (tx.value < minRaw && host.options.minAmount > 0) {
      if (tx.value === 0n) continue
      if (tx.value < minRaw) continue
    }
    if (tx.value === 0n) continue

    const id = `${tx.hash}:native`
    if (host.seen.has(id)) continue
    if (!(await host.isSuccessfulTransaction(tx.hash))) continue

    const amount = Number(formatEther(tx.value))
    if (amount < host.options.minAmount) continue
    host.seen.add(id)

    host.options.onPayment({
      id,
      hash: tx.hash,
      from: tx.from,
      to: tx.to,
      amount,
      amountRaw: tx.value,
      symbol: host.options.nativeSymbol,
      token: null,
      blockNumber,
      timestamp: Number(block.timestamp) * 1000,
      source: 'wallet',
    })
  }
}

export async function scanTokenTransfers(
  host: WalletScanHost,
  fromBlock: bigint,
  toBlock: bigint,
): Promise<void> {
  if (!host.tipTokens.length) return

  const receive = host.options.receiveAddress

  for (const tipToken of host.tipTokens) {
    const token = tipToken.address
    const decimals = tipToken.decimals
    const symbol = tipToken.symbol

    let logs
    try {
      logs = await host.client.getLogs({
        address: token,
        event: transferEvent,
        args: { to: receive },
        fromBlock,
        toBlock,
      })
    } catch {
      continue
    }

    for (const log of logs) {
      if (!log.args.value || !log.args.from || !log.transactionHash) continue
      if (log.args.from.toLowerCase() === receive.toLowerCase()) continue
      const amount = Number(formatUnits(log.args.value, decimals))
      if (amount < host.options.minAmount) continue

      const id = `${log.transactionHash}:erc20:${token.toLowerCase()}:${log.logIndex}`
      if (host.seen.has(id)) continue
      if (!(await host.isSuccessfulTransaction(log.transactionHash))) continue
      host.seen.add(id)

      host.options.onPayment({
        id,
        hash: log.transactionHash,
        from: log.args.from,
        to: receive,
        amount,
        amountRaw: log.args.value,
        symbol,
        token,
        blockNumber: log.blockNumber ?? fromBlock,
        timestamp: Date.now(),
        source: 'wallet',
      })
    }
  }
}
