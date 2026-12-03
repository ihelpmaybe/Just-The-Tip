import { OVERLAY_TEMPLATES, type OverlayTemplate } from '../templates'
import { OVERLAY_MENU_LAYOUTS } from '../menuStyle'
import { BRAND_KIT_LINKS, pulsePackStreamQrItems } from '../pulseBundle'
function escapeAttr(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
}

function templateOptionsHtml(): string {
  return OVERLAY_TEMPLATES.map(
    (t) =>
      `<option value="${escapeAttr(t.id)}">${escapeAttr(t.name)} — ${escapeAttr(t.blurb)}</option>`,
  ).join('')
}

export function findTemplateByContent(
  html: string,
  css: string,
): OverlayTemplate | undefined {
  const h = html.trim()
  const c = css.trim()
  return (
    OVERLAY_TEMPLATES.find((t) => t.html.trim() === h && t.css.trim() === c) ||
    OVERLAY_TEMPLATES.find((t) => t.html.trim() === h)
  )
}

function brandingModalHtml(): string {
  // Three kits people actually want. PLS is PulseChain’s gas token — same brand pack.
  const kits: Array<{
    title: string
    blurb: string
    logo: string
    url: string
    cta: string
  }> = [
    {
      title: 'HEX',
      blurb: 'Logos & guidelines from HEX.COM',
      logo: '/brand/hex-mark.svg',
      url: BRAND_KIT_LINKS.hex.url,
      cta: 'HEX brand kit',
    },
    {
      title: 'PulseChain · PLS',
      blurb: 'Chain logo pack (PLS uses the same brand)',
      logo: '/brand/pulsechain-mark.svg',
      url: BRAND_KIT_LINKS.pulsechainMedia.url,
      cta: 'PulseChain media kit',
    },
    {
      title: 'PulseX · PLSX',
      blurb: 'DEX logo pack from PulseX.com',
      logo: '/brand/pulsex-mark.svg',
      url: BRAND_KIT_LINKS.pulsex.url,
      cta: 'PulseX brand kit',
    },
  ]
  const kitCards = kits
    .map(
      (k) => `
        <a class="obs-brand-card obs-brand-card-link" href="${escapeAttr(k.url)}" target="_blank" rel="noopener noreferrer">
          <img class="obs-brand-mark" src="${escapeAttr(k.logo)}" alt="" width="40" height="40" decoding="async" />
          <div class="obs-brand-card-copy">
            <h4>${escapeAttr(k.title)}</h4>
            <p>${escapeAttr(k.blurb)}</p>
            <span class="obs-brand-cta">${escapeAttr(k.cta)} →</span>
          </div>
        </a>`,
    )
    .join('')

  return `
        <div id="obs-branding-modal" class="pattern-wizard obs-branding-modal" hidden>
          <div
            class="pattern-wizard-panel obs-branding-panel"
            role="dialog"
            aria-modal="true"
            aria-labelledby="obs-branding-h"
          >
            <div class="pattern-catalog-head">
              <h3 id="obs-branding-h">Branding</h3>
              <button type="button" class="btn ghost tiny" id="btn-obs-branding-close" aria-label="Close branding">Close</button>
            </div>

            <p class="obs-branding-lead">
              Need logos for thumbnails, panels, or socials? Open the official kits.
              Want logos on tip alerts? Toggle them on — no files to download.
            </p>

            <div class="obs-brand-official-grid">
              ${kitCards}
            </div>

            <div class="obs-brand-stream-box">
              <p class="obs-look-shared-title">On tip alerts</p>
              <p class="hint" style="margin:0 0 0.55rem">
                Ecosystem marks already ship with the app. Use
                <strong>Copy OBS URL</strong> on the page behind this dialog, then:
              </p>
              <button type="button" class="btn primary" id="btn-obs-branding-eco-on">
                Show ecosystem logos on tip alerts
              </button>
              <p class="setup-note" id="obs-branding-status" role="status"></p>
            </div>
          </div>
        </div>`
}

