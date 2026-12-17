'use strict';
/* Downloader family: one page per service, backed by the owner's Cobalt
   backend through this site's own endpoint. Public links only.
   A short-lived JWT issued by the server authorizes each request;
   no backend address or key exists in the client. */
window.ToolFamilies = window.ToolFamilies || {};
(function () {
  const ENDPOINT = '/api/download';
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
  function mount(root, tool) {
    const cfg = tool.config || {};
    const label = cfg.label || 'media';
    const urlIn = TB.input('url', cfg.example || ('Paste a ' + label + ' link'));
    urlIn.setAttribute('inputmode', 'url');
    urlIn.setAttribute('autocomplete', 'off');
    // Format picker: Video only / Video+audio / Audio only, mapped to
    // Cobalt downloadMode mute/auto/audio. Services flagged audio:false
    // only return the combined file, so the other two stay disabled
    // instead of promising a separation the resolver does not deliver.
    let modeValue = cfg.variant === 'audio' ? 'audio' : 'auto';
    const formats = [
      { value: 'mute', label: 'Video only' },
      { value: 'auto', label: 'Video+audio' },
      { value: 'audio', label: 'Audio only (MP3)' }
    ];
    const fmtBtns = formats.map(f => {
      const b = TB.el('button', { class: 'btn dl-fmt' + (f.value === modeValue ? ' on' : ''), type: 'button', text: f.label });
      if (!cfg.audio && f.value !== 'auto') {
        b.disabled = true;
        b.title = label + ' only returns video with audio here';
      }
      b.addEventListener('click', () => {
        modeValue = f.value;
        fmtBtns.forEach(x => x.classList.toggle('on', x === b));
        quality.disabled = modeValue === 'audio';
      });
      return b;
    });
    const quality = TB.select([
      { value: 'max', label: 'Best quality' },
      { value: '1080', label: 'Up to 1080p' },
      { value: '720', label: 'Up to 720p' },
      { value: '480', label: 'Up to 480p' }
    ]);
    const btn = TB.button('Download', run, true);
    btn.classList.add('btn-large', 'dl-go');
    const out = TB.el('div', { class: 'dl-out' });
    urlIn.classList.add('dl-url');
    const pasteRow = TB.el('div', { class: 'dl-paste' }, [urlIn, btn]);
    const fmtRow = TB.el('div', { class: 'dl-formats' }, [
      TB.el('span', { class: 'fld-l', text: 'Format' }),
      TB.el('div', { class: 'dl-fmt-row' }, fmtBtns),
      TB.field('Quality', quality)
    ]);
    const steps = TB.el('ol', { class: 'dl-steps' }, [
      TB.el('li', { text: 'Paste a public ' + label + ' link above.' }),
      TB.el('li', { text: 'Pick Video only, Video+audio or Audio only, plus quality.' }),
      TB.el('li', { text: 'Hit Download, then save the file from the result.' })
    ]);
    const controls = [pasteRow, fmtRow];
    if (!cfg.audio) controls.push(TB.note(label + ' only returns video with audio on this resolver, so Video only and Audio only are unavailable here.'));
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
    urlIn.addEventListener('keydown', e => { if (e.key === 'Enter') run(); });

    let busy = false, last = 0;
    // Deliberate minimum: the staged progress stays visible long
    // enough to read (fetching -> preparing -> ready) instead of
    // flashing. 2.4s total, never holding a ready file longer.
    const MIN_PROGRESS_MS = 2400;
    const sleep = ms => new Promise(r => setTimeout(r, ms));
    function progressCard() {
      const bar = TB.el('div', { class: 'dl-bar' });
      const stage = TB.el('p', { class: 'dl-stage', text: 'Fetching from ' + label + '…' });
      const pct = TB.el('span', { class: 'dl-pct', text: '0%' });
      const card = TB.el('div', { class: 'dl-card dl-loading' }, [
        TB.el('div', { class: 'dl-preview dl-preview-empty' }, [TB.el('span', { class: 'dl-spin' })]),
        TB.el('div', { class: 'dl-body' }, [
          TB.el('p', { class: 'dl-author', text: label }),
          stage,
          TB.el('div', { class: 'dl-track' }, [bar]),
          TB.el('p', { class: 'dl-meta' }, [pct, document.createTextNode(' · public link only')])
        ])
      ]);
      show(card);
      const t0 = Date.now();
      const tick = setInterval(() => {
        const e = Date.now() - t0;
        const v = Math.min(92, Math.round(92 * (1 - Math.exp(-e / 900))));
        bar.style.width = v + '%'; pct.textContent = v + '%';
        stage.textContent = e < 900 ? 'Fetching from ' + label + '…' : 'Preparing your file…';
      }, 90);
      return {
        async finish() {
          const left = MIN_PROGRESS_MS - (Date.now() - t0);
          if (left > 0) await sleep(left);
          clearInterval(tick);
          bar.style.width = '100%'; pct.textContent = '100%';
          stage.textContent = 'Ready';
          await sleep(220);
        },
        stop() { clearInterval(tick); }
      };
    }
    async function fetchMode(url, mode) {
      const body = { url, filenameStyle: 'pretty', downloadMode: mode };
      if (mode === 'audio') body.audioFormat = 'mp3';
      if (mode !== 'audio' && quality.value !== 'max') body.videoQuality = quality.value;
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
        const data = await fetchMode(url, modeValue);
        await prog.finish();
        render(data, url);
      } catch (e) {
        prog.stop();
        show(TB.note('Could not reach the resolver. Check your connection and try again in a minute.'));
      } finally {
        busy = false; btn.disabled = false; btn.textContent = 'Download';
      }
    }
    function show(node) { out.innerHTML = ''; out.append(node); }
    function parseName(name) {
      const clean = (name || '').replace(/\.[a-z0-9]{2,5}$/i, '').trim();
      const parts = clean.split(/\s+-\s+/);
      if (parts.length > 1) return { author: parts[0], title: parts.slice(1).join(' - ') };
      return { author: label, title: clean || (label + ' download') };
    }
    function fmtDur(sec) {
      if (!isFinite(sec) || sec <= 0) return '';
      const m = Math.floor(sec / 60), ss = String(Math.floor(sec % 60)).padStart(2, '0');
      return m + ':' + ss;
    }
    const MODE_LABEL = { auto: 'Save video + audio', mute: 'Save video only', audio: 'Save audio (MP3)' };
    function resultCard(data, sourceUrl) {
      const info = parseName(data.filename);
      const isAudio = modeValue === 'audio';
      const dur = TB.el('span', { class: 'dl-dur' });
      let preview;
      if (isAudio) {
        preview = TB.el('div', { class: 'dl-preview dl-preview-audio' }, [TB.el('span', { class: 'dl-note-ico', text: '♪' }), dur]);
      } else {
        const video = TB.el('video', { src: data.url, preload: 'metadata', playsinline: '', class: 'dl-video' });
        video.muted = true;
        const play = TB.el('button', { class: 'dl-play', type: 'button', 'aria-label': 'Play preview', text: '▶' });
        play.addEventListener('click', () => {
          if (video.paused) { video.muted = false; video.controls = true; video.play(); play.style.display = 'none'; }
        });
        video.addEventListener('loadedmetadata', () => { dur.textContent = fmtDur(video.duration); });
        preview = TB.el('div', { class: 'dl-preview' }, [video, play, dur]);
      }
      const buttons = [];
      const main = TB.el('a', { class: 'dl-save dl-save-main', href: data.url, target: '_blank', rel: 'noopener' }, [
        TB.el('span', { class: 'dl-save-ico', text: '↓' }),
        TB.el('span', { text: MODE_LABEL[modeValue] })
      ]);
      buttons.push(main);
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
              const d2 = await fetchMode(sourceUrl, m);
              if (d2.status === 'tunnel' || d2.status === 'redirect') {
                const a = TB.el('a', { class: b.className, href: d2.url, target: '_blank', rel: 'noopener' }, [
                  TB.el('span', { class: 'dl-save-ico', text: m === 'audio' ? '♪' : '↓' }),
                  TB.el('span', { text: MODE_LABEL[m] + ' — ready' })
                ]);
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
          TB.el('p', { class: 'dl-author', text: info.author }),
          TB.el('p', { class: 'dl-title', text: info.title }),
          TB.el('p', { class: 'dl-meta', text: data.filename || '' }),
          ...buttons,
          TB.el('p', { class: 'dl-expire', text: 'Link expires soon — save it now.' })
        ])
      ]);
    }
    function render(data, sourceUrl) {
      if (data.status === 'tunnel' || data.status === 'redirect') {
        show(resultCard(data, sourceUrl));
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
  if (typeof module !== 'undefined') module.exports = { hostOk };
})();
