"use strict";

/*
 * SGML color tools for the source editor.
 *
 *   SGMLColor.scan(text)        -> [{ start, end, raw, color:{r,g,b,a} }]
 *   SGMLColor.parse(raw)        -> { r, g, b, a, info } or null
 *   SGMLColor.openPicker(opts)  -> opens the floating picker (see below)
 *   SGMLColor.closePicker()
 *
 * The editor draws a small swatch next to every color found by scan() and
 * opens the picker when a swatch is pressed. The picker only PREVIEWS while it
 * is open. Nothing in the document changes until Apply is pressed, and then
 * options.onApply(text) is called ONCE with a replacement written in the same
 * notation as the original color (#hex, rgb()/rgba(), hsl()/hsla()), so the
 * author's style is kept. Cancel, Escape or a tap outside discards the edit.
 *
 * Detected: #rgb #rgba #rrggbb #rrggbbaa, rgb() rgba() hsl() hsla() hwb()
 * lab() lch() oklab() oklch() color(), and CSS color names when they follow
 * a color-like key (col, bg, fill, stroke, accent, color, background, ...).
 */
const SGMLColor = (() => {
  const NAMES = (
    "aliceblue antiquewhite aqua aquamarine azure beige bisque black blanchedalmond blue blueviolet brown burlywood " +
    "cadetblue chartreuse chocolate coral cornflowerblue cornsilk crimson cyan darkblue darkcyan darkgoldenrod darkgray " +
    "darkgreen darkgrey darkkhaki darkmagenta darkolivegreen darkorange darkorchid darkred darksalmon darkseagreen " +
    "darkslateblue darkslategray darkslategrey darkturquoise darkviolet deeppink deepskyblue dimgray dimgrey dodgerblue " +
    "firebrick floralwhite forestgreen fuchsia gainsboro ghostwhite gold goldenrod gray green greenyellow grey honeydew " +
    "hotpink indianred indigo ivory khaki lavender lavenderblush lawngreen lemonchiffon lightblue lightcoral lightcyan " +
    "lightgoldenrodyellow lightgray lightgreen lightgrey lightpink lightsalmon lightseagreen lightskyblue lightslategray " +
    "lightslategrey lightsteelblue lightyellow lime limegreen linen magenta maroon mediumaquamarine mediumblue " +
    "mediumorchid mediumpurple mediumseagreen mediumslateblue mediumspringgreen mediumturquoise mediumvioletred " +
    "midnightblue mintcream mistyrose moccasin navajowhite navy oldlace olive olivedrab orange orangered orchid " +
    "palegoldenrod palegreen paleturquoise palevioletred papayawhip peachpuff peru pink plum powderblue purple " +
    "rebeccapurple red rosybrown royalblue saddlebrown salmon sandybrown seagreen seashell sienna silver skyblue " +
    "slateblue slategray slategrey snow springgreen steelblue tan teal thistle tomato turquoise violet wheat white " +
    "whitesmoke yellow yellowgreen"
  ).split(" ");

  const HEX_RE = /#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{4}|[0-9a-fA-F]{3})(?![\w-])/g;
  const FUNC_RE = /\b(rgba?|hsla?|hwb|lab|lch|oklab|oklch|color)\((?:[^()\n]|\([^()\n]*\))*\)/gi;
  const NAMED_RE = new RegExp(
    "(?:\\b(?:color|background(?:-color)?|bgcolor|fill|stroke|accent|border(?:-color)?|outline(?:-color)?|stop-color|col|bg)\\s*[:=]\\s*[\"']?" +
    "|\\b(?:col|bg)\\s+)(" + NAMES.join("|") + ")(?![\\w-])", "gi");
  const LINK_CONTEXT = /(?:\b(?:href|src|id|for|target|goto)\s*[=:]\s*["']?|\]\(\s*|url\(\s*["']?)$/i;

  const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
  const clamp01 = n => clamp(n, 0, 1);

  // ------------------------------------------------------------------ parsing
  let probe = null;
  function probeContext() {
    if (probe !== null) return probe;
    try {
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = 1;
      probe = canvas.getContext("2d", { willReadFrequently: true }) || false;
    } catch (error) { probe = false; }
    return probe;
  }

  // Resolve any CSS color string to sRGB through the browser itself.
  function canvasColor(str) {
    const cx = probeContext();
    if (!cx) return null;
    cx.fillStyle = "#000"; cx.fillStyle = str; const first = String(cx.fillStyle);
    cx.fillStyle = "#fff"; cx.fillStyle = str; const second = String(cx.fillStyle);
    if (first !== second) return null; // invalid: the sentinel was kept
    let m = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(first);
    if (m) return { r: parseInt(m[1], 16), g: parseInt(m[2], 16), b: parseInt(m[3], 16), a: 1 };
    m = /^rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:[,\s/]+([\d.]+))?\s*\)$/i.exec(first);
    if (m) return { r: Math.round(+m[1]), g: Math.round(+m[2]), b: Math.round(+m[3]), a: m[4] == null ? 1 : clamp01(+m[4]) };
    cx.clearRect(0, 0, 1, 1);
    cx.fillStyle = str;
    cx.fillRect(0, 0, 1, 1);
    const d = cx.getImageData(0, 0, 1, 1).data;
    return { r: d[0], g: d[1], b: d[2], a: d[3] / 255 };
  }

  function alphaOf(raw) {
    const inner = raw.slice(raw.indexOf("(") + 1, raw.lastIndexOf(")"));
    let token = null;
    const slash = inner.indexOf("/");
    if (slash >= 0) token = inner.slice(slash + 1).trim();
    else if (inner.includes(",")) {
      const parts = inner.split(",");
      if (parts.length >= 4) token = parts[3].trim();
    }
    if (token == null) return null;
    if (/^none$/i.test(token)) return 0;
    const m = /^([+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?)(%?)$/i.exec(token);
    if (!m) return null;
    return clamp01(parseFloat(m[1]) / (m[2] ? 100 : 1));
  }

  const cache = new Map();
  function parse(raw) {
    if (cache.has(raw)) return cache.get(raw);
    let result = null;
    let m = /^#([0-9a-f]+)$/i.exec(raw);
    if (m && [3, 4, 6, 8].includes(m[1].length)) {
      let hex = m[1];
      const short = hex.length <= 4;
      if (short) hex = hex.replace(/./g, ch => ch + ch);
      result = {
        r: parseInt(hex.slice(0, 2), 16), g: parseInt(hex.slice(2, 4), 16), b: parseInt(hex.slice(4, 6), 16),
        a: hex.length === 8 ? parseInt(hex.slice(6, 8), 16) / 255 : 1,
        info: { kind: "hex", short, upper: /[A-F]/.test(raw), hadAlpha: hex.length === 8 }
      };
    } else if ((m = /^(rgba?|hsla?|hwb|lab|lch|oklab|oklch|color)\(/i.exec(raw))) {
      const resolved = canvasColor(raw);
      if (resolved) {
        const fn = m[1].toLowerCase();
        const own = alphaOf(raw);
        const kind = /^rgb/.test(fn) ? "rgb" : /^hsl/.test(fn) ? "hsl" : "other";
        result = {
          r: resolved.r, g: resolved.g, b: resolved.b,
          a: own == null ? resolved.a : own,
          info: {
            kind, fn,
            spaced: !raw.includes(","),
            tight: raw.includes(",") && !/,\s/.test(raw),
            hadAlpha: /^(?:rgba|hsla)$/.test(fn) || own != null
          }
        };
      }
    } else if (/^[a-z]+$/i.test(raw) && NAMES.includes(raw.toLowerCase())) {
      const resolved = canvasColor(raw.toLowerCase());
      if (resolved) result = { r: resolved.r, g: resolved.g, b: resolved.b, a: 1, info: { kind: "named", hadAlpha: false } };
    }
    if (cache.size > 4000) cache.clear();
    cache.set(raw, result);
    return result;
  }

  // --------------------------------------------------------------------- scan
  function scan(text) {
    const found = [];
    let m;
    HEX_RE.lastIndex = 0;
    while ((m = HEX_RE.exec(text))) {
      const start = m.index, prev = start ? text[start - 1] : "";
      if (prev && /[\w&#-]/.test(prev)) continue; // entity, word, ##x
      if (LINK_CONTEXT.test(text.slice(Math.max(0, start - 24), start))) continue; // anchors like href="#abc"
      const color = parse(m[0]);
      if (color) found.push({ start, end: start + m[0].length, raw: m[0], color });
    }
    FUNC_RE.lastIndex = 0;
    while ((m = FUNC_RE.exec(text))) {
      const color = parse(m[0]);
      if (color) found.push({ start: m.index, end: m.index + m[0].length, raw: m[0], color });
    }
    NAMED_RE.lastIndex = 0;
    while ((m = NAMED_RE.exec(text))) {
      const name = m[1], start = m.index + m[0].length - name.length;
      const color = parse(name);
      if (color) found.push({ start, end: start + name.length, raw: name, color });
    }
    found.sort((a, b) => a.start - b.start || b.end - a.end);
    const out = [];
    let limit = -1;
    for (const item of found) {
      if (item.start < limit) continue;
      out.push(item);
      limit = item.end;
    }
    return out;
  }

  // ------------------------------------------------------------------- maths
  function rgbToHsv(r, g, b) {
    r /= 255; g /= 255; b /= 255;
    const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
    let h = 0;
    if (d) {
      if (max === r) h = ((g - b) / d) % 6;
      else if (max === g) h = (b - r) / d + 2;
      else h = (r - g) / d + 4;
      h *= 60;
      if (h < 0) h += 360;
    }
    return { h, s: max ? d / max : 0, v: max };
  }
  function hsvToRgb(h, s, v) {
    const c = v * s, x = c * (1 - Math.abs((h / 60) % 2 - 1)), m = v - c;
    let r = 0, g = 0, b = 0;
    if (h < 60) { r = c; g = x; } else if (h < 120) { r = x; g = c; } else if (h < 180) { g = c; b = x; }
    else if (h < 240) { g = x; b = c; } else if (h < 300) { r = x; b = c; } else { r = c; b = x; }
    return { r: Math.round((r + m) * 255), g: Math.round((g + m) * 255), b: Math.round((b + m) * 255) };
  }
  function hsvToHsl(h, s, v) {
    const l = v * (1 - s / 2);
    const sl = l === 0 || l === 1 ? 0 : (v - l) / Math.min(l, 1 - l);
    return { h, s: sl, l };
  }
  function hslToHsv(h, s, l) {
    const v = l + s * Math.min(l, 1 - l);
    return { h, s: v ? 2 * (1 - l / v) : 0, v };
  }

  // ------------------------------------------------------------- formatting
  const alphaText = a => String(+clamp01(a).toFixed(2));
  const hex2 = n => clamp(Math.round(n), 0, 255).toString(16).padStart(2, "0");

  function formatColor(format, st, info = {}) {
    const rgb = hsvToRgb(st.h, st.s, st.v);
    const withAlpha = st.a < 1 || !!info.hadAlpha;
    if (format === "hex") {
      let hex = hex2(rgb.r) + hex2(rgb.g) + hex2(rgb.b) + (withAlpha ? hex2(st.a * 255) : "");
      if (info.short && /^(.)\1(.)\2(.)\3((.)\5)?$/.test(hex)) hex = hex.replace(/(.)\1/g, "$1");
      return "#" + (info.upper ? hex.toUpperCase() : hex);
    }
    const comma = !info.spaced;
    const sep = comma ? (info.tight ? "," : ", ") : " ";
    const tail = withAlpha ? (comma ? sep : " / ") + alphaText(st.a) : "";
    if (format === "rgb") {
      const name = comma && withAlpha ? "rgba" : "rgb";
      return name + "(" + [rgb.r, rgb.g, rgb.b].join(sep) + tail + ")";
    }
    const hsl = hsvToHsl(st.h, st.s, st.v);
    const name = comma && withAlpha ? "hsla" : "hsl";
    return name + "(" + [Math.round(hsl.h) % 360, Math.round(hsl.s * 100) + "%", Math.round(hsl.l * 100) + "%"].join(sep) + tail + ")";
  }

  // ------------------------------------------------------------------- picker
  const FORMATS = ["hex", "rgb", "hsl"];
  let pop = null, session = null;

  const el = (tag, cls, attrs) => {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (attrs) for (const key of Object.keys(attrs)) node.setAttribute(key, attrs[key]);
    return node;
  };

  function dragArea(node, onMove, onKey) {
    node.addEventListener("pointerdown", event => {
      if (event.button !== undefined && event.button > 0) return;
      event.preventDefault();
      try { node.setPointerCapture(event.pointerId); } catch (error) { /* synthetic pointer */ }
      const rect = () => node.getBoundingClientRect();
      onMove(event, rect());
      const move = ev => onMove(ev, rect());
      const done = () => {
        node.removeEventListener("pointermove", move);
        node.removeEventListener("pointerup", done);
        node.removeEventListener("pointercancel", done);
      };
      node.addEventListener("pointermove", move);
      node.addEventListener("pointerup", done);
      node.addEventListener("pointercancel", done);
    });
    node.addEventListener("keydown", event => {
      const step = event.shiftKey ? 10 : 1;
      const dx = event.key === "ArrowRight" ? step : event.key === "ArrowLeft" ? -step : 0;
      const dy = event.key === "ArrowUp" ? step : event.key === "ArrowDown" ? -step : 0;
      if (!dx && !dy) return;
      event.preventDefault();
      onKey(dx, dy);
    });
  }

  function buildPopup() {
    const root = el("div", "cp-pop", { role: "dialog", "aria-label": "Color picker" });
    root.innerHTML =
      '<div class="cp-top">' +
        '<button type="button" class="cp-orig" title="Original color (press to restore)" aria-label="Restore original color"><span></span></button>' +
        '<div class="cp-cur" title="New color"><span></span></div>' +
        '<span class="cp-code" aria-live="polite"></span>' +
        '<button type="button" class="cp-eye" title="Pick a color from the screen" aria-label="Pick from screen" hidden>&#9678;</button>' +
      '</div>' +
      '<div class="cp-sv" tabindex="0" role="slider" aria-label="Saturation and brightness"><div class="cp-handle"></div></div>' +
      '<div class="cp-bar cp-hue" tabindex="0" role="slider" aria-label="Hue" aria-valuemin="0" aria-valuemax="360"><div class="cp-thumb"></div></div>' +
      '<div class="cp-bar cp-alpha" tabindex="0" role="slider" aria-label="Opacity" aria-valuemin="0" aria-valuemax="100"><div class="cp-alpha-fill"></div><div class="cp-thumb"></div></div>' +
      '<div class="cp-fields"><button type="button" class="cp-fmt" title="Switch color notation"></button><div class="cp-inputs"></div></div>' +
      '<div class="cp-actions">' +
        '<button type="button" class="cp-btn cp-cancel">Cancel</button>' +
        '<button type="button" class="cp-btn cp-apply">Apply</button>' +
      '</div>';
    return root;
  }

  function openPicker(options) {
    closePicker();
    const parsed = parse(options.raw);
    if (!parsed) return;
    if (!pop) pop = buildPopup();
    const q = sel => pop.querySelector(sel);
    const info = parsed.info;
    const hsv = rgbToHsv(parsed.r, parsed.g, parsed.b);
    const state = { h: hsv.h, s: hsv.s, v: hsv.v, a: parsed.a };
    let format = info.kind === "rgb" ? "rgb" : info.kind === "hsl" ? "hsl" : "hex";
    let original = false; // true while the preview equals the untouched original

    const sv = q(".cp-sv"), hue = q(".cp-hue"), alpha = q(".cp-alpha");
    const inputsBox = q(".cp-inputs"), fmtBtn = q(".cp-fmt"), eye = q(".cp-eye");
    const origChip = q(".cp-orig span"), curChip = q(".cp-cur span"), codeLabel = q(".cp-code");
    const css = (r, g, b, a) => "rgba(" + r + "," + g + "," + b + "," + a + ")";
    origChip.style.setProperty("--cp-c", css(parsed.r, parsed.g, parsed.b, parsed.a));

    let inputs = [];
    function buildInputs() {
      inputsBox.innerHTML = "";
      inputs = [];
      const spec = format === "hex" ? [["Hex", 9]] :
        format === "rgb" ? [["R", 3], ["G", 3], ["B", 3], ["A", 4]] : [["H", 3], ["S", 4], ["L", 4], ["A", 4]];
      for (const [label, max] of spec) {
        const wrap = el("label", "cp-field" + (format === "hex" ? " cp-field-hex" : ""));
        const input = el("input", "", { type: "text", spellcheck: "false", autocomplete: "off", maxlength: String(max + 2), "aria-label": label });
        if (format !== "hex") input.setAttribute("inputmode", "decimal");
        const cap = el("span");
        cap.textContent = label;
        wrap.append(input, cap);
        inputsBox.appendChild(wrap);
        inputs.push(input);
        input.addEventListener("input", () => readInputs(input));
        input.addEventListener("blur", () => sync());
        input.addEventListener("keydown", event => { if (event.key === "Enter") { event.preventDefault(); input.blur(); } });
        input.addEventListener("focus", () => input.select());
      }
      fmtBtn.textContent = format.toUpperCase();
    }

    function inputValues() {
      const rgb = hsvToRgb(state.h, state.s, state.v);
      if (format === "hex") return [formatColor("hex", state, { upper: info.upper, hadAlpha: info.hadAlpha })];
      if (format === "rgb") return [rgb.r, rgb.g, rgb.b, alphaText(state.a)];
      const hsl = hsvToHsl(state.h, state.s, state.v);
      return [Math.round(hsl.h) % 360, Math.round(hsl.s * 100), Math.round(hsl.l * 100), alphaText(state.a)];
    }

    function sync(skip) {
      const rgb = hsvToRgb(state.h, state.s, state.v);
      const pure = hsvToRgb(state.h, 1, 1);
      sv.style.backgroundColor = "rgb(" + pure.r + "," + pure.g + "," + pure.b + ")";
      q(".cp-handle").style.left = state.s * 100 + "%";
      q(".cp-handle").style.top = (1 - state.v) * 100 + "%";
      q(".cp-handle").style.setProperty("--cp-c", "rgb(" + rgb.r + "," + rgb.g + "," + rgb.b + ")");
      hue.querySelector(".cp-thumb").style.left = state.h / 360 * 100 + "%";
      hue.querySelector(".cp-thumb").style.setProperty("--cp-c", "rgb(" + pure.r + "," + pure.g + "," + pure.b + ")");
      alpha.querySelector(".cp-alpha-fill").style.background = "linear-gradient(to right, rgba(" + rgb.r + "," + rgb.g + "," + rgb.b + ",0), rgb(" + rgb.r + "," + rgb.g + "," + rgb.b + "))";
      alpha.querySelector(".cp-thumb").style.left = state.a * 100 + "%";
      alpha.querySelector(".cp-thumb").style.setProperty("--cp-c", css(rgb.r, rgb.g, rgb.b, state.a));
      curChip.style.setProperty("--cp-c", css(rgb.r, rgb.g, rgb.b, state.a));
      sv.setAttribute("aria-valuetext", "Saturation " + Math.round(state.s * 100) + "%, brightness " + Math.round(state.v * 100) + "%");
      hue.setAttribute("aria-valuenow", String(Math.round(state.h)));
      alpha.setAttribute("aria-valuenow", String(Math.round(state.a * 100)));
      codeLabel.textContent = formatColor(format, state, info);
      const values = inputValues();
      inputs.forEach((input, index) => { if (input !== skip) input.value = values[index]; });
    }

    // Preview only: the document is not touched until Apply.
    function update(skip) { original = false; sync(skip); }

    function readInputs(source) {
      const v = inputs.map(input => input.value.trim());
      if (format === "hex") {
        const m = /^#?([0-9a-f]{3,8})$/i.exec(v[0]);
        if (!m || ![3, 4, 6, 8].includes(m[1].length)) return;
        const c = parse("#" + m[1]);
        const next = rgbToHsv(c.r, c.g, c.b);
        state.s = next.s; state.v = next.v; state.a = c.a;
        if (next.s > 0 && next.v > 0) state.h = next.h;
      } else {
        const num = i => (/^[+-]?(?:\d+\.?\d*|\.\d+)$/.test(v[i]) ? parseFloat(v[i]) : NaN);
        const n = [num(0), num(1), num(2), num(3)];
        if (n.slice(0, 3).some(Number.isNaN)) return;
        const a = Number.isNaN(n[3]) ? state.a : clamp01(n[3]);
        if (format === "rgb") {
          const next = rgbToHsv(clamp(n[0], 0, 255), clamp(n[1], 0, 255), clamp(n[2], 0, 255));
          state.s = next.s; state.v = next.v;
          if (next.s > 0 && next.v > 0) state.h = next.h;
        } else {
          const next = hslToHsv(((n[0] % 360) + 360) % 360, clamp01(n[1] / 100), clamp01(n[2] / 100));
          state.h = next.h; state.s = next.s; state.v = next.v;
        }
        state.a = a;
      }
      update(source);
    }

    dragArea(sv, (event, rect) => {
      state.s = clamp01((event.clientX - rect.left) / rect.width);
      state.v = 1 - clamp01((event.clientY - rect.top) / rect.height);
      update();
    }, (dx, dy) => {
      state.s = clamp01(state.s + dx / 100);
      state.v = clamp01(state.v + dy / 100);
      update();
    });
    dragArea(hue, (event, rect) => {
      state.h = clamp01((event.clientX - rect.left) / rect.width) * 360;
      if (state.h >= 360) state.h = 359.999;
      update();
    }, dx => { state.h = clamp(state.h + dx, 0, 359.999); update(); });
    dragArea(alpha, (event, rect) => {
      state.a = Math.round(clamp01((event.clientX - rect.left) / rect.width) * 100) / 100;
      update();
    }, dx => { state.a = clamp01(Math.round((state.a + dx / 100) * 100) / 100); update(); });

    const onOrig = () => {
      const next = rgbToHsv(parsed.r, parsed.g, parsed.b);
      state.s = next.s; state.v = next.v; state.a = parsed.a;
      if (next.s > 0 && next.v > 0) state.h = next.h;
      format = info.kind === "rgb" ? "rgb" : info.kind === "hsl" ? "hsl" : "hex";
      buildInputs();
      sync();
      original = true;
    };
    const onFormat = () => {
      format = FORMATS[(FORMATS.indexOf(format) + 1) % FORMATS.length];
      buildInputs();
      sync();
    };
    const onCancel = () => closePicker(true);
    const onApply = () => {
      // An untouched picker keeps the author's exact text.
      const text = original ? options.raw : formatColor(format, state, info);
      const callback = options.onApply;
      closePicker(true, true);
      if (text !== options.raw && callback) callback(text);
    };
    const onEye = () => {
      if (!window.EyeDropper) return;
      new window.EyeDropper().open().then(result => {
        const c = parse(result.sRGBHex);
        if (!c) return;
        const next = rgbToHsv(c.r, c.g, c.b);
        state.s = next.s; state.v = next.v;
        if (next.s > 0 && next.v > 0) state.h = next.h;
        update();
      }).catch(() => { /* cancelled */ });
    };
    q(".cp-orig").onclick = onOrig;
    fmtBtn.onclick = onFormat;
    q(".cp-cancel").onclick = onCancel;
    q(".cp-apply").onclick = onApply;
    eye.hidden = !window.EyeDropper;
    eye.onclick = onEye;

    const sheet = !!(window.matchMedia && window.matchMedia("(pointer: coarse), (max-width: 640px)").matches);
    const place = () => {
      const vv = window.visualViewport;
      const vw = vv ? vv.width : window.innerWidth, vh = vv ? vv.height : window.innerHeight;
      const ox = vv ? vv.offsetLeft : 0, oy = vv ? vv.offsetTop : 0;
      pop.classList.toggle("cp-sheet", sheet);
      if (sheet) {
        // Phones: a bottom sheet that rides on top of the on-screen keyboard,
        // so the fields and the Apply / Cancel buttons are never hidden by it.
        const keyboard = Math.max(0, window.innerHeight - (vh + oy));
        pop.style.left = ox + "px";
        pop.style.width = vw + "px";
        pop.style.top = "auto";
        pop.style.bottom = keyboard + "px";
        pop.style.maxHeight = Math.max(160, vh - 8) + "px";
        const active = document.activeElement;
        if (active && pop.contains(active) && active.scrollIntoView) active.scrollIntoView({ block: "nearest" });
        return;
      }
      const rect = options.getRect && options.getRect();
      if (!rect) { closePicker(true); return; }
      pop.style.bottom = "auto";
      pop.style.width = "";
      pop.style.maxHeight = Math.max(160, vh - 16) + "px";
      const w = pop.offsetWidth, h = pop.offsetHeight;
      const left = clamp(rect.left - ox, 8, Math.max(8, vw - w - 8));
      let top = rect.bottom - oy + 6;
      if (top + h > vh - 8) top = rect.top - oy - h - 6;
      top = clamp(top, 8, Math.max(8, vh - h - 8));
      pop.style.left = left + ox + "px";
      pop.style.top = top + oy + "px";
    };
    const onOutside = event => {
      if (pop.contains(event.target)) return;
      if (event.target.closest && event.target.closest(".cd-swatch")) return; // the swatch handler toggles
      closePicker(true);
    };
    const onKeyDoc = event => {
      if (event.key === "Escape") { event.preventDefault(); event.stopPropagation(); closePicker(true); }
    };
    const onFocusIn = event => {
      if (sheet && pop.contains(event.target)) setTimeout(place, 250); // keyboard is opening
    };
    const onViewport = () => place();

    document.body.appendChild(pop);
    pop.style.display = "block";
    buildInputs();
    sync();
    place();

    document.addEventListener("pointerdown", onOutside, true);
    document.addEventListener("keydown", onKeyDoc, true);
    document.addEventListener("focusin", onFocusIn, true);
    window.addEventListener("resize", onViewport);
    if (window.visualViewport) { window.visualViewport.addEventListener("resize", onViewport); window.visualViewport.addEventListener("scroll", onViewport); }

    session = {
      key: options.key,
      place,
      sheet,
      onClose: options.onClose,
      teardown() {
        document.removeEventListener("pointerdown", onOutside, true);
        document.removeEventListener("keydown", onKeyDoc, true);
        document.removeEventListener("focusin", onFocusIn, true);
        window.removeEventListener("resize", onViewport);
        if (window.visualViewport) { window.visualViewport.removeEventListener("resize", onViewport); window.visualViewport.removeEventListener("scroll", onViewport); }
        pop.style.display = "none";
        if (pop.parentNode) pop.parentNode.removeChild(pop);
      }
    };
  }

  function closePicker(restoreFocus, applied) {
    if (!session) return;
    const current = session;
    session = null;
    current.teardown();
    if (current.onClose) current.onClose(!!restoreFocus, !!applied);
  }

  return {
    scan, parse, formatColor, openPicker, closePicker,
    reposition() { if (session) session.place(); },
    isOpen: () => !!session,
    isSheet: () => !!(session && session.sheet),
    popupTop: () => (session && pop ? pop.getBoundingClientRect().top : null),
    openKey: () => (session ? session.key : null),
    toCss: color => "rgba(" + color.r + "," + color.g + "," + color.b + "," + +color.a.toFixed(3) + ")"
  };
})();

window.SGMLColor = SGMLColor;
