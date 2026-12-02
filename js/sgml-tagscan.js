/*
 * SGML tag scanner.
 *
 * A normal scanner ends an opening tag at the first ">" outside quotes. SGML
 * allows an element to sit INSIDE an opening tag, for example a placeholder
 * used as an attribute value:
 *
 *     <tag attr=<sgmlHolder id="a">fallback</sgmlHolder>>
 *     <tag <tag1></tag1>>
 *
 * The ">" of <sgmlHolder ...> or <tag1> must not end the outer tag. This file
 * is the single place that knows that rule. The editor (highlighting, folding,
 * suggestions) and the renderer extensions all call it.
 *
 *   SGMLTagScan.openTagEnd(text, start)   -> { end, implicit } | null
 *   SGMLTagScan.contextAt(text, caret)    -> { inTag, tagStart, tagName, quote, openElements }
 */
(function (root) {
  "use strict";

  const NAME = /^<\s*(\/?)\s*([A-Za-z][\w:-]*)/;
  const MAX_DEPTH = 24;
  const VOID = new Set(["area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "param", "source", "track", "wbr", "sgmlpaste", "path", "rect", "circle"]);

  function isTagStart(text, i) {
    if (text[i] !== "<") return false;
    const next = text[i + 1];
    return !!next && /[A-Za-z]/.test(next);
  }

  function nameAt(text, i) {
    const m = /^<([A-Za-z][\w:-]*)/.exec(text.slice(i, i + 80));
    return m ? m[1] : "";
  }

  /*
   * Find the end of the opening tag that starts at text[start] === "<".
   * Returns { end, implicit }:
   *   end      index just after the ">" that closes the tag (or, for an
   *            implicit end, the index of the "</name>" that ends it)
   *   implicit true when the tag was never closed with ">" and was ended by
   *            its own closing tag, as in <tag <tag1></tag1></tag>
   * Returns null when no end can be found.
   */
  function openTagEnd(text, start, depth) {
    depth = depth || 0;
    if (!isTagStart(text, start) || depth > MAX_DEPTH) return null;
    const ownName = nameAt(text, start).toLowerCase();
    const limit = Math.min(text.length, start + 20000);
    let quote = "";
    let i = start + 1;
    while (i < limit) {
      const c = text[i];
      if (quote) {
        if (c === quote) quote = "";
        i++;
        continue;
      }
      if (c === '"' || c === "'") {
        // An apostrophe inside a word is text, not a string.
        if (c === "'" && /[A-Za-z0-9]/.test(text[i - 1] || "") && /[A-Za-z0-9]/.test(text[i + 1] || "")) { i++; continue; }
        quote = c;
        i++;
        continue;
      }
      if (c === ">") return { end: i + 1, implicit: false };
      if (c === "<") {
        // Our own closing tag means this opening tag was left unfinished.
        if (text[i + 1] === "/") {
          const closeName = /^<\/\s*([A-Za-z][\w:-]*)/.exec(text.slice(i, i + 80));
          if (closeName && closeName[1].toLowerCase() === ownName) return { end: i, implicit: true };
          i++;
          continue;
        }
        if (isTagStart(text, i)) {
          const inner = elementEnd(text, i, depth + 1);
          if (inner > i) { i = inner; continue; }
        }
      }
      i++;
    }
    return null;
  }

  /*
   * End of the whole element that starts at text[i], including its closing
   * tag when it has one. Returns i when the element cannot be completed, so
   * the caller falls back to treating "<" as plain text.
   */
  function elementEnd(text, i, depth) {
    const open = openTagEnd(text, i, depth);
    if (!open || open.implicit) return i;
    const raw = text.slice(i, open.end);
    const name = nameAt(text, i);
    if (/\/\s*>$/.test(raw) || VOID.has(name.toLowerCase())) return open.end;
    const token = new RegExp("<(/?)" + name.replace(/[.*+?^${}()|[\]\\-]/g, "\\$&") + "(?=[\\s/>])", "gi");
    token.lastIndex = open.end;
    let level = 1, m;
    while ((m = token.exec(text)) !== null) {
      if (m[1]) {
        const close = text.indexOf(">", m.index);
        if (close < 0) return i;
        if (--level === 0) return close + 1;
      } else {
        const inner = openTagEnd(text, m.index, depth + 1);
        if (!inner || inner.implicit) continue;
        if (!/\/\s*>$/.test(text.slice(m.index, inner.end))) level++;
        token.lastIndex = inner.end;
      }
    }
    // No closing tag was found. Treat the nested tag as an unclosed element
    // so a following ">" still ends the outer tag.
    return open.end;
  }

  /*
   * What is the caret inside? A forward scan keeps a stack of tags that are
   * still being written, with elements embedded in an opening tag counted as
   * part of that tag. Used by suggestions.
   */
  function contextAt(text, caret) {
    const src = text.slice(0, caret);
    const frames = [];              // tags currently being written
    const open = [];                // ordinary open elements: {name, start}
    function finishFrame(done, selfClosing) {
      const lower = done.name.toLowerCase();
      const parent = frames[frames.length - 1];
      if (parent) {
        // Element embedded in the parent's opening tag.
        if (done.closing) {
          const at = parent.embedded.map(item => item.toLowerCase()).lastIndexOf(lower);
          if (at >= 0) parent.embedded.length = at;
        } else if (!selfClosing && !VOID.has(lower)) parent.embedded.push(done.name);
      } else if (done.closing) {
        for (let k = open.length - 1; k >= 0; k--) {
          if (open[k].name.toLowerCase() === lower) { open.length = k; break; }
        }
      } else if (!selfClosing && !VOID.has(lower)) {
        open.push({ name: done.name, start: done.start });
      }
    }
    let i = 0;
    const n = src.length;
    while (i < n) {
      const c = src[i];
      const top = frames[frames.length - 1];

      if (top && top.quote) {
        if (c === top.quote) top.quote = "";
        i++;
        continue;
      }

      if (!top) {
        if (c === "<") {
          if (src.startsWith("<!--", i)) {
            const e = src.indexOf("-->", i + 4);
            if (e < 0) return { inTag: false, tagStart: -1, tagName: "", quote: "", openElements: open.slice(), inComment: true };
            i = e + 3;
            continue;
          }
          if (src[i + 1] === "/" || isTagStart(src, i)) {
            const m = NAME.exec(src.slice(i, i + 80));
            frames.push({ start: i, closing: !!(m && m[1]), name: m ? m[2] : "", quote: "", embedded: [], from: "text" });
            i++;
            continue;
          }
        }
        i++;
        continue;
      }

      // Inside a tag that is being written.
      if (top.embedded.length) {
        // Inside an element embedded in this opening tag: ordinary text.
        if (c === "<" && (src[i + 1] === "/" || isTagStart(src, i))) {
          const m = NAME.exec(src.slice(i, i + 80));
          frames.push({ start: i, closing: !!(m && m[1]), name: m ? m[2] : "", quote: "", embedded: [], from: "embedded" });
        }
        i++;
        continue;
      }
      if (c === '"' || c === "'") {
        if (!(c === "'" && /[A-Za-z0-9]/.test(src[i - 1] || "") && /[A-Za-z0-9]/.test(src[i + 1] || ""))) top.quote = c;
        i++;
        continue;
      }
      if (c === "<" && isTagStart(src, i)) {
        const m = NAME.exec(src.slice(i, i + 80));
        frames.push({ start: i, closing: false, name: m ? m[2] : "", quote: "", embedded: [], from: "tag" });
        i++;
        continue;
      }
      if (c === "<" && src[i + 1] === "/" && !top.closing) {
        // The tag was never closed with ">" and its own closing tag follows:
        // <tag <tag1></tag1></tag>. End the opening tag here.
        const own = /^<\/\s*([A-Za-z][\w:-]*)/.exec(src.slice(i, i + 80));
        if (own && own[1].toLowerCase() === top.name.toLowerCase()) {
          finishFrame(frames.pop(), false);
          continue;
        }
      }
      if (c === ">") {
        const done = frames.pop();
        finishFrame(done, /\/\s*$/.test(src.slice(done.start, i)));
        i++;
        continue;
      }
      // A blank line almost never belongs to a tag: stop treating it as one.
      if (c === "\n" && src[i + 1] === "\n" && !top.quote) {
        frames.length = 0;
      }
      i++;
    }

    const top = frames[frames.length - 1];
    if (!top) return { inTag: false, tagStart: -1, tagName: "", quote: "", openElements: open.slice() };
    if (top.embedded.length) {
      // Caret is in the text of an element embedded in an opening tag.
      return { inTag: false, tagStart: -1, tagName: "", quote: "", openElements: open.concat(top.embedded.map(name => ({ name, start: top.start }))), embeddedIn: top.name };
    }
    return { inTag: true, tagStart: top.start, tagName: top.name, closing: top.closing, quote: top.quote, openElements: open.slice() };
  }

  root.SGMLTagScan = { openTagEnd, elementEnd, contextAt, isTagStart };
})(typeof window !== "undefined" ? window : globalThis);
