"""
verify.py  --  numerical (C1 to C7) and boundary (B1 to B6) checks from the Project 2 proposal.

Usage:  python3 sim/verify.py      (exit code 0 means every check passed)
Writes sim/output/verification.txt
"""
import math
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from bb84_sim import (simulate_bb84, summarize, theory_qber, secret_fraction,  # noqa: E402
                      channel, reject_prob, wilson, mulberry32)

results = []


def check(cid, name, ok, detail):
    results.append((cid, name, bool(ok), detail))


# C1: secret fraction reaches zero at about 11.0%
lo, hi = 0.0, 0.5
for _ in range(80):
    m = (lo + hi) / 2
    lo, hi = (m, hi) if secret_fraction(m) > 0 else (lo, m)
check("C1", "Secret fraction 1 - 2h(E) reaches 0 at 11.0%", abs(lo - 0.110028) < 1e-4,
      f"E* = {100 * lo:.4f}%")

# C2: f = 50%, p = 3%: QBER 14.75%, pooled over 200 runs of N = 10,000
S = E = 0
for s in range(1, 201):
    r = summarize(simulate_bb84(10_000, 0.5, 0.03, 5000 + s))
    S += r["sifted"]; E += r["errors"]
lo_, hi_ = wilson(E, S)
q = theory_qber(0.5, 0.03)
check("C2", "Eve 50%, noise 3%: pooled QBER matches 14.75%", lo_ <= q <= hi_,
      f"pooled {100 * E / S:.3f}% (95% interval {100 * lo_:.3f} to {100 * hi_:.3f}%), theory {100 * q:.2f}%")

# C3: Eve errors + channel errors = total errors, every run
ok3 = True
for s in range(1, 51):
    rows = simulate_bb84(2000, 0.4, 0.05, s)
    tot = sum(r.error for r in rows)
    eve = sum(1 for r in rows if r.error and r.cause == "eve")
    noise = sum(1 for r in rows if r.error and r.cause == "noise")
    ok3 = ok3 and (eve + noise == tot)
check("C3", "Errors tagged by cause add up to the total (50 runs)", ok3, "eve + noise = total in every run")

# C4: Wilson interval coverage at f = 100%, p = 0 over 1,000 runs
cover = 0
for s in range(1, 1001):
    r = summarize(simulate_bb84(2000, 1.0, 0.0, s))
    a, b = wilson(r["errors"], r["sifted"])
    cover += a <= 0.25 <= b
check("C4", "95% Wilson intervals contain 25% about 95% of the time", 930 <= cover <= 970,
      f"{cover}/1000 runs covered (target 930 to 970)")

# C5: decision test, exact binomial vs Monte Carlo (m = 50, tau = 11%, p = 3%)
fa = reject_prob(50, 0.03, 0.11)
det = reject_prob(50, theory_qber(0.5, 0.03), 0.11)
rng = mulberry32(99)
trials = 100_000
mc_fa = sum(1 for _ in range(trials) if sum(rng() < 0.03 for _ in range(50)) / 50 > 0.11) / trials
se = math.sqrt(fa * (1 - fa) / trials)
check("C5", "False alarm (m=50, tau=11%, p=3%) is 0.37%; detection at f=50% is 76.6%",
      abs(fa - 0.0037) < 5e-5 and abs(det - 0.766) < 5e-4 and abs(mc_fa - fa) <= 3 * se + 1e-9,
      f"exact false alarm {100 * fa:.3f}%, Monte Carlo {100 * mc_fa:.3f}%, detection {100 * det:.2f}%")

# C6: channel at L = 100 km with the GYS defaults (Ma et al. 2005)
c = channel(100, 0.21, 0.045, 1.7e-6, 0.033)
check("C6", "Channel at 100 km (GYS defaults): QBER and key rate", abs(c["E"] - 0.03516) < 1e-4,
      f"eta {c['eta']:.3e}, QBER {100 * c['E']:.3f}%, key rate {c['rate']:.3e} bits/pulse")

# C7 is the Python vs JavaScript check in tests/cross_check.mjs (exact counts)

# ---------- boundary cases ----------
z = summarize(simulate_bb84(10_000, 0.0, 0.0, 123))
c0 = channel(0, 0.21, 0.045, 0.0, 0.0)
check("B1", "No Eve, no noise, no dark counts: 0 errors and secret fraction 1",
      z["errors"] == 0 and abs(c0["r"] - 1) < 1e-12, f"errors {z['errors']}, r = {c0['r']}")
one = summarize(simulate_bb84(1, 0.0, 0.0, 2))
check("B2", "Empty sifted key: QBER undefined (shown as n/a)", one["sifted"] == 0 and one["qber"] is None,
      f"sifted {one['sifted']}")
# B3 (more check bits than sifted bits disables the test) is checked in the browser, see tests/smoke.py
far = channel(400, 0.21, 0.045, 1.7e-6, 0.033)
check("B4", "Very long fiber: QBER near 50% and key rate exactly 0", far["E"] > 0.45 and far["rate"] == 0,
      f"QBER {100 * far['E']:.1f}%, rate {far['rate']}")
check("B5", "Detection with m = 0 is 0", reject_prob(0, 0.5, 0.11) == 0, "reject_prob(m=0) = 0")
check("B6", "Full interception: every qubit intercepted", all(r.eve_on for r in simulate_bb84(500, 1.0, 0.0, 5)),
      "all eve_on = 1")

lines = [f"[{'PASS' if ok else 'FAIL'}] {cid} {name}: {d}" for cid, name, ok, d in results]
text = "\n".join(lines)
print(text)
os.makedirs(os.path.join(HERE, "output"), exist_ok=True)
with open(os.path.join(HERE, "output", "verification.txt"), "w") as fh:
    fh.write(text + "\n")
sys.exit(0 if all(ok for _, _, ok, _ in results) else 1)
