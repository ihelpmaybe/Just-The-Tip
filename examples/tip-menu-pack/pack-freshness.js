/* Tip menu freshness / expiry helpers for the static pack site. */
/* Requires TipMenuPackFormat only for shared style; no other deps. */
(function (global) {
  "use strict";

  function evaluateExpiryLocal(pack) {
    if (!pack || !pack.expiresAt) return { ok: true };
    var exp = Date.parse(pack.expiresAt);
    if (!Number.isFinite(exp)) return { ok: true };
    var now = Date.now();
    if (now >= exp) {
      return {
        ok: false,
        hard: true,
        title: "Menu expired",
        message:
          "This tip menu expired. Ask the host for the current menu link.",
      };
    }
    var day = 24 * 3600 * 1000;
    if (exp - now < day) {
      return {
        ok: true,
        warn:
          "Menu expires " +
          new Date(exp).toLocaleString() +
          " — host may send a new link.",
      };
    }
    return { ok: true };
  }

  /**
   * @param {object} api
   * @param {() => object|null} api.getPack
   * @param {(v: boolean) => void} api.setFreshnessOk
   * @param {(v: boolean) => void} api.setPayAllowed
   * @param {() => number|null} api.getFirstFailAt
   * @param {(v: number|null) => void} api.setFirstFailAt
   * @param {(title: string, body: string) => void} api.showGate
   * @param {() => void} api.hideGate
   * @param {(msg: string) => void} api.showWarn
   * @param {(label: string, cls: string) => void} api.chipFresh
   * @param {() => void} api.updatePayButtons
   * @param {(el: HTMLElement|null, v: string) => void} [api.text]
   * @param {HTMLElement|null} [api.chipRev]
   */
  async function checkFreshness(api) {
    var pack = api.getPack();
    var local = evaluateExpiryLocal(pack);
    if (local.hard) {
      api.setFreshnessOk(false);
      api.setPayAllowed(false);
      api.showGate(local.title, local.message);
      api.chipFresh("Expired", "bad");
      api.updatePayButtons();
      return;
    }
    if (local.warn) api.showWarn(local.warn);
    else api.showWarn("");

    var mode = String((pack && pack.freshness) || "").toLowerCase();
    var url = pack && pack.checkUrl;
    // Normal static deploy: pack.json is the menu — no remote active.json
    if (!url || mode === "none" || mode === "off" || mode === "disabled") {
      api.setFreshnessOk(true);
      api.setPayAllowed(true);
      api.hideGate();
      api.chipFresh("Menu ready", "ok");
      if (api.chipRev) api.chipRev.hidden = true;
      if (pack && pack.message) api.showWarn(String(pack.message));
      api.updatePayButtons();
      return;
    }

    api.chipFresh("Checking…", "");
    try {
      var r = await fetch(url, {
        cache: "no-store",
        mode: "cors",
        headers: { accept: "application/json" },
      });
      if (!r.ok) throw new Error("HTTP " + r.status);
      var active = await r.json();
      api.setFirstFailAt(null);

      if (active.revoked) {
        api.setFreshnessOk(false);
        api.setPayAllowed(false);
        api.showGate(
          "Menu closed",
          active.message ||
            "The host turned this tip menu off. Ask them for a new link.",
        );
        api.chipFresh("Closed", "bad");
        api.updatePayButtons();
        return;
      }

      var remoteRev = Number(active.catalogRevision);
      var packRev = Number(pack.catalogRevision);
      if (Number.isFinite(remoteRev) && remoteRev !== packRev) {
        api.setFreshnessOk(false);
        api.setPayAllowed(false);
        api.showGate(
          "Prices changed",
          active.message ||
            "The host updated prices. Open the current tip menu link.",
        );
        api.chipFresh("Need new menu", "bad");
        api.updatePayButtons();
        return;
      }

      if (active.expiresAt) {
        var exp = Date.parse(active.expiresAt);
        if (Number.isFinite(exp) && Date.now() >= exp) {
          api.setFreshnessOk(false);
          api.setPayAllowed(false);
          api.showGate(
            "Menu expired",
            active.message || "Session is over. Ask the host for a new menu.",
          );
          api.chipFresh("Expired", "bad");
          api.updatePayButtons();
          return;
        }
      }

      api.setFreshnessOk(true);
      api.setPayAllowed(true);
      api.hideGate();
      api.chipFresh("Menu ready", "ok");
      if (api.chipRev) api.chipRev.hidden = true;
      if (active.message) api.showWarn(active.message);
      api.updatePayButtons();
    } catch (e) {
      var failMin = Number(pack.freshnessFailMinutes) || 5;
      if (api.getFirstFailAt() == null) api.setFirstFailAt(Date.now());
      var elapsed = Date.now() - api.getFirstFailAt();
      var allowGrace = elapsed < failMin * 60 * 1000;
      if (!allowGrace || (pack.freshness || "required") === "required") {
        var strict = (pack.freshness || "required") === "required";
        if (strict) {
          api.setFreshnessOk(false);
          api.setPayAllowed(false);
          if (allowGrace) {
            api.showGate(
              "Can't confirm menu",
              "Need a moment online to make sure this menu is still open. Retrying…",
            );
            api.chipFresh("Offline", "warn");
          } else {
            api.showGate(
              "Can't confirm menu",
              "Couldn't reach the host's menu check for a while. Ask the host for the current tip link, or check your connection.",
            );
            api.chipFresh("Offline lock", "bad");
          }
        } else {
          api.setFreshnessOk(local.ok);
          api.setPayAllowed(local.ok);
          api.chipFresh("Offline soft", "warn");
        }
      }
      api.updatePayButtons();
    }
  }

  global.TipMenuPackFreshness = {
    evaluateExpiryLocal: evaluateExpiryLocal,
    checkFreshness: checkFreshness,
  };
})(typeof window !== "undefined" ? window : globalThis);
