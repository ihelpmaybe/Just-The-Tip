import { APP_LOGO, APP_NAME, APP_VERSION } from '../../version'

/** Full app shell HTML (pages + drawer + footer). */
export function pageMenuHtml(): string {
  return `
      <div id="page-menu" class="page-settings" hidden>
        <section class="settings-block menu-token-block" aria-labelledby="menu-token-h">
          <div class="settings-block-head">
            <h2 id="menu-token-h">Whitelist</h2>
            <p class="settings-block-note">
              Pick PLS from Suggestions, or paste a contract and Save token.
            </p>
          </div>
          <div class="menu-token-board">
            <div class="settings-grid token-tips-grid">
              <label class="field grow">
                <span>ERC/PRC-20</span>
                <input id="token" type="text" placeholder="0x… — leave empty for native PLS" spellcheck="false" autocomplete="off" />
              </label>
              <label class="field narrow">
                <span>Decimals</span>
                <input id="token-dec" type="number" min="0" max="36" />
              </label>
              <label class="field narrow">
                <span>Symbol</span>
                <input id="token-sym" type="text" placeholder="HEX" maxlength="16" spellcheck="false" />
              </label>
              <label class="field token-label-field">
                <span>Token name</span>
                <input
                  id="token-label"
                  type="text"
                  maxlength="48"
                  placeholder="Optional nickname"
                  spellcheck="false"
                  autocomplete="off"
                />
              </label>
              <div class="token-tip-actions">
                <button type="button" class="btn primary tiny" id="btn-save-token" title="Save this token to your list">Save token</button>
              </div>
            </div>
            <div class="menu-coin-prices" id="menu-coin-price" aria-live="polite"></div>
          </div>
          <div class="actions menu-coin-matrix-actions">
            <button type="button" class="btn primary tiny" id="btn-coin-csv-export" title="Download current coin reward CSV">Export CSV</button>
            <button type="button" class="btn ghost tiny" id="btn-coin-csv-starter" title="Download a starter CSV from saved tokens × patterns">Starter CSV</button>
            <label class="btn ghost tiny file-btn" title="Replace rewards from a CSV file">
              Import CSV
              <input id="coin-csv-import" type="file" accept=".csv,text/csv,text/plain" hidden />
            </label>
            <button type="button" class="btn ghost tiny" id="btn-coin-csv-clear" title="Remove all coin reward rows">Clear CSV</button>
          </div>
        </section>

        <section class="settings-block menu-catalog-block" aria-labelledby="menu-toys-h">
          <div class="menu-toys-compact" aria-labelledby="menu-toys-h">
            <div class="settings-block-head menu-toys-head">
              <h2 id="menu-toys-h">Toys</h2>
              <div class="menu-toy-picker" id="menu-toy-ticks" aria-label="Search toys for tip menu">
                <div class="menu-toy-chips" id="menu-toy-chips" hidden></div>
                <div class="menu-toy-search-row">
                  <label class="field menu-toy-search-field">
                    <span class="visually-hidden">Search toys</span>
                    <input
                      id="menu-toy-search"
                      type="search"
                      placeholder="Search…"
                      autocomplete="off"
                      spellcheck="false"
                    />
                  </label>
                  <p class="menu-toy-loading" id="menu-toy-loading" hidden role="status" aria-live="polite">
                    <span class="menu-toy-loading-spin" aria-hidden="true"></span>
                    <span class="menu-toy-loading-text">Loading…</span>
                  </p>
                </div>
                <div class="menu-toy-results" id="menu-toy-results" role="listbox" aria-label="Matching toys" hidden></div>
              </div>
              <div class="actions menu-toy-actions">
                <button type="button" class="btn ghost tiny" id="btn-menu-share" title="Name, socials, Export HTML / JPG">Share</button>
                <button type="button" class="btn ghost tiny" id="btn-pattern-catalog" title="Browse and re-add tip menu patterns">Catalog</button>
                <button type="button" class="btn primary tiny" id="btn-pattern-create" title="Create a custom pattern">Create</button>
                <button type="button" class="btn ghost tiny" id="btn-menu-toys-import" title="Show only toys currently linked on Device">Use linked</button>
                <button type="button" class="btn ghost tiny" id="btn-menu-toys-none" title="Clear selected toys">Clear</button>
              </div>
              <select id="menu-sort" class="menu-sort-select" aria-label="Sort patterns"></select>
            </div>
          </div>

          <article class="pattern-card menu-pattern-tools-card" id="menu-pattern-tools-card" aria-label="Pattern tools">
            <div class="pattern-card-main menu-pattern-tools-main">
              <label class="field menu-base-field pattern-toy-currency-field">
                <span id="menu-tools-currency-label">Currency</span>
                <select
                  id="menu-tip-currency"
                  aria-label="Tip coin for this toy"
                  title="Only selected coin chips appear here. Pick one to set that tip coin on every pattern for this toy."
                >
                  <option value="">Select coins above</option>
                </select>
              </label>
              <div class="menu-usd-range-row">
                <label class="field menu-base-field menu-usd-lo-field">
                  <span id="menu-tools-lo-label">Low</span>
                  <div class="menu-usd-input">
                    <span class="menu-usd-affix" aria-hidden="true">$</span>
                    <input id="menu-base-price" type="number" min="0" step="0.01" inputmode="decimal" aria-label="Lowest tip in USD" />
                  </div>
                </label>
                <label class="field menu-base-field menu-top-field menu-usd-hi-field">
                  <span id="menu-tools-hi-label">High</span>
                  <div class="menu-usd-input">
                    <span class="menu-usd-affix" aria-hidden="true">$</span>
                    <input id="menu-top-price" type="number" min="0" step="0.01" inputmode="decimal" aria-label="Highest tip in USD" />
                  </div>
                </label>
              </div>
              <label class="field menu-base-field menu-max-vibe-field">
                <span id="menu-tools-max-vibe-label">Max vibe</span>
                <div class="menu-max-vibe-control">
                  <input
                    id="menu-max-vibe"
                    type="range"
                    min="1"
                    max="8"
                    step="1"
                    value="8"
                    aria-label="Maximum vibration strength"
                    title="Caps every pattern peak for this toy (1 = soft … 8 = full)"
                  />
                  <output id="menu-max-vibe-val" for="menu-max-vibe">8/8</output>
                </div>
              </label>
              <div class="pattern-card-actions menu-pattern-tools-actions">
                <button
                  type="button"
                  class="btn primary tiny"
                  id="btn-menu-base-apply"
                  title="Enter cheapest / most expensive in USD for the active toy tab. Scale converts to the tip coin and prices by duration — shortest → cheapest, longest → most expensive. Each toy keeps its own ladder."
                >
                  Scale menu
                </button>
              </div>
            </div>
          </article>

          <input type="file" id="menu-toy-pack-import" accept="application/json,.json" hidden />
          <div class="pattern-list" id="pattern-list"></div>
        </section>

        <div id="menu-share-modal" class="pattern-wizard menu-share-modal" hidden>
          <div
            class="pattern-wizard-panel menu-share-panel"
            role="dialog"
            aria-modal="true"
            aria-labelledby="menu-share-h"
          >
            <div class="pattern-catalog-head">
              <h3 id="menu-share-h">Share card</h3>
              <button type="button" class="btn ghost tiny" id="btn-menu-share-close" aria-label="Close share card">Close</button>
            </div>
            <div class="actions menu-export-actions">
              <button type="button" class="btn ghost tiny" id="btn-export-menu-html" title="Download index.html for fans (drag to Netlify Drop)">Export HTML</button>
              <div class="menu-jpg-export">
                <button type="button" class="btn primary tiny" id="btn-export-menu-jpg" title="Download tip menu as JPG">Export JPG</button>
                <div class="menu-orient-row" role="group" aria-label="JPG orientation">
                  <label class="menu-orient-tick">
                    <input type="radio" name="export-orient" id="export-orient-landscape" value="landscape" checked />
                    <span>Landscape</span>
                  </label>
                  <label class="menu-orient-tick">
                    <input type="radio" name="export-orient" id="export-orient-portrait" value="portrait" />
                    <span>Portrait</span>
                  </label>
                </div>
              </div>
            </div>
            <p class="hint menu-html-host-hint">
              <strong>Export HTML</strong> downloads <code>index.html</code> for
              <a href="https://app.netlify.com/drop" target="_blank" rel="noopener noreferrer">Netlify Drop</a>,
              <a href="https://pages.cloudflare.com/" target="_blank" rel="noopener noreferrer">Cloudflare Pages</a>,
              or
              <a href="https://pages.github.com/" target="_blank" rel="noopener noreferrer">GitHub Pages</a>.
              Tip coin is set on this page. Export needs a tip wallet on Home so the QR and amounts work.
            </p>
          </div>
        </div>

        <div id="export-need-wallet-modal" class="pattern-wizard export-need-wallet-modal" hidden>
          <div
            class="pattern-wizard-panel export-need-wallet-panel"
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="export-need-wallet-h"
          >
            <h3 id="export-need-wallet-h">PLEASE ADD A TIP WALLET FIRST</h3>
            <p class="hint">Set a receive address on Home, then export again.</p>
            <div class="actions">
              <button type="button" class="btn primary" id="btn-export-need-wallet-ok">OK</button>
            </div>
          </div>
        </div>

      </div>

        <div id="pattern-catalog" class="pattern-wizard pattern-catalog-modal" hidden>
          <div class="pattern-wizard-panel pattern-catalog-panel" role="dialog" aria-modal="true" aria-labelledby="pattern-catalog-title">
            <div class="pattern-catalog-head">
              <h3 id="pattern-catalog-title">Pattern catalog</h3>
              <button type="button" class="btn ghost tiny" id="btn-pattern-catalog-close" aria-label="Close catalog">Close</button>
            </div>
            <p class="hint" id="pattern-catalog-count">Built-in stock patterns · browse, test, edit, or duplicate</p>
            <div class="pattern-catalog-toolbar">
              <label class="field grow">
                <span class="sr-only">Search patterns</span>
                <input
                  id="pattern-catalog-search"
                  type="search"
                  placeholder="Search name, tag, id…"
                  autocomplete="off"
                />
              </label>
              <label class="field">
                <span class="sr-only">Toy</span>
                <select id="pattern-catalog-toy" aria-label="Filter by toy">
                  <option value="">All toys</option>
                </select>
              </label>
            </div>
            <div class="pattern-catalog-body" id="pattern-catalog-body"></div>
          </div>
        </div>

        <div id="pattern-wizard" class="pattern-wizard" hidden>
          <div class="pattern-wizard-panel" role="dialog" aria-labelledby="pattern-wizard-title" aria-modal="true">
            <h3 id="pattern-wizard-title">Create pattern</h3>
            <input type="hidden" id="wizard-mode" value="create" />
            <input type="hidden" id="wizard-id" value="" />

            <div class="wizard-form">
              <label class="field">
                <span>Name</span>
                <input id="wizard-name" type="text" maxlength="48" autocomplete="off" />
              </label>
              <label class="field">
                <span>Blurb</span>
                <input id="wizard-blurb" type="text" maxlength="120" autocomplete="off" />
              </label>
              <label class="field">
                <span>Tag</span>
                <input id="wizard-tag" type="text" list="wizard-tag-list" maxlength="24" autocomplete="off" />
                <datalist id="wizard-tag-list"></datalist>
              </label>
              <label class="field">
                <span>Tip price</span>
                <input id="wizard-price" type="number" min="0" step="any" inputmode="decimal" />
              </label>
              <div class="field wizard-needs">
                <span>Requires (for toy filter)</span>
                <div class="wizard-need-row" id="wizard-needs">
                  <label class="wizard-need"><input type="checkbox" value="multi" /> Multi-motor</label>
                  <label class="wizard-need"><input type="checkbox" value="rotate" /> Rotate</label>
                  <label class="wizard-need"><input type="checkbox" value="air" /> Air / pump</label>
                  <label class="wizard-need"><input type="checkbox" value="thrust" /> Thrust</label>
                </div>
                <p class="hint">Tick <strong>Multi-motor</strong> for Gemini / Edge (M1 + M2). Leave empty for single-vibe toys.</p>
              </div>
              <label class="field">
                <span>Step length (ms)</span>
                <input id="wizard-interval" type="number" min="80" max="2000" step="10" />
              </label>
              <div class="field wizard-strength-field">
                <span id="wizard-strength-label">Strength steps (0–8)</span>
                <p class="hint" id="wizard-strength-hint">
                  Each box is one beat. With Multi-motor, pick Both / L / R per beat.
                </p>
                <div class="wizard-strengths" id="wizard-strengths"></div>
                <div class="actions wizard-strength-actions">
                  <button type="button" class="btn ghost tiny" id="btn-wizard-add-step">Add step</button>
                  <button type="button" class="btn ghost tiny" id="btn-wizard-rm-step">Remove last</button>
                </div>
              </div>
              <div class="field wizard-preview-field">
                <span>Preview</span>
                <div class="wizard-preview pattern-viz pattern-viz-multi" id="wizard-preview" aria-live="polite"></div>
              </div>
            </div>

            <p class="err" id="wizard-err" hidden role="alert"></p>
            <div class="actions pattern-wizard-actions">
              <button type="button" class="btn ghost" id="btn-wizard-cancel">Cancel</button>
              <button type="button" class="btn primary" id="btn-wizard-save">Save</button>
            </div>
          </div>
        </div>

      <p class="err shell-err" id="err" hidden role="alert"></p>
      <div class="foot shell-foot">
        <p class="foot-brand-line">
          <img class="foot-mark foot-mark-app" src="${APP_LOGO}" width="36" height="36" alt="" decoding="async" />
          <span>${APP_NAME}</span>
          <span class="foot-sep">·</span>
          <img class="foot-mark" src="/brand/pulsechain-mark.svg" width="18" height="18" alt="" decoding="async" />
          <a class="foot-pls" href="https://pulsechain.com" target="_blank" rel="noreferrer">PulseChain</a>
        </p>
        <p>
          v${APP_VERSION} · local only · no private keys.
        </p>
      </div>
      <div id="ihmb-footer" data-ihmb-site="just-the-tip"></div>
    </div>

  `
}
