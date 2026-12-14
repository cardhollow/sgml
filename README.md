# SGML Viewer — Version 13.9

A browser-based viewer and editor for Study Guide Markup Language (SGML) documents. The app is organized into a separate HTML entry point, stylesheet, and small groups of JavaScript files.

## Automatic resource updates and offline fallback

- There is no offline-mode switch. When connected, the Service Worker requests the latest app resources and caches successful responses automatically.
- If a request fails because the network is unavailable, the viewer loads the most recently cached response. The same fallback is used for the app page, stylesheet, editor code, renderer, and local dependencies.
- Open the viewer once while online before expecting it to work offline for the first time. A browser cannot cache resources that it has never downloaded.
- Resource updates use a shared cache and migrate the previous viewer cache before replacing old entries. A resource that cannot be downloaded does not erase its previously cached copy.
- Offline fallback covers the viewer and its same-origin resources. Importing a new remote SGML URL or a Google Drive file still requires a network connection, unless the content was already imported and saved in this browser.

## v13.9 changes

- **`randorder` for `<questionaires>`.** Add the attribute (`<questionaires randorder>`) to show the questions in a new random order on every load. Typed question numbers (`1.`, `Q2)`) are replaced by sequential numbers that follow the shuffled order. Answers, checking and progress are unaffected; `randorder:false` disables it. Code: `buildQuestionairesHTML` (`js/sgml-renderer.js`).
- **`checkertoggle` for `<questionaires>`.** Add the attribute to a `<questionaires>` tag and the group gets a **Checker per question** switch above its progress bar.
  - **Off (default):** exactly the current behavior, one shared **Check Answers** button for the group (still gated by `requiredCompletion`).
  - **On:** every `<question>` in the group gets its own Check button, like a `<question>` outside `<questionaires>`, and the shared button is hidden.
  - Switching never clears anything: typed answers, selected options, ordering and feedback already shown stay as they are, because only a CSS class changes.
  - `<questionaires checkertoggle>` starts off. `<questionaires checkertoggle:on>` (also `true`, `yes`, `1`) starts on. Groups without the attribute are unchanged and show no switch.
  - The progress bar, `requiredCompletion` and **Check All Answers** work in both modes.
  - Code: `buildQuestionairesHTML`, `buildQuestionControls`, `toggleQuestionaireChecker` (`js/sgml-renderer.js`); styles in `style.css`; attribute and value suggestions in `js/editor-language.js`.
- The page title is now "SGML Viewer (Works on offline)" (also the installed app name and the documentation header), with no version number in it. The service-worker cache moved to `v54` so the update reaches installed copies.

## v13.8 changes

- **Loading screen inside the viewer.** While a document loads or re-renders, the viewer (and only the viewer) is covered by a centered *LOADING SGML* screen with a jumping, studying student, a progress bar and a percentage. Code: `js/sgml-loader.js` (`window.SGMLLoader`), staged rendering in `renderSGML()` (`js/sgml-renderer.js`); `renderSGMLSync()` keeps the old one-step behavior. Respects reduced-motion.
  - **No freezing:** the screen animates with `transform`/`opacity` only (compositor thread), and rendering is cut into small steps (`prepareSGMLRenderSteps`, `initializeSGMLTargetSteps`) with a repaint between each, and the screen waits for MathJax. The longest single block of work dropped from ~150 ms to ~70 ms in my test.
- **Color picker has Apply and Cancel.** The picker now previews only; the document changes once, when you press **Apply** (one undo step). **Cancel**, Escape or a tap outside discards the edit. Switching HEX / RGB / HSL no longer rewrites the text, so nothing can be left behind or half replaced. The color is located in the real source before it is replaced, so it also works next to folded blocks.
- **Phones:** the picker is a bottom sheet that sits above the on-screen keyboard, with large fields and buttons. The keyboard is put away when it opens, and the color's line is scrolled above the sheet.
- **Swatches no longer cover text.** When there is no blank cell beside a color, the swatch becomes a thin chip in the gap above the color instead of covering a character.
- **`<sgmlPaste>` inside a tag:** a paste used as an unquoted attribute value (`<notebox title=<sgmlPaste name="t"/>>`) is now kept as one value, so multi-word text is no longer cut at the first space.

## v13.7 changes

