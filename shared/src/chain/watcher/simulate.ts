import type { Address, Hash } from 'viem'
import type { PaymentEvent } from './types'

/** Build a fake payment for local demo / dry run */
export function simulatePayment(
  to: Address,
  amount: number,
  symbol: string,
  force?: PaymentEvent['force'],
): PaymentEvent {
  const amountRaw = BigInt(Math.round(amount * 1e18))
  // React Native has no global `crypto.randomUUID` — build a 0x hash ourselves.
  const hex = () =>
    Math.floor(Math.random() * 0xffffffff)
      .toString(16)
      .padStart(8, '0')
  const hash =
    `0x${Array.from({ length: 8 }, hex).join('')}`.slice(0, 66) as Hash
  const sym = (symbol || '').trim() || 'PLS'
  return {
    id: `sim:${hash}`,
    hash,
    from: '0x0000000000000000000000000000000000000001',
    to,
    amount,
    amountRaw,
    symbol: sym,
    token: null,
    blockNumber: 0n,
    timestamp: Date.now(),
    source: 'wallet',
    ...(force ? { force } : {}),
  }
}