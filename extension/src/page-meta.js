(() => {
  'use strict';

  const ext = globalThis.browser ?? globalThis.chrome;

  function collectPageMeta() {
    const scripts = Array.from(document.scripts || []);
    let inlineChars = 0;
    let inlineCount = 0;

    for (const s of scripts) {
      if (!s.src) {
        inlineCount += 1;
        inlineChars += (s.textContent || '').length;
      }
    }

    return {
      n_scripts: scripts.length,
      n_inline: inlineCount,
      inline_chars: inlineChars,
      n_iframes: document.querySelectorAll('iframe').length,
      n_links: document.links ? document.links.length : 0,
    };
  }

  function sendMeta() {
    if (!ext?.runtime?.sendMessage) return;
    try {
      const res = ext.runtime.sendMessage({
        type: 'set-page-meta',
        page: collectPageMeta(),
      });
      if (res && typeof res.catch === 'function') {
        res.catch(() => {});
      }
    } catch {
      // Ignore invalidated context after extension reload.
    }
  }

  sendMeta();
  window.addEventListener('load', sendMeta, { once: true });
})();
