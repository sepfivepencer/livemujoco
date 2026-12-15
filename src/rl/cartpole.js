// Cart-pole task + tiny policies + Augmented Random Search (ARS).
// Shared by the training Web Worker and the lesson page (no DOM, no three.js).

export const CARTPOLE_XML = `<mujoco model="cart-pole">
  <option timestep="0.01" integrator="RK4"/>
  <default><geom contype="0" conaffinity="0"/></default>
  <worldbody>
    <geom name="floor" type="plane" size="4 2 0.1" pos="0 0 -0.12"/>
    <geom name="rail" type="box" pos="0 0 -0.02" size="2.6 0.03 0.02" rgba="0.2 0.22 0.26 1"/>
    <geom name="stop_left" type="box" pos="-2.62 0 0.04" size="0.03 0.08 0.08" rgba="1 0.35 0.31 1"/>
    <geom name="stop_right" type="box" pos="2.62 0 0.04" size="0.03 0.08 0.08" rgba="1 0.35 0.31 1"/>
    <body name="cart" pos="0 0 0.06">
      <joint name="slider" type="slide" axis="1 0 0" range="-2.4 2.4" limited="true" damping="0.2"/>
      <geom type="box" size="0.18 0.1 0.06" mass="1" rgba="0.24 0.55 0.99 1"/>
      <body name="pole" pos="0 0 0.06">
        <joint name="hinge" type="hinge" axis="0 1 0" damping="0.002"/>
        <geom type="capsule" fromto="0 0 0 0 0 0.6" size="0.022" mass="0.2" rgba="1 0.35 0.31 1"/>
        <geom type="sphere" pos="0 0 0.6" size="0.045" mass="0.05" rgba="1 0.82 0.25 1"/>
      </body>
    </body>
  </worldbody>
  <actuator>
    <motor name="push" joint="slider" gear="15" ctrlrange="-1 1" ctrllimited="true"/>
  </actuator>
</mujoco>`;

export const MAX_STEPS = 1000; // 10 s at 100 Hz
export const FALL_ANGLE = 0.6; // rad (~34°)
export const RAIL = 2.35;

// ---------- random numbers (seeded, so +δ and −δ see the same start) ----------
export function rng(seed) {
  let a = seed >>> 0;
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    uniform: (lo, hi) => lo + (hi - lo) * next(),
    normal: () => {
      const u = Math.max(next(), 1e-12), v = next();
      return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
    },
  };
}

// ---------- policies ----------
const OBS_SCALE = [1 / 2.4, 1 / 0.6, 1 / 2, 1 / 4];
export const HIDDEN = 12;
export const POLICIES = {
  linear: { size: 5 },
  mlp: { size: 4 * HIDDEN + HIDDEN + HIDDEN + 1 },
};

/** Map observation [x, angle, x_dot, angle_dot] to an action in [-1, 1]. */
export function act(kind, p, obs) {
  const o0 = obs[0] * OBS_SCALE[0], o1 = obs[1] * OBS_SCALE[1], o2 = obs[2] * OBS_SCALE[2], o3 = obs[3] * OBS_SCALE[3];
  if (kind === 'linear') return Math.tanh(p[0] * o0 + p[1] * o1 + p[2] * o2 + p[3] * o3 + p[4]);
  let out = p[p.length - 1];
  const b1 = 4 * HIDDEN, w2 = b1 + HIDDEN;
  for (let h = 0; h < HIDDEN; h++) {
    const z = p[h * 4] * o0 + p[h * 4 + 1] * o1 + p[h * 4 + 2] * o2 + p[h * 4 + 3] * o3 + p[b1 + h];
    out += p[w2 + h] * Math.tanh(z);
  }
  return Math.tanh(out);
}

export function initParams(kind, seed = 1) {
  const p = new Float64Array(POLICIES[kind].size);
  if (kind === 'mlp') {
    const r = rng(seed);
    for (let i = 0; i < 4 * HIDDEN; i++) p[i] = r.normal() * 0.5; // random features, zero output
  }
  return p;
}

// ---------- the task (works on any MjModel/MjData pair) ----------
/**
 * Conditions: { noise: sensor noise std (rad / m), latency: action delay in steps,
 *               mass: pole mass multiplier, randomize: bool (domain randomization ±50%) }
 */
export class CartPoleTask {
  constructor(mj, m, d) {
    this.mj = mj; this.m = m; this.d = d;
    this.pole = mj.mj_name2id(m, mj.mjtObj.mjOBJ_BODY.value, 'pole');
    this.mass0 = m.body_mass[this.pole];
    this.inertia0 = Array.from(m.body_inertia.subarray(3 * this.pole, 3 * this.pole + 3));
    this.queue = [];
    this.steps = 0;
    this.obs = new Float64Array(4);
  }

