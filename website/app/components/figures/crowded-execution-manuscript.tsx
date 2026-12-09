import type { ReactNode } from "react";
import { Dot, Figure, Legend, Mark, Plot, Tx, linear, logarithmic, styles as kit, wraps, type Crosshair, type Scale } from "./kit";
import { crowdRates, regularizingCosts } from "./crowded-execution-data";
import { anarchy, betaCdf, betaDensity, exponent, standstill } from "./power-kernel";
import styles from "./Figures.module.css";

/* The four figures of "Crowded Execution under Singular Price Impact", drawn
   natively from the formulas that produced the manuscript images
   (computation/code/figures.py in LetaoOuyang/RESEARCH-Crowded-Execution-under-Singular-Price-Impact
   at the pinned source commit): Figures 1–3 evaluate the closed forms of the
   power kernel G(t) = t^-γ, Figure 4 plots the values of the repository's
   discretized games (crowded-execution-data.ts). Captions stay the manuscript's own. */

export type ManuscriptFigureProps = {
  manuscript: { anchor?: string; captionId: string; attributes: Record<string, string | number> };
  caption: ReactNode;
};

type Tone = "ink" | "accent" | "sky" | "steel" | "mist" | "green";
type Points = ReadonlyArray<readonly [number, number]>;

/* ---------- Drawing ---------- */

const fixed = (value: number) => value.toFixed(3);

/** An SVG path in the 0–100 curve layer (y measured upward), cut where it leaves the plot's vertical range. */
function clipped(points: Points, x: Scale, y: Scale) {
  let d = "";
  let previous: readonly [number, number] | undefined;
  let open = false;
  for (const [a, b] of points) {
    const point = [x(a), y(b)] as const;
    if (!Number.isFinite(point[1])) { previous = undefined; open = false; continue; }
    const inside = point[1] >= 0 && point[1] <= 100;
    if (previous) {
      const before = previous[1] >= 0 && previous[1] <= 100;
      if (before !== inside) {
        const edge = (inside ? previous[1] : point[1]) > 100 ? 100 : 0;
        const t = (edge - previous[1]) / (point[1] - previous[1]);
        d += `${inside ? " M" : " L"}${fixed(previous[0] + t * (point[0] - previous[0]))},${fixed(100 - edge)}`;
        open = inside;
      }
    }
    if (inside) { d += `${open ? " L" : " M"}${fixed(point[0])},${fixed(100 - point[1])}`; open = true; }
    previous = point;
  }
  return d.trim();
}

function Curve({ points, x, y, tone, dash, dotted }: { points: Points; x: Scale; y: Scale; tone: Tone; dash?: boolean; dotted?: boolean }) {
  return <path className={kit[tone]} data-dash={dash ? "" : undefined} data-dotted={dotted ? "" : undefined} d={clipped(points, x, y)} />;
}

/** Times in (0, 1), dense near both ends, where the densities change fastest. */
const TIMES = Array.from({ length: 479 }, (_, index) => (1 - Math.cos((Math.PI * (index + 1)) / 480)) / 2);
// The plot area is the height less 100px of ticks and axis names: 150px where the
// panels stack, 190px where they stand side by side.
const PANEL_HEIGHT = "clamp(250px, 54cqi, 290px)";
const unitTicks = [0, 0.5, 1].map((at) => ({ at, label: at === 0.5 ? "0.5" : String(at), edge: at === 0 ? "start" as const : at === 1 ? "end" as const : undefined }));
const decade = (power: number) => (power === 0 ? "1" : power === 1 ? "10" : `$10^{${power}}$`);
const decades = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, index) => ({ at: 10 ** (from + index), label: <Tx>{decade(from + index)}</Tx> }));

/** A panel: its title, then its drawing with any key beneath it, the two rows that side-by-side panels share. */
function Panel({ title, children, wide }: { title: string; children: ReactNode; wide?: boolean }) {
  return (
    <div className={wide ? `${styles.panel} ${styles.panelWide}` : styles.panel}>
      <p className={styles.panelTitle} {...wraps}><Tx>{title}</Tx></p>
      <div>{children}</div>
    </div>
  );
}

