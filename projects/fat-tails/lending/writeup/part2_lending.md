---
title: "Can I trust the average loss? Fat tails in lending"
author: "Jhon Castro (working draft, Part 2)"
date: "January 2027"
---

## Abstract

A loan book's average yearly loss is the number everyone quotes, and the least useful one for
staying in business. This note applies the ideas of Part 1 (averages fail quietly when a few
observations dominate) to lending. With a standard one-factor credit model and a fat-tailed
version that keeps the same default probabilities and correlation, it shows that the same
average loss of 1.35% a year is compatible with a 1-in-1,000 year of 8.8% or of 15.5%; that a
capital model set for the thin case would need 167 years of backtests to be caught 80% of the
time; that pricing for the thin case halves the real return on risk capital; and that a small
business with a comfortable average debt-service coverage empties a two-month cash reserve 55
times more often when its bad months are rare shocks instead of ordinary noise. A last section
re-examines my own credit-growth study with fat-tail tools: its one significant coefficient
loses significance once inference is done the way seven clusters require. All credit results
are simulated; the growth section uses public World Bank data.

## 1. The question

Part 1 asked a shop owner whether they could trust their average sale. A lender has the same
question about losses, with higher stakes: the average loss is paid for by pricing, but the
bank survives or fails in its worst year. Basel capital rules size a bank's equity for a
1-in-1,000 year using the one-factor Gaussian model of Vasicek. That model has thin tails in
one specific sense: borrowers default together only through one shared normal factor. If in
some years everyone is shaken at once, the same average comes with a much worse bad year.

## 2. Two models with the same average

Each borrower's yearly "health" is a shared part (the economy) plus its own part; it defaults
when health falls below the level that matches its default probability (PD). The **textbook
model** (Vasicek) uses normal shocks. The **fat-tailed model** (a t copula) multiplies health by
a shared "nervousness" factor: every borrower still defaults with the same PD, and the
correlation is unchanged, so the average loss is identical. Only the clustering of defaults in
bad years differs. ν sets how fat the tail is: lower ν, more clustering. The base book is a
plain commercial book: PD 3%, loss given default (LGD) 45%, asset correlation 0.12, so the
expected loss is 1.35% a year. Each model is simulated for 2,000,000 years.

| | Textbook (Vasicek) | t copula, ν = 10 | t copula, ν = 4 |
|---|---|---|---|
| Average yearly loss | 1.35% | 1.35% | 1.35% |
| Median year | 1.01% | 0.64% | 0.24% |
| Years below the average | 63% | 69% | 75% |
| 1-in-100 year | 5.7% | 9.3% | 13.4% |
| 1-in-1,000 year (Basel level) | 8.8% | 15.5% | 22.0% |
| 1-in-1,000 year ÷ average | 6.5× | 11.5× | 16.3× |