  reset(r, cond = {}) {
    const { mj, m, d } = this;
    mj.mj_resetData(m, d);
    d.qpos[0] = r.uniform(-0.5, 0.5);
    d.qpos[1] = r.uniform(-0.15, 0.15);
    d.qvel[0] = r.uniform(-0.2, 0.2);
    d.qvel[1] = r.uniform(-0.2, 0.2);
    let scale = cond.mass ?? 1;
    if (cond.randomize) scale *= r.uniform(0.5, 1.5);
    this.setMass(scale);
    this.queue = new Array(Math.max(0, cond.latency | 0)).fill(0);
    this.steps = 0;
    this.r = r;
    this.cond = cond;
    mj.mj_forward(m, d);
  }

  setMass(scale) {
    const { m, pole } = this;
    m.body_mass[pole] = this.mass0 * scale;
    m.body_inertia.set(this.inertia0.map((v) => v * scale), 3 * pole);
  }

  /** What the controller "sees": the true state plus sensor noise. */
  observe() {
    const d = this.d, n = this.cond?.noise ?? 0, r = this.r;
    this.obs[0] = d.qpos[0] + (n ? r.normal() * n : 0);
    this.obs[1] = d.qpos[1] + (n ? r.normal() * n : 0);
    this.obs[2] = d.qvel[0] + (n ? r.normal() * n * 3 : 0);
    this.obs[3] = d.qvel[1] + (n ? r.normal() * n * 3 : 0);
    return this.obs;
  }

  /** Queue an action; the motor receives the one from `latency` steps ago. */
  applyAction(a) {
    this.queue.push(a);
    this.d.ctrl[0] = this.queue.shift();
  }

  failed() {
    const d = this.d;
    return Math.abs(d.qpos[1]) > FALL_ANGLE || Math.abs(d.qpos[0]) > RAIL;
  }

  /** Reward for the current step: 1 for staying up, minus a little for drifting away from the centre. */
  reward() {
    const x = this.d.qpos[0];
    return 1 - 0.05 * x * x;
  }

  /** Run one full episode with a policy and return its total reward. */
  rollout(kind, params, seed, cond) {
    const { mj, m, d } = this;
    this.reset(rng(seed), cond);
    let total = 0;
    for (let k = 0; k < MAX_STEPS; k++) {
      this.applyAction(act(kind, params, this.observe()));
      mj.mj_step(m, d);
      if (this.failed()) break;
      total += this.reward();
    }
    return total;
  }
}

// ---------- Augmented Random Search (Mania et al., 2018) ----------
export class ARS {
  constructor(task, { kind = 'linear', directions = 8, top = 4, noise = 0.1, lr = 0.05, seed = 1 } = {}) {
    Object.assign(this, { task, kind, directions, top, noise, lr });
    this.params = initParams(kind, seed);
    this.r = rng(seed * 7919 + 13);
    this.iter = 0;
    this.seed = seed * 100003;
  }

  /** One update. Returns { score, params } where score is the average episode reward. */
  step(cond, evalEpisodes = 4) {
    const { task, kind, params, directions, noise } = this;
    const n = params.length;
    const results = [];
    for (let k = 0; k < directions; k++) {
      const delta = new Float64Array(n);
      for (let i = 0; i < n; i++) delta[i] = this.r.normal();
      const seed = this.seed++;
      const plus = params.map((v, i) => v + noise * delta[i]);
      const minus = params.map((v, i) => v - noise * delta[i]);
      results.push({ delta, rp: task.rollout(kind, plus, seed, cond), rm: task.rollout(kind, minus, seed, cond) });
    }
    results.sort((a, b) => Math.max(b.rp, b.rm) - Math.max(a.rp, a.rm));
    const best = results.slice(0, this.top);
    const all = best.flatMap((x) => [x.rp, x.rm]);
    const mean = all.reduce((s, v) => s + v, 0) / all.length;
    const std = Math.sqrt(all.reduce((s, v) => s + (v - mean) ** 2, 0) / all.length) || 1;
    for (const { delta, rp, rm } of best) {
      const c = (this.lr / (this.top * std)) * (rp - rm);
      for (let i = 0; i < n; i++) params[i] += c * delta[i];
    }
    this.iter++;
    let score = 0;
    for (let e = 0; e < evalEpisodes; e++) score += task.rollout(kind, params, 900000 + this.iter * 10 + e, cond);
    return { iter: this.iter, score: score / evalEpisodes, params: Float64Array.from(params) };
  }
}

// ---------- share the trained AI between lessons (saved in this browser) ----------
const PKEY = 'livemujoco.policy';
/** A linear policy trained with this exact setup, used until the learner trains their own. */
export const DEFAULT_POLICY = { kind: 'linear', params: [0.55, 1.44, 0.2, 0.64, 0.02], score: 998, builtIn: true };

export function savePolicy(kind, params, score) {
  try { localStorage.setItem(PKEY, JSON.stringify({ kind, params: Array.from(params), score })); } catch { /* ignore */ }
}

export function loadPolicy() {
  try {
    const p = JSON.parse(localStorage.getItem(PKEY));
    if (p && POLICIES[p.kind] && p.params?.length === POLICIES[p.kind].size) return p;
  } catch { /* ignore */ }
  return DEFAULT_POLICY;
}
