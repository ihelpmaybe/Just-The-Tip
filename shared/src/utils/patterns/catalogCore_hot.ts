/** Auto-split from catalogCore — vibration pattern rows. */

import type { PatternDef } from './patternTypes'

export const CATALOG_HOT_PATTERNS: PatternDef[] = [
  {
    "id": "edge",
    "name": "Edge",
    "blurb": "climb \u00b7 hold \u00b7 drop",
    "price": 1000,
    "tag": "hot",
    "kind": "pattern",
    "timeSec": 5,
    "intervalMs": 450,
    "strengths": [
      2,
      3,
      4,
      5,
      6,
      6,
      4,
      2,
      0
    ]
  },
  {
    "id": "ladder",
    "name": "Ladder",
    "blurb": "step up each bar",
    "price": 1500,
    "tag": "hot",
    "kind": "pattern",
    "timeSec": 5,
    "intervalMs": 400,
    "strengths": [
      2,
      3,
      4,
      5,
      6,
      7,
      8,
      4,
      0
    ]
  },
  {
    "id": "sawtooth",
    "name": "Sawtooth",
    "blurb": "sharp ramps \u00b7 drop",
    "price": 2000,
    "tag": "hot",
    "kind": "pattern",
    "timeSec": 5,
    "intervalMs": 250,
    "strengths": [
      2,
      4,
      6,
      8,
      0,
      3,
      5,
      7,
      0,
      4,
      6,
      8,
      0
    ]
  },
  {
    "id": "fireworks",
    "name": "Fireworks",
    "blurb": "Lovense preset \u00b7 bursts",
    "price": 2500,
    "tag": "hot",
    "kind": "preset",
    "timeSec": 6,
    "intervalMs": 280,
    "strengths": [
      2,
      8,
      1,
      0,
      4,
      8,
      2,
      0,
      3,
      8,
      0,
      5,
      8,
      0
    ],
    "preset": "fireworks"
  },
  {
    "id": "double-tap",
    "name": "Double tap",
    "blurb": "pairs of hard hits",
    "price": 3000,
    "tag": "hot",
    "kind": "pattern",
    "timeSec": 5,
    "intervalMs": 220,
    "strengths": [
      7,
      7,
      0,
      0,
      8,
      8,
      0,
      0,
      6,
      6,
      0,
      0,
      8,
      7,
      0
    ]
  },
  {
    "id": "siren",
    "name": "Siren",
    "blurb": "up-down sweep loop",
    "price": 4000,
    "tag": "hot",
    "kind": "pattern",
    "timeSec": 6,
    "intervalMs": 300,
    "strengths": [
      3,
      5,
      7,
      8,
      6,
      4,
      2,
      4,
      6,
      8,
      7,
      5,
      3,
      0
    ]
  }
]
