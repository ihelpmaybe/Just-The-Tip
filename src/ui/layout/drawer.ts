
/** Full app shell HTML (pages + drawer + footer). */
export function drawerHtml(): string {
  return `
    <div class="drawer-scrim" id="drawer-scrim" hidden></div>
    <aside class="app-drawer" id="app-drawer" hidden aria-label="Menu">
      <p class="drawer-title">Menu</p>
      <button type="button" class="nav-item" id="nav-home"><span class="nav-num">1</span> Home</button>
      <button type="button" class="nav-item" id="nav-tip-menu" title="Tip menu"><span class="nav-num">2</span> Tip menu</button>
      <button type="button" class="nav-item" id="nav-obs"><span class="nav-num">3</span> Stream alerts</button>
      <button type="button" class="nav-item" id="nav-live"><span class="nav-num">4</span> Go live</button>
      <button type="button" class="nav-item" id="nav-settings">Settings</button>
      <p class="drawer-title drawer-title-sub">Ecosystem</p>
      <a
        class="nav-item nav-item-link"
        id="nav-provex"
        href="https://provex.com"
        target="_blank"
        rel="noreferrer"
      >
        <span class="nav-item-copy">
          <span class="nav-item-name">ProveX</span>
          <span class="nav-item-desc">Stable Coins to Dollars</span>
        </span>
      </a>
      <a
        class="nav-item nav-item-link"
        id="nav-pulsex"
        href="https://pulsex.com"
        target="_blank"
        rel="noreferrer"
      >
        <span class="nav-item-copy">
          <span class="nav-item-name">PulseX</span>
          <span class="nav-item-desc">Crypto to Stable Coins</span>
        </span>
      </a>
      <a
        class="nav-item nav-item-link"
        id="nav-pulsechain"
        href="https://pulsechain.com"
        target="_blank"
        rel="noreferrer"
      >
        <span class="nav-item-copy">
          <span class="nav-item-name">PulseChain</span>
          <span class="nav-item-desc">Network</span>
        </span>
      </a>
      <a
        class="nav-item nav-item-link"
        id="nav-hex"
        href="https://hex.com"
        target="_blank"
        rel="noreferrer"
      >
        <span class="nav-item-copy">
          <span class="nav-item-name">HEX</span>
          <span class="nav-item-desc">Saving Account</span>
        </span>
      </a>
    </aside>
  `
}
