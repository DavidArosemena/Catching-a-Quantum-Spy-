/* views-mechanism.js — View 5 (BB84 steps), View 6 (Eve vs noise), View 7 (real channel) */
(function () {
  "use strict";
  const { M, $, COL, pct, fmt, setRange, showTip, hideTip, stat, svgBox, segOn, state, on, set, explain, whenVisible } = window.QS;
  const PI = Math.PI;
  const BASIS = ["Z", "X"];
  const ANG = [[90, 0], [45, 135]];
  function polSVG(bit, basis, color) {
    const a = (ANG[basis][bit] * PI) / 180, r = 7, dx = Math.cos(a) * r, dy = -Math.sin(a) * r;
    return `<svg class="pol" viewBox="0 0 18 18" aria-hidden="true"><circle cx="9" cy="9" r="8" fill="none" stroke="${color}" stroke-opacity=".35"/><line x1="${9 - dx}" y1="${9 - dy}" x2="${9 + dx}" y2="${9 + dy}" stroke="${color}" stroke-width="2.2" stroke-linecap="round"/></svg>`;
  }
  const sName = (bit, basis) => M.STATE_NAMES[basis][bit];

  /* ---------- a small canvas helper for particle lanes ---------- */
  function Canvas(el, h) {
    const ctx = el.getContext("2d"), o = { el, ctx, w: 0, h };
    function size() {
      const w = el.parentElement.clientWidth, dpr = Math.min(devicePixelRatio || 1, 2);
      el.width = w * dpr; el.height = h * dpr; el.style.width = w + "px"; el.style.height = h + "px";
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0); o.w = w;
    }
    size(); new ResizeObserver(size).observe(el.parentElement);
    return o;
  }
  function node(ctx, x, y, label, color) {
    ctx.beginPath(); ctx.arc(x, y, 20, 0, 2 * PI); ctx.fillStyle = color + "26"; ctx.fill(); ctx.lineWidth = 1.5; ctx.strokeStyle = color; ctx.stroke();
    ctx.fillStyle = color; ctx.font = "600 12px 'IBM Plex Sans', sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText(label, x, y);
  }

  /* =========================================================
   * View 5 — BB84 step by step
   * ======================================================= */
  const v5 = { seed: 42, stage: 0, sel: null, sim: null, playing: false, anim: null, sent: 0, check: [] };
  const s5 = new BlochSphere($("s5"), { compact: true, scale: 0.3, color: COL.alice });
  function sim5() {
    v5.sim = M.simulateBB84({ N: 16, f: 0, p: 0, seed: v5.seed });
    const kept = v5.sim.rows.filter((r) => r.sifted), r = M.mulberry32(v5.seed + 1);
    const pick = kept.map((x) => ({ x, k: r() })).sort((a, b) => a.k - b.k).slice(0, Math.min(4, kept.length)).map((o) => o.x.idx);
    v5.check = new Set(pick);
  }
  const lane5 = (() => {
    const W = 760, H = 96, y = 46;
    const svg = svgBox($("v5lane"), W, H, "Photons travelling from Alice to Bob");
    svg.append("line").attr("x1", 70).attr("x2", 690).attr("y1", y).attr("y2", y).attr("stroke", COL.faint).attr("stroke-dasharray", "2 6").attr("stroke-width", 2);
    [{ x: 70, n: "Alice", c: COL.alice }, { x: 690, n: "Bob", c: COL.bob }].forEach((n) => {
      svg.append("circle").attr("cx", n.x).attr("cy", y).attr("r", 24).attr("fill", n.c).attr("fill-opacity", 0.14).attr("stroke", n.c);
      svg.append("text").attr("x", n.x).attr("y", y + 4).attr("text-anchor", "middle").attr("fill", n.c).attr("font-weight", 600).attr("font-size", 13).text(n.n);
    });
    const cap = svg.append("text").attr("x", W / 2).attr("y", 86).attr("text-anchor", "middle").attr("fill", COL.muted).attr("font-size", 12);
    const ph = svg.append("g");
    return { svg, ph, cap, y };
  })();
  function stepperUI() {
    document.querySelectorAll("#v5steps li").forEach((li) => { const k = +li.dataset.k; li.classList.toggle("done", k < v5.stage); li.classList.toggle("now", k === v5.stage); });
    $("v5stage").textContent = `step ${v5.stage} of 6`;
    $("v5next").disabled = v5.stage >= 6 || !!v5.anim;
    const caps = ["press Next step to begin", "Alice prepared 16 random bits in random bases", "photons crossing the channel", "Bob measured each photon in his own random basis",
      "bases compared in public (bits stay secret)", "mismatched bases discarded", "a few kept bits revealed to estimate the error rate"];
    lane5.cap.text(caps[v5.stage]);
  }
  function animateSend() {
    if (window.QS.reduced) { v5.sent = 16; render5(); return; }
    const t0 = performance.now(), per = 160, rows = v5.sim.rows;
    const tick = (now) => {
      const el = now - t0;
      const pts = rows.map((r, i) => ({ r, k: Math.max(0, Math.min(1, (el - i * per) / 900)) })).filter((p) => p.k > 0 && p.k < 1);
      lane5.ph.selectAll("g").data(pts, (d) => d.r.idx).join((en) => { const g = en.append("g"); g.append("circle").attr("r", 9).attr("fill", "#090d1c").attr("stroke", COL.alice); g.append("line").attr("stroke", COL.alice).attr("stroke-width", 2.5).attr("stroke-linecap", "round"); return g; })
        .attr("transform", (d) => `translate(${70 + 620 * d.k},${lane5.y})`)
        .each(function (d) { const a = (ANG[d.r.aBasis][d.r.aBit] * PI) / 180; d3.select(this).select("line").attr("x1", -Math.cos(a) * 7).attr("y1", Math.sin(a) * 7).attr("x2", Math.cos(a) * 7).attr("y2", -Math.sin(a) * 7); });
      v5.sent = Math.min(16, Math.floor(el / per));
      if (el < 16 * per + 900) { v5.anim = requestAnimationFrame(tick); }
      else { v5.anim = null; v5.sent = 16; lane5.ph.selectAll("g").remove(); render5(); if (v5.playing) setTimeout(next5, 600); }
    };
    v5.anim = requestAnimationFrame(tick);
  }
  function next5() {
    if (v5.stage >= 6) { v5.playing = false; $("v5play").textContent = "▶ Play all"; stepperUI(); return; }
    v5.stage++;
    if (v5.stage === 2) { v5.sent = 0; render5(); animateSend(); return; }
    render5();
    if (v5.playing) setTimeout(next5, window.QS.reduced ? 300 : 1100);
  }
  function render5() {
    stepperUI();
    const st = v5.stage, rows = v5.sim.rows;
    if (st === 0) { $("v5table").innerHTML = `<tbody><tr><td class="no" style="padding:18px">Press Next step to begin.</td></tr></tbody>`; $("v5key").innerHTML = ""; return; }
    const cols = [["#"], ["Alice bit"], ["Alice basis"], ["photon"]];
    if (st >= 3) cols.push(["Bob basis"], ["Bob bit"]);
    if (st >= 4) cols.push(["same basis?"]);
    if (st >= 6) cols.push(["check"]);
    const head = `<thead><tr>${cols.map((c) => `<th>${c[0]}</th>`).join("")}</tr></thead>`;
    const body = rows.map((r) => {
      const sent = st > 2 || (st === 2 && r.idx < v5.sent);
      const disc = st >= 5 && !r.sifted, chk = st >= 6 && v5.check.has(r.idx);
      const cls = [disc ? "disc" : "", chk ? "chk" : "", r.idx === v5.sel ? "sel" : ""].join(" ");
      let tds = `<td>${r.idx + 1}</td><td class="A">${r.aBit}</td><td class="A">${BASIS[r.aBasis]}</td><td>${sent ? polSVG(r.aBit, r.aBasis, COL.alice) : '<span class="no">…</span>'}</td>`;
      if (st >= 3) tds += `<td class="B">${BASIS[r.bBasis]}</td><td class="B">${r.bBit}</td>`;
      if (st >= 4) tds += `<td>${r.sifted ? '<span class="yes">yes</span>' : '<span class="no">no' + (st >= 5 ? ", discarded" : "") + "</span>"}</td>`;
      if (st >= 6) tds += `<td>${chk ? (r.error ? "ERROR" : '<span class="yes">match ✓</span>') : ""}</td>`;
      return `<tr class="${cls}" data-i="${r.idx}" tabindex="0">${tds}</tr>`;
    }).join("");
    $("v5table").innerHTML = head + "<tbody>" + body + "</tbody>";
    const kept = rows.filter((r) => r.sifted);
    if (st >= 5) {
      const bits = (w) => kept.map((r) => `<span class="${st >= 6 && v5.check.has(r.idx) ? "chk" : ""}">${w === "a" ? r.aBit : r.bBit}</span>`).join("");
      const m = v5.check.size, err = kept.filter((r) => v5.check.has(r.idx) && r.error).length;
      $("v5key").innerHTML = `<span class="k">Alice key</span><div class="bits a">${bits("a")}</div><span class="k">Bob key</span><div class="bits b">${bits("b")}</div>` +
        `<div class="sum"><span>sent <b>16</b></span><span>kept <b>${kept.length}</b></span>` +
        (st >= 6 ? `<span>checked <b>${m}</b> (outlined)</span><span>errors <b>${err}</b></span><span>secret key left <b>${kept.length - m} bits</b></span>` : "") + `</div>` +
        (st >= 6 ? `<div class="sum note">With only ${m} check bits, 0 errors is weak evidence. Views 8 and 9 show how many bits it takes to be confident.</div>` : "");
    } else $("v5key").innerHTML = "";
  }
  function detail5() {
    const r = v5.sim.rows[v5.sel]; if (!r) return;
    s5.setVector(M.encodedState(r.aBit, r.aBasis), true);
    s5.setAxis(v5.stage >= 3 ? (r.bBasis === 0 ? { x: 0, y: 0, z: 1 } : { x: 1, y: 0, z: 0 }) : null);
    let t = `<b>Photon #${r.idx + 1}:</b> Alice encoded bit ${r.aBit} in basis ${BASIS[r.aBasis]} as ${sName(r.aBit, r.aBasis)}. `;
    if (v5.stage >= 3) t += r.sifted ? `Bob measured along the same <span class="c-pred">${BASIS[r.bBasis]} axis</span>, so his result is certain: ${r.bBit}.` : `Bob measured along the <span class="c-pred">${BASIS[r.bBasis]} axis</span>, a different basis, so his result was a coin flip (${r.bBit}).`;
    $("v5detailText").innerHTML = t;
  }
  $("v5table").addEventListener("click", (e) => { const tr = e.target.closest("tr[data-i]"); if (!tr) return; v5.sel = +tr.dataset.i; render5(); detail5(); });
  $("v5table").addEventListener("keydown", (e) => { if (e.key === "Enter") { const tr = e.target.closest("tr[data-i]"); if (tr) { v5.sel = +tr.dataset.i; render5(); detail5(); } } });
  $("v5next").addEventListener("click", () => { v5.playing = false; next5(); });
  $("v5play").addEventListener("click", () => {
    if (v5.playing) { v5.playing = false; $("v5play").textContent = "▶ Play all"; return; }
    if (v5.stage >= 6) reset5(false);
    v5.playing = true; $("v5play").textContent = "⏸ Pause"; if (!v5.anim) next5();
  });
  function reset5(newSeed) {
    cancelAnimationFrame(v5.anim); v5.anim = null; v5.playing = false; $("v5play").textContent = "▶ Play all";
    if (newSeed) v5.seed = 1 + Math.floor(Math.random() * 99999);
    v5.stage = 0; v5.sel = null; lane5.ph.selectAll("g").remove(); sim5(); render5();
    $("v5detailText").textContent = "Click a row to see that photon on the sphere."; s5.setAxis(null); s5.setVector({ x: 0, y: 0, z: 1 });
  }
  $("v5reset").addEventListener("click", () => reset5(false));
  $("v5seed").addEventListener("click", () => reset5(true));
  sim5(); render5();

  /* =========================================================
   * View 6 — Eve or noise: errors tagged by cause
   * ======================================================= */
  const v6 = { N: 4000, seed: 606, eve: null, noise: null, filter: "all", paused: false };
  const lane6 = Canvas($("v6lane"), 120);
  const parts6 = []; let last6 = 0, run6 = false, rng6 = M.mulberry32(77);
  function spawn6() { parts6.push({ x: 0, eve: rng6() < state.f, eveWrong: rng6() < 0.5, flip: rng6() < state.p, basis: rng6() < 0.5 ? 1 : 0, bit: rng6() < 0.5 ? 1 : 0, mark: null }); }
  function draw6(dt) {
    const { ctx, w, h } = lane6, y = h / 2 - 6, xA = 46, xE = w / 2, xB = w - 46;
    ctx.clearRect(0, 0, w, h);
    ctx.strokeStyle = COL.faint; ctx.setLineDash([2, 6]); ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(xA, y); ctx.lineTo(xB, y); ctx.stroke(); ctx.setLineDash([]);
    node(ctx, xA, y, "A", COL.alice); node(ctx, xE, y, "E", COL.eve); node(ctx, xB, y, "B", COL.bob);
    const speed = 0.22;
    for (const p of parts6) {
      p.x += dt * speed / Math.max(1, w - 92);
      const px = xA + (xB - xA) * p.x;
      const afterEve = px > xE, red = p.eve && afterEve;
      ctx.beginPath(); ctx.arc(px, y, 6, 0, 2 * PI); ctx.fillStyle = red ? COL.eve : COL.alice; ctx.fill();
      if (p.eve && Math.abs(px - xE) < 30 && v6.filter !== "noise") { ctx.beginPath(); ctx.arc(xE, y, 26, 0, 2 * PI); ctx.strokeStyle = COL.eve; ctx.lineWidth = 2; ctx.stroke(); }
      if (p.flip && px > xB - 120 && px < xB - 30 && v6.filter !== "eve") {
        ctx.strokeStyle = COL.noise; ctx.lineWidth = 2.4; ctx.beginPath();
        ctx.moveTo(px - 7, y - 20); ctx.lineTo(px + 7, y - 6); ctx.moveTo(px + 7, y - 20); ctx.lineTo(px - 7, y - 6); ctx.stroke();
      }
    }
    for (let i = parts6.length - 1; i >= 0; i--) if (parts6[i].x > 1) parts6.splice(i, 1);
    ctx.fillStyle = COL.muted; ctx.font = "11px 'IBM Plex Mono', monospace"; ctx.textAlign = "left";
    ctx.fillText(`Eve intercepts ${Math.round(state.f * 100)}% · noise flips ${(state.p * 100).toFixed(1)}%`, 10, h - 8);
  }
  function loop6(t) {
    if (!run6) return;
    const dt = Math.min(50, t - (loop6.t || t)); loop6.t = t;
    if (!v6.paused) { last6 += dt; if (last6 > 140) { last6 = 0; spawn6(); } }
    draw6(v6.paused ? 0 : dt);
    requestAnimationFrame(loop6);
  }
  function staticFrame6() { parts6.length = 0; for (let i = 0; i < 12; i++) { spawn6(); parts6[i].x = (i + 0.5) / 12; } draw6(0); }
  whenVisible($("v6laneWrap"), (vis) => {
    if (vis && !run6 && !window.QS.reduced) { run6 = true; loop6.t = undefined; requestAnimationFrame(loop6); }
    else if (!vis) run6 = false;
    if (vis && window.QS.reduced) staticFrame6();
  });
  on("motion", (r) => { if (r) { run6 = false; staticFrame6(); } else if (!run6) { run6 = true; loop6.t = undefined; requestAnimationFrame(loop6); } });

  const bars6 = (() => {
    const W = 760, H = 230, m = { l: 140, r: 90, t: 30, b: 34 };
    const svg = svgBox($("v6bars"), W, H, "Error rate split by cause");
    const x = d3.scaleLinear().domain([0, 0.3]).range([m.l, W - m.r]);
    const y = d3.scaleBand().domain(["eve", "noise"]).range([m.t, H - m.b]).padding(0.35);
    svg.append("text").attr("class", "axis-title").attr("x", m.l).attr("y", 16).text("QBER = errors ÷ sifted bits, split by cause (fixed axis 0 to 30%)");
    svg.append("g").attr("class", "grid").attr("transform", `translate(0,${H - m.b})`).call(d3.axisBottom(x).ticks(6).tickSize(-(H - m.t - m.b)).tickFormat(""));
    svg.append("g").attr("class", "axis").attr("transform", `translate(0,${H - m.b})`).call(d3.axisBottom(x).ticks(6).tickFormat(d3.format(".0%")));
    const lab = svg.append("g");
    const segs = svg.append("g"), th = svg.append("g"), tot = svg.append("g");
    function update() {
      const rows = [
        { k: "eve", label: `with Eve (f = ${Math.round(state.f * 100)}%)`, s: v6.eve, theory: M.theoryQBER(state.f, state.p) },
        { k: "noise", label: "noise only (f = 0)", s: v6.noise, theory: M.theoryQBER(0, state.p) },
      ];
      lab.selectAll("text").data(rows).join("text").attr("x", m.l - 10).attr("y", (d) => y(d.k) + y.bandwidth() / 2 + 4).attr("text-anchor", "end").attr("fill", COL.text).attr("font-size", 13).text((d) => d.label);
      const sd = rows.flatMap((d) => {
        const e = d.s.errEve / d.s.sifted, n = d.s.errNoise / d.s.sifted;
        return [{ id: d.k + "e", row: d.k, x0: 0, x1: e, c: COL.eve, n: d.s.errEve, cause: "Eve", S: d.s.sifted }, { id: d.k + "n", row: d.k, x0: e, x1: e + n, c: COL.noise, n: d.s.errNoise, cause: "noise", S: d.s.sifted }];
      });
      segs.selectAll("rect").data(sd, (d) => d.id).join("rect").attr("y", (d) => y(d.row)).attr("height", y.bandwidth()).attr("fill", (d) => d.c).attr("rx", 3)
        .on("mousemove", (ev, d) => showTip(`<b>${d.cause}</b>: ${d.n} errors of ${d.S} sifted bits = ${pct(d.n / d.S, 2)}`, ev)).on("mouseleave", hideTip)
        .transition().duration(380).attr("x", (d) => x(d.x0)).attr("width", (d) => Math.max(0, x(d.x1) - x(d.x0)));
      th.selectAll("line").data(rows, (d) => d.k).join("line").attr("stroke", COL.text).attr("stroke-width", 2).attr("stroke-dasharray", "4 3")
        .attr("y1", (d) => y(d.k) - 5).attr("y2", (d) => y(d.k) + y.bandwidth() + 5).transition().duration(380).attr("x1", (d) => x(d.theory)).attr("x2", (d) => x(d.theory));
      tot.selectAll("text").data(rows, (d) => d.k).join("text").attr("fill", COL.text).attr("font-size", 12).attr("font-family", "IBM Plex Mono, monospace")
        .attr("y", (d) => y(d.k) + y.bandwidth() / 2 + 4).transition().duration(380).attr("x", (d) => x(Math.max(d.s.qber, d.theory)) + 8).text((d) => `${pct(d.s.qber, 2)} (theory ${pct(d.theory, 2)})`);
    }
    return { update };
  })();
  function render6(src) {
    if (src !== "v6") { setRange($("v6f"), Math.round(state.f * 100)); setRange($("v6p"), state.p * 100); }
    $("v6fOut").textContent = Math.round(state.f * 100) + "%"; $("v6pOut").textContent = (state.p * 100).toFixed(1) + "%";
    v6.eve = M.simulateBB84({ N: v6.N, f: state.f, p: state.p, seed: v6.seed });
    v6.noise = M.simulateBB84({ N: v6.N, f: 0, p: state.p, seed: v6.seed });
    bars6.update();
    const s = v6.eve, q = s.qber, th = M.theoryQBER(state.f, state.p), qn = v6.noise.qber;
    const t = `Of ${s.sifted} sifted bits, ${s.errEve} errors came from Eve and ${s.errNoise} from noise, a QBER of ${pct(q, 2)} (theory ${pct(th, 2)}). Noise alone gives ${pct(qn, 2)}. Alice and Bob only see the total, so both kinds of error look the same to them.`;
    explain($("v6explain"), t, [
      { name: "QBER", value: q, expected: (s.errEve + s.errNoise) / s.sifted, shown: pct(q, 2) },
      { name: "theory", value: th, expected: state.f / 4 + state.p - 2 * (state.f / 4) * state.p, shown: pct(th, 2) },
      { name: "noise only", value: qn, expected: v6.noise.errors / v6.noise.sifted, shown: pct(qn, 2) },
    ]);
    renderSample();
    if (window.QS.reduced) staticFrame6();
  }
  $("v6f").addEventListener("input", (e) => set({ f: +e.target.value / 100, selRun: null }, "v6"));
  $("v6p").addEventListener("input", (e) => set({ p: +e.target.value / 100, selRun: null }, "v6"));
  $("v6filter").addEventListener("click", (e) => { const k = e.target.dataset && e.target.dataset.k; if (!k) return; segOn($("v6filter"), e.target); v6.filter = k; if (window.QS.reduced) draw6(0); });
  $("v6pause").addEventListener("click", () => { v6.paused = !v6.paused; $("v6pause").textContent = v6.paused ? "▶ Resume" : "⏸ Pause"; });
  $("v6reset").addEventListener("click", () => { v6.paused = false; $("v6pause").textContent = "⏸ Pause"; v6.filter = "all"; segOn($("v6filter"), $("v6filter").children[0]); set({ f: 0.5, p: 0.03, selRun: null }, "reset"); });
  on("f", render6); on("p", render6);

  /* sample records for the model section */
  function renderSample() {
    const rows = v6.eve.rows.slice(0, 12), B = (b) => (b === null ? '<span class="no">NULL</span>' : BASIS[b]);
    $("sampleTable").innerHTML = `<thead><tr><th>run_seed</th><th>idx</th><th>alice_bit</th><th>alice_basis</th><th>eve_on</th><th>eve_basis</th><th>eve_bit</th><th>bob_basis</th><th>bob_bit</th><th>noise_flip</th><th>sifted</th><th>error</th><th>cause</th></tr></thead><tbody>` +
      rows.map((r) => `<tr><td>${v6.seed}</td><td>${r.idx}</td><td>${r.aBit}</td><td>${BASIS[r.aBasis]}</td><td>${+r.eveOn}</td><td>${B(r.eBasis)}</td><td>${r.eBit === null ? '<span class="no">NULL</span>' : r.eBit}</td><td>${BASIS[r.bBasis]}</td><td>${r.bBit}</td><td>${+r.flip}</td><td>${+r.sifted}</td><td>${+r.error}</td><td class="${r.cause === "eve" ? "E" : r.cause === "noise" ? "N" : ""}">${r.cause}</td></tr>`).join("") + "</tbody>";
  }
  $("dlcsv").addEventListener("click", () => {
    const blob = new Blob([M.toCSV(v6.eve, { seed: v6.seed })], { type: "text/csv" });
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob);
    a.download = `qubit_events_seed${v6.seed}_f${Math.round(state.f * 100)}_p${(state.p * 100).toFixed(1)}.csv`; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  });
  $("cpcsv").addEventListener("click", async () => {
    try { await navigator.clipboard.writeText(M.toCSV(v6.eve, { seed: v6.seed })); $("csvMsg").textContent = `copied ${v6.N} rows`; }
    catch (e) { $("csvMsg").textContent = "copy blocked here; use Download instead"; }
  });

  /* =========================================================
   * View 7 — the real channel
   * ======================================================= */
  const CD = window.QData.channelDefaults;
  const v7 = { L: 50, alpha: CD.alpha, Y0: CD.Y0, ed: CD.ed, etaDet: CD.etaDet };
  const params7 = () => ({ L: v7.L, alpha: v7.alpha, Y0: v7.Y0, ed: v7.ed, etaDet: v7.etaDet });
  const lane7 = Canvas($("v7lane"), 110);
  const parts7 = [], sparks7 = []; let run7 = false, last7 = 0, rng7 = M.mulberry32(707);
  function spawn7() {
    const mu = (v7.alpha * Math.log(10)) / 10;       // per km
    const lossKm = -Math.log(1 - rng7()) / mu;          // where this photon is absorbed
    parts7.push({ x: 0, lossAt: lossKm < v7.L ? lossKm / Math.max(1, v7.L) : 2, det: rng7() < v7.etaDet, fade: 1 });
  }
  function draw7(dt) {
    const { ctx, w, h } = lane7, y = 46, xA = 46, xB = w - 46;
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = "rgba(148,163,216,0.10)"; ctx.fillRect(xA, y - 10, xB - xA, 20);
    ctx.strokeStyle = "rgba(148,163,216,0.35)"; ctx.strokeRect(xA, y - 10, xB - xA, 20);
    node(ctx, xA, y, "A", COL.alice); node(ctx, xB, y, "B", COL.bob);
    for (const p of parts7) {
      if (p.x < p.lossAt) p.x += dt * 0.00032; else p.fade -= dt * 0.004;
      const px = xA + (xB - xA) * Math.min(p.x, 1);
      ctx.globalAlpha = Math.max(0, p.fade); ctx.beginPath(); ctx.arc(px, y, 4.5, 0, 2 * PI); ctx.fillStyle = COL.alice; ctx.fill(); ctx.globalAlpha = 1;
      if (p.x >= 1 && !p.done) { p.done = true; p.fade = 0; if (p.det) sparks7.push({ c: COL.bob, t: 1 }); }
    }
    if (rng7() < Math.min(0.5, (dt / 1000) * 1.2 * Math.min(1, v7.Y0 / 1.7e-6))) sparks7.push({ c: COL.faint, t: 1, dark: true });
    for (const s of sparks7) { ctx.globalAlpha = Math.max(0, s.t); ctx.beginPath(); ctx.arc(xB, y, 26 + (1 - s.t) * 10, 0, 2 * PI); ctx.strokeStyle = s.c; ctx.lineWidth = 2; ctx.stroke(); ctx.globalAlpha = 1; s.t -= dt * 0.002; }
    for (let i = sparks7.length - 1; i >= 0; i--) if (sparks7[i].t <= 0) sparks7.splice(i, 1);
    for (let i = parts7.length - 1; i >= 0; i--) if (parts7[i].fade <= 0) parts7.splice(i, 1);
    const c = M.channel(params7());
    ctx.fillStyle = COL.muted; ctx.font = "11px 'IBM Plex Mono', monospace"; ctx.textAlign = "left";
    ctx.fillText(`${v7.L} km · ${pct(Math.pow(10, (-v7.alpha * v7.L) / 10), 2)} survive the fiber · per million pulses: ${Math.round(c.eta * 1e6).toLocaleString()} real clicks, ${(v7.Y0 * 1e6).toFixed(1)} dark`, 10, h - 10);
  }
  function loop7(t) {
    if (!run7) return;
    const dt = Math.min(50, t - (loop7.t || t)); loop7.t = t;
    last7 += dt; if (last7 > 90) { last7 = 0; spawn7(); }
    draw7(dt); requestAnimationFrame(loop7);
  }
  whenVisible($("v7laneWrap"), (vis) => {
    if (vis && !run7 && !window.QS.reduced) { run7 = true; loop7.t = undefined; requestAnimationFrame(loop7); }
    else if (!vis) run7 = false;
    if (vis && window.QS.reduced) draw7(0);
  });
  on("motion", (r) => { if (r) { run7 = false; parts7.length = 0; draw7(0); } else if (!run7) { run7 = true; loop7.t = undefined; requestAnimationFrame(loop7); } });

  const model7 = (() => {
    const W = 400, H = 260, m = { l: 52, r: 46, t: 28, b: 40 };
    const svg = svgBox($("v7model"), W, H, "Model: key rate and QBER versus distance");
    const x = d3.scaleLinear().domain([0, 250]).range([m.l, W - m.r]);
    const y = d3.scaleLog().domain([1e-8, 1e-1]).range([H - m.b, m.t]).clamp(true);
    const y2 = d3.scaleLinear().domain([0, 0.5]).range([H - m.b, m.t]);
    svg.append("text").attr("class", "axis-title").attr("x", m.l - 40).attr("y", 15).attr("font-weight", 600).text("SIMULATION: key rate (bits per pulse, log) and QBER");
    svg.append("g").attr("class", "axis").attr("transform", `translate(0,${H - m.b})`).call(d3.axisBottom(x).ticks(5));
    svg.append("text").attr("class", "axis-title").attr("x", W - m.r).attr("y", H - 8).attr("text-anchor", "end").text("distance L (km)");
    svg.append("g").attr("class", "axis").attr("transform", `translate(${m.l},0)`).call(d3.axisLeft(y).ticks(4, "~e"));
    svg.append("g").attr("class", "axis qaxis").attr("transform", `translate(${W - m.r},0)`).call(d3.axisRight(y2).ticks(5).tickFormat(d3.format(".0%")));
    svg.append("line").attr("x1", m.l).attr("x2", W - m.r).attr("y1", y2(0.11)).attr("y2", y2(0.11)).attr("stroke", COL.eve).attr("stroke-dasharray", "5 4").attr("stroke-opacity", 0.7);
    svg.append("text").attr("x", W - m.r - 4).attr("y", y2(0.11) - 4).attr("text-anchor", "end").attr("fill", COL.eve).attr("font-size", 10).text("11% QBER");
    const rateP = svg.append("path").attr("fill", "none").attr("stroke", COL.accent).attr("stroke-width", 2.4).attr("stroke-dasharray", "7 4");
    const qP = svg.append("path").attr("fill", "none").attr("stroke", COL.noise).attr("stroke-width", 2);
    const cut = svg.append("line").attr("y1", m.t).attr("y2", H - m.b).attr("stroke", COL.faint).attr("stroke-dasharray", "2 4");
    const cutT = svg.append("text").attr("y", H - m.b - 8).attr("fill", COL.muted).attr("font-size", 10);
    const mk = svg.append("circle").attr("r", 6).attr("fill", COL.accent).attr("stroke", "#090d1c").attr("stroke-width", 2);
    const leg = svg.append("g").attr("transform", `translate(${m.l + 8},${m.t + 14})`);
    leg.append("text").attr("fill", COL.accent).attr("font-size", 11).text("– – key rate (left)");
    leg.append("text").attr("y", 14).attr("fill", COL.noise).attr("font-size", 11).text("—— QBER (right)");
    function update() {
      const Ls = d3.range(0, 251, 1), pts = Ls.map((L) => ({ L, c: M.channel({ ...params7(), L }) }));
      rateP.attr("d", d3.line().defined((d) => d.c.rate > 0).x((d) => x(d.L)).y((d) => y(d.c.rate))(pts));
      qP.attr("d", d3.line().x((d) => x(d.L)).y((d) => y2(Math.min(0.5, d.c.E)))(pts));
      const Lmax = M.maxDistance(params7());
      cut.attr("x1", x(Math.min(250, Lmax))).attr("x2", x(Math.min(250, Lmax)));
      cutT.attr("x", x(Math.min(250, Lmax)) - 4).attr("text-anchor", "end").text(Lmax <= 250 ? `no secure key past ${Lmax} km` : "");
      const c = M.channel(params7());
      mk.transition().duration(200).attr("cx", x(v7.L)).attr("cy", c.rate > 0 ? y(c.rate) : y2(Math.min(0.5, c.E))).attr("fill", c.rate > 0 ? COL.accent : COL.eve);
      return { c, Lmax };
    }
    return { update };
  })();
  (function obs7() {
    const W = 400, H = 260, m = { l: 52, r: 16, t: 28, b: 40 }, E = window.QData.experiments;
    const svg = svgBox($("v7obs"), W, H, "Published fiber QKD experiments: key rate versus distance");
    const x = d3.scaleLinear().domain([0, 900]).range([m.l, W - m.r]);
    const y = d3.scaleLog().domain([1e-3, 1e9]).range([H - m.b, m.t]);
    svg.append("text").attr("class", "axis-title").attr("x", m.l - 40).attr("y", 15).attr("font-weight", 600).text("PUBLISHED DATA: secret key rate (bits per second, log)");
    svg.append("g").attr("class", "axis").attr("transform", `translate(0,${H - m.b})`).call(d3.axisBottom(x).ticks(5));
    svg.append("text").attr("class", "axis-title").attr("x", W - m.r).attr("y", H - 8).attr("text-anchor", "end").text("fiber distance (km)");
    svg.append("g").attr("class", "axis").attr("transform", `translate(${m.l},0)`).call(d3.axisLeft(y).tickValues([1e-3, 1, 1e3, 1e6, 1e9]).tickFormat(d3.format("~s")));
    const g = svg.selectAll("g.pt").data(E).join("g").attr("class", "pt").attr("transform", (d) => `translate(${x(d.km)},${y(d.rateBps)})`)
      .attr("tabindex", 0).attr("role", "img").attr("aria-label", (d) => `${d.label}: ${d.km} km, ${d.rateBps} bits per second`)
      .on("mousemove", (ev, d) => showTip(`<b>${d.label}</b><br>${d.km} km · ${d3.format(",")(d.rateBps)} bits/s<br>${d.protocol}, ${d.fiber}<br><span class="t">${d.source}</span>`, ev)).on("mouseleave", hideTip);
    g.append("rect").attr("x", -6).attr("y", -6).attr("width", 12).attr("height", 12).attr("fill", COL.obs);
    g.append("text").attr("x", (d) => (d.km > 700 ? -10 : 10)).attr("y", -9).attr("text-anchor", (d) => (d.km > 700 ? "end" : "start")).attr("fill", COL.text).attr("font-size", 11).text((d) => `${d.label} (${d.protocol.split(" ")[0]})`);
  })();
  function render7() {
    $("v7LOut").textContent = v7.L + " km"; $("v7aOut").textContent = v7.alpha.toFixed(2) + " dB/km"; $("v7yOut").textContent = v7.Y0.toExponential(1);
    const { c, Lmax } = model7.update();
    $("v7assume").classList.toggle("warn", v7.L > 150);
    const surv = Math.pow(10, (-v7.alpha * v7.L) / 10);
    const t = c.rate > 0
      ? `At ${v7.L} km the fiber passes ${pct(surv, 2)} of photons. Dark counts and misalignment give a QBER of ${pct(c.E, 2)}, and the model keeps ${c.rate.toExponential(2)} secret bits per pulse. Past ${Lmax} km the QBER crosses 11% and no secure key remains.`
      : `At ${v7.L} km the fiber passes ${pct(surv, 2)} of photons. Dark clicks now dominate, the QBER is ${pct(c.E, 2)}, and no secure key remains (cutoff ${Lmax} km).`;
    explain($("v7explain"), t, [
      { name: "survival", value: surv, expected: Math.pow(10, (-v7.alpha * v7.L) / 10), shown: pct(surv, 2) },
      { name: "QBER", value: c.E, expected: (0.5 * v7.Y0 + v7.ed * c.eta) / (v7.Y0 + c.eta - v7.Y0 * c.eta), shown: pct(c.E, 2), tol: 1e-12 },
    ]);
  }
  $("v7L").addEventListener("input", (e) => { v7.L = +e.target.value; render7(); });
  $("v7a").addEventListener("input", (e) => { v7.alpha = +e.target.value; render7(); });
  $("v7y").addEventListener("input", (e) => { v7.Y0 = Math.pow(10, +e.target.value); render7(); });
  $("v7reset").addEventListener("click", () => { Object.assign(v7, { L: 50, alpha: CD.alpha, Y0: CD.Y0 }); setRange($("v7L"), 50); setRange($("v7a"), CD.alpha); setRange($("v7y"), Math.log10(CD.Y0)); render7(); });
  setRange($("v7y"), Math.log10(CD.Y0));
  render7();

  window.QS.v6 = v6; window.QS.v5 = v5; window.QS.v7 = v7;
  window.QS.render6 = render6;
})();
