import { paymentQrSvg } from '../exportQr'
import type { TipMenuExportRow } from '../tipMenuTypes'
import { esc, formatPrice, patternVizHtml } from './helpers'

export function cardHtml(
  row: TipMenuExportRow,
  symbol: string,
  canTip: boolean,
  paymentUri: string | null,
  networkName: string,
): string {
  const price = formatPrice(row.price)
  const sec = row.timeSec > 0 ? `${Math.round(row.timeSec)}s` : '—'
  const coinLabel = (row.coin || symbol || 'TOKEN').trim() || 'TOKEN'
  const network = (networkName || '').trim()
  const amountAttr = String(row.price)
  const featClass = row.featured ? ' is-featured' : ''
  const uriAttr = paymentUri
    ? ` href="${esc(paymentUri)}" data-payment-uri="${esc(paymentUri)}"`
    : ''
  const qrBlock =
    canTip && paymentUri
      ? `<div class="card-qr" aria-hidden="true">${paymentQrSvg(paymentUri, 200)}</div>`
      : ''
  const tipAttrs = canTip && paymentUri
    ? ` class="card tip-card${featClass}" data-amount="${esc(amountAttr)}" data-name="${esc(row.name)}"${uriAttr} title="Pay ${esc(price)} ${esc(coinLabel)} on ${esc(network || 'PulseChain')}"`
    : ` class="card${featClass}" aria-disabled="true"`
  const tag = canTip && paymentUri ? 'a' : 'article'
  return `<${tag}${tipAttrs}>
  <div class="price-block">
    <div class="price">${esc(price)}</div>
    <div class="sym-line">${esc(coinLabel)} · ${esc(sec)}</div>
  </div>
  ${qrBlock}
  <div class="name">${esc(row.name)}</div>
  ${patternVizHtml(row)}
  ${canTip ? `<span class="tap-hint">Click to pay · or scan QR</span>` : ''}
</${tag}>`
}

