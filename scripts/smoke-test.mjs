// Compiles every bundled MJCF model with the real MuJoCo WASM build and steps it.
// Run with: npm test
import loadMujoco from '@mujoco/mujoco';
import { PRESETS } from '../src/models/playground.js';
import { PID_ARM_XML } from '../src/models/pid.js';

const mj = await loadMujoco();
const models = [...PRESETS.map((p) => [p.id, p.xml]), ['pid-arm', PID_ARM_XML]];
let failed = 0;
for (const [name, xml] of models) {
  try {
    const m = mj.MjModel.from_xml_string(xml);
    const d = new mj.MjData(m);
    for (let i = 0; i < 2000; i++) mj.mj_step(m, d);
    const finite = Array.from(d.qpos).every(Number.isFinite);
    if (!finite) throw new Error('simulation became unstable (NaN)');
    console.log(`ok   ${name.padEnd(10)} nbody=${m.nbody} nq=${m.nq} t=${d.time.toFixed(2)}s`);
    d.delete(); m.delete();
  } catch (e) {
    failed++;
    console.error(`FAIL ${name}: ${e.message || e}`);
  }
}
process.exit(failed ? 1 : 0);