- **Color decorators and color picker in the editor.** Every color in the source gets a small swatch beside it: `#rgb`, `#rgba`, `#rrggbb`, `#rrggbbaa`, `rgb()`, `rgba()`, `hsl()`, `hsla()`, `hwb()`, `lab()`, `lch()`, `oklab()`, `oklch()`, `color()`, and CSS color names after a color-like key (`col`, `bg`, `color`, `fill`, `stroke`, `accent`, `background`, ...). Press a swatch to open a floating picker with a saturation/brightness area, hue and opacity sliders, a HEX / RGB / HSL switch with editable fields, a button that restores the original color, and an eyedropper where the browser supports one.
  - The color is rewritten in the notation you used (`#fff` stays short when it can, `rgba(1,2,3,.5)` keeps its comma style, `rgb(0 0 0 / 50%)` keeps its slash syntax). Nothing changes until you actually move a control.
  - A whole picker session is one undo step.
  - The text and caret never move: swatches are drawn in a separate layer above the textarea and sit in a blank character next to the color when there is one. Only visible lines get swatches, so long documents stay fast. Anchors such as `href="#abc"`, `url(#id)` and entities such as `&#123;` are not treated as colors.
  - Code: new file `js/color-picker.js` (`window.SGMLColor`: `scan`, `parse`, `formatColor`, `openPicker`); the swatch layer and the edit/undo glue are in `js/editor.js` (search for "Color decorators").

## v13.6 changes

- **`sgmlCopy` is raw text, `sgmlHolder` is the only exception.** Everything stored inside `<sgmlCopy>` stays raw, and `<sgmlHolder>` is now found *everywhere* inside it. Before, holders inside `<terminalCode>`, `<terminalOutput>` (their attributes and bodies), `<outCode>`, `<js>`, backtick literals and `~~~` fences were treated as plain text and were never replaced by `<sgmlPaste>`. For example `target=<sgmlHolder id="jsID">"js"</sgmlHolder>` is now replaced by `jsID="js1"`, so one stored code runner can be pasted many times with its own `target`, `connect` and code.
- Holders may be self-closing, may contain other holders, and keep their content (quotes included) as the default when a paste gives no value.
- **Sample document:** new *Learn Quick Programming* lesson (values, literals, expressions, variables) built on a reusable `Code` copy, a *Holders in terminals* example, and a bookmark on every section the lesson explains.
- Code: `js/sgml-extensions.js` (`findRawHolders`, `substituteSGMLHolders`); the helpers are also exposed on `window.SGMLExtensions`.

## v13.5 changes

- **`outCode` produces no whitespace.** The `<outCode>` tag is removed together with the spaces, tabs and line breaks around it, and its script source is trimmed. A `terminalOutput` that holds only an `outCode` starts completely empty, so the first `terminalPrint` lands on the first line. Add `\\n` inside the script when you want a line break.
- **Tags inside tags.** An element may sit inside an opening tag, for example `<tag attr=<sgmlHolder id="a">fallback</sgmlHolder>>` or `<tag <tag1></tag1>>`. The `>` of the inner tag no longer ends the outer one. This works in `sgmlCopy` / `sgmlHolder` / `sgmlPaste`, in editor coloring, in folding and in suggestions. An opening tag that is never closed with `>` but is followed by its own closing tag (`<tag <tag1></tag1></tag>`) is ended at that closing tag. New file `js/sgml-tagscan.js` holds this rule in one place.
- **Suggestions rebuilt.** The editor now knows which tag you are inside (nested tags included) and which elements are still open.
  - After `</` it offers the elements that are actually open, innermost first, and completes the `>`.
  - Attributes already written in the tag are not offered again.
  - `<sgmlPaste name="` suggests the `sgmlCopy` names in the document; once a name is given, the holder ids of that copy are suggested as attributes (`id="..."`).
  - `<terminalOutput connect="` suggests the `target` names of the `terminalCode` blocks in the document.
  - An apostrophe or quote in ordinary prose no longer switches suggestions off.
  - New snippets: `sgmlPaste` and `sgmlHolder`.
- **Terminal selection.** Terminal lines now behave as one block of text. Ctrl/Cmd+A inside a terminal selects every line of that terminal, and copying a selection (keyboard, the selection menu, or Select all) joins the rows with line breaks and leaves out line numbers, fold buttons and the placeholder used for empty lines.

## v13.4 changes

- **v4 graph upgrade:** `crt` chains (`crt 0 0 to 4 6 to 8 2 close`), `reverseArrow`, `label "x" lineFollow [above|below|on]`, slider variables `[a:0,10,5]` with `[a]` expressions, `anim [easing] [loop|pingpong|once] [3s]`, and `arrowDesign`.
- **`nodots`:** hides the end dots of a `crt`, for drawing clean shapes and grids.
- **Text variables:** `"${a} steps"` in any quoted label shows the live slider value; `${b-a}` and `${a:1}` (decimals) work too. `${}` also works without quotes and in coordinates (`crt ${a} 0 to ${b} 0`).
- **vectorSGML (`js/vector-sgml.js`):** new reusable drawing language (`dc dr dl dtxt de da di`, each ending with `ed`) with `parse`, `toSVG`, `drawCanvas`. Graph arrows use it; presets are triangle, stealth, open, diamond, dot, bar.

