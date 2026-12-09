import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";

// This importer reads exactly the TeX of the pinned manuscript. Unknown prose
// commands and environments fail closed; mathematical contents are never
// rewritten beyond expanding the manuscript's own macro definitions.
const sourceDirectory = new URL("../content/sources/selected-research/crowded-execution/", import.meta.url);
const slug = "crowded-execution-under-singular-price-impact";
const outputUrl = new URL(`../content/selected-research/${slug}.json`, import.meta.url);
assert.ok(process.argv.slice(2).every((argument) => argument === "--check"), "Usage: node scripts/import-crowded-execution-research.mjs [--check]");
const checkOnly = process.argv.includes("--check");
async function writeOrCheck(url, content) {
  if (checkOnly) assert.equal((await readFile(url, "utf8")).replace(/\r\n/gu, "\n"), content, `Generated content differs: ${url.pathname}`);
  else await writeFile(url, content);
}
const manifest = JSON.parse(await readFile(new URL("source-manifest.json", sourceDirectory), "utf8"));
const commit = "8b9e04efb8dedea79fc303039628de5a055c78e3";
const manuscriptBlob = "9fa3a4b72e8af37182911771bc82cc393cd2788d";
assert.equal(manifest.commit, commit);
assert.equal(manifest.repository, "LetaoOuyang/RESEARCH-Crowded-Execution-under-Singular-Price-Impact");
const repositoryUrl = `https://github.com/${manifest.repository}`;
const sourceUrl = `${repositoryUrl}/blob/${commit}/paper/paper.pdf`;
const manuscriptUrl = `${repositoryUrl}/blob/${commit}/paper/source/manuscript.tex`;
const sourceReceipts = [];
let manuscript;
for (const entry of manifest.files) {
  const local = entry.path.split("/").at(-1);
  const bytes = await readFile(new URL(local, sourceDirectory));
  const blob = createHash("sha1").update(`blob ${bytes.length}\0`).update(bytes).digest("hex");
  assert.equal(blob, entry.sha, `Frozen Git blob mismatch: ${local}`);
  assert.equal(bytes.length, entry.size, `Frozen file size mismatch: ${local}`);
  sourceReceipts.push({ path: entry.path, local, gitBlob: blob, sha256: createHash("sha256").update(bytes).digest("hex"), bytes: bytes.length });
  if (local === "manuscript.tex") manuscript = bytes.toString("utf8").replace(/\r\n/gu, "\n");
}
assert.equal(sourceReceipts.length, 1);
assert.equal(sourceReceipts[0].gitBlob, manuscriptBlob);
const sourceTitle = manuscript.match(/\{\\Large\\bfseries ([^\\]+)\\par\}/u)?.[1];
assert.equal(sourceTitle, "Crowded Execution under Singular Price Impact");

