// Compiles every bundled MJCF model with the real MuJoCo WASM build and steps it,
// checks the arm IK converges, and checks the cart-pole AI can learn.
// Run with: npm test
import loadMujoco from '@mujoco/mujoco';
import { PRESETS } from '../src/models/playground.js';
import { PID_ARM_XML } from '../src/models/pid.js';
import { ARM_XML } from '../src/models/arm.js';
import { ArmIK } from '../src/ik.js';
import { CARTPOLE_XML, CartPoleTask, ARS } from '../src/rl/cartpole.js';
import { HW_XML } from '../src/models/hardware.js';
import { TWIN_XML } from '../src/models/twin.js';

const mj = await loadMujoco();
let failed = 0;
const check = (name, fn) => {
  try { console.log(`ok   ${name.padEnd(18)} ${fn() ?? ''}`); } catch (e) { failed++; console.error(`FAIL ${name}: ${e.message || e}`); }
};

const models = [...PRESETS.map((p) => [p.id, p.xml]), ['pid-arm', PID_ARM_XML], ['arm', ARM_XML], ['cartpole', CARTPOLE_XML], ['hardware', HW_XML], ['twin', TWIN_XML]];
for (const [name, xml] of models) {
  check(name, () => {
    const m = mj.MjModel.from_xml_string(xml);
    const d = new mj.MjData(m);
    for (let i = 0; i < 2000; i++) mj.mj_step(m, d);
    if (!Array.from(d.qpos).every(Number.isFinite)) throw new Error('simulation became unstable (NaN)');
    const info = `nbody=${m.nbody} nq=${m.nq} t=${d.time.toFixed(2)}s`;
    d.delete(); m.delete();
    return info;
  });
}

check('arm IK (3 solvers)', () => {
  const m = mj.MjModel.from_xml_string(ARM_XML);
  const ik = new ArmIK(mj, m, 'hand');
  const out = [];
  for (const method of ['dls', 'pinv', 'transpose']) {
    const q = new Float64Array([0, 0.5, 1.0]);
    let r;
    for (let i = 0; i < 400; i++) { r = ik.step(q, [0.35, 0.15, 0.35], { method, gain: 0.1 }); for (let j = 0; j < 3; j++) q[j] += r.dq[j]; }
    if (r.error > 0.005) throw new Error(`${method} did not reach the target (error ${r.error.toFixed(4)} m)`);
    out.push(`${method}=${(r.error * 1000).toFixed(2)}mm`);
  }
  ik.destroy(); m.delete();
  return out.join(' ');
});

check('cart-pole ARS learns', () => {
  const m = mj.MjModel.from_xml_string(CARTPOLE_XML);
  const task = new CartPoleTask(mj, m, new mj.MjData(m));
  const ars = new ARS(task, { kind: 'linear', seed: 3 });
  let best = 0;
  for (let i = 0; i < 60 && best < 900; i++) best = Math.max(best, ars.step({}).score);
  if (best < 900) throw new Error(`score only reached ${best.toFixed(0)} / 1000`);
  return `score ${best.toFixed(0)} after ${ars.iter} rounds`;
});

process.exit(failed ? 1 : 0);