- **Smart label placement:** `showPoint`, `label`, `start` and `end` labels now pick a spot that does not cover lines, circles, curves, dots or other labels. On a horizontal line the end labels sit above it.
- **`crtLabel x y "text"`:** free label at a coordinate with `col`, `bg`, `size`, `bold`, `italic`, `box`, `align` and `dot`.
- **Editor suggestions:** inside `<graph>` the editor suggests commands, options, `showPoint` modes, `align` values and colors as you type.
- **Labels:** `crt` accepts `label "text"` (middle of the line), `start "A"` / `end "B"` (ends), and `showPoint` (prints the (x, y) of the ends, or `showPoint start` / `showPoint end`). `pt` and `circ` accept `label "text"` and `showPoint`.
- **More line options:** `showLength`, `showSlope` and `arrow`. Circles add `showRadius` and `fill`; functions accept `label "text"`.
- **Interactive graphs:** tap or click a point, line, circle or curve to highlight it and see its details (coordinates, length, slope, midpoint, radius, circumference, area, or y at x). `interactive="false"` turns it off.

## v13.3 changes

- **Graphs:** `<graph>` draws a pannable, pinch-zoomable plane from `<linegraph>`, `<fngraph>` and `<scatter>` layers. Commands: `crt x1 y1 to x2 y2 [col #hex] [line broken]`, `pt`, `fn`, `circ`, `txt`, `view`, `grid`, `axes`.
- **Charts:** `<chart type="bar|hbar|line|area|pie|donut">` from `Label value` lines, with optional `series`, `stacked` and per-row `col #hex`.
- **Diagrams:** `<diagram>` with a Venn comparison (`<difference1>`, `<similarities>`, `<difference2>`), `<flow>`, `<cycle>` and `<timeline>`.
- New file `js/sgml-graphs.js`; sample document, documentation, editor suggestions and snippets updated.

## v13.2 changes

- **Bookmark icon:** the bookmark editor (long-press or right-click a tab) has an **Icon** selector to the right of the accent color. Created bookmarks remember their icon.
- **Bookmark placement:** a bookmark created from the selection menu is now anchored *after* the selected text's block instead of above it.
- **Questionnaire progress:** the progress bar sticks to the top of the screen while you scroll through a questionnaire and now shows a percentage (`3 / 10 · 30%`).
- **Keyboard-safe focus:** focusing a typable field in the document centers it in the visible area above the virtual keyboard, then scrolls back to where you were when focus leaves (unless you scrolled manually).
- **Settings:** new toolbar button opening a modal with **Cancel** and **Apply**. It currently holds **SGML file name** (the document name, also used by Download SGML).

## Project structure

```text
sgml-main/
├── index.html              # App markup and script loading order
├── Documentation/
│   └── index.html          # Standalone SGML documentation (cached offline)
├── style.css               # App and editor styles
├── sw.js                   # Automatic updates, resource cache, offline fallback
├── manifest.json
├── marked.js
├── tex-chtml.js
└── js/
    ├── app-state.js        # Storage, notifications, PWA/install behavior
    ├── app.js              # Startup and URL command processing
    ├── default-document.js # Sample and local library initialization
    ├── document-library.js # Import/export, document operations, editor controls
    ├── file-converter.js   # DOCX/PDF-to-HTML import pipeline
    ├── settings.js         # Settings modal (SGML file name)
    ├── focus-center.js     # Centers focused inputs above the mobile keyboard
    ├── sgml-icons.js       # Built-in inline SVG icon registry and icon renderer
    ├── sgml-bookmarks.js   # <bookmark/> side tabs, sgmlBookmarks storage, custom selection menu
    ├── sgml-extensions.js  # procedure/step, sgmlCopy/sgmlPaste/sgmlHolder, terminalCode/terminalOutput
    ├── sgml-graphs.js      # graph (pan/pinch), chart, diagram
    ├── sgml-tagscan.js     # Nested-aware tag scanner shared by the editor and extensions
    ├── editor-language.js  # SGML syntax and suggestion configuration
    ├── editor.js           # Native textarea editor and completion engine
    └── sgml-renderer.js    # SGML parsing and rendering
```

See [CONVERSION-LIBRARIES.md](CONVERSION-LIBRARIES.md) for the pinned DOCX/PDF conversion dependencies and their licenses.

## SGML code editor

Open **Edit Code** to use the mobile-friendly code editor. It fills nearly all available viewport height below the top toolbar. The source is edited in a real textarea, so text selection, long-press handles, copy/paste, and the native Android selection toolbar work as expected. A syntax-color overlay, line numbers, auto-pairing, indentation, find/replace, go-to-line, and SGML-aware suggestions remain available. Attribute completions cover all attributes enabled for each tag, use case-insensitive matching, and insert boolean flags without an equals sign. Questionnaire completions show the expected syntax and insert the full snippet when selected. While the editor is open, browser Back is trapped so an accidental press will not navigate away; use **Close Editor** to exit. Open **Documentation** in the top bar to view the bundled guide in a modal, or open it in a new tab. The documentation page includes a live search across its sections, examples, attributes, and tables. **Find**, **Replace**, **Go to line**, and **Suggest** buttons are available for touch devices, and **Ctrl+Space** works on keyboards.

