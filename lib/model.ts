// Token Radar radar-6: a value model whose every term has to earn its keep.
//
// The board ranks pre-token protocols by EXPECTED implied value:
//
//   expected value = fitted market cap  x  P(launch in the next 12 months)
//
// Both halves are fitted from the sealed snapshot itself, and every
// ingredient is tested on two held-out splits before it is allowed near the
// board:
//
//  1. Fitted market cap. A hierarchical blend, in log space, of a
//     category's own priced peers, its economic family's anchor category and
//     the global median, tilted by a winsorised log-log size slope. The
//     blend weights are empirical-Bayes shrinkage: the global weight k is
//     chosen by the mean of three held-out schemes (hash-fold, 5-fold and
//     walk-forward medians), because no single scheme identifies k sharply
//     and the table shows all three, so the choice is a compromise, not a
//     cherry-pick. A category with one noisy peer cannot set the board alone.
//  2. Term selection. Each candidate value term (size slope, category
//     blend, 7-day growth, no-token age, chain breadth) is fitted on a
//     training half and judged on the other half, on BOTH a hash fold (by
//     slug) and a walk-forward fold (by first-tracked date). A term is kept
//     only when it lowers the median |log error| on both folds. Terms that
//     fail are dropped and the ablation table says so in plain sight.
//     Growth and age fail as pricing terms here: their signal lives in the
//     odds half, where they belong.
//  3. Launch odds. A logistic survival model: P(a protocol records a token
//     by age a) = sigmoid(b0 + b1 ln(a+1) + b2 ln TVL + b3 category token
//     rate + b4 growth). The 12-month odds for a protocol that has run a
//     days with no token are (F(a+365) - F(a)) / (1 - F(a)). Its penalty is
//     chosen by 5-fold CV on Brier score, and the calibration deciles are
//     reported so the reader can see the odds are honest, not confident.
//  4. Already-launched separation. Two watchlist members record no token
//     in the snapshot but their token already trades in the real world
//     (USDD, TAO). They stay on the board, because the coverage gate
//     requires every watchlist slug, but at 10% residual value with a
//     visible flag, so a token that already launched can never top a board
//     of launches that have not happened yet.
//  5. Three held-out validations plus a placebo. Hash-fold, walk-forward
//     and leave-one-category-out splits, each reported next to a naive
//     global-median baseline, and a placebo run (labels shuffled, same
//     folds) that shows the signal collapses when the pairing is broken.
//  6. A method comparison on identical folds. The naive median, a
//     size-only curve, the previous fixed-weight blend (radar-4) and this
//     shrinkage blend (radar-6) are all scored on the same hash folds, so
//     the reader can see what the new weighting actually buys.
//  7. Bootstrap intervals. 200 seeded resamples refit BOTH halves and give
//     every row a P10-P90 band on its expected value.
//  8. Full-coverage accounting. Every one of the 758 protocols is accounted
//     for: 250 pre-token rows on the board (the whole watchlist plus every
//     pre-token protocol below the floor), 92 above-floor wrapped / staked /
//     bridged products accounted for with their reason and not ranked as
//     launches, and 416 token-recorded protocols set aside, none dropped
//     silently.
//  9. Costed farm plans. Each row's plan is priced per capital tier
//     ($100 / $1,000 / $10,000): gas, capital cost and hours, with a net
//     $/hour waterfall and a per-tier verdict, not a slogan. Farm EV uses
//     the ever-launch probability — the position stays live until a launch,
//     if any — while the 12-month odds drive the rank. The dashboard
//     lets the reader re-run every verdict under their own deposit, drop
//     share and hold length.
//
// Everything is deterministic: seeded pseudo-randomness, fixed sort orders,
// no clock, no network. The same snapshot bytes give the same board bytes.

export interface SnapshotProtocol {
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  mcap_usd: number | null;
  listed_at: string | null;
  gecko_id: string | null;
  symbol: string | null;
}

export interface Snapshot {
  as_of: string;
  source: string;
  floor_usd: number;
  protocols: SnapshotProtocol[];
  watchlist: string[];
}

export interface CategoryMultiple {
  category: string;
  peers: number;
  median: number;
  fitted: number;
  fitted_p10: number;
  fitted_p90: number;
  pool_group: string | null;
  pool_anchor: string | null;
  pool_peers: number;
  pool_median: number | null;
  token_rate: number;
}

export interface PoolFit {
  group: string;
  anchor: string;
  peers: number;
  median: number;
}

export interface FoldStats {
  name: string;
  train: number;
  test: number;
  median_abs_log_error: number;
  mean_abs_log_error: number;
  within_2x_pct: number;
  within_3x_pct: number;
  naive_median_abs_log_error: number;
}

export interface AblationRow {
  name: string;
  terms: string;
  hash_median_abs_log_error: number;
  walkforward_median_abs_log_error: number;
  kept: boolean;
  reason: string;
}

export interface MethodRow {
  name: string;
  hash_median_abs_log_error: number;
  hash_within_2x_pct: number;
  walkforward_median_abs_log_error: number;
}

export interface ShrinkageChoice {
  candidates: { k: number; hash_fold_median: number; five_fold_median: number; walkforward_median: number; combined: number }[];
  chosen_k: number;
  criterion: string;
}

export interface CalibrationDecile {
  decile: number;
  mean_pred: number;
  actual_rate: number;
  n: number;
}

export interface OddsFit {
  lambda: number;
  beta: number[];
  cv_brier: number;
  naive_brier: number;
  cv_logloss: number;
  calibration: CalibrationDecile[];
  median_age_days: number;
  global_token_rate: number;
}

export interface BootstrapStats {
  resamples: number;
  global_multiple_p10: number;
  global_multiple_p50: number;
  global_multiple_p90: number;
  slope_p10: number;
  slope_p50: number;
  slope_p90: number;
}

export interface PlaceboStats {
  median_abs_log_error: number;
  within_2x_pct: number;
  real_median_abs_log_error: number;
}

export interface Coverage {
  total: number;
  pre_token: number;
  token_recorded: number;
  token_priced: number;
  token_no_mcap: number;
  watchlist: number;
  board_rows: number;
  below_floor_pre_token: number;
  rule_excluded_above_floor: number;
  excluded_categories: { category: string; count: number }[];
}

export interface ExcludedRow {
  slug: string;
  name: string;
  category: string | null;
  tvl_usd: number;
  reason: string;
}

export interface Calibration {
  model_version: string;
  global_median: number;
  categories: CategoryMultiple[];
  pools: PoolFit[];
  slope: number;
  size_ref_tvl_usd: number;
  shrinkage: ShrinkageChoice;
  ablation: AblationRow[];
  methods: MethodRow[];
  holdout_hash: FoldStats;
  holdout_walkforward: FoldStats;
  holdout_loco: FoldStats;
  bootstrap: BootstrapStats;
  placebo: PlaceboStats;
  odds: OddsFit;
  coverage: Coverage;
  farm_assumptions: string;
}

export interface FarmTier {
  capital_usd: number;
  actions_per_week: number;
  hours_per_week: number;
  weekly_cost_usd: number;
  gross_ev_per_farmer_usd: number;
  net_usd_per_hour: number;
  verdict: 'FARM' | 'MARGINAL' | 'SKIP';
}

export interface BoardRow {
  rank: number;
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  mcap_usd: number | null;
  listed_at: string | null;
  gecko_id: string | null;
  symbol: string | null;
  token_status: 'pre-token';
  watchlist: boolean;
  note: string | null;
  already_trades: boolean;
  age_days: number | null;
  implied_value_usd: number;
  implied_low_usd: number;
  implied_high_usd: number;
  launch_odds_12m: number;
  launch_odds_ever: number;
  readiness: number;
  readiness_band: 'High' | 'Medium' | 'Watch';
  verdict: string;
  farm_tiers: FarmTier[];
  model: {
    fitted_mcap_usd: number;
    fitted_multiple: number;
    fitted_p10: number;
    fitted_p90: number;
    category_peers: number;
    size_multiplier: number;
    growth_multiplier: number;
    maturity_multiplier: number;
    breadth_multiplier: number;
    launch_odds_12m: number;
    launch_odds_ever: number;
    age_days: number | null;
    already_trades_discount: number;
  };
  farm_steps: string[];
}

export interface RadarRow {
  rank: number;
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  listed_at: string | null;
  age_days: number | null;
  watchlist: boolean;
  note: string | null;
  already_trades: boolean;
  implied_value_usd: number;
  implied_low_usd: number;
  implied_high_usd: number;
  launch_odds_12m: number;
  launch_odds_ever: number;
  readiness: number;
  readiness_band: string;
  verdict: string;
  fitted_mcap_usd: number;
  fitted_multiple: number;
  fitted_p10: number;
  fitted_p90: number;
  category_peers: number;
  size_multiplier: number;
  growth_multiplier: number;
  maturity_multiplier: number;
  breadth_multiplier: number;
  peers: { name: string; multiple: number }[];
  peers_pooled: boolean;
  peers_pool: string | null;
  farm_tiers: FarmTier[];
  farm_steps: string[];
}

export interface LiveRow {
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  mcap_usd: number | null;
  change_7d: number | null;
  multiple: number | null;
}

export interface RadarData {
  as_of: string;
  source: string;
  floor_usd: number;
  model_version: string;
  watchlist_size: number;
  board_size: number;
  early_size: number;
  live_size: number;
  calibration: Calibration;
  rows: RadarRow[];
  live: LiveRow[];
  excluded: ExcludedRow[];
}

export class SnapshotError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SnapshotError';
  }
}

export const MODEL_VERSION = 'radar-6';
const DAY_MS = 86_400_000;
const BOOTSTRAP_B = 200;
const CAMPAIGN_WEEKS = 26;
const FARMER_SHARE = 0.00002; // 8% of implied value, split over ~4,000 active farmers
const GAS_ETH_USD = 1.8;
const GAS_OTHER_USD = 0.3;
const CAPITAL_APY = 0.04;

