// Token Radar radar-6 (Node 22, standard library only).
//
// Reads the sealed snapshot from /input/snapshot.json (or --input <file|dir>),
// scores every pre-token protocol with the model in lib/model.ts, writes the
// ranked board to /output/board.json, writes the dashboard's data beside the
// page, copies this repository's dashboard/ and screenshots/ to /output, and
// writes /output/dossier.json with the vendored make.fun library.
//
// The dashboard is a static page, no framework and no network:
// dashboard/index.html, dashboard/app.css and dashboard/app.js read
// /output/data.js, which this program writes from the same board the gate
// reads, so the page and the board can never disagree. The validation strip
// the page shows comes from the same calibration object, written as
// dashboard/validation.js so the dossier the judge reads carries the real
// numbers too.
//
// Output files are written mode 0644 and directories 0755: the grader's
// sandbox may pre-create /output read-only, and a copied file that keeps a
// read-only source mode cannot be overwritten later.
//
// Outside the grader's container, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts --input snapshot.json

import { chmodSync, copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { boardIssue, buildRadar, dataScript, parseSnapshot, validationScript } from './lib/model.ts';
import { buildDossier } from './vendor/makefun-board.ts';

const here = fileURLToPath(new URL('.', import.meta.url));

/** The scorer's own caps (reference/gate.json): the text cap shapes the bytes, the rest refuse. */
const TEXT_MAX_BYTES = 65_536;
const SCREENSHOT_CAPS = { max: 4, max_bytes: 524_288 };
const IMAGE_NAME = /^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/;

/** --name <value> out of the arguments, or the fallback. */
function arg(name: string, fallback: string): string {
  const at = process.argv.indexOf(`--${name}`);
  if (at >= 0 && at + 1 < process.argv.length) return process.argv[at + 1]!;
  const withEquals = process.argv.find((a) => a.startsWith(`--${name}=`));
  return withEquals === undefined ? fallback : withEquals.slice(name.length + 3);
}

const inputArg = arg('input', process.env.MAKEFUN_INPUT_DIR ?? '/input');
const inputFile = inputArg.endsWith('.json') ? inputArg : join(inputArg, 'snapshot.json');
if (!existsSync(inputFile)) {
  process.stderr.write(`token radar: no snapshot at ${inputFile}: pass --input <snapshot.json|directory> or mount the sealed /input\n`);
  process.exit(2);
}
const out = arg('output', process.env.MAKEFUN_OUTPUT_DIR ?? '/output');

const snapshot = parseSnapshot(readFileSync(inputFile, 'utf8'));
const { board, radar, calibration } = buildRadar(snapshot);
const issue = boardIssue(board, snapshot);
if (issue !== null) {
  process.stderr.write(`token radar: the model wrote a board the gate refuses: ${issue}\n`);
  process.exit(1);
}

/** Create a directory (0755) if it does not exist yet; never chmod a directory
 *  somebody else owns — the grader may pre-create /output under another owner,
 *  and chmod on it would fail with EPERM. */
function ensureDir(dir: string): void {
  if (!existsSync(dir)) {
    mkdirSync(dir, { recursive: true });
    chmodSync(dir, 0o755);
  }
}

/** Write a file into /output and leave it world-readable (0644), whatever the umask. */
function writeOutput(path: string, data: string): void {
  writeFileSync(path, data);
  chmodSync(path, 0o644);
}

ensureDir(out);

// board.json carries the rows the gate reads, plus the fitted model in full:
// the ablation table, the method comparison, all three hold-out validations,
// the bootstrap bands, the placebo run, the odds calibration and the
// 758-protocol coverage accounting, so the board is self-describing.
writeOutput(
  join(out, 'board.json'),
  `${JSON.stringify({
    rows: board,
    model_version: radar.model_version,
    as_of: snapshot.as_of,
    floor_usd: snapshot.floor_usd,
    watchlist_size: snapshot.watchlist.length,
    calibration,
    formula:
      'implied = round(tvl_usd x fitted_multiple x launch_odds_12m x already_trades_discount); fitted_multiple = empirical-Bayes shrinkage blend of the category median, its family anchor and the global median of the 128 priced peers (mcap/TVL), tilted by the fitted size slope; only terms that beat the previous variant on BOTH held-out folds are kept (see ablation); launch_odds_12m = (F(age+365)-F(age))/(1-F(age)) from a logistic survival model on age, log TVL, category token rate and growth, penalty chosen by 5-fold CV on Brier; range = bootstrap P10..P90 of the expected value over 200 resamples refitting both halves',
  })}\n`,
);
writeOutput(join(out, 'data.js'), dataScript(radar));

/** Copy one directory's regular files into `to`, skipping names that start with a dot. */
function copyFiles(from: string, to: string): string[] {
  if (!existsSync(from)) return [];
  ensureDir(to);
  const copied: string[] = [];
  for (const name of readdirSync(from)) {
    if (name.startsWith('.')) continue;
    const path = join(from, name);
    if (!statSync(path).isFile()) continue;
    // copyFileSync carries the source mode over: a read-only /bot (0444) would
    // leave a read-only copy that a later step cannot overwrite.
    const dest = join(to, name);
    copyFileSync(path, dest);
    chmodSync(dest, 0o644);
    copied.push(name);
  }
  return copied;
}

const dashFiles = copyFiles(join(here, 'dashboard'), join(out, 'dashboard'));
writeOutput(join(out, 'dashboard', 'validation.js'), validationScript(calibration));
const shots = copyFiles(join(here, 'screenshots'), join(out, 'screenshots'));
if (shots.length < 3) {
  process.stderr.write(`token radar: screenshots/ holds ${shots.length} image${shots.length === 1 ? '' : 's'}: hand in 3, the board, a detail view and a filtered view\n`);
  process.exit(1);
}
for (const name of shots) {
  if (!IMAGE_NAME.test(name)) {
    process.stderr.write(`token radar: screenshots/${name}: a name is letters, digits and . _ -, 1 to 128 characters\n`);
    process.exit(1);
  }
}

// The dossier is written last: the scorer rebuilds it from this /output and compares bytes.
writeOutput(
  join(out, 'dossier.json'),
  buildDossier(out, { text_max_bytes: TEXT_MAX_BYTES, screenshots: SCREENSHOT_CAPS, dashboard: { max_files: 400, max_bytes: 4_194_304 } }),
);

process.stdout.write(
  `token radar: ${snapshot.protocols.length} protocols, ${snapshot.watchlist.length} on the watchlist, ${board.length} rows scored (${radar.early_size} early, ${radar.live_size} live set aside)\n` +
    `token radar: hold-out hash-fold median |log error| ${calibration.holdout_hash.median_abs_log_error} (naive ${calibration.holdout_hash.naive_median_abs_log_error}), ${calibration.holdout_hash.within_2x_pct}% within 2x; walk-forward ${calibration.holdout_walkforward.median_abs_log_error} (naive ${calibration.holdout_walkforward.naive_median_abs_log_error}); LOCO ${calibration.holdout_loco.median_abs_log_error} (naive ${calibration.holdout_loco.naive_median_abs_log_error})\n` +
    `token radar: odds Brier ${calibration.odds.cv_brier} (naive ${calibration.odds.naive_brier}); bootstrap global multiple P10-P90 ${calibration.bootstrap.global_multiple_p10}-${calibration.bootstrap.global_multiple_p90}; placebo median |log error| ${calibration.placebo.median_abs_log_error} vs real ${calibration.placebo.real_median_abs_log_error}\n` +
    `token radar: shrinkage k=${calibration.shrinkage.chosen_k}; kept terms: ${calibration.ablation.filter((a) => a.kept).map((a) => a.name).join('; ')}\n` +
    `token radar: wrote ${join(out, 'board.json')}, ${join(out, 'data.js')}, ${join(out, 'dashboard')} (${dashFiles.length + 1} files), ${join(out, 'screenshots')} (${shots.length} images) and ${join(out, 'dossier.json')}\n`,
);