The editor engine is separate from the language definition. Add or adjust tags, attributes, tag-specific attributes, value suggestions, context-aware parameter completions, completion rules, void tags, and reusable snippets in `js/editor-language.js`. Questionnaire parameter suggestions and values are configuration-driven too, so extending the profile usually does not require replacing the editor engine. The editor reads this configuration at startup; adding a language item usually means editing the language profile rather than replacing the editor engine.

The editor recognizes native HTML, SVG, and MathML tag names even when they are not part of the SGML completion list. Hyphenated custom-element names are recognized as HTML custom elements as well.

## Inline SVG icons

The bundled `js/sgml-icons.js` registry provides inline icons without external
fonts, image requests, or network dependencies. Icons use self-closing SGML
syntax: `<icowarning/>`, `<icosuccess/>`, `<icoinfo/>`, `<icoidea/>`, and
`<icobook/>`. The registry also includes navigation, files, devices, finance,
status, media, and common interface icons.

Icon options are written as `name:value` parameters. `scale:[1.5]` multiplies
the default 24-pixel size, `scale:[32px]` sets a square size, and
`scale:[32,48]` sets explicit width and height. Supported style parameters
include `color`, `fill`, `strokeWidth`, `border`, `opacity`, and `rotate`.
The optional border accepts a width and color in either order, such as
`border:"2px #f59e0b"` or `border:"#f59e0b 2px"`; a single width or color is
also accepted, while `border:none` disables it. For example:

```sgml
<icowarning scale:[1.4] color:"#d97706" border:"2px #f59e0b"/>
<icobook scale:[24,32] color:"#2563eb" strokeWidth:1.8/>
```

The icon registry is included in the service-worker app shell, so its icons
and editor completions are available after the app has been cached for offline
use. To add an icon, add its SVG body to `js/sgml-icons.js`; it is registered
with default styles and an editor completion automatically.

## Questionnaire answer whitespace matching

`Choices`, `Fillin`, and written or ordering `Enumeration` questions accept
`ignoreWhitespace:true` in the answer-properties section. When enabled, answer
checking removes all whitespace characters (including spaces, tabs, and line
breaks) before comparing text. For example, `NewYork` matches `New York`. The
default is `ignoreWhitespace:false`, which preserves the existing comparison
behavior. The existing `case` option still controls whether letter case matters:

```sgml
<Fillin:(Enter the city name)[]{New York|case:false|ignoreWhitespace:true}>
```

## Dictionary links

Use `<dictDef>...</dictDef>` to mark a definition and `<dictWord>...</dictWord>`
to mark a word that should link to it. The first matching definition is used,
and the link scrolls to that definition even when it appears later in the source.
Matching uses rendered visible text, not the original Markdown or SGML source,
and is case-insensitive by default. Markdown headings, emphasis, and inline SGML
therefore match by what they display. Bare boolean flags on `dictDef` include
`caseSensitive`, `ignoreWhitespace`, `ignoreNewline`, `ignoreSpace`, `ignoreSGML`,
and `allowFirsttextMatching`. `ignoreWhitespace` keeps its existing behavior and
ignores all whitespace. `ignoreSGML` normalizes from rendered text, so `HELL`,
`**HELL**`, `## HELL`, and `<span>HELL</span>` compare as `HELL`.
`allowFirsttextMatching` also compares the first source line of a `dictWord`
after rendering it; use `ignoreSGML` when that line contains Markdown or SGML.
Tap a linked word to highlight its definition. Tap the same word again or tap
elsewhere to clear the highlight.

```sgml
<dictWord>
## Apple

Apple Falls
</dictWord>
<dictDef ignoreSGML allowFirsttextMatching>Apple</dictDef>

<dictWord><span>HELL</span></dictWord>
<dictDef ignoreSGML>**HELL**</dictDef>
```

## Grouped questionnaires

`<questionaires>` groups multiple `<question>` elements under one progress bar
and one shared **Check Answers** button. The default `requiredCompletion`
threshold is every question in the group. A numeric value sets a smaller
minimum, while `requiredCompletion:false` removes the minimum. Add `checkertoggle` to show a
switch that gives every question its own Check button (on) or returns to the
single shared button (off) without losing any answers; `checkertoggle:on`
starts with the switch on. Each question
uses `type:"Choices"`, `type:"Fillin"`, or `type:"Enumeration"`; its `<q>`
contains the prompt, each `<opt>` defines one list entry, and `<ans>` contains
the accepted answer(s) and optional answer properties.

