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
      try {
        const body = { url, filenameStyle: 'pretty' };
        body.downloadMode = modeValue;
        if (modeValue === 'audio') body.audioFormat = 'mp3';
        if (modeValue !== 'audio' && quality.value !== 'max') body.videoQuality = quality.value;
        const res = await fetch(ENDPOINT, {
          method: 'POST',
          headers: { 'Accept': 'application/json', 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + (window.TOOLS_JWT || '') },
          body: JSON.stringify(body)
        });
        const data = await res.json().catch(() => null);
        if (!data) throw new Error('bad response');
        render(data);
      } catch (e) {
        show(TB.note('Could not reach the resolver. Check your connection and try again in a minute.'));
      } finally {
        busy = false; btn.disabled = false; btn.textContent = 'Download';
      }
    }
    function show(node) { out.innerHTML = ''; out.append(node); }
    function fileButton(url, name, text) {
      const a = TB.el('a', { class: 'btn btn-p btn-large', href: url, target: '_blank', rel: 'noopener', text: text || 'Save file' });
      const wrap = TB.el('div', { class: 'dl-file' }, [
        name ? TB.el('p', { class: 'dl-name', text: name }) : null,
        TB.el('p', { class: 'note', text: 'Format: ' + ({ mute: 'Video only', auto: 'Video+audio', audio: 'Audio only (MP3)' })[modeValue] }), a,
        TB.note('Link expires soon — save it now.')
      ]);
      return wrap;
    }
    function render(data) {
      if (data.status === 'tunnel' || data.status === 'redirect') {
        show(fileButton(data.url, data.filename));
      } else if (data.status === 'picker' && Array.isArray(data.picker)) {
        const list = TB.el('div', { class: 'dl-picker' });
        data.picker.forEach((item, i) => {
          const a = TB.el('a', { class: 'btn', href: item.url, target: '_blank', rel: 'noopener',
            text: 'Save ' + (item.type || 'file') + ' ' + (i + 1) });
          const cell = TB.el('div', { class: 'dl-cell' }, [
            item.thumb ? TB.el('img', { src: item.thumb, alt: '', loading: 'lazy' }) : null, a
          ]);
          list.append(cell);
        });
        show(TB.el('div', {}, [TB.note(data.picker.length + ' files in this post — save the ones you want:'), list]));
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
