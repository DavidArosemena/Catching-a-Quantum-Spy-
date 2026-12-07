/*
 * core.js — shared helpers, the shared state store, glossary, validators, nav.
 * Every view reads and writes the same store, so selections and parameters stay coordinated.
 */
(function () {
  "use strict";
  const M = window.QModel;
  const $ = (id) => document.getElementById(id);
  const css = (n) => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
  const COL = {
    alice: css("--alice"), bob: css("--bob"), eve: css("--eve"), pred: css("--pred"), accent: css("--accent"),
    muted: css("--muted"), faint: css("--faint"), text: css("--text"), teal: css("--teal"), noise: css("--noise"), obs: css("--obs"),
  };
  const pct = (x, d = 1) => (x === null || x === undefined || !isFinite(x) ? "n/a" : (100 * x).toFixed(d) + "%");
  const fmt = (x, d = 2) => (x === null || !isFinite(x) ? "n/a" : x.toFixed(d));
  const easeIO = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

  /* ---------- range fill ---------- */
  function fillRange(inp) { inp.style.setProperty("--fill", ((+inp.value - +inp.min) / (+inp.max - +inp.min)) * 100 + "%"); }
  document.querySelectorAll('input[type="range"]').forEach((r) => { fillRange(r); r.addEventListener("input", () => fillRange(r)); });
  function setRange(inp, v) { inp.value = v; fillRange(inp); }

  /* ---------- tooltip ---------- */
  const tip = $("tip");
  function showTip(html, ev) {
    tip.innerHTML = html; tip.classList.add("show");
    const pad = 14, w = tip.offsetWidth, h = tip.offsetHeight;
    let x = ev.clientX + pad, y = ev.clientY + pad;
    if (x + w > innerWidth - 8) x = ev.clientX - w - pad;
    if (y + h > innerHeight - 8) y = ev.clientY - h - pad;
    tip.style.left = x + "px"; tip.style.top = y + "px";
  }
  function hideTip() { tip.classList.remove("show"); }

  function stat(label, value, sub = "", bar = null) {
    const b = bar ? `<div class="pbar">${bar.map((s) => `<span style="width:${(100 * Math.max(0, Math.min(1, s.v))).toFixed(2)}%;background:${s.c}"></span>`).join("")}</div>` : "";
    return `<div class="stat"><div class="l">${label}</div><div class="v">${value}</div>${sub ? `<div class="s">${sub}</div>` : ""}${b}</div>`;
  }
  function svgBox(el, w, h, label) {
    const s = d3.select(el).append("svg").attr("viewBox", `0 0 ${w} ${h}`).attr("preserveAspectRatio", "xMidYMid meet");
    if (label) s.attr("role", "img").attr("aria-label", label);
    return s;
  }
  function segOn(group, btn) { group.querySelectorAll("button").forEach((b) => b.classList.toggle("on", b === btn)); }

  /* ---------- shared state store ---------- */
  const state = {
    qubit: { theta: Math.PI / 4, phi: 0 },
    f: 0.5, p: 0.03,               // Eve's interception and channel noise (View 6 drives these)
    selRun: null,                  // run selected in View 8
    m: 50, tau: 0.11,              // decision test (View 9)
  };
  const listeners = {};
  function on(key, fn) { (listeners[key] = listeners[key] || []).push(fn); }
  function set(patch, source) {
    Object.assign(state, patch);
    const keys = Object.keys(patch);
    const called = new Set();
    keys.forEach((k) => (listeners[k] || []).forEach((fn) => { if (!called.has(fn)) { called.add(fn); fn(source, keys); } }));
    (listeners["*"] || []).forEach((fn) => fn(source, keys));
  }

  /* ---------- reduced motion ---------- */
  const mq = matchMedia("(prefers-reduced-motion: reduce)");
  let reduced = mq.matches;
  const motionBtn = $("motionBtn");
  function setReduced(v) {
    reduced = v; document.body.classList.toggle("reduced", v);
    motionBtn.textContent = v ? "Motion: reduced" : "Motion: on"; motionBtn.setAttribute("aria-pressed", String(v));
    (listeners.motion || []).forEach((fn) => fn(v));
  }
  motionBtn.addEventListener("click", () => setReduced(!reduced));

  /* ---------- glossary and inline concept terms ---------- */
  const GLOSS = {
    qubit: ["Qubit", "A two level quantum state. It reads as 0 or 1 only when measured; the arrow on the Bloch sphere sets the odds."],
    basis: ["Measurement basis", "The direction you measure in. Z gives 0 or 1; X gives + or −. Measuring in the wrong basis gives a coin flip."],
    gate: ["Quantum gate", "An operation that rotates the qubit. Here each gate is a half turn of the arrow around an axis."],
    nocloning: ["No cloning theorem", "No machine can copy an unknown qubit. Eve cannot copy and read later; she must measure, and measuring disturbs."],
    bb84: ["BB84", "The 1984 key distribution protocol by Bennett and Brassard: random bits in random bases, keep only matching bases."],
    sift: ["Sifted key", "The bits Alice and Bob keep after comparing bases in public. About half survive."],
    qber: ["QBER", "Quantum bit error rate: the share of sifted bits where Alice and Bob disagree."],
    dark: ["Dark count", "A detector click with no photon behind it. Its result is random, so it is an error half the time."],
    interval: ["95% interval", "A range that would contain the true error rate in about 95 out of 100 repeated experiments."],
    falsealarm: ["False alarm", "Aborting when there is no spy, because noise alone pushed the error rate over the threshold."],
    pa: ["Privacy amplification", "Shortening the key with a hash so that anything Eve might know about it is squeezed out."],
    mosca: ["Mosca's inequality", "If years of secrecy needed plus years to migrate exceed years until a quantum attack, the data is at risk."],
  };
  const glossList = $("glossList");
  glossList.innerHTML = Object.values(GLOSS).map(([t, d]) => `<dt>${t}</dt><dd>${d}</dd>`).join("");
  const glossary = $("glossary"), glossBtn = $("glossBtn");
  function openGloss(v) { glossary.hidden = !v; glossBtn.setAttribute("aria-expanded", String(v)); if (v) $("glossClose").focus(); }
  glossBtn.addEventListener("click", () => openGloss(glossary.hidden));
  $("glossClose").addEventListener("click", () => { openGloss(false); glossBtn.focus(); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") { if (!glossary.hidden) { openGloss(false); glossBtn.focus(); } hidePop(); } });
  const pop = $("termPop");
  function hidePop() { pop.classList.remove("show"); }
  document.querySelectorAll(".term").forEach((b) => {
    const g = GLOSS[b.dataset.term]; if (!g) return;
    b.setAttribute("aria-label", `${b.textContent}: show definition`);
    const show = () => {
      pop.innerHTML = `<b>${g[0]}</b><br>${g[1]}`; pop.classList.add("show");
      const r = b.getBoundingClientRect();
      pop.style.left = Math.min(innerWidth - 300, Math.max(8, r.left)) + "px"; pop.style.top = r.bottom + 8 + "px";
    };
    b.addEventListener("mouseenter", show); b.addEventListener("focus", show);
    b.addEventListener("mouseleave", hidePop); b.addEventListener("blur", hidePop);
    b.addEventListener("click", show);
  });
  addEventListener("scroll", hidePop, { passive: true });

  /* ---------- validated explanations (adapted from Generate, Validate, Repair) ---------- */
  // A view builds a sentence from model values and lists each claim with the value the
  // model independently recomputes. The validator rejects the sentence if any claim differs,
  // if a displayed number is missing from the text, or if it contains a banned overclaim.
  const BANNED = [/any (nonzero )?error (proves|means|shows)/i, /proves? (that )?(a |the )?spy/i, /guarantee/i, /always secure/i, /certainly/i];
  const vlog = { pass: 0, fail: 0, last: [] };
  function validate(text, claims) {
    for (const re of BANNED) if (re.test(text)) return { ok: false, why: `banned overclaim (${re.source})` };
    for (const c of claims) {
      if (c.value === null || c.expected === null || !isFinite(c.value) || !isFinite(c.expected)) {
        if (c.value !== c.expected) return { ok: false, why: `undefined value for ${c.name}` };
        continue;
      }
      if (Math.abs(c.value - c.expected) > (c.tol ?? 1e-9)) return { ok: false, why: `${c.name} does not match the model` };
      if (c.shown && !text.includes(c.shown)) return { ok: false, why: `${c.name} not shown as computed` };
    }
    return { ok: true };
  }
  function explain(el, text, claims) {
    const res = validate(text.replace(/<[^>]+>/g, ""), claims);
    if (res.ok) { vlog.pass++; el.innerHTML = `<span class="vbadge ok" title="Every number in this sentence was re-checked against the model">✓ checked</span> ${text}`; }
    else { vlog.fail++; vlog.last.push(res.why); el.innerHTML = `<span class="vbadge bad">withheld</span> This explanation failed a validation check (${res.why}), so it is not shown.`; }
    const lg = $("valLog"); if (lg) lg.textContent = `Explanation validator: ${vlog.pass} sentences shown after passing, ${vlog.fail} withheld.`;
  }

  /* ---------- nav and progress ---------- */
  const links = [...document.querySelectorAll(".steps a")];
  const secs = links.map((a) => $(a.dataset.v));
  function onScroll() {
    const mid = innerHeight * 0.35; let cur = null;
    secs.forEach((s, i) => { const r = s.getBoundingClientRect(); if (r.top < mid && r.bottom > mid) cur = i; });
    links.forEach((a, i) => a.classList.toggle("active", i === cur));
    const h = document.documentElement;
    $("progressBar").style.width = (100 * h.scrollTop) / Math.max(1, h.scrollHeight - h.clientHeight) + "%";
  }
  addEventListener("scroll", onScroll, { passive: true });

  /* ---------- visibility helper for animations ---------- */
  function whenVisible(el, fn) {
    const io = new IntersectionObserver((es) => fn(es[es.length - 1].isIntersecting), { rootMargin: "80px" });
    io.observe(el);
  }

  window.QS = {
    M, $, COL, pct, fmt, easeIO, fillRange, setRange, showTip, hideTip, stat, svgBox, segOn,
    state, on, set, get reduced() { return reduced; }, setReduced, explain, validate, vlog, GLOSS, whenVisible, onScroll,
  };

  /* ---------- hero ---------- */
  const hero = new BlochSphere($("heroSphere"), { orbit: true, autoRotate: 0.0035, scale: 0.33 });
  const heroStates = [[1.0, 2.4], [Math.PI / 2, 5.68], [0.45, 4.0], [2.3, 2.6], [Math.PI / 2, Math.PI], [1.2, 5.9]];
  let hi = 0;
  hero.setVector(M.blochVector(...heroStates[0]));
  setInterval(() => { if (reduced) return; hi = (hi + 1) % heroStates.length; hero.setVector(M.blochVector(...heroStates[hi]), true, 1400); }, 2600);
  on("motion", (v) => { hero.opts.autoRotate = v ? 0 : 0.0035; hero.request(); });
  if (reduced) setReduced(true);
})();