```sgml
<questionaires requiredCompletion>
  <question type:"Choices">
    <q>What does CPU stand for?</q>
    <opt>Central Processing Unit</opt>
    <opt>Control Program Unit</opt>
    <ans>Central Processing Unit</ans>
  </question>
  <question type:"Fillin" caseSensitive>
    <q>What language is this viewer written in?</q>
    <ans>JavaScript</ans>
  </question>
</questionaires>
```

### Option explanations

Wrap text in `|...|` at the end of an option to attach an explanation to it. When
the reader checks their answer, the explanation for the option they **selected**
appears as small gray text at the bottom of the question box, whether that option
was right or wrong. Options without one show nothing. It works in `<opt>` and in
the compact `[A, B, C]` option list of `<Choices:...>`:

```sgml
<question type:"Choices">
  <q>What does CPU stand for?</q>
  <opt>Central Processing Unit |The CPU is the **central** chip that runs instructions.|</opt>
  <opt>Control Program Unit |Not a real term.|</opt>
  <ans>Central Processing Unit</ans>
</question>

<Choices:(Capital of France?)[Paris |It is the capital, and the seat of government.|, Lyon, Rome]{[idx:0]}>
```

Both the option and its explanation render SGML/Markdown (badges, `<st>`, bold,
icons). The `|...|` part is never part of the answer text, so `<ans>` and
`{...}` still match the plain option text. Commas inside an explanation are safe
in the compact list. To show a literal pipe, wrap it in backticks (`` `|` ``) or
escape it as `\|`; a single unpaired `|` is left as ordinary text. Avoid
unbalanced `]` inside a compact explanation unless it is in backticks.

For ordering enumerations, add `mode:"order"` to the `<question>` tag and
provide the displayed items as repeated `<opt>` elements.

## Executable JavaScript blocks

`<js>...</js>` treats everything between the tags as JavaScript source only: the code body is evaluated in a fresh IIFE and is never sent to Markdown or SGML parsing. Only the value returned by the IIFE replaces the block, and that returned value then enters the normal document pipeline once. Returning HTML/SGML/Markdown lets you generate rendered content; without an explicit `return`, the block inserts nothing. A `null` or `undefined` return also inserts nothing.

For later, event-driven updates, use `renderSGMLInto(target, source)`. It runs the same SGML pipeline but replaces only the contents of the selected target element; the rest of the rendered document stays untouched. Use `{append:true}` as a third argument to append instead. Existing question IDs and shared component state are preserved across fragment renders. Prefer a block target such as `<div id="dynamic-question"></div>` when rendering block components.

Example:

```sgml
<div id="dynamic-question"></div>
<js>
  window.renew = function(){
    const number = Math.floor(Math.random() * 10);
    renderSGMLInto('#dynamic-question',
      `<Choices:(Solve this ${number})[Option A, Option B, Option C, Option D]{[idx:0]}>`
    );
  };
  return '<button type="button" onclick="window.renew()">New question</button>';
</js>
```

This is not a security sandbox. Code runs with the viewer page's browser privileges and can access the document and browser APIs. Only render documents containing JavaScript from trusted sources.

## URL commands

Commands are processed once, then `load` / `gdrive` / `new` are removed from the address bar when successfully processed so a refresh does not create another document.

### Create a blank SGML document

`https://YOUR-VIEWER-URL/?new`

Or name it:

`https://YOUR-VIEWER-URL/?new=Week%207%20Reviewer`

This creates a new local document and opens the editor.

### Import a text, DOCX, or PDF file

Upload File accepts `.sgml`, `.txt`, `.md`, `.docx`, and `.pdf` files. DOCX is converted to safe HTML with Mammoth.js; explicitly underlined Word text is preserved as HTML `<u>` elements. The imported DOCX wrapper is removed before top-level Markdown/SGML parsing and restored afterward so Markdown headings, emphasis, lists, and inline SGML icons in the document are rendered by the same pipeline as hand-written SGML. Styled Word paragraphs retain their style classes while allowing Markdown inside the paragraph. PDF.js extracts selectable PDF text and converts it to HTML organized by page.

PDF conversion does not include OCR. A scanned PDF made only of images will report that it has no extractable text. Complex PDF layouts may be approximated rather than reproduced exactly.

### Import a file from a URL

`https://YOUR-VIEWER-URL/?load=https%3A%2F%2Fexample.com%2Fguide.sgml`

The `load` parameter accepts SGML/text URLs as well as `.docx` and `.pdf` URLs. Binary DOCX/PDF data is fetched as bytes, converted to HTML, and only then stored in the local document library. `?Queries=URL`, `?queries=URL`, and `?query=URL` are aliases for `?load=URL`. The target must be accessible to the browser; another domain must allow cross-origin fetches (CORS). Loading a source again reopens its converted copy rather than duplicating it.