// A comment runs to the end of its line and, as in TeX, takes the line break
// with it, unless the next line is empty and so ends the paragraph.
function withoutComments(text) { return text.replace(/(?<!\\)%[^\n]*(?:\n(?![ \t]*\n)[ \t]*)?/gu, ""); }
const sourceLines = manuscript.split("\n");
const documentBody = withoutComments(manuscript.split("\\begin{document}")[1].split("\\end{document}")[0]);
const abstract = documentBody.match(/\\section\*\{Abstract\}([\s\S]*?)\\medskip/u)?.[1].trim();
assert.ok(abstract);
const mainStart = documentBody.indexOf("\\section{Introduction}");
const mainEnd = documentBody.indexOf("\\section*{Acknowledgments}");
assert.ok(mainStart > 0 && mainEnd > mainStart);
const main = documentBody.slice(mainStart, mainEnd);
const appendixStart = documentBody.indexOf("\\appendix");
assert.ok(appendixStart > mainEnd);
const appendix = documentBody.slice(appendixStart);
const bibliographySource = documentBody.match(/\\begin\{thebibliography\}\{99\}([\s\S]*?)\\end\{thebibliography\}/u)?.[1];
assert.ok(bibliographySource);
assert.equal((main.match(/\\section\{/gu) ?? []).length, 8, "The main text has eight numbered sections.");

function braced(text, start, open = "{", close = "}") {
  assert.equal(text[start], open, `Expected ${open}: ${text.slice(start, start + 90)}`);
  let depth = 1;
  for (let index = start + 1; index < text.length; index += 1) {
    if (text[index] === "\\") { index += 1; continue; }
    if (text[index] === open) depth += 1;
    if (text[index] === close && --depth === 0) return { value: text.slice(start + 1, index), end: index + 1 };
  }
  throw new Error(`Unclosed ${open}: ${text.slice(start, start + 90)}`);
}

// The manuscript's own macros (\newcommand in its preamble), expanded inside formulas.
const macroDefinitions = new Map([...manuscript.matchAll(/^\\newcommand\{\\([A-Za-z]+)\}\{(.+)\}$/gmu)].map((match) => [match[1], match[2]]));
assert.deepEqual([...macroDefinitions.keys()], ["R", "cM", "cE", "cA", "dd", "xbar", "Lp", "Lf", "ind", "PoA", "supp", "re", "im"]);
// TeX reads a control word to its last letter, so an expansion that opens with
// a letter keeps a space after a control word before it (\theta\Lp is \theta L).
function expandMacros(tex) {
  return tex.replace(/\\([A-Za-z]+)|\\./gu, (command, name, offset) => {
    const value = name === undefined ? undefined : macroDefinitions.get(name);
    if (value === undefined) return command;
    return /\\[A-Za-z]+$/u.test(tex.slice(0, offset)) && /^[A-Za-z]/u.test(value) ? ` ${value}` : value;
  });
}

/* ---------- Numbering: the counters of LaTeX, walked in source order ---------- */

const theoremEnvironments = new Set(["theorem", "proposition", "lemma", "corollary", "assumption", "definition", "remark"]);
const roman = ["i", "ii", "iii", "iv", "v", "vi", "vii", "viii", "ix", "x"];
const labelNumbers = new Map();
const numberedDisplays = [];
const theoremNumbers = [];
const headingNumbers = [];
const figureNumbers = [];
const tableNumbers = [];
{
  const text = `${main}\n${appendix}`;
  let inAppendix = false;
  let section = 0;
  let subsection = 0;
  let theorem = 0;
  let equation = 0;
  let figure = 0;
  let table = 0;
  let current;
  const groups = [];
  const lists = [];
  const sectionName = () => (inAppendix ? String.fromCharCode(64 + section) : String(section));
  const token = /\\(section|subsection|appendix|begin|end|item|setcounter|label|caption|tag)(?![A-Za-z])(\*?)/gu;
  for (let match = token.exec(text); match; match = token.exec(text)) {
    const [, command, star] = match;
    let end = match.index + match[0].length;
    const argument = () => { const item = braced(text, end); end = item.end; return item.value; };
    if (command === "section" && !star) {
      const title = argument();
      section += 1; subsection = 0; theorem = 0; equation = 0;
      current = sectionName();
      headingNumbers.push({ level: 2, number: current, title });
    } else if (command === "subsection") {
      assert.ok(!star, "Unnumbered subsection.");
      const title = argument();
      subsection += 1;
      current = `${sectionName()}.${subsection}`;
      headingNumbers.push({ level: 3, number: current, title });
    } else if (command === "appendix") { inAppendix = true; section = 0; }
    else if (command === "begin") {
      const environment = `${argument()}`;
      groups.push(current);
      if (theoremEnvironments.has(environment)) {
        theorem += 1; current = `${sectionName()}.${theorem}`;
        theoremNumbers.push({ environment, number: current });
      } else if (environment === "equation" || environment === "multline") {
        // A numbered multline appears only in the appendices; it takes one number, as an equation does.
        equation += 1; current = `${sectionName()}.${equation}`;
        numberedDisplays.push({ environment, numbers: [current] });
      } else if (environment === "align") {
        const close = text.indexOf("\\end{align}", end);
        const rows = text.slice(end, close).split(/\\\\/u);
        const numbers = rows.map((row) => {
          if (/\\(?:notag|nonumber)(?![A-Za-z])/u.test(row)) return undefined;
          equation += 1;
          const number = `${sectionName()}.${equation}`;
          for (const label of row.matchAll(/\\label\{([^}]+)\}/gu)) labelNumbers.set(label[1], number);
          return number;
        });
        numberedDisplays.push({ environment, numbers });
        end = close + "\\end{align}".length;
        current = groups.pop();
      } else if (environment === "enumerate") lists.push(0);
    } else if (command === "end") {
      const environment = argument();
      if (environment === "enumerate") lists.pop();
      current = groups.pop();
    } else if (command === "item") {
      assert.ok(lists.length, "Item outside a numbered list.");
      lists[lists.length - 1] += 1;
      current = `(${roman[lists.at(-1) - 1]})`;
    } else if (command === "setcounter") {
      assert.equal(argument(), "enumi");
      lists[lists.length - 1] = Number(argument());
    } else if (command === "caption") {
      const environment = text.slice(0, match.index).match(/\\begin\{(figure|table)\}(?![\s\S]*\\begin\{(?:figure|table)\})/u)?.[1];
      assert.ok(environment, "Caption outside a float.");
      if (environment === "figure") { figure += 1; current = String(figure); figureNumbers.push(current); }
      else { table += 1; current = String(table); tableNumbers.push(current); }
    } else if (command === "label") {
      const key = argument();
      assert.ok(!labelNumbers.has(key), `Duplicate label: ${key}`);
      assert.ok(current, `Label before any counter: ${key}`);
      labelNumbers.set(key, current);
    } else if (command === "tag") throw new Error("Explicit equation tags are not expected in this manuscript.");
    token.lastIndex = end;
  }
  assert.equal(groups.length, 0, "Unbalanced environments.");
}