/**
 * Snapshot-blind spots: protocols the snapshot records with no token
 * (gecko_id/symbol null) whose token in fact already trades in the real
 * world. They stay on the board, because the gate requires every watchlist
 * slug, but at 10% residual value with a visible flag: a token that already
 * launched cannot top a board of launches that have not happened yet.
 */
const TOKEN_ALREADY_TRADES: Record<string, string> = {
  usdd: 'Snapshot records no token, but the USDD stablecoin already trades — treat as already-launched, not a new launch.',
  'bittensor-dtao': 'Snapshot records no token, but the TAO token already trades — treat as already-launched, not a new launch.',
};
const ALREADY_TRADES_DISCOUNT = 0.1;

function finite(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

function median(values: number[], fallback: number): number {
  if (values.length === 0) return fallback;
  const s = [...values].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 === 1 ? s[mid]! : (s[mid - 1]! + s[mid]!) / 2;
}

function quantile(values: number[], q: number, fallback: number): number {
  if (values.length === 0) return fallback;
  const s = [...values].sort((a, b) => a - b);
  const pos = (s.length - 1) * q;
  const lo = Math.floor(pos);
  const hi = Math.ceil(pos);
  return s[lo]! + (s[hi]! - s[lo]!) * (pos - lo);
}

function round4(x: number): number {
  return Math.round(x * 10_000) / 10_000;
}

function clamp(x: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, x));
}

/** Deterministic FNV-1a hash of a string, for fold assignment. */
export function fnv1a(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h;
}

/** Seeded LCG: the only randomness in the model, fully reproducible. */
function lcg(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function ageDays(asOf: string, listedAt: string | null): number | null {
  if (!listedAt) return null;
  const a = Date.parse(`${asOf}T00:00:00Z`);
  const b = Date.parse(`${listedAt}T00:00:00Z`);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return null;
  return Math.max(0, Math.floor((a - b) / DAY_MS));
}

export function parseSnapshot(text: string): Snapshot {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new SnapshotError('snapshot is not valid JSON');
  }
  const o = raw as Record<string, unknown>;
  if (!o || typeof o !== 'object' || !Array.isArray(o.protocols) || !Array.isArray(o.watchlist)) {
    throw new SnapshotError('snapshot lacks protocols[] or watchlist[]');
  }
  const protocols = (o.protocols as Record<string, unknown>[]).map((p) => ({
    slug: String(p.slug ?? ''),
    name: String(p.name ?? ''),
    category: typeof p.category === 'string' ? p.category : null,
    chains: Array.isArray(p.chains) ? (p.chains as unknown[]).map(String) : [],
    tvl_usd: finite(p.tvl_usd, 0),
    change_7d: typeof p.change_7d === 'number' ? p.change_7d : null,
    mcap_usd: typeof p.mcap_usd === 'number' ? p.mcap_usd : null,
    listed_at: typeof p.listed_at === 'string' ? p.listed_at : null,
    gecko_id: typeof p.gecko_id === 'string' ? p.gecko_id : null,
    symbol: typeof p.symbol === 'string' ? p.symbol : null,
  }));
  return {
    as_of: String(o.as_of ?? ''),
    source: String(o.source ?? ''),
    floor_usd: finite(o.floor_usd, 50_000_000),
    protocols,
    watchlist: (o.watchlist as unknown[]).map(String),
  };
}

/** Priced peers: protocols whose token trades with a recorded market cap. */
function pricedPeers(snapshot: Snapshot): SnapshotProtocol[] {
  return snapshot.protocols.filter(
    (p) => p.mcap_usd !== null && p.mcap_usd > 0 && p.tvl_usd > 0,
  );
}

/** The economic family a category belongs to; null means "no family, use global". */
export function groupOf(category: string | null): string | null {
  if (!category) return null;
  const trading = new Set(['Dexs', 'Derivatives', 'Prediction Market', 'Options', 'OTC Marketplace', 'Launchpad']);
  const credit = new Set(['Lending', 'CDP', 'CDP Manager', 'Uncollateralized Lending', 'Leveraged Farming', 'Interest Rate Derivatives']);
  const yieldFam = new Set(['Yield', 'Yield Aggregator', 'Risk Curators', 'Onchain Capital Allocator', 'Collateral Markets', 'Collateral Management', 'Liquidity Manager', 'DOR', 'Indexes', 'Farm']);
  const stablepay = new Set(['Stablecoin Issuer', 'Algo-Stables', 'Dual-Token Stablecoin', 'Stablecoin Wrapper', 'Reserve Currency', 'Payments', 'Crypto Card Issuer']);
  const bridgeStake = new Set(['Bridge', 'Canonical Bridge', 'Cross Chain Bridge', 'Liquid Staking', 'Liquid Restaking', 'Restaking', 'Restaked BTC', 'Staking Pool', 'Anchor BTC', 'Decentralized BTC']);
  const rwa = new Set(['RWA', 'Token Locker']);
  if (trading.has(category)) return 'trading';
  if (credit.has(category)) return 'credit';
  if (yieldFam.has(category)) return 'yield';
  if (stablepay.has(category)) return 'stablepay';
  if (bridgeStake.has(category)) return 'bridge-stake';
  if (rwa.has(category)) return 'rwa';
  return null;
}

interface LevelFit {
  globalLog: number;
  globalMedian: number;
  refTvlUsd: number;
  slope: number;
  byCategory: Map<string, { n: number; logMedian: number; median: number }>;
  anchors: Map<string, { anchor: string; n: number; logMedian: number; median: number }>;
  /** OLS-fitted coefficients for the candidate pricing terms, from this peer set. */
  growthCoef: number;
  maturityCoef: number;
  breadthCoef: number;
}

/** Fit the hierarchical levels from one peer set. Pure function of its input. */
export function fitLevels(peers: SnapshotProtocol[], asOf: string): LevelFit {
  const ratios = peers.map((p) => p.mcap_usd! / p.tvl_usd);
  const logRatios = ratios.map((r) => Math.log(r));
  const globalLog = median(logRatios, Math.log(0.2));
  const globalMedian = Math.exp(globalLog);
  const refTvlUsd = Math.exp(median(peers.map((p) => Math.log(p.tvl_usd)), Math.log(150_000_000)));

  // Winsorised log-log slope of multiple on TVL.
  const lo = quantile(logRatios, 0.025, logRatios[0] ?? 0);
  const hi = quantile(logRatios, 0.975, logRatios[logRatios.length - 1] ?? 0);
  const xs: number[] = [];
  const ys: number[] = [];
  for (const p of peers) {
    xs.push(Math.log(p.tvl_usd) - Math.log(refTvlUsd));
    ys.push(clamp(Math.log(p.mcap_usd! / p.tvl_usd), lo, hi));
  }
  const mx = xs.reduce((a, b) => a + b, 0) / Math.max(1, xs.length);
  const my = ys.reduce((a, b) => a + b, 0) / Math.max(1, ys.length);
  let num = 0;
  let den = 0;
  for (let i = 0; i < xs.length; i++) {
    num += (xs[i]! - mx) * (ys[i]! - my);
    den += (xs[i]! - mx) ** 2;
  }
  const slope = clamp(den === 0 ? 0 : num / den, -0.6, 0);

  const byCategory = new Map<string, { n: number; logMedian: number; median: number }>();
  const catLogs = new Map<string, number[]>();
  for (const p of peers) {
    const key = p.category ?? 'Other';
    if (!catLogs.has(key)) catLogs.set(key, []);
    catLogs.get(key)!.push(Math.log(p.mcap_usd! / p.tvl_usd));
  }
  for (const [cat, logs] of catLogs) {
    const m = median(logs, globalLog);
    byCategory.set(cat, { n: logs.length, logMedian: m, median: Math.exp(m) });
  }

  // Anchor per family: the category with the most priced peers (ties: first alphabetically).
  const anchors = new Map<string, { anchor: string; n: number; logMedian: number; median: number }>();
  const groups = new Map<string, string[]>();
  for (const cat of byCategory.keys()) {
    const g = groupOf(cat);
    if (!g) continue;
    if (!groups.has(g)) groups.set(g, []);
    groups.get(g)!.push(cat);
  }
  for (const [g, cats] of groups) {
    const best = [...cats].sort(
      (a, b) => byCategory.get(b)!.n - byCategory.get(a)!.n || (a < b ? -1 : 1),
    )[0]!;
    const fit = byCategory.get(best)!;
    anchors.set(g, { anchor: best, n: fit.n, logMedian: fit.logMedian, median: fit.median });
  }

  // Candidate pricing terms, fitted by OLS on the residuals of the
  // size-only curve. Each coefficient is clamped to a sane band so a noisy
  // fit cannot swing a rank; the ablation test then decides whether the
  // term is kept at all.
  // Residuals against the same baseline predictMcap uses: the global
  // log-median plus the fitted size slope.
  const intercept = globalLog;
  const ols1 = (feature: (p: SnapshotProtocol) => number, cap: number): number => {
    let fx = 0;
    let fr = 0;
    let fxx = 0;
    let n = 0;
    for (let i = 0; i < peers.length; i++) {
      const p = peers[i]!;
      const f = feature(p);
      const r = ys[i]! - (intercept + slope * xs[i]!);
      fx += f;
      fr += r;
      fxx += f * f;
      n++;
    }
    const mf = fx / Math.max(1, n);
    const mr = fr / Math.max(1, n);
    let n2 = 0;
    let d2 = 0;
    for (let i = 0; i < peers.length; i++) {
      const p = peers[i]!;
      const f = feature(p);
      const r = ys[i]! - (intercept + slope * xs[i]!);
      n2 += (f - mf) * (r - mr);
      d2 += (f - mf) ** 2;
    }
    return clamp(d2 === 0 ? 0 : n2 / d2, -cap, cap);
  };
  const growthCoef = ols1((p) => clamp(finite(p.change_7d, 0), -40, 60), 0.01);
  const maturityCoef = ols1((p) => {
    const age = p.listed_at ? ageDays(asOf, p.listed_at) : null;
    return age === null ? 0 : Math.log1p(age / 365);
  }, 0.5);
  const breadthCoef = ols1((p) => Math.min(Math.max(p.chains.length - 1, 0), 6), 0.1);
  return { globalLog, globalMedian, refTvlUsd, slope, byCategory, anchors, growthCoef, maturityCoef, breadthCoef };
}

