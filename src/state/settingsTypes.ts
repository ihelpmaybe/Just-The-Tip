import { type WatchedPool } from '../chain/pools'
import { type WatchedBridge } from '../chain/bridges'
import { type WatchedChainLog } from '../chain/chainLogs'
import {
  defaultRpcs,
  formatRpcList,
  type ChainKey,
} from '../chain/config'
import type { DeviceBackend } from '../device/controller'
import {
  type PatternDef,
  type PatternId,
} from '../utils/patterns'
import {
  defaultPatternPrices,
  defaultPatternRatings,
  defaultShipDisabledPatterns,
  type MenuSort,
  type PatternPrices,
  type PatternRatings,
  type ToyPatternPrices,
} from '../utils/pricing'
import { type SavedWallet } from './wallets'
import { type SavedToken } from './tokens'
import { type CoinRewardRule } from './coinRewards'
import { type ToyIdentityOverride } from '../utils/toyIdentity'
import type { DeviceToy } from '@pulsefans/domain/types/device'
import {
  defaultOverlayStyle,
  type OverlayStyle,
} from '../overlay'
import {
  defaultOverlayQr,
  type OverlayQr,
} from '../overlay/qrState'
import {
  defaultOverlayMenuStyle,
  type OverlayMenuStyle,
} from '../overlay/menuStyle'

export type { SavedWallet }
export type { SavedToken }
export type { ToyIdentityOverride }
export type { CoinRewardRule }

export type Saved = {
  chainKey: ChainKey
  receive: string
  /** Previously used receive addresses */
  savedWallets: SavedWallet[]
  /** Multi-line RPC list (one URL per line). Empty → chain defaults. */
  rpcList: string
  minAmount: number
  tokenAddress: string
  tokenDecimals: number
  tokenSymbol: string
  /** Previously used ERC‑20 tip configs */
  savedTokens: SavedToken[]
  /**
   * Per-coin tip reward matrix (CSV-managed).
   * Each enabled row is for sale in that coin and can unlock its pattern.
   */
  coinRewardRules: CoinRewardRule[]
  /**
   * Bridged stables the operator accepts as tips (lowercased addresses).
   * Accepted stables tip by USD and unlock painted majors — no paint chips.
   */
  acceptedStables: string[]
  /**
   * Selected tip-coin chips for painting / badge cycling (lowercased addresses).
   * Empty = nothing whitelisted. Not derived from coinRewardRules on reload.
   */
  paintCoinKeys: string[]
  /**
   * Tip coins the operator hid from the board (lowercased addresses).
   * Builtins stay available until dismissed; ensureBuiltin will not re-add these.
   */
  hiddenTipCoins: string[]
  /**
   * When true, watch extra chain events (PulseX pairs, OmniBridge, custom logs).
   * Amounts are sized in each trigger's quote token for the tip ladder.
   */
  poolWatch: boolean
  pools: WatchedPool[]
  bridges: WatchedBridge[]
  chainLogs: WatchedChainLog[]
  backend: DeviceBackend
  intifaceUrl: string
  lovenseLocalIp: string
  lovenseAppId: string
  nightMode: boolean
  /**
   * Unused in UI (Fake a tip is the test path). Kept so old settings JSON still loads.
   */
  dryRun: boolean
  queueGapMs: number
  maxQueue: number
  pollMs: number
  /**
   * Operator had Start watching on. Reload must resume the chain watcher
   * immediately — a show cannot wait on toys to finish GATT.
   */
  watchLive: boolean
  /** Epoch ms when the current watch stretch began (survives reload). */
  watchLiveSince: number
  /**
   * Operator had toys linked. Reload reconnects Connect / Bluetooth / Intiface
   * until they hit Disconnect (Connect itself stays running on the phone).
   */
  hardwareLive: boolean
  /** Selected pattern (menu default) */
  defaultPattern: PatternId
  /** Tip price per pattern id */
  patternPrices: PatternPrices
  /**
   * Per linked toy tip overrides (toyId → pattern → price).
   * Use when two performers / two of the same device charge differently.
   */
  toyPatternPrices: ToyPatternPrices
  /** Your rating 0–5 per pattern id */
  patternRatings: PatternRatings
  /** Pattern ids not used for tip matching */
  disabledPatterns: string[]
  /** Pattern ids highlighted (brighter) on tip menu export */
  featuredPatterns: string[]
  /** Toy ids excluded from buzz (Lovense / Intiface) */
  disabledToys: string[]
  /**
   * Per-toy motor subset (1-based indices). Missing id or empty = both/all.
   * Example: { "abc": [1] } buzzes only motor 1 on that Gemini.
   */
  toyMotorMasks: Record<string, number[]>
  /**
   * BLE / device id → model reassignment (advertised N0104 → Gemini, etc.).
   * Also keys like mac:aabbccddeeff when DeviceType reported a MAC.
   */
  toyIdentity: Record<string, ToyIdentityOverride>
  /**
   * Last linked hardware (Home + tip-menu tabs). Survives reload while
   * Bluetooth / Connect is still reconnecting. Catalog filter: ids stay out.
   */
  savedToys: DeviceToy[]
  /** Tip menu sort */
  menuSort: MenuSort
  /** Tip menu scale range in USD (what the operator typed, not the ladder) */
  menuUsdLo: number
  menuUsdHi: number
  /** Per-toy USD scale endpoints (active toy tab overrides the globals) */
  toyMenuUsd: Record<string, { lo: number; hi: number }>
  /**
   * Max vibration strength ceiling (1–8 Lovense scale) for the shared menu.
   * Per-toy overrides live in toyMaxVibe.
   */
  menuMaxVibe: number
  /** Per-toy max vibe (1–8). Missing toy → menuMaxVibe. */
  toyMaxVibe: Record<string, number>
  /**
   * Tip menu: when true, ignore toy ticks and show every pattern.
   * When false, filter by menuFilterToyIds (union of their channels).
   */
  menuFilterFullCatalog: boolean
  /** null = auto (currently connected hardware only). [] = none ticked. */
  menuFilterToyIds: string[] | null
  /** OBS / stream tip alert look */
  overlayStyle: OverlayStyle
  /** OBS tip QR panel look (address always synced from receive) */
  overlayQr: OverlayQr
  /** OBS tip-menu board look (always-on price list) */
  overlayMenu: OverlayMenuStyle
  /** User-created patterns (ids not in catalog) */
  customPatterns: PatternDef[]
  /** Built-in patterns you edited */
  patternOverrides: Record<string, PatternDef>
}

