// Lesson 6: AI on hardware — run the trained cart-pole AI on a virtual microcontroller
// with a real loop rate, encoder resolution, sensor noise, compute time and motor lag,
// side by side with the same AI on a perfect computer.
import { Sim } from '../sim.js';
import { el, slider, learnCard, tryCard, Chart } from '../ui.js';
import { t, pick, UI } from '../i18n.js';
import { lessonFrame } from '../frame.js';
import { act, loadPolicy, FALL_ANGLE, RAIL } from '../rl/cartpole.js';
import { TWIN_XML } from '../models/twin.js';

const DEG = 180 / Math.PI;

const BOARDS = {
  uno: { name: { en: 'Arduino Uno (16 MHz, 8-bit)', zh: 'Arduino Uno（16 MHz，8 位）' }, rate: 50, cpr: 600, compute: { linear: 0.3, mlp: 4 } },
  esp32: { name: { en: 'ESP32 (240 MHz)', zh: 'ESP32（240 MHz）' }, rate: 200, cpr: 2400, compute: { linear: 0.02, mlp: 0.3 } },
  pico: { name: { en: 'Raspberry Pi Pico (133 MHz)', zh: '树莓派 Pico（133 MHz）' }, rate: 100, cpr: 1024, compute: { linear: 0.05, mlp: 1 } },
};

const S = {
  intro: {
    en: 'Your AI from lesson 4 now runs on a small board. Back (grey): the same AI on a perfect computer. Front (red pole): the AI on the board, with a slow loop, a coarse encoder, noise, compute time and a lazy motor. Can it still balance?',
    zh: '第 4 课的 AI 现在跑在一块小开发板上。后面（灰色）：同一个 AI 在完美电脑上。前面（红杆）：AI 在开发板上，循环慢、编码器粗糙、有噪声、计算要时间、电机反应慢。它还能平衡吗？',
  },
  policy: { en: 'Which AI?', zh: '哪个 AI？' },
  yours: { en: 'Your AI from lesson 4 ({k}, score {s})', zh: '你在第 4 课训练的 AI（{k}，得分 {s}）' },
  builtIn: { en: 'A built-in AI (train your own in lesson 4!)', zh: '内置 AI（去第 4 课训练你自己的！）' },
  deploy: { en: 'Deploy', zh: '部署' },
  push: { en: 'Push both', zh: '推一下' },
  boardCard: { en: 'The board', zh: '开发板' },
  preset: { en: 'Board', zh: '开发板' },
  rate: { en: 'Control loop rate', zh: '控制循环频率' },
  rateHelp: { en: 'The AI was trained at 100 Hz.', zh: 'AI 是在 100 Hz 下训练的。' },
  cpr: { en: 'Encoder resolution (counts per turn)', zh: '编码器分辨率（每圈计数）' },
  cprHelp: { en: 'The pole angle is measured in steps of 360° / counts.', zh: '杆子角度以 360° / 计数 为步长测量。' },
  estimate: { en: 'No speed sensor: estimate speed from position changes', zh: '没有速度传感器：用位置变化估算速度' },
  noise: { en: 'Sensor noise', zh: '传感器噪声' },
  compute: { en: 'AI compute time', zh: 'AI 计算时间' },
  lag: { en: 'Motor lag', zh: '电机延迟' },
  lagHelp: { en: 'Time for the motor force to reach the command (time constant).', zh: '电机力达到指令所需的时间（时间常数）。' },
  int8: { en: 'Compress the AI to 8-bit numbers (int8)', zh: '把 AI 压缩为 8 位整数（int8）' },
  sees: { en: 'What the board sees', zh: '开发板看到的' },
  truth: { en: 'truth', zh: '真实值' },
  measured: { en: 'board', zh: '开发板' },
  rows: { en: ['position (m)', 'angle (°)', 'speed (m/s)', 'spin (°/s)'], zh: ['位置 (m)', '角度 (°)', '速度 (m/s)', '角速度 (°/s)'] },
  chart: { en: 'Pole angle (degrees)', zh: '杆子角度（度）' },
  ideal: { en: 'perfect computer', zh: '完美电脑' },
  boardS: { en: 'board', zh: '开发板' },
  forceChart: { en: 'Motor command', zh: '电机指令' },
};