// Several source labels may name the same target; they share one web anchor.
const aliases = new Map();
for (const match of `${main}\n${appendix}`.matchAll(/(?:\\label\{[^}]+\}\s*)+/gu)) {
  const keys = [...match[0].matchAll(/\\label\{([^}]+)\}/gu)].map((item) => item[1]);
  const anchor = `ce-${keys[0].replace(/[^A-Za-z0-9-]/gu, "-")}`;
  keys.forEach((key) => aliases.set(key, anchor));
}
const labelLines = new Map();
sourceLines.forEach((line, index) => { for (const match of line.matchAll(/\\label\{([^}]+)\}/gu)) labelLines.set(match[1], index + 1); });
const internalLabels = new Set([...main.matchAll(/\\label\{([^}]+)\}/gu)].map((match) => match[1]));
const referenceUses = [];
function target(key) {
  assert.ok(aliases.has(key), `Unknown cross-reference label: ${key}`);
  const href = internalLabels.has(key) ? `#${aliases.get(key)}` : `${manuscriptUrl}#L${labelLines.get(key)}`;
  assert.ok(internalLabels.has(key) || labelLines.has(key), `No source line for ${key}`);
  referenceUses.push({ label: key, href, number: labelNumbers.get(key) });
  return href;
}

/* ---------- The reference list and author–year citations (natbib, APA) ---------- */

