'use strict';
/* Downloader family: one page per service, backed by the owner's Cobalt
   backend through this site's own endpoint. Public links only.
   A short-lived JWT issued by the server authorizes each request;
   no backend address or key exists in the client. */
window.ToolFamilies = window.ToolFamilies || {};
(function () {
  const ENDPOINT = '/api/download';
  let turnstileToken = '';
  function loadTurnstile(box) {
    const key = window.TOOLS_TURNSTILE_SITE_KEY;
    if (!key) return Promise.resolve('');
    return new Promise(resolve => {
      const render = () => {
        if (!window.turnstile) return resolve('');
        window.turnstile.render(box, { sitekey: key, theme: 'dark',
          callback: t => { turnstileToken = t; resolve(t); },
          'error-callback': () => resolve('') });
      };
      if (window.turnstile) return render();
      const sc = document.createElement('script');
      sc.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
      sc.async = true; sc.onload = render; sc.onerror = () => resolve('');
      document.head.appendChild(sc);
    });
  }
  let vidstackReady = null;
  function loadVidstack() {
    if (vidstackReady) return vidstackReady;
    vidstackReady = new Promise(resolve => {
      ['theme.css', 'video.css'].forEach(f => {
        const l = document.createElement('link');
        l.rel = 'stylesheet'; l.href = 'https://cdn.vidstack.io/player/' + f;
        document.head.appendChild(l);
      });
      const sc = document.createElement('script');
      sc.type = 'module'; sc.src = 'https://cdn.vidstack.io/player';
      sc.onload = () => resolve(true); sc.onerror = () => resolve(false);
      document.head.appendChild(sc);
    });
    return vidstackReady;
  }
  const ERRORS = {
    'error.api.link.invalid': 'That does not look like a valid link for this service.',
    'error.api.link.unsupported': 'That link type is not supported. Use a direct post or video link.',
    'error.api.fetch.fail': 'The service refused the request. The post may be private, removed, or region-locked.',
    'error.api.fetch.empty': 'Nothing downloadable was found at that link.',
    'error.api.content.video.unavailable': 'That video is unavailable — private, deleted or age-gated.',
    'error.api.content.post.unavailable': 'That post is unavailable — private or deleted.',
    'error.api.rate_limit': 'Too many requests right now. Wait a minute and try again.',
    'error.api.auth.key.missing': 'The resolver is not accepting requests right now. Try again later.',
    'error.api.service.disabled': 'This service is disabled on the resolver.'
  };
  function hostOk(cfg, url) {
    let host;
    try { host = new URL(url).hostname.toLowerCase(); } catch (e) { return false; }
    if (cfg.contains && host.includes(cfg.contains)) return true;
    return (cfg.hosts || []).some(h => host === h || host.endsWith('.' + h));
  }
  function qualityFromName(name) {
    const hits = String(name || '').match(/(2160|1440|1080|720|480|360)p?\b/g) || [];
    return hits.reduce((best, hit) => Math.max(best, parseInt(hit, 10) || 0), 0);
  }
  function isDistinctHD(standard, hd) {
    if (!standard || !hd) return false;
    if (hd.width && hd.height && standard.width && standard.height) {
      return hd.width * hd.height > standard.width * standard.height * 1.05 &&
        Math.min(hd.width, hd.height) > Math.min(standard.width, standard.height);
    }
    return (hd.quality || 0) > Math.max(720, standard.quality || 0);
  }
  function mount(root, tool) {
    const cfg = tool.config || {};
    const label = cfg.label || 'media';
    const urlIn = TB.input('url', cfg.example || ('Paste a ' + label + ' link'));
    urlIn.setAttribute('inputmode', 'url');
    urlIn.setAttribute('autocomplete', 'off');
    // Format selection lives in the result card, after the link
    // resolves, so the page starts with one clear action: paste.
    let modeValue = cfg.variant === 'audio' ? 'audio' : 'auto';
    const btn = TB.button('Download', run, true);
    btn.classList.add('btn-large', 'dl-go');
    const out = TB.el('div', { class: 'dl-out' });
    urlIn.classList.add('dl-url');
    const pasteRow = TB.el('div', { class: 'dl-paste' }, [urlIn, btn]);
    const steps = TB.el('ol', { class: 'dl-steps' }, [
      TB.el('li', { text: 'Paste a public ' + label + ' link above.' }),
      TB.el('li', { text: 'Hit Download and wait for the preview card.' }),
      TB.el('li', { text: 'Pick video, video only or MP3 in the card, then save the file.' })
    ]);
    const captchaBox = TB.el('div', { class: 'dl-captcha dl-captcha-main' });
    const controls = [pasteRow, captchaBox];
    const prefill = new URLSearchParams(location.search).get('url');
    if (prefill) urlIn.value = prefill;
    if (!cfg.audio) controls.push(TB.note(label + ' only returns video with audio on this resolver, so the result card will not offer separate video-only or MP3 files here.'));
    controls.push(out);
    controls.push(TB.note('Public links only. Only download content that is yours or that you have the right to save. The link you paste goes to the resolver to fetch the file; nothing else is collected.'));
    const OWNERS = {
          "tiktok": "TikTok, Douyin or ByteDance",
          "instagram": "Instagram or Meta Platforms, Inc.",
          "facebook": "Facebook or Meta Platforms, Inc.",
          "twitter": "X or X Corp.",
          "vimeo": "Vimeo, Inc.",
          "dailymotion": "Dailymotion",
          "streamable": "Streamable",
          "bluesky": "Bluesky Social, PBC",
          "tumblr": "Tumblr or Automattic Inc.",
          "twitch-clip": "Twitch or Amazon.com, Inc.",
          "snapchat": "Snapchat or Snap Inc.",
          "vk": "VK",
          "rutube": "Rutube",
          "ok-ru": "OK.ru"
    };
    const owner = OWNERS[cfg.service] || label;
    const disclaimer = TB.el('div', { class: 'dl-disclaimer' }, [
      TB.el('h3', { text: 'Disclaimer' }),
      TB.el('p', { text: 'This tool is not affiliated with, endorsed by, or sponsored by ' + owner + '. All trademarks, logos and brand names belong to their respective owners. This tool only fetches public links and does not bypass DRM, login walls or private content. It is provided for downloading content that belongs to the user or that the user has the right to save. The user is responsible for respecting copyright and the terms of service of ' + label + ' when using downloaded files.' })
    ]);
    controls.push(steps);
    controls.push(disclaimer);
    root.append(...controls);
    if (window.TOOLS_TURNSTILE_SITE_KEY) {
      btn.disabled = true; btn.textContent = 'Complete captcha';
      loadTurnstile(captchaBox).then(t => {
        btn.disabled = false; btn.textContent = 'Download';
        if (t && prefill) run();
      });
    } else if (prefill) {
      setTimeout(run, 50);
    }
    urlIn.addEventListener('keydown', e => { if (e.key === 'Enter') run(); });

    let busy = false, last = 0;
    // Deliberate minimum: staged progress stays visible long enough
    // to read each step instead of flashing. 8s total.
    const MIN_PROGRESS_MS = 8000;
    const sleep = ms => new Promise(r => setTimeout(r, ms));
    function progressCard() {
      const bar = TB.el('div', { class: 'dl-bar' });
      const stage = TB.el('p', { class: 'dl-stage', text: 'Fetching from ' + label + '…' });
      const pct = TB.el('span', { class: 'dl-pct', text: '0%' });
      const captcha = TB.el('div', { class: 'dl-captcha' });
      const card = TB.el('div', { class: 'dl-modal-card' }, [
        TB.el('p', { class: 'dl-modal-title', text: 'Loading' }),
        TB.el('p', { class: 'dl-modal-sub', text: 'Something is being prepared for you' }),
        stage,
        TB.el('div', { class: 'dl-track' }, [bar]),
        TB.el('p', { class: 'dl-meta' }, [pct, document.createTextNode(' · preloading preview, formats and HD check')]),
        captcha
      ]);
      const overlay = TB.el('div', { class: 'dl-modal', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Loading' }, [card]);
      document.body.appendChild(overlay);
      
      const t0 = Date.now();
      const tick = setInterval(() => {
        const e = Date.now() - t0;
        const v = Math.min(92, Math.round(92 * (1 - Math.exp(-e / 2600))));
        bar.style.width = v + '%'; pct.textContent = v + '%';
        stage.textContent = e < 2200 ? 'Fetching from ' + label + '…' : e < 4500 ? 'Preloading preview and formats…' : e < 6500 ? 'Checking HD and preparing ads…' : 'Almost ready…';
      }, 90);
      return {
        async finish() {
          const left = MIN_PROGRESS_MS - (Date.now() - t0);
          if (left > 0) await sleep(left);
          clearInterval(tick);
          bar.style.width = '100%'; pct.textContent = '100%';
          stage.textContent = 'Ready';
          await sleep(300);
          overlay.remove();
        },
        stop() { clearInterval(tick); overlay.remove(); }
      };
    }
    async function fetchMode(url, mode, quality) {
      const body = { url, filenameStyle: 'pretty', downloadMode: mode };
      if (turnstileToken) { body.turnstileToken = turnstileToken; turnstileToken = ''; }
      if (mode === 'audio') body.audioFormat = 'mp3';
      if (mode !== 'audio' && quality && quality !== 'max') body.videoQuality = quality;
      const res = await fetch(ENDPOINT, {
        method: 'POST',
        headers: { 'Accept': 'application/json', 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + (window.TOOLS_JWT || '') },
        body: JSON.stringify(body)
      });
      const data = await res.json().catch(() => null);
      if (!data) throw new Error('bad response');
      return data;
    }
    async function run() {
      if (busy) return;
      let url = urlIn.value.trim();
      // Snapchat share links carry @user before /spotlight/, which the
      // resolver rejects; the bare /spotlight/<id> form works.
      url = url.replace(/(snapchat\.com)\/@[^/]+(\/spotlight\/)/, '$1$2');
      out.innerHTML = '';
      if (!url) { show(TB.note('Paste a link first.')); urlIn.focus(); return; }
      if (!hostOk(cfg, url)) {
        show(TB.note('That link is not from ' + label + '. This page only handles ' + label + ' links — check the other downloaders for your service.'));
        return;
      }
      const wait = 3000 - (Date.now() - last);
      if (wait > 0) { show(TB.note('Easy — wait a few seconds between downloads.')); return; }
      busy = true; last = Date.now();
      btn.disabled = true; btn.textContent = 'Fetching…';
      const prog = progressCard();
      try {
        // Standard video is capped at 720p. A separate max-quality
        // probe runs beside it only to prove whether a genuinely
        // distinct HD file exists before any rewarded button shows.
        // First request carries the single-use Turnstile token and
        // earns the server captcha cookie; the rest reuse it.
        const standard = fetchMode(url, modeValue, modeValue === 'audio' ? undefined : '720');
        const hdProbe = standard.catch(() => null).then(() => modeValue === 'auto'
          ? fetchMode(url, 'auto', 'max').catch(() => null)
          : null);
        // Preload everything during the modal: other formats and
        // the Vidstack player, so the card opens ready.
        const preloaded = {};
        if (cfg.audio) {
          ['mute', 'audio'].forEach(m => {
            preloaded[m] = standard.catch(() => null).then(() =>
              fetchMode(url, m, m === 'audio' ? undefined : '720').catch(() => null));
          });
        }
        loadVidstack();
        // HLS preview segments server-side; the player never
        // receives the single-file download URL.
        // The resolver tunnel can 403 when several resolves race;
        // start after the standard resolve and retry with backoff
        // instead of showing Preview unavailable on a transient.
        const fetchPreview = async () => {
          for (let attempt = 0; attempt < 3; attempt++) {
            if (attempt) await sleep(attempt * 1500);
            try {
              const r = await fetch('/api/preview', { method: 'POST',
                headers: { 'Accept': 'application/json', 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + (window.TOOLS_JWT || '') },
                body: JSON.stringify({ url }) });
              const d = await r.json().catch(() => null);
              if (r.ok && d && d.playlist) return d.playlist;
            } catch (e) { /* retry below */ }
          }
          return null;
        };
        const previewPromise = modeValue === 'audio' ? Promise.resolve(null)
          : standard.catch(() => null).then(fetchPreview);
        const [data, hdData] = await Promise.all([standard, hdProbe]);
        if (data && data.url) videoMeta(data.url);
        await prog.finish();
        render(data, url, hdData, preloaded, previewPromise);
      } catch (e) {
        prog.stop();
        show(TB.note('Could not reach the resolver. Check your connection and try again in a minute.'));
      } finally {
        busy = false; btn.disabled = false; btn.textContent = 'Download';
      }
    }
    function show(node) { out.innerHTML = ''; out.append(node); }
    function parseName(name, sourceUrl) {
      let clean = (name || '').replace(/\.[a-z0-9]{2,5}$/i, '')
        .replace(/[_]+/g, ' ')
        .replace(/\b\d{8,}\b/g, ' ')
        .replace(/\b(2160|1440|1080|720|480|360)p?\b/gi, '')
        .replace(/\b(no watermark|without watermark|hd|fhd)\b/gi, '')
        .replace(/\s{2,}/g, ' ').trim();
      const handle = String(sourceUrl || '').match(/@([A-Za-z0-9._-]{2,})/);
      const parts = clean.split(/\s+-\s+/).map(x => x.trim()).filter(Boolean);
      let author = handle ? '@' + handle[1] : label;
      let title = parts.length > 1 ? parts.slice(1).join(' - ') : clean;
      const service = label.replace(/[^A-Za-z0-9]/g, '');
      title = title.replace(new RegExp('^(' + service + '\\s*)+', 'i'), '')
        .replace(new RegExp('^@?' + (handle ? handle[1].replace(/[.*+?^${}()|[\]\\]/g, '\\$&') : '') + '\\s*-?\\s*', 'i'), '')
        .replace(/\s{2,}/g, ' ').trim();
      if (!title || title.toLowerCase() === author.toLowerCase() || title.toLowerCase() === label.toLowerCase()) title = label + ' video';
      if (title.length > 140) title = title.slice(0, 137).trim() + '…';
      return { author, title };
    }
    function fmtDur(sec) {
      if (!isFinite(sec) || sec <= 0) return '';
      const m = Math.floor(sec / 60), ss = String(Math.floor(sec % 60)).padStart(2, '0');
      return m + ':' + ss;
    }
    const MODE_LABEL = { auto: 'Save video + audio', mute: 'Save video only', audio: 'Save audio (MP3)' };
    function videoMeta(url) {
      return new Promise(resolve => {
        const v = document.createElement('video');
        const done = value => { v.removeAttribute('src'); resolve(value); };
        const timer = setTimeout(() => done(null), 3500);
        v.preload = 'metadata'; v.muted = true; v.playsInline = true;
        v.onloadedmetadata = () => { clearTimeout(timer); done({ width: v.videoWidth, height: v.videoHeight }); };
        v.onerror = () => { clearTimeout(timer); done(null); };
        v.src = url;
      });
    }
    function timedSave(labelText, href, className, icon) {
      const b = TB.el('button', { class: className, type: 'button' }, [
        TB.el('span', { class: 'dl-save-ico', text: icon || '↓' }),
        TB.el('span', { text: labelText })
      ]);
      b.addEventListener('click', async () => {
        if (b.disabled) return;
        b.disabled = true;
        for (let left = 5; left > 0; left--) {
          b.children[1].textContent = 'Your download starts in ' + left + 's…';
          await sleep(1000);
        }
        const a = TB.el('a', { class: className, href, target: '_blank', rel: 'noopener' }, [
          TB.el('span', { class: 'dl-save-ico', text: icon || '↓' }),
          TB.el('span', { text: labelText + ' — ready, tap to save' })
        ]);
        b.replaceWith(a);
      });
      return b;
    }
    function resultCard(data, sourceUrl, hdData, preloaded, previewPromise) {
      const info = parseName(data.filename, sourceUrl);
      const isAudio = modeValue === 'audio';
      const dur = TB.el('span', { class: 'dl-dur' });
      let preview;
      if (isAudio) {
        preview = TB.el('div', { class: 'dl-preview dl-preview-audio' }, [TB.el('span', { class: 'dl-note-ico', text: '♪' }), dur]);
      } else {
        // Vidstack player, preloaded during the modal. No download
        // control in the player; saving stays on the card buttons.
        const player = document.createElement('media-player');
        player.addEventListener('contextmenu', e => e.preventDefault());
        player.setAttribute('title', info.title || label);
        player.setAttribute('playsinline', '');
        player.setAttribute('load', 'eager');
        player.setAttribute('controls-delay', '8000');
        player.className = 'dl-vidstack';
        const provider = document.createElement('media-provider');
        const layout = document.createElement('media-video-layout');
        player.append(provider, layout);
        const setRatio = (w, h) => {
          if (!w || !h) return;
          const ratio = Math.max(.45, Math.min(1.9, w / h));
          preview.style.setProperty('--dl-ratio', ratio + ' / 1');
          preview.style.setProperty('--dl-ratio-num', String(ratio));
        };
        player.addEventListener('loaded-metadata', () => {
          const d = player.duration; if (d) dur.textContent = fmtDur(d);
          setRatio(player.videoWidth, player.videoHeight);
        });
        videoMeta(data.url).then(m => { if (m) setRatio(m.width, m.height); });
        preview = TB.el('div', { class: 'dl-preview' }, [player, dur]);
        // If the Vidstack CDN module does not define the element,
        // fall back to a native preview so it never stays black.
        let playable = false;
        player.addEventListener('can-play', () => { playable = true; });
        loadVidstack();
        // Only the segmented HLS playlist reaches the player.
        Promise.resolve(previewPromise).then(playlist => {
          if (!playlist) {
            preview.replaceChildren(TB.el('p', { class: 'dl-preview-note', text: 'Preview unavailable — use the save buttons.' }), dur);
            return;
          }
          player.src = { src: playlist, type: 'application/x-mpegurl' };
          sleep(3500).then(() => {
            if (playable || !player.isConnected) return;
            // Native HLS fallback (Safari) or hls.js, still only
            // segments, no download control, no save menu.
            const video = TB.el('video', { preload: 'metadata', playsinline: '', controls: '', class: 'dl-video' });
            video.controlsList = 'nodownload';
            video.addEventListener('contextmenu', e => e.preventDefault());
            video.addEventListener('loadedmetadata', () => { dur.textContent = fmtDur(video.duration); setRatio(video.videoWidth, video.videoHeight); });
            if (video.canPlayType('application/vnd.apple.mpegurl')) {
              video.src = playlist;
            } else {
              const sc = document.createElement('script');
              sc.src = 'https://cdn.jsdelivr.net/npm/hls.js@1/dist/hls.min.js';
              sc.onload = () => {
                if (window.Hls && window.Hls.isSupported()) {
                  const hls = new window.Hls();
                  hls.loadSource(playlist); hls.attachMedia(video);
                }
              };
              document.head.appendChild(sc);
            }
            player.replaceWith(video);
          });
        });
      }
      const buttons = [];
      const main = timedSave(MODE_LABEL[modeValue], data.url, 'dl-save dl-save-main');
      buttons.push(main);
      const hdSlot = TB.el('div', { class: 'dl-hd-slot' });
      if (modeValue === 'auto' && hdData && (hdData.status === 'tunnel' || hdData.status === 'redirect')) {
        const checking = TB.el('p', { class: 'dl-hd-note', text: 'Checking whether a distinct HD file exists…' });
        hdSlot.append(checking);
        Promise.all([videoMeta(data.url), videoMeta(hdData.url)]).then(([stdMeta, hdMeta]) => {
          const standard = Object.assign({ quality: qualityFromName(data.filename) }, stdMeta || {});
          const hd = Object.assign({ quality: qualityFromName(hdData.filename) }, hdMeta || {});
          const hdRes = hd.height && hd.width ? Math.min(hd.width, hd.height) : hd.quality;
          const stdRes = standard.height && standard.width ? Math.min(standard.width, standard.height) : standard.quality;
          if (!isDistinctHD(standard, hd)) {
            checking.textContent = hdRes ? 'Max quality available is ' + hdRes + 'p — that is the free download above. No higher file exists for this post.' : '';
            if (!hdRes) checking.remove();
            return;
          }
          const hdLabel = hdRes >= 1080 ? 'HD ' + hdRes + 'p' : 'Max quality ' + hdRes + 'p';
          const note = TB.el('p', { class: 'dl-hd-note', text: 'A distinct ' + hdLabel + ' file is available (free download is ' + (stdRes || 720) + 'p). The standard download above stays free either way.' });
          const unlock = TB.el('button', { class: 'dl-save dl-save-hd', type: 'button' }, [
            TB.el('span', { class: 'dl-save-ico', text: '▶' }),
            TB.el('span', { text: 'Watch ad to unlock ' + hdLabel }),
            TB.el('span', { class: 'dl-ad-badge', text: 'AD' })
          ]);
          unlock.addEventListener('click', async () => {
            const consent = window.palvConsent || {};
            if (!consent.ads || consent.optout || consent.gpc) {
              note.textContent = 'Accept targeted advertising in Cookie preferences to use the rewarded HD option. The standard download above is unaffected.';
              return;
            }
            const showAd = window.show_12514938;
            if (typeof showAd !== 'function') {
              note.textContent = 'The ad SDK has not loaded yet. Wait a moment and try again — the standard download above is unaffected.';
              return;
            }
            unlock.disabled = true;
            unlock.children[1].textContent = 'Opening ad…';
            try {
              await showAd('pop');
              const ready = timedSave('Save ' + hdLabel + ' video + audio', hdData.url, 'dl-save dl-save-hd');
              unlock.replaceWith(ready);
              note.textContent = 'HD unlocked.';
            } catch (e) {
              unlock.disabled = false;
              unlock.children[1].textContent = 'Watch ad to unlock ' + hdLabel;
              note.textContent = 'The ad did not complete, so HD was not unlocked. The standard download above is unaffected.';
            }
          });
          checking.replaceWith(unlock, note);
        });
      }
      buttons.push(hdSlot);
      // Other real formats are fetched on demand, never faked:
      // each button runs the resolver in that mode first.
      if (cfg.audio) {
        ['auto', 'mute', 'audio'].filter(m => m !== modeValue).forEach(m => {
          const b = TB.el('button', { class: 'dl-save' + (m === 'audio' ? ' dl-save-audio' : ''), type: 'button' }, [
            TB.el('span', { class: 'dl-save-ico', text: m === 'audio' ? '♪' : '↓' }),
            TB.el('span', { text: MODE_LABEL[m] })
          ]);
          b.addEventListener('click', async () => {
            b.disabled = true; b.lastChild.textContent = 'Preparing…';
            try {
              const d2 = (preloaded && preloaded[m] ? await preloaded[m] : null) || await fetchMode(sourceUrl, m, m === 'audio' ? undefined : '720');
              if (d2.status === 'tunnel' || d2.status === 'redirect') {
                const a = timedSave(MODE_LABEL[m], d2.url, b.className, m === 'audio' ? '♪' : '↓');
                b.replaceWith(a);
              } else {
                b.disabled = false; b.lastChild.textContent = MODE_LABEL[m] + ' unavailable';
              }
            } catch (e) {
              b.disabled = false; b.lastChild.textContent = MODE_LABEL[m] + ' — try again';
            }
          });
          buttons.push(b);
        });
      }
      return TB.el('div', { class: 'dl-card' }, [
        preview,
        TB.el('div', { class: 'dl-body' }, [
          TB.el('div', { class: 'dl-head' }, [
            TB.el('span', { class: 'dl-avatar', text: (info.author || label).replace(/^@/,'').slice(0, 1).toUpperCase() }),
            TB.el('div', { class: 'dl-head-text' }, [
              TB.el('p', { class: 'dl-author', text: info.author }),
              TB.el('p', { class: 'dl-source', text: label + ' · public post' })
            ])
          ]),
          TB.el('p', { class: 'dl-title', text: info.title }),
          TB.el('p', { class: 'dl-choose', text: 'Choose a format' }),
          ...buttons,
          (() => {
            if (!window.TOOLS_ADVERTICA) return null;
            const ins = document.createElement('ins');
            ins.style.width = '100%'; ins.style.maxWidth = '300px'; ins.style.height = '250px';
            ins.dataset.width = '300'; ins.dataset.height = '250';
            ins.className = 'w6e1aab1709';
            ins.dataset.domain = '//data527.click';
            ins.dataset.affquery = '/bb69b4479b70dc3658f7/6e1aab1709/?placementName=tools_palv_org';
            const slot = TB.el('div', { class: 'dl-card-ad', 'aria-label': 'Advertisement' }, [
              TB.el('span', { class: 'ad-label', text: 'Advertisement' }), ins
            ]);
            const consent = window.palvConsent || {};
            if (consent.ads && !consent.optout && !consent.gpc && window.affilistStart) {
              setTimeout(() => { try { window.affilistStart(); } catch (e) {} }, 300);
            }
            return slot;
          })(),
          TB.el('p', { class: 'dl-expire', text: 'Link expires soon — save it now.' })
        ])
      ]);
    }
    function render(data, sourceUrl, hdData, preloaded, previewPromise) {
      if (data.status === 'tunnel' || data.status === 'redirect') {
        show(resultCard(data, sourceUrl, hdData, preloaded, previewPromise));
      } else if (data.status === 'picker' && Array.isArray(data.picker)) {
        const first = data.picker.find(i => i.thumb) || {};
        const head = TB.el('div', { class: 'dl-card' }, [
          TB.el('div', { class: 'dl-preview' }, first.thumb ? [TB.el('img', { src: first.thumb, alt: '', class: 'dl-video' })] : []),
          TB.el('div', { class: 'dl-body' }, [
            TB.el('p', { class: 'dl-author', text: label }),
            TB.el('p', { class: 'dl-title', text: data.picker.length + ' files in this post' }),
            TB.el('p', { class: 'dl-meta', text: 'Save the ones you want — links expire soon.' })
          ])
        ]);
        const list = TB.el('div', { class: 'dl-picker' });
        data.picker.forEach((item, i) => {
          const a = TB.el('a', { class: 'dl-save dl-save-small', href: item.url, target: '_blank', rel: 'noopener',
            text: 'Save ' + (item.type || 'file') + ' ' + (i + 1) });
          list.append(TB.el('div', { class: 'dl-cell' }, [
            item.thumb ? TB.el('img', { src: item.thumb, alt: '', loading: 'lazy' }) : null, a
          ]));
        });
        show(TB.el('div', {}, [head, list]));
      } else if (data.status === 'error') {
        const code = data.error && data.error.code;
        show(TB.note(ERRORS[code] || ('That did not work (' + (code || 'unknown error') + '). Check the link is public and try again.')));
      } else {
        show(TB.note('Unexpected response from the resolver. Try again in a minute.'));
      }
    }
  }
  window.ToolFamilies.download = { mount };
  if (typeof module !== 'undefined') module.exports = { hostOk, qualityFromName, isDistinctHD };
})();
