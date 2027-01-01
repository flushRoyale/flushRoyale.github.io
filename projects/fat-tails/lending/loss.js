// Loss engine for "Can I trust the average loss?" (Part 2, lending).
// A port of lending/portfolio.py: one-factor Gaussian (Vasicek) and t-copula default models.
// Pure functions; works in the browser and in Node (module.exports at the bottom).
"use strict";

// ---------- random numbers (seeded, so a page gives the same answer twice) ----------
function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function normalGen(u) {
  let spare = null;
  return function () {
    if (spare !== null) { const s = spare; spare = null; return s; }
    let a, b, r;
    do { a = 2 * u() - 1; b = 2 * u() - 1; r = a * a + b * b; } while (r >= 1 || r === 0);
    const f = Math.sqrt(-2 * Math.log(r) / r);
    spare = b * f;
    return a * f;
  };
}
function gammaGen(u, n) {          // Marsaglia-Tsang, shape k >= 1 (boosted below 1)
  return function (k) {
    if (k < 1) return gammaGen(u, n)(k + 1) * Math.pow(u(), 1 / k);
    const d = k - 1 / 3, c = 1 / Math.sqrt(9 * d);
    for (;;) {
      let x, v;
      do { x = n(); v = 1 + c * x; } while (v <= 0);
      v = v * v * v;
      const uu = u();
      if (uu < 1 - 0.0331 * x * x * x * x) return d * v;
      if (Math.log(uu) < 0.5 * x * x + d * (1 - v + Math.log(v))) return d * v;
    }
  };
}