const bibliography = new Map();
for (const match of bibliographySource.matchAll(/\\bibitem\[\{(.+?)\}\((.+?)\)(?:\{(.+?)\})?\]\{([^}]+)\}([\s\S]*?)(?=\\bibitem\[|$)/gu)) {
  const [, short, year, long, key, body] = match;
  assert.ok(!bibliography.has(key), `Duplicate bibliography key ${key}`);
  bibliography.set(key, { short, long, year, body: body.trim(), anchor: `ref-${key}` });
}
assert.equal(bibliography.size, (bibliographySource.match(/\\bibitem\[/gu) ?? []).length);
const cited = new Set();
// natbib prints the full author list at a work's first citation (\NAT@longnamestrue),
// "and" in the text and "&" inside parentheses (\citeand), and runs together the
// years of consecutive works by the same authors ("2004, 2006"; "2026a,b").
function citationGroups(keys, parenthetical) {
  const groups = [];
  for (const rawKey of keys) {
    const key = rawKey.trim();
    const entry = bibliography.get(key);
    assert.ok(entry, `Unknown bibliography key ${key}`);
    const names = inlineText((!cited.has(key) && entry.long) || entry.short).replace(/@@CITE-AND@@/gu, parenthetical ? "&" : "and");
    cited.add(key);
    const last = groups.at(-1);
    if (last && last.names === names) last.works.push(entry);
    else groups.push({ names, works: [entry] });
  }
  return groups;
}
function years(group) {
  return group.works.map((work, index) => {
    const previous = group.works[index - 1];
    const sameYear = previous && previous.year.slice(0, 4) === work.year.slice(0, 4) && /[a-z]$/u.test(work.year);
    return `${index ? (sameYear ? "," : ", ") : ""}[${sameYear ? work.year.slice(4) : work.year}](#${work.anchor})`;
  }).join("");
}
function citation(command, keys, notes) {
  const parenthetical = command !== "citet" && command !== "citeauthor";
  const [pre, post] = notes.length === 2 ? notes : [undefined, notes[0]];
  if (command === "citeauthor") return `[${citationGroups(keys, false).map((group) => group.names).join("; ")}](#${bibliography.get(keys[0].trim()).anchor})`;
  if (command === "citeyear") { const entry = bibliography.get(keys[0].trim()); assert.ok(entry); return `[${entry.year}](#${entry.anchor})`; }
  const groups = citationGroups(keys, parenthetical);
  if (command === "citet") {
    assert.equal(groups.length, 1, "A textual citation names one author list.");
    const [group] = groups;
    if (group.works.length === 1) return `[${group.names} (${group.works[0].year}${post ? `, ${post}` : ""})](#${group.works[0].anchor})`;
    assert.ok(!post);
    return `${group.names} (${years(group)})`;
  }
  const list = groups.map((group) => (group.works.length === 1 ? `[${group.names}, ${group.works[0].year}](#${group.works[0].anchor})` : `${group.names}, ${years(group)}`)).join("; ");
  const inner = `${pre ? `${pre} ` : ""}${list}${post ? `, ${post}` : ""}`;
  return command === "citealp" ? inner : `(${inner})`;
}

/* ---------- Mathematics and labels, protected before any prose markup ---------- */

const mathematics = [];
const blocks = [];
function marker(content) { const index = blocks.push(content) - 1; return `\n\n@@CE-BLOCK-${index}@@\n\n`; }
function anchor(labels) {
  if (!labels.length) return "";
  const values = new Set(labels.map((key) => aliases.get(key)));
  assert.equal(values.size, 1, `Non-alias labels on a single block: ${labels.join(", ")}`);
  return `<a id="${[...values][0]}"></a>\n\n`;
}
function takeLabels(value) {
  return { labels: [...value.matchAll(/\\label\{([^}]+)\}/gu)].map((match) => match[1]), text: value.replace(/\s*\\label\{[^}]+\}/gu, "") };
}
let displayIndex = 0;
function nextDisplay(environment) {
  const display = numberedDisplays[displayIndex++];
  assert.equal(display?.environment, environment, `Equation numbering out of step at ${environment}.`);
  return display.numbers;
}
// How a display is set on the web: an align row loses its alignment points, and
// a multline sets its first row flush left and indents what follows.
const layouts = {
  "align-row": (text) => text.replace(/&/gu, ""),
  multline: (text) => `\\begin{aligned}${text.trim().split(/\\\\/u).map((row, index) => `&${index ? "\\qquad " : ""}${row.trim()}`).join("\\\\\n")}\\end{aligned}`,
};
function mathToken(source, display, number, layout) {
  const { labels, text } = takeLabels(source);
  const tex = `${expandMacros((layout ? layouts[layout](text) : text).trim())}${number ? ` \\tag{${number}}` : ""}`;
  const index = mathematics.push({ display, sourceTex: source.trim(), tex, labels, ...(layout ? { layout } : {}), ...(number ? { number } : {}) }) - 1;
  const token = `@@CE-MATH-${index}@@`;
  return display ? marker(`${anchor(labels)}$$\n${token}\n$$`) : token;
}
function protectMath(text) {
  return text.replace(/\\begin\{(equation|align|multline\*)\}([\s\S]*?)\\end\{\1\}|\\\[([\s\S]*?)\\\]|(?<!\\)\$([^$]+?)(?<!\\)\$/gu, (_, environment, body, display, inline) => {
    if (environment === "equation") return mathToken(body, true, nextDisplay("equation")[0]);
    if (environment === "align") {
      // Each numbered row of an align becomes its own numbered display.
      const numbers = nextDisplay("align");
      const rows = body.split(/\\\\/u);
      assert.equal(rows.length, numbers.length);
      return rows.map((row, index) => { assert.ok(numbers[index]); return mathToken(row, true, numbers[index], "align-row"); }).join("");
    }
    if (environment === "multline*") return mathToken(body, true, undefined, "multline");
    if (display !== undefined) return mathToken(display, true);
    assert.ok(!inline.includes("\n\n"), `Inline formula crosses a paragraph: ${inline.slice(0, 60)}`);
    return mathToken(inline, false);
  });
}
function labelMarkers(text) {
  return text.replace(/(?:\\label\{[^}]+\}\s*)+/gu, (value) => anchor(takeLabels(value).labels));
}
function readAdjacentAnchor(text, start) {
  const match = text.slice(start).match(/^\s*(<a id="[^"]+"><\/a>)\s*/u);
  return match ? { value: `${match[1]}\n\n`, end: start + match[0].length } : { value: "", end: start };
}
function takeAnchors(text) {
  const found = [...text.matchAll(/<a id="([^"]+)"><\/a>/gu)].map((match) => match[1]);
  assert.ok(found.length <= 1, "A float carries one anchor.");
  return { anchor: found.length ? `<a id="${found[0]}"></a>\n\n` : "", text: text.replace(/\s*<a id="[^"]+"><\/a>\s*/gu, " ") };
}

/* ---------- Prose ---------- */

const resultReceipts = [];
const headings = [];
const figureReceipts = [];
const tableReceipts = [];
const lists = [];
const layoutCommands = new Set(["noindent", "medskip", "smallskip", "bigskip", "centering", "clearpage", "toprule", "midrule", "bottomrule", "addlinespace"]);
function inlineText(text) { return convert(text).trim().replace(/\s+/gu, " "); }
function urlText(text) { return text.replace(/\\([_%&#])/gu, "$1").replace(/\(/gu, "%28").replace(/\)/gu, "%29"); }

function figureMarkdown(body) {
  const image = body.match(/\\includegraphics(?:\[[^\]]*\])?\{figures\/([a-z0-9-]+)\.pdf\}/u)?.[1];
  assert.ok(image, "Figure has no original image.");
  const captionStart = body.indexOf("\\caption{");
  assert.ok(captionStart >= 0, "Figure has no caption.");
  const caption = braced(body, captionStart + "\\caption".length).value;
  const { anchor: figureAnchor } = takeAnchors(body.slice(captionStart));
  const number = figureNumbers[figureReceipts.length];
  const src = `/assets/research/crowded-execution/${image}.png`;
  // The receipt keeps the caption as the manuscript writes it, its formulas restored.
  const captionSource = caption.replace(/@@CE-MATH-(\d+)@@/gu, (_, index) => `$${mathematics[Number(index)].sourceTex}$`).trim();
  figureReceipts.push({ number, src, anchor: figureAnchor.match(/id="([^"]+)"/u)?.[1], captionSource });
  return marker(`${figureAnchor}![Figure ${number}. ${inlineText(caption)}](${src})`);
}

function splitRows(text) {
  const rows = [];
  let depth = 0;
  let start = 0;
  for (let index = 0; index < text.length; index += 1) {
    if (text[index] === "\\" && text[index + 1] === "\\" && depth === 0) { rows.push(text.slice(start, index)); start = index + 2; index += 1; continue; }
    if (text[index] === "\\") { index += 1; continue; }
    if (text[index] === "{") depth += 1;
    if (text[index] === "}") depth -= 1;
  }
  rows.push(text.slice(start));
  return rows.map((row) => row.replace(/\\(?:toprule|midrule|bottomrule|addlinespace)(?![A-Za-z])/gu, "").trim()).filter(Boolean);
}

function tableMarkdown(body) {
  const captionStart = body.indexOf("\\caption{");
  assert.ok(captionStart >= 0, "Table has no caption.");
  const caption = braced(body, captionStart + "\\caption".length).value;
  const { anchor: tableAnchor } = takeAnchors(body);
  const tabularStart = body.indexOf("\\begin{tabular}");
  const spec = braced(body, tabularStart + "\\begin{tabular}".length);
  const columns = spec.value.replace(/@\{\}/gu, "").length;
  const content = body.slice(spec.end, body.indexOf("\\end{tabular}"));
  const rows = splitRows(content).map((row) => {
    const cells = [];
    for (const cell of row.split("&").map((value) => value.trim())) {
      if (!cell.startsWith("\\multicolumn{")) { cells.push(inlineText(cell)); continue; }
      const width = braced(cell, "\\multicolumn".length);
      const alignment = braced(cell, width.end);
      const spanned = braced(cell, alignment.end);
      assert.equal(spanned.end, cell.length);
      // A spanning row label stays in its first column; a spanning value holds for every column it spans.
      const count = Number(width.value);
      const value = inlineText(spanned.value);
      if (cells.length === 0 && count < columns - 2) cells.push(value, ...Array(count - 1).fill(""));
      else cells.push(...Array(count).fill(value));
    }
    assert.equal(cells.length, columns, `Table row has ${cells.length} of ${columns} cells: ${row}`);
    return cells;
  });
  // An empty cell in a column of values (no committed trader when every trader defects) reads as a dash.
  const numeric = rows[0].map((_, column) => rows.slice(1).some((row) => /^\d+(?:\.\d+)?$/u.test(row[column])));
  const filled = rows.map((row, rowIndex) => row.map((cell, column) => (rowIndex > 0 && numeric[column] && column > 1 && cell === "" ? "—" : cell)));
  const number = tableNumbers[tableReceipts.length];
  tableReceipts.push({ number, anchor: tableAnchor.match(/id="([^"]+)"/u)?.[1], rows: filled.length, columns });
  const line = (row) => `| ${row.join(" | ")} |`;
  const markdown = [line(filled[0]), line(filled[0].map(() => "---")), ...filled.slice(1).map(line)].join("\n");
  return marker(`${tableAnchor}**Table ${number}.** ${inlineText(caption)}`) + marker(markdown);
}

function convert(text) {
  let output = "";
  for (let index = 0; index < text.length;) {
    if (text[index] !== "\\") { output += text[index++]; continue; }
    const token = text.slice(index).match(/^\\([A-Za-z]+|.)/u);
    assert.ok(token, "Incomplete TeX command.");
    const command = token[1];
    index += token[0].length;
    const skipSpace = () => { while (/\s/u.test(text[index] ?? "") && index < text.length) index += 1; };
    const argument = () => { skipSpace(); const item = braced(text, index); index = item.end; return item.value; };
    const options = () => { const values = []; while (text[index] === "[") { const option = braced(text, index, "[", "]"); values.push(inlineText(option.value)); index = option.end; } return values; };
    if (["emph", "textit", "textbf", "textup", "textrm", "textnormal", "mbox"].includes(command)) {
      const value = convert(argument());
      output += command === "textbf" ? `**${value}**` : ["emph", "textit"].includes(command) ? `*${value}*` : value;
    } else if (command === "href") {
      const href = urlText(argument()); output += `[${convert(argument())}](${href})`;
    } else if (command === "url") {
      const href = urlText(argument()); output += `[${href}](${href})`;
    } else if (command === "doi") {
      const value = argument(); output += `[doi:${value}](https://doi.org/${urlText(value)})`;
    } else if (command === "arxiv") {
      const value = argument(); output += `[arXiv:${value}](https://arxiv.org/abs/${value})`;
    } else if (["citet", "citep", "citealp", "citeauthor", "citeyear"].includes(command)) {
      const notes = options();
      output += citation(command, argument().split(","), notes);
    } else if (command === "citeand") { argument(); output += "@@CITE-AND@@"; }
    else if (command === "ref" || command === "eqref") {
      const key = argument(); const number = labelNumbers.get(key); assert.ok(number, `Missing reference number: ${key}`);
      output += `[${command === "eqref" ? `(${number})` : number}](${target(key)})`;
    } else if (["section", "subsection", "paragraph"].includes(command)) {
      const value = inlineText(argument()); const attached = readAdjacentAnchor(text, index); index = attached.end;
      if (command === "paragraph") { output += `\n\n${attached.value}**${value}** `; continue; }
      const heading = headingNumbers[headings.length];
      assert.equal(heading.level, command === "section" ? 2 : 3);
      headings.push(`${heading.number}${command === "section" ? "." : ""} ${value}`);
      output += `\n\n${attached.value}${command === "section" ? "##" : "###"} ${headings.at(-1)}\n\n`;
    } else if (command === "begin") {
      const environment = argument();
      if (environment === "figure" || environment === "table") {
        options();
        const close = text.indexOf(`\\end{${environment}}`, index);
        assert.ok(close > index);
        const body = text.slice(index, close);
        index = close + `\\end{${environment}}`.length;
        output += environment === "figure" ? figureMarkdown(body) : tableMarkdown(body);
      } else if (theoremEnvironments.has(environment) || environment === "proof") {
        const [title] = options();
        const attached = readAdjacentAnchor(text, index); index = attached.end;
        if (environment === "proof") output += `\n\n${attached.value}*${title ?? "Proof"}.* `;
        else {
          const result = theoremNumbers[resultReceipts.length];
          assert.equal(result?.environment, environment, `Statement numbering out of step at ${environment}.`);
          const label = `${environment[0].toUpperCase()}${environment.slice(1)} ${result.number}${title ? ` (${title})` : ""}.`;
          resultReceipts.push({ environment, number: result.number, title });
          output += `\n\n${attached.value}**${label}** `;
        }
      } else if (environment === "enumerate") { lists.push(0); output += "\n\n"; }
      else throw new Error(`Unsupported TeX environment: ${environment}`);
    } else if (command === "end") {
      const environment = argument();
      if (environment === "proof") output += " ∎\n\n";
      else if (environment === "enumerate") { assert.ok(lists.length); lists.pop(); output += "\n\n"; }
      else if (theoremEnvironments.has(environment)) output += "\n\n";
      else throw new Error(`Unsupported TeX environment end: ${environment}`);
    } else if (command === "item") {
      assert.ok(lists.length, "Item outside a numbered list.");
      const number = lists[lists.length - 1]++; assert.ok(roman[number]); skipSpace();
      output += `\n\n(${roman[number]}) `;
    } else if (command === "setcounter") {
      assert.equal(argument(), "enumi"); lists[lists.length - 1] = Number(argument());
    } else if (layoutCommands.has(command)) continue;
    else if (command === "$") output += "\\$";
    else if (["%", "&", "_", "#", "{", "}"].includes(command)) output += command;
    else if (command === " ") output += " ";
    else if (command === "ss") { output += "ß"; if (text[index] === "{" && text[index + 1] === "}") index += 2; }
    else if (["'", '"', "`", "^", "~", "c", "v"].includes(command)) {
      const letter = text[index] === "{" ? argument() : text[index++];
      const accent = { "'": "\u0301", '"': "\u0308", "`": "\u0300", "^": "\u0302", "~": "\u0303", c: "\u0327", v: "\u030C" }[command];
      output += (letter + accent).normalize("NFC");
    } else throw new Error(`Unsupported prose command \\${command}: ${text.slice(Math.max(0, index - 30), index + 90)}`);
  }
  return output.replace(/~/gu, " ").replace(/---/gu, "—").replace(/--/gu, "–").replace(/``/gu, "“").replace(/''/gu, "”").replace(/`/gu, "‘").replace(/(?<=\w)'(?=\w)|'/gu, "’");
}

// Protect formulas before interpreting any prose markup or balanced arguments.
let prepared = protectMath(`${abstract}\n\n@@MAIN-START@@\n\n${main}`);
assert.equal(displayIndex, numberedDisplays.filter(({ numbers }) => /^\d/u.test(numbers.find(Boolean))).length, "Every numbered main-text display is imported.");
prepared = labelMarkers(prepared);
let converted = convert(prepared).replace("@@MAIN-START@@", "");
assert.equal(lists.length, 0);
assert.equal(resultReceipts.length, theoremNumbers.filter(({ number }) => /^\d/u.test(number)).length, "Every main-text statement is imported.");
assert.equal(figureReceipts.length, 4);
assert.equal(tableReceipts.length, 2);
assert.equal(headings.length, headingNumbers.filter(({ number }) => /^\d/u.test(number)).length);
converted = `## Abstract\n\n${converted.trim()}`;
const referenceParagraphs = [...bibliography.values()].map((entry) => `<a id="${entry.anchor}"></a>\n\n${inlineText(protectMath(entry.body))}`);
converted += `\n\n## Appendices and Supporting Material\n\nThis page includes the complete abstract, eight main sections, all four main-text figures, both tables, and references. The practitioner points, technical appendices and declarations are available in the [full manuscript](${sourceUrl}) and the [GitHub repository](${repositoryUrl}).\n\n## References\n\n${referenceParagraphs.join("\n\n")}\n`;
converted = converted.replace(/@@CE-BLOCK-(\d+)@@/gu, (_, index) => blocks[Number(index)]);
converted = converted.replace(/@@CE-BLOCK-(\d+)@@/gu, (_, index) => blocks[Number(index)]);
const mathUses = mathematics.map(() => 0);
converted = converted.replace(/@@CE-MATH-(\d+)@@/gu, (_, rawIndex) => {
  const index = Number(rawIndex); mathUses[index] += 1;
  return mathematics[index].display ? mathematics[index].tex : `$\`${mathematics[index].tex}\`$`;
});
assert.ok(mathUses.every((count) => count === 1), "Every original formula must survive exactly once.");
assert.doesNotMatch(converted, /@@CE-|@@MAIN-START|@@CITE-AND/gu);
// Join TeX's soft lines only after display mathematics have been protected.
const restoredMath = [];
let normalized = converted.replace(/\$\$[\s\S]*?\$\$|\$`[\s\S]*?`\$/gu, (value) => `@@FINAL-MATH-${restoredMath.push(value) - 1}@@`);
normalized = normalized.split(/\n\s*\n/gu).map((paragraph) => (paragraph.trimStart().startsWith("|") ? paragraph.trim() : paragraph.replace(/\s+/gu, " ").trim())).filter(Boolean).join("\n\n") + "\n";
assert.doesNotMatch(normalized, /\\[A-Za-z]|\\[()[\]]/u, "Unconverted TeX must not reach visible prose.");
normalized = normalized.replace(/@@FINAL-MATH-(\d+)@@/gu, (_, index) => restoredMath[Number(index)]);
const emittedAnchors = new Set([...normalized.matchAll(/<a id="([^"]+)"><\/a>/gu)].map((match) => match[1]));
for (const { href } of referenceUses) if (href.startsWith("#")) assert.ok(emittedAnchors.has(href.slice(1)), `Internal reference has no target: ${href}`);
assert.equal(emittedAnchors.size, [...normalized.matchAll(/<a id="([^"]+)"><\/a>/gu)].length, "Duplicate emitted anchors.");
const uncited = [...bibliography.keys()].filter((key) => !cited.has(key));
assert.deepEqual(uncited, ["LL"], "Only Lieb and Loss (2001) is cited outside the main text, in Appendix B; the list stays whole.");
const content = {
  slug,
  title: sourceTitle,
  description: "What a race to sell costs: existence and uniqueness of the execution equilibrium under singular transient price impact, the crowd and residual schedules, a sharp 2N/(N+1) bound on the cost of the race, and why slow-selling agreements fail.",
  sourceUrl, repositoryUrl, sourceEditedAt: manifest.commitDate, sourceCommit: commit, sourceBlob: manuscriptBlob,
  markdown: normalized,
};
await writeOrCheck(outputUrl, JSON.stringify(content, null, 2) + "\n");
await writeOrCheck(new URL("provenance.json", sourceDirectory), JSON.stringify({
  repositoryUrl, sourceUrl, sourceTitle, sourceCommit: commit, sourceBlob: manuscriptBlob, sourceEditedAt: manifest.commitDate,
  fetchedWith: manifest.fetchedWith,
  sourceFiles: sourceReceipts, includedParts: ["manuscript.tex: abstract", "manuscript.tex: Sections 1–8", "manuscript.tex: reference list"],
  includedHeadings: headings,
  results: resultReceipts.map((result) => ({ ...result, title: result.title?.replace(/@@CE-MATH-(\d+)@@/gu, (_, index) => `\\(${mathematics[Number(index)].sourceTex}\\)`) })),
  figures: figureReceipts, tables: tableReceipts, references: [...bibliography.keys()], crossReferences: referenceUses,
  labelNumbers: Object.fromEntries(labelNumbers),
  macros: Object.fromEntries(macroDefinitions),
  mathematics, importedMarkdownSha256: createHash("sha256").update(normalized).digest("hex"),
  transformations: [
    "The abstract and the eight numbered sections are imported; the practitioner points, declarations and appendices stay in the manuscript.",
    "TeX line wrapping, layout commands, font styling, and text accents are converted to equivalent web markup.",
    "Every inline and display formula is preserved; the manuscript's own \\newcommand macros are expanded, and label commands move to HTML anchors.",
    "LaTeX's section-wise numbers for sections, statements, equations, list items, figures and tables are written out as the manuscript prints them; each numbered row of an align is its own numbered display, and a multline is set as aligned rows with its continuation indented.",
    "Author–year citations follow the manuscript's natbib settings: full author lists at a work's first citation, \"and\" in the text and \"&\" inside parentheses, and the years of consecutive works by the same authors run together; each year links to its reference.",
    "Aliases on one original target share one web anchor; references to omitted appendices point to their exact pinned TeX source line.",
    "Both tables keep every value; a value spanning several columns is repeated in each, and an empty cell of a column of values reads as a dash.",
    "The four figures are drawn natively from the repository's formulas and computation; their image paths key the native drawings and the complete captions are retained.",
  ],
}, null, 2) + "\n");
console.log(`${checkOnly ? "Verified" : "Imported"} ${headings.length} main headings, ${resultReceipts.length} numbered statements, ${mathematics.length} formulas, ${figureReceipts.length} figures, ${tableReceipts.length} tables and ${bibliography.size} references.`);