Mammoth.js and PDF.js are cached automatically while online. Open the viewer online once before relying on offline conversion for the first time; uploaded/fetched documents are converted in the browser and are not sent to a conversion server.

### Import a Google Drive file

Use `gdrive` to import a publicly shared Google Drive file through the configured CORS proxy. You can paste either the file ID or a Google Drive file URL.

Using the file ID:

`https://YOUR-VIEWER-URL/?gdrive=1FFtvJbfy5851dpgpibNXRBelzLDGt2iQ`

Using a Google Drive URL:

`https://YOUR-VIEWER-URL/?gdrive=https://drive.google.com/file/d/1FFtvJbfy5851dpgpibNXRBelzLDGt2iQ/view?usp=drivesdk`

The viewer extracts the file ID and fetches the file through `https://proxy.cors.dev/https://drive.google.com/uc?export=download&id=FILE_ID`. The file must be shared as **Anyone with the link — Viewer**. Google Drive and the proxy must return the actual file bytes. Public DOCX and PDF downloads are converted before rendering; private files, confirmation pages, or proxy errors cannot be imported.

Imported content is saved in the local SGML library as a separate document. Loading the same source again reopens its imported copy rather than creating a duplicate.

### Open a saved local document

`https://YOUR-VIEWER-URL/?load=local:DOCUMENT_ID`

Use a saved document ID or its exact title after `local:`. For example, `?load=local:Week%207%20Reviewer`. A plain `?load` without a value is invalid; use the **Load SGML** library button to choose a saved document interactively.

## No-save mode and embedding

### `?noSave`

Add `noSave` (or `noSave=true`) to any viewer URL and nothing is written to
browser storage: no library entries, no "current document" pointers, no editor
fold state, no bookmarks. `?load=`, `?query=`, `?Queries=`, `?gdrive=` and `?new=`
still load or create their document, but it lives in memory for that visit only.
Saved copies of imported URLs are not reused (the file is fetched fresh), and the
command is left in the address bar so a refresh loads it again. Previously saved
documents can still be opened read-only with `?load=local:ID`.

`noSave=false`, or leaving the flag out, keeps the normal saving behavior.

`https://YOUR-VIEWER-URL/?noSave=true&load=https%3A%2F%2Fexample.com%2Fguide.sgml`

### `?embed` and the `/embed` page

`?embed` hides the toolbar, source editor, current-name label and install prompt,
leaving only the rendered document. Embed mode defaults to `noSave`; add
`&noSave=false` to allow saving.

`/embed/` is a full-page iframe around the viewer for dropping into other sites.
Its query string is forwarded to the viewer exactly as written, with `embed=1`
added, so every URL command works the same way:

```html
<iframe src="https://YOUR-VIEWER-URL/embed/?query=https%3A%2F%2Fexample.com%2Fguide.sgml"
        style="width:100%;height:80vh;border:0"></iframe>
```

## Status notifications

The viewer displays a toast notification while it is working and reports the result when the action finishes. Messages cover URL and Google Drive imports, reopening previously imported documents, loading a saved local document, uploading or sharing a file, creating a document, and rendering SGML. Errors appear as red notifications; tap **×** to dismiss a notification manually.

## Notes

- Documents are stored in this browser's local storage. They do not automatically sync between devices.
- Query commands are intended for the viewer page URL. For `load`, encode a full URL so characters such as `&` do not become viewer query parameters.
- For `gdrive`, pasting the file ID is the most reliable option. If you paste a full Google Drive URL containing additional query parameters, URL-encode it when building the viewer link if needed.


## New inline syntax

- `<badge col:"#1d4ed8" bg:"#dbeafe">Label</badge>` creates an inline colored badge.
- `<x col:"#c62828">Text</x>` draws a hand-marked pencil X over the text, scaled to its content box.
- `<arrow target:"topic" head:"arrow" dir:"0" col:"#2563eb" />` marks a connector point; matching targets are linked with curved, sketch-like strokes. Each point controls its own `head` (`arrow`, `dot`, or omitted) and optional compass-style `dir` (0° up, 90° right, 180° down, 270° left). The direction offsets the endpoint away from its text and controls the line's approach/departure, so a left-facing arrow is approached from the right; when the connected point is on the wrong side, the curve detours around the arrow.
- `<ref>` links render their contents inline, preserving their own whitespace without adding paragraph wrappers.

## Styled text display modes

`<st bg:"#fff3cd" display:"inline-block">...</st>` keeps a styled phrase in the text flow as one connected background box. `display:"block"` starts a full-width block. Quoted style values can contain spaces.


### JavaScript editing, syntax coloring, and suggestions

Code inside `<js>...</js>` is highlighted with JavaScript-aware colors. Its suggestions include local variables, functions, classes, arrow-function parameters, JavaScript keywords and globals, and common built-in members such as array `.join()`, `.map()`, and `.filter()`. Suggestions adapt to recognizable value types and browser objects. SGML outside `<js>` blocks continues using the normal SGML highlighter and completion rules.


