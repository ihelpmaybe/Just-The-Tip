# Contributing

## Setup

```bash
npm install
npm run stop
npm run dev
```

Open `http://127.0.0.1:5193/` in Chrome or Edge (Web Bluetooth needs a real browser).

## Checks before a PR

```bash
npm run typecheck
npm run verify:release
```

## Guidelines

- Exact dependency versions (no `^` / `~`). Lockfile required.
- Prefer thin modules under `src/` / `server/` / `shared/` over growing a single hot file.
- Public copy stays professional — no operator diary or process slang in commits, README, or UI.
- GitHub Pages (`docs/`) is a look-only showcase. Rebuild with `npm run build:pages` when the public face changes.

## License

MIT — see [LICENSE](LICENSE).
