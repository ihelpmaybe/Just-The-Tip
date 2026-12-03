import { fallback, http, parseAbiItem, type Address, type Transport } from 'viem'

export const transferEvent = parseAbiItem(
  'event Transfer(address indexed from, address indexed to, uint256 value)',
)

/** Uniswap V2 / PulseX pair Swap */
export const swapEvent = parseAbiItem(
  'event Swap(address indexed sender, uint256 amount0In, uint256 amount1In, uint256 amount0Out, uint256 amount1Out, address indexed to)',
)

export const mintEvent = parseAbiItem(
  'event Mint(address indexed sender, uint amount0, uint amount1)',
)

export const burnEvent = parseAbiItem(
  'event Burn(address indexed sender, uint amount0, uint amount1, address indexed to)',
)

export const ZERO_ADDRESS =
  '0x0000000000000000000000000000000000000000' as Address

export function buildTransport(urls: string[]): Transport {
  const list = urls.map((u) => u.trim()).filter(Boolean)
  if (list.length === 0) {
    return http(undefined, { timeout: 20_000, retryCount: 2 })
  }
  if (list.length === 1) {
    return http(list[0], { timeout: 20_000, retryCount: 2 })
  }
  return fallback(
    list.map((u) => http(u, { timeout: 18_000, retryCount: 1 })),
    { rank: false },
  )
}