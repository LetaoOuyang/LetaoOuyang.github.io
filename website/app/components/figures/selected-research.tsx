import { Dot, Figure, Legend, Mark, Plot, Tx, linear, styles as kit } from "./kit";
import styles from "./Figures.module.css";

/* Critical Dependence Stress: the benchmark's headline comparison. The
   prediction is a single budget, the proved critical budget a band, and the
   gap between them the result. */
function DependenceBudgetRuler() {
  const x = linear(0, 0.32);
  const y = linear(0, 1);
  const slope = 5 / 32;
  const [low, high] = [13 / 64, 29 / 96];
  return (
    <Figure
      id="dependence-budget"
      className={styles.ruler}
      title="Uniform benchmark: the critical budget against its initial-slope prediction"
      caption="Independent uniform losses on $[0,2]^3$ with $\beta=1$, $p=1/2$ and $\gamma=(1,1,2)$. The proved critical budget lies at least 30% beyond the reversal that the exact initial slope predicts."
    >
      <Plot
        label="Rescaled stress budget. Initial-slope extrapolation reaches zero at 5/32; the proved critical budget lies between 13/64 and 29/96, at least 30% beyond it."
        x={x}
        y={y}
        height="clamp(224px, 42cqi, 244px)"
        inset={{ top: 4, left: 14, right: 14 }}
        xTicks={[0, 0.1, 0.2, 0.3].map((at) => ({ at, label: at === 0 ? "0" : at < 0.15 ? at.toFixed(1) : <span className={styles.wideOnly}>{at.toFixed(1)}</span>, edge: at === 0 ? "start" as const : undefined }))}
        yTicks={[{ at: 0, label: "", solid: true }]}
        xGrid={false}
        xTitle="Rescaled stress budget $s$"
      >
        <span className={`${styles.budgetBand} ${kit.fade}`} data-tip={"Proved critical budget s*\n[13/64, 29/96] = [0.203125, 0.302083…]"} style={{ left: `${x(low)}%`, width: `${x(high) - x(low)}%` }} />
        <span className={styles.budgetBar} style={{ left: `${x(low)}%`, width: `${x(high) - x(low)}%` }} />
        <span className={styles.budgetRule} style={{ left: `${x(slope)}%` }} />
        <span className={`${styles.budgetGap} ${kit.fade}`} style={{ left: `${x(slope)}%`, width: `${x(low) - x(slope)}%`, top: `${100 - y(0.36)}%` }} />
        {/* Every label keeps inside the region it names, each of its lines on
            one line. The gain stands over its arrow where the gap holds it, and
            left of the rule, at the arrow, where it does not. Where the band
            holds its name, the rule and the band are named in place, each
            value beneath its name; where it does not, a key beneath the plot
            names them, and the band's endpoints stand under the bar's ends, in
            place of the 0.2 and 0.3 ticks. */}
        <Mark left={(x(slope) + x(low)) / 2} top={100 - y(0.36)} anchor="bottom" tone="accent" strong className={`${kit.fade} ${styles.wideOnly}`}>+30%</Mark>
        <Mark left={x(slope)} top={100 - y(0.36)} anchor="right" tone="accent" strong className={`${kit.fade} ${styles.narrowOnly}`}>+30%</Mark>
        <Dot left={x(slope)} top={100} tone="ink" tip={"Initial-slope extrapolation\ns = 5/32 = 0.15625"} />
        <Mark left={x(slope)} top={0} anchor="top-right" knockout={false} className={`${styles.budgetLabel} ${styles.budgetLabelEnd} ${styles.wideOnly}`}><><span className={styles.labelLine}>Initial-slope extrapolation</span><span className={styles.labelLine}><Tx>$5/32$</Tx></span></></Mark>
        <Mark left={x(low)} top={0} anchor="top-left" tone="accent" knockout={false} className={`${styles.budgetLabel} ${styles.wideOnly}`}><><span className={styles.labelLine}>Proved critical budget</span><span className={styles.labelLine}><Tx>$[13/64,29/96]$</Tx></span></></Mark>
        <Mark left={x(low)} top={100} anchor="top" tone="accent" className={styles.narrowOnly}>$13/64$</Mark>
        <Mark left={x(high)} top={100} anchor="top" tone="accent" className={styles.narrowOnly}>$29/96$</Mark>
      </Plot>
      <div className={styles.narrowOnly}><Legend items={[{ label: "Initial-slope extrapolation, $5/32$", tone: "ink", shape: "dash" }, { label: "Proved critical budget", tone: "accent", shape: "tint" }]} /></div>
    </Figure>
  );
}

export const selectedResearchFigures = {
  "dependence-budget": DependenceBudgetRuler,
} as const;
