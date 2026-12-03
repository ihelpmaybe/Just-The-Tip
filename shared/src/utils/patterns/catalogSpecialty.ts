/**
 * Vibration patterns from chain-haptic/src/menu.mjs (MENU).
 * Strength steps 0–8. Regenerated: scripts/import-chain-haptic-patterns.mjs
 */

import type { PatternDef } from './patternTypes'

/**
 * Gemini-themed names for dual-motor nipple clamps.
 * Motors stay synchronized (same waveform on M1+M2), gated to Gemini so
 * Edge / Dolce don't inherit titty / nipple puns.
 */
function syncedGeminiPun(
  id: string,
  name: string,
  blurb: string,
  price: number,
  strengths: number[],
  intervalMs = 400,
): PatternDef {
  return {
    id,
    name,
    blurb,
    price,
    tag: 'gemini',
    kind: 'pattern',
    timeSec: Math.max(1, Math.round((strengths.length * intervalMs) / 1000)),
    intervalMs,
    strengths,
    needs: ['multi'],
    forProducts: ['gemini'],
  }
}

export const GEMINI_PUN_PATTERNS: PatternDef[] = [
  // Mirrored (both motors same waveform) — keep the ones without a split twin.
  syncedGeminiPun('gemini-titty-sprinkles', 'Titty Sprinkles', 'soft sparkles · shared rhythm', 1500, [2, 3, 2, 4, 1, 0], 350),
  syncedGeminiPun('gemini-proof-of-tits', 'Proof of Tits', 'verified pulses · rise then settle', 2500, [2, 4, 6, 4, 2, 0]),
  syncedGeminiPun('gemini-double-staked', 'Double Staked', 'two steady holds · shared motor sync', 3500, [5, 5, 0, 6, 6, 0]),
  syncedGeminiPun('gemini-short-squeeze', 'Short Squeeze', 'quick pressure · sudden release', 12000, [3, 6, 8, 8, 4, 0], 300),
  syncedGeminiPun('gemini-staked-assets', 'Staked Assets', 'slow lock-in hold', 20000, [4, 6, 7, 7, 7, 3, 0], 500),
]

/**
 * Gemini patterns with independent M1 / M2 lanes (not mirrored).
 * strengths = loudest lane per beat (menu price / single-lane readers).
 * Product-gated to Gemini so prostate / dual vibes don't get nipple labels.
 */
function splitGeminiPun(
  id: string,
  name: string,
  blurb: string,
  price: number,
  m1: number[],
  m2: number[],
  intervalMs = 400,
): PatternDef {
  const n = Math.max(m1.length, m2.length)
  const lane1 = Array.from({ length: n }, (_, i) =>
    Math.max(0, Math.min(8, Math.round(Number(m1[i]) || 0))),
  )
  const lane2 = Array.from({ length: n }, (_, i) =>
    Math.max(0, Math.min(8, Math.round(Number(m2[i]) || 0))),
  )
  const strengths = lane1.map((a, i) => Math.max(a, lane2[i]!))
  return {
    id,
    name,
    blurb,
    price,
    tag: 'gemini',
    kind: 'pattern',
    timeSec: Math.max(1, Math.round((n * intervalMs) / 1000)),
    intervalMs,
    strengths,
    motorStrengths: [lane1, lane2],
    needs: ['multi'],
    forProducts: ['gemini'],
  }
}

