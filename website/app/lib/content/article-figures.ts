// The site's own figures for the nine full articles, keyed by article slug.
// Each figure follows one manuscript block, named by the opening of its source
// text (or, for a table, by its first header cell). `evidence` lists source text
// that every plotted value or label restates; the build fails if any of it is
// missing from the article.

type FigureAnchor = { paragraph: string } | { table: string };
type FigurePlacement = { figure: string; after: FigureAnchor; evidence: string[] };
type TableEmphasis = { table: string; row?: number; column?: number };

const articleFigures: Readonly<Record<string, readonly FigurePlacement[]>> = {
  "critical-dependence-stress-for-diversification-gains-under-fixed-marginals": [
    {
      figure: "dependence-budget",
      after: { paragraph: "How much of a portfolio's diversification benefit survives" },
      evidence: ["already $`30\\%`$ above the local-efficiency prediction $`5/32`$", "extrapolates its slope to $`J=5/32`$", "the critical budget lies in $`[13/64,29/96]`$", "$`\\gamma=(1,1,2)`$"],
    },
  ],
  "large-scale-domain-expert-feedback-governance-and-adaptive-review": [
    {
      figure: "residual-moment",
      after: { paragraph: "The first is the conditional Bernoulli variance" },
      evidence: ["m_i := E[(Y_i - f_i)^2 \\mid X_i] = q_i(1 - q_i) + (q_i - f_i)^2", "($`q_i \\approx 1`$) and the predictor recognizes this ($`f_i \\approx 1`$), then $`m_i \\approx 0`$", "($`q_i \\approx 0.5`$)"],
    },
    {
      figure: "audit-policies",
      after: { paragraph: "Three results hold everywhere in the envelope" },
      evidence: [
        "| Uniform sampling | 14.81% / 14.81% / 14.81% | 0.568 | Baseline |",
        "| Risk-first (probability proportional to $`f_i`$) | 3.00% / 11.56% / 43.33% | 0.657 | +33.8% |",
        "| Residual- and cost-aware (Section 3) | 7.89% / 19.37% / 21.84% | **0.515** | **-17.8%** |",
        "| Share of the batch | 60% | 30% | 10% |",
        "| Cost of an independent reference audit ($`c`$, routine = 1) | 1 | 1.5 | 3 |",
        "The audit budget is 2,000 cost units",
        "a sampling floor of $`\\pi_{\\min} = 3\\%`$",
      ],
    },
    {
      figure: "remediation-exchange",
      after: { paragraph: "Whenever $`\\Delta_k > \\Delta_i`$, the exchange strictly reduces delivered defect loss" },
      evidence: [
        "Two task groups of $`100`$ items each have initial error risks of $`0.40`$ and $`0.15`$",
        "$`0.30`$ ($`\\Delta_1 = 0.10`$) and $`0.01`$ ($`\\Delta_2 = 0.14`$)",
        "capacity is $`100`$ items",
        "$`100(0.30) + 100(0.15) = 45`$",
        "$`100(0.40) + 100(0.01) = 41`$",
        "**8.89%**",
      ],
    },
    {
      figure: "budget-frontier",
      after: { paragraph: "The last three rows are the exchange rate." },
      evidence: [
        "The total budget is 5,000 cost units",
        "| Risk-first for audits and for reviews | 3.00% / 11.56% / 43.33% | 0% / 67% / 100% | 0.657 | 320.9 |",
        "| Measurement rule of Section 3, then reviews by removable loss | 7.89% / 19.37% / 21.84% | 0% / 100% / 50% | 0.515 | 336.2 |",
        "| Joint rule at the precision of risk-first routing | 3.31% / 9.57% / 100% | 0% / 61% / 0% | 0.657 | **197.1** |",
        "| Joint rule at the precision of uniform sampling | 4.20% / 12.74% / 100% | 0% / 52% / 0% | 0.568 | **209.9** |",
        "| Joint rule with no precision ceiling | 3.00% / 3.00% / 100% | 0% / 75% / 0% | 1.035 | 174.9 |",
        "At the same budget and the same precision, the joint rule ships **38.6%** fewer defects than risk-first routing",
        "Choosing audits for measurement and then spending the rest on repair gives the best estimate in the table and ships more defects than the legacy policy",
        "Holding the estimate at 0.657 points costs 22 shipped defects relative to no ceiling, and tightening it to 0.568 costs 13 more.",
      ],
    },
  ],
  "financial-task-design-and-synthetic-data-engineering": [
    {
      figure: "rejection-cost",
      after: { table: "Simultaneous constraints" },
      evidence: [
        "| **1** | 3.9878% | 25.08 |",
        "| **2** | 0.1590% | 628.84 |",
        "| **4** | **0.0002529%** | **395,442.59** |",
        "$`\\epsilon = 0.05`$ residual standard deviations",
      ],
    },
    {
      figure: "label-flip",
      after: { paragraph: "• Near a diagnostic decision boundary" },
      evidence: [
        "\\Phi\\left(-\\frac{\\gamma}{s}\\right)",
        "$`\\gamma / s = 2`$, the error rate is **2.28%**",
        "$`\\gamma / s = 1`$, it is **15.87%**",
        "$`\\gamma / s = 0.25`$, it is **40.13%**",
      ],
    },
    {
      figure: "bridge-leakage",
      after: { paragraph: "3. **Evaluation and oracle information" },
      evidence: ["\\sigma^2(t - s)\\frac{T - t}{T - s}", "conditioning on $`X_T`$ halves the conditional variance", "**29.29% apparent reduction in RMSE**", "**Construction information ($`\\mathcal{F}_{\\text{gen}}`$):**", "**Permitted predictor filtration ($`\\mathcal{F}_s`$):**", "**Evaluation and oracle information ($`\\mathcal{F}_{\\text{eval}}`$):** outcomes realized after $`s`$"],
    },
  ],
  "general-reasoning-evaluation-and-layered-verification": [
    {
      figure: "ranking-reversal",
      after: { paragraph: "To see what this does to a score" },
      evidence: ["$`\\theta_A = 72\\%`$ and $`\\theta_B = 64\\%`$", "$`\\alpha_A = 4\\%`$ and $`\\alpha_B = 36\\%`$, with $`\\beta_A = \\beta_B = 0\\%`$", "$`s_A = 73.12\\%`$ and $`s_B = 76.96\\%`$"],
    },
    {
      figure: "grader-ceiling",
      after: { paragraph: "• *False rejection removes routes.*" },
      evidence: [
        "$`\\theta_A = 72\\%`$ and $`\\theta_B = 64\\%`$",
        "$`\\alpha_A = 4\\%`$ and $`\\alpha_B = 36\\%`$, with $`\\beta_A = \\beta_B = 0\\%`$",
        "\\theta_\\eta = \\frac{\\theta(1-\\beta)e^{\\eta} + \\theta\\beta}{\\big[\\theta(1-\\beta) + (1-\\theta)\\alpha\\big]e^{\\eta} + \\theta\\beta + (1-\\theta)(1-\\alpha)}",
        "The limit is the grader's positive predictive value at the starting policy, and the observed score goes to 100% along the way.",
        "| Observed score | 77.0% | 90.1% | 96.1% | 99.5% | 100% |",
        "| True validity | 64.0% | 74.9% | 79.9% | 82.7% | 83.2% |",
        "The policy can reach the grader's positive predictive value and no more: 83.2% for Model B",
        "A valid route that the grader always rejects loses its share of valid work at rate $`e^{-\\eta}`$.",
        "If two valid routes start equally common and the grader accepts only one, the other falls from 50% of valid work to 26.9%, 11.9% and 1.8% at $`\\eta = 1, 2, 4`$.",
      ],
    },
    {
      figure: "proof-obligations",
      after: { paragraph: "For feedback, I record the first failed obligation" },
      evidence: [
        "mark its descendant subgraph $`\\mathrm{desc}(v_j)`$ as unverified",
        "\\Gamma_q \\cup \\{v_j : j \\in \\mathrm{sink}(G)\\} \\vdash C_q",
      ],
    },
    {
      figure: "protocol-outcomes",
      after: { paragraph: "Certificate verification accepted 1,800 fewer invalid proofs" },
      evidence: [
        "| Final-answer matching only | 75.0% (accepts 1,800 flawed solutions) | 0.0% | 40.0% |",
        "| Strict reference-path matching | 0.0% | 50.0% (rejects 600 valid elimination proofs) | 100.0% |",
        "| Certificate verification | 0.0% | 0.0% | 100.0% |",
        "1,200 valid certificates, 2 per family",
        "2,400 submissions with controlled defects",
      ],
    },
  ],
  "evidence-verification-and-robust-comparison-in-investment-research": [
    {
      figure: "coverage-collapse",
      after: { paragraph: "• Set the shared bias" },
      evidence: [
        "$`b = 0.2`$ and independent noise to $`\\sigma = 1`$",
        "48.40% at $`n = 100`$ records and 0.000637% at $`n = 1{,}000`$",
        "$`0.2 + 1.96/\\sqrt{n}`$ gives 97.50% coverage",
      ],
    },
    {
      figure: "shared-error",
      after: { paragraph: "• Two companies have a nominal score difference" },
      evidence: ["nominal score difference of $`0.6`$ points", "sector-benchmark error in $`[-1, 1]`$", "$`[-1.4, 2.6]`$", "$`[0.6, 0.6]`$"],
    },
    {
      figure: "regret-scenarios",
      after: { paragraph: "Enumerating the eight scenarios" },
      evidence: [
        "$`\\theta \\in \\{-1, 1\\}`$",
        "$`z_1 \\in \\{-0.4, 0.4\\}`$, $`z_2 \\in \\{-0.2, 0.2\\}`$",
        "$`\\Delta_\\theta = 0.15\\theta + z_1 + 0.3\\theta z_2`$",
        "| 0.61 | 0 |",
        "| 0 | 0.61 |",
      ],
    },
  ],
  "autonomous-authority-in-space": [
    {
      figure: "risk-taxonomy",
      after: { paragraph: "The risk-risk taxonomy distinguishes" },
      evidence: ["An offset introduces the same type of harm to the same population; substitution changes the harm; transfer changes the population; transformation changes both.", "the countervailing effect is an offset", "the same class of physical harm is transferred to a different owner and potentially different service users"],
    },
    {
      figure: "two-thresholds",
      after: { paragraph: "The decision procedure this Article proposes therefore has two thresholds" },
      evidence: ["First, does the actor have authority to undertake the activity and impose the relevant exposure?", "Second, does the evidence justify delegating this class of action under these conditions?", "Evidence satisfying the second threshold cannot substitute for the first.", "the choice becomes advance-constrained action, a justified fallback, or withholding permission for the activity altogether"],
    },
    {
      figure: "collision-sequence",
      after: { paragraph: "The ESA spacecraft collision-avoidance challenge" },
      evidence: ["detecting and tracking objects, estimating their future states and uncertainty, screening conjunctions, selecting a response, coordinating where possible, executing the command, and evaluating the resulting trajectory", "used earlier conjunction data messages to predict the estimated risk in the final available message", "needs a policy-level assurance case beyond prediction performance"],
    },
  ],
  "small-states-and-the-governance-of-strategic-space-dependence": [
    {
      figure: "state-cases",
      after: { paragraph: "This comparison also changes the relevant policy alternatives" },
      evidence: ["New Zealand concerns permission: can the state apply its own assessment to an externally connected activity?", "Norway concerns operation: can cooperation deliver a function under specified national control?", "Luxembourg concerns informed commitment: can public institutions understand and govern what they have authorized?", "A licensing problem calls for usable standards and supervisory information; a service dependency calls for clarity about interruption and recovery; a procurement failure calls for credible requirements and financial scrutiny.", "More national hardware cannot solve all three."],
    },
  ],
  "who-may-choose-the-lesser-risk": [
    {
      figure: "evidence-tiers",
      after: { paragraph: "Evidence should therefore be organized by mechanism and strength" },
      evidence: ["Aerosol cooling has an established physical basis.", "Regional outcomes depend on deployment design and background conditions.", "Downstream welfare and geopolitical effects involve further uncertainties."],
    },
    {
      figure: "exit-paths",
      after: { paragraph: "This Article proposes separating three decisions" },
      evidence: ["who governs the program, who operates it, and what physical trajectory it follows", "temporary operation transfers to a previously designated public successor under a reviewed continuity plan", "A political decision to end SAI could initiate a tapering pathway evaluated against emissions and atmospheric conditions", "The conditions are substantial cooling, sudden cessation, and a sufficiently prolonged interruption."],
    },
  ],
  "mangrove-restoration-and-the-limits-of-compensatory-mitigation": [
    {
      figure: "evidentiary-chain",
      after: { paragraph: "Evidence about legal requirements and evidence about ecological performance" },
      evidence: ["runs from an applicable legal duty, through a changed decision and funded conduct, to altered site conditions, ecological responses, and durable functions", "A permit might require a tidal creek, a contractor might excavate it, monitoring might establish improved exchange, and recruitment might follow.", "Aerial photographs of canopy expansion cannot establish all of them.", "what would have happened without reconnection or with planting alone", "whether the same work would have occurred without that obligation, funding condition, or credible sanction", "including the habitat and management that would otherwise persist"],
    },
    {
      figure: "deep-bay",
      after: { paragraph: "Deep Bay supplies a reason to reject mangrove acreage" },
      evidence: [
        "Between 2000 and 2018, mapped mangrove coverage increased from 8 to 15 percent and other vegetation from 3 to 14 percent, while mudflat coverage declined from 56 to 43 percent.",
        "Among 42 bird species analyzed over 1998-2017, twelve declined significantly and nine increased.",
        "These are different observation windows and denominators, not a single causal time series.",
      ],
    },
    {
      figure: "san-tin-loss",
      after: { paragraph: "When development extinguishes an existing function" },
      evidence: ["at least nine months before pond filling", "Condition 9 linked pond filling to the commencement of construction of ecologically enhanced fishponds.", "it supplies no independent evidence that replacement functions are operating", "the measures available if enhancement falls behind"],
    },
  ],
};

