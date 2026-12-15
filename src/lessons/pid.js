// Lesson 2: PID control — a motor holds an arm at a target angle against gravity.
import * as THREE from 'three';
import { Sim } from '../sim.js';
import { el, slider, learnCard, tryCard, Chart } from '../ui.js';
import { t, pick, UI } from '../i18n.js';
import { lessonFrame } from '../frame.js';
import { idOf } from '../engine.js';
import { PID_ARM_XML as XML } from '../models/pid.js';

const DEG = 180 / Math.PI;


const S = {
  intro: {
    en: 'A motor tries to hold the blue arm on the yellow line. Every 2 ms the controller measures the error (target minus angle) and decides how hard to push. Three knobs shape that decision.',
    zh: '电机努力让蓝色手臂停在黄线上。控制器每 2 毫秒测量一次误差（目标减去角度），然后决定用多大的力。三个旋钮决定它怎么做。',
  },
  gains: { en: 'Controller knobs', zh: '控制器旋钮' },
  kp: { en: 'P · push toward the target', zh: 'P · 朝目标推' },
  kpHelp: { en: 'Bigger error → bigger push. Too much makes it bouncy.', zh: '误差越大推得越用力。太大会来回弹。' },
  ki: { en: 'I · fix leftover error', zh: 'I · 消除剩余误差' },
  kiHelp: { en: 'Adds up error over time, so a constant load (gravity) gets cancelled.', zh: '把误差随时间累加，抵消持续的负载（比如重力）。' },
  kd: { en: 'D · brake', zh: 'D · 刹车' },
  kdHelp: { en: 'Pushes against speed, which calms the shaking.', zh: '与速度方向相反地推，让抖动平静下来。' },
  world: { en: 'The task', zh: '任务' },
  target: { en: 'Target angle', zh: '目标角度' },
  payload: { en: 'Payload at the tip', zh: '末端负载' },
  limit: { en: 'Motor torque limit', zh: '电机最大扭矩' },
  kick: { en: 'Kick it', zh: '踢一下' },
  step: { en: 'Step target', zh: '目标跳变' },
  presets: { en: 'Quick presets', zh: '快速预设' },
  angleChart: { en: 'Angle (degrees)', zh: '角度（度）' },
  angle: { en: 'angle', zh: '角度' },
  targetS: { en: 'target', zh: '目标' },
  torqueChart: { en: 'Motor torque (N·m)', zh: '电机扭矩 (N·m)' },
  total: { en: 'total', zh: '总计' },
};

const TASKS = [
  { en: 'Press <b>P only</b>. The arm stops <i>below</i> the yellow line. Why can P alone never reach it?', zh: '点击<b>只有 P</b>。手臂停在黄线<i>下方</i>。为什么只靠 P 永远到不了？' },
  { en: 'Raise P to 40. The error shrinks, but press <b>Kick it</b>: it shakes for a long time.', zh: '把 P 调到 40。误差变小了，但点<b>踢一下</b>：它会抖很久。' },
  { en: 'Add D (try 1.5) and kick again. The shaking dies quickly.', zh: '加上 D（试试 1.5）再踢一下。抖动很快消失。' },
  { en: 'Add I (try 20). The arm now lands exactly on the line. Increase the payload: it still does!', zh: '加上 I（试试 20）。手臂现在正好停在线上。加大负载：依然可以！' },
  { en: 'Lower the torque limit to 1.5 N·m and press <b>Step target</b>. What happens when the motor is too weak?', zh: '把最大扭矩降到 1.5 N·m，点<b>目标跳变</b>。电机太弱时会怎样？' },
];

