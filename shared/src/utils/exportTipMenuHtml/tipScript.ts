export function tipScript(cfgJson: string): string {
  return `
(function () {
  const CFG = ${cfgJson};
  const toast = document.getElementById('tip-toast');
  const selectedEl = document.getElementById('selected-tip');
  const payQrWrap = document.querySelector('.pay-qr-wrap');
  const payUriDisplay = document.getElementById('pay-uri-display');
  const fileWarn = document.getElementById('file-warn');
  const isFile = location.protocol === 'file:';
  let currentUri = '';

  if (isFile && fileWarn) fileWarn.hidden = false;

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function showToast(msg, kind) {
    if (!toast) return;
    toast.className = 'show' + (kind ? ' ' + kind : '');
    toast.textContent = String(msg == null ? '' : msg);
  }

  function tipUnitLabel() {
    return CFG.symbol || CFG.tokenSymbol || 'TOKEN';
  }

  function fanSafePaymentUri(uri) {
    uri = String(uri || '').trim();
    if (!uri || uri.indexOf('ethereum:') !== 0) return '';
    var receive = String(CFG.receive || '').toLowerCase();
    if (!receive) return '';
    var transfer = uri.match(/^ethereum:(0x[a-fA-F0-9]{40})@(\\d+)\\/transfer\\?(.+)$/i);
    if (transfer) {
      var params = new URLSearchParams(transfer[3]);
      var dest = String(params.get('address') || '');
      var amt = String(params.get('uint256') || '');
      if (!/^0x[a-fA-F0-9]{40}$/i.test(dest)) return '';
      if (dest.toLowerCase() !== receive) return '';
      if (transfer[1].toLowerCase() === receive) return '';
      if (!/^\\d+$/.test(amt) || amt === '0') return '';
      return uri;
    }
    if (/\\/transfer\\b/i.test(uri)) return '';
    var value = uri.match(/[?&]value=([0-9]+)(?:&|$)/i);
    if (!value || value[1] === '0') return '';
    var addrs = uri.match(/0x[a-fA-F0-9]{40}/g) || [];
    if (addrs.length !== 1) return '';
    if (addrs[0].toLowerCase() !== receive) return '';
    return uri;
  }

  function setMainQrFromButton(el) {
    if (!payQrWrap) return;
    var cardQr = el && el.querySelector && el.querySelector('.card-qr');
    if (!cardQr) return;
    payQrWrap.innerHTML = cardQr.innerHTML;
  }

  function setPayUriDisplay(uri) {
    if (!payUriDisplay) return;
    if (!uri) {
      payUriDisplay.textContent = '';
      return;
    }
    payUriDisplay.textContent = '';
    payUriDisplay.appendChild(document.createTextNode('EIP-681: '));
    var code = document.createElement('code');
    code.textContent = String(uri);
    payUriDisplay.appendChild(code);
  }

  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text).then(function () { return true; }).catch(function () {
        return legacyCopy(text);
      });
    }
    return Promise.resolve(legacyCopy(text));
  }

  function legacyCopy(text) {
    try {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.left = '-9999px';
      document.body.appendChild(ta);
      ta.select();
      var ok = document.execCommand('copy');
      document.body.removeChild(ta);
      return ok;
    } catch (_) {
      return false;
    }
  }

  function markSelected(el) {
    document.querySelectorAll('a.tip-card').forEach(function (b) {
      b.classList.remove('is-selected');
    });
    if (el && el.classList.contains('tip-card')) el.classList.add('is-selected');
  }

  function onPayClick(e, el) {
    var raw = el.getAttribute('href') || el.getAttribute('data-payment-uri') || '';
    var uri = fanSafePaymentUri(raw);
    var amount = el.getAttribute('data-amount') || '';
    var name = el.getAttribute('data-name') || 'tip';
    if (!uri) return;
    currentUri = uri;
    markSelected(el);
    setMainQrFromButton(el);
    setPayUriDisplay(uri);
    if (selectedEl) {
      selectedEl.innerHTML =
        'Pay <strong>' +
        esc(amount || '') +
        ' ' +
        esc(tipUnitLabel()) +
        '</strong> for “' +
        esc(name) +
        '” — same EIP-681 as the QR (token, amount, network).';
    }
    if (isFile) {
      e.preventDefault();
      showToast('This downloaded file cannot open a wallet. Host the page over http(s), or scan the QR.', 'err');
      copyText(uri);
      return;
    }
    showToast('Opening wallet… confirm token, amount, and network.', 'ok');
    copyText(uri);
  }

  document.querySelectorAll('a.tip-card').forEach(function (el) {
    el.addEventListener('click', function (e) {
      onPayClick(e, el);
    });
  });

  var payNow = document.getElementById('btn-pay-now');
  if (payNow) {
    currentUri = fanSafePaymentUri(payNow.getAttribute('href') || '') || currentUri;
    payNow.addEventListener('click', function (e) {
      onPayClick(e, payNow);
    });
  }

  var copyAddr = document.getElementById('btn-copy-addr');
  if (copyAddr) {
    copyAddr.addEventListener('click', function () {
      copyText(CFG.receive).then(function (ok) {
        showToast(ok ? 'Address copied' : 'Copy failed — long-press the address', ok ? 'ok' : 'err');
      });
    });
  }

  var copyLink = document.getElementById('btn-copy-payment');
  if (copyLink) {
    currentUri = fanSafePaymentUri(copyLink.getAttribute('data-default-uri') || '') || currentUri;
    copyLink.addEventListener('click', function () {
      if (!currentUri) {
        showToast('Tap a pattern first to copy its payment link', 'err');
        return;
      }
      copyText(currentUri).then(function (ok) {
        showToast(ok ? 'Payment link copied — paste into a PulseChain EIP-681 wallet' : 'Copy failed', ok ? 'ok' : 'err');
      });
    });
  }
})();
`.trim()
}
