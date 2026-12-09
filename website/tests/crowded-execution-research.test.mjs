import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { anarchy, exponent, standstill } from "../app/components/figures/power-kernel.ts";
import { parseResearchMarkdown } from "../app/lib/content/research-markdown.ts";
import { proseNumber } from "../app/lib/content/research-number.ts";

// Article figures restate manuscript values in their own captions and labels,
// and natively drawn manuscript figures label their drawings; manuscript checks
// read the article without those, keeping each manuscript figure's caption.
function withoutArticleFigures(html) {
  return html
    .replace(/<figure\b[^>]*\bdata-article-figure="[^"]*"[^>]*>[\s\S]*?<\/figure>/gu, "")
    .replace(/(<figure\b[^>]*\bdata-manuscript-figure="[^"]*"[^>]*>)[\s\S]*?(<figcaption\b)/gu, "$1$2");
}

const ROOT = fileURLToPath(new URL("../", import.meta.url));
const SOURCE = path.join(ROOT, "content", "sources", "selected-research", "crowded-execution");
const SLUG = "crowded-execution-under-singular-price-impact";
const REPOSITORY = "https://github.com/LetaoOuyang/RESEARCH-Crowded-Execution-under-Singular-Price-Impact";
const COMMIT = "8b9e04efb8dedea79fc303039628de5a055c78e3";
const PAPER_BLOB = "9fa3a4b72e8af37182911771bc82cc393cd2788d";

async function manuscript() {
  const article = JSON.parse(await readFile(path.join(ROOT, "content", "selected-research", `${SLUG}.json`), "utf8"));
  const provenance = JSON.parse(await readFile(path.join(SOURCE, "provenance.json"), "utf8"));
  return { article, provenance, blocks: parseResearchMarkdown(article.markdown, { joinSoftLines: true }) };
}

function sha256(bytes) { return createHash("sha256").update(bytes).digest("hex"); }
function normalize(text) { return text.replace(/\s+/gu, " ").trim(); }
function withoutComments(text) { return text.replace(/(?<!\\)%[^\n]*(?:\n(?![ \t]*\n)[ \t]*)?/gu, ""); }
function decodeHtml(text) {
  return text.replace(/&(amp|lt|gt|quot|apos|#39|#x27);/gu, (_, name) => ({ amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", "#39": "'", "#x27": "'" })[name]);
}
function attribute(tag, name) { return decodeHtml(tag.match(new RegExp(`\\b${name}="([^"]*)"`, "u"))?.[1] ?? ""); }
function visitInlines(inlines, visit) {
  for (const inline of inlines) {
    visit(inline);
    if (inline.inlines) visitInlines(inline.inlines, visit);
  }
}
function parsedMath(blocks) {
  const formulas = [];
  for (const block of blocks) {
    if (block.type === "equation") formulas.push({ tex: block.tex, display: true });
    else for (const inlines of block.inlines ? [block.inlines] : block.rows.flat().map((cell) => cell.inlines)) {
      visitInlines(inlines, (inline) => { if (inline.type === "math") formulas.push({ tex: inline.tex, display: false }); });
    }
  }
  return formulas;
}
// A formula that is a plain number reads as prose (0.42); every other formula is drawn.
function captionText(inlines) {
  return inlines.map((inline) => {
    if (inline.type !== "math") return inline.inlines ? captionText(inline.inlines) : inline.text ?? " ";
    const number = proseNumber(inline.tex);
    return number && !number.exponent ? `${number.base}${number.suffix ?? ""}` : "";
  }).join("");
}

test("crowded execution import reproduces its pinned source and checked-in artifacts", async () => {
  execFileSync(process.execPath, [path.join(ROOT, "scripts", "import-crowded-execution-research.mjs"), "--check"], { cwd: ROOT, encoding: "utf8", timeout: 30_000 });
  const { article, provenance, blocks } = await manuscript();
  const manifest = JSON.parse(await readFile(path.join(SOURCE, "source-manifest.json"), "utf8"));
  assert.equal(manifest.commit, COMMIT);
  assert.equal(article.sourceCommit, COMMIT);
  assert.equal(provenance.sourceCommit, COMMIT);
  assert.equal(article.sourceBlob, PAPER_BLOB);
  assert.equal(article.repositoryUrl, REPOSITORY);
  assert.equal(article.sourceUrl, `${REPOSITORY}/blob/${COMMIT}/paper/paper.pdf`);
  assert.deepEqual(provenance.sourceFiles.map(({ path: sourcePath }) => sourcePath), manifest.files.map(({ path: sourcePath }) => sourcePath));
  for (const receipt of provenance.sourceFiles) {
    const bytes = await readFile(path.join(SOURCE, receipt.local));
    const frozen = manifest.files.find((entry) => entry.path === receipt.path);
    assert.equal(bytes.length, frozen.size, receipt.local);
    assert.equal(createHash("sha1").update(`blob ${bytes.length}\0`).update(bytes).digest("hex"), frozen.sha, receipt.local);
    assert.equal(sha256(bytes), receipt.sha256, receipt.local);
  }
  assert.equal(sha256(article.markdown), provenance.importedMarkdownSha256);
  assert.equal(blocks.filter((block) => block.type === "heading" && /^## \d+\./u.test(block.source)).length, 8);
  assert.equal(blocks.filter((block) => block.type === "heading" && /^### \d+\.\d+/u.test(block.source)).length, 13);
  assert.deepEqual([...article.markdown.matchAll(/^\*\*((?:Assumption|Definition|Proposition|Theorem|Lemma|Corollary|Remark) \d+\.\d+)/gmu)].map((match) => match[1]), [
    "Assumption 2.1", "Definition 2.2", "Lemma 2.3", "Theorem 2.4", "Theorem 2.5", "Proposition 2.6", "Remark 2.7", "Remark 2.8", "Remark 2.9", "Remark 2.10", "Remark 2.11",
    "Proposition 3.1", "Proposition 3.2", "Proposition 3.3", "Theorem 3.4", "Proposition 3.5", "Corollary 3.6", "Proposition 3.7", "Corollary 3.8",
    "Theorem 4.1", "Proposition 4.2", "Remark 4.3", "Proposition 5.1", "Theorem 5.2", "Theorem 5.3", "Proposition 5.4",
    "Proposition 6.1", "Theorem 6.2", "Theorem 6.3", "Proposition 6.4", "Proposition 6.5", "Corollary 6.6", "Theorem 7.1",
  ]);
  const source = await readFile(path.join(SOURCE, "manuscript.tex"), "utf8");
  const keys = [...source.matchAll(/\\bibitem\[[^\]]*\]\{([^}]+)\}/gu)].map((match) => match[1]);
  assert.equal(keys.length, 50);
  assert.deepEqual(blocks.filter(({ id }) => id?.startsWith("ref-")).map(({ id }) => id.slice(4)), keys);
});

test("crowded execution formulas keep every source formula, with macros expanded and numbers tagged", async () => {
  const { provenance, blocks } = await manuscript();
  assert.equal(provenance.mathematics.length, 1425);
  assert.equal(provenance.mathematics.filter(({ display }) => display).length, 67);
  const source = normalize(withoutComments(await readFile(path.join(SOURCE, "manuscript.tex"), "utf8")));
  // A macro expands to its definition; after a control word, one that opens with a letter keeps a space.
  const expand = (tex) => tex.replace(/\\([A-Za-z]+)|\\./gu, (command, name, offset) => {
    const value = name === undefined ? undefined : provenance.macros[name];
    if (value === undefined) return command;
    return /\\[A-Za-z]+$/u.test(tex.slice(0, offset)) && /^[A-Za-z]/u.test(value) ? ` ${value}` : value;
  });
  assert.equal(expand(String.raw`\theta\Lp m+\Lf\mu`), String.raw`\theta L m+L^{*}\mu`);
  const layouts = {
    "align-row": (tex) => tex.replace(/&/gu, ""),
    multline: (tex) => `\\begin{aligned}${tex.trim().split(/\\\\/u).map((row, index) => `&${index ? "\\qquad " : ""}${row.trim()}`).join("\\\\\n")}\\end{aligned}`,
  };
  for (const { sourceTex, tex, layout, number } of provenance.mathematics) {
    assert.ok(source.includes(normalize(sourceTex)), `Formula not in the frozen source: ${sourceTex.slice(0, 60)}`);
    const body = sourceTex.replace(/\s*\\label\{[^}]+\}/gu, "");
    assert.equal(tex, `${expand((layout ? layouts[layout](body) : body).trim())}${number ? ` \\tag{${number}}` : ""}`, "Only labels leave a formula; macros expand and numbers become tags.");
  }
  // Display delimiters contribute one newline on either side of the TeX.
  const expected = provenance.mathematics.map(({ tex, display }) => ({ tex: display ? `\n${tex}\n` : tex, display }));
  assert.deepEqual(parsedMath(blocks), expected);
  const html = withoutArticleFigures(await readFile(path.join(ROOT, "out", SLUG, "index.html"), "utf8"));
  const rendered = [...html.matchAll(/<math\b[^>]*data-research-math="(inline|display)"[^>]*>[\s\S]*?<annotation\b[^>]*encoding="application\/x-tex"[^>]*>([\s\S]*?)<\/annotation>[\s\S]*?<\/math>/gu)].map((match) => ({ tex: decodeHtml(match[2]), display: match[1] === "display" }));
  assert.deepEqual(rendered, expected, "Rendered annotations preserve every TeX byte, equation tag and mode.");
  assert.deepEqual([...html.matchAll(/data-research-block="(\d+)"/gu)].map((match) => Number(match[1])), blocks.map((_, index) => index));
  assert.doesNotMatch(html, /data-mjx-error|<merror\b|@@CE-/u);
  const ids = [...html.matchAll(/\bid="([^"]+)"/gu)].map((match) => match[1]);
  assert.equal(new Set(ids).size, ids.length);
  for (const { id } of blocks.filter(({ id }) => id)) assert.ok(ids.includes(id), `Missing source anchor ${id}`);
  const links = [...html.matchAll(/<a\b([^>]*)>/gu)].map((match) => attribute(match[1], "href"));
  for (const { href } of provenance.crossReferences) assert.ok(links.includes(href), `Missing original cross-reference ${href}`);
  for (const href of links.filter((href) => href.startsWith("#"))) assert.ok(ids.includes(href.slice(1)), `Broken internal link ${href}`);
});

test("references to the appendices land on the line of their label in the pinned source", async () => {
  const { provenance } = await manuscript();
  const lines = (await readFile(path.join(SOURCE, "manuscript.tex"), "utf8")).split("\n");
  const outside = provenance.crossReferences.filter(({ href }) => !href.startsWith("#"));
  assert.ok(outside.length >= 10);
  for (const { label, href } of outside) {
    assert.ok(href.startsWith(`${REPOSITORY}/blob/${COMMIT}/paper/source/manuscript.tex#L`), href);
    const line = Number(href.split("#L")[1]);
    assert.ok(lines[line - 1].includes(`\\label{${label}}`), `${label} is not on line ${line}`);
  }
});

test("crowded execution figures are drawn natively with complete captions", async () => {
  const { provenance, blocks } = await manuscript();
  const figures = blocks.filter((block) => block.type === "figure");
  assert.deepEqual(figures.map(({ src }) => path.basename(src)), ["family.png", "poa.png", "standstill.png", "regularization.png"]);
  const page = (await readFile(path.join(ROOT, "out", SLUG, "index.html"), "utf8")).replace(/<figure\b[^>]*\bdata-article-figure="[^"]*"[^>]*>[\s\S]*?<\/figure>/gu, "");
  const drawings = [...page.matchAll(/<figure\b([^>]*\bdata-manuscript-figure="([^"]+)"[^>]*)>([\s\S]*?)<figcaption\b/gu)];
  assert.deepEqual(drawings.map((match) => match[2]), ["crowded-family", "crowded-poa", "crowded-standstill", "crowded-regularization"]);
  for (const [, , , drawing] of drawings) {
    assert.match(drawing, /\brole="img"[^>]*\baria-label="[^"]{40,}"/u, "Each native drawing is a labeled image.");
    assert.doesNotMatch(drawing, /<img\b/u, "Each manuscript figure is a native drawing.");
  }
  const html = withoutArticleFigures(page);
  const rendered = [...html.matchAll(/<figure\b([^>]*)>([\s\S]*?)<\/figure>/gu)];
  assert.equal(rendered.length, 4);
  const source = normalize(withoutComments(await readFile(path.join(SOURCE, "manuscript.tex"), "utf8")));
  for (const [index, figure] of figures.entries()) {
    const receipt = provenance.figures[index];
    assert.equal(figure.src, receipt.src);
    assert.ok(source.includes(normalize(receipt.captionSource)), "Caption text must originate in the frozen TeX file.");
    assert.match(captionText(figure.inlines), new RegExp(`^Figure ${receipt.number}\\. `, "u"));
    assert.equal(attribute(rendered[index][1], "id"), figure.id);
    assert.equal(attribute(rendered[index][1], "data-research-block-type"), "figure");
    const captionId = attribute(rendered[index][2].match(/<figcaption\b([^>]*)>/u)?.[1] ?? "", "id");
    assert.ok(captionId, "The original caption must have an accessible description target.");
    const caption = rendered[index][2].match(/<figcaption\b[^>]*>([\s\S]*?)<\/figcaption>/u)?.[1] ?? "";
    const prose = caption.replace(/<svg\b[\s\S]*?<\/svg>|<math\b[\s\S]*?<\/math>|<[^>]+>/gu, "");
    assert.equal(normalize(decodeHtml(prose)), normalize(captionText(figure.inlines)), "Rendered figure captions retain all non-mathematical text.");
  }
});

test("the drawn closed forms reproduce every value of Tables 1 and 2", async () => {
  const { article } = await manuscript();
  const rows = (start) => {
    const lines = article.markdown.split("\n");
    const from = lines.findIndex((line) => line.startsWith(start));
    return lines.slice(from).filter((line, index, all) => all.slice(0, index + 1).every((entry) => entry.startsWith("|")));
  };
  const cells = (line) => line.split("|").slice(1, -1).map((cell) => cell.trim());
  // Table 1: p_N and PoA_N for γ = 0.26, 0.42, 0.48 and N = 2, 6, 20, ∞.
  const power = rows("| $`\\gamma`$ |  | $`N=2`$");
  let gamma = 0;
  for (const line of power.slice(2)) {
    const [first, quantity, ...values] = cells(line);
    if (/^0\.\d+$/u.test(first)) gamma = Number(first);
    if (!gamma) continue;
    const ns = [2, 6, 20, Infinity];
    if (quantity === "$`p_N`$") assert.deepEqual(values, ns.map((n) => exponent(gamma, n).toFixed(3)), `p_N at γ = ${gamma}`);
    if (quantity === "$`\\mathrm{PoA}_N`$") assert.deepEqual(values.map(Number), ns.map((n) => Number(anarchy(gamma, n).toFixed(3))), `PoA_N at γ = ${gamma}`);
  }
  // Table 2: the standstill game, six traders, K defectors.
  const game = rows("| $`\\gamma`$ |  | $`K=1`$");
  assert.equal(game.length, 8);
  for (const line of game.slice(2)) {
    const [first, who, ...values] = cells(line);
    if (/^0\.\d+$/u.test(first)) gamma = Number(first);
    const index = who === "defector" ? 0 : 1;
    const expected = [1, 2, 3, 4, 5, 6].map((k) => standstill(gamma, 6, k)[index]).map((value) => (Number.isFinite(value) ? value.toFixed(3) : "—"));
    assert.deepEqual(values, expected, `${who} at γ = ${gamma}`);
  }
});