const LEARN = {
  en: `<p>The controller computes</p>
<p><code>torque = Kp·e + Ki·∫e dt − Kd·ω</code></p>
<ul>
<li><b>e</b> = target − angle (the error), <b>ω</b> = angular speed.</li>
<li><b>P</b> acts like a spring pulling toward the target. Gravity pulls down, so with P alone the arm settles where the spring force equals gravity: a little below the target. This is called <i>steady-state error</i>.</li>
<li><b>I</b> keeps growing while any error remains, until it exactly cancels gravity.</li>
<li><b>D</b> acts like a shock absorber. Here we use −Kd·ω instead of Kd·(de/dt) so a sudden target jump does not cause a "derivative kick".</li>
</ul>
<p>Real robots use exactly this. Hobby servos have a small PID loop inside them; industrial arms run one per joint at 1 to 10 kHz. When the motor hits its torque limit, the I term can grow too big ("windup"); we clamp it to prevent that.</p>`,
  zh: `<p>控制器计算：</p>
<p><code>扭矩 = Kp·e + Ki·∫e dt − Kd·ω</code></p>
<ul>
<li><b>e</b> = 目标 − 角度（误差），<b>ω</b> = 角速度。</li>
<li><b>P</b> 像一根把手臂拉向目标的弹簧。重力向下拉，所以只有 P 时，手臂会停在弹簧力等于重力的位置：比目标略低。这叫<i>稳态误差</i>。</li>
<li><b>I</b> 只要还有误差就会一直增长，直到正好抵消重力。</li>
<li><b>D</b> 像减震器。这里用 −Kd·ω 而不是 Kd·(de/dt)，这样目标突然跳变时不会产生"微分冲击"。</li>
</ul>
<p>真实机器人就是这样做的。舵机内部有一个小 PID 回路；工业机械臂的每个关节以 1 到 10 kHz 运行一个 PID。当电机达到扭矩上限时，I 项会变得过大（"积分饱和"），所以我们对它进行限幅。</p>`,
};

