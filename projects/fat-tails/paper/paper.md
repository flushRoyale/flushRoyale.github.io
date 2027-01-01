---
title: "Can I trust the average? A fat-tail diagnostic as code, as an agent skill, and as a plain-language report"
author: "Jhon Castro (working draft)"
date: "January 2027"
---

## Abstract

Averages, standard deviations and correlations are the default tools for a first look at
business data, and they fail quietly when a few observations dominate the total. We build a
diagnostic that answers a practitioner's question, *can I trust the average here?*, at four
levels of a table (one row, one customer, one item per day, the whole business per day). It
is based on N. N. Taleb's distinction between thin-tailed "Mediocristan" and fat-tailed
"Extremistan". Six scale-free tail statistics are compared with an exponential benchmark of
the same size, and each finding is turned into a question for someone who knows the business,
not an instruction. The diagnostic exists in three implementations (Python, SQL and a
browser version), which agree to nine significant digits on the statistics and give identical
verdicts on 776,000 rows of real transactions. It is also packaged as an agent skill whose
instructions were revised after a context-free agent followed them and listed every point
where it had to guess. On a French bakery and a UK online wholesaler, the diagnostic
rediscovers, without dataset-specific code, what was first found by hand. We report the
failures found along the way, several of which were the very selection bias the method warns
about.

## 1. Introduction

A new analyst handed a company's sales file will usually compute averages first. In thin-tailed
data that is fine. In fat-tailed data the sample mean converges slowly, underestimates the true
mean most of the time, and can be dominated by a single observation [1]. Taleb's *Statistical
Consequences of Fat Tails* argues that this is the ordinary case in economics and finance, not
an exception, and gives tools to tell the two worlds apart [1, 2].

Those tools are written for statisticians. The people who most need the answer, an analyst in
their first week at a business, a trader sizing up an unfamiliar company, a manager reading a
dashboard, need three things instead: whether the average can be trusted, what to use if not,
and what to ask the people who know the business. The last point matters because the patterns
that decide the tail (a holiday, a few large customers, a product that sells out by noon) are
usually known to practitioners and invisible in the data, which is Taleb's "green lumber"
problem: knowing a business's story is not knowing its exposure.

This report describes a diagnostic built around that question, the evidence that it works, and
what it took to make its judgment transferable: to another implementation, to an AI agent,
and to a reader with no statistics.

**Contributions.**

1. A level-by-level fat-tail diagnostic whose verdicts rest on an explicit thin/fat boundary
   (the exponential), with the checks a practitioner would make (cancellations, fee codes,
   calendar, customer concentration, intermittent demand, sell-outs, co-movement).
2. Three implementations checked against each other, and a simulation study checked against
   published values.
3. A protocol that asks for the user's prior before showing results, and scores it.
4. An evaluation method for agent instructions: a context-free agent follows the skill and
   reports every point of friction.
5. An account of the failures, with how each was found.

## 2. Background

**Thin and fat tails.** A distribution has a power-law tail with exponent α if
$P(X > x) \propto x^{-\alpha}$ for large $x$. Moments of order α and above do not exist: for α ≤ 2 the
variance is infinite, and for α ≤ 1 so is the mean. The Hill estimator gives α from the k
largest observations [3]. Distributions whose tails fall off faster than an exponential, such
as the Gaussian, are thin-tailed. Taleb calls the two worlds Mediocristan and Extremistan [1].

**How much data.** Taleb's κ measures how fast sums of draws settle. With
$M(n) = \mathbb{E}|S_n - \mathbb{E} S_n|$ for the sum $S_n$ of $n$ draws,
$\kappa(n_0, n) = 2 - \log(n/n_0) / \log(M(n)/M(n_0))$, which is 0 for the Gaussian and 1 for the
Cauchy. The number of observations needed to match the error of the mean of $n_g$ Gaussian ones
is $n_g^{1/(1-\kappa)}$ [2].

**Why practitioners matter.** Several of the mechanisms that make business data fat-tailed
are known in advance to the people inside: a calendar, a customer list, a product that runs
out. Whether a fat tail from mixing groups is "real" depends on whether the group is known
before the exposure (Section 4.4).

## 3. Method

### 3.1 The detector

For a column of values, signed data are replaced by their distance from the median. Six
scale-free statistics are computed:

