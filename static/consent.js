'use strict';
/* Global consent + ad loader, shared and cached across every page.
   Per-page differences arrive as data attributes on the banner:
   data-monetag, data-libtl and data-adsense-id. Advertising loads
   only after affirmative targeted-advertising consent, with no
   opt-out and no Global Privacy Control signal. */
(function () {
  var banner = document.getElementById('palv-consent-banner');
  if (!banner) return;
  var KEY = 'palv-consent';
  var gpc = navigator.globalPrivacyControl === true;
  var adsLoaded = false;
  function parse(raw) {
    if (!raw) return null;
    var o = null;
    try { o = JSON.parse(raw); } catch (e) {
      try { o = JSON.parse(decodeURIComponent(raw)); } catch (e2) { return null; }
    }
    if (!o || o.v !== 1 || typeof o.analytics !== 'boolean' ||
        typeof o.ads !== 'boolean' || typeof o.optout !== 'boolean') return null;
    return { v: 1, analytics: o.analytics, ads: o.ads, optout: o.optout,
             ts: typeof o.ts === 'number' ? o.ts : 0 };
  }
  function readCookie() {
    var parts = document.cookie ? document.cookie.split(';') : [];
    for (var i = 0; i < parts.length; i++) {
      var p = parts[i].replace(/^\s+/, '');
      if (p.indexOf(KEY + '=') === 0) return parse(p.slice(KEY.length + 1));
    }
    return null;
  }
  function readLocal() {
    try { return parse(localStorage.getItem(KEY)); } catch (e) { return null; }
  }
  function persist() {
    var val = encodeURIComponent(JSON.stringify({
      v: 1, analytics: state.analytics, ads: state.ads,
      optout: state.optout, ts: state.ts }));
    document.cookie = KEY + '=' + val +
      '; Domain=.palv.org; Path=/; Max-Age=15552000; Secure; SameSite=Lax';
    try { localStorage.setItem(KEY, val); } catch (e) {}
  }
  var cookieState = readCookie(), localState = readLocal();
  var stored = cookieState || localState;
  var decided = !!stored;
  var state = stored
    ? { v: 1, analytics: stored.analytics, ads: stored.ads,
        optout: stored.optout, ts: stored.ts }
    : { v: 1, analytics: false, ads: false, optout: true, ts: 0 };
  if (state.optout) state.ads = false;
  state.optout = !state.ads;
  if (gpc) { state.ads = false; state.optout = true; }
  if (gpc && (!stored || stored.ads || !stored.optout)) {
    state.ts = Date.now(); persist();
  } else if (stored && (!cookieState || !localState ||
             cookieState.ts !== localState.ts ||
             stored.ads !== state.ads || stored.optout !== state.optout)) {
    persist();
  }
  var custom = document.getElementById('palv-consent-custom');
  var analyticsToggle = document.getElementById('palv-consent-analytics');
  var adsToggle = document.getElementById('palv-consent-ads');
  var acceptBtn = document.getElementById('palv-consent-accept');
  var rejectBtn = document.getElementById('palv-consent-reject');
  var customizeBtn = document.getElementById('palv-consent-customize');
  var saveBtn = document.getElementById('palv-consent-save');
  function syncToggles() {
    analyticsToggle.checked = state.analytics;
    adsToggle.checked = state.ads && !gpc;
    adsToggle.disabled = gpc;
  }
  function setCustom(open) {
    custom.hidden = !open;
    saveBtn.hidden = !open;
    customizeBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
  }
  function openBanner() {
    syncToggles(); setCustom(true); banner.hidden = false; banner.focus();
  }
  var api = { v: 1, analytics: state.analytics, ads: state.ads,
              optout: state.optout, ts: state.ts, gpc: gpc,
              decided: decided, open: openBanner };
  window.palvConsent = api;
  function syncApi() {
    api.analytics = state.analytics; api.ads = state.ads;
    api.optout = state.optout; api.ts = state.ts; api.decided = decided;
  }

  /* Collapse every ad slot until a real ad renders inside it. */
  function markFilled() {
    document.querySelectorAll('.advertica, .dl-card-ad').forEach(function (slot) {
      var ins = slot.querySelector('ins');
      var filled = !!(ins && (ins.querySelector('iframe, img, a, div') ||
        (ins.textContent || '').trim()));
      slot.classList.toggle('ad-filled', filled);
    });
  }
  if (window.MutationObserver) {
    new MutationObserver(markFilled).observe(document.documentElement,
      { childList: true, subtree: true });
  }
  markFilled();
  function loadAds() {
    if (adsLoaded || !state.ads || state.optout || gpc) return;
    adsLoaded = true;
    if (banner.dataset.advertica === '1') {
      var a = document.createElement('script');
      a.async = true;
      a.src = 'https://data527.click/js/responsive.js';
      a.onload = function () { if (window.affilistStart) window.affilistStart(); };
      document.body.appendChild(a);
    }
    if (banner.dataset.monetag === '1') {
      (function (s) {
        s.dataset.zone = '12514898';
        s.src = 'https://n6wxm.com/vignette.min.js';
      })([document.documentElement, document.body].filter(Boolean).pop()
        .appendChild(document.createElement('script')));
    }
    if (banner.dataset.libtl === '1') {
      var r = document.createElement('script');
      r.src = '//libtl.com/sdk.js';
      r.dataset.zone = '12514938';
      r.dataset.sdk = 'show_12514938';
      document.body.appendChild(r);
    }
    var adsenseID = banner.dataset.adsenseId || '';
    if (adsenseID) {
      var s = document.createElement('script');
      s.async = true; s.crossOrigin = 'anonymous';
      s.src = 'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=' +
        encodeURIComponent(adsenseID);
      s.onload = function () {
        document.querySelectorAll('.adsbygoogle').forEach(function () {
          (window.adsbygoogle = window.adsbygoogle || []).push({});
        });
      };
      document.head.appendChild(s);
    }
  }
  function apply(analytics, ads) {
    if (gpc) ads = false;
    var reload = adsLoaded && !ads;
    state = { v: 1, analytics: !!analytics, ads: !!ads,
              optout: !ads, ts: Date.now() };
    decided = true;
    persist(); syncApi(); syncToggles(); banner.hidden = true;
    try {
      document.dispatchEvent(new CustomEvent('palv-consent', { detail: {
        v: 1, analytics: state.analytics, ads: state.ads,
        optout: state.optout, ts: state.ts, gpc: gpc } }));
    } catch (e) {}
    if (reload) { location.reload(); return; }
    if (state.ads) loadAds();
  }
  acceptBtn.onclick = function () { apply(true, true); };
  rejectBtn.onclick = function () { apply(false, false); };
  customizeBtn.onclick = function () { syncToggles(); setCustom(custom.hidden); };
  saveBtn.onclick = function () { apply(analyticsToggle.checked, adsToggle.checked); };
  banner.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && decided) banner.hidden = true;
  });
  var prefs = document.getElementById('cookie-preferences');
  if (prefs) prefs.onclick = function () { openBanner(); };
  if (gpc) {
    document.getElementById('palv-consent-gpc').hidden = false;
    document.getElementById('palv-consent-ads-gpc').hidden = false;
    acceptBtn.hidden = true;
  }
  syncToggles();
  if (decided) {
    banner.hidden = true;
    if (state.ads && !state.optout && !gpc) loadAds();
  } else {
    banner.hidden = false;
  }
})();