export const GEMINI_SPLIT_PATTERNS: PatternDef[] = [
  splitGeminiPun(
    'gemini-crossfade',
    'Titty Arbitrage',
    'multi · two peaks · take the spread across M1/M2',
    4500,
    [8, 6, 4, 2, 0, 0],
    [0, 0, 2, 4, 6, 8],
    400,
  ),
  splitGeminiPun(
    'gemini-call-response',
    'Twin Validators',
    'multi · M1 proposes · M2 confirms',
    5500,
    [7, 0, 0, 0, 7, 0, 0],
    [0, 0, 5, 0, 0, 0, 6],
    320,
  ),
  splitGeminiPun(
    'gemini-lead-follow',
    'HEXy Twins',
    'multi · M2 trails M1 by one hex beat',
    6500,
    [2, 4, 6, 8, 6, 4, 0],
    [0, 2, 4, 6, 8, 6, 4],
    360,
  ),
  splitGeminiPun(
    'gemini-hot-cold',
    'Nipple Nodes',
    'multi · M1 warm hold · M2 cold taps',
    7500,
    [5, 5, 5, 5, 5, 5, 0],
    [0, 7, 0, 7, 0, 8, 0],
    340,
  ),
  splitGeminiPun(
    'gemini-scissor',
    'Liquidity Pair',
    'multi · crossing pool pressure',
    8500,
    [1, 3, 5, 7, 5, 3, 1, 0],
    [7, 5, 3, 1, 3, 5, 7, 0],
    350,
  ),
  splitGeminiPun(
    'gemini-stereo-ping',
    'Pulse Pair',
    'multi · left pulse · right pulse',
    9500,
    [8, 0, 6, 0, 8, 0],
    [0, 7, 0, 5, 0, 8],
    300,
  ),
  splitGeminiPun(
    'gemini-orbit',
    'Double HEX',
    'multi · phase-offset hex waves',
    11000,
    [2, 4, 6, 8, 6, 4, 2, 0],
    [6, 4, 2, 0, 2, 4, 6, 8],
    380,
  ),
  splitGeminiPun(
    'gemini-balance-trade',
    'Dual Liquidity',
    'multi · as one rises the other falls',
    13000,
    [8, 7, 5, 3, 1, 0],
    [0, 1, 3, 5, 7, 8],
    400,
  ),
  splitGeminiPun(
    'gemini-heartbeat-echo',
    'Pair of Assets',
    'multi · M1 lub-dub · M2 soft echo',
    15000,
    [0, 7, 3, 0, 7, 3, 0],
    [0, 0, 0, 4, 0, 0, 3],
    320,
  ),
  splitGeminiPun(
    'gemini-twin-peaks',
    'Double Yield',
    'multi · staggered twin climaxes',
    17000,
    [2, 5, 8, 5, 2, 0, 0, 0],
    [0, 0, 0, 2, 5, 8, 5, 0],
    360,
  ),
  splitGeminiPun(
    'gemini-desync',
    'Twin Pumps',
    'multi · desynced pump cadence',
    19000,
    [6, 6, 0, 6, 6, 0, 6, 0],
    [0, 4, 4, 0, 4, 4, 0, 4],
    300,
  ),
  splitGeminiPun(
    'gemini-clamp-release',
    'Pump & Clamp',
    'multi · M1 clamps · M2 flutters',
    21000,
    [8, 8, 8, 3, 8, 8, 0],
    [2, 5, 2, 6, 2, 5, 0],
    340,
  ),
  splitGeminiPun(
    'gemini-liquidity-imbalance',
    'Two Nodes One Chain',
    'multi · uneven node pressure',
    24000,
    [3, 6, 8, 6, 3, 0],
    [7, 4, 1, 4, 7, 0],
    380,
  ),
  splitGeminiPun(
    'gemini-l-solo',
    'L/Rug Pull',
    'multi · left rugs · right silent',
    8000,
    [0, 5, 7, 5, 0, 6, 0],
    [0, 0, 0, 0, 0, 0, 0],
    320,
  ),
  splitGeminiPun(
    'gemini-r-solo',
    'R/Rug Pull',
    'multi · right rugs · left silent',
    8000,
    [0, 0, 0, 0, 0, 0, 0],
    [0, 5, 7, 5, 0, 6, 0],
    320,
  ),
]

/**
 * Stablecoin / peg thrusting puns for Solace-class toys.
 * intervalMs stays ≥1400 so Connect specialty holds survive (no LED blink).
 */
function thrustPegPun(
  id: string,
  name: string,
  blurb: string,
  price: number,
  strengths: number[],
  intervalMs = 1600,
): PatternDef {
  return {
    id,
    name,
    blurb,
    price,
    tag: 'peg',
    kind: 'pattern',
    timeSec: Math.max(1, Math.round((strengths.length * intervalMs) / 1000)),
    intervalMs: Math.max(1400, intervalMs),
    strengths,
    needs: ['thrust'],
  }
}

export const STABLECOIN_THRUST_PATTERNS: PatternDef[] = [
  thrustPegPun('peg-hard', 'Hard Peg', 'thrust · locked deep stroke', 3000, [5, 7, 8, 7, 5, 0]),
  thrustPegPun('peg-pegged-hard', 'Pegged Hard', 'thrust · firm hold then release', 4500, [7, 8, 8, 4, 0]),
  thrustPegPun('peg-maintain', 'Maintain the Peg', 'thrust · steady mid stroke', 5500, [4, 5, 5, 4, 0], 1800),
  thrustPegPun('peg-dont-depeg', 'Don’t Depeg', 'thrust · refuse the drop', 6500, [6, 7, 8, 8, 7, 0]),
  thrustPegPun('peg-recovery', 'Peg Recovery', 'thrust · climb back to par', 7500, [2, 4, 6, 8, 0], 1800),
  thrustPegPun('peg-pressure', 'Peg Pressure', 'thrust · rising pressure pulses', 8500, [0, 6, 0, 7, 0, 8, 0], 1500),
  thrustPegPun('peg-backed-hard', 'Backed Hard', 'thrust · collateral max hold', 10000, [8, 8, 8, 5, 0]),
  thrustPegPun('peg-fully-backed', 'Fully Backed', 'thrust · full-depth reserve stroke', 12000, [5, 7, 8, 8, 6, 0], 1700),
  thrustPegPun('peg-mint-thrust', 'Mint & Thrust', 'thrust · mint pulse then drive', 14000, [0, 8, 0, 7, 0, 8, 0], 1500),
  thrustPegPun('peg-stable-thrust', 'Stable Thrust', 'thrust · even stable cadence', 16000, [4, 6, 4, 6, 4, 0]),
  thrustPegPun('peg-pegorithm', 'Pegorithm', 'thrust · algorithmic rhythm', 18000, [2, 5, 2, 7, 2, 8, 0], 1500),
  thrustPegPun('peg-tethered-tight', 'Tethered Tight', 'thrust · short deep clamps', 20000, [7, 7, 3, 7, 7, 0], 1500),
  thrustPegPun('peg-dai-harder', 'DAI Harder', 'thrust · harder each beat', 22500, [3, 5, 7, 8, 8, 0], 1700),
  thrustPegPun('peg-one-buck-fuck', 'One Buck Peg', 'thrust · dollar-peg punch', 25000, [0, 8, 8, 0, 8, 0], 1500),
  thrustPegPun('peg-thrust-to-par', 'Thrust to Par', 'thrust · climb until $1', 27500, [1, 3, 5, 7, 8, 0], 1800),
  thrustPegPun('peg-emergency-repeg', 'Emergency Repeg', 'thrust · crash · snap back', 30000, [8, 0, 0, 8, 8, 0], 1500),
  thrustPegPun('peg-proof-of-peg', 'Proof of Peg', 'thrust · verified hold at par', 32500, [5, 5, 8, 8, 5, 0]),
  thrustPegPun('peg-proof-of-backing', 'Proof of Backing', 'thrust · reserves on display', 35000, [4, 6, 8, 6, 8, 0], 1700),
  thrustPegPun('peg-one-or-bust', '$1 or Bust', 'thrust · all-in to one dollar', 40000, [2, 4, 6, 8, 8, 8, 0], 1600),
  thrustPegPun('peg-federal-pegserve', 'Federal Pegserve', 'thrust · central bank stroke', 45000, [3, 5, 7, 7, 5, 3, 0], 1800),
]