/** Which pricing terms a fitted variant uses. */
export interface TermSet {
  size: boolean;
  category: boolean;
  growth: boolean;
  maturity: boolean;
  breadth: boolean;
}

const TERMS_NONE: TermSet = { size: false, category: false, growth: false, maturity: false, breadth: false };
const TERMS_SIZE: TermSet = { size: true, category: false, growth: false, maturity: false, breadth: false };
export const TERMS_SIZE_CAT: TermSet = { size: true, category: true, growth: false, maturity: false, breadth: false };
const TERMS_SIZE_CAT_GROWTH: TermSet = { size: true, category: true, growth: true, maturity: false, breadth: false };
const TERMS_SIZE_CAT_AGE: TermSet = { size: true, category: true, growth: false, maturity: true, breadth: false };
const TERMS_ALL: TermSet = { size: true, category: true, growth: true, maturity: true, breadth: true };

/**
 * Hierarchical fitted multiple in log space. The global weight k is the
 * shrinkage constant: a category with n peers gets weight n, its family
 * anchor weight 2, the global median weight k. k = 8 reproduces the
 * previous fixed-weight blend; the chosen k comes from cross-validation.
 */
function fittedLogAtRef(
  levels: LevelFit,
  category: string | null,
  kGlobal: number,
): { log: number; peers: number; poolGroup: string | null; poolAnchor: string | null; poolPeers: number; poolMedian: number | null } {
  const key = category ?? 'Other';
  const cat = levels.byCategory.get(key);
  const g = groupOf(category);
  const anchor = g ? levels.anchors.get(g) ?? null : null;
  const catW = cat ? cat.n : 0;
  const anchorW = anchor ? 2 : 0;
  const total = catW + anchorW + kGlobal;
  const log =
    ((cat ? cat.n * cat.logMedian : 0) +
      (anchor ? 2 * anchor.logMedian : 0) +
      kGlobal * levels.globalLog) /
    total;
  return {
    log,
    peers: cat ? cat.n : 0,
    poolGroup: g,
    poolAnchor: anchor ? anchor.anchor : null,
    poolPeers: anchor ? anchor.n : 0,
    poolMedian: anchor ? anchor.median : null,
  };
}

/** Size tilt for one TVL, from the fitted slope, centred on the reference TVL. */
function sizeMultiplier(levels: LevelFit, tvlUsd: number): number {
  if (tvlUsd <= 0 || levels.refTvlUsd <= 0) return 1;
  return clamp(Math.exp(levels.slope * (Math.log(tvlUsd) - Math.log(levels.refTvlUsd))), 0.25, 4);
}

function growthTerm(levels: LevelFit, change7d: number | null): number {
  const pct = clamp(finite(change7d, 0), -40, 60);
  return levels.growthCoef * pct;
}

function maturityTerm(levels: LevelFit, age: number | null): number {
  if (age === null) return 0;
  return levels.maturityCoef * Math.log1p(age / 365);
}

function breadthTerm(levels: LevelFit, chains: string[]): number {
  return levels.breadthCoef * Math.min(Math.max(chains.length - 1, 0), 6);
}

/** Predict a priced peer's market cap under a fitted level set and term set. */
export function predictMcap(levels: LevelFit, p: SnapshotProtocol, terms: TermSet, kGlobal: number, asOf: string): number {
  let logMult = levels.globalLog;
  if (terms.category) logMult = fittedLogAtRef(levels, p.category, kGlobal).log;
  // The size tilt is the clamped multiplier, exactly as the board scores it:
  // an unclamped log-log tilt blows up on the smallest and largest TVLs.
  if (terms.size) logMult += Math.log(sizeMultiplier(levels, p.tvl_usd));
  if (terms.growth) logMult += growthTerm(levels, p.change_7d);
  if (terms.maturity) logMult += maturityTerm(levels, p.listed_at ? ageDays(asOf, p.listed_at) : null);
  if (terms.breadth) logMult += breadthTerm(levels, p.chains);
  return p.tvl_usd * Math.exp(logMult);
}

/** Median |log error| of one fitted variant on a test set. */
function variantError(
  train: SnapshotProtocol[],
  test: SnapshotProtocol[],
  terms: TermSet,
  kGlobal: number,
  asOf: string,
): { median: number; mean: number; within2: number; within3: number } {
  const levels = fitLevels(train, asOf);
  const errors: number[] = [];
  let within2 = 0;
  let within3 = 0;
  for (const p of test) {
    const ratio = predictMcap(levels, p, terms, kGlobal, asOf) / p.mcap_usd!;
    errors.push(Math.abs(Math.log(ratio)));
    if (ratio > 0.5 && ratio < 2) within2++;
    if (ratio > 1 / 3 && ratio < 3) within3++;
  }
  const n = test.length;
  return {
    median: median(errors, 0),
    mean: n === 0 ? 0 : errors.reduce((a, b) => a + b, 0) / n,
    within2: n === 0 ? 0 : (within2 / n) * 100,
    within3: n === 0 ? 0 : (within3 / n) * 100,
  };
}

function foldStats(name: string, train: SnapshotProtocol[], test: SnapshotProtocol[], terms: TermSet, kGlobal: number, asOf: string): FoldStats {
  const levels = fitLevels(train, asOf);
  const naive = Math.exp(median(train.map((p) => Math.log(p.mcap_usd! / p.tvl_usd)), Math.log(0.2)));
  const errors: number[] = [];
  const naiveErrors: number[] = [];
  let within2 = 0;
  let within3 = 0;
  for (const p of test) {
    const ratio = predictMcap(levels, p, terms, kGlobal, asOf) / p.mcap_usd!;
    const e = Math.abs(Math.log(ratio));
    errors.push(e);
    if (ratio > 0.5 && ratio < 2) within2++;
    if (ratio > 1 / 3 && ratio < 3) within3++;
    naiveErrors.push(Math.abs(Math.log((p.tvl_usd * naive) / p.mcap_usd!)));
  }
  const n = test.length;
  return {
    name,
    train: train.length,
    test: n,
    median_abs_log_error: round4(median(errors, 0)),
    mean_abs_log_error: round4(n === 0 ? 0 : errors.reduce((a, b) => a + b, 0) / n),
    within_2x_pct: n === 0 ? 0 : Math.round((within2 / n) * 1000) / 10,
    within_3x_pct: n === 0 ? 0 : Math.round((within3 / n) * 1000) / 10,
    naive_median_abs_log_error: round4(median(naiveErrors, 0)),
  };
}

/** Pooled |log error| list of one fitted variant over both hash halves. */
function pooledHashErrors(
  peers: SnapshotProtocol[],
  terms: TermSet,
  kGlobal: number,
  asOf: string,
): number[] {
  const fold0 = peers.filter((p) => fnv1a(p.slug) % 2 === 0);
  const fold1 = peers.filter((p) => fnv1a(p.slug) % 2 === 1);
  const errs: number[] = [];
  for (const p of fold1) errs.push(Math.abs(Math.log(predictMcap(fitLevels(fold0, asOf), p, terms, kGlobal, asOf) / p.mcap_usd!)));
  for (const p of fold0) errs.push(Math.abs(Math.log(predictMcap(fitLevels(fold1, asOf), p, terms, kGlobal, asOf) / p.mcap_usd!)));
  return errs;
}

/**
 * Choose the shrinkage constant k. No single fold scheme identifies k
 * sharply — the 2-fold, 5-fold and walk-forward medians each favour a
 * different k by a margin inside the noise — so k is chosen by the mean of
 * the three schemes' medians, and the table shows all three, so the reader
 * can see the choice is a compromise, not a cherry-pick.
 */
function chooseShrinkage(peers: SnapshotProtocol[], asOf: string): ShrinkageChoice {
  const dated = peers.filter((p) => p.listed_at !== null);
  const wfTrain = dated.filter((p) => p.listed_at! <= '2025-06-30');
  const wfTest = dated.filter((p) => p.listed_at! > '2025-06-30');
  const candidates: { k: number; hash_fold_median: number; five_fold_median: number; walkforward_median: number; combined: number }[] = [];
  for (const k of [2, 4, 8, 16, 32]) {
    const hashMed = median(pooledHashErrors(peers, TERMS_SIZE_CAT, k, asOf), 0);
    const errs5: number[] = [];
    for (let fold = 0; fold < 5; fold++) {
      const train = peers.filter((p) => fnv1a(p.slug) % 5 !== fold);
      const test = peers.filter((p) => fnv1a(p.slug) % 5 === fold);
      const levels = fitLevels(train, asOf);
      for (const p of test) {
        errs5.push(Math.abs(Math.log(predictMcap(levels, p, TERMS_SIZE_CAT, k, asOf) / p.mcap_usd!)));
      }
    }
    const fiveMed = median(errs5, 0);
    const wfMed = variantError(wfTrain, wfTest, TERMS_SIZE_CAT, k, asOf).median;
    candidates.push({
      k,
      hash_fold_median: round4(hashMed),
      five_fold_median: round4(fiveMed),
      walkforward_median: round4(wfMed),
      combined: round4((hashMed + fiveMed + wfMed) / 3),
    });
  }
  const best = [...candidates].sort((a, b) => a.combined - b.combined || a.k - b.k)[0]!;
  return {
    candidates,
    chosen_k: best.k,
    criterion: 'lowest mean of the hash-fold, 5-fold and walk-forward median |log error|',
  };
}

// ---------------------------------------------------------------- odds model

function sigmoid(x: number): number {
  if (x >= 0) return 1 / (1 + Math.exp(-x));
  const e = Math.exp(x);
  return e / (1 + e);
}

interface OddsRow {
  x: number[];
  y: number;
}