## Study-notebook components

The notebook elements below are additive. Existing compact `<flashcard(...) [...] {answers:[...]}>` decks continue to work.

### XML-style flashcards

```sgml
<flashcards title="Computer Basics" shuffle="true">
  <card>
    <front>What does CPU mean?</front>
    <back>Central Processing Unit</back>
  </card>
  <card>
    <front>What does RAM mean?</front>
    <back>Random Access Memory</back>
  </card>
</flashcards>
```

The deck uses the existing flashcard interaction and scoring controls. Markdown and embedded SGML, including inline icons, are supported on both sides.

### Notebook layouts

```sgml
<notebox type="definition" title="Algorithm">
  A finite sequence of clear steps for solving a problem.
</notebox>

<checklist title="Chapter review">
  <item checked="true">Read the chapter</item>
  <item>Review the definitions</item>
</checklist>

<glossary title="Key terms">
  <term name="Variable">A named place used to store a value.</term>
</glossary>

<quickreview title="Exam review">
  <fact label="FORMULA">E = mc^2</fact>
  <fact label="KEYWORD">Energy and mass</fact>
</quickreview>

<cornell title="Cell Structure">
  <cue>What does the nucleus do?</cue>
  <notes>The nucleus stores the cell's genetic material.</notes>
  <summary>The nucleus helps control cell activities.</summary>
</cornell>
```

`notebox` includes 126 built-in types, grouped below. General and learning: `note`, `important`, `reminder`, `learn`, `definition`, `key`, `idea`, `insight`, `concept`, `overview`, `summary`, `takeaway`, `objective`, `goal`, `fact`, `example`, `counterexample`, `analogy`, `comparison`, `distinction`, `background`, `context`, `detail`, `explanation`, `clarification`. Discussion and study: `question`, `answer`, `discussion`, `reflection`, `think`, `remember`, `memorize`, `review`, `revision`, `practice`, `exercise`, `quiz`, `exam`, `tip`, `trick`, `shortcut`. Academic and technical: `formula`, `equation`, `theorem`, `principle`, `rule`, `law`, `method`, `process`, `steps`, `procedure`, `instruction`, `guide`, `reference`, `source`, `citation`, `quote`, `evidence`, `research`, `statistic`, `data`, `observation`, `experiment`, `result`, `conclusion`, `hypothesis`, `assumption`. Planning and status: `prerequisite`, `dependency`, `requirement`, `limitation`, `exception`, `success`, `completed`, `progress`, `todo`, `task`, `action`, `priority`, `deadline`, `schedule`, `event`, `resource`, `follow-up`, `pending`, `blocked`, `optional`, `required`. Caution and troubleshooting: `warning`, `caution`, `danger`, `error`, `mistake`, `misconception`, `pitfall`, `debug`, `common-mistake`, `safety`, `privacy`. Development and analysis: `link`, `code`, `syntax`, `command`, `output`, `input`, `case-study`, `scenario`, `pros`, `cons`, `advantage`, `disadvantage`, `alternative`, `decision`, `recommendation`, `challenge`, `open-question`, `personal-note`, `pro-tip`, `quick-fact`, `important-date`, `new`, `updated`, `deprecated`, `preview`, `draft`, `final`. Use `<notebox type="important">` for an important point, `<notebox type="reminder">` for a reminder, or `<notebox type="learn">` for a learning point. Unknown type names also work as custom labels (for example, `type="field-note"`); their default appearance is neutral. The optional `title`, `accent`, `bg`, and `icon` attributes override the type defaults; `accent` changes the accent color, and `icon` accepts either a built-in icon name or inline SVG markup. NoteBox icons have subtle CSS animations (including eye movement and blinking where applicable); the animations automatically stop when the device requests reduced motion. Existing `color` and `col` accent aliases remain supported. Empty or omitted attributes keep the selected type defaults. SVG icons are sanitized to a safe subset of SVG elements and attributes. Checklist items are interactive in the rendered page. Glossary entries and quick-review cards support Markdown and embedded components. Cornell notes use cue, notes, and summary regions that stack on narrow screens.


## Procedures, copy/paste, and terminals

Implemented in `js/sgml-extensions.js`. Full reference: **Documentation**, section 8b.

