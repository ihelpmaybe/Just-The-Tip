/** Auto-split from catalogCore — vibration pattern rows. */

import type { PatternDef } from './patternTypes'

export const CATALOG_LEGEND_PATTERNS: PatternDef[] = [
  {
    "id": "whale",
    "name": "Whale tip",
    "blurb": "full show \u00b7 climb + bursts",
    "price": 50000,
    "tag": "legend",
    "kind": "pattern",
    "timeSec": 8,
    "intervalMs": 400,
    "strengths": [
      3,
      5,
      7,
      8,
      6,
      8,
      4,
      8,
      6,
      3,
      0
    ]
  },
  {
    "id": "meteor",
    "name": "Meteor",
    "blurb": "long approach \u00b7 impact",
    "price": 75000,
    "tag": "legend",
    "kind": "pattern",
    "timeSec": 8,
    "intervalMs": 350,
    "strengths": [
      1,
      2,
      3,
      4,
      5,
      6,
      7,
      8,
      8,
      8,
      4,
      0,
      8,
      0
    ]
  },
  {
    "id": "supernova",
    "name": "Supernova",
    "blurb": "build \u00b7 explode \u00b7 aftershocks",
    "price": 100000,
    "tag": "legend",
    "kind": "pattern",
    "timeSec": 9,
    "intervalMs": 300,
    "strengths": [
      2,
      3,
      4,
      5,
      6,
      7,
      8,
      0,
      8,
      0,
      8,
      6,
      4,
      8,
      0,
      0
    ]
  },
  {
    "id": "oceanking",
    "name": "Ocean King",
    "blurb": "max suite \u00b7 waves + strobe finish",
    "price": 250000,
    "tag": "legend",
    "kind": "pattern",
    "timeSec": 10,
    "intervalMs": 250,
    "strengths": [
      3,
      5,
      7,
      6,
      8,
      5,
      7,
      8,
      4,
      0,
      7,
      0,
      8,
      0,
      7,
      0,
      8,
      8,
      6,
      0
    ]
  }
]
