// Lesson 3: Robot arm — forward kinematics, the Jacobian, and inverse kinematics.
import { Sim } from '../sim.js';
import { el, slider, learnCard, tryCard, Chart } from '../ui.js';
import { t, pick, UI } from '../i18n.js';
import { lessonFrame } from '../frame.js';
import { ARM_XML } from '../models/arm.js';
import { ArmIK } from '../ik.js';

const DEG = 180 / Math.PI;

const S = {
  intro: {
    en: 'A robot only controls its joint angles, but we usually care about where its hand is. Forward kinematics turns angles into a hand position. Inverse kinematics (IK) does the opposite: given a target, find the angles.',
    zh: '机器人只能控制关节角度，但我们通常关心的是"手"在哪里。正运动学把角度变成手的位置；逆运动学（IK）反过来：给定目标，求出关节角度。',
  },
  mode: { en: 'Who moves the arm?', zh: '谁来控制手臂？' },
  modeIK: { en: 'IK follows the ball', zh: 'IK 追踪小球' },
  modeFK: { en: 'I move the joints', zh: '我来转关节' },
  joints: { en: 'Joint angles', zh: '关节角度' },
  yaw: { en: 'Base (turn)', zh: '底座（旋转）' },
  shoulder: { en: 'Shoulder', zh: '肩关节' },
  elbow: { en: 'Elbow', zh: '肘关节' },
  fkHelp: { en: 'In IK mode these show the angles IK picked.', zh: 'IK 模式下，这里显示 IK 算出的角度。' },
  target: { en: 'Target ball', zh: '目标小球' },
  still: { en: 'Stay (drag it)', zh: '静止（可拖动）' },
  circle: { en: 'Circle', zh: '画圆' },
  eight: { en: 'Figure 8', zh: '8 字形' },
  far: { en: 'Out of reach', zh: '够不着' },
  solver: { en: 'IK solver', zh: 'IK 求解器' },
  method: { en: 'Method', zh: '方法' },
  dls: { en: 'Damped least squares', zh: '阻尼最小二乘' },
  pinv: { en: 'Pseudo-inverse (no damping)', zh: '伪逆（无阻尼）' },
  transpose: { en: 'Jacobian transpose', zh: '雅可比转置' },
  lambda: { en: 'Damping λ', zh: '阻尼 λ' },
  lambdaHelp: { en: 'More damping = calmer near the limits, but less exact.', zh: '阻尼越大，在极限附近越平稳，但精度略低。' },
  speed: { en: 'IK speed', zh: 'IK 速度' },
  jac: { en: 'The Jacobian, live', zh: '实时雅可比矩阵' },
  jacHelp: {
    en: 'Each column says how the hand moves (x, y, z in m) when one joint turns by 1 radian.',
    zh: '每一列表示某个关节转动 1 弧度时，手在 x、y、z 方向上移动多少米。',
  },
  manip: { en: 'Manipulability', zh: '可操作度' },
  manipHelp: { en: 'Near 0 = singular: the arm cannot move its hand in some direction.', zh: '接近 0 = 奇异：手在某个方向上无法移动。' },
  errChart: { en: 'Hand-to-ball distance (cm)', zh: '手到球的距离 (cm)' },
  angChart: { en: 'Joint angles (degrees)', zh: '关节角度（度）' },
  dist: { en: 'distance', zh: '距离' },
};

const TASKS = [
  { en: 'Drag the <b>pink ball</b> around. The arm works out its own joint angles to follow it.', zh: '拖动<b>粉色小球</b>。手臂会自己算出关节角度去追它。' },
  { en: 'Switch to <b>I move the joints</b> and use the sliders. That is forward kinematics.', zh: '切换到<b>我来转关节</b>，拖动滑块。这就是正运动学。' },
  { en: 'Back in IK mode, pick <b>Pseudo-inverse</b> and press <b>Out of reach</b>. Then try <b>Damped least squares</b>. Which one stays calm?', zh: '回到 IK 模式，选择<b>伪逆</b>，点<b>够不着</b>。再试试<b>阻尼最小二乘</b>。哪个更平稳？' },
  { en: 'Watch <b>Manipulability</b> when the arm is fully stretched. Why does it drop to almost 0?', zh: '手臂完全伸直时观察<b>可操作度</b>。为什么它几乎变成 0？' },
  { en: 'Try <b>Figure 8</b> with <b>Jacobian transpose</b>. It is simpler but lags behind. Why?', zh: '用<b>雅可比转置</b>跑<b>8 字形</b>。它更简单但会落后。为什么？' },
];

