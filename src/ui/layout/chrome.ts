import { APP_LOGO, APP_NAME } from '../../version'

/** Full app shell HTML (pages + drawer + footer). */
export function chromeHtml(): string {
  return `
    <div class="atmosphere" aria-hidden="true"></div>
    <button
      type="button"
      class="menu-btn"
      id="btn-menu"
      aria-label="Menu"
      aria-expanded="false"
      aria-controls="app-drawer"
      title="Menu"
    >
      <span class="burger" aria-hidden="true"></span>
    </button>
    <div class="shell">
      <header class="brand-bar">
        <span class="menu-btn-slot" aria-hidden="true"></span>
        <button type="button" class="brand-lockup" id="btn-home-brand" title="Home" aria-label="Go to Home">
            <img
              class="brand-mark brand-mark-app"
              src="${APP_LOGO}"
              width="128"
              height="128"
              alt="${APP_NAME}"
              decoding="async"
            />
            <div class="brand-text">
              <h1 class="brand visually-hidden">${APP_NAME}</h1>
              <p class="brand-chain">
                <span class="pls-dot" aria-hidden="true"></span>
                PulseChain tip-to-buzz
              </p>
            </div>
        </button>
        <div class="header-tools">
          <button
            type="button"
            class="btn primary btn-header-watch"
            id="btn-watch"
            title="Start or stop listening for tips and chain events"
            aria-pressed="false"
          >
            Start watching
          </button>
          <div class="link-lights" id="link-lights" role="status" aria-label="Toy connection">
          <span
            class="link-light"
            id="link-light-lovense"
            data-backend="lovense"
            title="Lovense Connect"
          >
            <svg class="link-light-icon" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="currentColor"
                d="M12 20.4S4.8 15.6 4.8 10.1A4.4 4.4 0 0 1 12 6.6a4.4 4.4 0 0 1 7.2 3.5c0 5.5-7.2 10.3-7.2 10.3z"
              />
            </svg>
            <span class="visually-hidden">Lovense Connect</span>
          </span>
          <span
            class="link-light"
            id="link-light-lovense-remote"
            data-backend="lovense-remote"
            title="Lovense Remote"
          >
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
            <span class="visually-hidden">Lovense Remote</span>
          </span>
          <span
            class="link-light"
            id="link-light-bluetooth"
            data-backend="bluetooth"
            title="Bluetooth"
          >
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
            <span class="visually-hidden">Bluetooth</span>
          </span>
          <span
            class="link-light"
            id="link-light-intiface"
            data-backend="intiface"
            title="Intiface"
          >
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
            <span class="visually-hidden">Intiface</span>
          </span>
          </div>
        </div>
        <p class="tag" id="page-tag">Home</p>
      </header>

  `
}