| Statistic | Fat if |
|---|---|
| largest value's share of the total | higher |
| top 1% share of the total | higher |
| max-to-sum ratio of 4th powers | higher |
| Hill estimate of α from the top k = 2% (between 10 and n/10) | lower |
| mean excess above the 99th percentile ÷ above the 90th | higher |
| share of values above the 95th percentile that also exceed twice it | higher |

Each is compared with the same statistic on 200 exponential samples of the same size (50 above
50,000 values). The exponential sits at the boundary between thin and fat tails, so a value
beyond its 95th percentile (5th for α) is a fat-tail signal. With 0–1 signals the verdict is
Mediocristan; with 4 or more and α ≤ 4 it is Extremistan, split by α into finite variance
(2 < α ≤ 4), infinite variance (1 < α ≤ 2) and no mean (α ≤ 1); otherwise a gray zone. When α
cannot be estimated because too few values are non-zero but 4 or more signals fire, the verdict
is infinite variance: the conservative choice. Each regime maps to a fixed list of methods to
use and to avoid (for example, under infinite variance: tail exponent, extreme value theory,
median and MAD; avoid standard deviation, Pearson correlation, OLS and Gaussian intervals).

### 3.2 From a column to a business: the profile

Given a table with a measure and, optionally, a date, item, customer, order id and time of day,
the profile asks what a practitioner would ask in their first week:

- **Traps.** Positive rows exactly reversed by a negative row with the same item, customer and
  size (cancellations, typos) are reported and removed; item codes that look like fees or
  postage are flagged.
- **Levels.** The detector is run on one row, on each customer's total, on the daily total of
  each of the six largest items (the level's verdict is the typical item, with the mix
  reported), and on the whole business per day.
- **Groups.** Whether the tail is inside most large groups or only appears when they are mixed.
- **Calendar.** Seasonal ratio, the days that most exceed the median for their month and
  weekday, and, in Python, whether they are public holidays or bridge days.
- **Intermittent demand.** Items with no activity on half the days or more [4].
- **Sell-outs.** Whether an item stops appearing three hours or more before the day's last
  event more often than chance, where chance places the same number of events at random among
  that day's events.
- **Co-movement.** Rank correlation of the items' daily totals after dividing each by its median
  for the same month and weekday. Summing parts thins the tail only if their surprises are
  independent.

Each finding carries a question for someone who knows the business. The tool finds patterns;
the practitioner explains them.

### 3.3 Prior first, then score

Before any result is shown, the user states a prior for one row and for the whole business
per day (thin, gray or fat) and names the drivers they expect. The verdict is scored as a *hit*,
*said thinner* (the prior missed a tail the data show) or *said fatter* (kept: calm data cannot
rule out a tail). The recommended methods are always those of the fatter of prior and data,
because data can refute thin tails but never confirm them. Each run, and what the user says
they will do differently, is appended to a log.

### 3.4 Three implementations

The same method exists as a Python package with a command line, as a single SQL script that
simulates its own exponential benchmark inside the database (`-LN(1 − random())`, with data in
sample 0 and the benchmark in samples 1–200, so one `GROUP BY` computes every statistic), and
as a browser page whose engine runs in a Web Worker so the user's file never leaves their
computer.

## 4. Validation

### 4.1 Against theory and published values

With a variance-reduced estimator of M(n) (using $\mathbb{E}|S - n\mu| = 2\,\mathbb{E}[(n\mu - S)^{+}]$, whose
summand is bounded for right-skewed data), 300,000 simulated sums per n give κ(1,2) = 0.834 for a Pareto
with α = 1.25, against 0.829 in Taleb's Table II [2]; a naive estimator was unstable for
α ≤ 1.25. The 80/20 Pareto (α ≈ 1.16) needs about 5.6 × 10¹⁰ observations to estimate its mean
as well as 30 Gaussian ones (Figure 1).

![Observations needed to estimate the mean as well as 30 Gaussian ones, from κ(1,30) estimated by Monte Carlo (300,000 trials per n). Log scale; simulated data.](figures/kappa_sample_size.png)

On simulated samples of 5,000, Gaussian, uniform and exponential data are classified
Mediocristan with 0 of 6 signals; Pareto samples with α = 2.5, 1.5 and 0.8 and a Student t with
α = 3 fall in their Extremistan band. Pure exponential data, the boundary case, raise a false
alarm in at most 3 of 30 runs.