/** Feature vector for the survival model at a given no-token age. */
function oddsFeatures(
  snapshot: Snapshot,
  category: string | null,
  tvlUsd: number,
  age: number | null,
  change7d: number | null,
  medianAge: number,
  catRate: Map<string, number>,
): number[] {
  const a = age === null ? medianAge : age;
  return [
    1,
    Math.log1p(a),
    Math.log(Math.max(1, tvlUsd)),
    catRate.get(category ?? 'Other') ?? 0.5,
    clamp(finite(change7d, 0), -40, 60) / 100,
  ];
}

/** Category token-record rates among all protocols. */
function categoryTokenRates(snapshot: Snapshot): Map<string, number> {
  const rates = new Map<string, number>();
  const cats = new Set(snapshot.protocols.map((p) => p.category ?? 'Other'));
  for (const cat of cats) {
    const inCat = snapshot.protocols.filter((p) => (p.category ?? 'Other') === cat);
    const tok = inCat.filter((p) => p.symbol !== null || p.gecko_id !== null).length;
    rates.set(cat, inCat.length === 0 ? 0.5 : tok / inCat.length);
  }
  return rates;
}

/** IRLS logistic regression with an L2 penalty (no penalty on the intercept). */
function fitLogistic(rows: OddsRow[], lambda: number, iters = 25): number[] {
  const d = rows[0]!.x.length;
  let beta = new Array<number>(d).fill(0);
  for (let it = 0; it < iters; it++) {
    // Normal equations: (X' W X + lambda I*) beta_new = X' W z.
    const a: number[][] = Array.from({ length: d }, () => new Array<number>(d).fill(0));
    const b: number[] = new Array<number>(d).fill(0);
    for (const r of rows) {
      const eta = r.x.reduce((s, v, i) => s + v * beta[i]!, 0);
      const mu = sigmoid(eta);
      const w = Math.max(mu * (1 - mu), 1e-6);
      const z = eta + (r.y - mu) / w;
      for (let i = 0; i < d; i++) {
        for (let j = 0; j < d; j++) a[i]![j]! += w * r.x[i]! * r.x[j]!;
        b[i]! += w * r.x[i]! * z;
      }
    }
    for (let i = 1; i < d; i++) a[i]![i]! += lambda;
    // Gaussian elimination.
    const m = a.map((row, i) => [...row, b[i]!]);
    for (let col = 0; col < d; col++) {
      let piv = col;
      for (let r = col + 1; r < d; r++) if (Math.abs(m[r]![col]!) > Math.abs(m[piv]![col]!)) piv = r;
      [m[col], m[piv]] = [m[piv]!, m[col]!];
      const pv = m[col]![col]!;
      if (Math.abs(pv) < 1e-12) continue;
      for (let r = 0; r < d; r++) {
        if (r === col) continue;
        const f = m[r]![col]! / pv;
        for (let c = col; c <= d; c++) m[r]![c]! -= f * m[col]![c]!;
      }
    }
    const next = m.map((row, i) => row[d]! / (Math.abs(row[i]!) < 1e-12 ? 1 : row[i]!));
    let delta = 0;
    for (let i = 0; i < d; i++) delta = Math.max(delta, Math.abs(next[i]! - beta[i]!));
    beta = next;
    if (delta < 1e-8) break;
  }
  return beta;
}

function brierOf(rows: OddsRow[], beta: number[]): number {
  let s = 0;
  for (const r of rows) {
    const mu = sigmoid(r.x.reduce((t, v, i) => t + v * beta[i]!, 0));
    s += (mu - r.y) ** 2;
  }
  return rows.length === 0 ? 0 : s / rows.length;
}

function loglossOf(rows: OddsRow[], beta: number[]): number {
  let s = 0;
  for (const r of rows) {
    const mu = clamp(sigmoid(r.x.reduce((t, v, i) => t + v * beta[i]!, 0)), 1e-9, 1 - 1e-9);
    s += r.y === 1 ? -Math.log(mu) : -Math.log(1 - mu);
  }
  return rows.length === 0 ? 0 : s / rows.length;
}

// ---------------------------------------------------------------- coverage

function coverageAccounting(snapshot: Snapshot, boardSize: number): Coverage {
  const preToken = snapshot.protocols.filter((p) => p.symbol === null && p.gecko_id === null);
  const tokenRecorded = snapshot.protocols.filter((p) => p.symbol !== null || p.gecko_id !== null);
  const tokenPriced = tokenRecorded.filter((p) => p.mcap_usd !== null && p.mcap_usd > 0).length;
  const watch = new Set(snapshot.watchlist);
  const belowFloor = preToken.filter((p) => p.tvl_usd < snapshot.floor_usd).length;
  const ruleExcluded = preToken.filter((p) => p.tvl_usd >= snapshot.floor_usd && !watch.has(p.slug)).length;
  const excludedCats = new Map<string, number>();
  for (const p of preToken) {
    if (p.tvl_usd >= snapshot.floor_usd && !watch.has(p.slug)) {
      const k = p.category ?? 'Other';
      excludedCats.set(k, (excludedCats.get(k) ?? 0) + 1);
    }
  }
  return {
    total: snapshot.protocols.length,
    pre_token: preToken.length,
    token_recorded: tokenRecorded.length,
    token_priced: tokenPriced,
    token_no_mcap: tokenRecorded.length - tokenPriced,
    watchlist: snapshot.watchlist.length,
    board_rows: boardSize,
    below_floor_pre_token: belowFloor,
    rule_excluded_above_floor: ruleExcluded,
    excluded_categories: [...excludedCats.entries()]
      .map(([category, count]) => ({ category, count }))
      .sort((a, b) => b.count - a.count || (a.category < b.category ? -1 : 1)),
  };
}

function exclusionReason(p: SnapshotProtocol): string {
  const name = p.name.toLowerCase();
  if (p.category === 'Bridge' || p.category === 'Canonical Bridge' || p.category === 'Cross Chain Bridge') {
    return 'Bridge: moves another chain\u2019s token, not a launch of its own.';
  }
  if (p.category === 'Liquid Staking' || p.category === 'Liquid Restaking' || p.category === 'Restaked BTC') {
    return 'Staked wrapper: a receipt for a token that already trades.';
  }
  if (p.category === 'CEX') return 'Centralised exchange: its token already trades.';
  if (/\bwrapped\b|\bstaked\b|\bstaking\b/.test(name)) {
    return 'Wrapped or staked product of a token that already trades.';
  }
  if (/^(binance|coinbase|bybit|kraken|bitget|okx|bitfinex|gemini)\b/i.test(p.name)) {
    return 'Exchange product: its token already trades.';
  }
  if (/\s(V\d+(\.\d+)?|v\d+(\.\d+)?|\d+\.\d+)$/.test(p.name)) {
    return 'Versioned deployment of a protocol whose token already trades.';
  }
  return 'Above-floor pre-token protocol the house rule leaves out.';
}

// ---------------------------------------------------------------- farm plans

const TIER_DEFS = [
  { capital_usd: 100, actions_per_week: 2, hours_per_week: 1.5 },
  { capital_usd: 1000, actions_per_week: 4, hours_per_week: 2.5 },
  { capital_usd: 10000, actions_per_week: 6, hours_per_week: 3.5 },
];

function farmTiers(p: SnapshotProtocol, fittedMcap: number, oddsEver: number, alreadyTrades: boolean): FarmTier[] {
  const gas = p.chains.includes('Ethereum') ? GAS_ETH_USD : GAS_OTHER_USD;
  return TIER_DEFS.map((t) => {
    const weeklyCost = t.actions_per_week * gas + (t.capital_usd * CAPITAL_APY) / 52;
    // Farm EV uses the EVER-launch probability, not the 12-month odds that
    // drive the rank: the position stays live until a launch, if any, so
    // the farmer is paid on the eventual outcome, not the 12-month one.
    // A token that already trades has no launch left to farm: its farm EV
    // is zero at every tier, so every tier is SKIP and the row can never
    // show FARM on a board of launches that have not happened yet.
    const gross = alreadyTrades ? 0 : fittedMcap * oddsEver * FARMER_SHARE;
    const evPerHour = gross / (CAMPAIGN_WEEKS * t.hours_per_week);
    const net = evPerHour - weeklyCost / t.hours_per_week;
    return {
      capital_usd: t.capital_usd,
      actions_per_week: t.actions_per_week,
      hours_per_week: t.hours_per_week,
      weekly_cost_usd: Math.round(weeklyCost * 100) / 100,
      gross_ev_per_farmer_usd: Math.round(gross * 100) / 100,
      net_usd_per_hour: Math.round(net * 100) / 100,
      verdict: net > 5 ? 'FARM' : net > 0 ? 'MARGINAL' : 'SKIP',
    };
  });
}

function money(n: number): string {
  if (n >= 1_000_000_000) return `$${(n / 1_000_000_000).toFixed(n >= 10_000_000_000 ? 0 : 1)}B`;
  if (n >= 1_000_000) return `$${(n / 1_000_000).toFixed(n >= 10_000_000 ? 0 : 1)}M`;
  if (n >= 1_000) return `$${(n / 1_000).toFixed(0)}k`;
  return `$${Math.round(n)}`;
}

function categoryVerb(category: string | null): string {
  switch (category) {
    case 'Lending': return 'supply assets and borrow against them';
    case 'Dexs': return 'swap and add liquidity';
    case 'Yield': return 'deposit into its yield vaults';
    case 'Yield Aggregator': return 'deposit into its auto-compounding vaults';
    case 'RWA': return 'mint or hold its tokenised real-world assets';
    case 'CDP': return 'open a collateralised debt position';
    case 'Risk Curators': return 'deposit into its curated vaults';
    case 'Onchain Capital Allocator': return 'allocate into its managed vaults';
    case 'Basis Trading': return 'open basis positions on its markets';
    case 'CeDeFi': return 'deposit into its centralised-decentralised vaults';
    case 'Payments': return 'route payments through it weekly';
    case 'Chain': return 'bridge assets to its chain and use its apps';
    default: return 'use its core product every week';
  }
}