- `<procedure type="tutorial|wizard|solution" title="..." accent="#hex">` with `<step title="...">` children. The type is shown as an icon in the header. Tutorial is a guide to read: collapsible steps, a progress bar that follows your scroll position, an Outline jump list and Collapse/Expand all (`collapsed="true"` starts it folded). Wizard shows one step at a time with a progress bar, a scrollable Steps list instead of one button per step (so 100+ steps stay compact), and Back/Next/Finish docked under the step. Solution reveals steps one by one with its Show controls docked under the steps. Use the checklist component for tick-off tasks.
- `<sgmlCopy name="x">...</sgmlCopy>` stores SGML and renders nothing; everything inside is skipped, including `<js>`. `<sgmlPaste name="x"/>` renders the stored SGML normally (a pasted `<js>` runs). Copies are collected before pastes, so a paste may come first; the first copy with a name wins; circular pastes show an error. A `<sgmlHolder id="x">default</sgmlHolder>` inside a copy is replaced by the matching `x="value"` attribute on each paste. Holders can be repeated and each paste instance gets its own values. A holder may also be used as an attribute value inside a tag, such as `<tag attr=<sgmlHolder id="a">x</sgmlHolder>>`.
- `<terminalCode title accent style folding runnable target maxHeight editable suggestion>` and `<terminalOutput title accent style connect addCode allowInput maxHeight>` show terminal-style text with Copy buttons and scrollable bodies. `editable` makes the displayed source editable while retaining the same syntax coloring, live folding, gutter, and terminal layout as a read-only code block; changes are temporary and do not modify the SGML source. `suggestion` accepts a JSON array of `{ "text": "...", "subtitle": "...", "insert": "..." }` items (or one `text|subtitle|insert` item per line). The suggestion text is displayed as the title, subtitle as its explanation, and insert as the source placed into the editor. Type to filter, press Ctrl+Space to show all, use the arrow keys to select, and Enter/Tab to insert. `$0` marks the caret position inside inserted source. Both terminal tags preserve spaces, tabs, blank lines, and line breaks exactly. `outCode` is removed without adding spacing of its own. Set `runnable` on code and give it a `target`; set the same value on the output's `connect`. Run hides the source and reveals connected output; Stop cancels workers, hides output and restores the source. Put executable JavaScript inside `<outCode>` within any terminal output. It runs whenever that output is created or shown again: unconnected outputs execute immediately, while connected outputs execute each time Run reveals them. Each output's scripts run as separate asynchronous IIFEs in a dedicated Web Worker and receive `terminalPrint(value)` (appends without a newline) and `getCode` (the raw connected source string, or an empty string when unconnected). Use `\n` in a printed string for a line break. `addCode` includes the connected source at the beginning of the displayed output. Add `allowInput` to an output to enable `await terminalInput("Prompt: ")`; it displays an editable terminal line, focuses its caret, and resolves to the submitted text when Enter is pressed. The entered line is echoed in the output. `maxHeight` accepts CSS max-height values (a plain number means pixels) and caps either terminal body; both bodies scroll in both directions. The editor output snippet suggests `maxHeight="240px"`, but that is not a forced default. In the editor, `<outCode>` reuses the JavaScript highlighting, folding, and autocomplete behavior of `<js>`, with `terminalPrint`, `terminalInput`, and `getCode` included as terminal-specific completions. Do not run code you do not trust. Existing `style="#hex word word /regex/flags; #hex ..."` highlighting (leftmost match wins) and `folding="start: regex; end: regex; collapsed: all"` behavior are unchanged: brackets are paired by type and nesting, strings/comments/regex literals are ignored unless `ignore: none;` is set, and `collapsed` can use `all`, line numbers/ranges, or a regex.
- Attribute values end at the next matching quote, with no backslash escapes. Use `\x22` / `\x27` for quotes inside a regex.

Order of processing: copy/paste, then terminal extraction, then `<js>` expansion, then copy/paste and terminals again for anything a `<js>` block returned, then the normal ICB/SGML/Markdown pipeline.


## Bookmarks

`<bookmark title="" subtitle="" icon="" type="" accent="#hex" side="right" userdefined/>` is self-closing.

- Renders as a fixed tab peeking in from the screen edge (`side="left"` or `"right"`, default right). Press it to open `[Icon][title / subtitle][X]`; press the card to scroll to where the tag sits. Open cards can be dragged anywhere; the latest dragged is on top, and a closed bookmark docks to the nearest edge (position saved for saved bookmarks only).
- `icon` is an icon name or inline `<svg>` (default: Bookmark). `type` reuses the notebox types: it supplies the default icon, accent and title.
- `userdefined` adds the X button. Bookmarks created from the selection menu are saved in `localStorage` as `sgmlBookmarks` and are removed from it by X. Bookmarks written in the SGML source are never stored or recorded as removed: X only hides them until the next render.

Releasing the pointer after selecting text shows a native-style toolbar above the selection (Copy, Select all, divider, Bookmark); it hides when you reselect. New bookmarks get a random accent from a palette. Right-click or long-press a bookmark to edit title, subtitle and accent; the X (on the bookmark's edge side) asks for confirmation. Dragged bookmarks snap to the nearest edge on release.

`<question type="choices|fillin|enumeration">` also works outside `<questionaires>`, with its own Check button, like `<Choices:()[]{}>`.