function menuLayoutGalleryHtml(): string {
  return OVERLAY_MENU_LAYOUTS.map((l) => {
    const badge = l.badge
      ? `<span class="pill">${escapeAttr(l.badge)}</span>`
      : ''
    return `
            <button type="button" class="obs-menu-layout-card" data-menu-layout="${escapeAttr(l.id)}" aria-pressed="false">
              <span class="obs-menu-layout-thumb" id="obs-menu-thumb-${escapeAttr(l.id)}"></span>
              <span class="obs-menu-layout-copy">
                <span class="obs-menu-layout-name">${escapeAttr(l.name)}</span>
                ${badge}
              </span>
              <span class="obs-menu-layout-blurb">${escapeAttr(l.blurb)}</span>
            </button>`
  }).join('')
}

/** HTML for layout `page-obs` (single composition unit). */
export function streamTipAlertPageHtml(): string {
  return `
      <div id="page-obs" class="page-settings stream-tip-alert" hidden>
        <p class="settings-intro">
          Three separate OBS Browser Sources: tip pop-up, always-on tip menu, and optional QR carousel.
          Picture below is the pop-up. Build the readable price list in <strong>Tip menu overlay</strong>.
          PulseChain only. Keep Just The Tip running while live.
        </p>

        <section class="settings-block" aria-labelledby="obs-h">
          <div class="settings-block-head">
            <h2 id="obs-h">Stream tip alert</h2>
            <span class="pill" id="obs-clients-pill">0 watching</span>
          </div>
          <p class="hint">
            OBS: paste this URL (transparent, 1920×1080). Pop-up only — the always-on price list is the Tip menu overlay URL below.
            Add the carousel URL only if you want rotating QRs.
            <strong>Open dark preview</strong> uses a dark background so you can see it in a browser tab.
          </p>
          <label class="field grow">
            <span>Browser Source URL (OBS — transparent)</span>
            <input id="obs-overlay-url" type="text" readonly spellcheck="false" />
          </label>
          <div class="actions obs-actions">
            <button type="button" class="btn primary" id="btn-obs-copy">Copy OBS URL</button>
            <button type="button" class="btn" id="btn-obs-open">Open dark preview</button>
            <button type="button" class="btn ghost" id="btn-obs-test">Send test tip</button>
            <button type="button" class="btn ghost" id="btn-obs-test-pool">Send test pool swap</button>
            <button type="button" class="btn" id="btn-obs-branding" title="Official HEX, PulseChain, PulseX brand kits + tip logos">Branding</button>
          </div>
          <p class="setup-note" id="obs-status" role="status"></p>

          <div class="obs-look-preview-wrap obs-board-preview-wrap">
            <p class="obs-look-preview-label">What OBS shows</p>
            <div
              class="obs-look-preview"
              id="obs-board-preview"
              aria-label="Tip pop-up sample"
            ></div>
            <p class="hint obs-look-preview-hint">
              Sample of the tip pop-up. <strong>Open dark preview</strong> is the full-size version.
              The live price list is built under <strong>Tip menu overlay</strong>.
            </p>
          </div>

          <details class="obs-advanced-details obs-look-fold" id="obs-look-fold">
            <summary>
              <span class="obs-look-fold-title">Customize look</span>
              <span class="pill" id="obs-look-mode-pill">Built-in</span>
            </summary>
            <p class="hint" id="obs-look-h">
              Theme, size, and filters for tip pop-ups. Changes apply live without reloading OBS.
            </p>

            <div class="obs-look-tabs" role="tablist" aria-label="Look style">
              <button type="button" class="obs-look-tab is-active" role="tab" id="obs-tab-builtin" aria-selected="true" aria-controls="obs-panel-builtin" data-look-mode="builtin">Built-in themes</button>
              <button type="button" class="obs-look-tab" role="tab" id="obs-tab-template" aria-selected="false" aria-controls="obs-panel-template" data-look-mode="template">Template packs</button>
            </div>
            <input type="hidden" id="obs-look-mode" value="builtin" />

            <div class="obs-look-preview-wrap">
              <p class="obs-look-preview-label">Live preview</p>
              <div
                class="obs-look-preview"
                id="obs-look-preview"
                aria-live="polite"
                aria-label="Tip alert look preview"
              ></div>
              <p class="hint obs-look-preview-hint">
                Updates as you change theme or template — no need to open dark preview for a quick look.
              </p>
            </div>

            <div class="obs-look-panel" role="tabpanel" id="obs-panel-builtin" aria-labelledby="obs-tab-builtin">
              <p class="obs-look-panel-title">Card color</p>
              <div class="settings-grid">
                <label class="field grow">
                  <span>Theme color</span>
                  <select id="obs-theme">
                    <option value="cyan">Cyan</option>
                    <option value="pink">Pink</option>
                    <option value="gold">Gold</option>
                    <option value="soft">Soft</option>
                  </select>
                </label>
              </div>
              <p class="hint">Simple colored tip cards. Position, size, and text live below.</p>
            </div>

            <div class="obs-look-panel" role="tabpanel" id="obs-panel-template" aria-labelledby="obs-tab-template" hidden>
              <p class="obs-look-panel-title">Window design</p>
              <div class="settings-grid">
                <label class="field grow">
                  <span>Template pack</span>
                  <select id="obs-template">${templateOptionsHtml()}</select>
                </label>
              </div>
              <p class="hint obs-template-blurb" id="obs-template-blurb"></p>
              <details class="obs-advanced-details" id="obs-advanced">
                <summary>Edit HTML / CSS</summary>
                <p class="hint">
                  Tokens:
                  <code>{{title}}</code> <code>{{subtitle}}</code> <code>{{eyebrow}}</code>
                  <code>{{brand}}</code> <code>{{amount}}</code> <code>{{symbol}}</code>
                  <code>{{source}}</code> <code>{{eco}}</code> (ecosystem logo strip).
                  Switching to Built-in clears this.
                </p>
                <label class="field grow">
                  <span>Custom HTML</span>
                  <textarea id="obs-custom-html" rows="7" spellcheck="false"></textarea>
                </label>
                <label class="field grow">
                  <span>Custom CSS</span>
                  <textarea id="obs-custom-css" rows="8" spellcheck="false"></textarea>
                </label>
              </details>
            </div>

            <div class="obs-look-shared">
              <p class="obs-look-shared-title">All looks</p>
              <div class="settings-grid">
                <label class="field">
                  <span>Position</span>
                  <select id="obs-position">
                    <option value="bottom">Bottom center</option>
                    <option value="top">Top center</option>
                    <option value="bottom-left">Bottom left</option>
                    <option value="bottom-right">Bottom right</option>
                    <option value="top-left">Top left</option>
                    <option value="top-right">Top right</option>
                  </select>
                </label>
                <label class="field">
                  <span>Size</span>
                  <select id="obs-size">
                    <option value="compact">Compact</option>
                    <option value="normal">Normal</option>
                    <option value="large">Large</option>
                  </select>
                </label>
                <label class="field">
                  <span>Hold (seconds)</span>
                  <input id="obs-hold" type="number" min="2" max="20" step="1" />
                </label>
                <label class="field">
                  <span>Label (above amount)</span>
                  <input id="obs-eyebrow" type="text" maxlength="32" placeholder="Tip" spellcheck="false" />
                </label>
                <label class="field">
                  <span>Brand line (optional)</span>
                  <input id="obs-brand" type="text" maxlength="48" placeholder="Your stream name" spellcheck="false" />
                </label>
                <label class="field">
                  <span>Wallet tip alert minimum</span>
                  <input id="obs-wallet-min" type="number" min="0" step="any" />
                </label>
                <label class="field">
                  <span>Pool / chain event alert minimum</span>
                  <input id="obs-pool-min" type="number" min="0" step="any" />
                </label>
              </div>
              <div class="obs-toggles">
                <label class="field settings-toggle-field">
                  <span>Show pattern line</span>
                  <input type="checkbox" id="obs-show-pattern" />
                </label>
                <label class="field settings-toggle-field">
                  <span>Show pool / chain event alerts (same OBS tip card)</span>
                  <input type="checkbox" id="obs-show-pool-alerts" />
                </label>
                <label class="field settings-toggle-field">
                  <span>Show pool name</span>
                  <input type="checkbox" id="obs-show-pool-label" />
                </label>
                <label class="field settings-toggle-field">
                  <span>Show dry-run / tests</span>
                  <input type="checkbox" id="obs-show-dry" />
                </label>
                <label class="field settings-toggle-field">
                  <span>Show connection status on alert page</span>
                  <input type="checkbox" id="obs-show-status" />
                </label>
                <label class="field settings-toggle-field">
                  <span>PulseChain ecosystem logos</span>
                  <input type="checkbox" id="obs-show-eco" />
                </label>
              </div>
            </div>
          </details>
        </section>

        ${brandingModalHtml()}

        <section class="settings-block" aria-labelledby="obs-menu-h">
          <div class="settings-block-head">
            <h2 id="obs-menu-h">Tip menu overlay</h2>
          </div>
          <p class="hint">
            Always-on price list for OBS. Same patterns and amounts as <strong>Tip menu</strong>.
            Separate Browser Source (transparent, 1920×1080). Pick a layout — Side list is the cam default.
            Changes apply live without reloading OBS.
          </p>
          <label class="field grow">
            <span>Browser Source URL (OBS — transparent)</span>
            <input id="obs-menu-url" type="text" readonly spellcheck="false" />
          </label>
          <div class="actions obs-actions">
            <button type="button" class="btn primary" id="btn-obs-menu-copy">Copy OBS URL</button>
            <button type="button" class="btn" id="btn-obs-menu-open">Open dark preview</button>
          </div>
          <p class="setup-note" id="obs-menu-status" role="status"></p>

          <p class="obs-look-shared-title">Layout</p>
          <div class="obs-menu-gallery" role="listbox" aria-label="Tip menu overlay layouts">
            ${menuLayoutGalleryHtml()}
          </div>
          <input type="hidden" id="obs-menu-layout" value="side" />

          <div class="obs-look-preview-wrap">
            <p class="obs-look-preview-label">Live preview</p>
            <div
              class="obs-look-preview"
              id="obs-menu-preview"
              aria-label="Tip menu overlay preview"
            ></div>
            <p class="hint obs-look-preview-hint" id="obs-menu-empty-hint">
              Set patterns and prices on Tip menu — this overlay follows that list.
            </p>
          </div>

          <div class="settings-grid">
            <label class="field">
              <span>Position</span>
              <select id="obs-menu-position">
                <option value="top-left">Top left</option>
                <option value="top-right">Top right</option>
                <option value="bottom-left">Bottom left</option>
                <option value="bottom-right">Bottom right</option>
                <option value="top">Top center</option>
                <option value="bottom">Bottom center</option>
              </select>
            </label>
            <label class="field">
              <span>Size</span>
              <select id="obs-menu-size">
                <option value="compact">Compact</option>
                <option value="normal">Normal</option>
                <option value="large">Large</option>
              </select>
            </label>
            <label class="field">
              <span>Theme</span>
              <select id="obs-menu-theme">
                <option value="cyan">Cyan</option>
                <option value="pink">Pink</option>
                <option value="gold">Gold</option>
                <option value="soft">Soft</option>
              </select>
            </label>
            <label class="field">
              <span>Panel opacity</span>
              <input id="obs-menu-opacity" type="range" min="0.4" max="0.95" step="0.01" />
            </label>
            <label class="field">
              <span>Max rows</span>
              <input id="obs-menu-max-rows" type="number" min="1" max="16" step="1" />
            </label>
            <label class="field grow">
              <span>Headline</span>
              <input id="obs-menu-headline" type="text" maxlength="48" placeholder="Tip menu" spellcheck="false" />
            </label>
            <label class="field grow">
              <span>Brand</span>
              <input id="obs-menu-brand" type="text" maxlength="48" placeholder="Optional stream name" spellcheck="false" />
            </label>
            <label class="field settings-toggle-field">
              <span>Featured patterns first</span>
              <input type="checkbox" id="obs-menu-featured-first" />
            </label>
            <label class="field settings-toggle-field">
              <span>Show toy note</span>
              <input type="checkbox" id="obs-menu-show-note" />
            </label>
            <label class="field settings-toggle-field">
              <span>Show blurb</span>
              <input type="checkbox" id="obs-menu-show-blurb" />
            </label>
          </div>
        </section>

        <section class="settings-block" aria-labelledby="obs-qr-h">
          <div class="settings-block-head">
            <h2 id="obs-qr-h">Tip QR · carousel</h2>
            <button type="button" class="pill obs-qr-header-toggle" id="obs-qr-enabled-pill" aria-pressed="false">OFF</button>
          </div>
          <p class="hint">
            Optional third source. Tip pop-ups stay on the Stream tip alert URL above —
            this carousel is QR slides only (no tip alert overlay).
            Rotation is <strong>pre-show</strong> (how to join + links) →
            <strong>tip menu</strong> (one QR per pattern) →
            <strong>post-show</strong> (same join slides again).
            Tick what you want in each block. Nothing ticked = hidden, no empty box.
          </p>
          <label class="field grow">
            <span>Carousel / QR Browser Source URL (OBS — transparent)</span>
            <input id="obs-qr-url" type="text" readonly spellcheck="false" />
          </label>
          <div class="actions obs-actions">
            <button type="button" class="btn primary" id="btn-obs-qr-copy">Copy carousel URL</button>
            <button type="button" class="btn" id="btn-obs-qr-open">Open dark preview</button>
          </div>
          <p class="setup-note" id="obs-qr-status" role="status"></p>
          <div class="settings-grid">
            <label class="field grow">
              <span>Label</span>
              <input id="obs-qr-label" type="text" maxlength="48" placeholder="Tip on PulseChain" spellcheck="false" />
            </label>
            <label class="field">
              <span>Brand under QR</span>
              <input id="obs-qr-brand" type="text" maxlength="48" placeholder="Your stream name" spellcheck="false" />
            </label>
            <label class="field">
              <span>Position</span>
              <select id="obs-qr-position">
                <option value="bottom-right">Bottom right</option>
                <option value="bottom-left">Bottom left</option>
                <option value="bottom">Bottom center</option>
                <option value="top-right">Top right</option>
                <option value="top-left">Top left</option>
                <option value="top">Top center</option>
              </select>
            </label>
            <label class="field">
              <span>Size</span>
              <select id="obs-qr-size">
                <option value="sm">Small</option>
                <option value="md">Medium</option>
                <option value="lg">Large</option>
              </select>
            </label>
            <label class="field">
              <span>Look</span>
              <select id="obs-qr-theme">
                <option value="pulse">Pulse</option>
                <option value="dark">Dark</option>
                <option value="light">Light</option>
              </select>
            </label>
            <label class="field">
              <span>Seconds per slide</span>
              <input id="obs-qr-dwell" type="number" min="1" max="20" step="1" />
            </label>
            <label class="field settings-toggle-field obs-qr-master-toggle">
              <span>QR carousel on</span>
              <input type="checkbox" id="obs-qr-carousel" />
            </label>
            <label class="field settings-toggle-field">
              <span>Show shortened address</span>
              <input type="checkbox" id="obs-qr-show-addr" />
            </label>
          </div>
          <p class="obs-look-shared-title" style="margin-top:0.75rem">During the show · creator wallet QRs</p>
          <p class="hint" style="margin-top:0">
            One slide per On pattern. <strong>Featured</strong> patterns go first (then cheapest). Each QR pays your receive wallet only.
          </p>
          <div class="obs-toggles obs-slide-toggles">
            <div class="obs-slide-row">
              <label class="field settings-toggle-field">
                <span>Tip menu (creator wallet · FEAT pattern)</span>
                <input type="checkbox" id="obs-qr-slide-menu" />
              </label>
              <button type="button" class="btn ghost obs-slide-edit" data-slide-edit="menu">Edit</button>
            </div>
          </div>
          <p class="obs-look-shared-title" style="margin-top:0.75rem">Pre &amp; post show · how to join</p>
          <p class="hint" style="margin-top:0">
            <strong>Creator wallet</strong> slides (Tip QR, tip menu) encode your receive address.
            <strong>Website link</strong> slides below open public URLs only — no 0x addresses.
          </p>
          <div class="obs-toggles obs-slide-toggles">
            <div class="obs-slide-row">
              <label class="field settings-toggle-field">
                <span>How to participate</span>
                <input type="checkbox" id="obs-qr-slide-how" />
              </label>
              <button type="button" class="btn ghost obs-slide-edit" data-slide-edit="how">Edit</button>
            </div>
            <div class="obs-slide-row">
              <label class="field settings-toggle-field">
                <span>Tip QR (creator wallet)</span>
                <input type="checkbox" id="obs-qr-slide-qr" />
              </label>
              <button type="button" class="btn ghost obs-slide-edit" data-slide-edit="qr">Edit</button>
            </div>
            <div class="obs-slide-row">
              <label class="field settings-toggle-field">
                <span>Brand spotlight</span>
                <input type="checkbox" id="obs-qr-slide-brand" />
              </label>
              <button type="button" class="btn ghost obs-slide-edit" data-slide-edit="brand">Edit</button>
            </div>
            <div class="obs-slide-row">
              <label class="field settings-toggle-field">
                <span>Ecosystem logos</span>
                <input type="checkbox" id="obs-qr-slide-eco" />
              </label>
              <button type="button" class="btn ghost obs-slide-edit" data-slide-edit="eco">Edit</button>
            </div>
          </div>
          <p class="obs-look-shared-title" style="margin-top:0.75rem">PulseChain pack · website link QRs</p>
          <p class="hint" style="margin-top:0">
            Scan-to-open public sites (Tip Wallet, PulseScan, bridge…). These are <strong>not</strong> payment QRs — fans do not send tips to these links.
          </p>
          <div class="obs-toggles obs-slide-toggles" id="obs-qr-pack-toggles">
            ${pulsePackStreamQrItems()
              .map(
                (it) => `
            <div class="obs-slide-row">
              <label class="field settings-toggle-field">
                <span>${it.label}</span>
                <input type="checkbox" id="obs-qr-pack-${it.id}" data-pack-id="${it.id}" />
              </label>
              <button type="button" class="btn ghost obs-slide-edit" data-slide-edit="pack:${it.id}">Edit</button>
            </div>`,
              )
              .join('')}
          </div>
          <details class="obs-advanced-details obs-qr-edit" id="obs-qr-slide-editor" hidden>
            <summary id="obs-qr-slide-editor-summary">Edit slide HTML</summary>
            <p class="hint" id="obs-qr-slide-editor-hint">
              Tokens:
              <code>{{label}}</code> <code>{{brand}}</code> <code>{{brandOrLabel}}</code>
              <code>{{qrSvg}}</code> <code>{{shortAddress}}</code> <code>{{ecoHtml}}</code>
              <code>{{default}}</code> (built-in HTML) · pack:
              <code>{{packLabel}}</code> <code>{{packQrSvg}}</code> <code>{{packLogo}}</code>
            </p>
            <input type="hidden" id="obs-qr-edit-key" value="" />
            <label class="field grow">
              <span id="obs-qr-slide-html-label">Slide HTML</span>
              <textarea id="obs-qr-slide-html" rows="8" spellcheck="false"></textarea>
            </label>
            <div class="actions obs-actions">
              <button type="button" class="btn primary" id="btn-obs-qr-slide-save">Save slide HTML</button>
              <button type="button" class="btn ghost" id="btn-obs-qr-slide-reset">Reset to built-in</button>
              <button type="button" class="btn" id="btn-obs-qr-slide-close">Close</button>
            </div>
            <p class="setup-note" id="obs-qr-slide-edit-status" role="status"></p>
          </details>
          <details class="obs-advanced-details" id="obs-qr-css-editor">
            <summary>Carousel CSS (all slides)</summary>
            <p class="hint">
              Extra CSS for the OBS carousel card. Targets built-in classes like
              <code>.card</code>, <code>.label</code>, <code>.qr-wrap</code>, <code>.menu-row</code>.
            </p>
            <label class="field grow">
              <span>Custom CSS</span>
              <textarea id="obs-qr-custom-css" rows="8" spellcheck="false"></textarea>
            </label>
          </details>
          <p class="hint" id="obs-qr-addr-hint">No receive wallet set yet — add one on Home.</p>
        </section>

        <section class="settings-block">
          <ol class="obs-steps hint">
            <li>OBS → Sources → + → Browser for the tip pop-up URL</li>
            <li>Add a second Browser Source for the <strong>Tip menu overlay</strong> URL (always-on prices)</li>
            <li>Customize look under <strong>Customize look</strong>, then Send test tip</li>
            <li>Optional: add a third Browser Source for tip QR carousel</li>
            <li>Paste each OBS URL without <code>?preview</code>; keep Just The Tip running while live</li>
            <li><strong>Branding</strong> — official logo kits (HEX / PulseChain / PulseX)</li>
          </ol>
        </section>
      </div>
  `
}

