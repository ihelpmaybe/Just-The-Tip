import { LOVENSE_CONNECT_DOWNLOAD_URL } from '../../device/lovense'

/** Full app shell HTML (pages + drawer + footer). */
export function pageMainHtml(): string {
  return `
      <div id="page-main">
      <ol class="setup-steps" aria-label="Setup">
        <li>
          <section class="panel panel-address" aria-labelledby="home-wallet-h">
            <div class="panel-head">
              <h2 id="home-wallet-h"><span class="step-num">1</span> Tip wallet</h2>
              <span class="pill" id="address-pill">required</span>
            </div>
            <div class="wallet-watch-row">
              <label class="field address-field">
                <span>Paste the PulseChain address tippers send to</span>
                <input id="receive" type="text" inputmode="text" placeholder="0x…" spellcheck="false" autocomplete="off" autocapitalize="off" />
              </label>
              <label class="field wallet-name-field">
                <span>Name (optional)</span>
                <input
                  id="receive-label"
                  type="text"
                  maxlength="48"
                  placeholder="e.g. Main show"
                  spellcheck="false"
                  autocomplete="off"
                />
              </label>
              <button type="button" class="btn ghost" id="btn-save-wallet" title="Save this address + name to your list">Save</button>
            </div>
            <p class="hint">This is your tip jar address — not a private key. Saved wallets live in Settings.</p>
            <p class="settings-flash home-flash" id="home-wallet-status" role="status"></p>
          </section>
        </li>

        <li>
          <section class="panel" id="device-panel" aria-labelledby="device-h">
            <div class="panel-head">
              <h2 id="device-h"><span class="step-num">2</span> Toy</h2>
              <div class="panel-head-tools">
                <span class="pill" id="device-pill">idle</span>
                <button
                  type="button"
                  class="panel-min-btn"
                  id="btn-device-min"
                  aria-expanded="true"
                  aria-controls="device-body"
                  title="Minimize Device"
                >
                  <span class="panel-min-icon" aria-hidden="true"></span>
                  <span class="visually-hidden" id="device-min-label">Minimize Device</span>
                </button>
              </div>
            </div>
            <div class="panel-body" id="device-body">
              <p class="hint" id="device-summary"></p>
              <p class="hint device-coop" id="device-coop">
                <strong>Chaturbate tippers?</strong>
                Use <strong>Lovense Connect</strong> so site tips and PulseChain tips share the same toy.
              </p>
              <div class="device-setup settings-grid" id="device-setup">
                <div class="field backend-field">
                  <span>How to connect</span>
                  <div class="backend-picks" role="radiogroup" aria-label="How to connect">
                    <button
                      type="button"
                      class="backend-pick"
                      id="backend-pick-lovense"
                      data-backend="lovense"
                      aria-pressed="false"
                      title="Lovense Connect (recommended)"
                    >
                      <span class="link-light" data-backend="lovense">
                        <svg class="link-light-icon" viewBox="0 0 24 24" aria-hidden="true">
                          <path
                            fill="currentColor"
                            d="M12 20.4S4.8 15.6 4.8 10.1A4.4 4.4 0 0 1 12 6.6a4.4 4.4 0 0 1 7.2 3.5c0 5.5-7.2 10.3-7.2 10.3z"
                          />
                        </svg>
                      </span>
                      <span class="backend-pick-name">Connect</span>
                    </button>
                    <button
                      type="button"
                      class="backend-pick"
                      id="backend-pick-lovense-remote"
                      data-backend="lovense-remote"
                      aria-pressed="false"
                      title="Lovense Remote Game Mode"
                    >
                      <span class="link-light" data-backend="lovense-remote">
                        <svg class="link-light-icon" viewBox="0 0 24 24" aria-hidden="true">
                          <path
                            fill="none"
                            stroke="currentColor"
                            stroke-width="2"
                            stroke-linecap="round"
                            stroke-linejoin="round"
                            d="M12 3v3M12 18v3M3 12h3M18 12h3M6.2 6.2l2.1 2.1M15.7 15.7l2.1 2.1M17.8 6.2l-2.1 2.1M8.3 15.7l-2.1 2.1"
                          />
                          <circle
                            cx="12"
                            cy="12"
                            r="3.2"
                            fill="none"
                            stroke="currentColor"
                            stroke-width="2"
                          />
                        </svg>
                      </span>
                      <span class="backend-pick-name">Remote</span>
                    </button>
                    <button
                      type="button"
                      class="backend-pick"
                      id="backend-pick-bluetooth"
                      data-backend="bluetooth"
                      aria-pressed="false"
                      title="Bluetooth (this PC)"
                    >
                      <span class="link-light" data-backend="bluetooth">
                        <svg class="link-light-icon" viewBox="0 0 24 24" aria-hidden="true">
                          <path
                            fill="none"
                            stroke="currentColor"
                            stroke-width="2.1"
                            stroke-linecap="round"
                            stroke-linejoin="round"
                            d="M7 7l10 10-5 5V2l5 5L7 17"
                          />
                        </svg>
                      </span>
                      <span class="backend-pick-name">Bluetooth</span>
                    </button>
                    <button
                      type="button"
                      class="backend-pick"
                      id="backend-pick-intiface"
                      data-backend="intiface"
                      aria-pressed="false"
                      title="Intiface (advanced)"
                    >
                      <span class="link-light" data-backend="intiface">
                        <svg class="link-light-icon" viewBox="0 0 24 24" aria-hidden="true">
                          <path
                            fill="none"
                            stroke="currentColor"
                            stroke-width="2.1"
                            stroke-linecap="round"
                            stroke-linejoin="round"
                            d="M8 3.5v6.5M16 3.5v6.5M6.5 10h11v3.2a5.5 5.5 0 0 1-11 0V10zM12 18.7V21"
                          />
                        </svg>
                      </span>
                      <span class="backend-pick-name">Intiface</span>
                    </button>
                  </div>
                  <select id="backend" class="visually-hidden" aria-hidden="true" tabindex="-1">
                    <option value="lovense">Lovense Connect (recommended)</option>
                    <option value="lovense-remote">Lovense Remote (Game Mode)</option>
                    <option value="bluetooth">Bluetooth (this PC)</option>
                    <option value="intiface">Intiface (advanced)</option>
                  </select>
                </div>
                <label class="field grow" id="url-field" hidden>
                  <span id="url-label">Local IP</span>
                  <input id="device-url" type="text" spellcheck="false" autocomplete="off" />
                </label>
                <label class="field narrow" id="appid-field" hidden>
                  <span>APPID <em>(optional)</em></span>
                  <input id="lovense-appid" type="text" spellcheck="false" autocomplete="off" />
                </label>
              </div>
              <p class="hint" id="device-hint"></p>
              <details class="hint lovense-more" id="lovense-download" hidden>
                <summary>Windows PC app</summary>
                <p>
                  Needs Lovense’s USB adapter — phone Connect does not.
                  Skip Stream Master.
                  <a
                    href="${LOVENSE_CONNECT_DOWNLOAD_URL}"
                    target="_blank"
                    rel="noopener noreferrer"
                  >Connect download</a>
                  (<code>Lovense_Connect.exe</code>).
                </p>
              </details>
              <div class="ble-relink" id="ble-relink" hidden>
                <button type="button" class="ble-relink-close" id="btn-ble-dismiss" title="Hide this tip" aria-label="Hide this tip">×</button>
                <p class="ble-relink-title" id="ble-relink-title"></p>
                <p class="ble-relink-body" id="ble-relink-body"></p>
                <div class="actions">
                  <button type="button" class="btn tiny" id="btn-ble-flag" title="Copy the desktop Chrome/Edge flag link (browser builds only)">Keep toys after refresh</button>
                  <button type="button" class="btn ghost tiny" id="btn-ble-lovense" hidden title="Lovense Connect survives refresh">Use Lovense Connect</button>
                </div>
              </div>
              <div class="actions">
                <button type="button" class="btn primary" id="btn-connect">Connect</button>
                <button type="button" class="btn danger" id="btn-disconnect" hidden title="Stop this page talking to the toy. Stays off after refresh.">Disconnect</button>
                <button type="button" class="btn" id="btn-test" title="Full tip test: alert, feed, queue, and toy">Test</button>
                <button type="button" class="btn ghost" id="btn-stop">Stop</button>
                <button type="button" class="btn" id="btn-scan" hidden title="Refresh the toy list">Refresh</button>
              </div>
              <div class="toy-box" id="toy-box">
                <span class="toy-label">Linked toys</span>
                <div class="toy-list" id="toy-list"></div>
                <p class="toy-empty" id="toy-empty">Not connected</p>
              </div>
              <p class="status" id="device-status"></p>
            </div>
          </section>
        </li>
      </ol>
      </div>
  `
}
