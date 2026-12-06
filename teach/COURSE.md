# Just The Tip — course

Class for operators who will run tip-to-buzz on their own PC, and for people who will teach them.

Not financial advice. Not a shared tip cloud — the app listens on `127.0.0.1` only.

**Mascot:** none yet — listed on the board mascot need roster until art ships.

| Artifact | What |
|----------|------|
| [just-the-tip.pptx](./just-the-tip.pptx) | Slideshow (also opens in Google Slides) |
| [SPEECH.md](./SPEECH.md) | Spoken walkthrough — advance on each slide |
| [TEACH-OTHERS.md](./TEACH-OTHERS.md) | How to teach this class |
| [GOOGLE-SLIDES.md](./GOOGLE-SLIDES.md) | Import the deck into Google Slides |
| [../README.md](../README.md) | Product + run from source |
| [../docs/RELEASE_CHECKLIST.md](../docs/RELEASE_CHECKLIST.md) | Stream-ready gate |

## Class length

~20–35 minutes + lab on the learner’s machine.

## Outcomes

Learner can:

1. Name what Just The Tip does (watch tip wallet → buzz toys) and what it does **not** (no keys, no public host).
2. Install or `npm run dev` / desktop and open `http://127.0.0.1:5193/`.
3. Paste a receive wallet, connect a toy path, Start watching.
4. Wire OBS `/overlay` (and optional `/overlay/qr`) while the app stays up.
5. Use Home **Test** / **Fake a tip** for motors without waiting on chain.

## Session plan

| # | Block | Material |
|---|--------|----------|
| 1 | What it is · showcase vs local | Slides · [README](../README.md) |
| 2 | Install / run · Home wallet + toy | Slides · live app |
| 3 | Tip menu · Start watching · Fake a tip | Slides · live app |
| 4 | OBS overlays · safety | Slides · [RELEASE_CHECKLIST](../docs/RELEASE_CHECKLIST.md) |
| 5 | Lab | Their box · one test buzz |

## Rebuild the PPTX (maintainers)

```bash
cd presentations
python build_just_the_tip_deck.py
```

Copy the rebuilt PPTX into this `teach/` folder when the deck changes.
