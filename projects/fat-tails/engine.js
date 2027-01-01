// Fat-tail profile engine, run as a Web Worker by index.html.
// A port of detector/data.py and detector/profile.py: same statistics, same rules, same order,
// checked against the Python version with tools/check_web.js.
// Besides the findings (text, as in Python) it returns `facts`: the numbers behind them,
// so a page can write its own words.
const FAT_HIGH = { max_share: true, top1_share: true, ms_ratio_p4: true, hill_alpha: false, mean_excess_growth: true, doubling_ratio: true };
const SEV = { mediocristan: 0, gray_zone: 1, extremistan_finite_variance: 2, extremistan_infinite_variance: 3, extremistan_no_mean: 4 };
let progress = () => {};
function rngOf(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function qtl(s, p) { const h = (s.length - 1) * p, lo = Math.floor(h); return lo + 1 < s.length ? s[lo] + (h - lo) * (s[lo + 1] - s[lo]) : s[lo]; }
function median(a) { const s = Float64Array.from(a).sort(); return s.length ? qtl(s, 0.5) : NaN; }

function stats(asc, k) { // asc: sorted ascending, non-negative
 const n = asc.length; let total = 0; for (let i = 0; i < n; i++) total += asc[i];
 const q90 = qtl(asc, .9), q95 = qtl(asc, .95), q99 = qtl(asc, .99);
 let s90 = 0, c90 = 0, s99 = 0, c99 = 0, c95 = 0, c2 = 0, s4 = 0, m4 = 0, npos = 0;
 for (let i = 0; i < n; i++) { const v = asc[i]; if (v > 0) npos++; if (v > q90) { s90 += v; c90++; } if (v > q99) { s99 += v; c99++; } if (v > q95) { c95++; if (v > 2 * q95) c2++; } const p = v * v * v * v; s4 += p; if (p > m4) m4 = p; }
 const e90 = c90 ? s90 / c90 - q90 : NaN, e99 = c99 ? s99 / c99 - q99 : NaN;
 const kt = Math.max(1, Math.ceil(0.01 * n)); let st = 0; for (let i = n - 1; i >= n - kt; i--) st += asc[i];
 let hill = NaN;
 if (npos > k) { const ref = asc[n - 1 - k]; if (ref > 0) { let m = 0; for (let i = 0; i < k; i++) m += Math.log(asc[n - 1 - i] / ref); m /= k; hill = m === 0 ? Infinity : 1 / m; } }
 return { max_share: asc[n - 1] / total, top1_share: st / total, ms_ratio_p4: s4 > 0 ? m4 / s4 : NaN, hill_alpha: hill,
  mean_excess_growth: e90 > 0 ? e99 / e90 : NaN, doubling_ratio: c95 ? c2 / c95 : NaN };
}
const benchCache = new Map();
function bench(n, k, sims) {
 const key = n + ":" + k + ":" + sims; if (benchCache.has(key)) return benchCache.get(key);
 const r = rngOf(n * 7919 + k), vals = {}; for (const s in FAT_HIGH) vals[s] = [];
 const buf = new Float64Array(n);
 for (let i = 0; i < sims; i++) {
  for (let j = 0; j < n; j++) buf[j] = -Math.log(1 - r());
  buf.sort(); const st = stats(buf, k);
  for (const s in FAT_HIGH) if (Number.isFinite(st[s])) vals[s].push(st[s]);
 }
 const out = {}; for (const s in FAT_HIGH) { const v = Float64Array.from(vals[s]).sort(); out[s] = qtl(v, FAT_HIGH[s] ? .95 : .05); }
 benchCache.set(key, out); return out;
}
function diagnose(values) {
 const x = []; for (const v of values) if (Number.isFinite(v)) x.push(v);
 const n = x.length; if (n < 50) return null;
 const signed = x.some(v => v < 0), med = signed ? median(x) : 0;
 const asc = Float64Array.from(x, v => signed ? Math.abs(v - med) : v).sort();
 const k = Math.max(10, Math.min(Math.floor(0.02 * n + 0.5), Math.max(10, Math.floor(n / 10))));
 const st = stats(asc, k), b = bench(n, k, n <= 50000 ? 200 : 50);
 let cnt = 0; for (const s in FAT_HIGH) if (Number.isFinite(st[s]) && (FAT_HIGH[s] ? st[s] > b[s] : st[s] < b[s])) cnt++;
 const a = st.hill_alpha, noAlpha = Number.isNaN(a);
 let regime;
 if (cnt <= 1) regime = "mediocristan";
 else if (cnt >= 4 && noAlpha) regime = "extremistan_infinite_variance";
 else if (cnt >= 4 && a <= 4) regime = a <= 1 ? "extremistan_no_mean" : a <= 2 ? "extremistan_infinite_variance" : "extremistan_finite_variance";
 else regime = "gray_zone";
 return { regime, alpha: a, n, cnt };
}
const isFat = r => !!r && r.regime.startsWith("extremistan");

const FEE = /^(POST|POSTAGE|DOT|FEE|FEES|SHIPPING|CARRIAGE|DELIVERY|MANUAL|ADJUST|ADJUSTMENT|DISCOUNT|BANK CHARGES|AMAZONFEE|SERVICE CHARGE|M|D|C2|S|B)$/i;
const DOW = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
function groupSum(keys, vals) { const m = new Map(); for (let i = 0; i < keys.length; i++) m.set(keys[i], (m.get(keys[i]) || 0) + vals[i]); return m; }

function profile(rows, roles, times) {
 // rows: {m, item, customer, date (YYYY-MM-DD|null), minute (number|null)} in file order
 const P = { rows: rows.length, roles, levels: {}, sizes: {}, flags: [], checked: [], findings: [], item_mix: [0, 0], facts: {} };
 const F = P.facts;
 const add = (section, text, regime, alpha, question) => P.findings.push({ section, text, regime: regime || null, alpha: Number.isFinite(alpha) ? alpha : null, question: question || null });
 const total0 = rows.length;
 let d = rows.filter(r => Number.isFinite(r.m));
 const missing = 1 - d.length / Math.max(1, total0);
 const negShare = d.filter(r => r.m < 0).length / Math.max(1, d.length), signed = negShare >= 0.05;
 if (missing > 0.01) add("traps", `${(100 * missing).toFixed(1)}% of rows have no usable value.`, null, null, "Are the missing values random, or a specific kind of event (cancelled, not recorded)?");
 P.checked.push("traps");
 progress(0.1, "Looking for cancellations and typos");
 if (!signed && negShare > 0) {
  // match on item and customer as present; a missing id matches nothing (as in pandas groupby)
  const keyed = r => !((roles.item && r.item == null) || (roles.customer && r.customer == null));
  const key = r => (r.item ?? "") + "\u0001" + (r.customer ?? "") + "\u0001" + Math.abs(r.m);
  const negN = new Map(); for (const r of d) if (r.m < 0 && keyed(r)) negN.set(key(r), (negN.get(key(r)) || 0) + 1);
  const seen = new Map(), pos = [];
  for (const r of d) if (r.m > 0) { if (!keyed(r)) { pos.push({ r, cancelled: false }); continue; } const k2 = key(r), c = seen.get(k2) || 0; seen.set(k2, c + 1); pos.push({ r, cancelled: c < (negN.get(k2) || 0) }); }
  const top10 = pos.map((p, i) => [p.r.m, i]).sort((a, b) => b[0] - a[0] || a[1] - b[1]).slice(0, 10);
  const kk = top10.filter(([, i]) => pos[i].cancelled).length, nc = pos.filter(p => p.cancelled).length;
  add("traps", `${nc.toLocaleString("en-US")} positive rows are reversed by a matching negative row (${(100 * negShare).toFixed(1)}% of rows are negative). ${kk} of the 10 largest values were reversed. The reversed rows and the negatives are left out of everything below.`,
   null, null, kk ? "The biggest values were cancelled or corrected. Are big orders often placed and withdrawn, or typed by mistake? Should they count?" : null);
  if (kk) P.flags.push("traps");
  F.reversed = { count: nc, top10: kk, negShare };
  d = pos.filter(p => !p.cancelled).map(p => p.r).concat(d.filter(r => r.m === 0));
 }
 if (roles.item) {
  const fees = [...new Set(d.map(r => r.item == null ? null : String(r.item).trim().toUpperCase()).filter(x => x && FEE.test(x)))].sort();
  if (fees.length) {
   const set = new Set(fees); let a = 0, t = 0; for (const r of d) { const v = Math.abs(r.m); t += v; if (r.item != null && set.has(String(r.item).trim().toUpperCase())) a += v; }
   F.fees = { codes: fees.slice(0, 6), share: a / t };
   add("traps", `${fees.length} item code(s) look like fees or adjustments rather than products (${fees.slice(0, 6).join(", ")}): ${(100 * a / t).toFixed(1)}% of the total.`, null, null, "Are these postage, fees or manual adjustments? Should they be left out of product figures?");
   P.flags.push("traps");
  }
 }
 const work = signed ? d : d.filter(r => r.m > 0);
 progress(0.2, "One row");
 const r1 = diagnose(work.map(r => r.m));
 P.levels.one_row = r1 ? r1.regime : null; P.sizes.one_row = work.length;
 const unit = roles.order ? "order line" : "event";
 add("one row", `One ${unit}: ${label(r1)} (${work.length.toLocaleString("en-US")} rows).`, r1 && r1.regime, r1 && r1.alpha);

 progress(0.3, "Groups");
 for (const role of ["item", "customer"]) {
  if (!roles[role]) continue;
  P.checked.push("mixing", "within-group");
  const counts = new Map(); for (const r of work) if (r[role] != null) counts.set(r[role], (counts.get(r[role]) || 0) + 1);
  const big = [...counts].filter(([, c]) => c >= 200).sort((a, b) => b[1] - a[1]).slice(0, 6).map(x => x[0]);
  if (big.length < 2) continue;
  const rs = big.map(g => diagnose(work.filter(r => r[role] === g).map(r => r.m)));
  const fat = rs.filter(isFat).length;
  if (isFat(r1)) {
   F.groups = F.groups || {}; F.groups[role] = { fat, n: rs.length };
   if (fat * 3 >= 2 * rs.length) { add("groups", `The fat tail is inside ${fat === rs.length ? "every one" : fat} of the ${rs.length} largest ${role}s, not just in the mix of them.`); P.flags.push("within-group"); }
   else if (fat === 0) { add("groups", `None of the ${rs.length} largest ${role}s is fat on its own: the tail comes from mixing ${role}s of different sizes.`, null, null, `Is the ${role} known before each order arrives? If yes, plan per ${role}.`); P.flags.push("mixing"); }
   else add("groups", `${fat} of the ${rs.length} largest ${role}s are fat on their own.`);
  }
 }

 if (roles.customer) {
  progress(0.45, "Customers");
  P.checked.push("customers");
  const noId = work.filter(r => r.customer == null).length / Math.max(1, work.length);
  const tot = [...groupSum(work.filter(r => r.customer != null).map(r => r.customer), work.filter(r => r.customer != null).map(r => r.m))].filter(x => x[1] > 0).sort((a, b) => b[1] - a[1]);
  if (noId > 0.01) add("customers", `${Math.round(100 * noId)}% of rows have no customer id and are left out of the customer checks (but kept everywhere else).`, null, null, "Who are the rows without a customer id: walk-ins, guests, a data gap?");
  if (tot.length >= 50) {
   const rc = diagnose(tot.map(x => x[1])), sum = tot.reduce((a, x) => a + x[1], 0);
   const top1 = tot.slice(0, Math.max(1, Math.floor(0.01 * tot.length))).reduce((a, x) => a + x[1], 0) / sum;
   P.levels.per_customer = rc ? rc.regime : null; P.sizes.per_customer = tot.length;
   F.customers = { n: tot.length, top1Share: top1, noIdShare: noId };
   add("customers", `Total per customer: ${label(rc)}. The top 1% of ${tot.length.toLocaleString("en-US")} customers bring ${Math.round(100 * top1)}% of the total.`, rc && rc.regime, rc && rc.alpha,
    isFat(rc) ? "Do the biggest customers' orders arrive with notice? If so they can be planned separately; if not, they are the risk." : null);
   if (isFat(rc)) P.flags.push("customers");
   const drop = new Set(tot.slice(0, Math.max(1, Math.floor(0.05 * tot.length))).map(x => x[0]));
   const r2 = diagnose(work.filter(r => !drop.has(r.customer)).map(r => r.m));
   if (r1 && r2 && SEV[r2.regime] < SEV[r1.regime]) { F.customers.carryTail = true; add("customers", `Without the top 5% of customers, one ${unit} becomes ${label(r2)}: the largest customers carry the tail.`); P.flags.push("customers"); }
  }
 }

 const hasDate = roles.date && work.some(r => r.date);
 if (hasDate && roles.item) {
  progress(0.6, "Each item per day");
  const days = [...new Set(d.map(r => r.date).filter(Boolean))].sort();
  const itemTot = [...groupSum(work.map(r => r.item), work.map(r => r.m))].filter(x => x[0] != null).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]));
  const items = itemTot.slice(0, 6).map(x => x[0]);
  const rs = [], zeros = [];
  for (const it of items) {
   const m = groupSum(work.filter(r => r.item === it && r.date).map(r => r.date), work.filter(r => r.item === it && r.date).map(r => r.m));
   const series = days.map(dd => m.get(dd) || 0);
   rs.push([it, diagnose(series)]); zeros.push([it, series.filter(v => v === 0).length / days.length]);
  }
  const ok = rs.map(x => x[1]).filter(Boolean).sort((a, b) => SEV[a.regime] - SEV[b.regime]);
  P.levels.item_day = ok.length ? ok[Math.floor((ok.length - 1) / 2)].regime : null; P.sizes.item_day = days.length;
  const fat = rs.filter(x => isFat(x[1])).length; P.item_mix = [fat, ok.length];
  F.items = rs.map(([i, x]) => ({ item: i, regime: x ? x.regime : null }));
  add("item-day", `One item's daily total, top ${rs.length} items: ${fat} Extremistan, ${rs.length - fat} not. ` + rs.map(([i, x]) => `${String(i).slice(0, 28)}: ${label(x)}`).join("; "));
  P.checked.push("intermittent");
  const lumpy = zeros.filter(z => z[1] >= 0.5);
  if (lumpy.length) { F.intermittent = lumpy.map(([i, z]) => ({ item: i, zeroShare: z })); add("item-day", `Demand is intermittent for ${lumpy.length} of the top ${zeros.length} items: ` + lumpy.map(([i, z]) => `${String(i).slice(0, 28)} has no activity on ${Math.round(100 * z)}% of days`).join(", ") + ".", null, null, "Are these items made or shipped to order? Intermittent items need their own method (e.g. Croston), not a daily average."); P.flags.push("intermittent"); }

  if (!signed && work.some(r => r.minute != null)) {
   progress(0.7, "Sell-outs");
   P.checked.push("censoring");
   const rng = rngOf(0), dayMin = new Map();
   for (const r of d) if (r.minute != null && r.date) { if (!dayMin.has(r.date)) dayMin.set(r.date, []); dayMin.get(r.date).push(r.minute); }
   let best = null;
   for (const it of items.slice(0, 3)) {
    const per = new Map(); for (const r of work) if (r.item === it && r.minute != null && r.date) { if (!per.has(r.date)) per.set(r.date, []); per.get(r.date).push(r.minute); }
    const obs = [], nul = [];
    for (const day of [...per.keys()].sort().slice(0, 400)) {
     const all = dayMin.get(day); if (!all || all.length < 20) continue;
     const close = Math.max(...all), mins = per.get(day), n = Math.min(mins.length, all.length);
     obs.push(close - Math.max(...mins) >= 180);
     const pool = all.slice(); let mx = -Infinity;
     for (let j = 0; j < n; j++) { const t = j + Math.floor(rng() * (pool.length - j)); [pool[j], pool[t]] = [pool[t], pool[j]]; if (pool[j] > mx) mx = pool[j]; }
     nul.push(close - mx >= 180);
    }
    if (obs.length >= 50) { const o = obs.filter(Boolean).length / obs.length, z = nul.filter(Boolean).length / nul.length; if (o >= 0.15 && o >= z + 0.10 && (!best || o - z > best[1] - best[2])) best = [it, o, z]; }
   }
   if (best) { F.sellout = { item: best[0], share: best[1], chance: best[2] }; add("sell-outs", `${String(best[0]).slice(0, 28)} stops appearing 3+ hours before the day's last event on ${Math.round(100 * best[1])}% of days; by chance it would be ${Math.round(100 * best[2])}%.`, null, null, "Sold out (so real demand is hidden), or simply not sold later in the day?"); P.flags.push("censoring"); }
  }
 }

 if (hasDate) {
  progress(0.8, "Calendar and the whole business");
  const totM = groupSum(work.filter(r => r.date).map(r => r.date), work.filter(r => r.date).map(r => r.m));
  const dates = [...totM.keys()].sort(), total = dates.map(x => totM.get(x));
  const rt = diagnose(total); P.levels.total_day = rt ? rt.regime : null; P.sizes.total_day = dates.length;
  P.checked.push("season", "calendar");
  add("total-day", `The whole business per day: ${label(rt)}.`, rt && rt.regime, rt && rt.alpha);
  const mon = new Map(); dates.forEach((x, i) => { const m = +x.slice(5, 7); if (!mon.has(m)) mon.set(m, []); mon.get(m).push(total[i]); });
  const mm = [...mon].map(([m, v]) => [m, v.reduce((a, b) => a + b, 0) / v.length]);
  if (mm.length >= 3) { const mx = mm.reduce((a, b) => b[1] > a[1] ? b : a), mn = mm.reduce((a, b) => b[1] < a[1] ? b : a);
   if (mn[1] > 0) { const ratio = mx[1] / mn[1]; F.season = { ratio, busiest: mx[0], quietest: mn[0] }; add("calendar", `Busiest month averages ${ratio.toFixed(1)}× the quietest (month ${mx[0]} vs ${mn[0]}).`, null, null, ratio >= 1.5 ? "Is that peak known and planned for (capacity, staff, stock)?" : null); if (ratio >= 1.5) P.flags.push("season"); } }
  const dow = x => { const [y, m, dd] = x.split("-").map(Number); return new Date(y, m - 1, dd).getDay(); };
  const keyOf = x => x.slice(5, 7) + "-" + dow(x), grp = new Map();
  dates.forEach((x, i) => { const k = keyOf(x); if (!grp.has(k)) grp.set(k, []); grp.get(k).push(total[i]); });
  const med = new Map([...grp].map(([k, v]) => [k, median(v)]));
  const norm = dates.map((x, i) => [x, med.get(keyOf(x)) ? total[i] / med.get(keyOf(x)) : NaN]).filter(z => Number.isFinite(z[1]));
  if (norm.length >= 50 && Math.min(...total) >= 0) {
   const spikes = norm.slice().sort((a, b) => b[1] - a[1]).slice(0, 5);
   const rn = diagnose(norm.map(z => z[1]));
   F.spikes = spikes.map(([x, v]) => ({ date: x, weekday: DOW[dow(x)], ratio: v }));
   add("calendar", `Biggest days against the usual for their month and weekday: ${spikes.map(([x, v]) => `${x} ${DOW[dow(x)]} ${v.toFixed(1)}×`).join(", ")}. With month and weekday removed, the daily total is ${label(rn)}.`, null, null,
    "What happened on those days: holidays, events, one big buyer? Will they be on next year's calendar?");
  }
  if (roles.item) {
   progress(0.9, "Do the parts move together?");
   const itemTot = [...groupSum(work.map(r => r.item), work.map(r => r.m))].filter(x => x[0] != null).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]));
   const items = itemTot.slice(0, 12).map(x => x[0]);
   const cell = new Map(); for (const r of work) if (r.date && items.includes(r.item)) { const k = r.date + "|" + r.item; cell.set(k, (cell.get(k) || 0) + r.m); }
   const idates = [...new Set([...cell.keys()].map(k => k.split("|")[0]))].sort();
   // surprises: each item divided by its median for the same month and weekday
   const cols = items.map(it => {
    const v = idates.map(x => cell.has(x + "|" + it) ? cell.get(x + "|" + it) : NaN), g = new Map();
    idates.forEach((x, i) => { if (Number.isFinite(v[i])) { const k = keyOf(x); if (!g.has(k)) g.set(k, []); g.get(k).push(v[i]); } });
    const gm = new Map([...g].map(([k, a]) => [k, median(a)]));
    return idates.map((x, i) => { const b = gm.get(keyOf(x)); return Number.isFinite(v[i]) && b ? v[i] / b : NaN; });
   });
   if (cols.length >= 3 && idates.length >= 30) {
    P.checked.push("correlated");
    const ranks = cols.map(rankAvg), cs = [];
    for (let i = 0; i < ranks.length; i++) for (let j = i + 1; j < ranks.length; j++) { const c = pearson(ranks[i], ranks[j]); if (Number.isFinite(c)) cs.push(c); }
    const meanC = cs.reduce((a, b) => a + b, 0) / cs.length;
    const pct = ranks.map(r => { const n = r.filter(Number.isFinite).length; return r.map(v => v / n); });
    let joint = 0; for (let t = 0; t < idates.length; t++) { let hit = 0, cnt = 0; for (const p of pct) if (Number.isFinite(p[t])) { cnt++; if (p[t] >= 0.95) hit++; } if (cnt && hit / cnt >= 0.5) joint++; }
    joint /= idates.length;
    const txt = `Surprises of the ${cols.length} largest items (season and weekday removed) move together: average rank correlation ${meanC.toFixed(2)}; on ${(100 * joint).toFixed(1)}% of days half or more are in their own top 5%.`;
    F.together = { meanCorr: meanC, jointShare: joint };
    if (meanC >= 0.5 || joint >= 0.02) { P.flags.push("correlated"); add("parts together", txt, null, null, "What common cause hits them all on the same days? Adding up parts that move together does not thin the tail."); }
    else add("parts together", txt.replace("move together", "mostly move independently"));
   }
  }
 }
 P.flags = [...new Set(P.flags)]; P.checked = [...new Set(P.checked)];
 progress(1, "Done");
 return P;
}
function rankAvg(v) { // average ranks over finite values (pandas rank default); NaN stays NaN
 const idx = v.map((x, i) => [x, i]).filter(z => Number.isFinite(z[0])).sort((a, b) => a[0] - b[0]);
 const out = v.map(() => NaN);
 for (let i = 0; i < idx.length;) { let j = i; while (j + 1 < idx.length && idx[j + 1][0] === idx[i][0]) j++; const r = (i + j) / 2 + 1; for (let t = i; t <= j; t++) out[idx[t][1]] = r; i = j + 1; }
 return out;
}
function pearson(a, b) {
 let n = 0, sa = 0, sb = 0; for (let i = 0; i < a.length; i++) if (Number.isFinite(a[i]) && Number.isFinite(b[i])) { n++; sa += a[i]; sb += b[i]; }
 if (n < 3) return NaN; const ma = sa / n, mb = sb / n; let c = 0, va = 0, vb = 0;
 for (let i = 0; i < a.length; i++) if (Number.isFinite(a[i]) && Number.isFinite(b[i])) { c += (a[i] - ma) * (b[i] - mb); va += (a[i] - ma) ** 2; vb += (b[i] - mb) ** 2; }
 return c / Math.sqrt(va * vb);
}
const SHORTL = { mediocristan: "Mediocristan", gray_zone: "gray zone", extremistan_finite_variance: "Extremistan (2<α≤4)", extremistan_infinite_variance: "Extremistan (1<α≤2)", extremistan_no_mean: "Extremistan (α≤1)" };
function label(r) { return !r ? "too few values" : Number.isFinite(r.alpha) ? `${SHORTL[r.regime]}, α ≈ ${r.alpha.toFixed(2)}` : `${SHORTL[r.regime]}, α not measurable`; }

self.onmessage = e => {
 progress = (p, msg) => self.postMessage({ type: "progress", p, msg });
 try { self.postMessage({ type: "done", profile: profile(e.data.rows, e.data.roles, e.data.times) }); }
 catch (err) { self.postMessage({ type: "error", message: String(err && err.message || err) }); }
};