const TASKS = [
  { en: 'Press <b>Deploy</b> with the <b>Arduino Uno</b>. Does the front pole stay up as well as the back one?', zh: '选择 <b>Arduino Uno</b>，点<b>部署</b>。前面的杆子能和后面的一样稳吗？' },
  { en: 'Lower the <b>loop rate</b> step by step. What is the slowest rate that still balances?', zh: '逐步降低<b>循环频率</b>。还能平衡的最低频率是多少？' },
  { en: 'Set the encoder to 64 counts. Look at "spin" in <b>What the board sees</b>. Why is it so jumpy?', zh: '把编码器设为 64。看看<b>开发板看到的</b>里的"角速度"。为什么跳得这么厉害？' },
  { en: 'Raise <b>Motor lag</b> to 80 ms and press <b>Push both</b>. Which one recovers?', zh: '把<b>电机延迟</b>调到 80 ms，点<b>推一下</b>。哪个能恢复？' },
  { en: 'Turn on <b>8-bit</b> compression. Does the AI still work? (This is how AI fits on tiny chips.)', zh: '打开 <b>8 位</b>压缩。AI 还能用吗？（这就是 AI 塞进小芯片的方法。）' },
  { en: 'Go back to lesson 4, train with noise + delay + random weight, and come back. Is the board version better now?', zh: '回到第 4 课，加上噪声 + 延迟 + 随机重量训练，再回来。开发板版本更好了吗？' },
];

const LEARN = {
  en: `<p>Running AI on a real robot is called <b>deployment</b>, and it is where many projects struggle. What changes compared to the simulator:</p>
<ul>
<li><b>Loop rate</b>: the board reads sensors and runs the AI only N times per second. Between updates the motor keeps the old command (a "zero-order hold").</li>
<li><b>Sensors</b>: an encoder counts steps, so angles are rounded. There is often no speed sensor, so speed is estimated as (new − old) / time, which amplifies rounding and noise.</li>
<li><b>Compute time</b>: a neural network takes time on a slow chip, so the action arrives late. Small linear policies are fast; big networks may need a faster chip.</li>
<li><b>Actuators</b>: motors cannot change force instantly.</li>
<li><b>Quantization</b>: storing weights as 8-bit integers makes the model 4–8× smaller and faster on microcontrollers (TinyML), usually with little loss.</li>
</ul>
<p>Engineers fix these problems by training with realistic noise and delays (domain randomization), running the control loop fast enough, filtering sensors, and choosing the right board. You just did all of these by hand.</p>`,
  zh: `<p>把 AI 放到真实机器人上运行叫<b>部署</b>，很多项目都在这一步遇到困难。和仿真相比，变化在于：</p>
<ul>
<li><b>循环频率</b>：开发板每秒只读取 N 次传感器、运行 N 次 AI。两次之间电机保持旧指令（"零阶保持"）。</li>
<li><b>传感器</b>：编码器按步计数，所以角度会被取整。通常没有速度传感器，速度用 (新 − 旧) / 时间 估算，这会放大取整误差和噪声。</li>
<li><b>计算时间</b>：神经网络在慢芯片上需要时间，所以动作会晚到。小的线性策略很快；大网络可能需要更快的芯片。</li>
<li><b>执行器</b>：电机不能瞬间改变力的大小。</li>
<li><b>量化</b>：把权重存成 8 位整数，模型变小 4–8 倍，在单片机上更快（TinyML），通常损失很小。</li>
</ul>
<p>工程师通过以下方法解决这些问题：用真实的噪声和延迟训练（域随机化）、让控制循环足够快、对传感器滤波、选择合适的开发板。你刚刚亲手做了所有这些。</p>`,
};

function quantizeParams(p) {
  const max = Math.max(...Array.from(p, Math.abs)) || 1;
  const scale = max / 127;
  return Float64Array.from(p, (v) => Math.round(v / scale) * scale);
}