const tableEmphasis: Readonly<Record<string, readonly TableEmphasis[]>> = {
  "large-scale-domain-expert-feedback-governance-and-adaptive-review": [{ table: "Audit policy", row: 2 }],
  "general-reasoning-evaluation-and-layered-verification": [{ table: "Acceptance protocol", row: 2 }],
  "evidence-verification-and-robust-comparison-in-investment-research": [{ table: "Verification query", row: 2 }],
};

// Manuscript figures drawn natively, keyed by the image path the manuscript
// cites. The dependence drawings evaluate the manuscript's formulas
// (LetaoOuyang/RESEARCH-Critical-Dependence-Stress-for-Diversification-Gains-under-Fixed-Marginals at the pinned commit:
// computation/code/generate_mechanism_figures.py and
// computation/calculations/plot_profiles_and_flows.py). `evidence` ties each drawing's labels,
// plotted functions and restated values to the article text, and the build
// fails if any is missing.
export const manuscriptFigures: Readonly<Record<string, { figure: string; evidence: string[] }>> = {
  "/assets/research/dependence/tail-layer-repair.png": {
    figure: "dependence-tail-layer",
    evidence: [
      "A layer with thickness and mass of order $`O(\\varepsilon)`$, transported over distances of order $`O(\\varepsilon)`$, incurs second-order cost.",
      "Their integrated absolute values give the compensation lower bound, with leading coefficients $`\\|j_i\\|_1`$",
      "\\mathcal C(\\alpha)=I(\\alpha)+\\sum_{i=1}^3\\gamma_i\\|j_i\\|_{L^1(I_i)}",
    ],
  },
  "/assets/research/dependence/corner-capacity.png": {
    figure: "dependence-corner",
    evidence: [
      "illustrated on $`I=I_3=[0,2]`$ for $`\\beta=7/4`$, $`v=15/4`$, $`\\delta=0.35`$",
      "The blue region $`E_\\delta`$ stays away from the diagonal",
      "Return sources lie in the hatched triangles",
      "with $`\\lambda=\\min f`$, $`\\Lambda=\\max f`$, and $`\\Delta=\\xi_+-\\xi_-`$, violate $`M_\\delta\\le N_1+N_2`$",
    ],
  },
  "/assets/research/dependence/budget-comparison.png": {
    figure: "dependence-envelopes",
    evidence: [
      "2s-5/16,&0\\le s\\le1/96,\\\\\ns-29/96,&1/96\\le s\\le29/96.",
      "\\overline F(s):=\\min\\left\\{2s-\\frac5{16},\\frac43s-\\frac{13}{48}\\right\\}",
      "The inset shows the exact initial interval $`[0,1/96]`$ in green. The dashed line extrapolates its slope to $`J=5/32`$, whereas the critical budget lies in $`[13/64,29/96]`$.",
      "The guaranteed linear segment $`[0,s_{\\rm lin}]`$",
    ],
  },
  "/assets/research/dependence/optimal-flow-shares.png": {
    figure: "dependence-flow-shares",
    evidence: [
      "for $`\\vartheta=0`$ (U, top) and $`\\vartheta=1/4`$ (D, bottom). The panels evaluate the explicit shares $`a,b,1-a-b`$",
      "all use the same scale from zero to one",
      "Blank regions lie outside $`D`$.",
    ],
  },
};

