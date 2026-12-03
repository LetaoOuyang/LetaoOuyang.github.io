import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { formatArticleHeading, formatArticleHeadings, buildArticleHeadingMap, linkArticleSectionReferences } from "../app/lib/content/article-headings.ts";
import { parseResearchMarkdown } from "../app/lib/content/research-markdown.ts";

const DEPENDENCE = "critical-dependence-stress-for-diversification-gains-under-fixed-marginals";
function manuscript(slug) {
  const source = JSON.parse(readFileSync(new URL(`../content/selected-research/${slug}.json`, import.meta.url), "utf8"));
  return parseResearchMarkdown(source.markdown, { joinSoftLines: true });
}
test("heading presentation shows the manuscript's own chapter and subsection numbers", () => {
  for (const [source, expected, number, display] of [
    ["## 1 AI method", "1. AI method", "1", "1."],
    ["## 10. Conclusion", "10. Conclusion", "10", "10."],
    ["### 7.3. Prespecified candidates", "7.3. Prespecified candidates", "7.3", "7.3."],
    ["### 8.8 Posterior grid refinement", "8.8 Posterior grid refinement", "8.8", "8.8"],
  ]) {
    const heading = parseResearchMarkdown(source)[0];
    const snapshot = JSON.stringify(heading);
    const formatted = formatArticleHeading(heading);
    assert.equal(formatted.text, expected);
    assert.equal(formatted.sourceNumber, number);
    assert.equal(formatted.displayNumber, display);
    assert.equal(formatted.id, heading.id);
    assert.equal(JSON.stringify(heading), snapshot);
  }
  for (const source of ["## Abstract", "## References", "### Verification scope and mathematical work", "## IV. Existing law", "### A. Legal principle"]) {
    const heading = parseResearchMarkdown(source)[0];
    assert.deepEqual(formatArticleHeading(heading).displayInlines, heading.inlines);
    assert.equal(formatArticleHeading(heading).sourceNumber, undefined);
  }
});

test("every manuscript heading reads as plain text, and heading mathematics stops the build until it has a reviewed label", () => {
  for (const slug of [DEPENDENCE]) {
    for (const heading of manuscript(slug).filter((block) => block.type === "heading")) {
      assert.ok(heading.inlines.every((inline) => inline.type !== "math"), `${slug}: ${heading.source}`);
      assert.doesNotMatch(formatArticleHeading(heading).text, /\\|\$|[{}]/u);
    }
  }
  const mathematical = parseResearchMarkdown("### 2.4 An expression $`\\frac{a}{b}`$")[0];
  assert.throws(() => formatArticleHeading(mathematical), /reviewed plain-text label/u, "Notation must not silently lose its mathematical structure in the directory.");
});

test("subsections keep their source numbers, an unnumbered subsection stays unnumbered, and a misplaced number stops the build", () => {
  const unnumbered = parseResearchMarkdown("## 7. Evidence\n\n### 7.1. Data\n\n### Verification duties\n\n### 7.2. Results");
  const contextual = formatArticleHeadings(unnumbered);
  const [, data, duties, results] = unnumbered;
  assert.equal(contextual.get(data.id).text, "7.1. Data");
  assert.equal(contextual.get(duties.id).text, "Verification duties");
  assert.equal(contextual.get(duties.id).sourceNumber, undefined);
  assert.equal(contextual.get(results.id).text, "7.2. Results");
  assert.equal(buildArticleHeadingMap(unnumbered).get("7.2").id, results.id);
  assert.throws(() => formatArticleHeadings(parseResearchMarkdown("## 7. Evidence\n\n### 6.1. Data")), /does not belong to its preceding chapter/u);
  const dependence = manuscript(DEPENDENCE);
  const sourceMap = buildArticleHeadingMap(dependence);
  assert.equal(sourceMap.get("3.1").id, dependence.find((block) => block.type === "heading" && block.source.startsWith("### 3.1 ")).id);
  assert.equal(sourceMap.get("3.1").text, "3.1 Local transport and marginal compensation");
  assert.equal(sourceMap.get("5").text, "5. Analytical illustrations and financial implications");
  assert.equal(sourceMap.get("4.2").displayNumber, "4.2");
  for (const slug of [DEPENDENCE]) {
    const blocks = manuscript(slug);
    const context = formatArticleHeadings(blocks);
    assert.equal(context.size, blocks.filter((block) => block.type === "heading").length);
    for (const heading of blocks.filter((block) => block.type === "heading")) {
      assert.deepEqual(context.get(heading.id), formatArticleHeading(heading), `${slug}: headings follow their source subsection sequence.`);
    }
  }
});

test("external sections, existing citation labels, equation and theorem numbers remain untouched", () => {
  for (const slug of [DEPENDENCE]) {
    const blocks = manuscript(slug);
    const map = buildArticleHeadingMap(blocks);
    const paragraphs = blocks.filter((block) => block.type === "paragraph" && /Section \d/u.test(block.source));
    assert.ok(paragraphs.length > 0);
    for (const block of paragraphs) assert.deepEqual(linkArticleSectionReferences(block.inlines, slug, map), block.inlines);
    const specimen = parseResearchMarkdown("Theorem 4.1 and equation (4.1); Section 7.3 of an unspecified paper. $`x_{7.3}=1`$ [Section 3.3](https://example.com/paper)")[0].inlines;
    assert.deepEqual(linkArticleSectionReferences(specimen, slug, map), specimen);
  }
});

test("linking is limited to audited article contexts and never changes mathematical tokens", () => {
  const blocks = manuscript(DEPENDENCE);
  const map = buildArticleHeadingMap(blocks);
  for (const block of blocks.filter((entry) => entry.type === "paragraph" && /Section \d/u.test(entry.source))) {
    const linked = linkArticleSectionReferences(block.inlines, "unreviewed-source", map);
    assert.deepEqual(linked, block.inlines);
    assert.deepEqual(linked.filter((inline) => inline.type === "math"), block.inlines.filter((inline) => inline.type === "math"));
  }
});