/**
 * Vibe-catalog puns — single-motor friendly (empty needs = any vibrating toy).
 */
function vibePun(
  id: string,
  name: string,
  blurb: string,
  price: number,
  strengths: number[],
  intervalMs = 400,
): PatternDef {
  return {
    id,
    name,
    blurb,
    price,
    tag: 'vibe',
    kind: 'pattern',
    timeSec: Math.max(1, Math.round((strengths.length * intervalMs) / 1000)),
    intervalMs,
    strengths,
    needs: [],
  }
}

export const VIBE_PUN_PATTERNS: PatternDef[] = [
  vibePun('vibe-proof-of-vibe', 'Proof of Vibe', 'verified soft-to-firm pulses', 2000, [2, 4, 5, 4, 2, 0]),
  vibePun('vibe-high-frequency', 'High Frequency', 'fast ticks · trading cadence', 3500, [0, 5, 0, 5, 0, 6, 0, 6, 0], 220),
  vibePun('vibe-volatility-spike', 'Volatility Spike', 'calm · sudden spike · settle', 5000, [2, 2, 8, 2, 0], 350),
  vibePun('vibe-staked-vibes', 'Staked Vibes', 'locked mid hold · yield drip', 6500, [3, 5, 6, 5, 4, 2, 0], 450),
  vibePun('vibe-genesis-vibe', 'Genesis Vibe', 'first block · warm climb', 8000, [1, 2, 4, 6, 7, 0]),
  vibePun('vibe-vibrafi', 'VibraFi', 'yield farm rhythm', 10000, [3, 5, 3, 6, 3, 7, 0], 360),
  vibePun('vibe-vibrax', 'VibraX', 'cross-chain buzz swap', 12000, [0, 6, 4, 0, 7, 5, 0], 320),
  vibePun('vibe-pump-and-buzz', 'Pump & Buzz', 'pump then buzz dump', 14000, [2, 5, 8, 0, 6, 0], 300),
  vibePun('vibe-vibe-squeeze', 'Vibe Squeeze', 'compress · pop · release', 16000, [3, 6, 8, 8, 2, 0], 300),
  vibePun('vibe-vibenomics', 'Vibenomics', 'compounding little waves', 18000, [2, 3, 5, 4, 6, 5, 7, 6, 0], 380),
  vibePun('vibe-decentralized-vibes', 'Decentralized Vibes', 'many soft nodes · one wave', 22000, [3, 4, 3, 5, 3, 4, 0]),
  vibePun('vibe-permissionless', 'Permissionless Vibration', 'open access · hard finish', 26000, [3, 5, 7, 8, 6, 8, 4, 0], 350),
]

/**
 * Crypto slang that maps cleanly to a physical vibe shape.
 * Vibe-only so Domi / Lush / etc. all see them.
 */
function cryptoPun(
  id: string,
  name: string,
  blurb: string,
  price: number,
  strengths: number[],
  intervalMs = 400,
): PatternDef {
  return {
    id,
    name,
    blurb,
    price,
    tag: 'crypto',
    kind: 'pattern',
    timeSec: Math.max(1, Math.round((strengths.length * intervalMs) / 1000)),
    intervalMs,
    strengths,
    needs: [],
  }
}