### 4.2 Between implementations

On nine test sets, including mostly-zero data and a sample size where Python's default
rounding differs from SQL's, the SQL statistics match Python's to 1 × 10⁻⁹ relative error on
DuckDB 2.0 and PostgreSQL 16. The browser version gives the same verdict at every level, the
same drivers and the same tail exponents to six decimals as Python on the two real datasets
(776,000 rows). Reaching that exposed two real inconsistencies: cancellations without a customer
id were matched differently, and Python misread "\$1,234.50".

### 4.3 Real data

Two public datasets were chosen to fit and to contradict a working hypothesis: that day-to-day
demand is thin-tailed and fat tails come from known groups such as holidays or pre-orders.

| Question | French bakery [5] | UK online gift wholesaler [6] |
|---|---|---|
| Rows | 234,005 till lines, 600 days | 541,909 invoice lines, 305 days |
| One product per day | Mediocristan, all six top products (α 4.5–8.9) | Extremistan, all six (α 1.0–2.4, units) |
| One order line | gray zone (α ≈ 4.1) | Extremistan (α ≈ 1.7); lines of 100+ units carry 26% of units |
| Customers | anonymous | α ≈ 1.2; top 1% bring 29% |
| Whole business per day | Mediocristan | Mediocristan |
| Found automatically | 8 of the 10 biggest days are French public holidays or bridge days; croissants stop selling early on 21% of days (9% by chance); the largest line is a +200 typo reversed on the next ticket | 3 of the 10 largest lines were cancelled (orders of 80,995 and 74,215 units, withdrawn within 12 and 16 minutes); 8 fee and postage codes (3.5% of revenue) |

The bakery fits the hypothesis, with a twist found by hand: with season and holidays removed,
the baguette (a daily staple) stays very thin (α ≈ 5.7), while the croissant (a treat) stays in
the gray zone (α ≈ 3.1). The wholesaler contradicts half of it: single products are fat-tailed
day to day, but removing the top 5% of customers and lines of 100 units or more makes the top
products Mediocristan. The mechanism is the same as the bakery's pre-orders; the difference is
that here the fat group is a third of the business and arrives without notice.

### 4.4 When is a fat tail from mixing real?

Pooling groups can create a fat tail. Over 20 simulated histories per view:

| Case | View | Extremistan in |
|---|---|---|
| Retail chain: 300 stores with power-law sizes, each steady | all store-days pooled | 90% |
| | the chain's daily total | 0% |
| | annual revenue across stores | 95% |
| Trader: two volatility regimes (1% and 5%) | raw returns | 5% |
| | returns ÷ trailing 20-day volatility | 100% (α ≈ 2.5) |
| | each regime, labelled afterwards | 0% |
| Trader: power-law volatility (α = 3) | raw returns | 80% (α ≈ 3.2) |

Whether the pooled tail is real depends on when the group is known. A store is known in advance,
so the pooled tail is an artifact for daily cash but real for decisions about stores. A
volatility regime is known only afterwards, so splitting by regime hides a real tail: with two
regimes, a trader who sizes positions by recent volatility faces a fat tail in every history,
and 62% of the worst 1% of days fall in the first five days of a volatile spell, which are 5%
of all days. Two regimes alone do not make a power law; volatility that is itself fat-tailed
does.

## 5. Packaging judgment as an agent skill

The method is also a Claude Code skill: a recipe plus a self-contained copy of the code. The
recipe encodes the judgment that the code cannot: peek at column names without statistics, ask
for the prior first, report on one screen (verdict per level, methods to use and avoid, questions
for the practitioner, the score, what the tool cannot see), and close with "what will you do
differently?", which is logged.

**Evaluation with a context-free agent.** A fresh agent with no access to the project's other
files followed the recipe on the wholesaler data, acting for an outsider, and listed every
point where the instructions were unclear or forced it to guess. The first pass found 18. After
revising the tool and the recipe, a second pass, this time asked to study money rather than
units, found 16 fixed, 2 partly fixed and 7 new; 6 of the new ones were fixed and the seventh
was covered by another change. The friction fell into recurring kinds:

