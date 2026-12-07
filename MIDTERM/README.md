# Catching a Quantum Spy, Part 2: Noise or Eavesdropper?

An uncertainty aware interactive story about BB84 quantum key distribution. When Alice and Bob see errors in their key, how can they tell a spy from ordinary noise, and how sure can they be?

CPS 5745 Interactive Information Visualization, Final Project (Project 2). David Arosemena, Kean University, Fall 2026. Instructor: Dr. Kumar.

Live site: https://catching-a-quantum-spy-by-davidaro.onrender.com/
Project 1 (midterm) is kept unchanged at `/midterm/`.

> **Simulation vs published data.** Simulated values (dashed marks, SIMULATION badge) come from a documented model of ideal single photons and the intercept and resend attack. Published values (solid squares, PUBLISHED DATA badge) are cited per row and are never mixed into the simulation.

## The ten views

| # | Act | View | Main variables | Key interactions |
|---|-----|------|----------------|------------------|
| 1 | Context | Why it matters now (Mosca's inequality + RSA-2048 estimates) | x, y, z | sliders, hover cited bars |
| 2 | Context | The qubit, with the four BB84 states ringed | θ, φ | drag the tip, sliders, presets, keyboard orbit |
| 3 | Context | Expected vs observed measurement, run to run spread | basis, shots S | measure ×1, play runs, basis toggle |
| 4 | Mechanism | Gates and the no cloning copy machine | gate circuit, input state | build and play a circuit, try copy ×200 |
| 5 | Mechanism | BB84 step by step (6 steps) | 16 photons, seed | next step, play all, click a row for the companion sphere |
| 6 | Mechanism | Eve or noise: errors tagged by cause | f, p | sliders, mark filter, pause stream |
| 7 | Mechanism | The real channel: distance, loss, dark counts | L, α, Y₀ | sliders, model vs published experiments |
| 8 | Evidence | One run is not the answer (ensemble, pooled QBER, 95% interval) | N, R | play runs, compare noise only, click a bar to select a run |
| 9 | Evidence | Noise or spy? The decision test (binomial, threshold, ROC) | m, τ | sliders, play m, check by simulation |
| 10 | Insight | From errors to a secret key, r = 1 − 2h(E) | E | slider, play, sync to View 6 or the selected run |

Coordination: one shared state store (`js/core.js`). The qubit links Views 2 to 4; f and p from View 6 drive Views 8 to 10; the run selected in View 8 feeds Views 9 and 10.

## How to launch

Static site, no build step.

```bash
python3 -m http.server 8000    # run inside this folder, then open http://localhost:8000
```

Render (current deployment): a Static Site whose publish directory is this folder (`MIDTERM` in the repo). Every push to `main` redeploys automatically.

## Files

```
index.html            the story (10 views + model appendix)
css/style.css         base theme from Project 1;  css/part2.css  Project 2 additions
js/model.js           BB84 simulation (8 seeded draws per qubit), channel, statistics
js/core.js            shared state, glossary, explanation validator, nav
js/bloch.js           Canvas 2D Bloch sphere
js/views-*.js         Views 1-4 (context), 5-7 (mechanism), 8-10 + checks (evidence)
data/observed.js|json cited published values
sim/                  Python reference (bb84_sim.py), SQLite aggregation, verify.py
tests/                cross_check.mjs (JS vs Python, exact), smoke.py (Playwright + screenshots)
midterm/              Project 1, unchanged
```

## Verification

```bash
python3 sim/verify.py          # C1-C6, B1-B6 in Python
node tests/cross_check.mjs     # C7: browser model matches Python exactly
python3 tests/smoke.py         # browser: no errors, 13/13 checks, screenshots
```

The same checks run in the browser under "Model, data, and verification".

## References

Bennett and Brassard (1984); Shor and Preskill (2000); Ma, Qi, Zhao and Lo (2005); Boaron et al. (2018); Wang et al. (2022); Li et al. (2023); Gidney and Ekerå (2021); Gidney (2025); Mosca (2018); Wilson (1927); NIST FIPS 203 (2024).

AI assistance (Claude, Anthropic) was used for drafting code and text; the author verified the model with the checks above.