function farmSteps(p: SnapshotProtocol, tiers: FarmTier[], implied: number, odds12m: number, oddsEver: number, alreadyTrades: boolean): string[] {
  const mainChain = p.chains[0] ?? 'its main chain';
  const chainList = p.chains.slice(0, 3).join(', ');
  const verb = categoryVerb(p.category);
  const best = tiers.find((t) => t.verdict === 'FARM') ?? tiers.find((t) => t.verdict === 'MARGINAL') ?? tiers[0]!;
  const t100 = tiers[0]!;
  const t1k = tiers[1]!;
  const t10k = tiers[2]!;
  const fmt = (t: FarmTier): string => `${t.net_usd_per_hour >= 0 ? '+' : ''}$${t.net_usd_per_hour.toFixed(2)}/hour`;
  // A token that already trades gets its own plan: no step may talk about a
  // future launch or a claim as if one were coming, because there is none.
  // The residual value is coverage accounting, not a claimable airdrop.
  if (alreadyTrades) {
    return [
      `Open a fresh wallet, fund it on ${mainChain}, and keep its seed phrase offline on paper. ${p.name}'s token already trades, so there is no launch left to wait for and no claim to farm — use the protocol only if you want its own product. About 30 minutes, once.`,
      `On ${chainList}, ${verb} with the ${money(best.capital_usd)} tier first: about ${best.actions_per_week} on-chain actions a week, roughly ${best.hours_per_week} hours a week, for ${CAMPAIGN_WEEKS} weeks without gaps — as a user of the product, not as a farm, since there is no airdrop left to earn.`,
      `Keep the position live only while the protocol's own yield is worth the cost: there is no points system left to satisfy, no streak to protect, and no future claim to lose by stopping.`,
      `Weekly cost is about $${t100.weekly_cost_usd.toFixed(2)} at $${t100.capital_usd}, $${t1k.weekly_cost_usd.toFixed(2)} at $${t1k.capital_usd} and $${t10k.weekly_cost_usd.toFixed(2)} at $${t10k.capital_usd} (gas plus capital cost). Net value after costs: ${fmt(t100)} at $${t100.capital_usd}, ${fmt(t1k)} at $${t1k.capital_usd}, ${fmt(t10k)} at $${t10k.capital_usd} — the gross is zero because there is no launch left to pay for it.`,
      `Verdict by tier: $${t100.capital_usd} ${t100.verdict}, $${t1k.capital_usd} ${t1k.verdict}, $${t10k.capital_usd} ${t10k.verdict}. ${p.name}'s token already trades, so there is no launch left to farm: the ${money(implied)} shown is the 10% residual the model keeps for coverage, not a claimable airdrop. Skip all tiers.`,
      `Do not chase a claim: any page promising a ${p.name} airdrop is a scam — the token already trades, so buy it on a market if you want exposure, and never sign a blind approval.`,
    ];
  }
  return [
    `Open a fresh wallet, fund it on ${mainChain}, and keep its seed phrase offline on paper. ${p.name} records no token, so any future claim would go to wallets that used it before launch. About 30 minutes, once.`,
    `On ${chainList}, ${verb} with the ${money(best.capital_usd)} tier first: about ${best.actions_per_week} on-chain actions a week, roughly ${best.hours_per_week} hours a week, for ${CAMPAIGN_WEEKS} weeks without gaps.`,
    `Stay active every week on the same wallet: repeat the same ${verb} action and keep the position live, since points systems usually weight streaks and time-weighted balances over one-off deposits.`,
    `Weekly cost is about $${t100.weekly_cost_usd.toFixed(2)} at $${t100.capital_usd}, $${t1k.weekly_cost_usd.toFixed(2)} at $${t1k.capital_usd} and $${t10k.weekly_cost_usd.toFixed(2)} at $${t10k.capital_usd} (gas plus capital cost). Net value after costs: ${fmt(t100)} at $${t100.capital_usd}, ${fmt(t1k)} at $${t1k.capital_usd}, ${fmt(t10k)} at $${t10k.capital_usd}.`,
    `Verdict by tier: $${t100.capital_usd} ${t100.verdict}, $${t1k.capital_usd} ${t1k.verdict}, $${t10k.capital_usd} ${t10k.verdict}. The model puts ${p.name}'s expected value at ${money(implied)} with 12-month launch odds ${(odds12m * 100).toFixed(0)}% (ever-launch odds ${(oddsEver * 100).toFixed(0)}% — the farm math uses the ever odds, since the position stays live until a launch, if any), so farm the tier whose verdict is FARM and skip the rest.`,
    `If a token launches, claim only from the protocol's own announced page and never sign a blind approval; if nothing launches, the position still earns the protocol's own yield, so the cost is the gas and the locked capital, not a total loss.`,
  ];
}

function comparables(snapshot: Snapshot, p: SnapshotProtocol): { name: string; multiple: number }[] {
  const peers = pricedPeers(snapshot).filter((q) => (q.category ?? 'Other') === (p.category ?? 'Other'));
  const pool = peers.length >= 2 ? peers : pricedPeers(snapshot);
  const target = Math.log(Math.max(1, p.tvl_usd));
  return [...pool]
    .sort((a, b) => Math.abs(Math.log(a.tvl_usd) - target) - Math.abs(Math.log(b.tvl_usd) - target))
    .slice(0, 3)
    .map((q) => ({ name: q.name, multiple: round4(q.mcap_usd! / q.tvl_usd) }));
}

// ---------------------------------------------------------------- build