/* ---------- Figure 1: the family m_θ ---------- */

const GAMMA = 0.42;
// Line styles in (b) match those in (a): early schedules in the accent, late ones in sky, the solo schedule in ink.
const FAMILY = [
  { theta: 0, name: "$m_0$", tone: "sky", dash: false },
  { theta: 1 / 6, name: "$m_{1/6}$", tone: "sky", dash: true },
  { theta: 1, name: "$m_1$", tone: "ink", dash: false },
  { theta: 6, name: "$m_6$", tone: "accent", dash: true },
  { theta: Infinity, name: "$m_\\infty$", tone: "accent", dash: false },
] as const;

function FamilyFigure({ manuscript, caption }: ManuscriptFigureProps) {
  const x = linear(0, 1);
  const rate = logarithmic(0.2, 8);
  const share = linear(0, 1);
  const shapes = FAMILY.map((member) => {
    const p = exponent(GAMMA, member.theta);
    return { ...member, density: (u: number) => betaDensity(u, p, 1 + GAMMA - p), cdf: (u: number) => betaCdf(u, p, 1 + GAMMA - p) };
  });
  const [late, , solo, , early] = shapes;
  // The four schedules beside the solo one run within a few pixels of each other
  // over most of the horizon, so a key names them; the solo schedule is named
  // above the middle of the horizon, where it stands alone.
  return (
    <Figure
      id="crowded-family"
      caption={caption}
      manuscript={manuscript}
      legend={shapes.filter((member) => member !== solo).map((member) => ({ label: member.name, tone: member.tone, shape: member.dash ? "dash" as const : "line" as const }))}
    >
      <div className={styles.panels}>
        <Panel title="(a) Trading rates">
          <Plot
            label="Densities of the equilibrium measures m theta for the power kernel t to the power minus 0.42, on a logarithmic scale, for theta = 0, 1/6, 1, 6 and infinity: theta = 0 and 1/6 trade late, theta = 6 and infinity early, and theta = 1 is symmetric about the middle of the horizon."
            x={x}
            y={rate}
            height={PANEL_HEIGHT}
            xTicks={unitTicks}
            yTicks={[0.5, 1, 2, 5].map((at) => ({ at, label: String(at) }))}
            yTitle="Density of $m_\theta$"
            xTitle="Time $t/T$"
            curves={<>{shapes.map((member) => <Curve key={member.name} points={TIMES.map((u) => [u, member.density(u)] as const)} x={x} y={rate} tone={member.tone} dash={member.dash} />)}</>}
          >
            <Mark left={x(0.5)} top={100 - rate(solo.density(0.5))} anchor="bottom">{solo.name}</Mark>
          </Plot>
        </Panel>
        <Panel title="(b) Cumulative schedules">
          <Plot
            label="Cumulative schedules m theta of [0, t] for the same five values of theta, against the uniform schedule on the diagonal: theta = infinity executes most of the inventory early, theta = 0 late, and theta = 1 crosses the diagonal at the middle of the horizon."
            x={x}
            y={share}
            height={PANEL_HEIGHT}
            xTicks={unitTicks}
            yTicks={[0, 0.5, 1].map((at) => ({ at, label: at === 0.5 ? "0.5" : String(at) }))}
            yTitle="Fraction executed"
            xTitle="Time $t/T$"
            curves={<>
              <path className={kit.mist} d={clipped([[0, 0], [1, 1]], x, share)} />
              {shapes.map((member) => <Curve key={member.name} points={[[0, 0], ...TIMES.map((u) => [u, member.cdf(u)] as const), [1, 1]]} x={x} y={share} tone={member.tone} dash={member.dash} />)}
            </>}
          >
            <Mark left={x(0.16)} top={100 - share(0.8)} anchor="center" tone="accent" knockout={false}>{early.name}</Mark>
            <Mark left={x(0.84)} top={100 - share(0.2)} anchor="center" tone="sky" knockout={false}>{late.name}</Mark>
          </Plot>
        </Panel>
      </div>
    </Figure>
  );
}

/* ---------- Figure 2: the price of anarchy ---------- */