export const CARD_MENU_CSS = `
:root {
  color-scheme: dark;
  --ink: #e8f4ff;
  --soft: #9bb8d4;
  --muted: rgba(232, 244, 255, 0.55);
  --ember: #00c8ff;
  --gold: #5ce1ff;
  --ok: #6fbf95;
  --paper: #050d18;
  --card: rgba(10, 28, 52, 0.9);
  --panel: rgba(8, 22, 44, 0.85);
  --line: rgba(232, 244, 255, 0.14);
  --sans: "Avenir Next", "Segoe UI", Candara, system-ui, sans-serif;
  --display: "Avenir Next", "Segoe UI", Candara, system-ui, sans-serif;
}
* { box-sizing: border-box; }
html, body {
  margin: 0;
  min-height: 100%;
  background: var(--paper);
  color: var(--ink);
  font-family: var(--sans);
}
body {
  background:
    radial-gradient(80% 50% at 8% -5%, rgba(0, 200, 255, 0.22), transparent 55%),
    radial-gradient(60% 40% at 100% 0%, rgba(0, 140, 220, 0.12), transparent 50%),
    linear-gradient(168deg, #040a14 0%, #071428 45%, #030810 100%);
  min-height: 100svh;
  padding-bottom: 4rem;
}
.wrap {
  max-width: 72rem;
  margin: 0 auto;
  padding: 1.5rem 1.25rem 2.5rem;
}
.brand {
  color: var(--ember);
  font-size: 0.78rem;
  font-weight: 600;
  letter-spacing: 0.12em;
  margin: 0 0 0.5rem;
}
h1 {
  font-family: var(--display);
  font-size: clamp(2rem, 5vw, 2.75rem);
  font-weight: 600;
  margin: 0 0 0.35rem;
  line-height: 1.15;
}
.tagline {
  color: var(--soft);
  margin: 0 0 0.35rem;
  font-size: 1.05rem;
}
.show-times {
  margin: 0 0 0.85rem;
  font-size: 0.95rem;
  color: var(--ink);
}
.show-times .lbl {
  display: block;
  font-size: 0.72rem;
  font-weight: 700;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  color: var(--ember);
  margin-bottom: 0.2rem;
}
.subtitle {
  color: var(--soft);
  margin: 0 0 1rem;
  font-size: 1.15rem;
  font-weight: 500;
}
.links {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
  margin: 0 0 1.15rem;
}
.links a {
  display: inline-block;
  padding: 0.35rem 0.75rem;
  border-radius: 999px;
  background: rgba(0, 200, 255, 0.14);
  border: 1px solid rgba(0, 200, 255, 0.35);
  color: var(--ink);
  text-decoration: none;
  font-size: 0.88rem;
  font-weight: 600;
}
.links a:hover { border-color: var(--ember); }
.links a .lbl { color: var(--ember); margin-right: 0.35rem; }
.panel {
  background: var(--panel);
  border: 1px solid var(--line);
  border-radius: 14px;
  padding: 0.9rem 1.1rem;
  margin-bottom: 1.35rem;
}
.panel p { margin: 0.35rem 0; font-size: 0.95rem; }
.panel .wallet { color: var(--gold); word-break: break-all; font-weight: 500; }
.panel .rule { color: var(--soft); font-size: 0.9rem; }
.panel .rule a { color: var(--ember); }
.file-warn {
  margin: 0.5rem 0 0;
  padding: 0.55rem 0.7rem;
  border-radius: 10px;
  border: 1px solid rgba(240, 128, 128, 0.45);
  background: rgba(240, 128, 128, 0.12);
  color: #f08080;
  font-size: 0.9rem;
}
.pay-now {
  display: inline-block;
  margin-top: 0.65rem;
  padding: 0.65rem 1.1rem;
  border-radius: 10px;
  border: 1px solid rgba(0, 200, 255, 0.55);
  background: linear-gradient(180deg, rgba(0, 200, 255, 0.28), rgba(0, 140, 220, 0.18));
  color: var(--ink);
  font: inherit;
  font-size: 1rem;
  font-weight: 700;
  text-decoration: none;
  cursor: pointer;
}
.pay-now:hover {
  border-color: var(--gold);
  background: linear-gradient(180deg, rgba(92, 225, 255, 0.35), rgba(0, 160, 230, 0.22));
}
.pay-now[aria-disabled="true"] {
  opacity: 0.45;
  pointer-events: none;
}
.pay-layout {
  display: grid;
  grid-template-columns: auto 1fr;
  gap: 1rem 1.15rem;
  align-items: start;
  margin-top: 0.65rem;
}
@media (max-width: 520px) {
  .pay-layout { grid-template-columns: 1fr; justify-items: center; text-align: center; }
  .pay-layout .wallet { text-align: center; }
}
.pay-qr-wrap {
  width: 168px;
  border-radius: 10px;
  background: #fff;
  padding: 6px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  box-sizing: border-box;
}
.pay-qr-wrap svg {
  width: 156px;
  height: 156px;
  display: block;
}
.pay-qr-wrap .qr-cap,
.card-qr .qr-cap {
  display: block;
  margin-top: 4px;
  padding: 0 2px 2px;
  font-size: 0.62rem;
  font-weight: 700;
  letter-spacing: 0.02em;
  line-height: 1.25;
  color: #123;
  text-align: center;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: 100%;
}
#pay-uri-display {
  margin: 0.45rem 0 0;
  font-size: 0.72rem;
  line-height: 1.35;
  color: var(--soft);
  word-break: break-all;
  font-family: ui-monospace, "Cascadia Code", Consolas, monospace;
}
#pay-uri-display code { color: var(--gold); font-size: inherit; }
.pay-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.4rem;
  margin-top: 0.55rem;
}
.pay-actions button {
  display: inline-block;
  padding: 0.35rem 0.7rem;
  border-radius: 8px;
  border: 1px solid rgba(212, 168, 75, 0.4);
  background: rgba(212, 168, 75, 0.12);
  color: var(--gold);
  font: inherit;
  font-size: 0.82rem;
  font-weight: 600;
  cursor: pointer;
  text-decoration: none;
}
.pay-actions button:hover {
  border-color: var(--gold);
  background: rgba(212, 168, 75, 0.22);
}
#selected-tip {
  margin: 0.5rem 0 0;
  padding: 0.55rem 0.7rem;
  border-radius: 10px;
  border: 1px dashed rgba(0, 200, 255, 0.45);
  background: rgba(0, 200, 255, 0.1);
  color: var(--ink);
  font-size: 0.95rem;
  min-height: 2.6rem;
}
#selected-tip strong { color: var(--gold); }
.grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(11.5rem, 1fr));
  gap: 0.75rem;
}
.toy-block { margin: 0 0 1.1rem; }
.toy-h {
  margin: 0 0 0.45rem;
  font-size: 0.82rem;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--gold, #f0c14b);
}
@media (min-width: 900px) {
  .grid {
    grid-template-columns: repeat(auto-fill, minmax(13rem, 1fr));
  }
}
.card {
  background: var(--card);
  border: 1px solid var(--line);
  border-radius: 12px;
  padding: 0.45rem 0.5rem 0.4rem;
  display: flex;
  flex-direction: column;
  align-items: stretch;
  gap: 0.35rem;
  min-height: 13rem;
  color: inherit;
  text-align: center;
  font: inherit;
  width: 100%;
}
.card-qr {
  flex: 1 1 auto;
  width: 100%;
  min-height: 5.5rem;
  background: #fff;
  border-radius: 8px;
  padding: 4px;
  line-height: 0;
  display: flex;
  align-items: center;
  justify-content: center;
}
.card-qr svg {
  width: 100%;
  height: auto;
  max-height: 100%;
  aspect-ratio: 1;
  display: block;
}
a.card {
  text-decoration: none;
  color: inherit;
  cursor: pointer;
  transition: border-color 0.15s ease, transform 0.12s ease, box-shadow 0.15s ease;
}
a.card:hover {
  border-color: rgba(0, 200, 255, 0.55);
  box-shadow: 0 0 0 1px rgba(0, 200, 255, 0.2);
  transform: translateY(-1px);
}
a.card:active { transform: translateY(0); }
a.card.is-selected {
  border-color: var(--ember);
  box-shadow: 0 0 0 1px rgba(0, 200, 255, 0.35);
}
.card.is-featured {
  background: linear-gradient(165deg, rgba(78, 52, 34, 0.98), rgba(48, 34, 26, 0.96));
  border-color: rgba(92, 225, 255, 0.55);
  box-shadow: 0 0 0 1px rgba(92, 225, 255, 0.22), 0 8px 22px rgba(0, 0, 0, 0.28);
}
.card.is-featured .price-block {
  background: rgba(0, 200, 255, 0.3);
}
.card.is-featured .price {
  color: #7af0ff;
}
.card.is-featured .price {
  color: #7af0ff;
}
.feat-badge {
  margin: 0;
  font-size: 0.58rem;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--gold);
}
.price-block {
  flex: 0 0 auto;
  width: 100%;
  background: rgba(0, 200, 255, 0.14);
  border-radius: 7px;
  padding: 0.3rem 0.45rem 0.28rem;
}
.price {
  font-family: var(--display);
  font-size: 1.35rem;
  font-weight: 800;
  line-height: 1.05;
  color: var(--gold);
}
.sym-line {
  margin-top: 0.38rem;
  font-size: 0.68rem;
  font-weight: 600;
  color: var(--muted);
  letter-spacing: 0.03em;
}
.name {
  font-size: 0.78rem;
  font-weight: 650;
  line-height: 1.25;
  color: var(--ink);
  word-break: break-word;
}
.viz {
  position: relative;
  height: 2.4rem;
  margin-top: auto;
  width: 100%;
  border-radius: 6px;
  overflow: hidden;
  background: rgba(0,0,0,0.25);
}
.viz-svg { width: 100%; height: 100%; display: block; }
.viz-multi {
  height: 4.35rem;
  display: flex;
  flex-direction: column;
  gap: 0.16rem;
  padding: 0.2rem 0.25rem;
}
.viz-lane {
  display: grid;
  grid-template-columns: 1.35rem minmax(0, 1fr);
  align-items: center;
  min-height: 0;
  flex: 1;
}
.viz-lane .viz-svg { min-height: 0; }
.motor-label {
  color: var(--soft);
  font-size: 0.62rem;
  font-weight: 700;
  letter-spacing: 0.04em;
}
.viz .bar { fill: rgba(0, 200, 255, 0.75); }
.viz .env { stroke: var(--gold); stroke-width: 1.2; }
.viz .ceiling { stroke: rgba(92, 225, 255, 0.55); stroke-width: 1; }
.viz .mid { stroke: rgba(232, 244, 255, 0.08); stroke-width: 1; }
.viz .floor { stroke: rgba(232, 244, 255, 0.12); stroke-width: 1; }
.max-label {
  position: absolute;
  top: 2px;
  right: 4px;
  font-size: 0.62rem;
  color: var(--muted);
}
.tap-hint {
  display: block;
  margin-top: 0.4rem;
  font-size: 0.72rem;
  color: var(--ember);
  font-weight: 600;
  letter-spacing: 0.03em;
}
.foot {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: 0.5rem;
  margin-top: 1.5rem;
  padding-top: 1rem;
  border-top: 1px solid var(--line);
  font-size: 0.8rem;
  color: var(--muted);
}
#tip-toast {
  position: fixed;
  left: 50%;
  bottom: 1.25rem;
  transform: translateX(-50%);
  z-index: 50;
  max-width: min(36rem, calc(100vw - 1.5rem));
  padding: 0.65rem 1rem;
  border-radius: 12px;
  background: rgba(28, 22, 20, 0.95);
  border: 1px solid var(--line);
  color: var(--ink);
  font-size: 0.88rem;
  box-shadow: 0 8px 28px rgba(0,0,0,0.45);
  display: none;
}
#tip-toast.show { display: block; }
#tip-toast.ok { border-color: rgba(111, 191, 149, 0.5); color: var(--ok); }
#tip-toast.err { border-color: rgba(240, 128, 128, 0.5); color: #f08080; }
#tip-toast a { color: var(--gold); }
`.trim()
