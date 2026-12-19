// Runtime error boundary overlay (#sh-error-boundary).
'use strict';

(function () {
  const MAX_ENTRIES = 15;
  const entries = [];
  const entryMap = new Map();
  let overlayEl = null;
  let listEl = null;
  let countEl = null;
  let dismissed = false;
  let renderQueued = false;
  let lastRenderTs = 0;

  function safeStr(v) {
    try { return String(v == null ? '' : v); } catch (_) { return '[unserializable]'; }
  }

  function escHtml(s) {
    return safeStr(s).replace(/[&<>"']/g, c => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c]));
  }

  function ensureOverlay() {
    if (overlayEl) return overlayEl;
    const host = document.body || document.documentElement;
    if (!host) return null;

    const wrap = document.createElement('div');
    wrap.id = 'sh-err-overlay';
    wrap.style.cssText = [
      'position:fixed;inset:0;z-index:999999;display:flex;align-items:center;justify-content:center;',
      'padding:16px;background:rgba(6,5,14,0.84);backdrop-filter:blur(3px);',
      'font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;color:#f4f2ff;user-select:text;-webkit-user-select:text;'
    ].join('');

    wrap.innerHTML = `
      <div style="width:min(680px,94vw);max-height:82vh;display:flex;flex-direction:column;background:#0d0c1a;border:1px solid #ff4769;box-shadow:0 16px 48px rgba(0,0,0,0.85),0 0 0 1px rgba(255,71,105,0.25) inset;padding:18px 20px;gap:12px;box-sizing:border-box;">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;border-bottom:1px solid rgba(255,71,105,0.35);padding-bottom:10px;">
          <div style="display:flex;align-items:center;gap:10px;min-width:0;">
            <span style="display:inline-block;width:9px;height:9px;background:#ff4769;box-shadow:0 0 10px #ff4769;flex-shrink:0;"></span>
            <strong style="font-size:13px;letter-spacing:0.8px;color:#ff8ca0;white-space:nowrap;">RUNTIME ERROR DETECTED</strong>
          </div>
          <span id="sh-err-count" style="font-size:11px;color:#ffd95a;background:rgba(255,217,90,0.12);border:1px solid rgba(255,217,90,0.35);padding:2px 8px;flex-shrink:0;">1 ERROR</span>
        </div>
        <div style="font-size:11px;color:#b8b5d1;line-height:1.45;">
          Game menangkap error tak terduga. Klik <b>COPY LOG</b> lalu paste ke chat biar langsung bisa dilacak.
        </div>
        <div id="sh-err-list" style="overflow-y:auto;max-height:48vh;display:flex;flex-direction:column;gap:8px;padding-right:4px;"></div>
        <div style="display:flex;align-items:center;justify-content:flex-end;gap:8px;padding-top:8px;border-top:1px solid rgba(255,255,255,0.1);flex-wrap:wrap;">
          <button id="sh-err-copy" type="button" style="cursor:pointer;background:#1b2438;color:#5df2ff;border:1px solid #5df2ff;padding:8px 14px;font:700 11px/1 ui-monospace,monospace;letter-spacing:0.5px;">COPY LOG</button>
          <button id="sh-err-dismiss" type="button" style="cursor:pointer;background:#191829;color:#d2cfe6;border:1px solid rgba(255,255,255,0.28);padding:8px 14px;font:700 11px/1 ui-monospace,monospace;letter-spacing:0.5px;">DISMISS</button>
          <button id="sh-err-reload" type="button" style="cursor:pointer;background:#9e1c2b;color:#fff;border:1px solid #ff6b86;padding:8px 14px;font:700 11px/1 ui-monospace,monospace;letter-spacing:0.5px;">RELOAD</button>
        </div>
      </div>
    `;

    host.appendChild(wrap);
    overlayEl = wrap;
    listEl = wrap.querySelector('#sh-err-list');
    countEl = wrap.querySelector('#sh-err-count');

    const copyBtn = wrap.querySelector('#sh-err-copy');
    copyBtn.addEventListener('click', () => {
      const txt = buildPlainReport();
      const done = () => {
        copyBtn.textContent = 'COPIED!';
        setTimeout(() => { copyBtn.textContent = 'COPY LOG'; }, 1500);
      };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(txt).then(done).catch(() => fallbackCopy(txt, done));
      } else {
        fallbackCopy(txt, done);
      }
    });

    wrap.querySelector('#sh-err-dismiss').addEventListener('click', () => {
      dismissed = true;
      wrap.style.display = 'none';
    });

    wrap.querySelector('#sh-err-reload').addEventListener('click', () => {
      location.reload();
    });

    return overlayEl;
  }

  function fallbackCopy(text, onDone) {
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.cssText = 'position:fixed;left:-9999px;top:0;';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      onDone();
    } catch (_) {}
  }

  function buildPlainReport() {
    const header = [
      '=== SWITCHBREAKER RUNTIME ERROR LOG ===',
      'Time: ' + new Date().toISOString(),
      'Viewport: ' + window.innerWidth + 'x' + window.innerHeight,
      'UserAgent: ' + navigator.userAgent,
      ''
    ].join('\n');
    const body = entries.map((e, i) => [
      `#${i + 1} [${e.source}] (x${e.count}) ${e.time}`,
      `Message: ${e.message}`,
      e.location ? `Location: ${e.location}` : '',
      e.stack ? `Stack:\n${e.stack}` : ''
    ].filter(Boolean).join('\n')).join('\n\n---\n\n');
    return header + body;
  }

  function flushRender() {
    renderQueued = false;
    lastRenderTs = performance.now();
    if (dismissed) return;
    const ov = ensureOverlay();
    if (!ov || !listEl || !countEl) return;

    ov.style.display = 'flex';
    const totalHits = entries.reduce((sum, e) => sum + e.count, 0);
    countEl.textContent = `${entries.length} UNIQUE · ${totalHits} HIT${totalHits > 1 ? 'S' : ''}`;

    listEl.innerHTML = entries.map(e => `
      <div style="background:#141226;border:1px solid rgba(255,71,105,0.32);border-left:3px solid #ff4769;padding:10px 12px;display:flex;flex-direction:column;gap:5px;">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;font-size:11px;">
          <span style="color:#5df2ff;font-weight:700;">[${escHtml(e.source)}]${e.location ? ' · ' + escHtml(e.location) : ''}</span>
          <span style="color:#ffd95a;font-weight:700;flex-shrink:0;">×${e.count} · ${escHtml(e.time)}</span>
        </div>
        <div style="font-size:12px;color:#fff;font-weight:700;word-break:break-word;line-height:1.4;">${escHtml(e.message)}</div>
        ${e.stack ? `<pre style="margin:2px 0 0;padding:8px;background:#090814;border:1px solid rgba(255,255,255,0.08);font-size:10px;line-height:1.45;color:#c9c5e2;overflow-x:auto;white-space:pre-wrap;word-break:break-word;max-height:140px;">${escHtml(e.stack)}</pre>` : ''}
      </div>
    `).join('');
  }

  function scheduleRender() {
    if (renderQueued) return;
    const elapsed = performance.now() - lastRenderTs;
    const delay = elapsed >= 250 ? 0 : (250 - elapsed);
    renderQueued = true;
    setTimeout(() => {
      if (document.body) {
        flushRender();
      } else {
        document.addEventListener('DOMContentLoaded', flushRender, { once: true });
      }
    }, delay);
  }

  function reportError(source, errOrMsg, loc) {
    const isErrObj = errOrMsg && typeof errOrMsg === 'object';
    const message = isErrObj
      ? (errOrMsg.message ? `${errOrMsg.name || 'Error'}: ${errOrMsg.message}` : safeStr(errOrMsg))
      : safeStr(errOrMsg || 'Unknown runtime error');
    const stack = (isErrObj && errOrMsg.stack) ? safeStr(errOrMsg.stack) : '';
    const location = loc ? safeStr(loc) : '';
    const key = `${source}|${message}|${location}`;
    const nowTime = new Date().toTimeString().slice(0, 8);

    const existing = entryMap.get(key);
    if (existing) {
      existing.count += 1;
      existing.time = nowTime;
      scheduleRender();
      return;
    }

    dismissed = false;
    const item = { source: safeStr(source || 'Window'), message, location, stack, count: 1, time: nowTime };
    entries.unshift(item);
    entryMap.set(key, item);
    if (entries.length > MAX_ENTRIES) {
      const removed = entries.pop();
      if (removed) entryMap.delete(`${removed.source}|${removed.message}|${removed.location}`);
    }
    scheduleRender();
  }

  window.__SH_REPORT_ERROR = reportError;

  window.addEventListener('error', function (ev) {
    const loc = ev.filename ? `${ev.filename.split('/').pop()}:${ev.lineno || 0}:${ev.colno || 0}` : (ev.lineno ? `line ${ev.lineno}:${ev.colno || 0}` : '');
    reportError('WindowError', ev.error || ev.message || 'Uncaught script error', loc);
  });

  window.addEventListener('unhandledrejection', function (ev) {
    reportError('UnhandledPromise', ev.reason || 'Unhandled Promise rejection', '');
  });
})();
