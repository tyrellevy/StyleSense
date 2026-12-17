/* Style Sense – lightweight SVG charts (no libraries). Each chart has a hover tooltip. */
(function () {
  "use strict";

  const NS = "http://www.w3.org/2000/svg";
  const C = { teal: "#0f9d8f", navy: "#3d5a99", amber: "#c97a10", grid: "#e6ebf2", axis: "#8a97ab", ink: "#1b2a41", muted: "#5b6b82", base: "#9aa6b8" };

  function el(tag, attrs, parent) {
    const e = document.createElementNS(NS, tag);
    Object.entries(attrs || {}).forEach(([k, v]) => e.setAttribute(k, v));
    if (parent) parent.appendChild(e);
    return e;
  }
  function svg(host, w, h) {
    host.innerHTML = "";
    host.style.position = "relative";
    const s = el("svg", { viewBox: `0 0 ${w} ${h}`, width: "100%", role: "img" }, host);
    return s;
  }
  function tooltip(host) {
    const t = document.createElement("div");
    t.className = "chart-tip";
    host.appendChild(t);
    return {
      show(html, x, y, svgEl) {
        const r = svgEl.getBoundingClientRect();
        const vb = svgEl.viewBox.baseVal;
        const sx = r.width / vb.width;
        t.innerHTML = html;
        t.style.display = "block";
        const left = x * sx;
        t.style.left = Math.min(left + 12, r.width - t.offsetWidth - 4) + "px";
        t.style.top = Math.max(0, y * sx - t.offsetHeight - 8) + "px";
      },
      hide() { t.style.display = "none"; },
    };
  }
  function text(parent, x, y, str, attrs) {
    const t = el("text", Object.assign({ x, y, fill: C.muted, "font-size": 11 }, attrs || {}), parent);
    t.textContent = str;
    return t;
  }

  /** Line chart with dashed baseline and crosshair tooltip. */
  function line(host, { labels, values, baseline, unit, min, max, color }) {
    const W = 560, H = 240, P = { l: 40, r: 56, t: 16, b: 28 };
    const s = svg(host, W, H);
    const tip = tooltip(host);
    const lo = min != null ? min : Math.floor(Math.min(...values, baseline) * 0.85);
    const hi = max != null ? max : Math.ceil(Math.max(...values, baseline) * 1.08);
    const x = (i) => P.l + (i * (W - P.l - P.r)) / (labels.length - 1);
    const y = (v) => P.t + ((hi - v) * (H - P.t - P.b)) / (hi - lo);
    for (let k = 0; k <= 4; k++) {
      const v = lo + ((hi - lo) * k) / 4;
      el("line", { x1: P.l, x2: W - P.r, y1: y(v), y2: y(v), stroke: C.grid }, s);
      text(s, P.l - 6, y(v) + 4, (Math.round(v * 10) / 10).toString(), { "text-anchor": "end" });
    }
    labels.forEach((l, i) => { if (i % 2 === 0) text(s, x(i), H - 8, l, { "text-anchor": "middle" }); });
    if (baseline != null) {
      el("line", { x1: P.l, x2: W - P.r, y1: y(baseline), y2: y(baseline), stroke: C.base, "stroke-dasharray": "5 4", "stroke-width": 1.5 }, s);
      text(s, W - P.r + 4, y(baseline) + 4, "Baseline", { fill: C.muted });
    }
    const pts = values.map((v, i) => `${x(i)},${y(v)}`).join(" ");
    const area = `${P.l},${y(lo)} ${pts} ${x(values.length - 1)},${y(lo)}`;
    el("polygon", { points: area, fill: color || C.teal, opacity: 0.08 }, s);
    el("polyline", { points: pts, fill: "none", stroke: color || C.teal, "stroke-width": 2, "stroke-linejoin": "round" }, s);
    const last = values.length - 1;
    el("circle", { cx: x(last), cy: y(values[last]), r: 4, fill: color || C.teal, stroke: "#fff", "stroke-width": 2 }, s);
    text(s, x(last) + 8, y(values[last]) + 4, values[last] + unit, { fill: C.ink, "font-weight": 600 });

    const cross = el("line", { y1: P.t, y2: H - P.b, stroke: C.axis, "stroke-width": 1, opacity: 0 }, s);
    const dot = el("circle", { r: 4, fill: color || C.teal, stroke: "#fff", "stroke-width": 2, opacity: 0 }, s);
    const hit = el("rect", { x: P.l, y: P.t, width: W - P.l - P.r, height: H - P.t - P.b, fill: "transparent" }, s);
    hit.addEventListener("mousemove", (ev) => {
      const r = s.getBoundingClientRect();
      const vx = ((ev.clientX - r.left) / r.width) * W;
      const i = Math.max(0, Math.min(labels.length - 1, Math.round(((vx - P.l) / (W - P.l - P.r)) * (labels.length - 1))));
      cross.setAttribute("x1", x(i)); cross.setAttribute("x2", x(i)); cross.setAttribute("opacity", 1);
      dot.setAttribute("cx", x(i)); dot.setAttribute("cy", y(values[i])); dot.setAttribute("opacity", 1);
      const diff = baseline != null ? ` <span class="tip-muted">(${values[i] - baseline > 0 ? "+" : ""}${(values[i] - baseline).toFixed(1)} vs baseline)</span>` : "";
      tip.show(`<b>${labels[i]}</b><br>${values[i]}${unit}${diff}`, x(i), y(values[i]), s);
    });
    hit.addEventListener("mouseleave", () => { cross.setAttribute("opacity", 0); dot.setAttribute("opacity", 0); tip.hide(); });
  }

  /** Vertical bar chart. items: [{label, value, color}] */
  function bars(host, { items, unit, max }) {
    const W = 560, H = 240, P = { l: 40, r: 16, t: 24, b: 30 };
    const s = svg(host, W, H);
    const tip = tooltip(host);
    const hi = max || Math.ceil(Math.max(...items.map((d) => d.value)) * 1.15);
    const bw = Math.min(70, ((W - P.l - P.r) / items.length) * 0.55);
    const step = (W - P.l - P.r) / items.length;
    const y = (v) => P.t + ((hi - v) * (H - P.t - P.b)) / hi;
    for (let k = 0; k <= 4; k++) {
      const v = (hi * k) / 4;
      el("line", { x1: P.l, x2: W - P.r, y1: y(v), y2: y(v), stroke: C.grid }, s);
      text(s, P.l - 6, y(v) + 4, String(Math.round(v * 10) / 10), { "text-anchor": "end" });
    }
    items.forEach((d, i) => {
      const cx = P.l + step * i + step / 2;
      const h = H - P.b - y(d.value);
      const r = Math.min(4, h / 2);
      const x0 = cx - bw / 2, y0 = y(d.value), yb = H - P.b;
      el("path", { d: `M${x0},${yb} V${y0 + r} Q${x0},${y0} ${x0 + r},${y0} H${x0 + bw - r} Q${x0 + bw},${y0} ${x0 + bw},${y0 + r} V${yb} Z`, fill: d.color || C.teal }, s);
      text(s, cx, y0 - 6, d.value + unit, { "text-anchor": "middle", fill: C.ink, "font-weight": 600 });
      text(s, cx, H - 10, d.label, { "text-anchor": "middle" });
      const hit = el("rect", { x: cx - step / 2, y: P.t, width: step, height: H - P.t - P.b, fill: "transparent" }, s);
      hit.addEventListener("mousemove", () => tip.show(`<b>${d.label}</b><br>${d.value}${unit}${d.note ? `<br><span class="tip-muted">${d.note}</span>` : ""}`, cx, y0, s));
      hit.addEventListener("mouseleave", tip.hide);
    });
  }

  /** Donut chart with legend. items: [{label, value, color}] */
  function donut(host, { items, centerLabel }) {
    host.innerHTML = "";
    host.style.position = "relative";
    const wrap = document.createElement("div");
    wrap.className = "donut-wrap";
    host.appendChild(wrap);
    const W = 220, R = 90, r = 60;
    const s = el("svg", { viewBox: `0 0 ${W} ${W}`, width: 200, height: 200 }, wrap);
    const tip = tooltip(host);
    const total = items.reduce((n, d) => n + d.value, 0) || 1;
    let a0 = -Math.PI / 2;
    const cx = W / 2, cy = W / 2;
    items.forEach((d) => {
      if (!d.value) return;
      const a1 = a0 + (d.value / total) * Math.PI * 2;
      const large = a1 - a0 > Math.PI ? 1 : 0;
      const p = (ang, rad) => `${cx + rad * Math.cos(ang)},${cy + rad * Math.sin(ang)}`;
      const path = el("path", { d: `M${p(a0, R)} A${R},${R} 0 ${large} 1 ${p(a1, R)} L${p(a1, r)} A${r},${r} 0 ${large} 0 ${p(a0, r)} Z`, fill: d.color, stroke: "#fff", "stroke-width": 2 }, s);
      const mid = (a0 + a1) / 2;
      path.addEventListener("mousemove", () => tip.show(`<b>${d.label}</b><br>${d.value} (${Math.round((d.value / total) * 100)}%)`, cx + R * Math.cos(mid) * 0.9 + 20, cy + R * Math.sin(mid), s));
      path.addEventListener("mouseleave", tip.hide);
      a0 = a1;
    });
    text(s, cx, cy - 2, centerLabel.value, { "text-anchor": "middle", "font-size": 26, "font-weight": 700, fill: C.ink });
    text(s, cx, cy + 18, centerLabel.label, { "text-anchor": "middle", "font-size": 11 });
    const legend = document.createElement("div");
    legend.className = "legend";
    legend.innerHTML = items.map((d) => `<div><span class="sw" style="background:${d.color}"></span>${d.label}<b>${d.value}</b><span class="muted-sm">${Math.round((d.value / total) * 100)}%</span></div>`).join("");
    wrap.appendChild(legend);
  }

  /** Horizontal bars with a reference tick (category average). */
  function hbars(host, { items, unit }) {
    const rowH = 34, P = { l: 250, r: 80, t: 10, b: 24 };
    const W = 1100, H = P.t + P.b + rowH * items.length;
    const s = svg(host, W, H);
    const tip = tooltip(host);
    const hi = Math.ceil(Math.max(...items.map((d) => Math.max(d.value, d.ref))) / 5) * 5 + 5;
    const x = (v) => P.l + (v * (W - P.l - P.r)) / hi;
    for (let k = 0; k <= hi; k += 5) {
      el("line", { x1: x(k), x2: x(k), y1: P.t, y2: H - P.b, stroke: C.grid }, s);
      text(s, x(k), H - 8, k + unit, { "text-anchor": "middle" });
    }
    items.forEach((d, i) => {
      const yc = P.t + rowH * i + rowH / 2;
      text(s, P.l - 10, yc + 4, d.label, { "text-anchor": "end", fill: C.ink });
      const w = x(d.value) - P.l;
      el("path", { d: `M${P.l},${yc - 8} H${P.l + w - 4} Q${P.l + w},${yc - 8} ${P.l + w},${yc - 4} V${yc + 4} Q${P.l + w},${yc + 8} ${P.l + w - 4},${yc + 8} H${P.l} Z`, fill: d.alert ? C.amber : C.teal }, s);
      el("line", { x1: x(d.ref), x2: x(d.ref), y1: yc - 13, y2: yc + 13, stroke: C.ink, "stroke-width": 2 }, s);
      text(s, Math.max(x(d.value), x(d.ref)) + 8, yc + 4, d.value.toFixed(1) + unit + (d.alert ? "  ⚠" : ""), { fill: C.ink, "font-weight": 600 });
      const hit = el("rect", { x: 0, y: yc - rowH / 2, width: W, height: rowH, fill: "transparent" }, s);
      hit.addEventListener("mousemove", () => tip.show(`<b>${d.label}</b><br>Return rate ${d.value.toFixed(1)}${unit}<br><span class="tip-muted">Category avg ${d.ref.toFixed(1)}${unit} (${(d.value / d.ref).toFixed(1)}×)</span>`, x(d.value), yc, s));
      hit.addEventListener("mouseleave", tip.hide);
    });
  }

  window.Charts = { line, bars, donut, hbars, COLORS: C };
})();
