/*
 * model.js — the scientific model behind every view (Project 2).
 *
 * SIMULATION: idealized single qubits and the BB84 protocol, not real hardware.
 * Published data (fiber parameters, experiments, RSA estimates) live in data/observed.js.
 *
 * The BB84 core makes exactly 8 seeded draws per qubit in a fixed order, the same as
 * the Project 1 model and sim/bb84_sim.py, so a seed gives identical counts in
 * Python and JavaScript. Works in the browser (window.QModel) and in Node.
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.QModel = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  /* ---------- seeded random numbers (mulberry32) ---------- */
  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /* ---------- single qubit ---------- */
  function blochVector(theta, phi) {
    return { x: Math.sin(theta) * Math.cos(phi), y: Math.sin(theta) * Math.sin(phi), z: Math.cos(theta) };
  }
  function anglesFromVector(v) {
    const n = Math.hypot(v.x, v.y, v.z) || 1;
    const z = Math.max(-1, Math.min(1, v.z / n));
    const theta = Math.acos(z);
    let phi = Math.atan2(v.y, v.x);
    if (phi < 0) phi += 2 * Math.PI;
    return { theta, phi: Math.abs(Math.sin(theta)) < 1e-9 ? null : phi };
  }
  function probZ0(v) { return (1 + v.z) / 2; }
  function probXplus(v) { return (1 + v.x) / 2; }

  const GATES = {
    H: { axis: { x: Math.SQRT1_2, y: 0, z: Math.SQRT1_2 }, angle: Math.PI, label: "Hadamard" },
    X: { axis: { x: 1, y: 0, z: 0 }, angle: Math.PI, label: "Bit flip" },
    Z: { axis: { x: 0, y: 0, z: 1 }, angle: Math.PI, label: "Phase flip" },
  };
  function rotate(v, k, a) {
    const c = Math.cos(a), s = Math.sin(a);
    const dot = k.x * v.x + k.y * v.y + k.z * v.z;
    const cx = k.y * v.z - k.z * v.y, cy = k.z * v.x - k.x * v.z, cz = k.x * v.y - k.y * v.x;
    return { x: v.x * c + cx * s + k.x * dot * (1 - c), y: v.y * c + cy * s + k.y * dot * (1 - c), z: v.z * c + cz * s + k.z * dot * (1 - c) };
  }
  function applyGate(v, g) { return rotate(v, GATES[g].axis, GATES[g].angle); }
  function encodedState(bit, basis) {
    if (basis === 0) return bit === 0 ? { x: 0, y: 0, z: 1 } : { x: 0, y: 0, z: -1 };
    return bit === 0 ? { x: 1, y: 0, z: 0 } : { x: -1, y: 0, z: 0 };
  }
  const STATE_NAMES = [["|0⟩", "|1⟩"], ["|+⟩", "|−⟩"]];

  /* ---------- no cloning: a CNOT copier built for the Z basis ---------- */
  // The copy is measured in the input's own basis. Z inputs copy perfectly;
  // X inputs leave the copy entangled, so the copy is right only half the time.
  function copySuccessProb(input) { return input === "0" || input === "1" ? 1 : 0.5; }
  function copyTrials(input, trials, seed) {
    const r = mulberry32(seed), p = copySuccessProb(input);
    let ok = 0;
    for (let i = 0; i < trials; i++) if (r() < p) ok++;
    return ok;
  }

  /* ---------- BB84 simulation with error causes ---------- */
  // cause: "none" | "eve" (Eve's wrong basis flipped the bit) | "noise" (channel flip)
  //        | "cancelled" (both happened, so the bit came out right)
  function simulateBB84({ N, f, p, seed }) {
    const r = mulberry32(seed);
    const rows = new Array(N);
    let sifted = 0, errors = 0, errEve = 0, errNoise = 0, intercepted = 0;
    for (let i = 0; i < N; i++) {
      const aBit = r() < 0.5 ? 1 : 0;
      const aBasis = r() < 0.5 ? 1 : 0;
      const eveOn = r() < f;
      const eBasisDraw = r() < 0.5 ? 1 : 0;
      const eRand = r() < 0.5 ? 1 : 0;
      const bBasis = r() < 0.5 ? 1 : 0;
      const bRand = r() < 0.5 ? 1 : 0;
      const flip = r() < p;

      let sentBit = aBit, sentBasis = aBasis, eBit = null, eBasis = null;
      if (eveOn) {
        intercepted++;
        eBasis = eBasisDraw;
        eBit = eBasis === aBasis ? aBit : eRand;
        sentBit = eBit; sentBasis = eBasis;
      }
      const bPre = bBasis === sentBasis ? sentBit : bRand; // Bob's bit before noise
      const bBit = flip ? bPre ^ 1 : bPre;
      const isSifted = aBasis === bBasis;
      const eveErr = isSifted && bPre !== aBit;            // only Eve can cause this
      const isError = isSifted && aBit !== bBit;
      let cause = "none";
      if (isSifted) {
        if (eveErr && !flip) cause = "eve";
        else if (!eveErr && flip) cause = "noise";
        else if (eveErr && flip) cause = "cancelled";
      }
      if (isSifted) sifted++;
      if (isError) { errors++; if (cause === "eve") errEve++; else errNoise++; }
      rows[i] = { idx: i, aBit, aBasis, eveOn, eBasis, eBit, bBasis, bBit, flip, sifted: isSifted, error: isError, cause };
    }
    return { rows, N, sifted, errors, errEve, errNoise, intercepted, qber: sifted > 0 ? errors / sifted : null };
  }

  // Expected QBER: an error remains when exactly one of (Eve error, channel error) happens.
  function theoryQBER(f, p) { const e = f / 4; return e + p - 2 * e * p; }

  /* ---------- realistic fiber channel ---------- */
  // eta = eta_det * 10^(-alpha L / 10); dark counts Y0 click at random (error 1/2);
  // misalignment e_d flips real signals.
  function channel({ L, alpha, etaDet, Y0, ed }) {
    const eta = etaDet * Math.pow(10, (-alpha * L) / 10);
    const pDet = Y0 + eta - Y0 * eta;
    const eDark = (0.5 * Y0) / pDet, eMis = (ed * eta) / pDet;
    const E = eDark + eMis;
    const r = secretFraction(E);
    return { eta, pDet, E, eDark, eMis, r, rate: 0.5 * pDet * Math.max(0, r) };
  }
  function maxDistance(params, step = 0.5) {
    let L = 0;
    while (L < 1000 && channel({ ...params, L }).rate > 0) L += step;
    return L;
  }

  /* ---------- information theory ---------- */
  function h2(x) { return x <= 0 || x >= 1 ? 0 : -x * Math.log2(x) - (1 - x) * Math.log2(1 - x); }
  function secretFraction(E) { return 1 - 2 * h2(E); }
  function thresholdQBER() { // solve 1 - 2 h(E) = 0 on (0, 0.5)
    let lo = 0, hi = 0.5;
    for (let i = 0; i < 80; i++) { const m = (lo + hi) / 2; if (secretFraction(m) > 0) lo = m; else hi = m; }
    return lo;
  }

  /* ---------- statistics ---------- */
  function wilson(k, n, z = 1.96) {
    if (n <= 0) return null;
    const ph = k / n, z2 = z * z, d = 1 + z2 / n;
    const c = (ph + z2 / (2 * n)) / d, hw = (z * Math.sqrt((ph * (1 - ph)) / n + z2 / (4 * n * n))) / d;
    return { lo: Math.max(0, c - hw), hi: Math.min(1, c + hw), est: ph };
  }
  function logFact(n) { let s = 0; for (let i = 2; i <= n; i++) s += Math.log(i); return s; }
  const LF = []; function lf(n) { if (LF[n] === undefined) LF[n] = logFact(n); return LF[n]; }
  function binomPMF(k, n, q) {
    if (q <= 0) return k === 0 ? 1 : 0;
    if (q >= 1) return k === n ? 1 : 0;
    return Math.exp(lf(n) - lf(k) - lf(n - k) + k * Math.log(q) + (n - k) * Math.log(1 - q));
  }
  function binomDist(n, q) { const out = new Array(n + 1); for (let k = 0; k <= n; k++) out[k] = binomPMF(k, n, q); return out; }
  // P(Ehat > tau) when checking m bits whose error probability is q
  function rejectProb(m, q, tau) {
    if (m <= 0) return 0;
    const kMin = Math.floor(tau * m + 1e-9) + 1;
    let s = 0;
    for (let k = kMin; k <= m; k++) s += binomPMF(k, m, q);
    return Math.min(1, s);
  }
  function decision({ m, tau, f, p }) {
    const q0 = p, q1 = theoryQBER(f, p);
    return { q0, q1, falseAlarm: rejectProb(m, q0, tau), detect: rejectProb(m, q1, tau) };
  }
  function roc({ m, f, p }) {
    const q0 = p, q1 = theoryQBER(f, p), pts = [];
    for (let k = m + 1; k >= 0; k--) { const tau = (k - 0.5) / m; pts.push({ tau, fa: rejectProb(m, q0, tau), det: rejectProb(m, q1, tau) }); }
    return pts;
  }
  // Monte Carlo check of the decision test: draw m check bits per trial
  function decisionMonteCarlo({ m, tau, q, trials, seed }) {
    const r = mulberry32(seed); let hits = 0;
    for (let t = 0; t < trials; t++) { let k = 0; for (let i = 0; i < m; i++) if (r() < q) k++; if (k / m > tau) hits++; }
    return hits / trials;
  }

  /* ---------- ensembles ---------- */
  function ensemble({ N, f, p, R, seed0 }) {
    const runs = [];
    for (let i = 0; i < R; i++) {
      const s = simulateBB84({ N, f, p, seed: seed0 + i * 7919 });
      runs.push({ i, seed: seed0 + i * 7919, sifted: s.sifted, errors: s.errors, errEve: s.errEve, errNoise: s.errNoise, qber: s.qber });
    }
    return runs;
  }
  function pooledQBER(runs) {
    let s = 0, e = 0;
    for (const r of runs) { s += r.sifted; e += r.errors; }
    if (s === 0) return { sifted: 0, errors: 0, qber: null, ci: null };
    return { sifted: s, errors: e, qber: e / s, ci: wilson(e, s) };
  }

  /* ---------- privacy amplification (asymptotic, Shor and Preskill) ---------- */
  function keyStages(K, E) {
    const afterEC = Math.max(0, K * (1 - h2(E)));
    const final = Math.max(0, K * secretFraction(E));
    return { sifted: K, afterEC, final, abort: secretFraction(E) <= 0 };
  }

  /* ---------- Mosca's inequality ---------- */
  function mosca(x, y, z) { return { exposed: x + y > z, years: Math.max(0, x + y - z) }; }

  function toCSV(result, meta) {
    const head = "run_seed,idx,alice_bit,alice_basis,eve_on,eve_basis,eve_bit,bob_basis,bob_bit,noise_flip,sifted,error,cause";
    const B = (b) => (b === null ? "NULL" : b === 0 ? "Z" : "X");
    return head + "\n" + result.rows.map((r) => [meta.seed, r.idx, r.aBit, B(r.aBasis), +r.eveOn, B(r.eBasis), r.eBit === null ? "NULL" : r.eBit,
      B(r.bBasis), r.bBit, +r.flip, +r.sifted, +r.error, r.cause].join(",")).join("\n") + "\n";
  }

  return {
    mulberry32, blochVector, anglesFromVector, probZ0, probXplus, GATES, rotate, applyGate, encodedState, STATE_NAMES,
    copySuccessProb, copyTrials, simulateBB84, theoryQBER, channel, maxDistance, h2, secretFraction, thresholdQBER,
    wilson, binomPMF, binomDist, rejectProb, decision, roc, decisionMonteCarlo, ensemble, pooledQBER, keyStages, mosca, toCSV,
  };
});