export const CRYPTO_PUN_PATTERNS: PatternDef[] = [
  cryptoPun('crypto-god-candle', 'God Candle', 'sudden huge ramp to max', 3000, [1, 2, 4, 8, 8, 0], 300),
  cryptoPun('crypto-green-dildo', 'Green Candle', 'tall repeated green spikes', 4000, [0, 8, 0, 8, 0, 8, 0], 280),
  cryptoPun('crypto-pump-dump', 'Pump & Dump', 'rise hard · fall hard', 5000, [2, 5, 8, 8, 2, 0], 320),
  cryptoPun('crypto-rug-pull', 'Rug Pull', 'max hold · instant drop', 6000, [8, 8, 8, 0, 0], 300),
  cryptoPun('crypto-slow-rug', 'Slow Rug', 'gradual fade to nothing', 7000, [8, 6, 4, 2, 1, 0], 450),
  cryptoPun('crypto-short-squeeze-vibe', 'Squeeze Play', 'tighter · faster · pop', 8000, [3, 5, 6, 7, 8, 8, 0], 260),
  cryptoPun('crypto-liq-cascade', 'Liquidation Cascade', 'escalating repeated hits', 9000, [3, 0, 5, 0, 7, 0, 8, 0, 6, 0], 260),
  cryptoPun('crypto-full-liq', 'Full Liquidation', 'one brutal wipeout', 10000, [8, 8, 8, 8, 1, 0], 350),
  cryptoPun('crypto-dead-cat', 'Dead Cat Bounce', 'drop · surprise comeback', 11000, [7, 1, 0, 5, 3, 0], 340),
  cryptoPun('crypto-long-wick', 'Long Wick', 'one sharp extended peak', 12000, [2, 8, 2, 0], 300),
  cryptoPun('crypto-stop-hunt', 'Stop Hunt', 'tease near peaks · fakeout', 13000, [4, 7, 4, 7, 3, 0], 320),
  cryptoPun('crypto-breakout', 'Breakout', 'sudden intensity jump', 14000, [3, 3, 3, 8, 8, 0], 350),
  cryptoPun('crypto-blow-off', 'Blow-Off Top', 'violent final crescendo', 15000, [4, 5, 6, 8, 8, 8, 0], 300),
  cryptoPun('crypto-volatility', 'Volatility', 'chaotic intensity swings', 16000, [2, 7, 3, 8, 1, 6, 0], 280),
  cryptoPun('crypto-dca', 'DCA', 'even spaced repeated hits', 17000, [0, 4, 0, 5, 0, 6, 0, 5, 0], 400),
  cryptoPun('crypto-halving', 'Halving', 'intensity halves each cycle', 18000, [8, 8, 4, 4, 2, 2, 0], 400),
  cryptoPun('crypto-compounding', 'Compounding', 'every cycle gets stronger', 19000, [2, 3, 4, 5, 6, 7, 8, 0], 360),
  cryptoPun('crypto-rebase', 'Rebase', 'reset baseline · climb again', 20000, [5, 6, 2, 5, 6, 2, 0], 380),
  cryptoPun('crypto-gas-wars', 'Gas Wars', 'frantic rapid pulses', 22000, [6, 7, 6, 8, 6, 8, 0], 200),
  cryptoPun('crypto-block-reward', 'Block Reward', 'pause · burst · pause', 24000, [0, 0, 8, 0, 0, 8, 0], 350),
  cryptoPun('crypto-flash-loan', 'Flash Loan', 'very short max blast', 26000, [0, 8, 0], 250),
  cryptoPun('crypto-100x', '100x Leverage', 'absurdly aggressive', 28000, [8, 8, 7, 8, 8, 6, 0, 8, 0], 260),
  cryptoPun('crypto-max-slip', 'Maximum Slippage', 'irregular sliding intensity', 30000, [7, 5, 8, 3, 6, 2, 0], 300),
  cryptoPun('crypto-price-discovery', 'Price Discovery', 'unpredictable climb', 32000, [2, 5, 3, 7, 4, 8, 0], 340),
  cryptoPun('crypto-capitulation', 'Capitulation', 'brutal peak then collapse', 34000, [6, 8, 8, 8, 1, 0], 350),
  cryptoPun('crypto-full-send', 'Full Send', 'straight to max', 36000, [8, 8, 8, 8, 8, 0], 300),
  cryptoPun('crypto-ath', 'ATH', 'all-time high hold', 38000, [7, 8, 8, 8, 0], 400),
  cryptoPun('crypto-new-ath', 'New ATH', 'beats prior peak each cycle', 40000, [5, 6, 7, 8, 8, 0], 360),
  cryptoPun('crypto-exit-liq', 'Exit Liquidity', 'premium whale exit pattern', 42000, [4, 6, 8, 8, 3, 0], 380),
  cryptoPun('crypto-whale-alert', 'Whale Alert', 'huge sudden burst', 45000, [0, 0, 8, 8, 0], 300),
  cryptoPun('crypto-hard-fork', 'Hard Fork', 'split · hard new path', 16000, [5, 5, 0, 7, 7, 0], 350),
  cryptoPun('crypto-full-node', 'Full Node', 'steady full-stack hold', 18000, [5, 6, 7, 7, 7, 6, 5, 0], 450),
  cryptoPun('crypto-pos', 'Proof of Stake', 'lock in · earn the drip', 20000, [4, 5, 6, 6, 5, 3, 0], 420),
  cryptoPun('crypto-degen-mode', 'Degen Mode', 'no brakes · full degen', 50000, [7, 8, 6, 8, 7, 8, 0], 240),
]

/**
 * Rotate-catalog puns for Nora-class spinning toys.
 * intervalMs stays ≥1400 so Connect specialty holds survive.
 */
function rotatePun(
  id: string,
  name: string,
  blurb: string,
  price: number,
  strengths: number[],
  intervalMs = 1600,
): PatternDef {
  return {
    id,
    name,
    blurb,
    price,
    tag: 'spin',
    kind: 'pattern',
    timeSec: Math.max(1, Math.round((strengths.length * intervalMs) / 1000)),
    intervalMs: Math.max(1400, intervalMs),
    strengths,
    needs: ['rotate'],
  }
}