// The four curves run too close together to be named beside them, so a key names them.
const CROWDS = [
  { n: 2, name: "Two traders", tone: "steel" },
  { n: 6, name: "Six traders", tone: "accent" },
  { n: 20, name: "Twenty traders", tone: "sky" },
  { n: Infinity, name: "Large-crowd limit", tone: "ink" },
] as const;

function AnarchyFigure({ manuscript, caption }: ManuscriptFigureProps) {
  const x = linear(0, 1);
  const y = linear(1, 2.04);
  const gammas = Array.from({ length: 199 }, (_, index) => 0.005 + index * 0.005);
  const samples = Array.from({ length: 49 }, (_, index) => (index + 1) / 50);
  const crosshair: Crosshair = {
    x: samples.map((gamma) => x(gamma)),
    heading: samples.map((gamma) => `γ = ${gamma.toFixed(2)}`),
    series: CROWDS.map((crowd) => ({
      name: crowd.n === Infinity ? "N = ∞" : `N = ${crowd.n}`,
      tone: crowd.tone,
      y: samples.map((gamma) => y(anarchy(gamma, crowd.n))),
      value: samples.map((gamma) => anarchy(gamma, crowd.n).toFixed(3)),
    })),
  };
  // The band's name stands on the tint, between the grid lines at 1.8 and 2,
  // above every curve: the plot draws no vertical grid, so no line runs through it.
  return (
    <Figure id="crowded-poa" caption={caption} manuscript={manuscript} legend={CROWDS.map((crowd) => ({ label: crowd.name, tone: crowd.tone, shape: "line" as const }))}>
      <Plot
        label="Price of anarchy for the power kernel against the decay exponent gamma from 0 to 1, for N = 2, 6, 20 and infinity: each curve starts at its bound 2N/(N+1) as gamma tends to zero (4/3, 12/7, 40/21 and 2) and falls to one as gamma tends to one. A shaded band marks the measured exponents from 0.12 to 0.48."
        x={x}
        y={y}
        height="clamp(260px, 56cqi, 330px)"
        xGrid={false}
        xTicks={[0, 0.2, 0.4, 0.6, 0.8, 1].map((at) => ({ at, label: at === 0 || at === 1 ? String(at) : at.toFixed(1), edge: at === 0 ? "start" as const : at === 1 ? "end" as const : undefined }))}
        yTicks={[1, 1.2, 1.4, 1.6, 1.8, 2].map((at) => ({ at, label: at.toFixed(1), solid: at === 1 }))}
        yTitle="Nash cost / cooperative cost"
        xTitle="Decay exponent $\gamma$"
        crosshair={crosshair}
        curves={<>
          {CROWDS.map((crowd) => <Curve key={crowd.n} points={gammas.map((gamma) => [gamma, anarchy(gamma, crowd.n)] as const)} x={x} y={y} tone={crowd.tone} />)}
          {CROWDS.map((crowd) => {
            const bound = crowd.n === Infinity ? 2 : (2 * crowd.n) / (crowd.n + 1);
            return <path key={`bound-${crowd.n}`} className={kit[crowd.tone]} data-thick="" d={clipped([[0, bound], [0.025, bound]], x, y)} />;
          })}
        </>}
      >
        <span className={styles.exponentBand} style={{ left: `${x(0.12)}%`, width: `${x(0.48) - x(0.12)}%` }} />
        <Mark left={x(0.12)} top={100 - y(1.9)} anchor="left" tone="accent" knockout={false}>Measured exponents</Mark>
      </Plot>
    </Figure>
  );
}

/* ---------- Figure 3: the standstill game ---------- */

const STANDSTILL_N = 6;
const EXPONENTS = [
  { gamma: 0.26, tone: "ink", shape: undefined },
  { gamma: 0.42, tone: "sky", shape: "triangle" },
  { gamma: 0.48, tone: "steel", shape: undefined },
] as const;

