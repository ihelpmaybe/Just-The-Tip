export function overlayQrPageScript(brandFallback: string): string {
  return `
  <script>
    const stage = document.getElementById('stage')
    const card = document.getElementById('card')
    const viewport = document.getElementById('viewport')
    const dots = document.getElementById('dots')
    let state = null
    let idx = 0
    let timer = 0
    let leaveTimer = 0
    var lookTheme = 'cyan'

    function esc(s) {
      return String(s == null ? '' : s)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
    }

    function safeBarsSvg(raw) {
      var s = String(raw || '')
      if (s.indexOf('<svg') !== 0) return ''
      if (s.indexOf('</svg>') < 0) return ''
      if (/<\\/?script\\b|on\\w+\\s*=|javascript:/i.test(s)) return ''
      return s.slice(0, 8000)
    }

    function offerVizHtml(row, tall) {
      var safeSvg = row && row.barsSvg ? safeBarsSvg(row.barsSvg) : ''
      if (safeSvg) return safeSvg
      var steps = (row && row.strengths) || []
      var hd = !!tall
      var w = hd ? 720 : 180
      var h = hd ? 64 : 26
      var n = Math.max(1, Math.min(24, steps.length || 3))
      var padX = hd ? 18 : 3
      var padY = hd ? 10 : 3
      var gapRatio = hd ? 0.38 : 0.16
      var gap = Math.max(hd ? 6 : 1, Math.min(hd ? 14 : 2.5, ((w - padX * 2) / n) * gapRatio))
      var barW = Math.min(hd ? 32 : 10, Math.max(hd ? 8 : 2, (w - padX * 2 - gap * (n - 1)) / n))
      var groupW = n * barW + (n - 1) * gap
      var originX = (w - groupW) / 2
      var rx = hd ? barW / 2 : Math.min(1.2, barW / 2)
      var baseY = h - padY
      var path = ''
      var bars = ''
      var pts = []
      for (var i = 0; i < n; i++) {
        var raw = i < steps.length ? Number(steps[i]) : [2, 4, 3][i]
        var v = Math.max(0, Math.min(8, Number.isFinite(raw) ? raw : 2))
        var bx = originX + i * (barW + gap)
        var cx = bx + barW / 2
        var barH = ((h - padY * 2) * v) / 8
        var y = baseY - barH
        pts.push({ x: cx, y: y })
        if (v > 0) {
          var bh = Math.max(hd ? 3 : 1.4, barH)
          var by = baseY - bh
          bars += '<rect class="' + (hd ? 'menu-bar-hd' : 'menu-bar') + '" x="' + bx.toFixed(2) + '" y="' + by.toFixed(2) + '" width="' + barW.toFixed(2) + '" height="' + bh.toFixed(2) + '" rx="' + rx.toFixed(2) + '"' + (hd ? ' fill="url(#pv-bar)"' : '') + '/>'
        }
      }
      if (hd && pts.length) {
        path = 'M' + pts[0].x.toFixed(2) + ' ' + pts[0].y.toFixed(2)
        for (var pi = 0; pi < pts.length - 1; pi++) {
          var p0 = pts[pi - 1] || pts[pi]
          var p1 = pts[pi]
          var p2 = pts[pi + 1]
          var p3 = pts[pi + 2] || p2
          var c1x = p1.x + (p2.x - p0.x) / 6
          var c1y = p1.y + (p2.y - p0.y) / 6
          var c2x = p2.x - (p3.x - p1.x) / 6
          var c2y = p2.y - (p3.y - p1.y) / 6
          path += 'C' + c1x.toFixed(2) + ' ' + c1y.toFixed(2) + ' ' + c2x.toFixed(2) + ' ' + c2y.toFixed(2) + ' ' + p2.x.toFixed(2) + ' ' + p2.y.toFixed(2)
        }
      } else {
        for (var j = 0; j < pts.length; j++) {
          path += (j === 0 ? 'M' : 'L') + pts[j].x.toFixed(1) + ' ' + pts[j].y.toFixed(1) + ' '
        }
        path = path.trim()
      }
      var defs = hd
        ? '<defs><linearGradient id="pv-bar" x1="0" y1="' + padY + '" x2="0" y2="' + baseY + '" gradientUnits="userSpaceOnUse"><stop offset="0%" stop-color="var(--viz-hi,#b8fff6)"/><stop offset="100%" stop-color="var(--viz-lo,#1a7dff)"/></linearGradient><linearGradient id="pv-path" x1="' + padX + '" y1="0" x2="' + (w - padX) + '" y2="0" gradientUnits="userSpaceOnUse"><stop offset="0%" stop-color="var(--viz-hi,#b8fff6)"/><stop offset="100%" stop-color="var(--viz-path,#7dffef)"/></linearGradient></defs>'
        : ''
      var area = ''
      if (hd && pts.length) {
        var last = pts[pts.length - 1]
        area = '<path class="menu-viz-fill" d="' + path + ' L' + last.x.toFixed(2) + ' ' + baseY.toFixed(2) + ' L' + pts[0].x.toFixed(2) + ' ' + baseY.toFixed(2) + ' Z"/>'
      }
      var pathEl = hd
        ? '<path class="menu-viz-path-hd" d="' + path + '" fill="none" stroke="url(#pv-path)"/>'
        : '<path class="menu-viz-path" d="' + path + '" fill="none"/>'
      return (
        '<svg class="menu-viz-svg' + (hd ? ' menu-viz-svg-hd' : '') + '" viewBox="0 0 ' + w + ' ' + h + '" preserveAspectRatio="' + (hd ? 'xMidYMid meet' : 'none') + '" shape-rendering="geometricPrecision" aria-hidden="true">' +
          defs +
          '<line class="menu-viz-base" x1="' + padX + '" y1="' + baseY + '" x2="' + (w - padX) + '" y2="' + baseY + '"/>' +
          area +
          bars +
          pathEl +
        '</svg>'
      )
    }

    /* strip script closers from operator HTML (OBS inject) */
    function safeTpl(s) {
      return String(s || '').replace(/<\\/script/gi, '<\\\\/script')
    }

    function applySlideTemplate(tpl, builtin, q, pack) {
      var brandOr =
        String(q.brand || q.label || ${brandFallback}).trim() || ${brandFallback}
      var mapRaw = {
        default: builtin || '',
        qrSvg: q.qrSvg || '',
        ecoHtml: q.ecoHtml || '',
        packQrSvg: (pack && pack.qrSvg) || '',
        packLogo: pack && pack.logo
          ? '<img class="kq-mark" src="' + esc(pack.logo) + '" alt="" width="28" height="28" />'
          : '<span class="kq-mark kq-mark-empty" aria-hidden="true"></span>',
      }
      var mapEsc = {
        label: q.label || '',
        brand: q.brand || '',
        brandOrLabel: brandOr,
        address: q.address || '',
        shortAddress: q.shortAddress || '',
        menuSymbol: q.menuSymbol || 'PLS',
        packLabel: (pack && pack.label) || '',
        packBlurb: (pack && pack.blurb) || '',
        packEyebrow: (pack && pack.eyebrow) || '',
        packHost: (pack && pack.host) || '',
        packUrl: (pack && pack.url) || '',
      }
      var out = safeTpl(tpl)
      out = out.replace(/\\{\\{default\\}\\}/g, function () { return mapRaw.default })
      out = out.replace(/\\{\\{qrSvg\\}\\}/g, function () { return mapRaw.qrSvg })
      out = out.replace(/\\{\\{ecoHtml\\}\\}/g, function () { return mapRaw.ecoHtml })
      out = out.replace(/\\{\\{packQrSvg\\}\\}/g, function () { return mapRaw.packQrSvg })
      out = out.replace(/\\{\\{packLogo\\}\\}/g, function () { return mapRaw.packLogo })
      Object.keys(mapEsc).forEach(function (k) {
        out = out.replace(new RegExp('\\\\{\\\\{' + k + '\\\\}\\\\}', 'g'), esc(mapEsc[k]))
      })
      return out
    }

    function slideCustomKey(id) {
      if (id === 'qr' || id === 'brand' || id === 'eco' || id === 'how' || id === 'menu') return id
      if (typeof id === 'string' && id.indexOf('menu:') === 0) return 'menu'
      if (id === 'internetMoney' || id === 'tipWallet') return 'pack:tipWallet'
      if (typeof id === 'string' && id.indexOf('pack:') === 0) {
        return id === 'pack:internetMoney' ? 'pack:tipWallet' : id
      }
      return id
    }

    function packMeta(id, q) {
      var packId = null
      if (id === 'internetMoney' || id === 'tipWallet') packId = 'tipWallet'
      else if (typeof id === 'string' && id.indexOf('pack:') === 0) {
        packId = id.slice(5)
        if (packId === 'internetMoney') packId = 'tipWallet'
      }
      if (!packId) return null
      var meta = (q.packQrs && q.packQrs[packId]) || null
      if (!meta && packId === 'tipWallet') {
        return {
          label: 'Tip Wallet',
          blurb: 'Android EIP-681 PulseChain wallet for QR tips',
          url: q.tipWalletUrl || 'https://github.com/ihelpmaybe/Tip-wallet/releases/tag/0.1.0',
          host: (q.tipWalletUrl || 'https://github.com/ihelpmaybe/Tip-wallet/releases/tag/0.1.0').replace(/^https?:\\/\\//, '').replace(/\\/$/, ''),
          logo: '',
          eyebrow: 'Get a wallet',
          qrSvg: q.tipWalletQrSvg || '',
        }
      }
      return meta
    }

    function qrCardHtml(opts) {
      var eye = String(opts.eye || '').trim()
      var title = String(opts.title || '').trim()
      var caption = String(opts.caption || '').trim()
      var meta = String(opts.meta || '').trim()
      var logo = opts.logo
        ? '<img class="kq-mark" src="' + esc(opts.logo) + '" alt="" width="28" height="28" />'
        : '<span class="kq-mark kq-mark-empty" aria-hidden="true"></span>'
      return (
        '<div class="kq">' +
          '<div class="label">' + esc(eye || 'QR') + '</div>' +
          '<div class="kq-head">' +
            logo +
            '<div class="kq-title">' + esc(title || 'Scan') + '</div>' +
          '</div>' +
          (opts.qrSvg ? '<div class="qr-wrap">' + opts.qrSvg + '</div>' : '') +
          '<div class="kq-caption">' + esc(caption) + '</div>' +
          '<div class="kq-meta">' + esc(meta) + '</div>' +
        '</div>'
      )
    }

    function builtinSlideHtml(id, q) {
      if (id === 'qr') {
        if (!q.qrSvg) {
          return '<div class="slide-info"><div class="empty">Set a receive wallet on Home to show the tip QR.</div></div>'
        }
        return qrCardHtml({
          eye: 'Creator wallet',
          title: (q.brand || 'Tip wallet').trim(),
          logo: '/brand/pulsechain-mark.svg',
          qrSvg: q.qrSvg,
          caption: q.tipAmountLabel
            ? q.tipAmountLabel + ' · pays your receive wallet'
            : 'Scan → your receive wallet · not a token contract',
          meta: q.showAddress && q.shortAddress ? q.shortAddress : '',
        })
      }
      if (id === 'brand') {
        var name = (q.brand || q.label || ${brandFallback}).trim()
        return (
          '<div class="slide-info">' +
            '<div class="label">' + esc(q.label || 'Live tips') + '</div>' +
            '<div class="brand-big">' + esc(name) + '</div>' +
            '<div class="kq-caption">Crypto tips on PulseChain</div>' +
          '</div>'
        )
      }
      if (id === 'eco') {
        return (
          '<div class="slide-info">' +
            '<div class="label">Ecosystem</div>' +
            (q.ecoHtml || '') +
            '<div class="kq-caption">PLS · PulseX · HEX · PLSX</div>' +
          '</div>'
        )
      }
      /* Tip menu patterns — id "menu" or "menu:0", "menu:1", … */
      var menuPage = null
      if (id === 'menu') menuPage = 0
      else if (typeof id === 'string' && id.indexOf('menu:') === 0) {
        var mp = Number(id.slice(5))
        if (Number.isFinite(mp) && mp >= 0) menuPage = Math.floor(mp)
      }
      if (menuPage !== null) {
        var pages = q.menuPages || []
        var offers = pages[menuPage]
        if (!offers || !offers.length) {
          var flat = q.menuOffers || []
          if (flat.length) {
            var ps = 1
            offers = flat.slice(menuPage * ps, menuPage * ps + ps)
          }
        }
        if (!offers || !offers.length) {
          return (
            '<div class="slide-info">' +
              '<div class="label">Tip menu</div>' +
              '<div class="empty">No patterns offered yet — enable items on Tip menu.</div>' +
            '</div>'
          )
        }
        if (offers.length === 1) {
          var one = offers[0]
          var viz = '<div class="menu-solo-viz">' + offerVizHtml(one, true) + '</div>'
          var qrInner = one.qrSvg || q.qrSvg || ''
          var amtLabel = String(one.amountLabel || one.amount || '').trim()
          var amtParts = amtLabel.split(/\\s+/)
          var symTok = amtParts.length > 1 ? amtParts.pop() : (q.menuSymbol || 'PLS')
          var priceNum = amtParts.join(' ') || String(one.amount)
          var dur = one.timeSec > 0 ? Math.round(one.timeSec) + 's' : ''
          var symLine = [symTok, dur].filter(Boolean).join(' · ')
          return (
            '<div class="menu-solo' + (one.featured ? ' is-featured' : '') + '">' +
              '<div class="menu-solo-price">' +
                '<div class="menu-solo-amt">' + esc(priceNum) + '</div>' +
                (symLine ? '<div class="menu-solo-sym">' + esc(symLine) + '</div>' : '') +
              '</div>' +
              (qrInner ? '<div class="qr-wrap">' + qrInner + '</div>' : '') +
              viz +
            '</div>'
          )
        }
        var pageN = (pages.length || 1)
        /* One shared toy for the page → header only; mixed toys keep per-row notes */
        var sharedToy = ''
        var allSameToy = true
        for (var ti = 0; ti < offers.length; ti++) {
          var tn = String(offers[ti].note || '').trim()
          if (!tn) { allSameToy = false; break }
          if (!sharedToy) sharedToy = tn
          else if (tn !== sharedToy) { allSameToy = false; break }
        }
        if (!allSameToy) sharedToy = ''
        var head =
          '<div class="label">Tip menu</div>' +
          (sharedToy ? '<div class="menu-toy">' + esc(sharedToy) + '</div>' : '') +
          (pageN > 1
            ? '<div class="menu-page">Page ' + (menuPage + 1) + ' / ' + pageN + '</div>'
            : sharedToy
              ? ''
              : '<div class="menu-sub">Scan each QR · send the amount shown to this wallet</div>')
        var rows = offers.map(function (row) {
          var feat = row.featured ? ' is-featured' : ''
          var note = (!sharedToy && row.note)
            ? '<span class="menu-note">' + esc(row.note) + '</span>'
            : ''
          var viz = '<div class="menu-viz">' + offerVizHtml(row, false) + '</div>'
          var mini = row.qrSvg
            ? '<div class="menu-qr">' + row.qrSvg + '</div>'
            : ''
          var pitch = String(row.sellPitch || '').trim() || row.name
          return (
            '<div class="menu-row' + feat + '">' +
              '<div class="menu-name">' + esc(pitch) + note + '</div>' +
              '<div class="menu-amt">' + esc(row.amountLabel || row.amount) + '</div>' +
              mini +
              viz +
            '</div>'
          )
        }).join('')
        return head + '<div class="menu-list">' + rows + '</div>'
      }
      /* PulseChain pack QR: pack:<itemId> or legacy internetMoney → tipWallet */
      var packId = null
      if (id === 'internetMoney' || id === 'tipWallet') packId = 'tipWallet'
      else if (typeof id === 'string' && id.indexOf('pack:') === 0) {
        packId = id.slice(5)
        if (packId === 'internetMoney') packId = 'tipWallet'
      }
      if (packId) {
        var meta = (q.packQrs && q.packQrs[packId]) || null
        var pkSvg = meta && meta.qrSvg
          ? meta.qrSvg
          : (packId === 'tipWallet' ? (q.tipWalletQrSvg || '') : '')
        var pkUrl = meta && meta.url
          ? meta.url
          : (q.tipWalletUrl || 'https://github.com/ihelpmaybe/Tip-wallet/releases/tag/0.1.0')
        var pkLabel = meta && meta.label ? meta.label : 'Tip Wallet'
        var pkBlurb = meta && meta.blurb ? meta.blurb : 'Android EIP-681 PulseChain wallet for QR tips'
        var pkEye = meta && meta.eyebrow ? meta.eyebrow : 'Get a wallet'
        var pkHost = meta && meta.host
          ? meta.host
          : pkUrl.replace(/^https?:\\/\\//, '').replace(/\\/$/, '')
        var pkLogo = meta && meta.logo ? meta.logo : ''
        if (!pkSvg) {
          return '<div class="slide-info"><div class="empty">QR unavailable.</div></div>'
        }
        return qrCardHtml({
          eye: pkEye,
          title: pkLabel,
          logo: pkLogo || '',
          qrSvg: pkSvg,
          caption: 'Website link · ' + pkBlurb,
          meta: pkHost,
        })
      }
      // how
      return (
        '<div class="slide-info">' +
          '<div class="label">How to tip</div>' +
          '<div class="how-body">Menu shows the treats. This QR is the buy button.</div>' +
          '<ul class="how-list">' +
            '<li>Read the tip menu on stream (time · feel · price)</li>' +
            '<li>When this carousel shows a treat, scan that QR</li>' +
            '<li>Send the exact amount on PulseChain — that row buzzes</li>' +
          '</ul>' +
        '</div>'
      )
    }

    function slideHtml(id, q) {
      var builtin = builtinSlideHtml(id, q)
      var key = slideCustomKey(id)
      var map = q.slideHtml || {}
      var tpl = map[key]
      if (!tpl || !String(tpl).trim()) return builtin
      return applySlideTemplate(String(tpl).trim(), builtin, q, packMeta(id, q))
    }

    function applyCustomCss(css) {
      var el = document.getElementById('user-qr-css')
      if (!el) {
        el = document.createElement('style')
        el.id = 'user-qr-css'
        document.head.appendChild(el)
      }
      el.textContent = String(css || '').slice(0, 24000)
    }

    function stopCarousel() {
      clearTimeout(timer)
      clearTimeout(leaveTimer)
    }

    function renderDots(ids, active) {
      if (!ids || ids.length < 2) {
        dots.innerHTML = ''
        return
      }
      dots.innerHTML = ids.map(function (_, i) {
        return '<span class="' + (i === active ? 'on' : '') + '"></span>'
      }).join('')
    }

    function showSlide(i, animate) {
      if (!state || !state.slideIds || !state.slideIds.length) return
      var ids = state.slideIds
      idx = ((i % ids.length) + ids.length) % ids.length
      var id = ids[idx]
      var next = document.createElement('div')
      next.className = 'slide active'
      next.dataset.id = id
      next.innerHTML = slideHtml(id, state)

      var prev = viewport.querySelector('.slide.active')
      if (prev && animate && ids.length > 1) {
        prev.classList.remove('active')
        prev.classList.add('leaving')
        leaveTimer = setTimeout(function () {
          if (prev.parentNode) prev.parentNode.removeChild(prev)
        }, 400)
        viewport.appendChild(next)
      } else {
        viewport.innerHTML = ''
        viewport.appendChild(next)
      }
      renderDots(ids, idx)
      publishMenuFocus(id, state)
    }

    function menuOfferForSlide(id, q) {
      var menuPage = null
      if (id === 'menu') menuPage = 0
      else if (typeof id === 'string' && id.indexOf('menu:') === 0) {
        var mp = Number(id.slice(5))
        if (Number.isFinite(mp) && mp >= 0) menuPage = Math.floor(mp)
      }
      if (menuPage === null) return null
      var pages = (q && q.menuPages) || []
      var offers = pages[menuPage]
      if (!offers || !offers.length) {
        var flat = (q && q.menuOffers) || []
        offers = flat.slice(menuPage, menuPage + 1)
      }
      return offers && offers[0] ? offers[0] : null
    }

    function publishMenuFocus(id, q) {
      var offer = menuOfferForSlide(id, q)
      var body = offer
        ? { name: offer.name, amountLabel: offer.amountLabel || String(offer.amount || '') }
        : {}
      fetch('/api/overlay/focus', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(body),
      }).catch(function () {})
    }

    function scheduleNext() {
      stopCarousel()
      if (!state || state.carousel === false || !state.slideIds || state.slideIds.length < 2) return
      // Use operator dwellSec directly (min/max enforced in normalizeOverlayQr).
      var dwell = Math.min(20, Math.max(1, Number(state.dwellSec) || 7)) * 1000
      timer = setTimeout(function () {
        showSlide(idx + 1, true)
        scheduleNext()
      }, dwell)
    }

    var loadTimer = 0
    var loadInFlight = false
    var esLive = null
    var esGen = 0

    function applyLookTheme(theme) {
      var t = String(theme || '')
      lookTheme = (t === 'pink' || t === 'gold' || t === 'soft' || t === 'cyan') ? t : lookTheme
      if (!card) return
      card.classList.remove('look-cyan', 'look-pink', 'look-gold', 'look-soft')
      if (lookTheme) card.classList.add('look-' + lookTheme)
    }

    function paint(q) {
      if (!q || typeof q !== 'object') return
      /* Slim SSE notice is { rev } — fetch the full payload instead. */
      if (q.rev != null && !('slideIds' in q) && !('qrSvg' in q)) return
      stopCarousel()
      var ids = (q.slideIds && q.slideIds.length) ? q.slideIds : []
      if (q.enabled === false || !ids.length) {
        card.hidden = true
        card.setAttribute('hidden', '')
        viewport.innerHTML = ''
        dots.innerHTML = ''
        publishMenuFocus('', q)
        return
      }
      state = q
      applyCustomCss(q.customCss)
      stage.className = 'pos-' + (q.position || 'bottom-right')
      card.className = 'card theme-' + (q.theme || 'pulse') + ' size-' + (q.size || 'md')
      applyLookTheme(lookTheme)
      if (q.carousel !== false && q.slideIds && q.slideIds.length > 1) {
        card.classList.add('is-carousel')
      }
      card.hidden = false
      card.removeAttribute('hidden')
      idx = 0
      showSlide(0, false)
      scheduleNext()
    }

    function retryLoad() {
      clearTimeout(loadTimer)
      loadTimer = setTimeout(loadQr, 1200)
    }

    function loadQr() {
      if (loadInFlight) return
      loadInFlight = true
      fetch('/api/overlay/qr?t=' + Date.now(), { cache: 'no-store' }).then(function (r) {
        return r.json()
      }).then(function (j) {
        loadInFlight = false
        if (j && j.qr) paint(j.qr)
        else retryLoad()
      }).catch(function () {
        loadInFlight = false
        retryLoad()
      })
    }

    function connect() {
      if (esLive) {
        try { esLive.close() } catch (e) {}
        esLive = null
      }
      var gen = ++esGen
      var es = new EventSource('/api/overlay/stream')
      esLive = es
      es.addEventListener('open', function () { loadQr() })
      es.addEventListener('qr', function (ev) {
        try {
          var d = JSON.parse(ev.data)
          if (d && (d.slideIds || d.qrSvg)) paint(d)
          else loadQr()
        } catch (e) {
          loadQr()
        }
      })
      es.addEventListener('style', function (ev) {
        try {
          var s = JSON.parse(ev.data)
          if (s && typeof s === 'object') {
            applyLookTheme(s.theme)
          }
        } catch (e) {}
      })
      es.addEventListener('menuStyle', function (ev) {
        try {
          var ms = JSON.parse(ev.data)
          if (ms && ms.theme) applyLookTheme(ms.theme)
        } catch (e) {}
      })
      // Tip pop-ups live on /overlay only — do not render tip SSE on the carousel.
      es.onerror = function () {
        if (gen !== esGen) return
        try { es.close() } catch (e) {}
        if (esLive === es) esLive = null
        setTimeout(function () {
          if (gen === esGen) connect()
        }, 1500)
      }
    }

    loadQr()
    fetch('/api/overlay/style', { cache: 'no-store' }).then(function (r) { return r.json() }).then(function (j) {
      if (j && j.style) applyLookTheme(j.style.theme)
    }).catch(function () {})
    fetch('/api/overlay/menu-style', { cache: 'no-store' }).then(function (r) { return r.json() }).then(function (j) {
      if (j && j.style && j.style.theme) applyLookTheme(j.style.theme)
    }).catch(function () {})
    if (location.search.indexOf('preview=1') >= 0) {
      document.documentElement.classList.add('preview')
    }
    function afterLoad(fn) {
      if (document.readyState === 'complete') setTimeout(fn, 0)
      else window.addEventListener('load', fn)
    }
    afterLoad(connect)
  </script>
  `
}