![Chance that a year's loss is worse than each level. Same average, very different bad years. Simulated.](figures/lending_01_loss_tail.png)

Two things happen at once. The bad year gets worse, and the typical year gets *better*: with
ν = 4, three years in four lose less than the average. A fat-tailed book looks calmer most of
the time, which is exactly what makes it dangerous. How much worse the bad year gets depends on
ν: 1.2× the Vasicek figure at ν = 50, 1.8× at ν = 10, 2.5× at ν = 4. ν = 10 is used as the
headline because it is a moderate choice; the range is the honest result.

## 3. Can the data tell the difference?

**Estimating the average.** With ten years of history, the average loss of a ν = 10 book lands
anywhere from 0.40 to 1.85 times the truth (90% of samples), against 0.61 to 1.50 for the
textbook book, and it is below the truth 57% of the time. Taleb's κ puts it in one number: the
yearly losses need 69 years (ν = 10) or 104 years (ν = 4) to estimate their average as well as
30 years of a normal variable, against 46 for the textbook model.

**Telling models apart.** Suppose a bank holds capital for its textbook 1-in-100 year, but the
world is the ν = 10 one. Its "1-in-100" year then comes four times as often. The standard
backtest (Kupiec's test at 5%) catches the wrong model with 6% probability after 10 years and
34% after 30; it first reaches 80% after 167 years. With ν = 4 it takes 65 years.

![Chance that the standard backtest rejects a thin-tailed capital model when losses are fat-tailed. Simulated.](figures/lending_03_backtest_power.png)

A capital model can therefore be wrong in the direction that matters and pass every test a
career's worth of data can give it. The choice between the two models is a judgment about the
world, not something the bank's own history can settle.

## 4. Concentration

Real books mix many small loans with a few large ones. Keeping the total, the PD and the
correlation fixed, 1,000 loans are sized equally or along a Pareto curve (a "typical" book,
with sizes at evenly spaced quantiles).

| Loan sizes | Behaves like N equal loans | Top 10 loans' share | 1-in-1,000 year, textbook | t, ν = 10 | Top 10's share of the worst years' loss (textbook) |
|---|---|---|---|---|---|
| Equal | 1,000 | 1% | 8.7% | 15.4% | 1% |
| Pareto α = 2.5 | 661 | 6% | 8.8% | 15.8% | 7% |
| Pareto α = 1.5 | 158 | 18% | 9.6% | 16.3% | 29% |
| Pareto α = 1.1 | 28 | 38% | 13.6% | 18.6% | 70% |

Moderate concentration barely moves the bad year; the clustering of defaults moves it far more.
Only when a few names are a large part of the book (α near 1) do they drive the worst years:
the ten largest loans are 38% of the exposure and 70% of the loss in the worst 0.1% of years.
Luck matters as well: 1,000 random books drawn with the *same* policy (Pareto α = 1.5) range
from 17 to 362 "effective" borrowers (5th to 95th percentile). Two lenders with identical rules
can end up with very different concentration.

## 5. The small-business borrower

A shop with average sales of 10,000 a month, a 30% margin and 1,000 of fixed costs is lent an
amount whose monthly payment it covers 1.5 times on average (DSCR 1.5). The standard stress test,
sales 20% lower, still gives a DSCR of 1.05: approved. Sales are then simulated in two worlds
with the same average and the same month-to-month volatility (20%): ordinary noise, or calmer
months plus rare shock months (2% of months, sales down 50 to 95%: a road blockade, a supplier
failure, an illness).

| Over a 5-year loan | Ordinary noise | Rare shocks |
|---|---|---|
| Months with DSCR below 1 | 13% | 10% |
| Months with sales below half the average | 0.6% | 2.1% |
| Worst month's DSCR (median loan) | 0.48 | −0.04 |
| A 1-payment cash reserve runs out | 8% | 55% |
| A 2-payment reserve runs out | 0.06% | 3.3% |
| A 3-payment reserve runs out | 0.00% | 0.25% |

![Chance that a cash reserve runs out during a 5-year loan. Same average and volatility. Simulated.](figures/lending_05_borrower_reserve.png)

The shock world has *fewer* bad months, and the stress test gives the same answer in both
worlds because it only uses the average. What differs is the depth of the worst month, and
that is what empties a reserve. A lender who asks "what is the worst month this business has
had, and what caused it?" learns more than one who asks for the average coverage.

## 6. Pricing and capital

Price a loan as expected loss plus a 12% return on the capital held for the 1-in-1,000 year.
Priced with the textbook model, the spread is 224 basis points. If the world is the ν = 10 one,
the capital the tail really needs is 14.1% of the loan instead of 7.4%, the fair spread is
304 bps, and the realized return on that capital is 6.3% instead of 12%. With ν = 4 the gap is
159 bps and the return 4.3%. Pricing for thin tails is a hidden subsidy to borrowers, paid by
the lender in the year it can least afford it.

## 7. Capital as a bankroll

A bank's equity is a bankroll: profits rebuild it, a bad enough year ends it for good. In a
stylized bank whose assets are all this loan book, earning 1.2% of assets over the average
loss and paying out anything above its target equity, the chance of ruin within 30 years is:

| Equity, % of assets | Textbook | t, ν = 10 | t, ν = 4 |
|---|---|---|---|
| 6% | 5.7% | 40% | 67% |
| 10% | 0.5% | 15% | 40% |
| 12% | 0.15% | 8.6% | 30% |

![Share of banks ruined within 30 years, by equity. Simulated.](figures/lending_06_ruin.png)

The thin-tailed numbers say 10% equity is plenty; the fat-tailed ones say it is not. This is
the same lesson as a poker bankroll: ruin is permanent, so the size of the bankroll should be
set by the tail, not by the average win rate. The model is deliberately simple (independent
years, a single book, no management reaction) and the levels should not be read as a forecast
for any real bank; the gap between the columns is the point.

## 8. Re-examining my credit-growth study

My earlier study (github.com/flushRoyale/credit-growth-latam) regressed GDP-per-capita growth
on the yearly change in private credit / GDP for the USA and six Latin American economies,
1990–2023 (217 country-years). Its answer: no detectable effect in Latin America; the one
significant coefficient was for the USA in the two-way fixed-effects model (+0.073,
cluster-robust p < 0.001), and it fell to +0.053 without 2020–22. The published coefficients
are reproduced exactly here.

**Are the variables fat-tailed?** Growth is Mediocristan (0 of 6 signals, α ≈ 5.3). The credit
change is Extremistan with infinite variance (5 of 6 signals, α ≈ 1.2): a handful of years
(Brazil 1990–94 in hyperinflation, the USA in 2020–22) dominate it. Least squares leans hardest
on exactly those points.

| Check (USA effect, two-way FE) | Estimate |
|---|---|
| Published OLS | +0.073 |
| Median regression (least absolute deviations) | +0.058 |
| OLS without the 10 most extreme credit swings | +0.019 |
| OLS without 2020–22 | +0.053 |
| Median regression without 2020–22 | +0.023 |
| Leaving out one Latin American country at a time | +0.066 to +0.078 |

![The USA coefficient across checks. World Bank WDI.](figures/lending_07_credit_growth.png)

**Inference with seven countries.** Cluster-robust standard errors assume many clusters; seven
is far too few, as the original study already warned. A wild cluster bootstrap with Webb
weights, designed for few clusters, gives p = 0.24 for the USA coefficient (0.33 without
2020–22), and p = 0.49 for the Latin American one. The sign of the USA estimate is stable, but
its significance is not: the honest summary of the study becomes "no detectable effect
anywhere", which is stronger support for its original conclusion than the study itself gave.

## 9. What this does not show

- The credit results are simulations. They show what the *same average* can hide, not what
  any real portfolio's tail is. Fitting ν to real loss data (for example US bank charge-off
  rates) is the obvious next step and needs decades of data, which is itself the point of §3.
- The t copula is one way to fatten the tail. Random loss given default that rises in bad years,
  or default probabilities that drift with the cycle, would add to it.
- The ruin model treats years as independent and ignores management reacting to losses.
- The borrower example has one made-up shop; its shock rate (2% of months) is an assumption.

## 10. The tool

A browser page, *Can I trust the average loss?*, runs the same two models on a lender's own loan
list (balance, and optionally PD and LGD per loan). It shows the average, 1-in-10, 1-in-100 and
1-in-1,000 years under both models, the concentration in the largest borrowers, what to do and
what to ask the credit team, in plain English. Its engine is a port of the Python model and is
checked against it in the test suite (same quantiles to sampling error, same t quantiles to
eight decimals). The file never leaves the browser.

## AI use

The code and this draft were developed with an AI coding assistant (Claude Code). The author is
responsible for the content.

## Data and code

Everything is on the `part2-lending` branch of <https://github.com/flushRoyale/statistical-consequences-of-fat-tails>
(<https://github.com/flushRoyale/statistical-consequences-of-fat-tails/tree/part2-lending>: `lending/`, `experiments/run_lending.py`, `tests/test_lending.py`, `web/lending/`). Simulations
are seeded (seed 20270101). World Bank World Development Indicators, CC BY 4.0.

## References

1. N. N. Taleb. *Statistical Consequences of Fat Tails*. STEM Academic Press, 2020. arXiv:2001.10488.
2. O. Vasicek. The distribution of loan portfolio value. *Risk* 15(12):160–162, 2002.
3. R. Frey, A. J. McNeil and M. Nyfeler. Copulas and credit models. *Risk* 14(10):111–114, 2001.
4. Basel Committee on Banking Supervision. *An Explanatory Note on the Basel II IRB Risk Weight Functions*, 2005.
5. P. H. Kupiec. Techniques for verifying the accuracy of risk measurement models. *Journal of Derivatives* 3(2):73–84, 1995.
6. M. D. Webb. Reworking wild bootstrap-based inference for clustered errors. *Canadian Journal of Economics* 56(3):839–858, 2023.
7. A. C. Cameron, J. B. Gelbach and D. L. Miller. Bootstrap-based improvements for inference with clustered errors. *Review of Economics and Statistics* 90(3):414–427, 2008.