/** The cumulative schedule of a lone defector: b + (N − 1) dm_θ/dθ at θ = 1, integrated over [0, t]. */
function loneDefector(gamma: number, n: number) {
  const b = (1 + gamma) / 2;
  const slope = -1 / (2 * Math.PI * Math.tan((Math.PI * gamma) / 2));
  const steps = 2400;
  const points: [number, number][] = [[0, 0]];
  let total = 0;
  let previous = 0;
  // In s with t = (1 − cos πs)/2 the integrand stays bounded at both ends.
  for (let index = 1; index <= steps; index += 1) {
    const s = index / steps;
    const t = (1 - Math.cos(Math.PI * s)) / 2;
    const value = index === steps ? 0 : betaDensity(t, b, b) * (1 + (n - 1) * slope * Math.log(t / (1 - t))) * (Math.PI / 2) * Math.sin(Math.PI * s);
    total += ((previous + value) / 2) / steps;
    previous = value;
    if (index % 6 === 0) points.push([t, total]);
  }
  return points;
}

function StandstillFigure({ manuscript, caption }: ManuscriptFigureProps) {
  const time = linear(0, 1);
  const executed = linear(0, 1.6);
  const b = (1 + GAMMA) / 2;
  const p3 = exponent(GAMMA, 3);
  const p6 = exponent(GAMMA, STANDSTILL_N);
  const schedules = [
    { key: "committed", tone: "accent" as const, points: TIMES.map((u) => [u, betaCdf(u, b, b)] as const) },
    { key: "one", tone: "ink" as const, points: loneDefector(GAMMA, STANDSTILL_N) },
    { key: "three", tone: "sky" as const, dash: true, points: TIMES.map((u) => [u, ((STANDSTILL_N - 1) * betaCdf(u, p3, 1 + GAMMA - p3) - (STANDSTILL_N - 3) * betaCdf(u, b, b)) / 2] as const) },
    { key: "nash", tone: "steel" as const, dotted: true, points: TIMES.map((u) => [u, betaCdf(u, p6, 1 + GAMMA - p6)] as const) },
  ];
  const defectors = linear(0.6, 6.4);
  const costs = linear(0, 2);
  const ks = [1, 2, 3, 4, 5, 6];
  const traders = linear(2, 20);
  const relative = linear(-3.1, 2.4);
  const ns = Array.from({ length: 19 }, (_, index) => index + 2);
  // In (b) and (c) the curves of the three exponents run too close to be named
  // beside them, so a key names each exponent and the labels name the two groups:
  // the committed traders above, the defectors below.
  return (
    <Figure id="crowded-standstill" caption={caption} manuscript={manuscript}>
      <div className={styles.panels}>
        <Panel title="(a) Schedules, $N=6$">
          <Plot
            label="Cumulative schedules for six traders and gamma = 0.42: the committed traders follow the solo schedule m1; a lone defector sells up to about one and a half times her inventory before buying the excess back; three defectors overshoot slightly; the Nash schedule m6 is dotted."
            x={time}
            y={executed}
            height={PANEL_HEIGHT}
            xTicks={unitTicks}
            yTicks={[0, 0.5, 1, 1.5].map((at) => ({ at, label: String(at), solid: at === 1 }))}
            yTitle="Fraction executed"
            xTitle="Time $t/T$"
            curves={<>{schedules.map((schedule) => <Curve key={schedule.key} points={schedule.points} x={time} y={executed} tone={schedule.tone} dash={schedule.dash} dotted={schedule.dotted} />)}</>}
          />
          <Legend items={[
            { label: "Committed, $m_1$", tone: "accent", shape: "line" },
            { label: "One defector", tone: "ink", shape: "line" },
            { label: "Three defectors", tone: "sky", shape: "dash" },
            { label: "Nash schedule, $m_6$", tone: "steel", shape: "dotted" },
          ]} />
        </Panel>
        <Panel title="(b) Costs, $N=6$">
          <Plot
            label="Costs relative to full cooperation against the number of defectors K from 1 to 6, for six traders and gamma = 0.26 and 0.42: the defectors' cost rises with K from below one, the committed traders' cost stays above one."
            x={defectors}
            y={costs}
            height={PANEL_HEIGHT}
            xTicks={ks.map((at) => ({ at, label: String(at) }))}
            yTicks={[0, 0.5, 1, 1.5, 2].map((at) => ({ at, label: String(at), solid: at === 1 }))}
            yTitle="Cost / cooperative cost"
            xTitle="Number of defectors $K$"
            curves={<>
              {EXPONENTS.slice(0, 2).map((entry) => {
                const values = ks.map((k) => standstill(entry.gamma, STANDSTILL_N, k));
                return (
                  <g key={entry.gamma}>
                    <Curve points={ks.map((k, index) => [k, values[index][0]] as const)} x={defectors} y={costs} tone={entry.tone} />
                    <Curve points={ks.slice(0, -1).map((k, index) => [k, values[index][1]] as const)} x={defectors} y={costs} tone={entry.tone} dash />
                  </g>
                );
              })}
            </>}
          >
            {EXPONENTS.slice(0, 2).flatMap((entry) => ks.flatMap((k) => {
              const [defector, committed] = standstill(entry.gamma, STANDSTILL_N, k);
              const tip = (who: string, value: number) => `${who}, γ = ${entry.gamma}, K = ${k}\n${value.toFixed(3)}`;
              return [
                <Dot key={`d-${entry.gamma}-${k}`} left={defectors(k)} top={100 - costs(defector)} tone={entry.tone} shape={entry.shape} tip={tip("Defector", defector)} />,
                ...(Number.isFinite(committed) ? [<Dot key={`c-${entry.gamma}-${k}`} left={defectors(k)} top={100 - costs(committed)} tone={entry.tone} shape={entry.shape} ring={entry.shape === undefined} tip={tip("Committed", committed)} />] : []),
              ];
            }))}
            <Mark left={defectors(3)} top={100 - costs(1.75)} anchor="center">Committed</Mark>
            <Mark left={defectors(2.2)} top={100 - costs(0.4)} anchor="left">Defectors</Mark>
          </Plot>
          <Legend items={[
            { label: "Exponent 0.26", tone: "ink", shape: "dot" },
            { label: "Exponent 0.42", tone: "sky", shape: "triangle" },
          ]} />
        </Panel>
        <Panel title="(c) One defector" wide>
          <Plot
            label="A single defector among N traders, N from 2 to 20, for gamma = 0.26, 0.42 and 0.48: her cost relative to full cooperation falls and turns negative as N grows, while the committed traders' cost stays a little above one."
            x={traders}
            y={relative}
            height="clamp(270px, 54cqi, 320px)"
            xTicks={[2, 5, 10, 15, 20].map((at) => ({ at, label: String(at), edge: at === 2 ? "start" as const : at === 20 ? "end" as const : undefined }))}
            yTicks={[-3, -2, -1, 0, 1, 2].map((at) => ({ at, label: at < 0 ? `−${-at}` : String(at), solid: at === 0 || at === 1 }))}
            yTitle="Cost / cooperative cost"
            xTitle="Number of traders $N$"
            curves={<>
              {EXPONENTS.map((entry) => {
                const values = ns.map((n) => standstill(entry.gamma, n, 1));
                return (
                  <g key={entry.gamma}>
                    <Curve points={ns.map((n, index) => [n, values[index][0]] as const)} x={traders} y={relative} tone={entry.tone} />
                    <Curve points={ns.map((n, index) => [n, values[index][1]] as const)} x={traders} y={relative} tone={entry.tone} dash />
                  </g>
                );
              })}
            </>}
          >
            <Mark left={traders(2)} top={100 - relative(1.95)} anchor="left">Committed</Mark>
            <Mark left={traders(12)} top={100 - relative(standstill(0.26, 12, 1)[0])} anchor="below-left">Lone defector</Mark>
          </Plot>
          <Legend items={EXPONENTS.map((entry) => ({ label: `Exponent ${entry.gamma}`, tone: entry.tone, shape: "line" as const }))} />
        </Panel>
      </div>
    </Figure>
  );
}

