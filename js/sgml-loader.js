"use strict";

/*
 * SGML loading screen. It is drawn INSIDE the viewer (#sgml-output) and covers
 * only the viewer, never the toolbar or the editor.
 *
 *   SGMLLoader.show(output)       show the screen (re-attaches if the viewer was rewritten)
 *   SGMLLoader.set(percent, text) move the bar to a target percentage (it glides there)
 *   SGMLLoader.attach(output)     put the screen back after the viewer's content was replaced
 *   SGMLLoader.finish()           run to 100 %, hold a moment, fade out (returns a Promise)
 *   SGMLLoader.hide()             remove at once
 */
const SGMLLoader = (() => {
  // Every moving part is its own layer (a plain element animated with
  // transform / opacity only). Those animations run on the browser's
  // compositor, a separate thread, so they keep playing smoothly while the
  // page is busy building the document. The character itself is a still SVG.
  const ART =
    '<div class="sl-art" role="img" aria-label="A student jumping with a book">' +
      '<div class="sl-shadow"></div>' +
      '<span class="sl-float sl-f1">A</span><span class="sl-float sl-f2">&lt;/&gt;</span>' +
      '<span class="sl-float sl-f3">?</span><span class="sl-float sl-f4">+</span>' +
      '<div class="sl-jumper"><div class="sl-squash">' +
        '<svg viewBox="40 20 120 130" width="120" height="130" aria-hidden="true" focusable="false">' +
          '<rect fill="#334155" x="86" y="112" width="9" height="30" rx="4.5"/>' +
          '<rect fill="#334155" x="105" y="112" width="9" height="30" rx="4.5"/>' +
          '<rect fill="#111827" x="82" y="138" width="17" height="8" rx="4"/>' +
          '<rect fill="#111827" x="101" y="138" width="17" height="8" rx="4"/>' +
          '<rect fill="#2563eb" x="80" y="74" width="40" height="46" rx="16"/>' +
          '<path fill="none" stroke="#f2b98f" stroke-width="8" stroke-linecap="round" d="M84 84 L66 62 M116 84 L134 62"/>' +
          '<path fill="#7c3aed" d="M56 52 L100 60 L144 52 L144 40 L100 48 L56 40 Z"/>' +
          '<path fill="#fff" stroke="#d8cdfb" d="M60 48 L100 55 L100 47 L60 41 Z M140 48 L100 55 L100 47 L140 41 Z"/>' +
          '<circle fill="#f9cfa8" cx="100" cy="56" r="20"/>' +
          '<path fill="#3b2a20" d="M81 53 Q84 36 100 36 Q116 36 119 53 Q108 44 81 53 Z"/>' +
          '<circle fill="#1f2937" cx="93" cy="58" r="2.6"/><circle fill="#1f2937" cx="107" cy="58" r="2.6"/>' +
          '<path fill="none" stroke="#1f2937" stroke-width="2.4" stroke-linecap="round" d="M93 66 Q100 72 107 66"/>' +
          '<path fill="#1f2937" d="M78 36 L100 26 L122 36 L100 46 Z"/><rect fill="#374151" x="92" y="42" width="16" height="7" rx="2"/>' +
          '<path fill="none" stroke="#f59e0b" stroke-width="2.4" stroke-linecap="round" d="M122 36 L126 50"/>' +
        '</svg>' +
      '</div></div>' +
    '</div>';

  let node = null, bar = null, pct = null, msg = null, track = null;
  let target = 0, shown = 0, raf = 0, startedAt = 0, host = null, leaving = null;
  const MIN_VISIBLE = 650;

  function build() {
    const root = document.createElement("div");
    root.className = "sgml-loader";
    root.setAttribute("role", "status");
    root.setAttribute("aria-live", "polite");
    root.innerHTML =
      '<div class="sl-card">' +
        ART +
        '<div class="sl-title">LOADING SGML</div>' +
        '<div class="sl-track" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><div class="sl-bar"></div><div class="sl-glint"></div></div>' +
        '<div class="sl-meta"><span class="sl-msg">Getting ready…</span><span class="sl-pct">0%</span></div>' +
      '</div>';
    bar = root.querySelector(".sl-bar");
    pct = root.querySelector(".sl-pct");
    msg = root.querySelector(".sl-msg");
    track = root.querySelector(".sl-track");
    return root;
  }

  function paint() {
    const value = Math.round(shown);
    pct.textContent = value + "%";
    track.setAttribute("aria-valuenow", String(value));
  }

  // The number counts up toward its target between frames.
  function tick() {
    raf = 0;
    if (!node) return;
    const gap = target - shown;
    if (Math.abs(gap) < 0.1) shown = target;
    else shown += gap * 0.16;
    paint();
    if (shown !== target) raf = requestAnimationFrame(tick);
  }

  function attach(output) {
    if (!node) return;
    host = output || host;
    if (host && node.parentNode !== host) host.appendChild(node);
  }

  function show(output) {
    if (leaving) { leaving(); leaving = null; }
    host = output || document.getElementById("sgml-output");
    if (!host) return;
    if (!node) node = build();
    node.classList.remove("is-leaving");
    host.classList.add("sgml-loading");
    target = 0; shown = 0; startedAt = Date.now();
    msg.textContent = "Getting ready…";
    bar.style.transform = "scaleX(0)";
    paint();
    attach(host);
  }

  function set(percent, text) {
    if (!node) return;
    target = Math.max(target, Math.min(100, Number(percent) || 0));
    if (text) msg.textContent = text;
    // The bar slides with a CSS transition (compositor), so it keeps moving
    // even if the page is blocked for a moment. Only the number is scripted.
    bar.style.transform = "scaleX(" + (target / 100).toFixed(4) + ")";
    if (!raf) raf = requestAnimationFrame(tick);
  }

  function hide() {
    if (raf) { cancelAnimationFrame(raf); raf = 0; }
    if (node && node.parentNode) node.parentNode.removeChild(node);
    if (host) host.classList.remove("sgml-loading");
    node = null;
  }

  function finish() {
    return new Promise(resolve => {
      if (!node) { resolve(); return; }
      const wait = Math.max(0, MIN_VISIBLE - (Date.now() - startedAt));
      let done = false;
      const end = () => { if (done) return; done = true; hide(); resolve(); };
      leaving = end;
      setTimeout(() => {
        if (done || !node) return;
        set(100, "Ready");
        setTimeout(() => {
          if (done || !node) return;
          node.classList.add("is-leaving");
          setTimeout(end, 260);
        }, 380);
      }, wait);
    });
  }

  return { show, set, attach, finish, hide, isShown: () => !!node };
})();

window.SGMLLoader = SGMLLoader;
