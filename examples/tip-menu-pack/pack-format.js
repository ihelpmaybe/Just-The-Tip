/* Pure format / chain helpers for the static tip menu pack. */
(function (global) {
  "use strict";

  var PULSE_CHAIN = {
    chainId: "0x171",
    chainName: "PulseChain",
    nativeCurrency: { name: "Pulse", symbol: "PLS", decimals: 18 },
    rpcUrls: [
      "https://rpc.pulsechain.com",
      "https://pulsechain-rpc.publicnode.com",
    ],
    blockExplorerUrls: ["https://scan.pulsechain.com"],
  };

  function formatUsd(u) {
    if (u == null || !Number.isFinite(Number(u))) return "";
    var n = Number(u);
    if (n >= 10) return "$" + (Math.round(n * 10) / 10).toFixed(1);
    return "$" + (Math.round(n * 100) / 100).toFixed(2);
  }

  function formatPls(p) {
    var n = Number(p);
    if (!Number.isFinite(n)) return String(p || "");
    if (n >= 1000) return Math.round(n).toLocaleString();
    return String(n);
  }

  function isStableTok(sym) {
    return /^(E?DAI|E?USDC|E?USDT|USDC|USDT|DAI)$/.test(
      String(sym || "").toUpperCase(),
    );
  }

  function humanToWeiHex(human, decimals) {
    var s = String(human || "0").trim();
    if (!s || !/^\d+(\.\d+)?$/.test(s)) throw new Error("Bad amount");
    var parts = s.split(".");
    var whole = parts[0] || "0";
    var frac = (parts[1] || "").slice(0, decimals);
    while (frac.length < decimals) frac += "0";
    var asInt = BigInt(whole) * BigInt(10) ** BigInt(decimals) + BigInt(frac || "0");
    return "0x" + asInt.toString(16);
  }

  function buildWaveSvg(steps, w, h) {
    var ns = "http://www.w3.org/2000/svg";
    var svg = document.createElementNS(ns, "svg");
    svg.setAttribute("viewBox", "0 0 " + w + " " + h);
    svg.setAttribute("class", "pattern-wave");
    var arr = steps && steps.length ? steps : [3, 5, 4];
    var n = arr.length;
    var padY = 4;
    var gap = 2;
    var barW = Math.max(2, (w - gap * (n - 1)) / n);
    var maxI = 8;
    for (var i = 0; i < n; i++) {
      var v = Math.max(0, Math.min(maxI, Number(arr[i]) || 0));
      var barH = ((h - padY * 2) * v) / maxI;
      var x = i * (barW + gap);
      var y = h - padY - barH;
      var rect = document.createElementNS(ns, "rect");
      rect.setAttribute("x", x.toFixed(2));
      rect.setAttribute("y", y.toFixed(2));
      rect.setAttribute("width", barW.toFixed(2));
      rect.setAttribute("height", Math.max(1, barH).toFixed(2));
      rect.setAttribute("rx", "1.5");
      rect.setAttribute("class", "pattern-bar");
      rect.dataset.i = String(i);
      svg.appendChild(rect);
    }
    return svg;
  }

  function outcomeLine(it) {
    var bits = ["She feels this"];
    if (it.timeSec != null) bits.push(it.timeSec + "s");
    if (it.strokes != null) bits.push(it.strokes + " strokes");
    return bits.join(" · ");
  }

  global.TipMenuPackFormat = {
    PULSE_CHAIN: PULSE_CHAIN,
    formatUsd: formatUsd,
    formatPls: formatPls,
    isStableTok: isStableTok,
    humanToWeiHex: humanToWeiHex,
    buildWaveSvg: buildWaveSvg,
    outcomeLine: outcomeLine,
  };
})(typeof window !== "undefined" ? window : globalThis);