/** The native drawing for a manuscript image, after checking its evidence. */
export function manuscriptFigureFor(slug: string, src: string, source: string) {
  const entry = manuscriptFigures[src];
  if (!entry) throw new Error(`Manuscript image ${src} in ${slug} has no native drawing.`);
  for (const evidence of entry.evidence) {
    if (!source.includes(evidence)) throw new Error(`Figure ${entry.figure} in ${slug} restates text missing from the article: ${evidence}`);
  }
  return entry.figure;
}

function anchorMatches(anchor: FigureAnchor, block: { type: string; source?: string; text?: string; firstCell?: string }) {
  if ("table" in anchor) return block.type === "table" && (block.firstCell ?? "").startsWith(anchor.table);
  return block.type === "paragraph" && (block.source ?? block.text ?? "").trimStart().startsWith(anchor.paragraph);
}

/**
 * Resolve an article's figures to the block each follows. `source` is the
 * article's complete text, against which every evidence string is checked.
 */
export function placeFigures(slug: string, blocks: ReadonlyArray<{ type: string; source?: string; text?: string; firstCell?: string }>, source: string) {
  const placements = new Map<number, string[]>();
  for (const placement of articleFigures[slug] ?? []) {
    const matches = blocks.flatMap((block, index) => (anchorMatches(placement.after, block) ? [index] : []));
    if (matches.length !== 1) throw new Error(`Figure ${placement.figure} in ${slug} must follow exactly one block; found ${matches.length}.`);
    for (const evidence of placement.evidence) {
      if (!source.includes(evidence)) throw new Error(`Figure ${placement.figure} in ${slug} restates text missing from the article: ${evidence}`);
    }
    placements.set(matches[0], [...(placements.get(matches[0]) ?? []), placement.figure]);
  }
  return placements;
}

export function emphasisFor(slug: string, firstCell: string) {
  return (tableEmphasis[slug] ?? []).find((entry) => firstCell.startsWith(entry.table));
}
