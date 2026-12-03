
/** Full app shell HTML (pages + drawer + footer). */
export function pageLiveHtml(): string {
  return `

      <div id="page-live" class="page-settings" hidden>
        <p class="settings-intro">
          One watch session for wallet tips and PulseChain events (PulseX swaps, LP add/remove, OmniBridge, custom logs) — all buzz the same tip ladder.
        </p>

        <section class="panel" id="watch-panel" aria-labelledby="watch-h">
          <div class="panel-head">
            <h2 id="watch-h">Go live</h2>
            <div class="panel-head-tools">
              <span class="pill" id="watch-pill">stopped</span>
              <span class="live-flash" id="live-flash" aria-hidden="true"></span>
              <button
                type="button"
                class="panel-min-btn"
                id="btn-watch-min"
                aria-expanded="true"
                aria-controls="watch-body"
                title="Minimize Go live"
              >
                <span class="panel-min-icon" aria-hidden="true"></span>
                <span class="visually-hidden" id="watch-min-label">Minimize Go live</span>
              </button>
            </div>
          </div>
          <div class="panel-body" id="watch-body">
            <p class="hint" id="session-line"></p>
            <div class="actions go-live-actions">
              <button type="button" class="btn primary" id="btn-simulate" title="Test the list, menu, and toy without a real payment. Shift+click for a longer pattern test.">Fake a tip</button>
            </div>
            <p class="status" id="watch-status"></p>
            <p class="hint">Fake a tip is the full test: feed, menu match, and toy. Shift+click runs a longer pattern test.</p>
          </div>
        </section>

        <section class="panel feed-panel" aria-labelledby="feed-h">
          <div class="panel-head">
            <h2 id="feed-h">Wallet tips</h2>
            <span class="pill" id="queue-pill">queue idle</span>
            <div class="feed-actions">
              <button type="button" class="btn ghost tiny" id="btn-clear">Clear</button>
            </div>
          </div>
          <div class="pay-earnings" id="pay-earnings" aria-live="polite">
            <div class="pay-earnings-label">Earned</div>
            <div class="pay-earnings-total" id="pay-earnings-total">0</div>
            <div class="pay-earnings-meta" id="pay-earnings-meta">No tips yet</div>
          </div>
          <p class="status queue-status" id="queue-status">Each toy buzzes its own queue</p>
          <ul class="feed" id="feed"></ul>
          <p class="empty feed-empty-idle" id="feed-empty">Ready and listening — your first tip will appear here.</p>
          <details class="advanced-fold" id="feed-advanced">
            <summary>Backup tip list</summary>
            <p class="hint feed-backup-hint">Wallet tips and pool swaps auto-save in this browser (last 200). Export backs up both. Settings Export does not include this list.</p>
            <div class="actions">
              <button type="button" class="btn ghost tiny" id="btn-export-payments-json" title="Download payments log as JSON backup">Export JSON</button>
              <button type="button" class="btn ghost tiny" id="btn-export-payments-csv" title="Download payments as spreadsheet CSV">Export CSV</button>
            </div>
          </details>
        </section>

        <section class="settings-block" id="live-pools" aria-labelledby="set-pools-h">
          <div class="settings-block-head">
            <h2 id="set-pools-h">Chain triggers <span class="tab-hint">optional</span></h2>
          </div>
          <p class="hint">
            Watch PulseX pairs (swaps and LP add/remove), the PulseChain OmniBridge, or any contract event you paste.
            Quote size drives buzzes. PulseX pairs are verified against official factories before they can trigger.
            No tip wallet needed — enable Watch chain events, tick targets On, then Start watching in the header.
          </p>
          <label class="field settings-toggle-field">
            <span>Watch chain events</span>
            <input type="checkbox" id="pool-watch-enabled" />
          </label>
          <p class="setup-note" id="pool-watch-hint">Off · not listening for chain events</p>
          <div class="pool-add cardish">
            <p class="pool-add-kicker">PulseX pair</p>
            <label class="field">
              <span>Pair address</span>
              <input id="pool-address" type="text" placeholder="0x…" spellcheck="false" autocomplete="off" />
            </label>
            <div class="settings-grid">
              <label class="field">
                <span>Label</span>
                <input id="pool-label" type="text" placeholder="PLSX/WPLS" autocomplete="off" />
              </label>
              <label class="field narrow">
                <span>Min quote</span>
                <input id="pool-min" type="number" min="0" step="any" value="50000" inputmode="decimal" />
              </label>
              <label class="field narrow">
                <span>Quote symbol</span>
                <input id="pool-quote-sym" type="text" value="WPLS" autocomplete="off" />
              </label>
              <label class="field">
                <span>Swap side</span>
                <select id="pool-side">
                  <option value="all">All swaps</option>
                  <option value="buy">Buy (spend quote)</option>
                  <option value="sell">Sell (receive quote)</option>
                </select>
              </label>
            </div>
            <label class="field grow">
              <span>Quote token (default WPLS)</span>
              <input id="pool-quote" type="text" value="0xa1077a294dde1b09bb078844df40758a5d0f9a27" spellcheck="false" autocomplete="off" />
            </label>
            <div class="actions">
              <button type="button" class="btn primary tiny" id="btn-pool-add">Add pool</button>
              <button type="button" class="btn ghost tiny" id="btn-pool-presets">Load PulseX presets</button>
            </div>
            <p class="setup-note" id="pool-form-status"></p>
          </div>
          <div class="pool-list-tools actions">
            <button type="button" class="btn ghost tiny" id="btn-pools-all" title="Tick every listed pool On">All on</button>
            <button type="button" class="btn ghost tiny" id="btn-pools-none" title="Untick every listed pool">All off</button>
          </div>
          <ul class="pool-list" id="pool-list"></ul>
          <p class="setup-note" id="pool-list-empty">No pools yet — paste a pair address or load presets (presets start Off — tick to watch). Open Alert to enable LP add/remove.</p>

          <div class="pool-add cardish" id="bridge-add">
            <p class="pool-add-kicker">Bridge</p>
            <p class="hint">PulseChain OmniBridge ERC-20 deposits (in) and withdrawals (out). Sized in the bridged token. Token transfers (mint/burn to the mediator) are a backup if OmniBridge logs miss — not the primary trigger.</p>
            <label class="field">
              <span>Mediator address</span>
              <input id="bridge-address" type="text" placeholder="0x4fD0aaa7…" spellcheck="false" autocomplete="off" />
            </label>
            <div class="settings-grid">
              <label class="field">
                <span>Label</span>
                <input id="bridge-label" type="text" placeholder="OmniBridge" autocomplete="off" />
              </label>
              <label class="field narrow">
                <span>Min amount</span>
                <input id="bridge-min" type="number" min="0" step="any" value="100" inputmode="decimal" />
              </label>
              <label class="field">
                <span>Direction</span>
                <select id="bridge-dir">
                  <option value="both">In and out</option>
                  <option value="in">Deposits in</option>
                  <option value="out">Withdrawals out</option>
                </select>
              </label>
            </div>
            <label class="field grow">
              <span>Token filter (optional)</span>
              <input id="bridge-token" type="text" placeholder="any token" spellcheck="false" autocomplete="off" />
            </label>
            <div class="actions">
              <button type="button" class="btn primary tiny" id="btn-bridge-add">Add bridge</button>
              <button type="button" class="btn ghost tiny" id="btn-bridge-presets">Load OmniBridge</button>
            </div>
            <p class="setup-note" id="bridge-form-status"></p>
          </div>
          <ul class="pool-list" id="bridge-list"></ul>
          <p class="setup-note" id="bridge-list-empty">No bridges yet — load the official OmniBridge preset or paste a mediator.</p>

          <div class="pool-add cardish" id="log-add">
            <p class="pool-add-kicker">Custom event</p>
            <p class="hint">Any contract log on PulseChain. Bound to one address. Amount field is optional (empty = fire on every match).</p>
            <label class="field">
              <span>Contract</span>
              <input id="log-address" type="text" placeholder="0x…" spellcheck="false" autocomplete="off" />
            </label>
            <label class="field">
              <span>Event ABI</span>
              <input id="log-abi" type="text" placeholder="Transfer(address indexed from, address indexed to, uint256 value)" spellcheck="false" autocomplete="off" />
            </label>
            <div class="settings-grid">
              <label class="field">
                <span>Label</span>
                <input id="log-label" type="text" placeholder="Whale transfer" autocomplete="off" />
              </label>
              <label class="field narrow">
                <span>Amount arg</span>
                <input id="log-amount-arg" type="text" value="value" autocomplete="off" />
              </label>
              <label class="field narrow">
                <span>Min amount</span>
                <input id="log-min" type="number" min="0" step="any" value="0" inputmode="decimal" />
              </label>
              <label class="field narrow">
                <span>Decimals</span>
                <input id="log-decimals" type="number" min="0" max="36" step="1" value="18" inputmode="numeric" />
              </label>
              <label class="field narrow">
                <span>Symbol</span>
                <input id="log-symbol" type="text" value="TOKEN" autocomplete="off" />
              </label>
            </div>
            <div class="actions">
              <button type="button" class="btn primary tiny" id="btn-log-add">Add event</button>
            </div>
            <p class="setup-note" id="log-form-status"></p>
          </div>
          <ul class="pool-list" id="log-list"></ul>
          <p class="setup-note" id="log-list-empty">No custom events yet — paste a contract and event signature.</p>
        </section>

        <section class="panel feed-panel pool-feed-panel" aria-labelledby="pool-feed-h">
          <div class="panel-head">
            <h2 id="pool-feed-h">Chain events</h2>
            <span class="pill" id="pool-feed-pill">no events</span>
            <div class="feed-actions">
              <button type="button" class="btn ghost tiny" id="btn-clear-pools" title="Clear chain events from this list (wallet tips stay above)">Clear</button>
            </div>
          </div>
          <div class="pay-earnings" id="pool-earnings" aria-live="polite">
            <div class="pay-earnings-label">Chain volume</div>
            <div class="pay-earnings-total" id="pool-earnings-total">0</div>
            <div class="pay-earnings-meta" id="pool-earnings-meta">No chain events yet</div>
          </div>
          <ul class="feed" id="pool-feed"></ul>
          <p class="empty" id="pool-feed-empty">No chain events yet. Enable Watch chain events, tick verified targets On, then Start watching in the header.</p>
        </section>
      </div>

  `
}