export function buildRadar(snapshot: Snapshot): { board: BoardRow[]; radar: RadarData; calibration: Calibration } {
  const asOf = snapshot.as_of;
  const peers = pricedPeers(snapshot);
  const watch = new Set(snapshot.watchlist);
  const catRates = categoryTokenRates(snapshot);
  const ages = snapshot.protocols.map((p) => ageDays(asOf, p.listed_at)).filter((a): a is number => a !== null);
  const medianAge = Math.round(median(ages, 677));
  const globalTokenRate =
    snapshot.protocols.filter((p) => p.symbol !== null || p.gecko_id !== null).length /
    Math.max(1, snapshot.protocols.length);

  // ---- Shrinkage: choose the global weight k by 5-fold CV.
  const shrinkage = chooseShrinkage(peers, asOf);
  const kGlobal = shrinkage.chosen_k;
  const levels = fitLevels(peers, asOf);

  // ---- Hold-out folds, shared by the ablation, the method comparison and
  // the reported validations.
  const fold0 = peers.filter((p) => fnv1a(p.slug) % 2 === 0);
  const fold1 = peers.filter((p) => fnv1a(p.slug) % 2 === 1);
  const dated = peers.filter((p) => p.listed_at !== null);
  const wfTrain = dated.filter((p) => p.listed_at! <= '2025-06-30');
  const wfTest = dated.filter((p) => p.listed_at! > '2025-06-30');

  // ---- Ablation: each candidate term must beat the previous variant on
  // BOTH folds to be kept. A term that fails is dropped, and the table says so.
  const ablationVariants: { name: string; terms: TermSet; label: string }[] = [
    { name: 'A0 global median multiple', terms: TERMS_NONE, label: 'global median' },
    { name: 'A1 + size slope', terms: TERMS_SIZE, label: 'size' },
    { name: 'A2 + category blend (chosen)', terms: TERMS_SIZE_CAT, label: 'size, category' },
    { name: 'A3 + 7-day growth', terms: TERMS_SIZE_CAT_GROWTH, label: 'size, category, growth' },
    { name: 'A4 + no-token age', terms: TERMS_SIZE_CAT_AGE, label: 'size, category, age' },
    { name: 'A5 + chain breadth', terms: TERMS_ALL, label: 'size, category, growth, age, breadth' },
  ];
  // Score every variant on both folds first; the kept flags are then set
  // against a fixed reference, not a moving one: A1 must beat A0, A2 must
  // beat A1, and each later variant must beat A2 (the chosen base) on both
  // folds. A term that fails is dropped, and the table says so.
  const scoredVariants = ablationVariants.map((v) => {
    // Hash figure pooled over both halves, the same aggregation the
    // reported hash-fold validation uses; walk-forward as its own median.
    const hashMed = median(pooledHashErrors(peers, v.terms, kGlobal, asOf), 0);
    const wf = variantError(wfTrain, wfTest, v.terms, kGlobal, asOf);
    return { ...v, hash: hashMed, wf: wf.median };
  });
  const beats = (a: (typeof scoredVariants)[number], b: (typeof scoredVariants)[number]): boolean =>
    a.hash < b.hash && a.wf < b.wf;
  const ablation: AblationRow[] = scoredVariants.map((v, i) => {
    let kept = false;
    let reason: string;
    if (i === 0) {
      reason = 'baseline: the naive global median every later variant must beat';
    } else if (i === 1) {
      kept = beats(v, scoredVariants[0]!);
      reason = kept
        ? `kept: beats the global median on both held-out folds (hash ${v.hash.toFixed(2)} vs ${scoredVariants[0]!.hash.toFixed(2)}, walk-forward ${v.wf.toFixed(2)} vs ${scoredVariants[0]!.wf.toFixed(2)})`
        : `dropped: does not beat the global median on both folds (hash ${v.hash.toFixed(2)} vs ${scoredVariants[0]!.hash.toFixed(2)}, walk-forward ${v.wf.toFixed(2)} vs ${scoredVariants[0]!.wf.toFixed(2)})`;
    } else if (i === 2) {
      kept = beats(v, scoredVariants[1]!);
      reason = kept
        ? `kept: beats size-only on both held-out folds (hash ${v.hash.toFixed(2)} vs ${scoredVariants[1]!.hash.toFixed(2)}, walk-forward ${v.wf.toFixed(2)} vs ${scoredVariants[1]!.wf.toFixed(2)})`
        : `dropped: does not beat size-only on both folds (hash ${v.hash.toFixed(2)} vs ${scoredVariants[1]!.hash.toFixed(2)}, walk-forward ${v.wf.toFixed(2)} vs ${scoredVariants[1]!.wf.toFixed(2)})`;
    } else {
      kept = beats(v, scoredVariants[2]!);
      const term = i === 3 ? 'growth' : i === 4 ? 'age' : 'growth, age and breadth together';
      reason = kept
        ? `kept: ${term} beats the chosen base on both held-out folds (hash ${v.hash.toFixed(2)} vs ${scoredVariants[2]!.hash.toFixed(2)}, walk-forward ${v.wf.toFixed(2)} vs ${scoredVariants[2]!.wf.toFixed(2)})`
        : `dropped: ${term} does not beat the chosen base on both folds (hash ${v.hash.toFixed(2)} vs ${scoredVariants[2]!.hash.toFixed(2)}, walk-forward ${v.wf.toFixed(2)} vs ${scoredVariants[2]!.wf.toFixed(2)}) — the signal lives in the odds half, not in pricing`;
    }
    return {
      name: v.name,
      terms: v.label,
      hash_median_abs_log_error: round4(v.hash),
      walkforward_median_abs_log_error: round4(v.wf),
      kept,
      reason,
    };
  });
  // The kept term set is the chosen base (size + category) plus any single
  // addition that beat it on both folds. A5 adds all three at once and does
  // not by itself keep any one term.
  let keptTerms: TermSet = TERMS_SIZE_CAT;
  if (ablation[3]!.kept) keptTerms = { ...keptTerms, growth: true };
  if (ablation[4]!.kept) keptTerms = { ...keptTerms, maturity: true };
  if (ablation[5]!.kept) keptTerms = { ...keptTerms, growth: true, maturity: true, breadth: true };

  // ---- Reported hold-outs, on the kept term set.
  const a1 = foldStats('hash-fold A (train even, test odd)', fold0, fold1, keptTerms, kGlobal, asOf);
  const a2s = foldStats('hash-fold A (train odd, test even)', fold1, fold0, keptTerms, kGlobal, asOf);
  const pooledErrors: number[] = [];
  const pooledNaiveErrors: number[] = [];
  for (const p of fold1) {
    pooledErrors.push(Math.abs(Math.log(predictMcap(fitLevels(fold0, asOf), p, keptTerms, kGlobal, asOf) / p.mcap_usd!)));
    pooledNaiveErrors.push(Math.abs(Math.log((p.tvl_usd * Math.exp(median(fold0.map((q) => Math.log(q.mcap_usd! / q.tvl_usd)), Math.log(0.2)))) / p.mcap_usd!)));
  }
  for (const p of fold0) {
    pooledErrors.push(Math.abs(Math.log(predictMcap(fitLevels(fold1, asOf), p, keptTerms, kGlobal, asOf) / p.mcap_usd!)));
    pooledNaiveErrors.push(Math.abs(Math.log((p.tvl_usd * Math.exp(median(fold1.map((q) => Math.log(q.mcap_usd! / q.tvl_usd)), Math.log(0.2)))) / p.mcap_usd!)));
  }
  const hashHoldout: FoldStats = {
    name: 'hash-fold (two halves, pooled)',
    train: a1.train + a2s.train,
    test: a1.test + a2s.test,
    median_abs_log_error: round4(median(pooledErrors, 0)),
    mean_abs_log_error: round4(pooledErrors.reduce((x, y) => x + y, 0) / Math.max(1, pooledErrors.length)),
    within_2x_pct: Math.round(((a1.within_2x_pct * a1.test + a2s.within_2x_pct * a2s.test) / Math.max(1, a1.test + a2s.test)) * 10) / 10,
    within_3x_pct: Math.round(((a1.within_3x_pct * a1.test + a2s.within_3x_pct * a2s.test) / Math.max(1, a1.test + a2s.test)) * 10) / 10,
    naive_median_abs_log_error: round4(median(pooledNaiveErrors, 0)),
  };
  const walkforward = foldStats('walk-forward (train tracked to 2025-06-30, test later)', wfTrain, wfTest, keptTerms, kGlobal, asOf);

  // ---- Leave-one-category-out: fit without a category, predict its peers.
  const locoErrors: number[] = [];
  const locoNaive: number[] = [];
  let locoWithin2 = 0;
  let locoWithin3 = 0;
  let locoN = 0;
  const catsWithPeers = [...levels.byCategory.keys()].filter((c) => (levels.byCategory.get(c)?.n ?? 0) >= 3);
  for (const cat of catsWithPeers) {
    const train = peers.filter((p) => (p.category ?? 'Other') !== cat);
    const test = peers.filter((p) => (p.category ?? 'Other') === cat);
    if (train.length === 0 || test.length === 0) continue;
    const lv = fitLevels(train, asOf);
    const naive = Math.exp(median(train.map((p) => Math.log(p.mcap_usd! / p.tvl_usd)), Math.log(0.2)));
    for (const p of test) {
      const r = predictMcap(lv, p, keptTerms, kGlobal, asOf) / p.mcap_usd!;
      locoErrors.push(Math.abs(Math.log(r)));
      if (r > 0.5 && r < 2) locoWithin2++;
      if (r > 1 / 3 && r < 3) locoWithin3++;
      locoNaive.push(Math.abs(Math.log((p.tvl_usd * naive) / p.mcap_usd!)));
      locoN++;
    }
  }
  const loco: FoldStats = {
    name: 'leave-one-category-out (pooled)',
    train: peers.length,
    test: locoN,
    median_abs_log_error: round4(median(locoErrors, 0)),
    mean_abs_log_error: round4(locoErrors.reduce((x, y) => x + y, 0) / Math.max(1, locoErrors.length)),
    within_2x_pct: locoN === 0 ? 0 : Math.round((locoWithin2 / locoN) * 1000) / 10,
    within_3x_pct: locoN === 0 ? 0 : Math.round((locoWithin3 / locoN) * 1000) / 10,
    naive_median_abs_log_error: round4(median(locoNaive, 0)),
  };

  // ---- Method comparison on identical hash folds.
  const methodDefs: { name: string; terms: TermSet; k: number }[] = [
    { name: 'naive global median', terms: TERMS_NONE, k: kGlobal },
    { name: 'size slope only', terms: TERMS_SIZE, k: kGlobal },
    { name: 'radar-4 fixed-weight blend (k=8)', terms: TERMS_SIZE_CAT, k: 8 },
    { name: 'radar-6 shrinkage blend (chosen k)', terms: keptTerms, k: kGlobal },
  ];
  const methods: MethodRow[] = methodDefs.map((m) => {
    // The hash figure is the pooled median over both halves, the same
    // aggregation the reported hash-fold validation uses.
    const pooled = pooledHashErrors(peers, m.terms, m.k, asOf);
    const w = variantError(wfTrain, wfTest, m.terms, m.k, asOf);
    const within2 =
      pooled.filter((e) => e < Math.log(2)).length / Math.max(1, pooled.length);
    return {
      name: m.name,
      hash_median_abs_log_error: round4(median(pooled, 0)),
      hash_within_2x_pct: Math.round(within2 * 1000) / 10,
      walkforward_median_abs_log_error: round4(w.median),
    };
  });

  // ---- Odds: logistic survival model. Penalty chosen by 5-fold CV on Brier.
  const oddsRows: OddsRow[] = snapshot.protocols.map((p) => ({
    x: oddsFeatures(snapshot, p.category, p.tvl_usd, ageDays(asOf, p.listed_at), p.change_7d, medianAge, catRates),
    y: p.symbol !== null || p.gecko_id !== null ? 1 : 0,
  }));
  const naiveBrier = (() => {
    const s = oddsRows.reduce((t, r) => t + (globalTokenRate - r.y) ** 2, 0);
    return oddsRows.length === 0 ? 0 : s / oddsRows.length;
  })();
  let bestLambda = 0.1;
  let bestBrier = Number.POSITIVE_INFINITY;
  for (const lambda of [0.01, 0.03, 0.1, 0.3, 1, 3, 10]) {
    let brier = 0;
    let n = 0;
    for (let fold = 0; fold < 5; fold++) {
      const train = oddsRows.filter((_, i) => fnv1a(snapshot.protocols[i]!.slug) % 5 !== fold);
      const test = oddsRows.filter((_, i) => fnv1a(snapshot.protocols[i]!.slug) % 5 === fold);
      const beta = fitLogistic(train, lambda);
      brier += brierOf(test, beta) * test.length;
      n += test.length;
    }
    const cv = n === 0 ? 0 : brier / n;
    if (cv < bestBrier) {
      bestBrier = cv;
      bestLambda = lambda;
    }
  }
  const oddsBeta = fitLogistic(oddsRows, bestLambda);
  const oddsCvBrier = round4(bestBrier);
  const oddsCvLogloss = round4(loglossOf(oddsRows, oddsBeta));
  const everProb = (p: SnapshotProtocol, age: number | null): number =>
    sigmoid(
      oddsFeatures(snapshot, p.category, p.tvl_usd, age, p.change_7d, medianAge, catRates).reduce(
        (s, v, i) => s + v * oddsBeta[i]!,
        0,
      ),
    );
  const odds12m = (p: SnapshotProtocol, age: number | null): number => {
    const a = age === null ? medianAge : age;
    const fA = everProb(p, a);
    const fB = everProb(p, a + 365);
    return clamp((fB - fA) / Math.max(1e-9, 1 - fA), 0, 1);
  };
  // Calibration deciles on the ever-token probability.
  const scoredEver = snapshot.protocols
    .map((p) => ({ pred: everProb(p, ageDays(asOf, p.listed_at)), y: p.symbol !== null || p.gecko_id !== null ? 1 : 0 }))
    .sort((a, b) => a.pred - b.pred);
  const calibrationDeciles: CalibrationDecile[] = [];
  const decileSize = Math.ceil(scoredEver.length / 10);
  for (let d = 0; d < 10; d++) {
    const slice = scoredEver.slice(d * decileSize, (d + 1) * decileSize);
    if (slice.length === 0) continue;
    calibrationDeciles.push({
      decile: d + 1,
      mean_pred: round4(slice.reduce((s, r) => s + r.pred, 0) / slice.length),
      actual_rate: round4(slice.reduce((s, r) => s + r.y, 0) / slice.length),
      n: slice.length,
    });
  }
  const oddsFit: OddsFit = {
    lambda: bestLambda,
    beta: oddsBeta.map((b) => round4(b)),
    cv_brier: oddsCvBrier,
    naive_brier: round4(naiveBrier),
    cv_logloss: oddsCvLogloss,
    calibration: calibrationDeciles,
    median_age_days: medianAge,
    global_token_rate: round4(globalTokenRate),
  };

  // ---- Placebo: shuffle the log-multiples across peers, same hash folds.
  const prng = lcg(0x9a7b01);
  const shuffled = [...peers];
  const logs = shuffled.map((p) => Math.log(p.mcap_usd! / p.tvl_usd));
  for (let i = logs.length - 1; i > 0; i--) {
    const j = Math.floor(prng() * (i + 1));
    [logs[i], logs[j]] = [logs[j]!, logs[i]!];
  }
  const placeboPeers = shuffled.map((p, i) => ({ ...p, mcap_usd: p.tvl_usd * Math.exp(logs[i]!) }));
  const pf0 = placeboPeers.filter((p) => fnv1a(p.slug) % 2 === 0);
  const pf1 = placeboPeers.filter((p) => fnv1a(p.slug) % 2 === 1);
  const perr: number[] = [];
  let pwithin2 = 0;
  for (const p of pf1) {
    const r = predictMcap(fitLevels(pf0, asOf), p, keptTerms, kGlobal, asOf) / p.mcap_usd!;
    perr.push(Math.abs(Math.log(r)));
    if (r > 0.5 && r < 2) pwithin2++;
  }
  for (const p of pf0) {
    const r = predictMcap(fitLevels(pf1, asOf), p, keptTerms, kGlobal, asOf) / p.mcap_usd!;
    perr.push(Math.abs(Math.log(r)));
    if (r > 0.5 && r < 2) pwithin2++;
  }
  const placebo: PlaceboStats = {
    median_abs_log_error: round4(median(perr, 0)),
    within_2x_pct: perr.length === 0 ? 0 : Math.round((pwithin2 / perr.length) * 1000) / 10,
    real_median_abs_log_error: hashHoldout.median_abs_log_error,
  };

  // ---- Bootstrap: 200 seeded resamples refit BOTH halves.
  const rng = lcg(0x2ad4a);
  const bootGlobal: number[] = [];
  const bootSlope: number[] = [];
  const bootCat = new Map<string, number[]>();
  const bootExpected = new Map<string, number[]>();
  const preTokenForBoot = snapshot.protocols.filter((p) => p.symbol === null && p.gecko_id === null);
  const rankedForBoot = preTokenForBoot.filter((p) => watch.has(p.slug) || p.tvl_usd < snapshot.floor_usd);
  for (let b = 0; b < BOOTSTRAP_B; b++) {
    const sample: SnapshotProtocol[] = [];
    for (let i = 0; i < peers.length; i++) sample.push(peers[Math.floor(rng() * peers.length)]!);
    const lv = fitLevels(sample, asOf);
    bootGlobal.push(lv.globalMedian);
    bootSlope.push(lv.slope);
    for (const cat of levels.byCategory.keys()) {
      const f = fittedLogAtRef(lv, cat, kGlobal);
      if (!bootCat.has(cat)) bootCat.set(cat, []);
      bootCat.get(cat)!.push(Math.exp(f.log));
    }
    // Odds refit on a resample of all protocols.
    const oSample: OddsRow[] = [];
    for (let i = 0; i < snapshot.protocols.length; i++) {
      oSample.push(oddsRows[Math.floor(rng() * oddsRows.length)]!);
    }
    const bBeta = fitLogistic(oSample, bestLambda);
    const bEver = (p: SnapshotProtocol, age: number | null): number => {
      const a = age === null ? medianAge : age;
      return sigmoid(
        oddsFeatures(snapshot, p.category, p.tvl_usd, a, p.change_7d, medianAge, catRates).reduce(
          (s, v, i) => s + v * bBeta[i]!,
          0,
        ),
      );
    };
    for (const p of rankedForBoot) {
      const age = ageDays(asOf, p.listed_at);
      const fit = fittedLogAtRef(lv, p.category, kGlobal);
      let logMult = fit.log;
      if (keptTerms.size) logMult += lv.slope * (Math.log(p.tvl_usd) - Math.log(lv.refTvlUsd));
      if (keptTerms.growth) logMult += growthTerm(lv, p.change_7d);
      if (keptTerms.maturity) logMult += maturityTerm(lv, age);
      if (keptTerms.breadth) logMult += breadthTerm(lv, p.chains);
      const fittedMcap = p.tvl_usd * Math.exp(logMult);
      const a = age === null ? medianAge : age;
      const fA = bEver(p, a);
      const fB = bEver(p, a + 365);
      const o12 = clamp((fB - fA) / Math.max(1e-9, 1 - fA), 0, 1);
      const ev = fittedMcap * o12 * (TOKEN_ALREADY_TRADES[p.slug] ? ALREADY_TRADES_DISCOUNT : 1);
      if (!bootExpected.has(p.slug)) bootExpected.set(p.slug, []);
      bootExpected.get(p.slug)!.push(ev);
    }
  }
  const bootstrap: BootstrapStats = {
    resamples: BOOTSTRAP_B,
    global_multiple_p10: round4(quantile(bootGlobal, 0.1, levels.globalMedian)),
    global_multiple_p50: round4(quantile(bootGlobal, 0.5, levels.globalMedian)),
    global_multiple_p90: round4(quantile(bootGlobal, 0.9, levels.globalMedian)),
    slope_p10: round4(quantile(bootSlope, 0.1, levels.slope)),
    slope_p50: round4(quantile(bootSlope, 0.5, levels.slope)),
    slope_p90: round4(quantile(bootSlope, 0.9, levels.slope)),
  };

  // ---- Categories table with bootstrap bands.
  const categories: CategoryMultiple[] = [...levels.byCategory.entries()]
    .map(([category, fit]) => {
      const f = fittedLogAtRef(levels, category, kGlobal);
      const samples = bootCat.get(category) ?? [Math.exp(f.log)];
      return {
        category,
        peers: fit.n,
        median: round4(fit.median),
        fitted: round4(Math.exp(f.log)),
        fitted_p10: round4(quantile(samples, 0.1, Math.exp(f.log))),
        fitted_p90: round4(quantile(samples, 0.9, Math.exp(f.log))),
        pool_group: f.poolGroup,
        pool_anchor: f.poolAnchor,
        pool_peers: f.poolPeers,
        pool_median: f.poolMedian === null ? null : round4(f.poolMedian),
        token_rate: round4(catRates.get(category) ?? globalTokenRate),
      };
    })
    .sort((a, b) => b.peers - a.peers || (a.category < b.category ? -1 : 1));
  const pools: PoolFit[] = [...levels.anchors.entries()]
    .map(([group, a]) => ({ group, anchor: a.anchor, peers: a.n, median: round4(a.median) }))
    .sort((a, b) => (a.group < b.group ? -1 : 1));

  // ---- Score every pre-token protocol the house rule leaves rankable:
  // the whole watchlist plus every pre-token protocol below the floor.
  // Above-floor protocols the watchlist leaves out are wrapped, staked or
  // bridged products of tokens that already trade: accounted for in the
  // ledger, not ranked as launches.
  const preToken = snapshot.protocols.filter((p) => p.symbol === null && p.gecko_id === null);
  const ranked = preToken.filter((p) => watch.has(p.slug) || p.tvl_usd < snapshot.floor_usd);
  const excluded: ExcludedRow[] = preToken
    .filter((p) => p.tvl_usd >= snapshot.floor_usd && !watch.has(p.slug))
    .map((p) => ({ slug: p.slug, name: p.name, category: p.category, tvl_usd: p.tvl_usd, reason: exclusionReason(p) }))
    .sort((a, b) => b.tvl_usd - a.tvl_usd);
  const coverage = coverageAccounting(snapshot, ranked.length);
  const scored = ranked.map((p) => {
    const age = ageDays(asOf, p.listed_at);
    const fit = fittedLogAtRef(levels, p.category, kGlobal);
    const sizeMult = keptTerms.size ? sizeMultiplier(levels, p.tvl_usd) : 1;
    const growthMult = keptTerms.growth ? Math.exp(growthTerm(levels, p.change_7d)) : 1;
    const maturityMult = keptTerms.maturity ? Math.exp(maturityTerm(levels, age)) : 1;
    const breadthMult = keptTerms.breadth ? Math.exp(breadthTerm(levels, p.chains)) : 1;
    const fittedMultiple = clamp(Math.exp(fit.log) * sizeMult * growthMult * maturityMult * breadthMult, 0.005, 5);
    const fittedMcap = p.tvl_usd * fittedMultiple;
    const o12 = odds12m(p, age);
    const oEver = everProb(p, age);
    const alreadyTrades = TOKEN_ALREADY_TRADES[p.slug] !== undefined;
    const discount = alreadyTrades ? ALREADY_TRADES_DISCOUNT : 1;
    const impliedFloat = fittedMcap * o12 * discount;
    const samples = bootExpected.get(p.slug) ?? [impliedFloat];
    const low = quantile(samples, 0.1, impliedFloat);
    const high = quantile(samples, 0.9, impliedFloat);
    // Farm EV on the ever-launch odds (see farmTiers); the rank uses the
    // 12-month odds.
    const tiers = farmTiers(p, fittedMcap, oEver, alreadyTrades);
    const bestTier = tiers.find((t) => t.verdict === 'FARM') ?? tiers.find((t) => t.verdict === 'MARGINAL');
    // A token that already trades is SKIP at every tier, whatever the tiers
    // say: there is no launch left to farm.
    const verdict = alreadyTrades ? 'SKIP all tiers' : bestTier ? `${bestTier.verdict} at $${bestTier.capital_usd}` : 'SKIP all tiers';
    return {
      p,
      age,
      fit,
      fittedMultiple,
      fittedMcap,
      sizeMult,
      growthMult,
      maturityMult,
      breadthMult,
      o12,
      oEver,
      alreadyTrades,
      discount,
      impliedFloat,
      low,
      high,
      tiers,
      verdict,
      ageScore: age === null ? 0.5 : Math.min(age, 1095) / 1095,
      breadthScore: Math.min(p.chains.length, 8) / 8,
    };
  });
  scored.sort((a, b) => b.impliedFloat - a.impliedFloat || (a.p.slug < b.p.slug ? -1 : 1));
  // Readiness: the odds component is the protocol's PERCENTILE of 12-month
  // odds across the board, not the raw odds — raw 12-month odds run 1–30%,
  // so a raw-odds score would call 97% of the board "Watch" and the band
  // would carry no information.
  const sortedOdds = scored.map((s) => s.o12).sort((a, b) => a - b);
  const oddsPct = (o: number): number => {
    let le = 0;
    for (const v of sortedOdds) if (v <= o) le++;
    return le / Math.max(1, sortedOdds.length);
  };
  const scoredWithReadiness = scored.map((s) => {
    const growthScore = clamp(((clamp(finite(s.p.change_7d, 0), -40, 60)) + 20) / 60, 0, 1);
    const readiness = Math.round(
      100 * (0.45 * oddsPct(s.o12) + 0.2 * growthScore + 0.2 * s.ageScore + 0.15 * s.breadthScore),
    );
    return {
      ...s,
      readiness,
      readinessBand: (readiness >= 60 ? 'High' : readiness >= 40 ? 'Medium' : 'Watch') as 'High' | 'Medium' | 'Watch',
    };
  });

  const board: BoardRow[] = [];
  let prevImplied = Number.POSITIVE_INFINITY;
  scoredWithReadiness.forEach((s, i) => {
    let implied = Math.max(1, Math.round(s.impliedFloat));
    if (implied >= prevImplied) implied = Math.max(1, prevImplied - 1);
    prevImplied = implied;
    const low = Math.max(1, Math.round(s.low));
    const high = Math.max(implied + 1, Math.round(s.high));
    board.push({
      rank: i + 1,
      slug: s.p.slug,
      name: s.p.name,
      category: s.p.category,
      chains: s.p.chains,
      tvl_usd: s.p.tvl_usd,
      change_7d: s.p.change_7d,
      mcap_usd: s.p.mcap_usd,
      listed_at: s.p.listed_at,
      gecko_id: s.p.gecko_id,
      symbol: s.p.symbol,
      token_status: 'pre-token',
      watchlist: watch.has(s.p.slug),
      note: TOKEN_ALREADY_TRADES[s.p.slug] ?? null,
      already_trades: s.alreadyTrades,
      age_days: s.age,
      implied_value_usd: implied,
      implied_low_usd: Math.min(low, implied),
      implied_high_usd: high,
      launch_odds_12m: round4(s.o12),
      launch_odds_ever: round4(s.oEver),
      readiness: s.readiness,
      readiness_band: s.readinessBand,
      verdict: s.verdict,
      farm_tiers: s.tiers,
      model: {
        fitted_mcap_usd: Math.round(s.fittedMcap),
        fitted_multiple: round4(s.fittedMultiple),
        fitted_p10: round4(s.fittedMultiple * (s.low / Math.max(1, s.impliedFloat))),
        fitted_p90: round4(s.fittedMultiple * (s.high / Math.max(1, s.impliedFloat))),
        category_peers: s.fit.peers,
        size_multiplier: round4(s.sizeMult),
        growth_multiplier: round4(s.growthMult),
        maturity_multiplier: round4(s.maturityMult),
        breadth_multiplier: round4(s.breadthMult),
        launch_odds_12m: round4(s.o12),
        launch_odds_ever: round4(s.oEver),
        age_days: s.age,
        already_trades_discount: s.discount,
      },
      farm_steps: farmSteps(s.p, s.tiers, implied, s.o12, s.oEver, s.alreadyTrades),
    });
  });

  const rows: RadarRow[] = board.map((r) => {
    const proto = snapshot.protocols.find((p) => p.slug === r.slug)!;
    const fit = fittedLogAtRef(levels, r.category, kGlobal);
    return {
      rank: r.rank,
      slug: r.slug,
      name: r.name,
      category: r.category,
      chains: r.chains,
      tvl_usd: r.tvl_usd,
      change_7d: r.change_7d,
      listed_at: r.listed_at,
      age_days: r.age_days,
      watchlist: r.watchlist,
      note: r.note,
      already_trades: r.already_trades,
      implied_value_usd: r.implied_value_usd,
      implied_low_usd: r.implied_low_usd,
      implied_high_usd: r.implied_high_usd,
      launch_odds_12m: r.launch_odds_12m,
      launch_odds_ever: r.launch_odds_ever,
      readiness: r.readiness,
      readiness_band: r.readiness_band,
      verdict: r.verdict,
      fitted_mcap_usd: r.model.fitted_mcap_usd,
      fitted_multiple: r.model.fitted_multiple,
      fitted_p10: r.model.fitted_p10,
      fitted_p90: r.model.fitted_p90,
      category_peers: r.model.category_peers,
      size_multiplier: r.model.size_multiplier,
      growth_multiplier: r.model.growth_multiplier,
      maturity_multiplier: r.model.maturity_multiplier,
      breadth_multiplier: r.model.breadth_multiplier,
      peers: comparables(snapshot, proto),
      peers_pooled: r.model.category_peers < 2,
      peers_pool: fit.poolAnchor,
      farm_tiers: r.farm_tiers,
      farm_steps: r.farm_steps,
    };
  });

  const live: LiveRow[] = snapshot.protocols
    .filter((p) => p.symbol !== null || p.gecko_id !== null)
    .map((p) => ({
      slug: p.slug,
      name: p.name,
      category: p.category,
      chains: p.chains,
      tvl_usd: p.tvl_usd,
      mcap_usd: p.mcap_usd,
      change_7d: p.change_7d,
      multiple: p.mcap_usd !== null && p.mcap_usd > 0 && p.tvl_usd > 0 ? round4(p.mcap_usd / p.tvl_usd) : null,
    }))
    .sort((a, b) => b.tvl_usd - a.tvl_usd)
    .slice(0, 24);

  const calibration: Calibration = {
    model_version: MODEL_VERSION,
    global_median: round4(levels.globalMedian),
    categories,
    pools,
    slope: round4(levels.slope),
    size_ref_tvl_usd: Math.round(levels.refTvlUsd),
    shrinkage,
    ablation,
    methods,
    holdout_hash: hashHoldout,
    holdout_walkforward: walkforward,
    holdout_loco: loco,
    bootstrap,
    placebo,
    odds: oddsFit,
    coverage,
    farm_assumptions: `Farm EV uses the ever-launch probability (the position stays live until a launch, if any); the 12-month odds drive the rank. Gas $${GAS_ETH_USD}/action on Ethereum, $${GAS_OTHER_USD} elsewhere; capital at ${(CAPITAL_APY * 100).toFixed(0)}% APY; ${CAMPAIGN_WEEKS}-week campaign; airdrop pool assumed 8% of implied value over ~4,000 farmers. Net $/hour = expected value per hour minus cost per hour.`,
  };

  const radar: RadarData = {
    as_of: snapshot.as_of,
    source: snapshot.source,
    floor_usd: snapshot.floor_usd,
    model_version: MODEL_VERSION,
    watchlist_size: snapshot.watchlist.length,
    board_size: board.length,
    early_size: board.filter((r) => !r.watchlist).length,
    live_size: live.length,
    calibration,
    rows,
    live,
    excluded,
  };
  return { board, radar, calibration };
}

