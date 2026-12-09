/* The closed forms of the power kernel G(t) = λt^-γ (λ = T = 1) that the figures of
   "Crowded Execution under Singular Price Impact" draw: the exponents p_θ and constants
   c_θ of Theorem 4.1, the price of anarchy, and the costs of the standstill game
   (Theorem 6.2, Proposition 6.4), as computation/code/figures.py evaluates them. */

const LANCZOS = [0.99999999999980993, 676.5203681218851, -1259.1392167224028, 771.32342877765313, -176.61502916214059, 12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7];

function logGamma(value: number): number {
  if (value < 0.5) return Math.log(Math.PI / Math.abs(Math.sin(Math.PI * value))) - logGamma(1 - value);
  const x = value - 1;
  let sum = LANCZOS[0];
  for (let index = 1; index < LANCZOS.length; index += 1) sum += LANCZOS[index] / (x + index);
  const t = x + 7.5;
  return 0.5 * Math.log(2 * Math.PI) + (x + 0.5) * Math.log(t) - t + Math.log(sum);
}

const logBeta = (a: number, b: number) => logGamma(a) + logGamma(b) - logGamma(a + b);

/** The continued fraction of the incomplete beta function (modified Lentz). */
function betaFraction(x: number, a: number, b: number) {
  const tiny = 1e-300;
  let c = 1;
  let d = 1 - ((a + b) * x) / (a + 1);
  d = 1 / (Math.abs(d) < tiny ? tiny : d);
  let h = d;
  for (let m = 1; m <= 300; m += 1) {
    const m2 = 2 * m;
    for (const term of [(m * (b - m) * x) / ((a + m2 - 1) * (a + m2)), (-(a + m) * (a + b + m) * x) / ((a + m2) * (a + m2 + 1))]) {
      d = 1 + term * d;
      d = 1 / (Math.abs(d) < tiny ? tiny : d);
      c = 1 + term / c;
      if (Math.abs(c) < tiny) c = tiny;
      h *= d * c;
    }
    if (Math.abs(d * c - 1) < 1e-14) break;
  }
  return h;
}

/** The regularized incomplete beta function I_x(a, b): the distribution function of Beta(a, b). */
export function betaCdf(x: number, a: number, b: number) {
  if (x <= 0) return 0;
  if (x >= 1) return 1;
  const front = Math.exp(a * Math.log(x) + b * Math.log(1 - x) - logBeta(a, b));
  return x < (a + 1) / (a + b + 2) ? (front * betaFraction(x, a, b)) / a : 1 - (front * betaFraction(1 - x, b, a)) / b;
}

export const betaDensity = (x: number, a: number, b: number) => Math.exp((a - 1) * Math.log(x) + (b - 1) * Math.log(1 - x) - logBeta(a, b));

/** The trigamma function ψ′, by recurrence and its asymptotic series. */
export function trigamma(value: number) {
  let x = value;
  let sum = 0;
  while (x < 8) { sum += 1 / (x * x); x += 1; }
  const inverse = 1 / (x * x);
  return sum + 1 / x + inverse / 2 + (inverse / x) * (1 / 6 - inverse * (1 / 30 - inverse * (1 / 42 - inverse / 30)));
}

/** The exponent p_θ of the equilibrium measure m_θ, the solution in (γ, 1] of θ sin π(p − γ) = sin πp. */
export const exponent = (gamma: number, theta: number) => (theta === Infinity ? gamma : gamma + Math.atan2(Math.sin(Math.PI * gamma), theta - Math.cos(Math.PI * gamma)) / Math.PI);
/** The constant c_θ = Γ(1 + γ) Γ(p_θ − γ) / Γ(p_θ) for λ = T = 1. */
export const constant = (gamma: number, theta: number) => {
  const p = exponent(gamma, theta);
  return Math.exp(logGamma(1 + gamma) + logGamma(p - gamma) - logGamma(p));
};
export const unitCost = (gamma: number, theta: number) => constant(gamma, theta) / (theta + 1);
export const anarchy = (gamma: number, n: number) => (n === Infinity ? (Math.PI * gamma) / Math.sin(Math.PI * gamma) : unitCost(gamma, n)) / unitCost(gamma, 1);

/**
 * The standstill game with n equal traders of whom k defect: the cost of a
 * defector and of a committed trader, each relative to the cooperative cost
 * nκ₁ (Theorem 6.2 and Proposition 6.4).
 */
export function standstill(gamma: number, n: number, k: number) {
  const c1 = constant(gamma, 1);
  const cooperative = (n * c1) / 2;
  if (k === 1) {
    const cot = 1 / Math.tan((Math.PI * gamma) / 2);
    const vartheta = (cot ** 2 * (trigamma(0.5) - trigamma((1 + gamma) / 2))) / (2 * Math.PI ** 2);
    return [1 - (vartheta * (n - 1) ** 2) / (2 * n), 1 + (vartheta * (n - 1)) / n] as const;
  }
  const ck = constant(gamma, k);
  const a = (n - 1) / (k - 1);
  const defector = c1 / 2 + a * (ck - c1) - a ** 2 * (ck / (k + 1) - c1 / 2);
  const committed = (k * a * (ck - c1)) / (k - 1) - ((a - 1) * c1) / 2;
  return [defector / cooperative, k < n ? committed / cooperative : Number.NaN] as const;
}
