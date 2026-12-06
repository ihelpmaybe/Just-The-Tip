# How to teach Just The Tip

Short rules for instructors. Use with [COURSE.md](./COURSE.md) + [SPEECH.md](./SPEECH.md) + the PPTX.

## Before class

- [ ] Confirm the live showcase: https://ihelpmaybe.github.io/Just-The-Tip/ (look only).
- [ ] Have [README.md](../README.md) and [RELEASE_CHECKLIST.md](../docs/RELEASE_CHECKLIST.md) ready.
- [ ] Know whether today’s lab is installer, `npm run desktop`, or `npm run dev`.
- [ ] Never ask for a seed phrase. Payment / tip-receive address only.

## During class

1. **One path** — README → run local → Home → Tip menu → Start watching → OBS.
2. **Honesty first** — GitHub Pages is a peek. Buzz only works on the operator PC.
3. **Advance on the speech** — do not invent yields, prices, or a multi-tenant tip server.
4. **No fake hardware story** — Lovense Connect / Bluetooth / Intiface are real paths; say which one you are using.
5. **One learner’s box** — they run the host; you do not “host tips for the room.”

## After class

Learner should be able to repeat: local only · no keys · Test/Fake a tip for motors · real tips buzz while watching · OBS needs the app running.

## Failure modes (say these)

| Smell | Say |
|-------|-----|
| Expecting buzz from the GitHub Pages URL | Showcase only — run locally on 5193. |
| Asking to port-forward `:5193` | Hard no. Loopback only. |
| Merging with Free Super Chat / PulseTEXT | Different product (chat tip board + relay). |
| Teaching from an old installer archive | Use the current repo / current installer. |