export const ROTATE_PUN_PATTERNS: PatternDef[] = [
  rotatePun('spin-cycle', 'Spin Cycle', 'rotate · wash-rinse cadence', 3000, [4, 6, 4, 6, 0]),
  rotatePun('spin-proof-of-spin', 'Proof of Spin', 'rotate · verified continuous spin', 4500, [5, 5, 6, 5, 0]),
  rotatePun('spin-full-circle', 'Full Circle', 'rotate · complete lap then rest', 5500, [3, 5, 7, 5, 3, 0], 1700),
  rotatePun('spin-around-the-block', 'Around the Block', 'rotate · lap · pause · lap', 6500, [6, 6, 0, 6, 6, 0], 1500),
  rotatePun('spin-sector-rotation', 'Sector Rotation', 'rotate · shift between speeds', 8000, [3, 6, 3, 7, 3, 0], 1700),
  rotatePun('spin-supercycle', 'Supercycle', 'rotate · long macro climb', 10000, [2, 4, 6, 8, 8, 0], 1800),
  rotatePun('spin-perpetual-motion', 'Perpetual Motion', 'rotate · never-stop mid spin', 12000, [5, 6, 5, 6, 5, 0]),
  rotatePun('spin-infinite-loop', 'Infinite Loop', 'rotate · looped on/off forever feel', 14000, [0, 6, 0, 8, 0, 6, 0, 8, 0], 1500),
  rotatePun('spin-liquidity-loop', 'Liquidity Loop', 'rotate · smooth closed circuit', 16000, [4, 5, 6, 5, 4, 0], 1700),
  rotatePun('spin-token-tornado', 'Token Tornado', 'rotate · spin up · hold · unravel', 18000, [3, 5, 7, 8, 4, 0], 1600),
  rotatePun('spin-vortex', 'Vortex', 'rotate · hard center pull', 20000, [6, 7, 8, 8, 5, 0]),
  rotatePun('spin-death-spiral', 'Death Spiral', 'rotate · accelerate into the drop', 25000, [2, 4, 6, 8, 8, 0, 0], 1500),
  rotatePun('spin-corkscrew', 'Corkscrew', 'rotate · twist in · twist out', 27500, [5, 7, 5, 7, 5, 0], 1500),
  rotatePun('spin-high-turnover', 'High Turnover', 'rotate · quick trade flips', 30000, [0, 8, 0, 8, 0, 7, 0], 1500),
  rotatePun('spin-full-360', 'Full 360', 'rotate · one hard full turn', 35000, [5, 7, 8, 8, 8, 4, 0], 1800),
]

/**
 * Roman Storm / Tornado Cash / privacy-dev shortlist.
 * Rotate-only tribute — Nora-class spinning toys.
 */
function stormSpin(
  id: string,
  name: string,
  blurb: string,
  price: number,
  strengths: number[],
  intervalMs = 1600,
): PatternDef {
  return {
    id,
    name,
    blurb,
    price,
    tag: 'storm',
    kind: 'pattern',
    timeSec: Math.max(1, Math.round((strengths.length * intervalMs) / 1000)),
    intervalMs: Math.max(1400, intervalMs),
    strengths,
    needs: ['rotate'],
  }
}

export const ROMAN_STORM_PATTERNS: PatternDef[] = [
  stormSpin('storm-zk-whirl', 'ZK Whirl', 'rotate · zero-knowledge spin', 4000, [4, 5, 6, 5, 0]),
  stormSpin(
    'storm-open-source',
    'Open Source Spin',
    'rotate · can’t be switched off',
    5500,
    [5, 6, 5, 7, 6, 5, 4, 0],
    1550,
  ),
  stormSpin('storm-peppersec', 'PepperSec', 'rotate · dev-shop cadence', 7000, [4, 4, 6, 7, 6, 4, 3, 0], 1650),
  stormSpin('storm-non-custodial', 'Hands Off', 'rotate · never hold the asset', 8500, [4, 7, 3, 7, 4, 6, 0]),
  stormSpin(
    'storm-privacy-pool',
    'Deposit Whirl',
    'rotate · deposit · spin · exit',
    10000,
    [2, 4, 6, 8, 4, 0],
    1600,
  ),
  stormSpin('storm-immutable', 'Locked Forever', 'rotate · locked forever spin', 12500, [7, 7, 7, 6, 7, 7, 0]),
  stormSpin('storm-tornado-cash', 'Storm Cell', 'rotate · classic mixer whirl', 15000, [2, 4, 6, 7, 8, 5, 3, 0], 1550),
  stormSpin('storm-roman-storm', "Roman's Storm", 'rotate · Seattle whirlwind', 18000, [6, 7, 6, 7, 5, 0]),
  stormSpin('storm-deadlock', 'Hung Jury', 'rotate · split · spin again', 22000, [0, 6, 0, 7, 0, 8, 0], 1500),
  stormSpin(
    'storm-proof-of-privacy',
    'Proof of Privacy',
    'rotate · verified anonymous lap',
    26000,
    [3, 5, 7, 7, 5, 0],
    1700,
  ),
  stormSpin(
    'storm-unlicensed-spin',
    'Unlicensed Spin',
    'rotate · off-book transmitter',
    30000,
    [2, 4, 5, 7, 8, 8, 2, 0],
    1500,
  ),
  stormSpin('storm-circuit-loop', 'Round Trip', 'rotate · delist · relist cadence', 34000, [5, 4, 7, 4, 5, 6, 4, 0], 1750),
]

/**
 * Richard Heart / HEX / Pulse shortlist.
 * Vibe lines stay vibe-only; spin/watch lines stay rotate-gated.
 */
