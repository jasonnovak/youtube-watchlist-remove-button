// ==UserScript==
// @name         YouTube Watch Later Quick Remove
// @namespace    http://tampermonkey.net/
// @version      1.9
// @description  Adds a Remove button to each video on the YouTube Watch Later page so you can quickly clean up old videos without going into the submenu
// @author       Jason Novak
// @downloadURL  https://github.com/jasonnovak/youtube-watchlist-remove-button/raw/refs/heads/main/youtube-watchlist-remove-button.user.js
// @updateURL	 https://github.com/jasonnovak/youtube-watchlist-remove-button/raw/refs/heads/main/youtube-watchlist-remove-button.user.js
// @match        https://www.youtube.com/*
// @grant        none
// ==/UserScript==

(function () {
  'use strict';

  const isVisible = el =>
    !!el &&
    el.offsetParent !== null &&
    getComputedStyle(el).visibility !== 'hidden' &&
    getComputedStyle(el).display !== 'none';

  function waitFor(predicate, { timeout = 5000, interval = 50 } = {}) {
    return new Promise((resolve, reject) => {
      const start = Date.now();
      const t = setInterval(() => {
        const v = predicate();
        if (v) { clearInterval(t); resolve(v); }
        else if (Date.now() - start > timeout) { clearInterval(t); reject(new Error('timeout')); }
      }, interval);
    });
  }

  function placeButtons(root = document) {
    if (!location.href.includes("list=WL")) return; // only on Watch Later

    const rows = root.querySelectorAll('ytd-playlist-video-renderer:not([data-quickremove])');
    rows.forEach(row => {
      row.setAttribute('data-quickremove', '1');

      const wrapper = document.createElement('div');
      wrapper.style.marginTop = '6px';
      wrapper.style.display = 'block';
      wrapper.style.width = '100%';
      wrapper.style.textAlign = 'left';

      const btn = document.createElement('button');
      btn.textContent = 'Remove from Watch later';
      btn.title = 'Remove from Watch later';

      Object.assign(btn.style, {
        padding: '6px 12px',
        fontSize: '13px',
        borderRadius: '6px',
        border: 'none',
        background: '#cc0000',
        color: '#fff',
        cursor: 'pointer'
      });

      wrapper.appendChild(btn);

      const metaLine = row.querySelector('#metadata-line');
      if (metaLine && metaLine.parentElement) {
        metaLine.parentElement.insertBefore(wrapper, metaLine.nextSibling);
      } else {
        const meta = row.querySelector('#meta');
        if (meta) meta.appendChild(wrapper);
      }

      btn.addEventListener('click', async ev => {
        ev.stopPropagation();
        btn.disabled = true;
        btn.textContent = 'Removing…';

        const menuBtn =
          row.querySelector('#menu button') ||
          row.querySelector('#menu yt-icon-button') ||
          row.querySelector('button[aria-label*="Action menu"], button[aria-label*="More actions"]');

        if (!menuBtn) {
          btn.textContent = 'Failed';
          btn.disabled = false;
          return;
        }

        menuBtn.click();

        try {
          const popup = await waitFor(() => {
            const all = [...document.querySelectorAll('ytd-menu-popup-renderer')].filter(isVisible);
            return all[all.length - 1];
          });

          const candidates = [...popup.querySelectorAll('ytd-menu-service-item-renderer')].filter(isVisible);
          const removeItem = candidates.find(n => {
            const label = (n.getAttribute('aria-label') || n.innerText || '').trim().toLowerCase();
            return label.includes('remove from watch later');
          });

          if (!removeItem) {
            btn.textContent = 'Not found';
            btn.disabled = false;
            return;
          }

          removeItem.click();

          row.style.transition = 'opacity .2s ease';
          row.style.opacity = '0.4';
          setTimeout(() => {
            if (document.contains(row)) row.remove();
          }, 1000);

        } catch (e) {
          btn.textContent = 'Failed';
          btn.disabled = false;
        }
      });
    });
  }

  // --- Ensure it runs on first load ---
  window.addEventListener("load", () => {
    setTimeout(() => placeButtons(document), 1000); // give YouTube time to hydrate
  });

  // --- Run again on SPA navigation ---
  document.addEventListener("yt-navigate-finish", () => {
    setTimeout(() => placeButtons(document), 500);
  });

  // --- Keep checking on DOM changes (lazy loads) ---
  const mo = new MutationObserver(() => {
    placeButtons(document);
  });
  mo.observe(document.body, { childList: true, subtree: true });

  // --- Run once immediately in case DOM is already ready ---
  placeButtons(document);
})();
