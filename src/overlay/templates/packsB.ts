/**
 * Ready-made custom window packs for stream tip alerts.
 * Tokens: {{title}} {{subtitle}} {{eyebrow}} {{brand}} {{amount}} {{symbol}} {{source}}
 */
import type { OverlayPosition, OverlaySize } from '../style'

export type OverlayTemplate = {
  id: string
  name: string
  blurb: string
  position?: OverlayPosition
  size?: OverlaySize
  html: string
  css: string
}
import { TEMPLATE_SHELL } from './shell'
const SHELL = TEMPLATE_SHELL

export const OVERLAY_TEMPLATES_B: OverlayTemplate[] = [
  {
    id: 'matrix-term',
    name: 'Matrix term',
    blurb: 'Terminal green · on-chain vibe',
    size: 'normal',
    html: `<div class="t-mat">
  <div class="t-mat-head">root@pulse · tip</div>
  <div class="t-mat-line"><span class="t-mat-k">brand</span> {{brand}}</div>
  <div class="t-mat-line"><span class="t-mat-k">type</span> {{eyebrow}}</div>
  <div class="t-mat-line t-mat-hi"><span class="t-mat-k">amt</span> {{title}}</div>
  <div class="t-mat-line"><span class="t-mat-k">note</span> {{subtitle}}</div>
  <div class="t-mat-line"><span class="t-mat-k">src</span> {{source}}</div>
</div>`,
    css: `${SHELL}
.t-mat {
  padding: .85rem 1rem;
  border: 1px solid #1a5c2a;
  border-radius: 2px;
  background: #040a06;
  color: #3dff7a;
  font-family: ui-monospace, "Cascadia Code", Consolas, monospace;
  font-size: .88rem;
  box-shadow: 0 0 24px rgba(20, 120, 50, 0.25), inset 0 0 40px rgba(0,40,10,.4);
  line-height: 1.45;
}
.t-mat-head {
  color: #1a8c40;
  margin-bottom: .45rem;
  padding-bottom: .35rem;
  border-bottom: 1px dashed #1a5c2a;
  font-size: .75rem;
}
.t-mat-k {
  display: inline-block;
  width: 3.2rem;
  color: #1a8c40;
  margin-right: .35rem;
}
.t-mat-hi { font-size: 1.15rem; font-weight: 700; color: #7dffb0; text-shadow: 0 0 10px rgba(61,255,122,.4); }
.t-mat-line { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
`,
  },
  {
    id: 'arcade-cab',
    name: 'Arcade cab',
    blurb: '8‑bit score popup energy',
    size: 'normal',
    html: `<div class="t-arc">
  <div class="t-arc-score">HIGH SCORE</div>
  <div class="t-arc-brand">{{brand}}</div>
  <div class="t-arc-title">{{title}}</div>
  <div class="t-arc-sub">{{subtitle}}</div>
  <div class="t-arc-eye">{{eyebrow}}</div>
</div>`,
    css: `${SHELL}
.t-arc {
  padding: 1rem 1.15rem;
  border: 4px solid #fff;
  outline: 4px solid #ff2e63;
  background: #0d0221;
  box-shadow: 8px 8px 0 #08f7fe;
  text-align: center;
  font-family: ui-monospace, "Cascadia Code", Consolas, monospace;
  image-rendering: pixelated;
}
.t-arc-score {
  font-size: .65rem;
  letter-spacing: .25em;
  color: #ff2e63;
  margin-bottom: .35rem;
}
.t-arc-brand {
  font-size: .75rem;
  color: #08f7fe;
  margin-bottom: .25rem;
}
.t-arc-brand:empty { display: none; }
.t-arc-title {
  font-size: clamp(1.5rem, 3.5vw, 2.2rem);
  font-weight: 800;
  color: #fff;
  line-height: 1.1;
  text-shadow: 3px 3px 0 #ff2e63;
}
.t-arc-sub {
  margin-top: .4rem;
  font-size: .8rem;
  color: #b0a0d0;
}
.t-arc-sub:empty { display: none; }
.t-arc-eye {
  margin-top: .55rem;
  font-size: .6rem;
  letter-spacing: .2em;
  text-transform: uppercase;
  color: #08f7fe;
}
`,
  },
  {
    id: 'polaroid',
    name: 'Polaroid',
    blurb: 'Photo frame · caption under shot',
    size: 'normal',
    html: `<div class="t-pol">
  <div class="t-pol-shot">
    <div class="t-pol-eye">{{eyebrow}}</div>
    <div class="t-pol-title">{{title}}</div>
  </div>
  <div class="t-pol-cap">
    <span class="t-pol-brand">{{brand}}</span>
    <span class="t-pol-sub">{{subtitle}}</span>
  </div>
</div>`,
    css: `${SHELL}
.t-pol {
  width: min(18rem, 78vw);
  padding: .65rem .65rem 0;
  background: #f2f0ea;
  box-shadow: 0 14px 36px rgba(0,0,0,.45), 0 0 0 1px rgba(0,0,0,.08);
  transform: rotate(-1.5deg);
}
.t-pol-shot {
  aspect-ratio: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  background: linear-gradient(160deg, #1a2838, #0c141c);
  color: #fff;
  padding: 1rem;
  text-align: center;
}
.t-pol-eye {
  font-size: .65rem;
  letter-spacing: .16em;
  text-transform: uppercase;
  color: #8ab4d0;
  margin-bottom: .4rem;
}
.t-pol-title {
  font-size: clamp(1.4rem, 3.2vw, 1.9rem);
  font-weight: 800;
  line-height: 1.1;
}
.t-pol-cap {
  min-height: 2.6rem;
  padding: .65rem .4rem .85rem;
  display: flex;
  flex-direction: column;
  gap: .15rem;
  text-align: center;
  color: #2a241c;
  font-family: Georgia, "Times New Roman", serif;
}
.t-pol-brand { font-size: .85rem; font-weight: 700; }
.t-pol-brand:empty { display: none; }
.t-pol-sub { font-size: .78rem; color: #5a5048; }
.t-pol-sub:empty { display: none; }
`,
  },
  {
    id: 'ribbon-banner',
    name: 'Ribbon banner',
    blurb: 'Wide streamer ribbon · top or bottom',
    position: 'top',
    size: 'compact',
    html: `<div class="t-rib">
  <div class="t-rib-fold" aria-hidden="true"></div>
  <div class="t-rib-main">
    <span class="t-rib-eye">{{eyebrow}}</span>
    <span class="t-rib-title">{{title}}</span>
    <span class="t-rib-sub">{{subtitle}}</span>
  </div>
  <div class="t-rib-fold t-rib-fold-r" aria-hidden="true"></div>
</div>`,
    css: `${SHELL}
.alert.theme-custom { max-width: min(40rem, 92vw); }
.t-rib {
  display: flex;
  align-items: stretch;
  filter: drop-shadow(0 8px 16px rgba(0,0,0,.4));
}
.t-rib-fold {
  width: 18px;
  background: #7a1238;
  clip-path: polygon(100% 0, 100% 100%, 0 50%);
}
.t-rib-fold-r {
  clip-path: polygon(0 0, 0 100%, 100% 50%);
  background: #7a1238;
}
.t-rib-main {
  flex: 1;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: .35rem .75rem;
  padding: .55rem 1.25rem;
  background: linear-gradient(180deg, #e83e6e, #b21e4b);
  color: #fff;
  text-align: center;
}
.t-rib-eye {
  font-size: .65rem;
  font-weight: 800;
  letter-spacing: .16em;
  text-transform: uppercase;
  opacity: .9;
}
.t-rib-title {
  font-size: 1.2rem;
  font-weight: 800;
}
.t-rib-sub {
  font-size: .8rem;
  opacity: .88;
  width: 100%;
}
.t-rib-sub:empty { display: none; }
`,
  },
  {
    id: 'esports-hud',
    name: 'Esports HUD',
    blurb: 'Angular competitive banner',
    size: 'normal',
    html: `<div class="t-es">
  <div class="t-es-tag">{{eyebrow}}</div>
  <div class="t-es-body">
    <div class="t-es-brand">{{brand}}</div>
    <div class="t-es-title">{{title}}</div>
    <div class="t-es-sub">{{subtitle}}</div>
  </div>
</div>`,
    css: `${SHELL}
.t-es {
  display: flex;
  clip-path: polygon(0 0, calc(100% - 18px) 0, 100% 18px, 100% 100%, 18px 100%, 0 calc(100% - 18px));
  background: linear-gradient(120deg, #0a0e16, #121a28);
  border: 1px solid #3d8bfd;
  box-shadow: 0 0 0 1px rgba(61,139,253,.2), 0 12px 32px rgba(0,0,0,.5);
}
.t-es-tag {
  writing-mode: vertical-rl;
  transform: rotate(180deg);
  padding: .5rem .35rem;
  background: #3d8bfd;
  color: #041018;
  font-size: .65rem;
  font-weight: 800;
  letter-spacing: .14em;
  text-transform: uppercase;
  text-align: center;
}
.t-es-body {
  padding: .85rem 1.25rem .9rem 1rem;
  min-width: 0;
}
.t-es-brand {
  font-size: .72rem;
  font-weight: 700;
  letter-spacing: .08em;
  text-transform: uppercase;
  color: #3d8bfd;
  margin-bottom: .2rem;
}
.t-es-brand:empty { display: none; }
.t-es-title {
  font-size: clamp(1.45rem, 3.3vw, 2.1rem);
  font-weight: 800;
  color: #f0f6ff;
  line-height: 1.1;
}
.t-es-sub {
  margin-top: .3rem;
  font-size: .88rem;
  color: #8aa4c0;
}
.t-es-sub:empty { display: none; }
`,
  },
  {
    id: 'chain-receipt',
    name: 'Chain receipt',
    blurb: 'Mini tx receipt · explorer-ish',
    size: 'normal',
    html: `<div class="t-rx">
  <div class="t-rx-top">
    <span class="t-rx-ok">CONFIRMED</span>
    <span class="t-rx-eye">{{eyebrow}}</span>
  </div>
  <div class="t-rx-title">{{title}}</div>
  <div class="t-rx-row"><span>Brand</span><span>{{brand}}</span></div>
  <div class="t-rx-row"><span>Detail</span><span>{{subtitle}}</span></div>
  <div class="t-rx-row"><span>Source</span><span>{{source}}</span></div>
  <div class="t-rx-row"><span>Asset</span><span>{{amount}} {{symbol}}</span></div>
</div>`,
    css: `${SHELL}
.t-rx {
  width: min(22rem, 90vw);
  padding: .9rem 1rem;
  border-radius: 8px;
  background: #0f1419;
  border: 1px solid #2a3544;
  box-shadow: 0 12px 32px rgba(0,0,0,.5);
  font-family: ui-monospace, "Cascadia Code", Consolas, monospace;
  font-size: .8rem;
  color: #c8d4e0;
}
.t-rx-top {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: .55rem;
}
.t-rx-ok {
  font-size: .65rem;
  font-weight: 800;
  letter-spacing: .1em;
  color: #0d1a12;
  background: #3dff9a;
  padding: .15rem .4rem;
  border-radius: 3px;
}
.t-rx-eye {
  font-size: .65rem;
  letter-spacing: .1em;
  text-transform: uppercase;
  color: #6a7a8c;
}
.t-rx-title {
  font-size: 1.35rem;
  font-weight: 800;
  color: #fff;
  margin-bottom: .65rem;
  font-family: "Segoe UI", system-ui, sans-serif;
}
.t-rx-row {
  display: flex;
  justify-content: space-between;
  gap: .75rem;
  padding: .28rem 0;
  border-top: 1px solid #1e2834;
}
.t-rx-row span:first-child { color: #6a7a8c; }
.t-rx-row span:last-child {
  text-align: right;
  max-width: 60%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
`,
  },
  {
    id: 'heart-drop',
    name: 'Heart drop',
    blurb: 'Cute tip heart · soft pastel',
    size: 'compact',
    html: `<div class="t-hrt">
  <div class="t-hrt-icon" aria-hidden="true">♥</div>
  <div class="t-hrt-body">
    <div class="t-hrt-eye">{{eyebrow}}</div>
    <div class="t-hrt-title">{{title}}</div>
    <div class="t-hrt-sub">{{subtitle}}</div>
    <div class="t-hrt-brand">{{brand}}</div>
  </div>
</div>`,
    css: `${SHELL}
.t-hrt {
  display: flex;
  align-items: center;
  gap: .75rem;
  padding: .7rem .95rem .7rem .75rem;
  border-radius: 999px;
  background: linear-gradient(135deg, #fff0f5, #ffe4ec);
  border: 2px solid #ff9ebd;
  box-shadow: 0 10px 28px rgba(180, 40, 90, 0.25);
  color: #4a1830;
}
.t-hrt-icon {
  width: 2.6rem;
  height: 2.6rem;
  flex-shrink: 0;
  border-radius: 50%;
  display: grid;
  place-items: center;
  font-size: 1.25rem;
  color: #fff;
  background: linear-gradient(145deg, #ff6b9d, #e83e6e);
  box-shadow: 0 4px 12px rgba(232, 62, 110, 0.4);
}
.t-hrt-eye {
  font-size: .62rem;
  font-weight: 800;
  letter-spacing: .12em;
  text-transform: uppercase;
  color: #c04070;
}
.t-hrt-title {
  font-size: 1.2rem;
  font-weight: 800;
  line-height: 1.15;
  color: #3a1228;
}
.t-hrt-sub {
  font-size: .8rem;
  color: #8a4060;
  margin-top: .1rem;
}
.t-hrt-sub:empty { display: none; }
.t-hrt-brand {
  font-size: .72rem;
  font-weight: 700;
  color: #b05070;
  margin-top: .1rem;
}
.t-hrt-brand:empty { display: none; }
`,
  },
  {
    id: 'midnight-card',
    name: 'Midnight card',
    blurb: 'Deep card · left accent rail',
    size: 'normal',
    html: `<div class="t-mid">
  <div class="t-mid-rail"></div>
  <div class="t-mid-body">
    <div class="t-mid-brand">{{brand}}</div>
    <div class="t-mid-eye">{{eyebrow}}</div>
    <div class="t-mid-title">{{title}}</div>
    <div class="t-mid-sub">{{subtitle}}</div>
  </div>
</div>`,
    css: `${SHELL}
.t-mid {
  display: flex;
  border-radius: 12px;
  overflow: hidden;
  background: #12141c;
  border: 1px solid #2a2e3c;
  box-shadow: 0 14px 36px rgba(0,0,0,.5);
}
.t-mid-rail {
  width: 6px;
  background: linear-gradient(180deg, #7c5cff, #3d8bfd);
  flex-shrink: 0;
}
.t-mid-body { padding: .95rem 1.2rem 1rem; min-width: 0; }
.t-mid-brand {
  font-size: .78rem;
  font-weight: 700;
  color: #9b8cff;
  margin-bottom: .15rem;
}
.t-mid-brand:empty { display: none; }
.t-mid-eye {
  font-size: .65rem;
  letter-spacing: .14em;
  text-transform: uppercase;
  color: #6a7088;
  margin-bottom: .3rem;
}
.t-mid-title {
  font-size: clamp(1.5rem, 3.4vw, 2.2rem);
  font-weight: 800;
  color: #eef0f8;
  line-height: 1.1;
}
.t-mid-sub {
  margin-top: .35rem;
  font-size: .9rem;
  color: #8a90a8;
}
.t-mid-sub:empty { display: none; }
`,
  },
  {
    id: 'minimal-sash',
    name: 'Minimal sash',
    blurb: 'Bare amount + one line · low distraction',
    size: 'compact',
    html: `<div class="t-min">
  <span class="t-min-eye">{{eyebrow}}</span>
  <span class="t-min-title">{{title}}</span>
  <span class="t-min-sub">{{subtitle}}</span>
</div>`,
    css: `${SHELL}
.t-min {
  display: inline-flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: .35rem .65rem;
  padding: .45rem .9rem;
  border-radius: 999px;
  background: rgba(0,0,0,0.72);
  border: 1px solid rgba(255,255,255,0.18);
  box-shadow: 0 8px 24px rgba(0,0,0,.4);
}
.t-min-eye {
  font-size: .65rem;
  font-weight: 800;
  letter-spacing: .12em;
  text-transform: uppercase;
  color: rgba(255,255,255,0.55);
}
.t-min-title {
  font-size: 1.25rem;
  font-weight: 800;
  color: #fff;
}
.t-min-sub {
  font-size: .8rem;
  color: rgba(255,255,255,0.65);
}
.t-min-sub:empty { display: none; }
`,
  },
  {
    id: 'fire-streak',
    name: 'Fire streak',
    blurb: 'Warm ember edge · big tip energy',
    size: 'large',
    html: `<div class="t-fire">
  <div class="t-fire-eye">{{eyebrow}}</div>
  <div class="t-fire-brand">{{brand}}</div>
  <div class="t-fire-title">{{title}}</div>
  <div class="t-fire-sub">{{subtitle}}</div>
</div>`,
    css: `${SHELL}
.t-fire {
  padding: 1.15rem 1.4rem 1.2rem;
  border-radius: 14px;
  background:
    linear-gradient(160deg, #2a0c08 0%, #120604 55%, #1a0a04 100%);
  border: 1px solid #ff6b35;
  box-shadow:
    0 0 0 1px rgba(255, 120, 40, 0.25),
    0 0 48px rgba(255, 80, 20, 0.28),
    0 16px 40px rgba(0,0,0,.5);
  text-align: center;
}
.t-fire-eye {
  font-size: .68rem;
  font-weight: 800;
  letter-spacing: .18em;
  text-transform: uppercase;
  color: #ff9a5c;
  margin-bottom: .25rem;
}
.t-fire-brand {
  font-size: .8rem;
  font-weight: 700;
  color: #ffc090;
  margin-bottom: .3rem;
}
.t-fire-brand:empty { display: none; }
.t-fire-title {
  font-size: clamp(1.9rem, 4.5vw, 2.8rem);
  font-weight: 900;
  color: #fff5ee;
  line-height: 1.05;
  text-shadow: 0 0 24px rgba(255, 100, 40, 0.55);
}
.t-fire-sub {
  margin-top: .4rem;
  font-size: 1rem;
  color: #e0a080;
  font-weight: 600;
}
.t-fire-sub:empty { display: none; }
`,
  },
]