function rhVibe(
  id: string,
  name: string,
  blurb: string,
  price: number,
  strengths: number[],
  intervalMs = 400,
): PatternDef {
  return {
    id,
    name,
    blurb,
    price,
    tag: 'richard',
    kind: 'pattern',
    timeSec: Math.max(1, Math.round((strengths.length * intervalMs) / 1000)),
    intervalMs,
    strengths,
    needs: [],
  }
}

function rhSpin(
  id: string,
  name: string,
  blurb: string,
  price: number,
  strengths: number[],
  intervalMs = 1600,
): PatternDef {
  return {
    id,
    name,
    blurb,
    price,
    tag: 'richard',
    kind: 'pattern',
    timeSec: Math.max(1, Math.round((strengths.length * intervalMs) / 1000)),
    intervalMs: Math.max(1400, intervalMs),
    strengths,
    needs: ['rotate'],
  }
}

export const RICHARD_HEART_PATTERNS: PatternDef[] = [
  rhVibe('rh-richard-hard', 'Richard Hard', 'firm hold · no soft landing', 2500, [6, 7, 7, 6, 0]),
  rhVibe('rh-heart-throbber', 'Heart Throbber', 'heavy pulse · throb cadence', 4000, [0, 7, 0, 7, 0, 8, 0], 320),
  rhVibe('rh-richard-goes-brrrr', 'Richard Goes Brrrr', 'machine-gun buzz run', 5500, [5, 6, 5, 7, 5, 8, 0], 220),
  rhVibe('rh-hexual-heartbeat', 'HEXual Heartbeat', 'hexed lub-dub · climb', 7000, [2, 5, 2, 6, 2, 7, 0], 360),
  rhVibe('rh-hex-me-harder', 'HEX Me Harder', 'each beat hits harder', 9000, [3, 5, 7, 8, 8, 0], 350),
  rhVibe('rh-pulse-my-heart', 'Pulse My Heart', 'pulsechain heartbeat', 11000, [0, 5, 0, 8, 0, 6, 0, 7, 0], 300),
  rhVibe('rh-hard-pulsex', 'Hard PulseX', 'swap hard · hold the peak', 13000, [4, 7, 8, 8, 5, 0]),
  rhVibe('rh-pulsechain-reaction', 'PulseChain Reaction', 'cascade · chain reaction climb', 16000, [2, 4, 6, 8, 6, 8, 0], 340),
  rhVibe('rh-proof-of-heart', 'Proof of Heart', 'verified soft-to-firm heart', 18000, [2, 4, 6, 5, 3, 0]),
  rhVibe('rh-enigma-machine', 'Enigma Machine', 'cipher pulses · decode finish', 24000, [2, 0, 4, 0, 6, 0, 8, 0, 7, 0], 320),
  rhVibe('rh-proof-of-flex', 'Proof of Flex', 'luxury climb · flex hold', 28000, [3, 5, 7, 8, 8, 6, 0], 380),
  rhSpin('rh-spin-cycle', 'Richard’s Spin Cycle', 'rotate · rinse · repeat', 6500, [4, 6, 5, 7, 4, 6, 0], 1550),
  rhSpin('rh-perpetual-richard', 'Perpetual Richard', 'rotate · never-stop mid spin', 12000, [6, 5, 7, 5, 6, 5, 0]),
  rhSpin('rh-automatic-movement', 'Automatic Movement', 'rotate · self-winding rhythm', 15000, [3, 5, 6, 5, 3, 0], 1700),
  rhSpin('rh-555-rpm', '555 RPM', 'rotate · redline spin hold', 22000, [6, 7, 8, 8, 8, 0], 1500),
]

/**
 * Gary Gensler / SEC / enforcement shortlist.
 * Vibe · rotate · thrust stay correctly gated by toy family.
 */
function ggVibe(
  id: string,
  name: string,
  blurb: string,
  price: number,
  strengths: number[],
  intervalMs = 400,
): PatternDef {
  return {
    id,
    name,
    blurb,
    price,
    tag: 'gensler',
    kind: 'pattern',
    timeSec: Math.max(1, Math.round((strengths.length * intervalMs) / 1000)),
    intervalMs,
    strengths,
    needs: [],
  }
}

function ggSpin(
  id: string,
  name: string,
  blurb: string,
  price: number,
  strengths: number[],
  intervalMs = 1600,
): PatternDef {
  return {
    id,
    name,
    blurb,
    price,
    tag: 'gensler',
    kind: 'pattern',
    timeSec: Math.max(1, Math.round((strengths.length * intervalMs) / 1000)),
    intervalMs: Math.max(1400, intervalMs),
    strengths,
    needs: ['rotate'],
  }
}

function ggThrust(
  id: string,
  name: string,
  blurb: string,
  price: number,
  strengths: number[],
  intervalMs = 1600,
): PatternDef {
  return {
    id,
    name,
    blurb,
    price,
    tag: 'gensler',
    kind: 'pattern',
    timeSec: Math.max(1, Math.round((strengths.length * intervalMs) / 1000)),
    intervalMs: Math.max(1400, intervalMs),
    strengths,
    needs: ['thrust'],
  }
}

