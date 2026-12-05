/** Auto-split from catalogCore — vibration pattern rows. */

import type { PatternDef } from './patternTypes'

export const CATALOG_LIGHT_PATTERNS: PatternDef[] = [
  {
    "id": "spark",
    "name": "Spark",
    "blurb": "quick hello \u00b7 soft tickle",
    "price": 50,
    "tag": "light",
    "kind": "pulse",
    "timeSec": 1.5,
    "intervalMs": 375,
    "strengths": [
      0,
      3,
      3,
      0
    ],
    "intensity": 3
  },
  {
    "id": "wink",
    "name": "Wink",
    "blurb": "two soft peeks",
    "price": 75,
    "tag": "light",
    "kind": "pattern",
    "timeSec": 2.5,
    "intervalMs": 300,
    "strengths": [
      0,
      3,
      0,
      0,
      4,
      0
    ]
  },
  {
    "id": "kiss",
    "name": "Kiss",
    "blurb": "slow warm crest",
    "price": 100,
    "tag": "light",
    "kind": "pattern",
    "timeSec": 3,
    "intervalMs": 500,
    "strengths": [
      2,
      3,
      4,
      3,
      2,
      0
    ]
  },
  {
    "id": "ripple",
    "name": "Ripple",
    "blurb": "tiny waves \u00b7 calm",
    "price": 150,
    "tag": "light",
    "kind": "pattern",
    "timeSec": 4,
    "intervalMs": 400,
    "strengths": [
      1,
      2,
      3,
      2,
      1,
      2,
      3,
      2,
      1,
      0
    ]
  },
  {
    "id": "nuzzle",
    "name": "Nuzzle",
    "blurb": "long low hum",
    "price": 200,
    "tag": "light",
    "kind": "pattern",
    "timeSec": 4,
    "intervalMs": 600,
    "strengths": [
      2,
      3,
      3,
      4,
      3,
      3,
      2,
      0
    ]
  }
]
