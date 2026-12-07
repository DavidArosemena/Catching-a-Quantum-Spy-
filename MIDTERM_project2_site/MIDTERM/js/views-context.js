/* views-context.js — View 1 (threat), View 2 (qubit), View 3 (measurement), View 4 (gates and no cloning) */
(function () {
  "use strict";
  const { M, $, COL, pct, fmt, easeIO, setRange, showTip, hideTip, stat, svgBox, segOn, state, on, set, explain } = window.QS;
  const PI = Math.PI;
  const deg = (r) => (r * 180) / PI;
  const D = window.QData;

  /* =========================================================
   * View 1 — Mosca's inequality and cited RSA-2048 estimates
   * ======================================================= */
  const v1 = { x: 10, y: 5, z: 12 };
  const mosca = (() => {
    const W = 440, H = 270, m = { l: 18, r: 16, t: 26, b: 40 };
    const svg = svgBox($("v1mosca"), W, H, "Mosca's inequality timeline");
    const x = d3.scaleLinear().domain([0, 45]).range([m.l, W - m.r]);
    svg.append("g").attr("class", "axis").attr("transform", `translate(0,${H - m.b})`).call(d3.axisBottom(x).ticks(9).tickFormat((d) => d + " yr"));
    svg.append("text").attr("class", "axis-title").attr("x", m.l).attr("y", 16).text("years from today");
    const g = svg.append("g");
    const rows = [{ k: "mig", y: 60, label: "migrate (y), then keep secret (x)" }, { k: "thr", y: 150, label: "quantum threat arrives (z)" }];
    rows.forEach((r) => g.append("text").attr("x", m.l).attr("y", r.y - 8).attr("fill", COL.muted).attr("font-size", 12).text(r.label));
    const bY = g.append("rect").attr("y", 60).attr("height", 30).attr("rx", 5).attr("fill", COL.noise);
    const bX = g.append("rect").attr("y", 60).attr("height", 30).attr("rx", 5).attr("fill", COL.alice);
    const bZ = g.append("rect").attr("y", 150).attr("height", 30).attr("rx", 5).attr("fill", COL.eve).attr("fill-opacity", 0.75);
    const band = g.append("rect").attr("y", 56).attr("height", 130).attr("fill", COL.eve).attr("fill-opacity", 0.16);
    const bandT = g.append("text").attr("y", 212).attr("font-size", 12).attr("font-weight", 600).attr("fill", COL.eve);
    const zLine = g.append("line").attr("y1", 56).attr("y2", H - m.b).attr("stroke", COL.eve).attr("stroke-dasharray", "4 4");
    function update() {
      const r = M.mosca(v1.x, v1.y, v1.z);
      bY.transition().duration(300).attr("x", x(0)).attr("width", x(v1.y) - x(0));
      bX.transition().duration(300).attr("x", x(v1.y)).attr("width", x(v1.y + v1.x) - x(v1.y));
      bZ.transition().duration(300).attr("x", x(0)).attr("width", x(v1.z) - x(0));
      zLine.transition().duration(300).attr("x1", x(v1.z)).attr("x2", x(v1.z));
      band.transition().duration(300).attr("x", x(v1.z)).attr("width", r.exposed ? x(v1.x + v1.y) - x(v1.z) : 0);
      bandT.attr("x", x(v1.z) + 4).text(r.exposed ? `exposed: ${r.years} yr` : "safe: no overlap");
    }
    return { update };
  })();
  (function threatChart() {
    const W = 420, H = 270, m = { l: 58, r: 22, t: 30, b: 44 };
    const svg = svgBox($("v1threat"), W, H, "Published estimates of qubits needed to break RSA-2048");
    const x = d3.scaleLog().domain([1e5, 1e8]).range([m.l, W - m.r]);
    const y = d3.scaleBand().domain(D.threat.map((d) => d.year)).range([m.t + 10, H - m.b]).padding(0.45);
    svg.append("text").attr("class", "axis-title").attr("x", m.l).attr("y", 16).text("noisy qubits to break RSA-2048 (published estimates)");
    svg.append("g").attr("class", "axis").attr("transform", `translate(0,${H - m.b})`).call(d3.axisBottom(x).ticks(3, "~s"));
    svg.append("g").attr("class", "axis").attr("transform", `translate(${m.l},0)`).call(d3.axisLeft(y).tickFormat((d) => d));
    const g = svg.selectAll("g.bar").data(D.threat).join("g").attr("class", "bar")
      .on("mousemove", (ev, d) => showTip(`<b>${d.label} (${d.year})</b><br>${d.qualifier ? d.qualifier + " " : ""}${d3.format(",")(d.qubits)} noisy qubits<br>runtime: ${d.runtime}<br><span class="t">${d.source}</span>`, ev))
      .on("mouseleave", hideTip);
    g.append("rect").attr("x", m.l).attr("y", (d) => y(d.year)).attr("height", y.bandwidth()).attr("rx", 4)
      .attr("width", (d) => x(d.qubits) - m.l).attr("fill", COL.obs);
    g.append("text").attr("x", (d) => x(d.qubits) + 6).attr("y", (d) => y(d.year) + y.bandwidth() / 2 + 4).attr("fill", COL.text).attr("font-size", 12)
      .text((d) => (d.qualifier ? "< " : "") + d3.format(".2~s")(d.qubits).replace("M", " million"));
    g.append("text").attr("x", m.l + 6).attr("y", (d) => y(d.year) - 5).attr("fill", COL.muted).attr("font-size", 11).text((d) => `${d.label}: ${d.runtime}`);
  })();
  function renderV1() {
    $("v1xOut").textContent = v1.x + " yr"; $("v1yOut").textContent = v1.y + " yr"; $("v1zOut").textContent = v1.z + " yr";
    mosca.update();
    const r = M.mosca(v1.x, v1.y, v1.z), end = v1.x + v1.y;
    const text = r.exposed
      ? `Data encrypted at the end of a ${v1.y} year migration must stay secret until year ${end}. If the threat arrives in year ${v1.z}, recorded traffic has ${r.years} years of exposure.`
      : `Data must stay secret until year ${end}, before the assumed threat in year ${v1.z}, so this scenario has no exposure.`;
    explain($("v1explain"), text, [{ name: "end year", value: end, expected: v1.x + v1.y, shown: String(end) },
      { name: "exposure", value: r.years, expected: Math.max(0, v1.x + v1.y - v1.z), shown: r.exposed ? String(r.years) : null }]);
  }
  ["x", "y", "z"].forEach((k) => $("v1" + k).addEventListener("input", (e) => { v1[k] = +e.target.value; renderV1(); }));
  $("v1reset").addEventListener("click", () => { Object.assign(v1, { x: 10, y: 5, z: 12 }); setRange($("v1x"), 10); setRange($("v1y"), 5); setRange($("v1z"), 12); renderV1(); });
  renderV1();

  /* =========================================================
   * View 2 — the qubit, with the four BB84 states ringed
   * ======================================================= */
  const BB = [
    { k: "0", v: { x: 0, y: 0, z: 1 }, c: COL.alice, txt: "Alice sends |0⟩ for bit 0 in the Z basis" },
    { k: "1", v: { x: 0, y: 0, z: -1 }, c: COL.alice, txt: "Alice sends |1⟩ for bit 1 in the Z basis" },
    { k: "+", v: { x: 1, y: 0, z: 0 }, c: COL.teal, txt: "Alice sends |+⟩ for bit 0 in the X basis" },
    { k: "-", v: { x: -1, y: 0, z: 0 }, c: COL.teal, txt: "Alice sends |−⟩ for bit 1 in the X basis" },
  ];
  const s2 = new BlochSphere($("s2"), {
    draggableTip: true, showAngles: true, showProjection: true, scale: 0.33, markers: BB.map((b) => ({ v: b.v, color: b.c })),
    onTipDrag: (v) => { const a = M.anglesFromVector(v); setQubit(a.theta, a.phi ?? state.qubit.phi, { source: "drag" }); },
  });
  const PRESETS = { "0": [0, 0], "1": [PI, 0], "+": [PI / 2, 0], "-": [PI / 2, PI], "+i": [PI / 2, PI / 2], "-i": [PI / 2, 1.5 * PI] };
  const NAMES = { "0": "|0⟩", "1": "|1⟩", "+": "|+⟩", "-": "|−⟩", "+i": "|+i⟩", "-i": "|−i⟩" };
  function namedKey(v) {
    for (const k in PRESETS) { const w = M.blochVector(...PRESETS[k]); if (v.x * w.x + v.y * w.y + v.z * w.z > 0.9995) return k; }
    return null;
  }
  function setQubit(theta, phi, opts = {}) {
    const q = { theta: Math.max(0, Math.min(PI, theta)), phi: ((phi % (2 * PI)) + 2 * PI) % (2 * PI) };
    set({ qubit: q }, opts);
  }
  const qvec = () => M.blochVector(state.qubit.theta, state.qubit.phi);
  $("v2theta").addEventListener("input", (e) => setQubit(+e.target.value, state.qubit.phi, { source: "slider" }));
  $("v2phi").addEventListener("input", (e) => setQubit(state.qubit.theta, +e.target.value, { source: "slider" }));
  $("v2presets").addEventListener("click", (e) => { const k = e.target.dataset && e.target.dataset.s; if (k) setQubit(...PRESETS[k], { animate: true }); });
  $("v2reset").addEventListener("click", () => { setQubit(PI / 4, 0, { animate: true }); s2.resetView(); });
  on("qubit", (opts = {}) => {
    const v = qvec(), q = state.qubit;
    s2.setVector(v, !!opts.animate, 500);
    if (opts.source !== "slider") { setRange($("v2theta"), q.theta); setRange($("v2phi"), q.phi); }
    const atPole = Math.abs(Math.sin(q.theta)) < 1e-6;
    $("v2thetaOut").textContent = `${q.theta.toFixed(3)} rad (${deg(q.theta).toFixed(1)}°)`;
    $("v2phiOut").textContent = atPole ? "n/a at a pole" : `${q.phi.toFixed(3)} rad (${deg(q.phi).toFixed(1)}°)`;
    const a = Math.cos(q.theta / 2), p0 = a * a, k = namedKey(v);
    document.querySelectorAll("#v2presets button").forEach((b) => b.classList.toggle("on", b.dataset.s === k));
    const bb = BB.find((b) => b.k === k);
    const rib = $("v2ribbon");
    rib.classList.toggle("hot", !!bb);
    rib.innerHTML = bb ? `${bb.txt}. <a href="#v5">Used in View 5, step 1 →</a>` : k ? `${NAMES[k]} is a valid qubit, but BB84 never sends it.` : "Pick a ringed state to see where BB84 uses it.";
    $("v2read").innerHTML =
      stat("θ (tilt)", `${q.theta.toFixed(3)} rad`, `${deg(q.theta).toFixed(1)}°`) +
      stat("φ (turn)", atPole ? "n/a" : `${q.phi.toFixed(3)} rad`, atPole ? "undefined at a pole" : `${deg(q.phi).toFixed(1)}°`) +
      stat("P(0) · P(1) in Z", `${pct(p0)} · ${pct(1 - p0)}`, k ? `this is ${NAMES[k]}` : "expected odds", [{ v: p0, c: COL.alice }, { v: 1 - p0, c: "rgba(255,255,255,.12)" }]);
  });

  /* =========================================================
   * View 3 — expected vs observed, and run to run spread
   * ======================================================= */
  const s3 = new BlochSphere($("s3"), { scale: 0.31 });
  const v3 = { basis: "Z", S: 100, n0: 0, n1: 0, runs: [], rng: M.mulberry32(2026), timer: null, busy: null };
  const names3 = () => (v3.basis === "Z" ? ["0", "1"] : ["+", "−"]);
  const pred3 = () => (v3.basis === "Z" ? M.probZ0(qvec()) : M.probXplus(qvec()));
  function barPanel(el, title, solid) {
    const W = 250, H = 230, m = { l: 40, r: 10, t: 28, b: 30 };
    const svg = svgBox(el, W, H, title);
    const x = d3.scaleBand().domain([0, 1]).range([m.l, W - m.r]).padding(0.35);
    const y = d3.scaleLinear().domain([0, 1]).range([H - m.b, m.t]);
    svg.append("text").attr("class", "axis-title").attr("x", m.l - 30).attr("y", 15).attr("font-weight", 600).text(title);
    svg.append("g").attr("class", "axis").attr("transform", `translate(${m.l},0)`).call(d3.axisLeft(y).ticks(4).tickFormat(d3.format(".0%")));
    const xa = svg.append("g").attr("class", "axis").attr("transform", `translate(0,${H - m.b})`);
    const bars = svg.append("g"), lbl = svg.append("g");
    function update(vals, nm, sub) {
      xa.call(d3.axisBottom(x).tickFormat((d) => nm[d]));
      const data = vals.map((v, i) => ({ i, v }));
      bars.selectAll("rect").data(data).join("rect").attr("x", (d) => x(d.i)).attr("width", x.bandwidth()).attr("rx", 5)
        .attr("fill", (d) => (solid ? (d.i ? COL.bob : COL.alice) : "none"))
        .attr("stroke", (d) => (solid ? "none" : COL.pred)).attr("stroke-width", 2).attr("stroke-dasharray", solid ? null : "6 4")
        .transition().duration(320).attr("y", (d) => y(d.v)).attr("height", (d) => y(0) - y(d.v));
      lbl.selectAll("text").data(data).join("text").attr("text-anchor", "middle").attr("font-size", 12).attr("fill", COL.text)
        .attr("x", (d) => x(d.i) + x.bandwidth() / 2).transition().duration(320).attr("y", (d) => y(d.v) - 6).text((d) => (sub ? pct(d.v) : ""));
    }
    return { update };
  }
  const expP = barPanel($("v3exp"), "EXPECTED (theory)", false);
  const obsP = barPanel($("v3obs"), "OBSERVED (simulated)", true);
  const strip = (() => {
    const W = 760, H = 120, m = { l: 44, r: 16, t: 22, b: 28 };
    const svg = svgBox($("v3strip"), W, H, "Observed share in each repeated run");
    const x = d3.scaleLinear().domain([0, 1]).range([m.l, W - m.r]);
    svg.append("g").attr("class", "axis").attr("transform", `translate(0,${H - m.b})`).call(d3.axisBottom(x).ticks(10).tickFormat(d3.format(".0%")));
    const title = svg.append("text").attr("class", "axis-title").attr("x", m.l).attr("y", 14);
    const band = svg.append("rect").attr("y", m.t).attr("height", H - m.t - m.b).attr("fill", COL.pred).attr("fill-opacity", 0.1);
    const line = svg.append("line").attr("y1", m.t).attr("y2", H - m.b).attr("stroke", COL.pred).attr("stroke-dasharray", "6 4").attr("stroke-width", 2);
    const dots = svg.append("g");
    function update() {
      const p = pred3(), hw = 1.96 * Math.sqrt((p * (1 - p)) / v3.S), nm = names3()[0];
      title.text(`each dot = one run of ${v3.S} shots: observed share of outcome ${nm} (dashed: expected; band: expected spread for one run)`);
      line.transition().duration(300).attr("x1", x(p)).attr("x2", x(p));
      band.transition().duration(300).attr("x", x(Math.max(0, p - hw))).attr("width", x(Math.min(1, p + hw)) - x(Math.max(0, p - hw)));
      dots.selectAll("circle").data(v3.runs, (d) => d.id).join((en) => en.append("circle").attr("r", 0).attr("cx", (d) => x(d.v)).attr("cy", (d) => d.jy))
        .attr("fill", COL.alice).attr("fill-opacity", 0.8)
        .on("mousemove", (ev, d) => showTip(`run ${d.id + 1}: ${d.k} of ${d.n} shots = ${pct(d.v)}<br><span class="t">expected ${pct(p)}</span>`, ev)).on("mouseleave", hideTip)
        .transition().duration(250).attr("r", 4.5);
    }
    return { update, H, m };
  })();
  function renderV3() {
    const p = pred3(), nm = names3(), n = v3.n0 + v3.n1;
    expP.update([p, 1 - p], nm, true);
    obsP.update(n ? [v3.n0 / n, v3.n1 / n] : [0, 0], nm, n > 0);
    $("v3sOut").textContent = v3.S + " shots";
    strip.update();
  }
  function clear3(msg) { v3.n0 = v3.n1 = 0; v3.runs = []; v3.rng = M.mulberry32(2026); stopRuns(); if (msg) flash3(msg); renderV3(); }
  let ft = null;
  function flash3(t) { const el = $("v3flash"); el.textContent = t; el.classList.add("hot"); clearTimeout(ft); ft = setTimeout(() => el.classList.remove("hot"), 900); }
  function oneRun() {
    const p = pred3(); let k = 0;
    for (let i = 0; i < v3.S; i++) if (v3.rng() < p) k++;
    v3.n0 += k; v3.n1 += v3.S - k;
    const id = v3.runs.length;
    v3.runs.push({ id, k, n: v3.S, v: k / v3.S, jy: strip.m.t + 10 + ((id * 37) % 60) });
  }
  function stopRuns() { clearInterval(v3.timer); v3.timer = null; $("v3play").textContent = "▶ Play runs"; }
  $("v3play").addEventListener("click", () => {
    if (v3.timer) { stopRuns(); return; }
    if (window.QS.reduced) { for (let i = 0; i < 40; i++) oneRun(); renderV3(); flash3("40 runs added"); return; }
    $("v3play").textContent = "⏸ Pause";
    v3.timer = setInterval(() => { if (v3.runs.length >= 60) { stopRuns(); return; } oneRun(); renderV3(); }, 220);
  });
  $("v3m1").addEventListener("click", () => {
    const p = pred3(), out = v3.rng() < p ? 0 : 1;
    if (out === 0) v3.n0++; else v3.n1++;
    const pole = v3.basis === "Z" ? { x: 0, y: 0, z: out ? -1 : 1 } : { x: out ? -1 : 1, y: 0, z: 0 };
    clearTimeout(v3.busy); s3.setVector(pole, true, 260); flash3(`measured ${names3()[out]} → collapsed`);
    v3.busy = setTimeout(() => { s3.setVector(qvec(), true, 420); $("v3flash").textContent = "fresh copy prepared"; }, 750);
    renderV3();
  });
  $("v3s").addEventListener("input", (e) => { v3.S = +e.target.value; clear3("shots changed: runs cleared"); });
  $("v3basis").addEventListener("click", (e) => { const b = e.target.dataset && e.target.dataset.b; if (!b) return; segOn($("v3basis"), e.target); v3.basis = b; clear3(`basis ${b}: cleared`); });
  $("v3reset").addEventListener("click", () => { segOn($("v3basis"), $("v3basis").children[0]); v3.basis = "Z"; v3.S = 100; setRange($("v3s"), 100); clear3("reset"); });
  on("qubit", (opts = {}) => { s3.setVector(qvec(), !!opts.animate, 450); if (v3.n0 + v3.n1 > 0) clear3("qubit changed: cleared"); else renderV3(); });

  /* =========================================================
   * View 4 — gates, and the no cloning copy machine
   * ======================================================= */
  const s4 = new BlochSphere($("s4"), { scale: 0.33 });
  const v4 = { start: "0", circuit: ["H"], pos: 0, playing: false, animating: false, raf: null, vec: { x: 0, y: 0, z: 1 }, copy: {}, copySeed: 11, input: "0" };
  const startVec = () => (v4.start === "0" ? { x: 0, y: 0, z: 1 } : v4.start === "1" ? { x: 0, y: 0, z: -1 } : qvec());
  function restart4() { cancelAnimationFrame(v4.raf); v4.animating = false; v4.pos = 0; v4.vec = startVec(); s4.clearTrail(); s4.setAxis(null); s4.setVector(v4.vec, true, 350); }
  function circuit4() {
    const w = $("v4circuit");
    w.innerHTML = v4.circuit.length ? "" : '<span class="empty">empty: add a gate</span>';
    v4.circuit.forEach((g, i) => {
      const b = document.createElement("button");
      b.className = "g" + (i < v4.pos ? " done" : "") + (v4.animating && i === v4.pos ? " now" : "");
      b.textContent = g; b.title = `${M.GATES[g].label}, click to remove`;
      b.addEventListener("click", () => { if (v4.animating) return; v4.circuit.splice(i, 1); restart4(); render4(); });
      w.appendChild(b);
    });
    const k = namedKey(startVec()); $("v4wire").textContent = k ? NAMES[k] : "ψ (View 2)";
  }
  function render4() {
    circuit4();
    const v = v4.vec, pz = M.probZ0(v), px = M.probXplus(v), k = namedKey(v);
    $("v4play").textContent = v4.playing ? "⏸ Pause" : v4.pos >= v4.circuit.length && v4.circuit.length ? "▶ Replay" : "▶ Play";
    if (!v4.animating) $("v4status").textContent = k ? `state: ${NAMES[k]}` : `state: (${fmt(v.x)}, ${fmt(v.y)}, ${fmt(v.z)})`;
    const coin = (q) => (Math.abs(q - 0.5) < 0.01 ? " · coin flip" : Math.abs(q - 0.5) > 0.49 ? " · certain" : "");
    $("v4read").innerHTML =
      stat("read in Z (0 / 1)", `${pct(pz)} / ${pct(1 - pz)}`, "expected" + coin(pz), [{ v: pz, c: COL.alice }, { v: 1 - pz, c: COL.bob }]) +
      stat("read in X (+ / −)", `${pct(px)} / ${pct(1 - px)}`, "expected" + coin(px), [{ v: px, c: COL.alice }, { v: 1 - px, c: COL.bob }]);
  }
  function animGate() {
    if (v4.pos >= v4.circuit.length) { v4.playing = false; render4(); return; }
    const g = v4.circuit[v4.pos], ax = M.GATES[g].axis, from = v4.vec, t0 = performance.now(), dur = window.QS.reduced ? 1 : 1150;
    v4.animating = true; s4.setAxis(ax); $("v4status").textContent = `applying ${g}: half turn about the dashed axis`; circuit4();
    const tick = (now) => {
      const k = Math.min(1, (now - t0) / dur), v = M.rotate(from, ax, PI * easeIO(k));
      v4.vec = v; s4.setVector(v); s4.addTrail(v);
      if (k < 1) { v4.raf = requestAnimationFrame(tick); return; }
      v4.vec = M.applyGate(from, g); v4.pos++; v4.animating = false;
      setTimeout(() => { if (!v4.animating) s4.setAxis(null); }, 350);
      render4();
      if (v4.playing) setTimeout(() => { if (v4.playing) animGate(); }, 380);
    };
    v4.raf = requestAnimationFrame(tick);
  }
  $("v4play").addEventListener("click", () => {
    if (v4.playing) { v4.playing = false; render4(); return; }
    if (!v4.circuit.length) return;
    if (v4.pos >= v4.circuit.length) restart4();
    v4.playing = true; render4(); if (!v4.animating) animGate();
  });
  $("v4step").addEventListener("click", () => { v4.playing = false; if (v4.animating) return; if (v4.pos >= v4.circuit.length) { restart4(); render4(); return; } animGate(); });
  $("v4reset").addEventListener("click", () => { v4.playing = false; v4.start = "0"; v4.circuit = ["H"]; segOn($("v4start"), $("v4start").children[0]); restart4(); render4(); s4.resetView(); v4.copy = {}; copyChart.update(); });
  document.querySelectorAll("#v4 .gate").forEach((b) => b.addEventListener("click", () => { if (v4.circuit.length < 8) { v4.circuit.push(b.dataset.g); render4(); } }));
  $("v4start").addEventListener("click", (e) => { const s = e.target.dataset && e.target.dataset.s; if (!s) return; segOn($("v4start"), e.target); v4.start = s; v4.playing = false; restart4(); render4(); });
  on("qubit", () => { if (v4.start === "v2" && !v4.animating && v4.pos === 0) { v4.vec = qvec(); s4.setVector(v4.vec); render4(); } });

  const copyChart = (() => {
    const W = 420, H = 200, m = { l: 40, r: 10, t: 38, b: 30 };
    const svg = svgBox($("v4copy"), W, H, "Copy machine success rate by input state");
    const keys = ["0", "1", "+", "-"];
    const x = d3.scaleBand().domain(keys).range([m.l, W - m.r]).padding(0.35);
    const y = d3.scaleLinear().domain([0, 1]).range([H - m.b, m.t]);
    svg.append("text").attr("class", "axis-title").attr("x", m.l - 30).attr("y", 14).text("copy correct (dashed: expected · solid: observed in 200 tries)");
    svg.append("g").attr("class", "axis").attr("transform", `translate(${m.l},0)`).call(d3.axisLeft(y).ticks(4).tickFormat(d3.format(".0%")));
    svg.append("g").attr("class", "axis").attr("transform", `translate(0,${H - m.b})`).call(d3.axisBottom(x).tickFormat((k) => "input " + NAMES[k]));
    svg.append("g").selectAll("rect").data(keys).join("rect").attr("x", (k) => x(k)).attr("width", x.bandwidth())
      .attr("y", (k) => y(M.copySuccessProb(k))).attr("height", (k) => y(0) - y(M.copySuccessProb(k)))
      .attr("fill", "none").attr("stroke", COL.pred).attr("stroke-dasharray", "6 4").attr("stroke-width", 2);
    const obs = svg.append("g"), lbl = svg.append("g");
    function update() {
      const data = keys.filter((k) => v4.copy[k]).map((k) => ({ k, v: v4.copy[k].ok / v4.copy[k].n, ...v4.copy[k] }));
      obs.selectAll("rect").data(data, (d) => d.k).join((en) => en.append("rect").attr("x", (d) => x(d.k) + 6).attr("width", x.bandwidth() - 12).attr("y", y(0)).attr("height", 0))
        .attr("rx", 3).attr("fill", (d) => (d.k === "0" || d.k === "1" ? COL.bob : COL.eve))
        .on("mousemove", (ev, d) => showTip(`input ${NAMES[d.k]}: ${d.ok} of ${d.n} copies correct (${pct(d.v)})<br><span class="t">expected ${pct(M.copySuccessProb(d.k))}</span>`, ev)).on("mouseleave", hideTip)
        .transition().duration(400).attr("y", (d) => y(d.v)).attr("height", (d) => y(0) - y(d.v));
      lbl.selectAll("text").data(data, (d) => d.k).join("text").attr("text-anchor", "middle").attr("font-size", 12).attr("fill", COL.text)
        .attr("x", (d) => x(d.k) + x.bandwidth() / 2).attr("y", (d) => y(d.v) - 6).text((d) => pct(d.v, 0));
    }
    return { update };
  })();
  $("v4input").addEventListener("click", (e) => { const i = e.target.dataset && e.target.dataset.i; if (!i) return; segOn($("v4input"), e.target); v4.input = i; });
  $("v4copyBtn").addEventListener("click", () => {
    const ok = M.copyTrials(v4.input, 200, v4.copySeed++);
    v4.copy[v4.input] = { ok, n: 200 }; copyChart.update();
  });

  /* ---------- initial ---------- */
  setQubit(PI / 4, 0);
  restart4(); render4();
  window.QS.qvec = qvec;
})();