export const GARY_GENSLER_PATTERNS: PatternDef[] = [
  ggVibe('gg-secstasy', 'SECstasy', 'regulatory bliss · rising waves', 2500, [2, 4, 6, 7, 5, 0]),
  ggVibe('gg-tease-desist', 'Tease & Desist', 'soft tease · hard stop', 3500, [3, 5, 3, 0, 6, 0], 320),
  ggVibe('gg-vibrate-desist', 'Vibrate & Desist', 'buzz · cease · buzz again', 4500, [0, 7, 0, 0, 7, 0], 300),
  ggVibe('gg-gary-goes-brrrr', 'Gary Goes Brrrr', 'enforcement machine-gun', 5500, [4, 7, 5, 8, 6, 7, 8, 0], 200),
  ggVibe('gg-unregistered', 'Unregistered Stimulation', 'off-book buzz · no filing', 7000, [3, 5, 3, 6, 4, 0]),
  ggVibe('gg-reg-by-stim', 'Regulation by Stimulation', 'enforce through the vibe', 8500, [2, 4, 6, 4, 7, 0], 360),
  ggVibe('gg-howey-hard', 'Howey Hard', 'pass the test · hard hold', 10000, [4, 6, 8, 8, 5, 0]),
  ggVibe('gg-pass-the-howey', 'Pass the Howey', 'four-prong climb to pass', 12000, [1, 3, 5, 7, 8, 6, 0], 380),
  ggVibe('gg-expectation', 'Expectation of Pleasure', 'soft promise · efforts of others', 14000, [3, 4, 5, 6, 5, 0], 420),
  ggVibe('gg-wells-notice', 'Gary’s Wells Notice', 'served · respond · peak', 16000, [0, 5, 0, 7, 0, 8, 0], 340),
  ggVibe('gg-full-disclosure', 'Full Disclosure', 'leave nothing undisclosed', 18000, [4, 5, 6, 7, 8, 0]),
  ggVibe('gg-best-execution', 'Best Execution', 'optimal path · clean finish', 20000, [3, 5, 7, 6, 8, 0], 360),
  ggVibe('gg-t69', 'T+69', 'settlement delayed · spicy', 22000, [2, 4, 2, 6, 2, 8, 0], 300),
  ggVibe('gg-reg-pressure', 'Regulatory Pressure', 'rising pressure pulses', 25000, [2, 4, 6, 7, 8, 8, 7, 5, 0], 340),
  ggVibe('gg-enforcement-mode', 'Enforcement Mode', 'steady hard compliance hold', 28000, [7, 7, 8, 7, 6, 7, 0]),
  ggSpin('gg-gensleration', 'Gensleration', 'rotate · next-gen enforcement spin', 6000, [4, 6, 5, 7, 0]),
  ggSpin('gg-sector-rotation', 'SECtor Rotation', 'rotate · sector shift cadence', 9000, [3, 5, 3, 6, 4, 7, 3, 0], 1650),
  ggSpin('gg-gary-spin-cycle', 'Gary’s Spin Cycle', 'rotate · rinse the market', 13000, [6, 4, 8, 4, 6, 0], 1500),
  ggSpin('gg-reg-death-spiral', 'Regulatory Death Spiral', 'rotate · accelerate into the drop', 30000, [1, 2, 4, 6, 8, 8, 7, 0], 1400),
  ggThrust('gg-thrust-desist', 'Thrust & Desist', 'thrust · full stroke then cease', 15000, [0, 8, 0, 0, 8, 0], 1500),
]

/**
 * Specialty catalogs by toy family (separate from vibe CATALOG_PATTERNS).
 *
 * Keep each family SHORT and high-contrast. intervalMs >= 1400 so Connect
 * holds survive (no short LED blink) and thicken does not smear shapes.
 * Archetypes per family: soft · pulse · climb/hold · (optional dual L/R or combo).
 */