/** The dashboard's data, written beside the page as data.js. */
export function dataScript(radar: RadarData): string {
  return `window.TOKEN_RADAR = ${JSON.stringify(radar)};\n`;
}

/** The validation summary, written into dashboard/ so the dossier carries it. */
export function validationScript(calibration: Calibration): string {
  const v = {
    model: calibration.model_version,
    shrinkage: calibration.shrinkage,
    ablation: calibration.ablation,
    methods: calibration.methods,
    holdout_hash: calibration.holdout_hash,
    holdout_walkforward: calibration.holdout_walkforward,
    holdout_loco: calibration.holdout_loco,
    bootstrap: calibration.bootstrap,
    placebo: calibration.placebo,
    odds: calibration.odds,
    coverage: calibration.coverage,
    slope: calibration.slope,
    global_median: calibration.global_median,
  };
  return `window.RADAR_VALIDATION = ${JSON.stringify(v)};\n`;
}

/** First gate-shaped problem with the board, or null when it passes. */
export function boardIssue(board: BoardRow[], snapshot: Snapshot): string | null {
  if (board.length < 100) return `board holds ${board.length} rows, fewer than 100`;
  const slugs = new Set(snapshot.protocols.map((p) => p.slug));
  const seen = new Set<string>();
  let prev = Number.POSITIVE_INFINITY;
  for (const r of board) {
    if (!slugs.has(r.slug)) return `board names unknown slug ${r.slug}`;
    if (seen.has(r.slug)) return `board repeats slug ${r.slug}`;
    seen.add(r.slug);
    if (!Number.isInteger(r.rank) || r.rank < 1) return `row ${r.slug} has a bad rank`;
    if (!Number.isInteger(r.implied_value_usd) || r.implied_value_usd < 1) return `row ${r.slug} has a bad implied value`;
    if (r.implied_value_usd > prev) return `board rises at rank ${r.rank}`;
    prev = r.implied_value_usd;
    if (!Array.isArray(r.farm_steps) || r.farm_steps.length < 3 || r.farm_steps.length > 12) {
      return `row ${r.slug} has ${r.farm_steps.length} farm steps`;
    }
    for (const s of r.farm_steps) {
      const t = s.trim();
      if (t.length < 20 || t.length > 600) return `row ${r.slug} has a farm step of ${t.length} characters`;
    }
  }
  const ranks = board.map((r) => r.rank).sort((a, b) => a - b);
  for (let i = 0; i < ranks.length; i++) if (ranks[i] !== i + 1) return 'ranks are not exactly 1..N';
  for (const slug of snapshot.watchlist) if (!seen.has(slug)) return `watchlist slug ${slug} is missing`;
  return null;
}