function mount(main, { mj }) {
  const s = pick(S);
  const f = lessonFrame(main, 'ai-hardware');
  f.header.append(el('p', s.intro));

  const policy = loadPolicy();
  const params = Float64Array.from(policy.params);
  const st = {
    preset: 'uno', rate: 50, cpr: 600, estimate: true, noise: 0.005, compute: BOARDS.uno.compute[policy.kind], lag: 20, int8: false,
    run: params,
    // board controller state
    next: 0, prevMeas: null, pending: [], cmd: 0, applied: 0, meas: [0, 0, 0, 0],
    fall: { ideal: -1, board: -1 }, falls: { ideal: 0, board: 0 }, start: { ideal: 0, board: 0 }, idealNext: 0,
  };
  const gauss = () => (Math.random() + Math.random() + Math.random() + Math.random() - 2) * 1.22;

  const angleChart = new Chart({ title: s.chart, window: 8, min: -35, max: 35, series: [{ name: s.ideal, color: '#9aa3b2' }, { name: s.boardS, color: '#ff5a4e' }] });
  const forceChart = new Chart({ title: s.forceChart, window: 8, min: -1, max: 1, series: [{ name: s.ideal, color: '#9aa3b2' }, { name: s.boardS, color: '#0f6b7a' }] });
  f.dock.append(angleChart.node, forceChart.node);

  // joint qpos indices: ideal slider 0, hinge 1; board slider 2, hinge 3
  const start = (d, which) => {
    const off = which === 'ideal' ? 0 : 2;
    d.qpos[off] = 0; d.qpos[off + 1] = 0.08; d.qvel[off] = 0; d.qvel[off + 1] = 0;
    st.fall[which] = -1; st.start[which] = d.time;
    if (which === 'board') { st.next = d.time; st.prevMeas = null; st.pending = []; st.cmd = 0; st.applied = 0; }
    else st.idealNext = d.time;
  };
  const deploy = () => { const d = sim.data; start(d, 'ideal'); start(d, 'board'); angleChart.clear(); forceChart.clear(); };

  let lastLog = -1;
  const sim = new Sim(f.viewport, mj, {
    xml: TWIN_XML,
    camera: { pos: [0.6, -2.7, 1.1], target: [0, 0.35, 0.3] },
    onLoad: (m, d) => { start(d, 'ideal'); start(d, 'board'); },
    onReset: (m, d) => { start(d, 'ideal'); start(d, 'board'); },
    onControl: (m, d) => {
      const dt = m.opt.timestep;
      // ---- perfect computer: true state, 100 Hz like in training ----
      if (st.fall.ideal < 0 && d.time >= st.idealNext - 1e-9) {
        d.ctrl[0] = act(policy.kind, st.run, [d.qpos[0], d.qpos[1], d.qvel[0], d.qvel[1]]);
        st.idealNext += 0.01;
      }
      if (st.fall.ideal >= 0) d.ctrl[0] = 0;
      // ---- virtual board ----
      if (st.fall.board < 0 && d.time >= st.next - 1e-9) {
        const period = 1 / st.rate;
        const angStep = (2 * Math.PI) / st.cpr, posStep = 0.001;
        const x = Math.round((d.qpos[2] + gauss() * st.noise) / posStep) * posStep;
        const th = Math.round((d.qpos[3] + gauss() * st.noise) / angStep) * angStep;
        let xd, thd;
        if (st.estimate) {
          xd = st.prevMeas ? (x - st.prevMeas[0]) / period : 0;
          thd = st.prevMeas ? (th - st.prevMeas[1]) / period : 0;
        } else {
          xd = d.qvel[2] + gauss() * st.noise * 3;
          thd = d.qvel[3] + gauss() * st.noise * 3;
        }
        st.prevMeas = [x, th];
        st.meas = [x, th, xd, thd];
        st.pending.push({ at: d.time + st.compute / 1000, a: act(policy.kind, st.run, st.meas) });
        st.next += period;
      }
      while (st.pending.length && st.pending[0].at <= d.time + 1e-9) st.cmd = st.pending.shift().a;
      const tau = st.lag / 1000;
      st.applied += tau > 0 ? (st.cmd - st.applied) * Math.min(1, dt / tau) : st.cmd - st.applied;
      d.ctrl[1] = st.fall.board >= 0 ? 0 : st.applied;
    },
    onStep: (m, d) => {
      for (const [which, off] of [['ideal', 0], ['board', 2]]) {
        const failed = Math.abs(d.qpos[off + 1]) > FALL_ANGLE || Math.abs(d.qpos[off]) > RAIL;
        if (st.fall[which] < 0 && failed) { st.fall[which] = d.time; st.falls[which]++; }
        if (st.fall[which] >= 0 && d.time - st.fall[which] > 0.8) start(d, which);
      }
      if (d.time - lastLog >= 0.02) {
        lastLog = d.time;
        angleChart.push(d.time, Math.max(-35, Math.min(35, d.qpos[1] * DEG)), Math.max(-35, Math.min(35, d.qpos[3] * DEG)));
        forceChart.push(d.time, d.ctrl[0], d.ctrl[1]);
      }
    },
    onFrame: (m, d) => {
      angleChart.draw(); forceChart.draw();
      const up = (w) => (st.fall[w] >= 0 ? st.fall[w] : d.time) - st.start[w];
      f.readout.textContent = `${s.ideal.padEnd(16)} ${up('ideal').toFixed(1)} s · ${st.falls.ideal}✗\n${s.boardS.padEnd(16)} ${up('board').toFixed(1)} s · ${st.falls.board}✗\n${st.rate} Hz · ${st.compute} ms`;
      const truth = [d.qpos[2], d.qpos[3] * DEG, d.qvel[2], d.qvel[3] * DEG];
      const meas = [st.meas[0], st.meas[1] * DEG, st.meas[2], st.meas[3] * DEG];
      seesCells.forEach(([a, b], i) => { a.textContent = truth[i].toFixed(i % 2 ? 1 : 3); b.textContent = meas[i].toFixed(i % 2 ? 1 : 3); });
    },
  });

  // ---- float buttons ----
  const playBtn = el('button.btn', { onclick: () => { sim.paused = !sim.paused; playBtn.textContent = t(sim.paused ? UI.play : UI.pause); } }, t(UI.pause));
  f.float.append(
    el('button.btn.primary', { onclick: deploy }, s.deploy),
    el('button.btn', { onclick: () => { sim.data.qvel[1] += 1.2; sim.data.qvel[3] += 1.2; } }, s.push),
    playBtn,
  );

  // ---- policy card ----
  const policyText = policy.builtIn ? s.builtIn
    : s.yours.replace('{k}', policy.kind === 'mlp' ? 'neural net' : 'linear').replace('{s}', Math.round(policy.score));
  const policyCard = el('div.card', el('h3', s.policy), el('p', { style: 'margin:0' }, policyText),
    policy.builtIn ? el('a.btn', { href: '#/rl', style: 'display:inline-block;margin-top:8px;text-decoration:none' }, '→ ' + t({ en: 'Lesson 4', zh: '第 4 课' })) : null);

  // ---- board card ----
  const rate = slider({ label: s.rate, min: 10, max: 250, step: 5, value: st.rate, digits: 0, unit: ' Hz', help: s.rateHelp, onInput: (v) => (st.rate = v) });
  const cpr = slider({ label: s.cpr, min: 32, max: 4096, step: 8, value: st.cpr, digits: 0, help: s.cprHelp, onInput: (v) => (st.cpr = v) });
  const noise = slider({ label: s.noise, min: 0, max: 0.05, step: 0.001, value: st.noise, digits: 3, onInput: (v) => (st.noise = v) });
  const compute = slider({ label: s.compute, min: 0, max: 40, step: 0.1, value: st.compute, digits: 1, unit: ' ms', onInput: (v) => (st.compute = v) });
  const lag = slider({ label: s.lag, min: 0, max: 150, step: 5, value: st.lag, digits: 0, unit: ' ms', help: s.lagHelp, onInput: (v) => (st.lag = v) });
  const est = el('label.check', el('input', { type: 'checkbox', checked: st.estimate, onchange: (e) => (st.estimate = e.target.checked) }), el('span', s.estimate));
  const q8 = el('label.check', el('input', { type: 'checkbox', onchange: (e) => { st.int8 = e.target.checked; st.run = st.int8 ? quantizeParams(params) : params; } }), el('span', s.int8));
  const presetSel = el('select', { 'aria-label': s.preset, onchange: () => {
    const b = BOARDS[presetSel.value];
    st.preset = presetSel.value;
    rate.value = st.rate = b.rate; cpr.value = st.cpr = b.cpr; compute.value = st.compute = b.compute[policy.kind];
    deploy();
  } }, Object.entries(BOARDS).map(([k, b]) => el('option', { value: k }, t(b.name))));
  const boardCard = el('div.card', el('h3', s.boardCard),
    el('div', { style: 'display:flex;gap:8px;align-items:center;flex-wrap:wrap' }, el('span', s.preset), presetSel),
    rate.node, cpr.node, est, noise.node, compute.node, lag.node, q8);

  // ---- what the board sees ----
  const seesCells = [];
  const grid = el('div', { style: 'display:grid;grid-template-columns:1fr auto auto;gap:3px 14px;font-size:14px' },
    el('span'), el('b', { style: 'color:var(--mut);font-size:12px;text-align:right' }, s.truth), el('b', { style: 'color:var(--coral);font-size:12px;text-align:right' }, s.measured));
  s.rows.forEach((name) => {
    const a = el('span', { style: 'font:13px var(--mono);text-align:right;color:var(--mut)' }), b = el('span', { style: 'font:13px var(--mono);text-align:right' });
    seesCells.push([a, b]);
    grid.append(el('span', name), a, b);
  });

  f.add(tryCard('ai-hardware', TASKS), policyCard, boardCard, el('div.card', el('h3', s.sees), grid), learnCard(t(LEARN)));
  return () => sim.destroy();
}

export default { mount, tasks: TASKS };
