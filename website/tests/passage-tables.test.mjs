import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { formulasOf, numbersOf, placePassageTables, wordsOf } from "../app/lib/content/passage-tables.ts";
import { parseResearchMarkdown } from "../app/lib/content/research-markdown.ts";

// A manuscript passage that reports a list of results reads as a research
// table. The table restates its passage: the passage's formulas, whole and in
// order; every number the passage writes; only the passage's words in its title,
// heads and labels; a display's number in the row that presents it. The page
// keeps the words before and after the table as paragraphs, the figure that
// followed the passage follows the table, and the display's anchor moves to its row.

const read = (relative) => readFile(new URL(`../${relative}`, import.meta.url), "utf8");
const PAPERS = ["critical-dependence-stress-for-diversification-gains-under-fixed-marginals"];

async function article(slug) {
  const { markdown } = JSON.parse(await read(`content/selected-research/${slug}.json`));
  return { markdown, blocks: parseResearchMarkdown(markdown, { joinSoftLines: true }) };
}

test("every passage table restates its passage and resolves to one run of blocks", async () => {
  const expected = {};
  for (const slug of PAPERS) {
    const { markdown, blocks } = await article(slug);
    const tables = placePassageTables(slug, blocks, markdown);
    assert.deepEqual(tables.map((table) => table.id), expected[slug] ?? []);
    for (const table of tables) {
      // Every block of the passage keeps exactly one marker: the head paragraph's, the table's or a row's.
      const marked = [...table.blockRows.keys(), ...(table.head ? [table.start] : [])].sort((a, b) => a - b);
      assert.deepEqual(marked, Array.from({ length: table.end - table.start + 1 }, (_, index) => table.start + index));
    }
  }
});

test("the evidence helpers read formulas, numbers and words as the manuscript writes them", () => {
  assert.deepEqual(formulasOf("lies in $`h=1/64`$ and\n\n$$\n\\begin{gathered} x \\end{gathered} \\tag{1.3}\n$$"), [{ tex: "h=1/64", display: false }, { tex: "\n\\begin{gathered} x \\end{gathered} \\tag{1.3}\n", display: true }]);
  assert.deepEqual(numbersOf("a 10–20 range with 1,048,576 samples, $`0.03`$ aside"), ["10", "20", "1,048,576"]);
  assert.deepEqual(wordsOf("Standard errors of the Estimate"), ["standard", "error", "of", "the", "estimate"]);
});
