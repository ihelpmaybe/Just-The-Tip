import { streamTipAlertPageHtml } from '../../overlay'

/** Full app shell HTML (pages + drawer + footer). */
export function pageSettingsHtml(): string {
  return `
      <div id="page-settings" class="page-settings" hidden>
        <p class="settings-intro">
          Saved wallets, extras, and backups. Everyday setup is on Home.
        </p>
        <p class="settings-flash" id="settings-status" role="status"></p>

        <section class="settings-block" aria-labelledby="set-wallet-h">
          <div class="settings-block-head">
            <h2 id="set-wallet-h">Saved wallets</h2>
          </div>
          <div class="saved-wallets" id="saved-wallets" hidden>
            <p class="saved-wallets-label">Tap a row to watch it</p>
            <ul class="wallet-list" id="wallet-list"></ul>
          </div>
          <p class="hint">
            Change the active tip address on Home. Names make this list easier to read.
          </p>
        </section>

        <section class="settings-block" aria-labelledby="set-chain-h">
          <div class="settings-block-head">
            <h2 id="set-chain-h">Chain &amp; RPC</h2>
          </div>
          <div class="settings-grid">
            <label class="field">
              <span>Chain</span>
              <input type="text" value="PulseChain (PLS)" readonly disabled title="Just The Tip is PulseChain-only" />
              <input type="hidden" id="chain" value="pulsechain" />
            </label>
            <label class="field">
              <span>Min tip amount</span>
              <input id="min-amount" type="number" min="0" step="any" />
            </label>
          </div>
          <label class="field rpc-field">
            <span>RPC list <em id="rpc-count" class="rpc-count"></em></span>
            <textarea
              id="rpc-list"
              rows="5"
              spellcheck="false"
              placeholder="One https://… URL per line (paste / import a list)"
            ></textarea>
          </label>
          <div class="actions rpc-actions">
            <button type="button" class="btn ghost tiny" id="btn-rpc-defaults">Load chain defaults</button>
            <label class="btn ghost tiny file-btn">
              Import file
              <input id="rpc-file" type="file" accept=".txt,.csv,.json,text/*" hidden />
            </label>
            <button type="button" class="btn ghost tiny" id="btn-rpc-clear">Clear</button>
          </div>
          <p class="hint">Leave empty to use built-in PulseChain RPCs. Multiple lines = automatic failover.</p>
        </section>

        <section class="settings-block" aria-labelledby="set-appear-h">
          <div class="settings-block-head">
            <h2 id="set-appear-h">Look &amp; feel</h2>
          </div>
          <div class="settings-grid">
            <label class="field settings-toggle-field">
              <span>Night mode</span>
              <label class="toggle">
                <input type="checkbox" id="set-night" />
                <span>Dark theme (off = day)</span>
              </label>
            </label>
          </div>
        </section>

        <section class="settings-block" aria-labelledby="set-perf-h">
          <div class="settings-block-head">
            <h2 id="set-perf-h">Buzz timing</h2>
          </div>
          <div class="settings-grid">
            <label class="field">
              <span>Gap between tips on the same toy (ms)</span>
              <input id="set-queue-gap" type="number" min="0" max="10000" step="50" />
            </label>
            <label class="field">
              <span>Max waiting tips</span>
              <input id="set-max-queue" type="number" min="1" max="256" step="1" />
            </label>
            <label class="field">
              <span>Chain check interval (ms)</span>
              <input id="set-poll-ms" type="number" min="1500" max="30000" step="100" />
            </label>
          </div>
          <p class="hint">Lower interval = faster tip detection, more RPC load. Restart watching after changing interval.</p>
        </section>

        <section class="settings-block" aria-labelledby="set-data-h">
          <div class="settings-block-head">
            <h2 id="set-data-h">Backup</h2>
          </div>
          <p class="hint">Save or restore preferences on this device. Never includes private keys.</p>
          <div class="actions">
            <button type="button" class="btn primary" id="btn-settings-save">Save</button>
            <button type="button" class="btn" id="btn-settings-export">Export</button>
            <label class="btn file-btn">
              Import
              <input id="set-import-file" type="file" accept=".json,application/json" hidden />
            </label>
            <button type="button" class="btn ghost" id="btn-settings-reset">Reset defaults</button>
          </div>
        </section>
      </div>

      ${streamTipAlertPageHtml()}

  `
}
