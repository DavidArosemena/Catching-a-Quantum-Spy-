/* views-evidence.js — View 8 (runs and uncertainty), View 9 (decision test), View 10 (key), model appendix and checks */
(function () {
  "use strict";
  const { M, $, COL, pct, setRange, showTip, hideTip, stat, svgBox, state, on, set, explain } = window.QS;
  const D = window.QData;

  /* =========================================================
   * View 8 — ensemble of runs, pooled QBER with Wilson interval
   * ======================================================= */
  const NSTEPS = [100, 300, 1000, 3000, 10000];
  const v8 = { ni: 2, R: 200, cmp: true, shown: null, timer: null, runs: [], base: [] };
  const N8 = () => NSTEPS[v8.ni];
  function compute8() {
    v8.runs = M.ensemble({ N: N8(), f: state.f, p: state.p, R: v8.R, seed0: 8000 });
    v8.base = M.ensemble({ N: N8(), f: 0, p: state.p, R: v8.R, seed0: 8000 });
  }
  const chart8 = (() => {
    const W = 760, H = 340, m = { l: 48, r: 18, t: 64, b: 44 };
    const svg = svgBox($("v8chart"), W, H, "Histogram of QBER across repeated runs");
    const x = d3.scaleLinear().domain([0, 0.35]).range([m.l, W - m.r]);
    const y = d3.scaleLinear().range([H - m.b, m.t]);
    const gx = svg.append("g").attr("class", "axis").attr("transform", `translate(0,${H - m.b})`);
    gx.call(d3.axisBottom(x).ticks(7).tickFormat(d3.format(".0%")));
    svg.append("text").attr("class", "axis-title").attr("x", W - m.r).attr("y", H - 8).attr("text-anchor", "end").text("QBER of one run");
    const gy = svg.append("g").attr("class", "axis").attr("transform", `translate(${m.l},0)`);
    svg.append("text").attr("class", "axis-title").attr("x", 6).attr("y", m.t - 10).text("runs");
    const base = svg.append("g"), bars = svg.append("g");
    const thr = M.thresholdQBER();
    svg.append("line").attr("x1", x(thr)).attr("x2", x(thr)).attr("y1", m.t - 8).attr("y2", H - m.b).attr("stroke", COL.eve).attr("stroke-dasharray", "5 4");
    svg.append("text").attr("x", x(thr) + 4).attr("y", m.t - 10 + 12).attr("fill", COL.eve).attr("font-size", 11).text("11% abort line");
    const ci = svg.append("g").attr("transform", `translate(0,${m.t - 22})`);
    const ciBar = ci.append("rect").attr("height", 10).attr("y", -5).attr("rx", 3).attr("fill", COL.alice).attr("fill-opacity", 0.35);
    const ciDot = ci.append("circle").attr("r", 5).attr("fill", COL.alice);
    const ciTxt = ci.append("text").attr("y", 4).attr("font-size", 12).attr("fill", COL.text);
    const thLine = svg.append("line").attr("y1", m.t - 8).attr("y2", H - m.b).attr("stroke", COL.pred).attr("stroke-dasharray", "2 3").attr("stroke-width", 2);
    const bin = d3.bin().domain([0, 0.35]).thresholds(d3.range(0, 0.3501, 0.005)).value((d) => d.qber ?? 0);
    function update() {
      const runs = v8.runs.slice(0, v8.shown ?? v8.runs.length), bs = bin(runs), bb = v8.cmp ? bin(v8.base.slice(0, runs.length)) : [];
      y.domain([0, Math.max(5, d3.max(bs, (b) => b.length) || 0, d3.max(bb, (b) => b.length) || 0)]).nice();
      gy.call(d3.axisLeft(y).ticks(5));
      const bw = (b) => Math.max(1, x(b.x1) - x(b.x0) - 1);
      base.selectAll("rect").data(bb).join("rect").attr("x", (b) => x(b.x0)).attr("width", bw).attr("y", (b) => y(b.length)).attr("height", (b) => y(0) - y(b.length))
        .attr("fill", COL.noise).attr("fill-opacity", 0.28).attr("stroke", COL.noise).attr("stroke-opacity", 0.6);
      bars.selectAll("rect").data(bs).join("rect").attr("x", (b) => x(b.x0)).attr("width", bw).attr("y", (b) => y(b.length)).attr("height", (b) => y(0) - y(b.length))
        .attr("fill", (b) => (state.selRun !== null && b.some((r) => r.i === state.selRun) ? COL.accent : COL.alice)).attr("fill-opacity", 0.85).style("cursor", "pointer")
        .attr("tabindex", (b) => (b.length ? 0 : null))
        .on("mousemove", (ev, b) => showTip(`${b.length} runs with QBER ${pct(b.x0)} to ${pct(b.x1)}<br><span class="t">click to select one of these runs</span>`, ev)).on("mouseleave", hideTip)
        .on("click", (ev, b) => { if (b.length) set({ selRun: b[0].i }, "v8"); })
        .on("keydown", (ev, b) => { if (ev.key === "Enter" && b.length) set({ selRun: b[0].i }, "v8"); });
      const P = M.pooledQBER(runs), th = M.theoryQBER(state.f, state.p);
      thLine.attr("x1", x(th)).attr("x2", x(th));
      if (P.ci) {
        ciBar.attr("x", x(P.ci.lo)).attr("width", Math.max(2, x(P.ci.hi) - x(P.ci.lo)));
        ciDot.attr("cx", x(P.qber));
        ciTxt.attr("x", m.l).attr("y", -14).attr("text-anchor", "start")
          .text(`pooled ${pct(P.qber, 2)} (95% interval ${pct(P.ci.lo, 2)} to ${pct(P.ci.hi, 2)}) · dotted: theory ${pct(th, 2)}`);
      }
      return { runs, P, th };
    }
    return { update };
  })();
  function render8(src) {
    $("v8nOut").textContent = N8().toLocaleString(); $("v8rOut").textContent = v8.R;
    const { runs, P, th } = chart8.update();
    if (!P.ci) return;
    const over = runs.filter((r) => r.qber !== null && r.qber > 0.11).length;
    const baseOver = v8.base.slice(0, runs.length).filter((r) => r.qber !== null && r.qber > 0.11).length;
    const sp = d3.deviation(runs, (r) => r.qber) || 0;
    let t = `Across ${runs.length} runs of ${N8().toLocaleString()} qubits, the pooled QBER is ${pct(P.qber, 2)} with a 95% interval of ${pct(P.ci.lo, 2)} to ${pct(P.ci.hi, 2)}. Single runs spread by about ${pct(sp, 2)}, and ${over} of ${runs.length} landed above 11%.`;
    if (v8.cmp) t += ` With noise only, ${baseOver} runs crossed 11% by chance.`;
    explain($("v8explain"), t, [
      { name: "pooled", value: P.qber, expected: d3.sum(runs, (r) => r.errors) / d3.sum(runs, (r) => r.sifted), shown: pct(P.qber, 2) },
      { name: "interval", value: P.ci.lo, expected: M.wilson(P.errors, P.sifted).lo, shown: pct(P.ci.lo, 2) },
      { name: "runs over", value: over, expected: runs.filter((r) => r.errors / r.sifted > 0.11).length, shown: `${over} of ${runs.length}` },
    ]);
    void th; void src;
  }
  function recompute8() { stop8(); v8.shown = null; compute8(); if (state.selRun !== null && state.selRun >= v8.R) set({ selRun: null }, "v8"); render8(); }
  function stop8() { clearInterval(v8.timer); v8.timer = null; $("v8play").textContent = "▶ Play runs"; }
  $("v8n").addEventListener("input", (e) => { v8.ni = +e.target.value; recompute8(); });
  $("v8r").addEventListener("input", (e) => { v8.R = +e.target.value; recompute8(); });
  $("v8cmp").addEventListener("change", (e) => { v8.cmp = e.target.checked; render8(); });
  $("v8play").addEventListener("click", () => {
    if (v8.timer) { stop8(); return; }
    if (window.QS.reduced) { v8.shown = null; render8(); return; }
    v8.shown = 1; $("v8play").textContent = "⏸ Pause";
    v8.timer = setInterval(() => { v8.shown = Math.min(v8.R, v8.shown + Math.max(1, Math.round(v8.R / 60))); render8(); if (v8.shown >= v8.R) { v8.shown = null; stop8(); } }, 70);
  });
  $("v8reset").addEventListener("click", () => { v8.ni = 2; v8.R = 200; v8.cmp = true; setRange($("v8n"), 2); setRange($("v8r"), 200); $("v8cmp").checked = true; set({ selRun: null }, "v8"); recompute8(); });
  on("f", recompute8); on("p", recompute8);
  on("selRun", () => render8());
  window.QS.v8 = v8;
  window.QS.selectedRun = () => (state.selRun !== null ? v8.runs[state.selRun] : null);

  /* =========================================================
   * View 9 — decision test: two binomials, threshold, ROC
   * ======================================================= */
  const dist9 = (() => {
    const W = 470, H = 300, m = { l: 44, r: 14, t: 30, b: 42 };
    const svg = svgBox($("v9dist"), W, H, "Distributions of the observed error rate with and without Eve");
    const x = d3.scaleLinear().domain([0, 0.4]).range([m.l, W - m.r]);
    const y = d3.scaleLinear().range([H - m.b, m.t]);
    svg.append("g").attr("class", "axis").attr("transform", `translate(0,${H - m.b})`).call(d3.axisBottom(x).ticks(8).tickFormat(d3.format(".0%")));
    svg.append("text").attr("class", "axis-title").attr("x", W - m.r).attr("y", H - 8).attr("text-anchor", "end").text("error rate seen in m check bits");
    svg.append("text").attr("class", "axis-title").attr("x", 6).attr("y", 16).text("probability");
    const gy = svg.append("g").attr("class", "axis").attr("transform", `translate(${m.l},0)`);
    const rej = svg.append("rect").attr("y", m.t).attr("height", H - m.t - m.b).attr("fill", COL.eve).attr("fill-opacity", 0.07);
    const g0 = svg.append("g"), g1 = svg.append("g");
    const tl = svg.append("line").attr("y1", m.t - 6).attr("y2", H - m.b).attr("stroke", COL.text).attr("stroke-width", 2);
    const tt = svg.append("text").attr("y", m.t - 10).attr("font-size", 11).attr("fill", COL.text);
    const lg = svg.append("g").attr("transform", `translate(${W - m.r - 150},${m.t + 6})`);
    lg.append("rect").attr("width", 10).attr("height", 10).attr("fill", COL.noise); lg.append("text").attr("x", 16).attr("y", 9).attr("font-size", 11).attr("fill", COL.text).text("noise only");
    lg.append("rect").attr("y", 16).attr("width", 10).attr("height", 10).attr("fill", COL.eve); lg.append("text").attr("x", 16).attr("y", 25).attr("font-size", 11).attr("fill", COL.text).text("noise + Eve");
    function update(d) {
      const m_ = state.m, a = M.binomDist(m_, d.q0), b = M.binomDist(m_, d.q1);
      const kmax = Math.min(m_, Math.ceil(0.4 * m_));
      const pts = d3.range(0, kmax + 1).map((k) => ({ k, r: k / m_, a: a[k], b: b[k] }));
      y.domain([0, d3.max(pts, (p) => Math.max(p.a, p.b)) * 1.1 || 1]);
      gy.call(d3.axisLeft(y).ticks(4).tickFormat(d3.format(".0%")));
      const w = Math.max(1.5, (x(1 / m_) - x(0)) * 0.42);
      const draw = (g, key, c, off) => g.selectAll("rect").data(pts).join("rect").attr("x", (p) => x(p.r) + off * w - w / 2 * 0 + (off ? 0 : -w)).attr("width", w)
        .attr("y", (p) => y(p[key])).attr("height", (p) => y(0) - y(p[key])).attr("fill", c).attr("fill-opacity", (p) => (p.r > state.tau ? 0.95 : 0.45))
        .on("mousemove", (ev, p) => showTip(`${p.k} errors in ${m_} bits (${pct(p.r)})<br>${key === "a" ? "noise only" : "noise + Eve"}: ${pct(p[key], 2)}${p.r > state.tau ? "<br><b>abort</b>" : ""}`, ev)).on("mouseleave", hideTip);
      draw(g0, "a", COL.noise, 0); draw(g1, "b", COL.eve, 1);
      const tx = x(state.tau);
      tl.attr("x1", tx).attr("x2", tx); tt.attr("x", tx + 4).text(`τ = ${pct(state.tau)} · abort →`);
      rej.attr("x", tx).attr("width", Math.max(0, W - m.r - tx));
    }
    return { update };
  })();
  const roc9 = (() => {
    const W = 290, H = 300, m = { l: 44, r: 12, t: 30, b: 42 };
    const svg = svgBox($("v9roc"), W, H, "ROC curve: detection versus false alarm");
    const x = d3.scaleLinear().domain([0, 1]).range([m.l, W - m.r]);
    const y = d3.scaleLinear().domain([0, 1]).range([H - m.b, m.t]);
    svg.append("g").attr("class", "axis").attr("transform", `translate(0,${H - m.b})`).call(d3.axisBottom(x).ticks(4).tickFormat(d3.format(".0%")));
    svg.append("g").attr("class", "axis").attr("transform", `translate(${m.l},0)`).call(d3.axisLeft(y).ticks(4).tickFormat(d3.format(".0%")));
    svg.append("text").attr("class", "axis-title").attr("x", W - m.r).attr("y", H - 8).attr("text-anchor", "end").text("false alarm");
    svg.append("text").attr("class", "axis-title").attr("x", 6).attr("y", 16).text("detection (ROC)");
    svg.append("line").attr("x1", x(0)).attr("y1", y(0)).attr("x2", x(1)).attr("y2", y(1)).attr("stroke", COL.faint).attr("stroke-dasharray", "3 4");
    const path = svg.append("path").attr("fill", "none").attr("stroke", COL.accent).attr("stroke-width", 2.4);
    const dot = svg.append("circle").attr("r", 6).attr("fill", COL.accent).attr("stroke", "#090d1c").attr("stroke-width", 2);
    function update(d) {
      const pts = M.roc({ m: state.m, f: state.f, p: state.p });
      path.attr("d", d3.line().curve(d3.curveStepAfter).x((p) => x(p.fa)).y((p) => y(p.det))(pts));
      dot.attr("cx", x(d.falseAlarm)).attr("cy", y(d.detect));
    }
    return { update };
  })();
  let mc9 = null;
  function render9() {
    $("v9mOut").textContent = state.m; $("v9tOut").textContent = pct(state.tau);
    const d = M.decision({ m: state.m, tau: state.tau, f: state.f, p: state.p });
    dist9.update(d); roc9.update(d);
    const sel = window.QS.selectedRun(), K = sel ? sel.sifted : null;
    const b3 = K !== null && state.m > K;
    $("v9read").innerHTML =
      stat("false alarm", pct(d.falseAlarm, 2), `noise only at p = ${pct(state.p)}`, [{ v: d.falseAlarm, c: COL.noise }]) +
      stat("detection", pct(d.detect, 2), `Eve at f = ${pct(state.f, 0)} (QBER ${pct(d.q1, 2)})`, [{ v: d.detect, c: COL.eve }]) +
      stat("bits left after checking", K === null ? "select a run" : b3 ? "test disabled" : (K - state.m).toLocaleString(),
        K === null ? "click a bar in View 8" : b3 ? `m is larger than the ${K} sifted bits` : `of ${K.toLocaleString()} sifted (run ${sel.i + 1})`) +
      (mc9 ? `<div class="stat wide"><div class="l">simulation check (4,000 trials)</div><div class="v">${pct(mc9.fa, 2)} · ${pct(mc9.det, 2)}</div><div class="s">exact: ${pct(d.falseAlarm, 2)} · ${pct(d.detect, 2)}</div></div>` : "");
    const t = `With ${state.m} check bits and an abort line at ${pct(state.tau)}, noise alone triggers a false alarm ${pct(d.falseAlarm, 2)} of the time, and Eve intercepting ${pct(state.f, 0)} of photons is caught ${pct(d.detect, 2)} of the time.`;
    explain($("v9explain"), t, [
      { name: "false alarm", value: d.falseAlarm, expected: M.rejectProb(state.m, state.p, state.tau), shown: pct(d.falseAlarm, 2) },
      { name: "detection", value: d.detect, expected: M.rejectProb(state.m, M.theoryQBER(state.f, state.p), state.tau), shown: pct(d.detect, 2) },
    ]);
  }
  let play9 = null;
  function stop9() { clearInterval(play9); play9 = null; $("v9play").textContent = "▶ Play m"; }
  $("v9m").addEventListener("input", (e) => { mc9 = null; set({ m: +e.target.value }, "v9"); });
  $("v9t").addEventListener("input", (e) => { mc9 = null; set({ tau: +e.target.value / 100 }, "v9"); });
  $("v9play").addEventListener("click", () => {
    if (play9) { stop9(); return; }
    mc9 = null; let m = 10; $("v9play").textContent = "⏸ Pause";
    if (window.QS.reduced) { setRange($("v9m"), 400); set({ m: 400 }, "v9"); stop9(); return; }
    play9 = setInterval(() => { m += 10; setRange($("v9m"), m); set({ m }, "v9"); if (m >= 400) stop9(); }, 90);
  });
  $("v9mc").addEventListener("click", () => {
    const q1 = M.theoryQBER(state.f, state.p);
    mc9 = { fa: M.decisionMonteCarlo({ m: state.m, tau: state.tau, q: state.p, trials: 4000, seed: 91 }), det: M.decisionMonteCarlo({ m: state.m, tau: state.tau, q: q1, trials: 4000, seed: 92 }) };
    render9();
  });
  $("v9reset").addEventListener("click", () => { stop9(); mc9 = null; setRange($("v9m"), 50); setRange($("v9t"), 11); set({ m: 50, tau: 0.11 }, "v9"); });
  on("m", render9); on("tau", render9); on("f", () => { mc9 = null; render9(); }); on("p", () => { mc9 = null; render9(); }); on("selRun", render9);

  /* =========================================================
   * View 10 — from errors to a secret key
   * ======================================================= */
  const v10 = { E: 0.148, K: 5000, src: "manual", anim: null };
  const bars10 = (() => {
    const W = 760, H = 200, m = { l: 150, r: 110, t: 18, b: 30 };
    const svg = svgBox($("v10bars"), W, H, "Key length after each stage");
    const y = d3.scaleBand().domain(["sifted", "afterEC", "final"]).range([m.t, H - m.b]).padding(0.3);
    const x = d3.scaleLinear().range([m.l, W - m.r]);
    const names = { sifted: "sifted key", afterEC: "after error correction", final: "final secret key" };
    const cols = { sifted: COL.alice, afterEC: COL.bob, final: COL.accent };
    svg.selectAll("text.lab").data(y.domain()).join("text").attr("class", "lab").attr("x", m.l - 10).attr("y", (k) => y(k) + y.bandwidth() / 2 + 4).attr("text-anchor", "end").attr("fill", COL.text).attr("font-size", 13).text((k) => names[k]);
    const gx = svg.append("g").attr("class", "axis").attr("transform", `translate(0,${H - m.b})`);
    const g = svg.append("g"), lab = svg.append("g");
    const ab = svg.append("text").attr("x", m.l + 8).attr("y", y("final") + y.bandwidth() / 2 + 5).attr("fill", COL.eve).attr("font-weight", 700).attr("font-size", 13);
    function update(s) {
      x.domain([0, s.sifted || 1]); gx.call(d3.axisBottom(x).ticks(5).tickFormat(d3.format("~s")));
      const data = y.domain().map((k) => ({ k, v: s[k] }));
      g.selectAll("rect").data(data).join("rect").attr("x", m.l).attr("y", (d) => y(d.k)).attr("height", y.bandwidth()).attr("rx", 4).attr("fill", (d) => cols[d.k])
        .transition().duration(window.QS.reduced ? 0 : 300).attr("width", (d) => Math.max(0, x(d.v) - m.l));
      lab.selectAll("text").data(data).join("text").attr("y", (d) => y(d.k) + y.bandwidth() / 2 + 4).attr("fill", COL.text).attr("font-size", 12).attr("font-family", "IBM Plex Mono, monospace")
        .attr("x", (d) => x(d.v) + 8).text((d) => (d.k === "final" && s.abort ? "" : `${Math.round(d.v).toLocaleString()} bits`));
      ab.text(s.abort ? "ABORT: nothing secret is left" : "");
    }
    return { update };
  })();
  const curve10 = (() => {
    const W = 760, H = 220, m = { l: 48, r: 18, t: 18, b: 40 };
    const svg = svgBox($("v10curve"), W, H, "Secret fraction r(E) versus error rate");
    const x = d3.scaleLinear().domain([0, 0.2]).range([m.l, W - m.r]);
    const y = d3.scaleLinear().domain([-0.5, 1]).range([H - m.b, m.t]);
    svg.append("g").attr("class", "axis").attr("transform", `translate(0,${H - m.b})`).call(d3.axisBottom(x).ticks(10).tickFormat(d3.format(".0%")));
    svg.append("g").attr("class", "axis").attr("transform", `translate(${m.l},0)`).call(d3.axisLeft(y).ticks(4));
    svg.append("text").attr("class", "axis-title").attr("x", W - m.r).attr("y", H - 6).attr("text-anchor", "end").text("error rate E");
    svg.append("text").attr("class", "axis-title").attr("x", m.l + 40).attr("y", m.t + 6).text("secret fraction r = 1 − 2h(E)");
    svg.append("line").attr("x1", m.l).attr("x2", W - m.r).attr("y1", y(0)).attr("y2", y(0)).attr("stroke", COL.faint);
    const Es = d3.range(0, 0.2001, 0.001);
    svg.append("path").attr("d", d3.line().x((e) => x(e)).y((e) => y(M.secretFraction(e)))(Es)).attr("fill", "none").attr("stroke", COL.pred).attr("stroke-width", 2.4).attr("stroke-dasharray", "7 4");
    const t = M.thresholdQBER();
    svg.append("circle").attr("cx", x(t)).attr("cy", y(0)).attr("r", 4).attr("fill", COL.eve);
    svg.append("text").attr("x", x(t) + 6).attr("y", y(0) - 8).attr("fill", COL.eve).attr("font-size", 11).text(`r = 0 at ${pct(t, 2)}`);
    const dot = svg.append("circle").attr("r", 7).attr("stroke", "#090d1c").attr("stroke-width", 2);
    function update(E) { const r = M.secretFraction(E); dot.attr("cx", x(Math.min(0.2, E))).attr("cy", y(Math.max(-0.5, r))).attr("fill", r > 0 ? COL.accent : COL.eve); }
    return { update };
  })();
  function render10() {
    const E = v10.E, s = M.keyStages(v10.K, E), r = M.secretFraction(E);
    $("v10eOut").textContent = pct(E);
    bars10.update(s); curve10.update(E);
    const srcTxt = v10.src === "run" ? `the selected run's ${v10.K.toLocaleString()} sifted bits` : `${v10.K.toLocaleString()} sifted bits`;
    const t = s.abort
      ? `At an error rate of ${pct(E, 2)}, error correction already reveals as much as the key holds, so r = ${r.toFixed(3)} and Alice and Bob must abort. Starting from ${srcTxt}, nothing secret is left.`
      : `At an error rate of ${pct(E, 2)}, error correction leaves ${Math.round(s.afterEC).toLocaleString()} bits and privacy amplification leaves ${Math.round(s.final).toLocaleString()} secret bits from ${srcTxt} (r = ${r.toFixed(3)}).`;
    explain($("v10explain"), t, [
      { name: "r", value: r, expected: 1 - 2 * M.h2(E), shown: r.toFixed(3), tol: 1e-12 },
      { name: "final", value: s.final, expected: Math.max(0, v10.K * (1 - 2 * M.h2(E))), shown: s.abort ? null : Math.round(s.final).toLocaleString(), tol: 1e-9 },
    ]);
  }
  function sync10() {
    const sel = window.QS.selectedRun();
    if (sel && sel.qber !== null) { v10.E = sel.qber; v10.K = sel.sifted; v10.src = "run"; }
    else { v10.E = M.theoryQBER(state.f, state.p); v10.K = 5000; v10.src = "view6"; }
    setRange($("v10e"), +(v10.E * 100).toFixed(1)); render10();
  }
  $("v10e").addEventListener("input", (e) => { cancelAnimationFrame(v10.anim); v10.E = +e.target.value / 100; render10(); });
  $("v10sync").addEventListener("click", sync10);
  $("v10play").addEventListener("click", () => {
    cancelAnimationFrame(v10.anim);
    if (window.QS.reduced) { v10.E = 0.2; setRange($("v10e"), 20); render10(); return; }
    const t0 = performance.now(), dur = 4000;
    const tick = (now) => { const k = Math.min(1, (now - t0) / dur); v10.E = 0.2 * k; setRange($("v10e"), +(v10.E * 100).toFixed(1)); render10(); if (k < 1) v10.anim = requestAnimationFrame(tick); };
    v10.anim = requestAnimationFrame(tick);
  });
  $("v10reset").addEventListener("click", () => { cancelAnimationFrame(v10.anim); v10.K = 5000; v10.src = "manual"; v10.E = 0.148; setRange($("v10e"), 14.8); render10(); });
  on("selRun", (src) => { if (src === "v8") sync10(); });
  on("f", () => { if (v10.src === "view6") sync10(); }); on("p", () => { if (v10.src === "view6") sync10(); });

  /* =========================================================
   * Model appendix: observations table and browser checks
   * ======================================================= */
  (function obsTable() {
    const cd = D.channelDefaults;
    const rows = D.experiments.map((e) => [`${e.label}`, `${e.km} km, ${d3.format(",")(e.rateBps)} bits/s`, `${e.protocol}`, e.url])
      .concat(D.threat.map((t) => [`${t.label} (${t.year})`, `${t.qualifier ? t.qualifier + " " : ""}${d3.format(",")(t.qubits)} qubits, ${t.runtime}`, "RSA-2048 estimate", t.url]))
      .concat([[`Channel defaults`, `α ${cd.alpha} dB/km, e_d ${cd.ed}, Y₀ ${cd.Y0}, η_det ${cd.etaDet}`, cd.source, cd.url]]);
    $("obsTable").innerHTML = `<thead><tr><th>source</th><th>value</th><th>note</th></tr></thead><tbody>` +
      rows.map((r) => `<tr><td><a href="${r[3]}" target="_blank" rel="noopener">${r[0]}</a></td><td>${r[1]}</td><td class="muted">${r[2]}</td></tr>`).join("") + "</tbody>";
  })();

  const PY_REF = [
    { N: 10000, f: 1, p: 0, seed: 42, sifted: 4995, errors: 1185, errEve: 1185 },
    { N: 10000, f: 0.5, p: 0, seed: 7, sifted: 4988, errors: 619, errEve: 619 },
    { N: 10000, f: 0.5, p: 0.03, seed: 2026, sifted: 4997, errors: 786, errEve: 646 },
    { N: 24, f: 0.5, p: 0, seed: 42, sifted: 10, errors: 5, errEve: 5 },
  ];
  function runChecks() {
    const out = [], add = (id, name, ok, d) => out.push({ id, name, ok, d });
    const t0 = performance.now();
    const t = M.thresholdQBER();
    add("C1", "Secret fraction reaches 0 at 11.0%", Math.abs(t - 0.110028) < 1e-4, `E* = ${(100 * t).toFixed(4)}%`);
    let S = 0, E = 0;
    for (let s = 1; s <= 200; s++) { const r = M.simulateBB84({ N: 10000, f: 0.5, p: 0.03, seed: 5000 + s }); S += r.sifted; E += r.errors; }
    const w = M.wilson(E, S), q = M.theoryQBER(0.5, 0.03);
    add("C2", "Eve 50%, noise 3%: pooled QBER matches 14.75%", w.lo <= q && q <= w.hi, `pooled ${(100 * E / S).toFixed(3)}% (95% interval ${(100 * w.lo).toFixed(3)} to ${(100 * w.hi).toFixed(3)}%)`);
    let ok3 = true;
    for (let s = 1; s <= 50; s++) { const r = M.simulateBB84({ N: 2000, f: 0.4, p: 0.05, seed: s }); ok3 = ok3 && r.errEve + r.errNoise === r.errors; }
    add("C3", "Errors tagged by cause add up to the total (50 runs)", ok3, "Eve + noise = total in every run");
    let cov = 0;
    for (let s = 1; s <= 1000; s++) { const r = M.simulateBB84({ N: 2000, f: 1, p: 0, seed: s }); const c = M.wilson(r.errors, r.sifted); if (c.lo <= 0.25 && 0.25 <= c.hi) cov++; }
    add("C4", "95% intervals contain 25% about 95% of the time", cov >= 930 && cov <= 970, `${cov}/1000 runs covered`);
    const fa = M.rejectProb(50, 0.03, 0.11), det = M.rejectProb(50, M.theoryQBER(0.5, 0.03), 0.11);
    const mc = M.decisionMonteCarlo({ m: 50, tau: 0.11, q: 0.03, trials: 100000, seed: 99 }), se = Math.sqrt(fa * (1 - fa) / 100000);
    add("C5", "Decision test: exact vs simulation", Math.abs(fa - 0.0037) < 5e-5 && Math.abs(det - 0.766) < 5e-4 && Math.abs(mc - fa) <= 3 * se, `false alarm ${(100 * fa).toFixed(3)}% exact, ${(100 * mc).toFixed(3)}% simulated; detection ${(100 * det).toFixed(2)}%`);
    const c = M.channel({ L: 100, alpha: 0.21, etaDet: 0.045, Y0: 1.7e-6, ed: 0.033 });
    add("C6", "Channel at 100 km (GYS defaults)", Math.abs(c.E - 0.03516) < 1e-4, `QBER ${(100 * c.E).toFixed(3)}%, key rate ${c.rate.toExponential(3)} bits/pulse`);
    const ok7 = PY_REF.every((r) => { const j = M.simulateBB84(r); return j.sifted === r.sifted && j.errors === r.errors && j.errEve === r.errEve; });
    add("C7", "Browser matches the Python reference exactly", ok7, PY_REF.map((r) => `seed ${r.seed}: ${r.sifted}/${r.errors}`).join(" · "));
    const z = M.simulateBB84({ N: 10000, f: 0, p: 0, seed: 123 }), c0 = M.channel({ L: 0, alpha: 0.21, etaDet: 0.045, Y0: 0, ed: 0 });
    add("B1", "No Eve, no noise: 0 errors, secret fraction 1", z.errors === 0 && Math.abs(c0.r - 1) < 1e-12, `errors ${z.errors}`);
    const one = M.simulateBB84({ N: 1, f: 0, p: 0, seed: 2 });
    add("B2", "Empty sifted key: QBER shown as n/a", one.sifted === 0 && one.qber === null, `QBER ${pct(one.qber)}`);
    add("B3", "More check bits than sifted bits disables the test", M.simulateBB84({ N: 100, f: 0, p: 0, seed: 1 }).sifted < 400, "View 9 shows “test disabled” when m > sifted");
    const far = M.channel({ L: 400, alpha: 0.21, etaDet: 0.045, Y0: 1.7e-6, ed: 0.033 });
    add("B4", "Very long fiber: QBER near 50%, key rate 0", far.E > 0.45 && far.rate === 0, `QBER ${(100 * far.E).toFixed(1)}%`);
    add("B5", "Detection with m = 0 is 0", M.rejectProb(0, 0.5, 0.11) === 0, "rejectProb(m = 0) = 0");
    add("B6", "Full interception: every qubit intercepted", M.simulateBB84({ N: 500, f: 1, p: 0, seed: 5 }).rows.every((r) => r.eveOn), "all eve_on = 1");
    const ms = performance.now() - t0;
    $("checks").innerHTML = out.map((r) => `<li><span class="badge ${r.ok ? "pass" : "fail"}">${r.ok ? "PASS" : "FAIL"}</span><div><span class="cid">${r.id}</span> ${r.name}<span class="d">${r.d}</span></div></li>`).join("");
    $("checkTime").textContent = `${out.filter((r) => r.ok).length}/${out.length} passed in ${Math.round(ms)} ms`;
    return out;
  }
  $("runChecks").addEventListener("click", () => { $("checkTime").textContent = "running…"; setTimeout(runChecks, 30); });
  window.QS.runChecks = runChecks;

  /* ---------- initial ---------- */
  compute8(); render8(); render9(); render10();
  window.QS.render6("init");
})();