export const defaults: Saved = {
  chainKey: 'pulsechain',
  receive: '',
  savedWallets: [],
  rpcList: formatRpcList(defaultRpcs('pulsechain')),
  minAmount: 0,
  tokenAddress: '',
  tokenDecimals: 18,
  tokenSymbol: 'TOKEN',
  savedTokens: [],
  coinRewardRules: [],
  acceptedStables: [],
  paintCoinKeys: [],
  hiddenTipCoins: [],
  poolWatch: false,
  pools: [],
  bridges: [],
  chainLogs: [],
  backend: 'lovense',
  intifaceUrl: 'ws://127.0.0.1:12345',
  lovenseLocalIp: '',
  lovenseAppId: '',
  nightMode: true,
  dryRun: false,
  queueGapMs: 450,
  maxQueue: 64,
  pollMs: 4000,
  watchLive: false,
  watchLiveSince: 0,
  hardwareLive: true,
  defaultPattern: 'wave',
  patternPrices: defaultPatternPrices(),
  toyPatternPrices: {},
  patternRatings: defaultPatternRatings(),
  disabledPatterns: defaultShipDisabledPatterns(),
  featuredPatterns: [],
  disabledToys: [],
  toyMotorMasks: {},
  toyIdentity: {},
  savedToys: [],
  menuSort: 'duration-asc',
  menuUsdLo: 3.69,
  menuUsdHi: 55.55,
  toyMenuUsd: {},
  menuMaxVibe: 8,
  toyMaxVibe: {},
  menuFilterFullCatalog: false,
  menuFilterToyIds: null,
  overlayStyle: structuredClone(defaultOverlayStyle),
  overlayQr: structuredClone(defaultOverlayQr),
  overlayMenu: structuredClone(defaultOverlayMenuStyle),
  customPatterns: [],
  patternOverrides: {},
}
