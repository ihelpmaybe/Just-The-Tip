export function overlayQrPageBody(): string {
  return `
</head>
<body>
  <div id="stage" class="pos-bottom-right">
    <div class="card theme-pulse size-md" id="card" hidden>
      <div class="viewport" id="viewport"></div>
      <div class="dots" id="dots" aria-hidden="true"></div>
      <div class="foot"><img class="eco-mark" src="/brand/pulsechain-mark.svg" alt="" width="34" height="34" /><span class="foot-word">PulseChain</span></div>
    </div>
  </div>
  `
}
