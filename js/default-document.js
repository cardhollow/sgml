		const defaultSGML=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" role="img" aria-labelledby="title desc">
  <title>SGML Viewer</title>
  <desc>SGML Viewer application icon</desc>
  <rect x="24" y="24" width="464" height="464" rx="96" fill="#ffffff"/>
  <rect x="40" y="40" width="432" height="432" rx="82" fill="none" stroke="#111111" stroke-width="20"/>
  <path d="M186 150 92 256l94 106" fill="none" stroke="#111111" stroke-width="34" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="m326 150 94 106-94 106" fill="none" stroke="#111111" stroke-width="34" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="M278 122 234 390" fill="none" stroke="#111111" stroke-width="28" stroke-linecap="round"/>
</svg>

# Study Guide: SGML — Study Guide Markup Language

SGML is a Markdown-based markup language designed for study guides, formatted notes, and interactive quizzes.

---

## Getting Started

### Automatic Resource Caching

When the network is available, the viewer requests the newest app resources and refreshes its local cache. If a request fails or the device has no connection, it automatically falls back to the last successfully cached version.

<st col:#00aa00>Tip:</st> Open the viewer once while connected so the app files can be cached for the first offline visit.
---
<ref id:"topic">Go to End</ref>

### Load a File

To start studying, choose **Upload File** and select an \`.sgml\`, \`.txt\`, \`.md\`, \`.docx\`, or \`.pdf\` file. Text/SGML files are read as text. DOCX files are converted to HTML, while PDFs are converted to HTML from selectable text, then displayed through the existing SGML renderer. Scanned PDFs without extractable text need OCR before import.

<st bg:#fff3cd col:#8a6d3b>Example:</st>

<st col:#0066ff>my_study_guide.sgml</st>

---

### URL Commands

You can create or load documents from the viewer URL:

- \`?new\` creates a blank SGML document and opens the editor.
- \`?new=Week%207%20Reviewer\` creates a blank document named \`Week 7 Reviewer\`.
- \`?load=https%3A%2F%2Fexample.com%2Fguide.sgml\` imports SGML from a URL. The same parameter also accepts \`.docx\` and \`.pdf\` URLs, which are fetched and converted before rendering. Other domains must allow browser CORS access.
- \`?Queries=https%3A%2F%2Fexample.com%2Flecture.pdf\` is an alias for \`?load=\`. The lowercase \`?queries=\` and \`?query=\` aliases also work.
- \`?load=local:Week%207%20Reviewer\` opens a saved local document by its title.
- \`?gdrive=1FFtvJbfy5851dpgpibNXRBelzLDGt2iQ\` imports a publicly shared Google Drive file through the CORS proxy. Public DOCX/PDF downloads are converted before rendering.

The Google Drive file must be shared as **Anyone with the link — Viewer**. The viewer removes the processed \`load\`, \`Queries\`, \`queries\`, \`query\`, \`gdrive\`, or \`new\` command from the address bar, so a normal refresh will not create duplicate documents.

---
### Start Studying

Once an SGML file is loaded, read through the sections and answer the interactive questions.

Interactive elements can include:

<Choices:(What happens when the network is unavailable?)[The viewer uses cached resources, The editor deletes the current file, Questions become disabled, The document is uploaded automatically]{[idx:0]}>
<Fillin:(What file extension is commonly used for an SGML study guide?)[]{sgml,.sgml}>

---

## More Interactive Elements

### Connect

Match items from the first column with their partners in the second column.

<connect:(Match each element with its symbol)[[Hydrogen,Oxygen,Carbon][H,O,C]]{answers:[[idx:0][idx:0]],[[idx:1][idx:1]],[[idx:2][idx:2]]|shuffle:true}>

### Flashcards

Flashcards have no correct-answer validation. Reveal each card, study the answer, then mark yourself Correct, Wrong, or Skip.

<flashcard(Science Review)[[What is H2O?][What gas do plants use in photosynthesis?][What is the center of an atom called?]]{answers:[Water,Carbon dioxide,Nucleus]|shuffle:true}>

### Structured Flashcards (XML-style)

The XML-style deck is an additional way to write flashcards. The earlier compact syntax remains available.

<flashcards title="Programming Basics" shuffle="false">
  <card>
    <front>What does **CPU** stand for?</front>
    <back>Central Processing Unit <icocpu/></back>
  </card>
  <card>
    <front>What is RAM?</front>
    <back>Random Access Memory.</back>
  </card>
</flashcards>

### Notebook Components

<notebox type="important" title="Important">
  SGML can combine study notes, Markdown, and interactive questions in one document.
</notebox>

<notebox type="reminder" title="Reminder">
  Render the document to check how your note boxes and other components appear.
</notebox>

<notebox type="learn" title="Learning point">
  A markup type controls the note box's label, icon, accent color, and background.
</notebox>

<notebox type="definition" title="Algorithm">
  A finite sequence of clear steps for solving a problem.
</notebox>

<quickreview title="Quick Revision">
  <fact label="KEYWORD">Algorithm</fact>
  <fact label="FORMULA">E = mc^2</fact>
  <fact label="REMEMBER">Understand before memorizing.</fact>
</quickreview>

<checklist title="Study Checklist">
  <item checked="true">Read the topic</item>
  <item>Review the key terms</item>
  <item>Practice the examples</item>
</checklist>

<glossary title="Programming Terms">
  <term name="Variable">A named place used to store a value.</term>
  <term name="Algorithm">A sequence of steps used to solve a problem.</term>
</glossary>

<cornell title="Cornell Notes Example">
  <cue>What is a variable?</cue>
  <notes>A variable is a named storage location used by a program.</notes>
  <summary>Variables hold values that a program can read or update.</summary>
</cornell>

### Bookmarks

<bookmark title="Bookmarks" subtitle="Notebook Components" type="learn" userdefined/>

A self-closing bookmark tab sits at the edge of the screen. Press the peeking arrow to open it, press the card to jump here, and drag the open card anywhere and it snaps to the nearest edge on release. The most recently dragged one stays on top.

<bookmark title="Study Plan" subtitle="Left side, custom accent" icon="star" accent="#c62828" side="left" userdefined/>

Select text and release to get Copy, Select all and Bookmark. New bookmarks get a random accent color and are saved in this browser. Right-click (or long-press) a bookmark to edit its title, subtitle and accent; X asks before removing.

### Standalone Question

<question type="choices"><q>A question tag outside a questionnaire has its own Check button.</q><opt>True</opt><opt>False</opt><ans>True</ans></question>

### Spoiler

The \`<spoiler>...</spoiler>\` element places a plain overlay directly over its rendered content. It behaves as an inline element like \`<st>\` or ordinary text, so it does not insert paragraph breaks or generated newlines around the content. The overlay automatically follows the rendered width and height of the content. Clicking the overlay reveals the content.

Inline example: This sentence contains <spoiler>hidden text</spoiler> and continues normally after it.

Formatted example: <spoiler><st col:#ff0000>Hidden red text</st></spoiler> stays in the same text flow.

The spoiler itself does not contain visible "Tap to reveal" text; the dark overlay is the only cover.

---

### Procedures

\`<procedure>\` turns \`<step>\` elements into a guided walkthrough. Set \`type\` to \`tutorial\` (a guide to read, with collapsible steps), \`wizard\` (one step at a time), or \`solution\` (steps revealed one by one). The type is shown as an icon in the header. Long procedures stay compact: the tutorial and wizard have a step outline, and the Back/Next and Show controls sit under the steps. Text placed before the first step is shown as an introduction, and each step can contain any SGML.

<procedure type="tutorial" title="Study a chapter">
Read the steps in order. Tap a step title to fold it, or use Outline to jump to any step.
<step title="Preview">Skim the headings, summary, and review questions.</step>
<step title="Read actively">Read one section at a time and mark the <st bg:#fff3cd>key terms</st>.</step>
<step title="Test yourself">Close the notes and answer the practice questions from memory.</step>
</procedure>

<procedure type="wizard" title="Make a flashcard deck">
<step title="Pick a topic">Choose one small topic so the deck stays focused.</step>
<step title="Write the cards">Put a question on the front and a short answer on the back.</step>
<step title="Review">Go through the deck and move the cards you missed to the top.</step>
</procedure>

<procedure type="solution" title="Solve 3x + 4 = 19">
Reveal one step at a time and try each step yourself before you open it.
<step title="Subtract 4">3x = 15</step>
<step title="Divide by 3">x = 5</step>
<step title="Check">3(5) + 4 = 19 ✓</step>
</procedure>

### Copy and Paste SGML

\`<sgmlCopy name="...">\` stores SGML and renders nothing, so everything inside it is skipped, including \`<js>\` blocks. \`<sgmlPaste name="..."/>\` renders the stored SGML normally, as if you had typed it there. You can paste the same copy many times, and a paste may come before its copy.

<sgmlCopy name="tip-box">
<notebox type="tip" title="Stored tip">This box was stored once and is pasted wherever it is needed.</notebox>
</sgmlCopy>

<sgmlCopy name="dice">
<js>
  return '<p><strong>Pasted JavaScript rolled:</strong> ' + (1 + Math.floor(Math.random() * 6)) + '</p>';
</js>
</sgmlCopy>

<sgmlPaste name="tip-box"/>

<sgmlPaste name="dice"/>

<sgmlPaste name="dice"/>

<sgmlCopy name="example">
Hello <sgmlHolder id="txth">text here</sgmlHolder>. <sgmlHolder id="tail">default tail</sgmlHolder>
</sgmlCopy>

<sgmlPaste name="example" txth="sgmlhere" tail="first paste"/>

<sgmlPaste name="example" txth="another value" tail="second paste"/>

A holder can also be an attribute value inside a tag; the inner tag does not end the outer one.

<sgmlCopy name="link">
<a href=<sgmlHolder id="url">#</sgmlHolder>><sgmlHolder id="label">Link</sgmlHolder></a>
</sgmlCopy>

<sgmlPaste name="link" url="https://example.com" label="Example site"/>

Everything inside \`<sgmlCopy>\` is **raw text**. The only tag it looks for is \`<sgmlHolder>\`, and it finds holders everywhere: in text, in attribute values, and inside \`<terminalCode>\`, \`<terminalOutput>\` and \`<outCode>\`. A whole runnable terminal can therefore be stored once and pasted again and again, each paste with its own \`target\` and code.

<bookmark title="Holders in terminals" subtitle="Reusable code runner" icon="repeat" accent="#0f766e" userdefined/>

<sgmlCopy name="mini-runner">
<terminalCode runnable target=<sgmlHolder id="rid">"mini"</sgmlHolder> title="Mini runner" accent="#22c55e" style="#60a5fa const let; #c084fc /\\b\\d+\\b/"><sgmlHolder id="body">const n = 1;</sgmlHolder>
</terminalCode>
<terminalOutput connect=<sgmlHolder id="rid">"mini"</sgmlHolder> title="Result" accent="#94a3b8" style="#22c55e OK">
<outCode>
  terminalPrint("OK, source length: " + getCode.length);
</outCode>
</terminalOutput>
</sgmlCopy>

<sgmlPaste name="mini-runner" rid="mini-a" body="const n = 1;"/>

<sgmlPaste name="mini-runner" rid="mini-b" body="const n = 100;"/>


### Dictionary Matching

A word can contain Markdown or SGML. Tap a linked word to highlight its definition; tap the same word again or tap this sentence elsewhere to clear the highlight.

<dictWord>
## Apple

Apple Falls
</dictWord>

<dictDef ignoreSGML allowFirsttextMatching>Apple</dictDef> — matches the first rendered line, even though the whole word block contains more text.

<dictWord><span>HELL</span></dictWord> and <dictDef ignoreSGML>**HELL**</dictDef> — visible text is matched, not the source formatting.

<dictDef ignoreWhitespace>New York</dictDef> also matches <dictWord>NewYork</dictWord>.

### Terminal Blocks

terminalCode and terminalOutput show terminal-style text with a **Copy** button. Ctrl/Cmd+A inside a terminal selects all of its lines. Add runnable and a target to a code block, then use the same value in an output's connect. Run switches from source to the connected output; Stop switches back. Every terminalOutput runs its outCode whenever that output appears (outCode adds no whitespace of its own; put \\n inside terminalPrint for a line break), even when it has no connect attribute; connected outputs run each time Run reveals them. Each script runs in an isolated worker and receives terminalPrint("text"), getCode, and (when allowInput is set) await terminalInput("Prompt: "), which returns the text submitted with Enter. maxHeight caps the scrollable terminal body; a plain number means pixels. Existing accent, style, and folding attributes still work.

<terminalCode title="JavaScript" accent="#22c55e" style="#60a5fa if else function return const let for while new; #f59e0b /\\x22[^\\x22]*\\x22|'[^']*'/; #6b7280 /\\/\\/.*$/m; #c084fc /\\b\\d+(\\.\\d+)?\\b/" folding="start: [\\[{(]; end: [\\]})];">
function grade(scores) {
  // Average the scores and pick a letter
  const total = scores.reduce((sum, s) => sum + s, 0);
  const average = total / scores.length;
  if (average >= 90) {
    return "A";
  } else if (average >= 80) {
    return "B";
  }
  return "C";
}

console.log(grade([92, 88, 95]));
</terminalCode>

<terminalOutput title="Console" accent="#f97316" style="#22c55e PASS; #ef4444 FAIL; #94a3b8 /^\\$ .*$/m">
$ node grade.js
A
PASS 3 of 3 checks
FAIL 0 checks
</terminalOutput>

This output is not connected to any code block. Its script runs automatically when the output appears.

<terminalOutput title="Standalone output" accent="#0ea5e9" style="#22c55e Automatic">
<outCode>
  terminalPrint("Automatic output: no terminalCode connection needed.\\n");
  terminalPrint("This script runs whenever this output is rendered again.");
</outCode>
</terminalOutput>

<terminalCode title="Editable JavaScript" editable accent="#22c55e" style="#60a5fa function const return; #f59e0b /Hello/; #6b7280 /greet/" folding="start: [\\[{(]; end: [\\]})];" suggestion='[
  {"text":"log","subtitle":"Write a message to the console","insert":"console.log($0)"},
  {"text":"warn","subtitle":"Show a warning in the console","insert":"console.warn($0)"},
  {"text":"error","subtitle":"Show an error in the console","insert":"console.error($0)"}
]'>
function greet(name) {
  const greeting = "Hello, " + name;
  console.log(greeting);
  return greeting;
}

greet("SGML");
</terminalCode>

<terminalCode title="Whitespace preserved">
    first    line

	second	line  
</terminalCode>

<terminalOutput title="Whitespace preserved">
    leading spaces
	indented with a tab

trailing spaces    
</terminalOutput>

Here is a runnable terminal. Press **Run** to hide the source and reveal its connected output. Press **Stop** to return to the source.

<terminalCode title="Runnable JavaScript" accent="#22c55e" runnable target="sample-run" style="#60a5fa const let for of; #f59e0b /\\x22[^\\x22]*\\x22/; #c084fc /\\b\\d+\\b/">
const values = [4, 8, 12];
const total = values.reduce((sum, value) => sum + value, 0);
</terminalCode>

<terminalOutput title="Interactive output" accent="#f97316" connect="sample-run" addCode allowInput maxHeight="240px" style="#22c55e Total; #60a5fa Source">
This output is connected to the runnable code above.
<outCode>
  terminalPrint("Source length: " + getCode.length + " characters\\n");
  const values = [4, 8, 12];
  const total = values.reduce((sum, value) => sum + value, 0);
  terminalPrint("Values: " + values.join(", ") + "\\n");
  terminalPrint("Total: " + total + "\\n");
  const name = await terminalInput("Your name: ");
  terminalPrint("Hello, " + name + "\\n");
</outCode>
</terminalOutput>

Here is the source of the examples above. It is shown inside a terminal block, so the tags display as plain text.

<terminalCode title="SGML source" accent="#a78bfa" style="#a78bfa /<\\/?[A-Za-z]+/; #60a5fa /[A-Za-z]+(?==)/; #f59e0b /\\x22[^\\x22]*\\x22/">
<procedure type="wizard" title="Title">
  <step title="First">Content</step>
</procedure>

<sgmlCopy name="box">Stored SGML</sgmlCopy>
<sgmlPaste name="box"/>

<terminalOutput title="Output" accent="#94a3b8" style="#22c55e OK">
OK
</terminalOutput>
</terminalCode>

---

## Learn Quick Programming

<bookmark title="Learn Quick Programming" subtitle="Start here" icon="book-open" accent="#2563eb" userdefined/>

<sgmlCopy name="Code">
<terminalCode runnable editable target=<sgmlHolder id="jsID">"js"</sgmlHolder> title="JavaScript" accent="#22c55e" style="#60a5fa if else function return const let; #f59e0b /\\x22[^\\x22]*\\x22/; #6b7280 /\\/\\/.*$/m; #c084fc /\\b\\d+(\\.\\d+)?\\b/" folding="start: [\\[{(]; end: [\\]})];"><sgmlHolder id="jsCode"></sgmlHolder>
</terminalCode>
<terminalOutput connect=<sgmlHolder id="jsID">"js"</sgmlHolder> title="Output" accent="#94a3b8" maxHeight="240px" style="#22c55e OK; #ef4444 ERROR">
<outCode>
  eval(\`\${getCode}\`.replaceAll(
  /\\bconsole\\.(?:log|warn|error|info|debug)\\s*(?=\\()/g,
  "terminalPrint"
));
</outCode>
</terminalOutput>
</sgmlCopy>

<notebox type="quick-fact">
Ask your "self" when you write code.

What do I want?
What do I need?
What should it do?

Asking yourself helps you solve complex problems by breaking it part by part, we will be using this method while writing a code later on.
</notebox>

Programming is a <st bg:#ffff00 col:#111111>process of writing code to instruct a computer.</st>

### Value

<bookmark title="Value" subtitle="Data types" icon="note" accent="#b45309" userdefined/>

A value is data or information that is manipulated by a program. Values have data types. The most common are:

- **String:** just raw text quoted with \`"text here"\` or \`'text here'\`.
- **Boolean:** tells us if it is \`true\` or \`false\`.
- **Number:** self-explanatory.

### Literals vs Expressions

<bookmark title="Literals" subtitle="What you write is what you get" icon="idea" accent="#7c3aed" userdefined/>

A literal is exactly what the word says: what you wrote is what you get.

- \`5\` is the number 5.
- \`"THIS IS A TEXT"\` is a text.
- \`true\` is a boolean that says true.

<bookmark title="Expressions" subtitle="Evaluate to one value" icon="zap" accent="#c62828" userdefined/>

An expression is a value that needs to be **evaluated** to get a single value. For example, \`8\` is a literal, while \`5 + 3\` is also an 8 written as an expression. We evaluated it and got 8. Another one: evaluating \`"Hello" + "World"\` gives us \`"HelloWorld"\`.

<sgmlPaste name="Code" jsID="js-expr" jsCode='console.log(5 + 3);'/>

<sgmlPaste name="Code" jsID="js-text" jsCode='console.log("Hello" + "World");'/>

That is an expression: any value that needs to be evaluated to get a single value. So <encircle col:#c62828>EXPRESSION IS STILL A VALUE.</encircle>

### Variable

<bookmark title="Variable" subtitle="Store and change a value" icon="repeat" accent="#15803d" userdefined/>

A value is good, but on its own we cannot change it. Take \`18\`: we decide it is an age, but we have no way to store it and change it later. So we need a place to keep it, and that is a variable. Example in JavaScript:

<sgmlPaste name="Code" jsID="js1" jsCode="let age = 18;
age = 19;
age = 20;"/>

Now we are able to change \`age\` freely from 18 to 19 or 20. Press **Run** on the next one to see the current value.

<sgmlPaste name="Code" jsID="js2" jsCode="let age = 18;
age = 19;
age = 20;
console.log(age);"/>

What we did was all literal, right? \`18\`, \`19\` and \`20\` are literals. A variable can also take an expression, which is evaluated first and then stored:

<sgmlPaste name="Code" jsID="js3" jsCode="let age = 18;
age = age + 1;
console.log(age);"/>

<question type="choices"><q>In <code>age = 5 + 3;</code>, what is stored in <code>age</code>?</q><opt>5 + 3</opt><opt>8</opt><opt>"age"</opt><ans>8</ans></question>

---

## Graphs, Charts and Diagrams

### Graph (drag to pan, pinch or double-tap to zoom)

\`<graph>\` draws a pannable, pinch-zoomable plane. Put one or more layers inside it: \`<linegraph>\`, \`<fngraph>\` and \`<scatter>\` accept the same commands, so mix them freely. Colors are hex values, \`line broken\` makes a dashed line, and \`//\` starts a comment. Use the + / − / fit buttons, or hold Ctrl and scroll on a computer. **Tap or click** a point, line, circle or curve to highlight it and see its coordinates, length, slope, or radius.

| Command | Meaning |
|---|---|
| \`crt x1 y1 to x2 y2 [options]\` | Line segment. Options: \`col #hex\`, \`line broken\`, \`w 4\`, \`label "text"\` (at the middle), \`start "A"\` / \`end "B"\` (names at the ends), \`showPoint\` (prints the (x, y) of both ends; add \`start\` or \`end\` for one), \`showLength\`, \`showSlope\`, \`arrow\` |
| \`pt x y [label "text"] [showPoint] [col #hex]\` | Point; \`showPoint\` adds its (x, y) |
| \`fn sin(x) [col #hex] [line broken] [label "text"]\` | Function of x (\`^\`, sin, cos, tan, sqrt, abs, log, exp, pi, e...) |
| \`circ x y r [col #hex] [label "text"] [showPoint] [showRadius] [fill]\` | Circle |
| \`crtLabel x y "text" [options]\` | Free label at a coordinate. Options: \`col #hex\`, \`bg #hex\`, \`size 16\`, \`bold\`, \`italic\`, \`box\`, \`align left\|center\|right\`, \`dot\` (marks the point, text sits above it). Labels from \`showPoint\`, \`label\`, \`start\` and \`end\` move out of the way of lines, circles, curves and each other |
| \`crt x1 y1 to x2 y2 to x3 y3 ... [close]\` | Chain: keep adding \`to x y\` for a connected path; \`close\` joins the last point back to the first. \`arrow\` goes on the last end, \`reverseArrow\` on the first end (use both for a double arrow). \`showLength\` of a chain is the total |
| \`label "text" lineFollow [above\|below\|on]\` | Turns the label to run along the line. \`above\` is the default, \`on\` sits on the line with a halo behind it |
| \`[a:0,10,5]\` | Slider variable: \`[name:min,max,default]\` (default is optional). Use it in place of any number, then write \`[a]\` or \`[a*2+1]\` elsewhere. In \`fn\` just use the name |
| \`"... \${a} ..."\` | In any quoted text (\`label\`, \`start\`, \`end\`, \`crtLabel\`, \`pt\`, \`circ\`, \`fn\`), \`\${name}\` shows a slider's live value. It also works without quotes (\`label \${a} steps\`) and in place of any number (\`crt \${a} 0 to \${b} 0\`, same as \`[a]\`). Expressions work too: \`\${b-a}\`, and \`\${x:1}\` rounds to 1 decimal |
| \`anim [ease] [loop\|pingpong\|once] [2s]\` | Animates the sliders used in that command. Easings: linear, ease, ease-in, ease-out, ease-in-out, bounce, spring |
| \`arrowDesign preset\` or \`arrowDesign "vectorSGML"\` | Arrow head shape. Presets: triangle, stealth, open, diamond, dot, bar. Alone on a line it applies to every arrow; after \`crt\` only to that one |
| \`txt x y text\` | Plain text label |
| \`view x1 y1 to x2 y2\` | Starting window |
| \`grid off\` / \`axes off\` | Hide the grid or axes |

<graph title="Line graph" height="340">
<linegraph>
crt 0 10 to 10 20 col #ff9500 line broken label "HERE LABEL" showPoint
crt 0 10 to 12 12 line broken col #e03131 showLength
crt 1 1 to 2 3 line broken start "A" end "B"
crt 12 12 to 45 12 col #1c7ed6 arrow showSlope
crt 2 3 to 3 1
</linegraph>
</graph>

<graph title="Functions" height="320">
<fngraph>
fn sin(x) * 3 col #2f6df6
fn x^2 / 10 - 4 col #e8590c line broken
fn 1 / x col #2f9e44
view -10 -6 to 10 6
</fngraph>
</graph>

<graph title="Scatter" height="300">
<scatter>
pt 1 2 label "A" showPoint
pt 3 4 label "B" col #e8590c showPoint
pt 5 3 label "C" col #2f9e44
pt 7 7 label "D" col #9c36b5
</scatter>
</graph>

### Chains, arrows, sliders and animation

<graph title="Chain with a double arrow" height="320">
<linegraph>
crt 0 0 to 4 6 to 8 2 to 12 7 col #2f6df6 label "path" lineFollow showLength arrow reverseArrow
crt 0 -3 to 12 -3 to 12 -6 to 0 -6 close col #2f9e44 line broken label "closed" lineFollow on
</linegraph>
</graph>

<graph title="Custom arrow heads" height="300">
<linegraph>
arrowDesign "dl 0 0 -10 -5 -7 0 -10 5 current cl fl current ed dc -13 0 2 current ed"
crt 0 4 to 10 4 col #e8590c arrow reverseArrow label "my design" lineFollow
crt 0 2 to 10 2 col #2f6df6 arrow arrowDesign open
crt 0 0 to 10 0 col #9c36b5 arrow arrowDesign diamond
crt 0 -2 to 10 -2 col #2f9e44 arrow arrowDesign bar
</linegraph>
</graph>

**vectorSGML** is SGML's small drawing language (also called DrawCode). Arrow heads use it today, and it can render to SVG or canvas wherever SGML needs vector art later. Every instruction ends with \`ed\`. In an arrow the tip is at 0 0, the arrow points toward +x, 10 units is the head size, and the color \`current\` follows the line color.

| Instruction | Draws |
|---|---|
| \`dc x y r lineColor [fl color] ed\` | Circle |
| \`dr x1 y1 x2 y2 lineColor [fl color] ed\` | Rectangle |
| \`dl x1 y1 x2 y2 ... lineColor [fl color] [cl] ed\` | Line, path or polygon (\`cl\` closes it) |
| \`de x y rx ry lineColor [fl color] ed\` | Ellipse |
| \`da x y r startDeg endDeg lineColor ed\` | Arc (0 is right, angles run clockwise) |
| \`dtxt x y size color text ed\` | Text, spaces allowed |
| \`di x y w h source ed\` | Image |

<graph title="Sliders" height="320">
<linegraph>
crt 0 0 to [a:1,10,6] [b:-4,8,3] col #2f6df6 showLength showSlope label "drag a and b" lineFollow
circ [a] [b] 1.5 col #e8590c fill
crtLabel [a] [b+2.5] "moves too" box
view -2 -6 to 12 10
</linegraph>
</graph>

<graph title="Variables in text" height="260">
<linegraph>
crt [a:0,30,10] 0 to [b:0,30,30] 0 col #e8590c line broken arrow showPoint label "\${a} steps"
crtLabel \${a} 4 "from \${a} to \${b}: \${b-a} long" box
crt \${a} -3 to \${b} -3 col #9c36b5 label length \${b-a} lineFollow
view -3 -6 to 33 8
</linegraph>
</graph>

<graph title="Animation" height="320">
<fngraph>
fn [amp:0.5,4,2]*sin(x) col #2f6df6 anim ease-in-out 3s
fn [amp]*cos(x) col #e8590c line broken
</fngraph>
<linegraph>
crt -10 0 to [t:-10,10,0] 0 col #9c36b5 arrow anim bounce 4s pingpong
view -10 -6 to 10 6
</linegraph>
</graph>

### Charts

\`<chart type="...">\` draws SVG charts from \`Label value\` lines. Types: \`bar\`, \`hbar\`, \`line\`, \`area\`, \`pie\`, \`donut\`. Add \`col #hex\` to one row to color it, or start a \`series Name col #hex\` line to group several series. \`stacked\` stacks bars, and \`colorful\` gives each bar of a single series its own color.

<chart type="bar" title="Books read">
Jan 4
Feb 7 col #e8590c
Mar 5
Apr 9
</chart>

<chart type="line" title="Study hours">
series Maths col #2f6df6
Mon 2
Tue 3
Wed 1
Thu 4
series Science col #e8590c
Mon 1
Tue 2
Wed 3
Thu 2
</chart>

<chart type="donut" title="Time budget">
Study 40
Sleep 30
Free time 20
Chores 10
</chart>

### Diagrams

\`<diagram>\` holds a Venn comparison (\`<difference1>\`, \`<similarities>\`, \`<difference2>\`), a \`<flow>\` (\`A -> B -> C\`), a \`<cycle>\` or a \`<timeline>\` (\`2020 | Event\`). Start list items with \`-\` or put one per line. Sections can be combined in one diagram.

<diagram title="Mitosis vs meiosis">
<difference1 title="Mitosis">
- One division
- 2 identical cells
- Body growth
</difference1>
<similarities title="Both">
- DNA copied first
- Cell division
</similarities>
<difference2 title="Meiosis" col="#2f9e44">
- Two divisions
- 4 unique cells
- Makes gametes
</difference2>
</diagram>

<diagram>
<flow title="Water cycle">
Evaporation -> Condensation -> Precipitation -> Collection
</flow>
<timeline>
1859 | Darwin publishes On the Origin of Species
1953 | DNA double helix described
2003 | Human genome sequenced
</timeline>
</diagram>

---

## Edit the Code

SGML is text-based, so the study guide can be edited directly.

Change the text, formatting, questions, and answers in the SGML source.

### Example

Original:

<st col:#ff0000>This is red text.</st>

Edited:

<st col:#00aa00>This is now green text.</st>

The SGML viewer reads the edited source and renders the result as a study guide.

---

## SGML Formatting

### Plain Text

Plain text can be written normally.

This is ordinary SGML text.

### Colored Text

Use the \`<st>\` element to format text.

<st col:#ff0000>Red Text</st>

<st col:#12ABEF bg:#f0f8ff>Blue Text with Background</st>

### Circled text

<encircle col:#c62828>Remember this important term</encircle>

### Nested Formatting

Formatting can be placed inside other formatting elements.

<st col:#ff0000>
Red outer
<st col:#00aa00>Green inner</st>
Back to red.
</st>

---

## Interactive Questions

### Multiple Choice

Use \`<Choices:...>\` to create a multiple-choice question.

<Choices:(What is <st col:#ff0000>2 + 2</st>?)[<st bg:#e0f2fe>4</st>, 3, 5, 6]{[idx:0]}>

The first part is the question.

The square brackets contain the available choices.

The final section contains the answer.

In this example:

<st col:#00aa00>[idx:0]</st>

means that the first choice is correct.

Another example:

<Choices:(Which city is the capital of France?)[Berlin, Madrid, Paris, Rome]{Paris}>

---

### Commas Inside Choices

A comma normally separates choices.

When a choice contains a comma, wrap that entire value in backticks.

Example:

<Choices:(Which city contains a comma in its name?)[Manila, \`Washington, D.C.\`, Cebu]{[idx:1]}>

The backticks tell the parser that the comma inside the wrapped value is part of the text and is not a choice separator.

This works for answers as well:

<Fillin:(Enter the full city name)[]{\`Washington, D.C.\`}>

The rendered answer is:

<st col:#0066ff>Washington, D.C.</st>

---

### Escaping

SGML supports backslash escaping for structural characters.

<st col:#0066ff>&#92;,</st>

means a literal comma.

<st col:#0066ff>&#92;|</st>

means a literal pipe.

<st col:#0066ff>&#92;&#96;</st>

means a literal backtick.

<st col:#0066ff>&#92;&#92;</st>

means a literal backslash.

Other structural characters can also be escaped when necessary.

Backslash escaping is processed before separators and backtick wrapping.

---

### Fill-in-the-Blank

Use \`<Fillin:...>\` when the learner must enter an answer.

<Fillin:(What is the capital of France?)[]{Paris}>

Multiple accepted answers can be separated by commas.

<Fillin:(What is 2 + 2?)[]{4,Four}>

Whitespace can be ignored during answer checking by adding \`ignoreWhitespace:true\`:

<Fillin:(Enter the city name without worrying about spaces)[]{New York|case:false|ignoreWhitespace:true}>

Both \`NewYork\` and \`New York\` are accepted.

Both \`4\` and \`Four\` are accepted.

A value containing a comma can be wrapped:

<Fillin:(What exact phrase is shown?)[]{\`Hello, world\`}>

Only one answer is defined here because the comma is inside the backtick-wrapped value.

---

### Enumeration

Use \`<Enumeration:...>\` for questions involving a collection of answers.

<Enumeration:(Name 3 Primary Colors)[]{Red,Green,Blue|count:3|case:false|inorder:false}>

The options after the answer separator can define additional rules.

\`count:3\`

Requires three answers.

\`case:false\`

Makes the answer comparison case-insensitive.

\`inorder:false\`

Does not require the answers to be entered in a particular order.

---

### Ordered Enumeration

Enumeration can also require a specific order.

<Enumeration:(Arrange these numbers in ascending order)[3, 1, 4, 2]{1,2,3,4|type:order}>

Here:

\`type:order\`

means that the sequence must be entered in the specified order.

---

# Information Panels

The \`<info>\` element creates a small underlined and gray ⓘ indicator.

Clicking the indicator opens a contextual information panel.

### Basic Information

<info>
	<p>This is additional information hidden behind the ⓘ indicator.</p>
</info>

### Information With Title

<info title:"Photosynthesis">
	<h3>Photosynthesis</h3>
	<p>Photosynthesis is the process plants use to convert light energy into chemical energy.</p>
</info>

### Colored Information Panel

<info title:"Important Note" bg:#fff3cd col:#7a5b00>
	<h3>Important</h3>
	<p>The background and text colors of the information panel can be customized.</p>
	<st col:#b45309>This is SGML formatted text inside the panel.</st>
</info>

### Information Can Contain SGML

<info title:"Interactive Information" bg:#eef6ff col:#174a73>
	<h3>Extra Information</h3>
	<p>Information panels can contain normal HTML and SGML rendering.</p>

	<st col:#2563eb>Blue formatted text.</st>

	<Choices:(Which element creates this information panel?)[\`<info>\`, \`<line>\`, \`<root>\`, \`<bh>\`]{[idx:0]}>
</info>

---

# Tree Graph

The \`<root>\` and \`<bh>\` elements are used to create expandable tree structures.

The root contains the main concept.

Each \`<bh>\` creates a separate branch.

### Example Tree

<root>
	<h3>Photosynthesis</h3>
	<p>The process plants use to convert light energy into chemical energy.</p>

	<info title:"Photosynthesis Definition" bg:#eef6ff col:#174a73>
		<p>Photosynthesis transforms light energy into chemical energy stored in organic molecules.</p>
	</info>

	<bh>
		<h3>Light-dependent Reactions</h3>
		<p>These reactions use sunlight to produce ATP and NADPH.</p>

		<bh>
			<h3>Chlorophyll</h3>
			<p>A green pigment that absorbs light energy for photosynthesis.</p>

			<info>
				<p>Chlorophyll is especially important because it absorbs light used during photosynthesis.</p>
			</info>
		</bh>

		<bh>
			<h3>ATP Production</h3>
			<p>Light energy contributes to the production of ATP.</p>
		</bh>
	</bh>

	<bh>
		<h3>Calvin Cycle</h3>
		<p>A series of reactions that uses ATP and NADPH to produce sugars.</p>

		<bh>
			<h3>Carbon Fixation</h3>
			<p>Carbon dioxide is incorporated into an organic molecule.</p>
		</bh>

		<bh>
			<h3>Sugar Production</h3>
			<p>The cycle contributes to the production of glucose and other sugars.</p>
		</bh>
	</bh>
</root>

The tree starts with the root visible.

Click the root to reveal its branches.

Click a branch to reveal its own children.

Branches can contain HTML, Markdown-rendered content, \`<st>\`, \`<info>\`, and other supported SGML content.

---

# Line Node

The \`<line>\` element creates an expandable vertical sequence.

Each \`<node>\` has a \`title:\` that becomes the visible node.

### Example Line

<line>
	<node title:"Origin">
		<h3>The Beginning</h3>
		<p>The concept was first introduced as an early idea.</p>

		<info title:"Origin Details">
			<p>Additional information about the beginning of the process is shown here.</p>
		</info>
	</node>

	<node title:"Development">
		<h3>Development</h3>
		<p>During development, new techniques and ideas were introduced.</p>

		<ul>
			<li>New methods were introduced.</li>
			<li>Existing systems were improved.</li>
		</ul>

		<st col:#2563eb>Development expanded the original concept.</st>
	</node>

	<node title:"Expansion">
		<h3>Expansion</h3>
		<p>The system became more widely used and additional features were created.</p>

		<info title:"Expansion Information" bg:#f0fdf4 col:#166534>
			<p>The expansion stage introduced additional capabilities.</p>
		</info>
	</node>

	<node title:"Modern Era">
		<h3>Modern Era</h3>
		<p>The modern version contains the concepts and technologies developed throughout the timeline.</p>
	</node>
</line>

The first node is displayed initially.

Click the current node to reveal the next node.

Click an earlier visible node to collapse everything after that node.

---

# How SGML Works

SGML works by storing the study guide as plain text.

The viewer reads the SGML source and processes its markup.

---
~~~Bar Graph
<svg width="100%" height="300" viewBox="0 0 600 300" xmlns="http://www.w3.org/2000/svg">
	<style>
		.bar{fill:#4f8cff}
		.bar:hover{fill:#2563eb}
		.label{font-family:Arial,sans-serif;font-size:14px;fill:#222}
		.value{font-family:Arial,sans-serif;font-size:13px;fill:#555}
		.axis{stroke:#333;stroke-width:2}
	</style>

	<line x1="60" y1="20" x2="60" y2="250" class="axis"/>
	<line x1="60" y1="250" x2="570" y2="250" class="axis"/>

	<rect x="90" y="170" width="60" height="80" class="bar"/>
	<rect x="190" y="110" width="60" height="140" class="bar"/>
	<rect x="290" y="70" width="60" height="180" class="bar"/>
	<rect x="390" y="130" width="60" height="120" class="bar"/>
	<rect x="490" y="40" width="60" height="210" class="bar"/>

	<text x="120" y="160" text-anchor="middle" class="value">40</text>
	<text x="220" y="100" text-anchor="middle" class="value">70</text>
	<text x="320" y="60" text-anchor="middle" class="value">90</text>
	<text x="420" y="120" text-anchor="middle" class="value">60</text>
	<text x="520" y="30" text-anchor="middle" class="value">105</text>

	<text x="120" y="275" text-anchor="middle" class="label">Monday</text>
	<text x="220" y="275" text-anchor="middle" class="label">Tuesday</text>
	<text x="320" y="275" text-anchor="middle" class="label">Wednesday</text>
	<text x="420" y="275" text-anchor="middle" class="label">Thursday</text>
	<text x="520" y="275" text-anchor="middle" class="label">Friday</text>
</svg>
~~~
---
~~~Interactive SVG
<svg width="100%" height="220" viewBox="0 0 500 220" xmlns="http://www.w3.org/2000/svg">
	<rect x="0" y="0" width="500" height="220" fill="#fff"/>
	<rect id="box" x="170" y="60" width="160" height="80" rx="10" fill="#4f8cff"/>
	<text x="250" y="105" text-anchor="middle" font-family="Arial" font-size="18" fill="#fff">Click the button</text>
</svg>

<button onclick="document.getElementById('box').style.fill='#22c55e';document.getElementById('message').textContent='The SVG was changed!'">Change SVG</button>
<p id="message">Nothing happened yet.</p>
~~~
---
## 1. SGML Source

The original document is text.

Example:

<Choices:(What is 2 + 2?)[4,3,5,6]{[idx:0]}>

---

## 2. Parser

The SGML parser searches the document for recognized structures.

For example:

\`<st ...>\`

is recognized as a formatting element.

\`<Choices:...>\`

is recognized as a multiple-choice question.

\`<Fillin:...>\`

is recognized as a fill-in-the-blank question.

\`<Enumeration:...>\`

is recognized as an enumeration question.

\`<info>\`

is recognized as an information panel.

\`<root>\`

is recognized as a tree root.

\`<bh>\`

is recognized as a tree branch.

\`<line>\`

is recognized as a line-node container.

\`<node>\`

is recognized as an individual line node.

When parsing a choice list:

- commas outside backticks separate values
- commas inside backticks are literal
- escaped separators are literal
- escaped backticks do not start or end a wrapped value

---

## 3. Formatting

When the parser encounters formatting attributes such as:

<st col:#ff0000>Red</st>

it interprets:

\`col:#ff0000\`

as the text color.

For example:

<st col:#ff0000>Red</st>

renders as red text.

A background can also be supplied:

<st col:#12ABEF bg:#f0f8ff>Blue Text with Background</st>

---

## 4. Information Panels

The \`<info>\` element is rendered as a small ⓘ indicator.

The information is hidden until the indicator is clicked.

An information panel can have optional attributes:

\`title:\`

controls the panel header.

\`bg:\`

controls the background theme.

\`col:\`

controls the text color.

Example:

<info title:"Example" bg:#eef6ff col:#174a73>
	<p>This is an information panel.</p>
</info>

The contents can still contain HTML and SGML formatting.

---

## 5. Tree Parsing

A tree begins with:

\`<root>\`

Branches are created with:

\`<bh>\`

A branch can contain additional nested \`<bh>\` elements.

Example:

<root>
	<h3>Root</h3>

	<bh>
		<h3>Branch A</h3>

		<bh>
			<h3>Branch A1</h3>
		</bh>
	</bh>

	<bh>
		<h3>Branch B</h3>
	</bh>
</root>

The viewer renders the hierarchy graphically and connects each branch to its parent.

---

## 6. Line Node Parsing

A line begins with:

\`<line>\`

Each node is created with:

\`<node title:"...">\`

Example:

<line>
	<node title:"First">
		<p>The first stage.</p>
	</node>

	<node title:"Second">
		<p>The second stage.</p>
	</node>

	<node title:"Third">
		<p>The third stage.</p>
	</node>
</line>

The nodes are displayed progressively and can be expanded or collapsed.

---

## 7. Question Parsing

An interactive question contains different parts.

Example:

<Choices:(What is 2 + 2?)[4,3,5,6]{[idx:0]}>

The parser can interpret it as:

Question:

\`What is 2 + 2?\`

Choices:

\`4, 3, 5, 6\`

Correct answer:

\`[idx:0]\`

Therefore the viewer knows which answer should be accepted.

A wrapped choice is parsed as one value:

<Choices:(Example)[Apple, \`Washington, D.C.\`, Banana]{[idx:1]}>

The comma inside \`Washington, D.C.\` does not create another choice.

Literal backtick values can also contain SGML-looking text:

<Choices:(Which custom element displays an information indicator?)[\`<info>\`,\`<line>\`,\`<root>\`,\`<bh>\`]{[idx:0]}>

These values are treated as plaintext.

---

## 8. Validation

After the learner submits an answer, the viewer compares it with the answer stored in the SGML.

For example:

<Fillin:(What is 2 + 2?)[]{4,Four, \`<four>\`}>

The viewer can accept:

\`4\`

or:

\`Four\`

depending on the answer rules implemented by the viewer.

---

## 9. Markdown Structure

SGML also uses Markdown-style structure.

A heading such as:

## Formatting

creates a section.

A larger heading such as:

# Study Guide: SGML

creates the main title.

This makes SGML easy to write and edit as ordinary text.

---

## 10. Network-Aware Resource Caching

The viewer checks the network automatically. Online requests load current resources and refresh the local cache. When a request fails, the most recently cached resource is used as a fallback.

Saved SGML documents remain in this browser's local storage and do not require an internet connection to reopen.

<st col:#00aa00>Network available → Load new resources → Refresh cache</st>

<st bg:#e0f2fe>No network → Automatically use cached resources</st>

---

## SGML Structure Summary

An SGML study guide can therefore contain:

<st col:#0066ff>Markdown</st>
for document structure.

<st col:#0066ff>&lt;st&gt;</st>
for formatting.

<st col:#0066ff>&lt;Choices&gt;</st>
for multiple-choice questions.

<st col:#0066ff>&lt;Fillin&gt;</st>
for text answers.

<st col:#0066ff>&lt;Enumeration&gt;</st>
for lists and ordered answers.

<st col:#0066ff>&lt;info&gt;</st>
for contextual information.

<st col:#0066ff>&lt;root&gt; + &lt;bh&gt;</st>
for expandable tree structures.

<st col:#0066ff>&lt;line&gt; + &lt;node&gt;</st>
for expandable line-node sequences.

Together, these components allow one \`.sgml\` file to contain both the learning material and the interactive quiz logic.

---

# Quick Practice

<Choices:(What does \`<st>\` primarily control?)[Text formatting, File downloading, Network connection, Audio playback]{[idx:0]}>

<Choices:(Which SGML element creates a multiple-choice question?)[<Fillin>, <Choices>, <Enumeration>, <st>]{<Choices>}>

<Choices:(Which custom element displays an information indicator?)[\`<info>\`,\`<line>\`,\`<root>\`,\`<bh>\`]{[idx:0]}>

<Choices:(Which element represents a tree branch?)[\`<node>\`, \`<bh>\`, \`<info>\`, \`<line>\`]{[idx:1]}>

<Choices:(Which element creates an expandable line structure?)[\`<root>\`, \`<bh>\`, \`<line>\`, \`<info>\`]{[idx:2]}>

<Fillin:(What markup is used for a fill-in-the-blank question?)[]{Fillin,<Fillin>}>

<Enumeration:(Put these SGML processing stages in order)[Validation, Source, Parser, Formatting]{Source,Parser,Formatting,Validation|type:order}>

<Choices:(Which answer contains a comma?)[Apple, \`Washington, D.C.\`, Banana]{[idx:1]}>

<Fillin:(Enter this exact phrase)[]{\`Hello, world\`}>

---

# Remember

<st col:#ff0000>SGML is text.</st>

<st col:#00aa00>Markdown provides the document structure.</st>

<st col:#0066ff>SGML tags add formatting and interactive behavior.</st>

<st col:#aa00aa>The viewer parses the source and turns it into an interactive study guide.</st>

<st col:#0066ff>Use backticks to wrap a value containing a separator such as a comma.</st>

<st col:#0066ff>Use literal backticks when SGML-looking text should remain plaintext.</st>

<st bg:#e0f2fe>Escaped characters are treated as literal characters instead of structural syntax.</st>

<st bg:#e0f2fe>The viewer automatically refreshes cached resources online and uses the cache when the network is unavailable.</st>

<st bg:#eef6ff col:#174a73><info title:"Custom Elements">Info panels, tree graphs, and line nodes support normal SGML content such as HTML, Markdown-rendered elements, and ST formatting.</info></st>

<ref id:"topic"/>
You can use SAIG to create SGML easily
https://gemini.google.com/gem/1TCc5lmYcFHr5piZ27QsNzA04Mvv49YiO`;

		async function loadDefaultSample(){
			const current=getCurrentDocument();
			if(!current){
				showToast('No current SGML document is available','error',5000);
				return;
			}
			const accepted=await confirmDialog(
				'Loading the sample will replace all code in the current editor and update the current document. This cannot be undone from this prompt. Continue?',
				'Load sample and replace current code?',
				'Replace with sample'
			);
			if(!accepted)return;
			showToast('Loading sample SGML…','loading',0);

			if(current){
				Editor.setValue(defaultSGML);

				current.content=defaultSGML;
				current.title=
					current.title==='Untitled SGML'||current.title==='Upload'
						?'Sample SGML'
						:current.title;

				current.updatedAt=Date.now();

				saveDocuments(
					loadDocuments().map(
						doc=>doc.id===current.id?current:doc
					)
				);

				sgmlStorageSet(
					STORAGE_CURRENT_CONTENT,
					defaultSGML
				);

				updateCurrentName(current);
				renderSGML(defaultSGML);
				showToast('Sample SGML loaded','success');
			}else{
				showToast('No current SGML document is available','error',5000);
			}
		}

		function hasStartupURLCommand(){
			try{
				const params=new URL(location.href).searchParams;
				return['new','load','Queries','queries','query','gdrive'].some(name=>params.has(name));
			}catch(_){return false;}
		}

		function initializeLibrary(){
			if(SGML_FLAGS.noSave){
				// Nothing is restored from storage. A pending ?load / ?new / ?gdrive
				// command supplies the content, so skip the sample to avoid a flash.
				const blank=hasStartupURLCommand();
				const temp={
					id:makeId(),
					title:blank?'Untitled SGML':'Sample SGML',
					content:blank?'':defaultSGML,
					createdAt:Date.now(),
					updatedAt:Date.now()
				};
				saveDocuments([...loadDocuments(),temp]);
				currentDocumentId=temp.id;
				Editor.setValue(temp.content);
				updateCurrentName(temp);
				if(temp.content)renderSGML(temp.content);
				return;
			}
			let docs=loadDocuments();
			const savedId=sgmlStorageGet(
				STORAGE_CURRENT_ID
			);
			const savedContent=sgmlStorageGet(
				STORAGE_CURRENT_CONTENT
			);

			let current=docs.find(
				doc=>doc.id===savedId
			);

			if(!current&&docs.length){
				current=docs.slice().sort(
					(a,b)=>(b.updatedAt||0)-(a.updatedAt||0)
				)[0];
			}

			if(!current){
				current={
					id:makeId(),
					title:'Sample SGML',
					content:
						savedContent!==null
							?savedContent
							:defaultSGML,
					createdAt:Date.now(),
					updatedAt:Date.now()
				};

				docs.push(current);
				saveDocuments(docs);
			}else if(
				savedContent!==null&&
				current.id===savedId
			){
				current.content=savedContent;
				current.updatedAt=Date.now();

				saveDocuments(
					docs.map(
						doc=>doc.id===current.id?current:doc
					)
				);
			}

			currentDocumentId=current.id;

			sgmlStorageSet(
				STORAGE_CURRENT_ID,
				current.id
			);

			sgmlStorageSet(
				STORAGE_CURRENT_CONTENT,
				current.content||''
			);

			Editor.setValue(current.content||'');

			updateCurrentName(current);
			renderSGML(current.content||'');
		}