function mount(main, { mj }) {
  const s = pick(S);
  const f = lessonFrame(main, 'pid');
  f.header.append(el('p', s.intro));

  const st = { kp: 10, ki: 0, kd: 0, target: 30, limit: 6, payload: 0.2, integ: 0, terms: [0, 0, 0] };
  let jnt, payloadBody;

  // Yellow target line drawn from the pivot
  const targetLine = new THREE.Line(
    new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, -0.05, 0.7), new THREE.Vector3(0.6, -0.05, 0.7)]),
    new THREE.LineDashedMaterial({ color: 0xffb800, dashSize: 0.04, gapSize: 0.025, linewidth: 2 }),
  );
  targetLine.computeLineDistances();

  const angleChart = new Chart({ title: s.angleChart, window: 8, series: [{ name: s.targetS, color: '#ffb800', dash: [6, 5] }, { name: s.angle, color: '#3d8bfd' }] });
  const torqueChart = new Chart({ title: s.torqueChart, window: 8, series: [
    { name: s.total, color: '#ff5a4e', width: 2.5 }, { name: 'P', color: '#3d8bfd', width: 1.2 }, { name: 'I', color: '#1fb57a', width: 1.2 }, { name: 'D', color: '#7a5cff', width: 1.2 }] });
  f.dock.append(angleChart.node, torqueChart.node);

  const applyPayload = (m) => {
    const mass = Math.max(st.payload, 0.001), I = 0.4 * mass * 0.06 * 0.06;
    m.body_mass[payloadBody] = mass;
    m.body_inertia.set([I, I, I], 3 * payloadBody);
  };

  let lastLog = 0;
  const sim = new Sim(f.viewport, mj, {
    xml: XML,
    camera: { pos: [0.35, -2.1, 0.95], target: [0.2, 0, 0.6] },
    onLoad: (m, d) => {
      jnt = m.jnt_qposadr[idOf(mj, m, 'joint', 'shoulder')];
      payloadBody = idOf(mj, m, 'body', 'payload');
      applyPayload(m);
      d.qpos[jnt] = -Math.PI / 2; // start hanging down
    },
    onReset: (m, d) => { d.qpos[jnt] = -Math.PI / 2; st.integ = 0; angleChart.clear(); torqueChart.clear(); },
    onControl: (m, d) => {
      const dt = m.opt.timestep;
      const e = st.target / DEG - d.qpos[jnt];
      const w = d.qvel[jnt];
      // integrate with anti-windup clamp
      if (st.ki > 0) st.integ = Math.max(-st.limit / st.ki, Math.min(st.limit / st.ki, st.integ + e * dt));
      else st.integ = 0;
      const P = st.kp * e, I = st.ki * st.integ, D = -st.kd * w;
      st.terms = [P, I, D];
      d.ctrl[0] = Math.max(-st.limit, Math.min(st.limit, P + I + D));
    },
    onStep: (m, d) => {
      if (d.time - lastLog < 0.01 && d.time >= lastLog) return;
      lastLog = d.time;
      angleChart.push(d.time, st.target, d.qpos[jnt] * DEG);
      torqueChart.push(d.time, d.ctrl[0], ...st.terms);
    },
    onFrame: (m, d) => {
      const a = st.target / DEG, L = 0.62;
      const pos = targetLine.geometry.attributes.position;
      pos.setXYZ(1, L * Math.cos(a), -0.05, 0.7 + L * Math.sin(a));
      pos.needsUpdate = true;
      targetLine.computeLineDistances();
      angleChart.draw();
      torqueChart.draw();
      const err = st.target - d.qpos[jnt] * DEG;
      f.readout.textContent = `angle  = ${(d.qpos[jnt] * DEG).toFixed(1)}°\nerror  = ${err.toFixed(1)}°\ntorque = ${d.ctrl[0].toFixed(2)} N·m`;
    },
  });
  sim.extras.add(targetLine);

  // --- floating buttons ---
  const playBtn = el('button.btn', { onclick: () => { sim.paused = !sim.paused; playBtn.textContent = t(sim.paused ? UI.play : UI.pause); } }, t(UI.pause));
  f.float.append(
    el('button.btn.primary', { onclick: () => { sim.data.qvel[jnt] += 6; } }, s.kick),
    el('button.btn', { onclick: () => { tgt.value = st.target = st.target === 30 ? 60 : 30; } }, s.step),
    playBtn,
    el('button.btn', { onclick: () => sim.reset() }, t(UI.reset)),
  );

  // --- gains ---
  const kp = slider({ label: s.kp, min: 0, max: 60, step: 0.5, value: st.kp, digits: 1, help: s.kpHelp, onInput: (v) => (st.kp = v) });
  const ki = slider({ label: s.ki, min: 0, max: 60, step: 0.5, value: st.ki, digits: 1, help: s.kiHelp, onInput: (v) => (st.ki = v) });
  const kd = slider({ label: s.kd, min: 0, max: 4, step: 0.05, value: st.kd, digits: 2, help: s.kdHelp, onInput: (v) => (st.kd = v) });
  const preset = (p, i, d) => { kp.value = st.kp = p; ki.value = st.ki = i; kd.value = st.kd = d; st.integ = 0; };
  const gainCard = el('div.card', el('h3', s.gains), kp.node, ki.node, kd.node,
    el('div.kicker', { style: 'margin-top:10px' }, s.presets),
    el('div.btns',
      el('button.btn', { onclick: () => preset(10, 0, 0) }, t({ en: 'P only', zh: '只有 P' })),
      el('button.btn', { onclick: () => preset(40, 0, 1.5) }, 'PD'),
      el('button.btn.primary', { onclick: () => preset(40, 20, 1.5) }, 'PID')));

  // --- task settings ---
  const tgt = slider({ label: s.target, min: -90, max: 120, step: 1, value: st.target, digits: 0, unit: '°', onInput: (v) => (st.target = v) });
  const pay = slider({ label: s.payload, min: 0, max: 1.5, step: 0.05, value: st.payload, digits: 2, unit: ' kg', onInput: (v) => { st.payload = v; applyPayload(sim.model); } });
  const lim = slider({ label: s.limit, min: 0.5, max: 6, step: 0.1, value: st.limit, digits: 1, unit: ' N·m', onInput: (v) => (st.limit = v) });
  const taskCard = el('div.card', el('h3', s.world), tgt.node, pay.node, lim.node);

  f.add(tryCard('pid', TASKS), gainCard, taskCard, learnCard(t(LEARN)));
  return () => sim.destroy();
}

export default { mount, tasks: TASKS };
