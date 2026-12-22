// Small drawing helpers for the project pages. No libraries.
// intervalChart: one row per interval, drawn at the SVG's own width.
//   o = { min, max, step, left, rows: [{ lab, lo, hi, mid, mark, markLabel, strong }], ink, mut, grid, dot, markColor }
function intervalChart(svg, o) {
  var W = svg.clientWidth || 600, H = +svg.getAttribute("height"), L = o.left || 72, R = 24, T = 14, B = 30;
  var x = function (v) { return L + (W - L - R) * (v - o.min) / (o.max - o.min); };
  var s = "";
  for (var t = o.min; t <= o.max + 1e-9; t += o.step) {
    s += '<line x1="' + x(t) + '" x2="' + x(t) + '" y1="' + T + '" y2="' + (H - B) + '" stroke="' + o.grid + '"/>' +
         '<text x="' + x(t) + '" y="' + (H - 10) + '" text-anchor="middle" font-size="12" fill="' + o.mut + '">' + t + '</text>';
  }
  s += '<line x1="' + x(0) + '" x2="' + x(0) + '" y1="' + T + '" y2="' + (H - B) + '" stroke="' + o.ink + '" stroke-width="1.5"/>';
  var rh = (H - T - B) / o.rows.length;
  o.rows.forEach(function (r, i) {
    var y = T + rh * (i + 0.5), c = r.strong === false ? o.faint : o.ink;
    s += '<text x="' + (L - 10) + '" y="' + (y + 4) + '" text-anchor="end" font-size="13" fill="' + o.ink + '">' + r.lab + '</text>' +
         '<line x1="' + x(r.lo) + '" x2="' + x(r.hi) + '" y1="' + y + '" y2="' + y + '" stroke="' + c + '" stroke-width="8" stroke-linecap="round"/>' +
         '<circle cx="' + x(r.mid) + '" cy="' + y + '" r="7" fill="' + o.dot + '" stroke="' + c + '" stroke-width="2.5"/>' +
         '<text x="' + x(r.lo) + '" y="' + (y - 11) + '" text-anchor="middle" font-size="12" fill="' + o.mut + '">' + r.lo + '</text>' +
         '<text x="' + x(r.hi) + '" y="' + (y - 11) + '" text-anchor="middle" font-size="12" fill="' + o.mut + '">' + r.hi + '</text>';
    if (r.mark != null) {
      s += '<line x1="' + x(r.mark) + '" x2="' + x(r.mark) + '" y1="' + (y - 16) + '" y2="' + (y + 16) + '" stroke="' + o.markColor + '" stroke-width="3"/>' +
           '<text x="' + x(r.mark) + '" y="' + (y + 32) + '" text-anchor="middle" font-size="12" fill="' + o.markColor + '">' + r.markLabel + '</text>';
    }
  });
  svg.innerHTML = s;
}

// Koch snowflake as an SVG path (used as a drawing on the projects and art pages).
function kochPath(cx, cy, r, depth) {
  function seg(n, x1, y1, x2, y2, out) {
    if (!n) { out.push([x2, y2]); return; }
    var dx = (x2 - x1) / 3, dy = (y2 - y1) / 3, ax = x1 + dx, ay = y1 + dy, bx = x1 + 2 * dx, by = y1 + 2 * dy;
    var c = Math.cos(-Math.PI / 3), s = Math.sin(-Math.PI / 3), px = ax + dx * c - dy * s, py = ay + dx * s + dy * c;
    seg(n - 1, x1, y1, ax, ay, out); seg(n - 1, ax, ay, px, py, out); seg(n - 1, px, py, bx, by, out); seg(n - 1, bx, by, x2, y2, out);
  }
  var v = [0, 1, 2].map(function (i) { return [cx + r * Math.cos(-Math.PI / 2 + i * 2 * Math.PI / 3), cy + r * Math.sin(-Math.PI / 2 + i * 2 * Math.PI / 3)]; });
  var out = [v[0]];
  for (var i = 0; i < 3; i++) { var a = v[i], b = v[(i + 1) % 3]; seg(depth, a[0], a[1], b[0], b[1], out); }
  return "M" + out.map(function (q) { return q[0].toFixed(1) + "," + q[1].toFixed(1); }).join("L") + "Z";
}

// Redraw a chart whenever its SVG changes width.
function onResize(el, fn) { var ro = new ResizeObserver(fn); ro.observe(el); }
