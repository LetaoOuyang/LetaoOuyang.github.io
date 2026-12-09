import { Dot, Figure, Legend, Mark, Plot, Tx, linear, styles as kit } from "./kit";
import styles from "./Figures.module.css";

/* Crowded Execution: the cost of the race for six traders. The measured
   exponents give a band of equilibrium costs, the class of kernels a sharp
   bound, and the distance between them is the result's reach. */
function RaceRuler() {
  const x = linear(1, 2);
  const y = linear(0, 1);
  const [low, measured, high] = [1.12, 1.156, 1.289];
  const bound = 12 / 7;
  return (
    <Figure
      id="crowded-race"
      className={styles.ruler}
      title="The race's cost for six traders, against its sharp bound"
      caption="Total cost of six traders in equilibrium, relative to a coordinated sale. The band spans the three measured decay exponents, the dot marks $\gamma=0.42$, and the dashed rule is the sharp bound for all kernels."
    >
      <Plot
        label="Total cost relative to a coordinated sale, from 1 to 2. Six traders at the measured exponents: from 1.120 to 1.289, with 1.156 at gamma = 0.42; the bound 2N/(N+1) = 12/7 = 1.714 holds for every kernel in the class."
        x={x}
        y={y}
        height="clamp(224px, 42cqi, 244px)"
        inset={{ top: 4, left: 14, right: 14 }}
        xTicks={[1, 1.2, 1.4, 1.6, 1.8, 2].map((at) => ({ at, label: at === 1 || at === 2 ? String(at) : <span className={at === 1.2 || at === 1.8 ? styles.wideOnly : undefined}>{at.toFixed(1)}</span>, edge: at === 1 ? "start" as const : at === 2 ? "end" as const : undefined }))}
        yTicks={[{ at: 0, label: "", solid: true }]}
        xGrid={false}
        xTitle="Total cost / cooperative cost"
      >
        <span className={`${styles.raceBand} ${kit.fade}`} data-tip={"Six traders at the measured exponents\nγ = 0.48: 1.120, γ = 0.42: 1.156, γ = 0.26: 1.289"} style={{ left: `${x(low)}%`, width: `${x(high) - x(low)}%` }} />
        <span className={styles.raceBar} style={{ left: `${x(low)}%`, width: `${x(high) - x(low)}%` }} />
        <span className={styles.raceRule} style={{ left: `${x(bound)}%` }} />
        <Dot left={x(measured)} top={100} tone="accent" tip={"γ = 0.42, six traders\n1.156: 16% above coordination"} />
        {/* The dot's value stands on the tint, clear of the band's edges: from
            the dot where the band is wide, over the band's middle where it is
            narrow. */}
        <Mark left={x(measured)} top={100 - y(0.36)} anchor="bottom-left" tone="accent" strong knockout={false} className={`${kit.fade} ${styles.wideOnly}`}>+16%</Mark>
        <Mark left={(x(low) + x(high)) / 2} top={100 - y(0.36)} anchor="bottom" tone="accent" strong knockout={false} className={`${kit.fade} ${styles.narrowOnly}`}>+16%</Mark>
        {/* Where the plot holds their names, the band and the rule are named
            beside them, each value beneath its name: the band is narrower
            than its name, which stands on the open paper past its right edge.
            Where it does not, a key beneath the plot names them. */}
        <Mark left={x(high)} top={0} anchor="top-left" tone="accent" knockout={false} className={`${styles.raceLabel} ${styles.wideOnly}`}><><span className={styles.labelLine}>Measured exponents</span><span className={styles.labelLine}><Tx>$[1.120,1.289]$</Tx></span></></Mark>
        <Mark left={x(bound)} top={0} anchor="top-left" knockout={false} className={`${styles.raceLabel} ${styles.wideOnly}`}><><span className={styles.labelLine}>Sharp bound</span><span className={styles.labelLine}><Tx>$2N/(N+1)=12/7$</Tx></span></></Mark>
      </Plot>
      <div className={styles.narrowOnly}><Legend items={[{ label: "Measured exponents, $[1.120,1.289]$", tone: "accent", shape: "tint" }, { label: "Sharp bound, $12/7$", tone: "ink", shape: "dash" }]} /></div>
    </Figure>
  );
}

export const selectedResearchFigures = {
  "crowded-race": RaceRuler,
} as const;