const LEARN = {
  en: `<p><b>Forward kinematics</b>: angles → hand position. MuJoCo does this for us (<code>mj_kinematics</code>).</p>
<p><b>The Jacobian J</b> is the "gear ratio" between joints and hand: <code>hand speed = J · joint speeds</code>. Here it is 3×3 (x, y, z by 3 joints). MuJoCo gives it with <code>mj_jacSite</code>.</p>
<p><b>Inverse kinematics</b> flips that: to move the hand by <code>e</code> (the error), turn the joints by about <code>J⁻¹ e</code>. We repeat this many times per second.</p>
<ul>
<li><b>Pseudo-inverse</b>: <code>Jᵀ(JJᵀ)⁻¹ e</code>. Exact, but explodes when <code>JJᵀ</code> is nearly singular (arm straight, or target out of reach).</li>
<li><b>Damped least squares</b>: <code>Jᵀ(JJᵀ + λ²I)⁻¹ e</code>. The small λ² keeps it stable. Most real robots use this.</li>
<li><b>Jacobian transpose</b>: <code>α Jᵀ e</code>. No matrix inverse at all, so it is cheap and robust, but slower to converge.</li>
</ul>
<p>The joints are driven by <b>position servos</b> (like hobby servos): IK picks target angles and each servo's own feedback loop holds them. Notice the small sag from gravity.</p>`,
  zh: `<p><b>正运动学</b>：角度 → 手的位置。MuJoCo 帮我们算（<code>mj_kinematics</code>）。</p>
<p><b>雅可比矩阵 J</b> 是关节和手之间的"传动比"：<code>手的速度 = J · 关节速度</code>。这里是 3×3（x、y、z 对 3 个关节）。MuJoCo 用 <code>mj_jacSite</code> 给出它。</p>
<p><b>逆运动学</b>反过来：想让手移动 <code>e</code>（误差），关节大约转 <code>J⁻¹ e</code>。每秒重复很多次。</p>
<ul>
<li><b>伪逆</b>：<code>Jᵀ(JJᵀ)⁻¹ e</code>。精确，但当 <code>JJᵀ</code> 接近奇异时（手臂伸直或目标够不着）会爆炸。</li>
<li><b>阻尼最小二乘</b>：<code>Jᵀ(JJᵀ + λ²I)⁻¹ e</code>。小小的 λ² 让它保持稳定。大多数真实机器人都用它。</li>
<li><b>雅可比转置</b>：<code>α Jᵀ e</code>。完全不用求逆，计算便宜又稳健，但收敛更慢。</li>
</ul>
<p>关节由<b>位置舵机</b>驱动（和普通舵机一样）：IK 给出目标角度，每个舵机用自己的反馈回路保持住。注意重力造成的轻微下垂。</p>`,
};

