// Background trainer: runs ARS on the cart-pole so the page stays smooth.
import loadMujoco from '@mujoco/mujoco';
import { CARTPOLE_XML, CartPoleTask, ARS } from './cartpole.js';

let task = null, ars = null, running = false, generation = 0, cond = {}, delay = 100, maxIter = 200;
const ready = loadMujoco().then((mj) => {
  const m = mj.MjModel.from_xml_string(CARTPOLE_XML);
  task = new CartPoleTask(mj, m, new mj.MjData(m));
  postMessage({ type: 'ready' });
});

async function loop() {
  const gen = ++generation; // a newer loop replaces this one
  while (running && gen === generation) {
    const r = ars.step(cond);
    postMessage({ type: 'progress', ...r });
    if (r.iter >= maxIter) { running = false; postMessage({ type: 'stopped', reason: 'max' }); break; }
    await new Promise((res) => setTimeout(res, delay)); // lets messages (stop, settings) arrive
  }
}

onmessage = async ({ data: msg }) => {
  await ready;
  switch (msg.type) {
    case 'start':
      if (!ars || msg.fresh) ars = new ARS(task, { kind: msg.kind, seed: msg.seed ?? 1 });
      cond = msg.cond; delay = msg.delay ?? delay; maxIter = msg.maxIter ?? maxIter;
      running = true;
      loop();
      break;
    case 'stop':
      running = false;
      postMessage({ type: 'stopped', reason: 'user' });
      break;
    case 'settings':
      if (msg.cond) cond = msg.cond;
      if (msg.delay != null) delay = msg.delay;
      break;
    case 'reset':
      running = false;
      ars = null;
      break;
  }
};
