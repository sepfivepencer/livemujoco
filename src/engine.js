// Loads the official MuJoCo WebAssembly build (@mujoco/mujoco) once and shares it.
import loadMujoco from '@mujoco/mujoco';

let promise = null;

export function getMujoco() {
  if (!promise) promise = loadMujoco();
  return promise;
}

/** Compile an MJCF string. Throws an Error with MuJoCo's message on failure. */
export function compile(mj, xml) {
  try {
    return mj.MjModel.from_xml_string(xml);
  } catch (e) {
    const msg = (e && (e.message || String(e))) || 'Unknown MuJoCo error';
    throw new Error(msg.replace(/^MuJoCo Error:\s*/, ''));
  }
}

export function idOf(mj, model, kind, name) {
  const obj = mj.mjtObj['mjOBJ_' + kind.toUpperCase()].value;
  const id = mj.mj_name2id(model, obj, name);
  if (id < 0) throw new Error(`No ${kind} named "${name}" in the model`);
  return id;
}