function mount(main, { mj }) {
  const s = pick(S);
  const f = lessonFrame(main, 'arm');
  f.header.append(el('p', s.intro));

  const st = { mode: 'ik', motion: 'still', method: 'dls', lambda: 0.05, speed: 6, q: new Float64Array([0.4, 0.4, 1.2]), err: 0, t0: 0 };
  let ik, ranges, trail, mocapIdx = 0;

  const errChart = new Chart({ title: s.errChart, window: 8, min: 0, series: [{ name: s.dist, color: '#ff5a9a' }] });
  const angChart = new Chart({ title: s.angChart, window: 8, series: [
    { name: s.yaw, color: '#ffb800' }, { name: s.shoulder, color: '#3d8bfd' }, { name: s.elbow, color: '#1fb57a' }] });
  f.dock.append(errChart.node, angChart.node);

  const setTarget = (d, x, y, z) => d.mocap_pos.set([x, y, z], 3 * mocapIdx);

  let lastLog = -1;
  const sim = new Sim(f.viewport, mj, {
    xml: ARM_XML,
    camera: { pos: [1.25, -1.05, 0.85], target: [0.1, 0, 0.3] },
    onLoad: (m, d) => {
      ik = new ArmIK(mj, m, 'hand');
      ranges = Array.from(m.jnt_range);
      d.qpos.set(st.q);
      d.ctrl.set(st.q);
    },
    onReset: (m, d) => {
      st.q.set([0.4, 0.4, 1.2]); d.qpos.set(st.q); d.ctrl.set(st.q);
      st.motion = 'still'; setTarget(d, 0.35, 0.15, 0.35); updateMotionButtons(); trail?.clear();
    },
    onControl: (m, d) => {
      const dt = m.opt.timestep, tt = d.time;
      // move the target
      if (st.motion === 'circle') setTarget(d, 0.32 + 0.14 * Math.cos(tt * 1.2), 0.14 * Math.sin(tt * 1.2), 0.3);
      else if (st.motion === 'eight') setTarget(d, 0.38, 0.2 * Math.sin(tt), 0.35 + 0.1 * Math.sin(2 * tt));
      const target = d.mocap_pos.subarray(3 * mocapIdx, 3 * mocapIdx + 3);
      if (st.mode === 'ik') {
        const { dq, error } = ik.step(st.q, target, { method: st.method, lambda: st.lambda, gain: st.speed * dt });
        for (let j = 0; j < 3; j++) {
          const step = Math.max(-0.05, Math.min(0.05, dq[j])); // limit joint speed per step
          st.q[j] = Math.max(ranges[2 * j], Math.min(ranges[2 * j + 1], st.q[j] + step));
        }
        st.err = error;
      }
      d.ctrl.set(st.q);
    },
    onStep: (m, d) => {
      if (d.time - lastLog < 0.02 && d.time >= lastLog) return;
      lastLog = d.time;
      const site = ik.site, hp = d.site_xpos.subarray(3 * site, 3 * site + 3);
      const tg = d.mocap_pos.subarray(3 * mocapIdx, 3 * mocapIdx + 3);
      const dist = Math.hypot(hp[0] - tg[0], hp[1] - tg[1], hp[2] - tg[2]);
      errChart.push(d.time, dist * 100);
      angChart.push(d.time, d.qpos[0] * DEG, d.qpos[1] * DEG, d.qpos[2] * DEG);
      trail.push(hp[0], hp[1], hp[2]);
    },
    onFrame: (m, d) => {
      errChart.draw(); angChart.draw();
      const hp = d.site_xpos.subarray(3 * ik.site, 3 * ik.site + 3);
      f.readout.textContent = `hand = (${[...hp].map((v) => v.toFixed(2)).join(', ')})`;
      // joint sliders follow IK
      if (st.mode === 'ik') jointSliders.forEach((sl, j) => (sl.value = Math.round(st.q[j] * DEG)));
      showJacobian();
    },
  });
  trail = sim.addTrail({ color: 0xffb800, max: 300 });

  // --- floating buttons ---
  const playBtn = el('button.btn', { onclick: () => { sim.paused = !sim.paused; playBtn.textContent = t(sim.paused ? UI.play : UI.pause); } }, t(UI.pause));
  f.float.append(playBtn, el('button.btn', { onclick: () => sim.reset() }, t(UI.reset)));

  // --- mode ---
  const modeBtns = {
    ik: el('button.btn', { onclick: () => setMode('ik') }, s.modeIK),
    fk: el('button.btn', { onclick: () => setMode('fk') }, s.modeFK),
  };
  const setMode = (mode) => {
    st.mode = mode;
    for (const [k, b] of Object.entries(modeBtns)) b.classList.toggle('primary', k === mode);
    jointSliders.forEach((sl) => (sl.input.disabled = mode === 'ik'));
  };

  // --- joint sliders ---
  const names = [s.yaw, s.shoulder, s.elbow];
  const lims = [[-170, 170], [-100, 100], [-150, 150]];
  const jointSliders = names.map((label, j) => slider({
    label, min: lims[j][0], max: lims[j][1], step: 1, value: Math.round(st.q[j] * DEG), digits: 0, unit: '°',
    onInput: (v) => { st.q[j] = v / DEG; },
  }));

  // --- target motion ---
  const motionBtns = {
    still: el('button.btn', { onclick: () => setMotion('still') }, s.still),
    circle: el('button.btn', { onclick: () => setMotion('circle') }, s.circle),
    eight: el('button.btn', { onclick: () => setMotion('eight') }, s.eight),
    far: el('button.btn', { onclick: () => { setMotion('still'); setTarget(sim.data, 0.95, 0.1, 0.45); } }, s.far),
  };
  function updateMotionButtons() { for (const [k, b] of Object.entries(motionBtns)) b.classList.toggle('primary', k === st.motion); }
  const setMotion = (mo) => { st.motion = mo; if (st.mode !== 'ik') setMode('ik'); updateMotionButtons(); };

  // --- solver ---
  const methodSel = el('select', { 'aria-label': s.method, onchange: () => (st.method = methodSel.value) },
    ['dls', 'pinv', 'transpose'].map((k) => el('option', { value: k }, s[k])));
  const lam = slider({ label: s.lambda, min: 0, max: 0.3, step: 0.005, value: st.lambda, digits: 3, help: s.lambdaHelp, onInput: (v) => (st.lambda = v) });
  const spd = slider({ label: s.speed, min: 1, max: 20, step: 0.5, value: st.speed, digits: 1, onInput: (v) => (st.speed = v) });

  // --- Jacobian display ---
  const jacGrid = el('div', { style: 'display:grid;grid-template-columns:auto repeat(3,1fr);gap:4px 10px;font:13px var(--mono);text-align:right' });
  const cells = [];
  ['', names[0], names[1], names[2]].forEach((h) => jacGrid.append(el('span', { style: 'color:var(--mut);font-size:11px;text-align:right' }, h)));
  ['x', 'y', 'z'].forEach((axis) => {
    jacGrid.append(el('span', { style: 'color:var(--mut)' }, axis));
    for (let j = 0; j < 3; j++) { const c = el('span', '0'); cells.push(c); jacGrid.append(c); }
  });
  const manipBar = el('div', { style: 'height:10px;border-radius:9px;background:var(--leaf);width:50%;transition:width .1s' });
  const manipVal = el('b', '0');
  let frame = 0;
  function showJacobian() {
    if (++frame % 4) return;
    ik.fk(sim.data.qpos.subarray(0, 3));
    const J = ik.J;
    for (let i = 0; i < 9; i++) cells[i].textContent = J[i].toFixed(2);
    // manipulability = sqrt(det(J J^T)) = |det J| for a square J
    const det = J[0] * (J[4] * J[8] - J[5] * J[7]) - J[1] * (J[3] * J[8] - J[5] * J[6]) + J[2] * (J[3] * J[7] - J[4] * J[6]);
    const mval = Math.abs(det);
    manipVal.textContent = mval.toFixed(4);
    const frac = Math.min(1, mval / 0.04);
    manipBar.style.width = `${Math.max(2, frac * 100)}%`;
    manipBar.style.background = frac < 0.15 ? 'var(--coral)' : frac < 0.4 ? 'var(--sun)' : 'var(--leaf)';
  }

  setMode('ik');
  updateMotionButtons();
  f.add(
    tryCard('arm', TASKS),
    el('div.card', el('h3', s.mode), el('div.btns', modeBtns.ik, modeBtns.fk),
      el('h3', { style: 'margin-top:14px' }, s.target), el('div.btns', Object.values(motionBtns))),
    el('div.card', el('h3', s.joints), jointSliders.map((x) => x.node), el('div.slider', el('div.help', s.fkHelp))),
    el('div.card', el('h3', s.solver), el('div', { style: 'display:flex;gap:8px;align-items:center' }, el('span', s.method), methodSel), lam.node, spd.node),
    el('div.card', el('h3', s.jac), el('p', { style: 'color:var(--mut);font-size:14px' }, s.jacHelp), jacGrid,
      el('div.slider', el('div.top', el('span', s.manip), manipVal), manipBar, el('div.help', s.manipHelp))),
    learnCard(t(LEARN)),
  );
  return () => { ik?.destroy(); sim.destroy(); };
}

export default { mount, tasks: TASKS };