| Kind | Example | Fix |
|---|---|---|
| No safe way to look before asking | the agent wrote its own reader for an R data file and saw the row count before the prior | a `head` command: columns, examples and guessed roles, no statistics |
| Instructions referring to things that don't exist | "decide, then rerun" with no flag to rerun | `--keep-reversed`, plus a test that every flag the recipe mentions exists |
| Jargon with no gloss | "green lumber gap", "within-group" | plain definitions in a ready-made message |
| Silence mistaken for absence | drivers not reported could be "not found" or "not checked" | a "checked, nothing found" line |
| Headlines driven by one case | "one item per day: Extremistan" when 1 of 6 items was | the typical item, with the mix |

Two lessons generalize. Instructions for agents should be tested the way code is, by someone
who lacks the author's context. And several fixes were to the *tool*, not the text: an agent's
confusion is often a real defect.

**Plain language.** A third version, the browser page, rewrites every verdict for a reader with
no statistics ("Yes for your daily total, no for single orders, customers, or single products
day to day") and moves the regimes and α into a collapsed section.

## 6. Failures found along the way

| Failure | How it was found | Fix |
|---|---|---|
| κ estimates unstable for α ≤ 1.25 (κ(1,2) = 0.52 for the 80/20 case) | disagreement with the published table | variance-reduced estimator |
| A scoreboard comparing a plan with actual deliveries only on days without a sell-out said the route beat the plan by \$11,223; with the simulated true demand the gap was \$54 | the simulation knew the truth | score a range: exact where both ran out, bounded where only one did |
| A lognormal-versus-power-law test that was right about half the time | checked across cases | removed; replaced by a stated limitation |
| A fat-tailed volatility model classified Mediocristan | a single simulated history | every study repeated over 20 histories |
| Intermittent products classified gray instead of fat | the wholesaler's cancelled mega-order | no measurable α plus four signals means fat |
| A sell-out signal on an online business with no shelves | the wholesaler | compared with chance |
| "Moving together" that was the shared season | the bakery | correlation of surprises |

The second failure is the one the method is about: a sample that drops the days the plan fell
short is the hidden tail in another form.

## 7. Limitations

Validation on real data covers two datasets, both retail. The method assumes independent
observations; volatility clustering reduces the effective sample size, and in one of five
simulated histories with 20-day spells the detector missed a true α = 3 tail. A lognormal can
mimic a power law over any realistic sample. Sell-out detection is a hint, not a measurement.
The browser version cannot match spikes to public holidays. Most importantly, no practitioner
has used the tool yet: the log of "what will you do differently" is the intended measure of
usefulness, and it is empty.

## 8. Conclusion and next steps

A fat-tail diagnostic can be made concrete, checkable and readable by non-statisticians without
giving up the asymmetry at the heart of Taleb's argument: data can show a fat tail, but never
prove its absence. Two steps come next: a blind test on a dataset from another industry (New York
City flights in 2013), with the prior written before the data are opened, and three practitioners
using the browser version on their own data.

## AI use

The software and this draft were developed with an AI coding assistant (Claude Code). The author
is responsible for the content. The skill evaluation in Section 5 used AI agents as subjects by
design.

## Data and code

Python package, SQL script, browser page, skill and all simulations: <https://github.com/flushRoyale/statistical-consequences-of-fat-tails>. Datasets: [5], mirrored on GitHub; [6], as bundled in the CRAN package `onlineretail`
(CC0). All simulations are seeded.

## References

1. N. N. Taleb. *Statistical Consequences of Fat Tails: Real World Preasymptotics, Epistemology,
   and Applications*. STEM Academic Press, 2020. arXiv:2001.10488.
2. N. N. Taleb. How much data do you need? An operational, pre-asymptotic metric for
   fat-tailedness. *International Journal of Forecasting* 35(2):677–686, 2019. arXiv:1802.05495.
3. B. M. Hill. A simple general approach to inference about the tail of a distribution.
   *Annals of Statistics* 3(5):1163–1174, 1975.
4. J. D. Croston. Forecasting and stock control for intermittent demands. *Operational Research
   Quarterly* 23(3):289–303, 1972.
5. M. Gimbert. French bakery daily sales (January 2021 – September 2022). Kaggle dataset.
6. D. Chen, S. L. Sain and K. Guo. Data mining for the online retail industry: a case study of
   RFM model-based customer segmentation using data mining. *Journal of Database Marketing &
   Customer Strategy Management* 19(3):197–208, 2012.