export const FEATURE_FOCUS_PATTERNS: PatternDef[] = [
  // —— Thrust (Solace) —— 4 clear feels + 1 dual
  {
    id: 'fx-thrust-soft',
    name: 'Soft stroke',
    blurb: 'thrust · gentle steady in-out',
    price: 2500,
    tag: 'feature',
    kind: 'pattern',
    timeSec: 8,
    intervalMs: 1600,
    strengths: [3, 3, 3, 3, 0],
    needs: ['thrust'],
  },
  {
    id: 'fx-thrust-staccato',
    name: 'Thrust pulse',
    blurb: 'thrust · full stroke then rest',
    price: 7000,
    tag: 'feature',
    kind: 'pattern',
    timeSec: 10,
    intervalMs: 1500,
    strengths: [0, 8, 0, 8, 0, 8, 0],
    needs: ['thrust'],
  },
  {
    id: 'fx-thrust-swell',
    name: 'Thrust climb',
    blurb: 'thrust · slow depth climb',
    price: 12000,
    tag: 'feature',
    kind: 'pattern',
    timeSec: 11,
    intervalMs: 1900,
    strengths: [1, 3, 4, 6, 7, 8, 0],
    needs: ['thrust'],
  },
  {
    id: 'fx-thrust-hold',
    name: 'Depth hold',
    blurb: 'thrust · deep press then drop',
    price: 15000,
    tag: 'feature',
    kind: 'pattern',
    timeSec: 10,
    intervalMs: 1800,
    strengths: [8, 8, 8, 3, 0],
    needs: ['thrust'],
  },
  {
    id: 'fx-solace-combo',
    name: 'Solace dual',
    blurb: 'vibe · thrust · both together (steady)',
    price: 16000,
    tag: 'combo',
    kind: 'pattern',
    timeSec: 10,
    intervalMs: 1600,
    strengths: [4, 6, 6, 7, 5, 0],
    needs: ['thrust', 'multi'],
  },

  // —— Rotate only (Nora head) —— 3 distinct
  {
    id: 'fx-rotate-nudge',
    name: 'Rotate soft',
    blurb: 'rotate · slow quiet head turns',
    price: 3500,
    tag: 'feature',
    kind: 'pattern',
    timeSec: 8,
    intervalMs: 1600,
    strengths: [2, 3, 3, 2, 3, 0],
    needs: ['rotate'],
  },
  {
    id: 'fx-rotate-spin',
    name: 'Rotate full',
    blurb: 'rotate · strong continuous spin',
    price: 9000,
    tag: 'feature',
    kind: 'pattern',
    timeSec: 9,
    intervalMs: 1600,
    strengths: [6, 8, 7, 8, 6, 0],
    needs: ['rotate'],
  },
  {
    id: 'fx-rotate-pulse',
    name: 'Rotate pulse',
    blurb: 'rotate · hard spin then stop',
    price: 11000,
    tag: 'feature',
    kind: 'pattern',
    timeSec: 11,
    intervalMs: 1400,
    strengths: [0, 8, 0, 0, 8, 0, 0, 8, 0],
    needs: ['rotate'],
  },

  // —— Nora vibe + rotate (simultaneous) —— 3 dual packages
  {
    id: 'fx-nora-sync-soft',
    name: 'Dual soft',
    blurb: 'vibe · rotate · low steady both',
    price: 6000,
    tag: 'combo',
    kind: 'pattern',
    timeSec: 8,
    intervalMs: 1550,
    strengths: [2, 4, 3, 4, 3, 4, 2, 0],
    needs: ['rotate'],
  },
  {
    id: 'fx-nora-sync-pulse',
    name: 'Dual pulse',
    blurb: 'vibe · rotate · both on/off together',
    price: 10000,
    tag: 'combo',
    kind: 'pattern',
    timeSec: 11,
    intervalMs: 1450,
    strengths: [0, 7, 2, 8, 0, 7, 2, 8, 0],
    needs: ['rotate'],
  },
  {
    id: 'fx-nora-sync-climb',
    name: 'Dual climb',
    blurb: 'vibe · rotate · slow ramp both axes',
    price: 15000,
    tag: 'combo',
    kind: 'pattern',
    timeSec: 10,
    intervalMs: 1800,
    strengths: [2, 4, 6, 8, 0],
    needs: ['rotate'],
  },

  // —— Air (Max) —— 3
  {
    id: 'fx-air-kiss',
    name: 'Air soft',
    blurb: 'air · light suction hold',
    price: 4000,
    tag: 'feature',
    kind: 'pattern',
    timeSec: 8,
    intervalMs: 1600,
    strengths: [3, 3, 4, 3, 0],
    needs: ['air'],
  },
  {
    id: 'fx-air-pulse',
    name: 'Air pulse',
    blurb: 'air · suck hard then rest',
    price: 8000,
    tag: 'feature',
    kind: 'pattern',
    timeSec: 10,
    intervalMs: 1500,
    strengths: [0, 8, 0, 8, 0, 7, 0],
    needs: ['air'],
  },
  {
    id: 'fx-air-vacuum',
    name: 'Air vacuum',
    blurb: 'air · deep suction hold then drop',
    price: 12000,
    tag: 'feature',
    kind: 'pattern',
    timeSec: 10,
    intervalMs: 1800,
    strengths: [7, 8, 8, 3, 0],
    needs: ['air'],
  },

  // —— Multi-motor (generic dual vibes: Edge, Dolce…) ——
  // Gemini body-part puns live in GEMINI_* packs (forProducts: gemini).
  {
    id: 'fx-dual-soft',
    name: 'Twin soft',
    blurb: 'multi · low both motors',
    price: 3000,
    tag: 'feature',
    kind: 'pattern',
    timeSec: 8,
    intervalMs: 1600,
    strengths: [2, 4, 3, 4, 2, 0],
    needs: ['multi'],
  },
  {
    id: 'fx-dual-pulse',
    name: 'Twin pulse',
    blurb: 'multi · both motors on/off',
    price: 6000,
    tag: 'feature',
    kind: 'pattern',
    timeSec: 11,
    intervalMs: 1400,
    strengths: [0, 7, 0, 8, 0, 7, 0, 8, 0],
    needs: ['multi'],
  },
  {
    id: 'fx-dual-chase',
    name: 'L / R chase',
    blurb: 'multi · alternate left then right',
    price: 10000,
    tag: 'feature',
    kind: 'pattern',
    timeSec: 10,
    intervalMs: 1500,
    strengths: [7, 7, 7, 7, 7, 7, 0],
    stepMotors: [1, 2, 1, 2, 1, 2, 0],
    needs: ['multi'],
  },
  {
    id: 'fx-dual-build',
    name: 'Twin climb',
    blurb: 'multi · both motors step up',
    price: 14000,
    tag: 'feature',
    kind: 'pattern',
    timeSec: 10,
    intervalMs: 1800,
    strengths: [2, 4, 6, 8, 0],
    needs: ['multi'],
  },
  {
    id: 'fx-dual-peak',
    name: 'Twin max',
    blurb: 'multi · hard both motors hold',
    price: 18000,
    tag: 'feature',
    kind: 'pattern',
    timeSec: 9,
    intervalMs: 1600,
    strengths: [7, 8, 8, 8, 6, 0],
    needs: ['multi'],
  },
]