// ---------- distributions ----------
function erf(x) {                    // Abramowitz-Stegun 7.1.26 refined with one Newton-free term set
  const s = x < 0 ? -1 : 1; x = Math.abs(x);
  const t = 1 / (1 + 0.3275911 * x);
  const y = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x);
  return s * y;
}
function normCdf(x) {
  // complementary form is more accurate in the lower tail, where defaults live
  if (x < -3) {
    // continued-fraction-free asymptotic via erfc with Cody-style rational approximation
    return 0.5 * erfc(-x / Math.SQRT2);
  }
  return 0.5 * (1 + erf(x / Math.SQRT2));
}
function erfc(x) {                   // Numerical Recipes erfcc, relative error < 1.2e-7 everywhere
  const z = Math.abs(x), t = 1 / (1 + 0.5 * z);
  const r = t * Math.exp(-z * z - 1.26551223 + t * (1.00002368 + t * (0.37409196 + t * (0.09678418 +
    t * (-0.18628806 + t * (0.27886807 + t * (-1.13520398 + t * (1.48851587 +
    t * (-0.82215223 + t * 0.17087277)))))))));
  return x >= 0 ? r : 2 - r;
}
function normInv(p) {                // Acklam, |relative error| < 1.2e-9
  const a = [-3.969683028665376e+01, 2.209460984245205e+02, -2.759285104469687e+02, 1.383577518672690e+02, -3.066479806614716e+01, 2.506628277459239e+00];
  const b = [-5.447609879822406e+01, 1.615858368580409e+02, -1.556989798598866e+02, 6.680131188771972e+01, -1.328068155288572e+01];
  const c = [-7.784894002430293e-03, -3.223964580411365e-01, -2.400758277161838e+00, -2.549732539343734e+00, 4.374664141464968e+00, 2.938163982698783e+00];
  const d = [7.784695709041462e-03, 3.224671290700398e-01, 2.445134137142996e+00, 3.754408661907416e+00];
  const lo = 0.02425, hi = 1 - lo;
  let q, r;
  if (p < lo) { q = Math.sqrt(-2 * Math.log(p)); return (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1); }
  if (p > hi) { q = Math.sqrt(-2 * Math.log(1 - p)); return -(((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1); }
  q = p - 0.5; r = q * q;
  return (((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * q / (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1);
}
function lgamma(x) {                 // Lanczos
  const g = [76.18009172947146, -86.50532032941677, 24.01409824083091, -1.231739572450155, 0.1208650973866179e-2, -0.5395239384953e-5];
  let y = x, tmp = x + 5.5;
  tmp -= (x + 0.5) * Math.log(tmp);
  let ser = 1.000000000190015;
  for (let j = 0; j < 6; j++) ser += g[j] / ++y;
  return -tmp + Math.log(2.5066282746310005 * ser / x);
}
function betacf(a, b, x) {
  const MAXIT = 300, EPS = 3e-14, FPMIN = 1e-300;
  let qab = a + b, qap = a + 1, qam = a - 1, c = 1, d = 1 - qab * x / qap;
  if (Math.abs(d) < FPMIN) d = FPMIN;
  d = 1 / d; let h = d;
  for (let m = 1; m <= MAXIT; m++) {
    const m2 = 2 * m;
    let aa = m * (b - m) * x / ((qam + m2) * (a + m2));
    d = 1 + aa * d; if (Math.abs(d) < FPMIN) d = FPMIN;
    c = 1 + aa / c; if (Math.abs(c) < FPMIN) c = FPMIN;
    d = 1 / d; h *= d * c;
    aa = -(a + m) * (qab + m) * x / ((a + m2) * (qap + m2));
    d = 1 + aa * d; if (Math.abs(d) < FPMIN) d = FPMIN;
    c = 1 + aa / c; if (Math.abs(c) < FPMIN) c = FPMIN;
    d = 1 / d;
    const del = d * c; h *= del;
    if (Math.abs(del - 1) < EPS) break;
  }
  return h;
}
function betai(a, b, x) {            // regularized incomplete beta I_x(a, b)
  if (x <= 0) return 0;
  if (x >= 1) return 1;
  const bt = Math.exp(lgamma(a + b) - lgamma(a) - lgamma(b) + a * Math.log(x) + b * Math.log(1 - x));
  return x < (a + 1) / (a + b + 2) ? bt * betacf(a, b, x) / a : 1 - bt * betacf(b, a, 1 - x) / b;
}
function tCdf(x, nu) {
  const p = 0.5 * betai(nu / 2, 0.5, nu / (nu + x * x));
  return x > 0 ? 1 - p : p;
}
function tInv(p, nu) {
  let lo = -1e3, hi = 1e3;
  for (let i = 0; i < 200; i++) {
    const mid = (lo + hi) / 2;
    if (tCdf(mid, nu) < p) lo = mid; else hi = mid;
    if (hi - lo < 1e-12) break;
  }
  return (lo + hi) / 2;
}

// ---------- the loss model ----------
// book: {exposure: [..], pd: [..], lgd: [..]}; opts: {model: "thin"|"t", nu, rho, years, seed, individual}
// The `individual` largest loans are simulated default by default; the rest are grouped by
// (PD, LGD) and enter through their conditional default rate (a large group of small loans).
function simulate(book, opts, onProgress) {
  const n = book.exposure.length;
  const model = opts.model || "thin", nu = opts.nu || 10, rho = opts.rho ?? 0.12;
  const years = opts.years || 20000, K = Math.min(n, opts.individual ?? 300);
  const u = mulberry32(opts.seed ?? 1), nrm = normalGen(u), gam = gammaGen(u, nrm);
  const total = book.exposure.reduce((s, x) => s + x, 0);
  const order = [...Array(n).keys()].sort((i, j) => book.exposure[j] - book.exposure[i]);
  const thr = (p) => model === "t" ? tInv(p, nu) : normInv(p);
  const cache = new Map();
  const th = (p) => { const k = p.toPrecision(6); if (!cache.has(k)) cache.set(k, thr(p)); return cache.get(k); };
  // individual loans
  const bigW = [], bigC = [];
  for (let r = 0; r < K; r++) { const i = order[r]; bigW.push(book.exposure[i] * book.lgd[i] / total); bigC.push(th(book.pd[i])); }
  const top10 = Math.min(10, K);
  // grouped small loans
  const groups = new Map();
  for (let r = K; r < n; r++) {
    const i = order[r];
    const key = book.pd[i].toPrecision(3) + "|" + book.lgd[i].toPrecision(3);
    const g = groups.get(key) || { pd: +book.pd[i].toPrecision(3), w: 0 };
    g.w += book.exposure[i] * book.lgd[i] / total;
    groups.set(key, g);
  }
  const gl = [...groups.values()].map(g => ({ w: g.w, c: th(g.pd) }));
  const sr = Math.sqrt(rho), s1 = Math.sqrt(1 - rho);
  const loss = new Float64Array(years), lossTop = new Float64Array(years);
  for (let y = 0; y < years; y++) {
    const z = nrm();
    const w = model === "t" ? nu / (2 * gam(nu / 2)) : 1;
    const sw = Math.sqrt(w);
    let L = 0, Lt = 0;
    for (let r = 0; r < K; r++) {
      const p = normCdf((bigC[r] / sw - sr * z) / s1);
      if (u() < p) { L += bigW[r]; if (r < top10) Lt += bigW[r]; }
    }
    for (const g of gl) L += g.w * normCdf((g.c / sw - sr * z) / s1);
    loss[y] = L; lossTop[y] = Lt;
    if (onProgress && (y & 4095) === 0) onProgress(y / years);
  }
  return { loss, lossTop };
}

function summarize(loss, lossTop) {
  const n = loss.length;
  const s = Float64Array.from(loss).sort();
  const q = (p) => s[Math.min(n - 1, Math.floor(p * n))];
  const mean = loss.reduce((a, b) => a + b, 0) / n;
  const es = (p) => { const v = q(p); let t = 0, k = 0; for (const x of loss) if (x >= v) { t += x; k++; } return t / k; };
  let below = 0; for (const x of loss) if (x < mean) below++;
  const v999 = q(0.999);
  let topShare = 0, k = 0;
  if (lossTop) for (let i = 0; i < n; i++) if (loss[i] >= v999 && loss[i] > 0) { topShare += lossTop[i] / loss[i]; k++; }
  return { mean, median: q(0.5), q90: q(0.9), q99: q(0.99), q999: v999, es999: es(0.999),
           shareBelowMean: below / n, top10ShareOfBadYear: k ? topShare / k : 0 };
}

function concentration(exposure) {
  const tot = exposure.reduce((a, b) => a + b, 0);
  const s = [...exposure].sort((a, b) => b - a);
  let hhi = 0; for (const x of exposure) hhi += (x / tot) ** 2;
  return { n: exposure.length, total: tot, effective: 1 / hhi,
           top1: s[0] / tot, top10: s.slice(0, 10).reduce((a, b) => a + b, 0) / tot };
}

if (typeof module !== "undefined") {
  module.exports = { mulberry32, normalGen, gammaGen, normCdf, normInv, tCdf, tInv, simulate, summarize, concentration };
}
