import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { parseResearchMarkdown } from "../app/lib/content/research-markdown.ts";

// Figures that draw a paper's or an article's key result on its own scale:
// every drawn value must be one the text states, each figure must follow the
// sentence that states it, and a reader reads each number where it lies: an
// interval no table beside it states carries its endpoints over its caps, an
// interval a table states is drawn under the table's row name and leaves its
// endpoints to the table and its readout, every mark is named beside it, and
// the caption stays a caption.

const read = (relative) => readFile(new URL(`../${relative}`, import.meta.url), "utf8");
const json = async (relative) => JSON.parse(await read(relative));
const decode = (text) => text.replace(/&#x27;|&#39;/gu, "'").replace(/&quot;/gu, '"').replace(/&amp;/gu, "&").replace(/&lt;/gu, "<").replace(/&gt;/gu, ">").replace(/&#10;|&#xa;/giu, "\n");

/** The site figure with this id in a built page, with its tips, labels, written endpoints and caption. */
function figure(html, id) {
  const start = html.indexOf(`data-article-figure="${id}"`);
  assert.ok(start > 0, `${id} is on the page.`);
  const open = html.lastIndexOf("<figure", start);
  const close = html.indexOf("</figure>", start);
  const markup = html.slice(open, close);
  const left = (attributes) => Number(/left:\s*([\d.]+)%/u.exec(attributes)?.[1]);
  return {
    open,
    markup,
    tips: [...markup.matchAll(/\bdata-tip="([^"]*)"/gu)].map((match) => decode(match[1])),
    labels: [...markup.matchAll(/\baria-label="([^"]*)"/gu)].map((match) => decode(match[1])).join("\n"),
    // Ranges in drawing order, with the horizontal span they take.
    ranges: [...markup.matchAll(/<span class="[^"]*_range [^"]*"[^>]*style="left:([\d.]+)%;width:([\d.]+)%"/gu)].map((match) => ({ from: Number(match[1]), to: Number(match[1]) + Number(match[2]) })),
    // Numbers written over a cap: their side, their text and where they stand.
    ends: [...markup.matchAll(/<span class="[^"]*_end"([^>]*)>([^<]*)</gu)].map((match) => ({ side: /data-side="(\w+)"/u.exec(match[1])?.[1], text: decode(match[2]), at: left(match[1]) })),
    // The caption's words, with each formula counted as one word.
    caption: decode(/<figcaption[^>]*>([\s\S]*?)<\/figcaption>/u.exec(html.slice(open, close + 20))?.[1].replace(/<math[\s\S]*?<\/math>/gu, "").replace(/<svg[\s\S]*?<\/svg>/gu, "x").replace(/<[^>]+>/gu, "") ?? ""),
  };
}

/** The block that ends right before a placed figure: the last research block opened before it. */
function precedingBlock(html, offset) {
  const blocks = [...html.slice(0, offset).matchAll(/data-research-block="(\d+)"/gu)];
  return Number(blocks.at(-1)[1]);
}

test("the grader figure evaluates (5.5) for Model B and meets every value of Table 2", async () => {
  const slug = "general-reasoning-evaluation-and-layered-verification";
  const { markdown } = await json(`content/artificial-intelligence/${slug}.json`);
  const blocks = parseResearchMarkdown(markdown);
  const html = await read(`out/experience/${slug}/index.html`);
  const drawing = figure(html, "grader-ceiling");
  assert.ok(blocks[precedingBlock(html, drawing.open)].source.startsWith("• *False rejection removes routes.*"));

  // Model B of Section 1: theta 64%, alpha 36%, beta 0.
  assert.ok(markdown.includes("$`\\theta_A = 72\\%`$ and $`\\theta_B = 64\\%`$") && markdown.includes("$`\\alpha_A = 4\\%`$ and $`\\alpha_B = 36\\%`$, with $`\\beta_A = \\beta_B = 0\\%`$"));
  const [theta, alpha] = [0.64, 0.36];
  const total = (eta) => (theta + (1 - theta) * alpha) * Math.exp(eta) + (1 - theta) * (1 - alpha);
  const observed = (eta) => (100 * (theta + (1 - theta) * alpha) * Math.exp(eta)) / total(eta);
  const valid = (eta) => (100 * theta * Math.exp(eta)) / total(eta);
  const [header, scores, validity] = parseResearchMarkdown(markdown).find((block) => block.type === "table" && block.rows[0][0].source.startsWith("Optimization strength")).rows.map((row) => row.map((cell) => cell.source));
  for (const [column, label] of header.slice(1, 5).entries()) {
    const eta = Number(label);
    assert.equal(`${observed(eta).toFixed(1)}%`, scores[column + 1], `Observed score at eta = ${eta}.`);
    assert.equal(`${valid(eta).toFixed(1)}%`, validity[column + 1], `True validity at eta = ${eta}.`);
    assert.ok(drawing.tips.includes(`η = ${eta}\nObserved score ${scores[column + 1]}`) && drawing.tips.includes(`η = ${eta}\nTrue validity ${validity[column + 1]}`));
  }
  assert.equal(`${((100 * theta) / (theta + (1 - theta) * alpha)).toFixed(1)}%`, validity[5], "The limit is the positive predictive value.");
  // Each line is named at its end.
  for (const name of ["Observed score", "True validity", `Limit ${validity[5]}`]) assert.ok(drawing.markup.includes(`>${name}<`), `${name} is named on the drawing.`);

  // The rejected route keeps 1 / (1 + e^eta) of valid work.
  for (const [eta, share] of [[1, "26.9%"], [2, "11.9%"], [4, "1.8%"]]) {
    assert.equal(`${(100 / (1 + Math.exp(eta))).toFixed(1)}%`, share);
    assert.ok(drawing.tips.includes(`η = ${eta}\nRejected route ${share} of valid work`));
  }
});

test("the budget frontier draws the five plans of Table 5", async () => {
  const slug = "large-scale-domain-expert-feedback-governance-and-adaptive-review";
  const { markdown } = await json(`content/artificial-intelligence/${slug}.json`);
  const blocks = parseResearchMarkdown(markdown);
  const html = await read(`out/experience/${slug}/index.html`);
  const drawing = figure(html, "budget-frontier");
  assert.ok(blocks[precedingBlock(html, drawing.open)].source.startsWith("The last three rows are the exchange rate."));

  const plans = blocks.find((block) => block.type === "table" && block.rows[0][0].source === "Plan").rows.slice(1).map((row) => row.map((cell) => cell.source.replace(/\*\*/gu, "")));
  assert.equal(plans.length, 5);
  for (const [name, , , deviation, shipped] of plans) {
    assert.ok(drawing.tips.includes(`${name}\nStandard deviation ${deviation} pp\n${shipped} defects shipped`), `${name} is drawn at its row of Table 5, in the axis's unit.`);
    assert.ok(drawing.markup.includes(`${shipped}<`), `${name}: its defects shipped are written at its point.`);
  }
  const shipped = Object.fromEntries(plans.map((row) => [row[0], Number(row[4])]));
  assert.equal((100 * (1 - shipped["Joint rule at the precision of risk-first routing"] / shipped["Risk-first for audits and for reviews"])).toFixed(1), "38.6");
});

test("a key-result figure names its marks where they lie and keeps a short caption", async () => {
  const pages = [
    ["out/experience/general-reasoning-evaluation-and-layered-verification/index.html", ["grader-ceiling"]],
    ["out/experience/large-scale-domain-expert-feedback-governance-and-adaptive-review/index.html", ["budget-frontier"]],
  ];
  for (const [page, ids] of pages) {
    const html = await read(page);
    for (const id of ids) {
      const drawing = figure(html, id);
      assert.doesNotMatch(drawing.markup, /<ul\b/u, `${id} carries no legend.`);
      const sentences = drawing.caption.split(/(?<=[.:;])\s+(?=[A-Z])/u).filter(Boolean);
      assert.ok(sentences.length <= 2, `${id}: a caption of at most two sentences, found ${sentences.length}.`);
      assert.ok(drawing.caption.split(/\s+/u).length <= 60, `${id}: a caption of at most 60 words.`);
    }
  }
});

// Figure copy in one form on every article: a view is named in title case in one
// to three words, a legend label names its mark without a colon, a label
// formula stands on one level and a label or key line holds one formula, and
// a readout or tip writes a symbol in the labels' notation and a quantity in
// its axis's unit.
const ARTICLE_PAGES = [
  "critical-dependence-stress-for-diversification-gains-under-fixed-marginals",
  ...["large-scale-domain-expert-feedback-governance-and-adaptive-review", "financial-task-design-and-synthetic-data-engineering",
    "general-reasoning-evaluation-and-layered-verification", "evidence-verification-and-robust-comparison-in-investment-research",
    "autonomous-authority-in-space", "small-states-and-the-governance-of-strategic-space-dependence", "who-may-choose-the-lesser-risk",
    "mangrove-restoration-and-the-limits-of-compensatory-mitigation"].map((slug) => `experience/${slug}`),
];
const SMALL_WORDS = new Set(["a", "an", "and", "at", "by", "for", "in", "of", "on", "or", "the", "to"]);
const words = (markup) => decode(markup.replace(/<math[\s\S]*?<\/math>/gu, " $ ").replace(/<svg[\s\S]*?<\/svg>/gu, " $ ").replace(/<[^>]+>/gu, "")).split(/\s+/u).filter((word) => /[\p{L}\p{N}$]/u.test(word));

test("figure switches, legends, label formulas and readouts follow one form", async () => {
  let switches = 0;
  for (const page of ARTICLE_PAGES) {
    const html = await read(`out/${page}/index.html`);
    for (const [, label] of html.matchAll(/<button type="button" data-fig-view="[^"]+"[^>]*>([\s\S]*?)<\/button>/gu)) {
      switches += 1;
      const named = words(label);
      assert.ok(named.length >= 1 && named.length <= 3, `${page}: the view "${named.join(" ")}" is named in one to three words`);
      for (const [index, word] of named.entries()) {
        if (word === "$" || /^\p{N}/u.test(word) || (index > 0 && SMALL_WORDS.has(word))) continue;
        assert.match(word, /^\p{Lu}/u, `${page}: the view "${named.join(" ")}" is in title case`);
      }
    }
    for (const [, item] of html.matchAll(/<ul class="[^"]*_legend\b[^"]*"[^>]*>([\s\S]*?)<\/ul>/gu)) {
      for (const [, label] of item.matchAll(/<li>([\s\S]*?)<\/li>/gu)) assert.doesNotMatch(words(label).join(" "), /:/u, `${page}: a legend label names its mark without a colon`);
    }
  }
  assert.ok(switches >= 10, "Every article's view switches are read");
  for (const file of ["ai-research", "selected-research", "dependence-manuscript", "legal-research"]) {
    const source = await read(`app/components/figures/${file}.tsx`);
    assert.doesNotMatch(source, /\\[dt]?frac\b/u, `${file}: a label formula stands on one level`);
    assert.doesNotMatch(source, /\\q?quad\b/u, `${file}: a label or key holds one formula per line`);
  }
  const html = await read("out/experience/large-scale-domain-expert-feedback-governance-and-adaptive-review/index.html");
  const moment = JSON.parse(decode(/data-figure="residual-moment"[\s\S]*?data-crosshair="([^"]+)"/u.exec(html)[1]));
  assert.ok(moment.heading.every((heading) => /^qᵢ = fᵢ = \d\.\d\d$/u.test(heading)), "The readout writes qᵢ and fᵢ as the axis does");
  assert.deepEqual(moment.series.map(({ name }) => name), ["mᵢ"]);
  for (const id of ["audit-policies", "budget-frontier"]) {
    const drawing = figure(html, id);
    assert.ok(drawing.tips.some((tip) => / pp\n/u.test(tip)), `${id}: a standard deviation is in pp, the axis's unit`);
    assert.ok(drawing.tips.every((tip) => !/\d points/u.test(tip)), `${id}: no tip names another unit`);
  }
});