/* ---------- Figure 4: the singular game as a limit ---------- */

const oddDecades = (last: "end" | undefined) => [-5, -3, -1].map((power) => ({ at: 10 ** power, label: <Tx>{decade(power)}</Tx>, edge: power === -5 ? "start" as const : power === -1 ? last : undefined }));

function RegularizationFigure({ manuscript, caption }: ManuscriptFigureProps) {
  const time = logarithmic(1e-5, 0.5);
  const rate = logarithmic(0.4, 1000);
  const p = exponent(GAMMA, STANDSTILL_N);
  const singular = Array.from({ length: 121 }, (_, index) => 10 ** (-5 + (index / 120) * (5 + Math.log10(0.5))))
    .map((t) => [t, betaDensity(t, p, 1 + GAMMA - p)] as const);
  const epsilon = logarithmic(1e-5, 0.1);
  const cost = logarithmic(3e-5, 1);
  return (
    <Figure id="crowded-regularization" caption={caption} manuscript={manuscript}>
      <div className={styles.panels}>
        <Panel title="(a) Crowd schedule, $N=6$">
          <Plot
            label="Trading rate of the crowd schedule for six traders against t/T from 0.00001 to 0.5, both axes logarithmic: the singular schedule is dotted; with rate cost epsilon = 0.01 or 0.0001 and no shift the regularized rates follow it except near the start; with the shifted kernel and delta = epsilon = 0.001 the rate concentrates in an initial layer of width of order delta."
            x={time}
            y={rate}
            height={PANEL_HEIGHT}
            xTicks={oddDecades(undefined)}
            yTicks={decades(0, 3)}
            yTitle="Trading rate of the crowd schedule"
            xTitle="Time $t/T$"
            curves={<>
              <Curve points={crowdRates.rateCost2} x={time} y={rate} tone="steel" />
              <Curve points={crowdRates.rateCost4} x={time} y={rate} tone="sky" />
              <Curve points={crowdRates.shifted} x={time} y={rate} tone="accent" dash />
              <Curve points={singular} x={time} y={rate} tone="ink" dotted />
            </>}
          />
          <Legend items={[
            { label: "Singular schedule", tone: "ink", shape: "dotted" },
            { label: "Rate cost $10^{-2}$", tone: "steel", shape: "line" },
            { label: "Rate cost $10^{-4}$", tone: "sky", shape: "line" },
            { label: "Bounded kernel, $10^{-3}$", tone: "accent", shape: "dash" },
          ]} />
        </Panel>
        <Panel title="(b) Cost of the regularization, $\delta=0$">
          <Plot
            label="The regularizing cost epsilon times the integral of f squared against epsilon from 0.00001 to 0.1, both axes logarithmic: for the power kernel it falls in proportion to epsilon to a power below one for the crowd and the residual schedule; for the exponential kernel it levels off at about 0.53 for the crowd schedule and 0.125 for the residual schedule."
            x={epsilon}
            y={cost}
            height={PANEL_HEIGHT}
            xTicks={oddDecades("end")}
            yTicks={decades(-4, 0)}
            yTitle="Regularization cost $\varepsilon\int f^2$"
            xTitle="Rate-cost parameter $\varepsilon$"
            curves={<>
              <Curve points={regularizingCosts.power6} x={epsilon} y={cost} tone="ink" />
              <Curve points={regularizingCosts.power0} x={epsilon} y={cost} tone="sky" />
              <Curve points={regularizingCosts.exponential6} x={epsilon} y={cost} tone="accent" />
              <Curve points={regularizingCosts.exponential0} x={epsilon} y={cost} tone="accent" dash />
            </>}
          />
          <Legend items={[
            { label: "Power kernel, crowd", tone: "ink", shape: "line" },
            { label: "Power kernel, residual", tone: "sky", shape: "line" },
            { label: "Exponential kernel, crowd", tone: "accent", shape: "line" },
            { label: "Exponential kernel, residual", tone: "accent", shape: "dash" },
          ]} />
        </Panel>
      </div>
    </Figure>
  );
}

export const crowdedExecutionManuscriptFigures = {
  "crowded-family": FamilyFigure,
  "crowded-poa": AnarchyFigure,
  "crowded-standstill": StandstillFigure,
  "crowded-regularization": RegularizationFigure,
} as const;

