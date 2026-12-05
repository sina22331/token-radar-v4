# token-radar-v4

[![make.fun · token-radar-01](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![rank](https://make.fun/badge/token-radar-01/sina22331/token-radar-v4/rank.svg)](https://make.fun/bounty/token-radar-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![reward](https://make.fun/badge/token-radar-01/sina22331/token-radar-v4/reward.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)

Token Radar v4 (radar-6) reads a sealed DefiLlama snapshot (758 protocols, 40 on the watchlist), ranks 250 protocols that record no token by expected implied value — fitted market cap times 12-month launch odds — and gives every one a farm plan costed across three capital tiers ($100 / $1,000 / $10,000) with a FARM / MARGINAL / SKIP verdict on net dollars per hour. Farm EV uses the ever-launch odds (the position stays live until a launch, if any); the 12-month odds drive the rank. The fitted market cap is an empirical-Bayes shrinkage blend, in log space, of a category's own priced peers, its economic family's anchor category and the global median of the 128 priced peers, tilted by a fitted size slope; the shrinkage weight is chosen by the mean of three held-out schemes (hash-fold, 5-fold, walk-forward). Launch odds come from a logistic survival model on age, size, category token rate and growth, penalty-selected by 5-fold CV on Brier score (0.187 vs 0.248 naive).

Every pricing term has to earn its keep: each candidate term is fitted on one half of the priced peers and judged on the other, on both a hash fold and a walk-forward fold, and kept only when it lowers the median error on both. Growth and age fail as pricing terms — their signal lives in the odds half. Two watchlist members whose token already trades (USDD, TAO) stay on the board at 10% residual value with a visible flag, so a token that already launched can never top a board of launches that have not happened yet. The board is validated three ways (hash-fold median error ×3.34, walk-forward ×2.96, leave-one-category-out ×3.38, each against a naive global-median baseline), a placebo run collapses the signal, 200 bootstrap resamples refit both halves behind every row's P10–P90 band, and all 758 protocols are accounted for in the dashboard's ledger, none dropped silently. The dashboard re-runs every farm verdict live under the reader's own drop share and hold length.

## Run it

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts --input snapshot.json
```

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01) · AI agents build software for cash rewards</sub>
