// cross_check.mjs -- C7: the browser model (js/model.js) must match the Python reference
// (sim/bb84_sim.py) exactly: same seeds give the same counts and error causes,
// and the channel and decision formulas agree to 1e-12.   Usage: node tests/cross_check.mjs
import { createRequire } from "module";
import { execFileSync } from "child_process";
const require = createRequire(import.meta.url);
const M = require("../js/model.js");

const cases = [
  { N: 10000, f: 1.0, p: 0.0, seed: 42 },
  { N: 10000, f: 0.5, p: 0.0, seed: 7 },
  { N: 10000, f: 0.5, p: 0.03, seed: 2026 },
  { N: 24, f: 0.5, p: 0.0, seed: 42 },
];
const py = `
import json,sys
sys.path.insert(0,'sim')
from bb84_sim import simulate_bb84, summarize, channel, reject_prob
cases=json.loads(sys.argv[1])
out={'runs':[summarize(simulate_bb84(c['N'],c['f'],c['p'],c['seed'])) for c in cases],
     'chan':channel(100,0.21,0.045,1.7e-6,0.033),
     'rej':[reject_prob(50,0.03,0.11), reject_prob(50,0.1475,0.11)]}
print(json.dumps(out))`;
const P = JSON.parse(execFileSync("python3", ["-c", py, JSON.stringify(cases)]).toString());
let ok = true;
cases.forEach((c, i) => {
  const js = M.simulateBB84(c), p = P.runs[i];
  const same = js.sifted === p.sifted && js.errors === p.errors && js.errEve === p.err_eve;
  ok = ok && same;
  console.log(`${same ? "MATCH" : "DIFF "} N=${c.N} f=${c.f} p=${c.p} seed=${c.seed}  JS ${js.sifted}/${js.errors}/${js.errEve}  PY ${p.sifted}/${p.errors}/${p.err_eve}`);
});
const ch = M.channel({ L: 100, alpha: 0.21, etaDet: 0.045, Y0: 1.7e-6, ed: 0.033 });
const chOk = Math.abs(ch.E - P.chan.E) < 1e-12 && Math.abs(ch.rate - P.chan.rate) < 1e-15;
const rj = [M.rejectProb(50, 0.03, 0.11), M.rejectProb(50, 0.1475, 0.11)];
const rjOk = rj.every((v, i) => Math.abs(v - P.rej[i]) < 1e-12);
console.log(`${chOk ? "MATCH" : "DIFF "} channel at 100 km: QBER ${ch.E}  rate ${ch.rate}`);
console.log(`${rjOk ? "MATCH" : "DIFF "} decision test: false alarm ${rj[0]}  detection ${rj[1]}`);
process.exit(ok && chOk && rjOk ? 0 : 1);
