export function overlayQrPageStyle(): string {
  return `
  <style>
    html, body {
      margin: 0;
      width: 100%;
      height: 100%;
      overflow: hidden;
      background: transparent !important;
      font-family: "Segoe UI", system-ui, sans-serif;
    }
    html.preview, html.preview body {
      background: #0a0e14 !important;
    }
    html.preview body::before {
      content: "Carousel preview (dark) · use URL without ?preview in OBS";
      position: fixed;
      top: 10px;
      left: 12px;
      z-index: 2;
      font-size: 11px;
      color: rgba(180, 200, 220, 0.45);
      font-family: ui-monospace, monospace;
      pointer-events: none;
    }
    * { box-sizing: border-box; }
    #stage {
      position: fixed;
      inset: 0;
      pointer-events: none;
      display: flex;
      padding: 4vh 3vw;
    }
    #stage.pos-bottom { align-items: flex-end; justify-content: center; }
    #stage.pos-top { align-items: flex-start; justify-content: center; }
    #stage.pos-bottom-left { align-items: flex-end; justify-content: flex-start; }
    #stage.pos-bottom-right { align-items: flex-end; justify-content: flex-end; }
    #stage.pos-top-left { align-items: flex-start; justify-content: flex-start; }
    #stage.pos-top-right { align-items: flex-start; justify-content: flex-end; }

    .card {
      position: relative;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 0.28rem;
      padding: 0.62rem 0.62rem 0.5rem;
      border-radius: 14px;
      /* Locked width so pack vs tip QR cards don’t resize while cycling */
      width: min(15.25rem, 86vw);
      max-width: min(15.25rem, 86vw);
      min-width: min(12.5rem, 82vw);
      overflow: hidden;
    }
    /* Author display:flex beats bare [hidden] — force hide when off */
    .card[hidden] {
      display: none !important;
    }
    .card.theme-dark {
      --viz-hi: #9ad4ff;
      --viz-lo: #4a8ec8;
      --viz-path: #8ec8ff;
      background: rgba(8, 12, 18, 0.88);
      border: 1px solid rgba(255,255,255,0.12);
      box-shadow: 0 12px 32px rgba(0,0,0,0.45);
      color: #e8f0f8;
    }
    .card.theme-light {
      --viz-hi: #3aa0e8;
      --viz-lo: #125a9a;
      --viz-path: #0a6aad;
      background: rgba(255,255,255,0.94);
      border: 1px solid rgba(0,0,0,0.08);
      box-shadow: 0 12px 32px rgba(0,0,0,0.2);
      color: #121820;
    }
    .card.theme-pulse {
      --viz-hi: #b8fff6;
      --viz-lo: #1a7dff;
      --viz-path: #7dffef;
      background: linear-gradient(160deg, rgba(8,18,32,0.92), rgba(18,8,28,0.9));
      border: 1px solid rgba(0, 200, 255, 0.4);
      box-shadow:
        0 0 0 1px rgba(128, 0, 255, 0.15),
        0 14px 36px rgba(0, 30, 60, 0.5);
      color: #e8f8ff;
    }

    .viewport {
      width: 100%;
      position: relative;
      display: flex;
      flex-direction: column;
      /* Room for QR stack without a tall empty hole */
      min-height: 0;
    }
    .slide {
      display: none;
      flex-direction: column;
      align-items: center;
      gap: 0.4rem;
      width: 100%;
      text-align: center;
      flex: 1 1 auto;
    }
    .slide.active {
      display: flex;
      animation: slide-in 0.5s cubic-bezier(0.2, 0.9, 0.25, 1) both;
    }
    .slide.leaving {
      display: flex;
      position: absolute;
      left: 0; right: 0; top: 0;
      animation: slide-out 0.4s cubic-bezier(0.4, 0, 0.7, 0.2) both;
      pointer-events: none;
    }
    @keyframes slide-in {
      from { opacity: 0; transform: translateX(1.5rem) scale(0.96); filter: blur(4px); }
      to { opacity: 1; transform: translateX(0) scale(1); filter: blur(0); }
    }
    @keyframes slide-out {
      from { opacity: 1; transform: translateX(0) scale(1); filter: blur(0); }
      to { opacity: 0; transform: translateX(-1.2rem) scale(0.96); filter: blur(4px); }
    }

    .label {
      font-size: 0.72rem;
      font-weight: 800;
      letter-spacing: 0.12em;
      text-transform: uppercase;
    }
    .card.theme-pulse .label {
      background: linear-gradient(90deg, #00eaff, #8000ff, #ff3333);
      -webkit-background-clip: text;
      background-clip: text;
      color: transparent;
    }
    .card.look-cyan { --look-accent: #7ad7ff; }
    .card.look-pink { --look-accent: #ff9ad4; }
    .card.look-gold { --look-accent: #f0c36a; }
    .card.look-soft { --look-accent: #c8d4e4; }
    .card.look-cyan,
    .card.look-pink,
    .card.look-gold,
    .card.look-soft {
      border-color: color-mix(in srgb, var(--look-accent) 55%, rgba(255,255,255,0.12));
      box-shadow:
        0 0 0 1px color-mix(in srgb, var(--look-accent) 22%, transparent),
        0 14px 36px rgba(0, 30, 60, 0.5);
    }
    .card.look-cyan .label,
    .card.look-pink .label,
    .card.look-gold .label,
    .card.look-soft .label {
      background: none;
      -webkit-background-clip: unset;
      background-clip: unset;
      color: var(--look-accent);
    }
    .qr-wrap {
      background: #fff;
      border-radius: 8px;
      padding: 0.22rem;
      line-height: 0;
      display: flex;
      align-items: center;
      justify-content: center;
      width: fit-content;
      height: fit-content;
      max-width: 100%;
      box-sizing: border-box;
    }
    .qr-wrap svg,
    .qr-wrap .qr-img {
      display: block;
      width: var(--qr, 200px);
      height: var(--qr, 200px);
      max-width: 100%;
      max-height: 100%;
      margin: 0;
      flex: 0 0 auto;
      object-fit: contain;
    }
    .size-sm { --qr: 160px; }
    .size-md { --qr: 220px; }
    .size-lg { --qr: 280px; }

    /* Unified QR card stack (tip wallet + pack links) */
    .kq {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 0.26rem;
      width: 100%;
      text-align: center;
    }
    .kq-head {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 0.4rem;
      min-height: 1.5rem;
      max-width: 100%;
      padding: 0 0.15rem;
    }
    .kq-mark {
      width: 1.75rem;
      height: 1.75rem;
      object-fit: contain;
      border-radius: 0.4rem;
      flex: 0 0 auto;
    }
    .kq-mark-empty {
      display: inline-block;
      width: 1.75rem;
      height: 1.75rem;
      flex: 0 0 auto;
      border-radius: 0.4rem;
      background: rgba(255,255,255,0.06);
      border: 1px solid rgba(255,255,255,0.08);
    }
    .card.theme-light .kq-mark-empty {
      background: rgba(0,0,0,0.04);
      border-color: rgba(0,0,0,0.08);
    }
    .kq-title {
      font-size: 0.95rem;
      font-weight: 800;
      line-height: 1.2;
      min-width: 0;
      word-break: break-word;
    }
    .kq-caption {
      font-size: 0.72rem;
      font-weight: 600;
      line-height: 1.25;
      opacity: 0.88;
      max-width: 13.5rem;
      display: -webkit-box;
      -webkit-box-orient: vertical;
      -webkit-line-clamp: 2;
      overflow: hidden;
    }
    .kq-caption:empty,
    .kq-meta:empty {
      display: none;
    }
    .kq-meta {
      font-family: ui-monospace, Consolas, monospace;
      font-size: 0.64rem;
      opacity: 0.72;
      word-break: break-all;
      max-width: 100%;
      line-height: 1.2;
    }
    .brand-big {
      font-size: clamp(1.2rem, 3.5vw, 1.7rem);
      font-weight: 800;
      line-height: 1.15;
      max-width: 100%;
      word-break: break-word;
    }
    .brand {
      font-size: 0.85rem;
      font-weight: 700;
    }
    .addr {
      font-family: ui-monospace, Consolas, monospace;
      font-size: 0.7rem;
      opacity: 0.75;
      word-break: break-all;
      max-width: 100%;
    }
    .how-body {
      font-size: 0.92rem;
      font-weight: 600;
      line-height: 1.4;
      opacity: 0.95;
      max-width: 13.5rem;
    }
    .how-list {
      margin: 0.35rem 0 0;
      padding: 0;
      list-style: none;
      font-size: 0.78rem;
      opacity: 0.85;
      line-height: 1.45;
    }
    /* Non-QR info slides: same width, quieter vertical rhythm */
    .slide-info {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 0.4rem;
      width: 100%;
      min-height: calc(var(--qr, 176px) + 3.4rem);
      justify-content: center;
    }
    .empty {
      padding: 0.5rem;
      color: inherit;
      opacity: 0.8;
      font-size: 0.88rem;
    }
    .eco-mark {
      width: 34px;
      height: 34px;
      display: block;
      animation: pf-mark-glow 2.4s ease-in-out infinite;
    }
    .foot {
      display: flex;
      align-items: center;
      gap: 0.5rem;
      margin-top: 0.16rem;
      padding: 0.22rem 0.62rem 0.22rem 0.32rem;
      border-radius: 999px;
      background: linear-gradient(90deg, rgba(0, 40, 72, 0.55), rgba(40, 8, 56, 0.5));
      border: 1px solid rgba(0, 234, 255, 0.42);
      box-shadow:
        0 0 0 1px rgba(128, 0, 255, 0.18),
        0 0 22px rgba(0, 180, 255, 0.28),
        inset 0 0 14px rgba(0, 234, 255, 0.1);
    }
    .foot-word {
      font-size: 1.22rem;
      font-weight: 900;
      letter-spacing: 0.2em;
      text-transform: uppercase;
      line-height: 1;
      background: linear-gradient(90deg, #7dfff6, #00eaff, #b44dff, #ff4d9a, #00eaff, #7dfff6);
      background-size: 240% 100%;
      -webkit-background-clip: text;
      background-clip: text;
      color: transparent;
      animation: pf-word-shine 3s linear infinite;
      filter: drop-shadow(0 0 8px rgba(0, 234, 255, 0.45));
    }
    .card.theme-light .foot {
      background: rgba(255, 255, 255, 0.72);
      border-color: rgba(0, 120, 200, 0.35);
      box-shadow: 0 4px 16px rgba(0, 40, 80, 0.12);
    }
    .card.theme-light .foot-word {
      filter: none;
    }
    .card.theme-dark .foot {
      background: rgba(8, 14, 22, 0.72);
      border-color: rgba(255, 255, 255, 0.16);
    }
    @keyframes pf-word-shine {
      0% { background-position: 0% 50%; }
      100% { background-position: 100% 50%; }
    }
    @keyframes pf-mark-glow {
      0%, 100% { filter: drop-shadow(0 0 3px rgba(0, 234, 255, 0.45)); }
      50% { filter: drop-shadow(0 0 11px rgba(180, 70, 255, 0.85)); }
    }
    .dots {
      display: flex;
      gap: 0.35rem;
      margin-top: 0.35rem;
      min-height: 0.4rem;
    }
    .dots span {
      width: 0.35rem;
      height: 0.35rem;
      border-radius: 50%;
      background: currentColor;
      opacity: 0.28;
    }
    .dots span.on { opacity: 0.9; }
    .card:not(.is-carousel) .dots { display: none; }

    /* eco strip inside card */
    .eco {
      display: flex;
      flex-wrap: wrap;
      justify-content: center;
      align-items: center;
      gap: 0.45rem 0.55rem;
      margin-top: 0.15rem;
    }
    .eco-item {
      display: inline-flex;
      align-items: center;
      gap: 0.25rem;
    }
    .eco-img {
      width: 1.35rem;
      height: 1.35rem;
      object-fit: contain;
    }
    .eco-label {
      font-size: 0.58rem;
      font-weight: 700;
      letter-spacing: 0.05em;
      text-transform: uppercase;
      opacity: 0.85;
    }
    .size-sm .eco-label { display: none; }
    /* legacy aliases if custom HTML still uses these */
    .im-logo { width: 1.75rem; height: 1.75rem; object-fit: contain; border-radius: 0.4rem; }
    .im-url {
      font-family: ui-monospace, Consolas, monospace;
      font-size: 0.68rem;
      opacity: 0.72;
      word-break: break-all;
    }
    .menu-list {
      width: 100%;
      display: flex;
      flex-direction: column;
      gap: 0.32rem;
      margin-top: 0.2rem;
      text-align: left;
    }
    .menu-row {
      display: grid;
      grid-template-columns: minmax(0, 1fr) auto auto;
      grid-template-rows: auto auto;
      column-gap: 0.45rem;
      row-gap: 0.2rem;
      align-items: center;
      padding: 0.32rem 0.4rem 0.35rem;
      border-radius: 8px;
      background: rgba(255,255,255,0.06);
    }
    .card.theme-light .menu-row {
      background: rgba(0,0,0,0.05);
    }
    .menu-row.is-featured {
      outline: 1px solid rgba(0, 200, 255, 0.45);
    }
    .menu-solo.is-featured .menu-solo-name {
      color: #7dffef;
    }
    .menu-name {
      grid-column: 1;
      grid-row: 1;
      font-size: 0.78rem;
      font-weight: 700;
      line-height: 1.2;
      min-width: 0;
    }
    .menu-note {
      display: block;
      font-size: 0.62rem;
      font-weight: 600;
      opacity: 0.7;
      margin-top: 0.08rem;
    }
    .menu-toy {
      font-size: 0.88rem;
      font-weight: 800;
      line-height: 1.15;
      margin: 0.1rem 0 0.05rem;
    }
    .menu-page {
      font-size: 0.62rem;
      opacity: 0.65;
      font-weight: 700;
      letter-spacing: 0.06em;
      text-transform: uppercase;
    }
    .menu-sub {
      font-size: 0.72rem;
      opacity: 0.78;
      font-weight: 600;
      margin: 0 0 0.1rem;
    }
    .menu-amt {
      grid-column: 2;
      grid-row: 1;
      font-family: ui-monospace, Consolas, monospace;
      font-size: 0.78rem;
      font-weight: 800;
      white-space: nowrap;
      justify-self: end;
    }
    .menu-qr {
      grid-column: 3;
      grid-row: 1 / span 2;
      width: 3.1rem;
      height: 3.1rem;
      border-radius: 6px;
      overflow: hidden;
      background: #fff;
      align-self: center;
    }
    .menu-qr svg {
      display: block;
      width: 100%;
      height: 100%;
    }
    .card.theme-pulse .menu-amt {
      color: #7dffef;
    }
    .menu-viz {
      grid-column: 1 / -1;
      grid-row: 2;
      height: 1.35rem;
      border-radius: 5px;
      overflow: hidden;
      background: rgba(0,0,0,0.28);
      border: 1px solid rgba(255,255,255,0.08);
    }
    .card.theme-light .menu-viz {
      background: rgba(0,0,0,0.06);
      border-color: rgba(0,0,0,0.08);
    }
    .menu-viz-svg {
      display: block;
      width: 100%;
      height: 100%;
    }
    .menu-viz-svg-hd {
      overflow: visible;
    }
    .menu-viz-base {
      stroke: rgba(180, 200, 220, 0.28);
      stroke-width: 1;
    }
    .menu-viz-path {
      stroke: rgba(0, 220, 255, 0.55);
      stroke-width: 1.2;
      stroke-linejoin: round;
      stroke-linecap: round;
    }
    .menu-viz-path-hd {
      stroke-width: 2.6;
      stroke-linejoin: round;
      stroke-linecap: round;
    }
    .menu-bar-hd {
      opacity: 0.95;
    }
    .menu-viz-fill {
      fill: url(#pv-bar);
      opacity: 0.2;
    }
    .menu-bar {
      fill: rgba(0, 200, 255, 0.62);
    }
    .card.theme-light .menu-bar {
      fill: rgba(0, 120, 200, 0.55);
    }
    .card.theme-light .menu-viz-path {
      stroke: rgba(0, 100, 180, 0.5);
    }
    .menu-solo {
      width: 100%;
      flex: 1 1 auto;
      min-height: 0;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 0.32rem;
      text-align: center;
    }
    .menu-solo-price {
      width: 100%;
      flex: 0 0 auto;
      background: rgba(0, 200, 255, 0.14);
      border-radius: 7px;
      padding: 0.38rem 0.55rem 0.34rem;
      box-sizing: border-box;
    }
    .menu-solo-amt {
      font-family: ui-monospace, Consolas, monospace;
      font-size: 1.28rem;
      font-weight: 800;
      letter-spacing: 0.02em;
      line-height: 1.05;
      flex: 0 0 auto;
    }
    .menu-solo-sym {
      margin-top: 0.38rem;
      font-size: 0.68rem;
      font-weight: 600;
      opacity: 0.76;
      letter-spacing: 0.03em;
    }
    .card.theme-pulse .menu-solo-amt {
      color: #7dffef;
    }
    .menu-solo-viz {
      width: 92%;
      height: 1.85rem;
      border-radius: 12px;
      overflow: hidden;
      background: linear-gradient(180deg, rgba(0, 48, 72, 0.5), rgba(0, 0, 0, 0.42));
      border: 1px solid rgba(0, 220, 255, 0.28);
      box-shadow: inset 0 0 12px rgba(0, 200, 255, 0.12);
      margin-top: auto;
      padding: 0.12rem 0.2rem;
      box-sizing: border-box;
      flex: 0 0 auto;
    }
    .card.theme-light .menu-solo-viz {
      background: linear-gradient(180deg, rgba(0,0,0,0.05), rgba(0,0,0,0.08));
      border-color: rgba(0,0,0,0.08);
      box-shadow: none;
    }
    .menu-solo .qr-wrap {
      flex: 1 1 auto;
      width: 100%;
      max-width: 11.5rem;
      height: auto;
      margin: 0.08rem auto 0.12rem;
      padding: 0.32rem;
      box-shadow: 0 8px 20px rgba(0, 8, 24, 0.35);
    }
    .menu-solo .qr-wrap svg,
    .menu-solo .qr-wrap .qr-img {
      width: 100%;
      height: auto;
      aspect-ratio: 1;
      max-width: 11.5rem;
    }

  `
}
