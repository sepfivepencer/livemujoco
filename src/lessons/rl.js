// Lesson 4: AI balance — train a cart-pole policy with Augmented Random Search, live in the browser.
import { Sim } from '../sim.js';
import { el, slider, learnCard, tryCard, Chart } from '../ui.js';
import { t, pick, UI } from '../i18n.js';
import { lessonFrame } from '../frame.js';
import { CARTPOLE_XML, CartPoleTask, act, rng, POLICIES, savePolicy } from '../rl/cartpole.js';

const DEG = 180 / Math.PI;

const S = {
  intro: {
    en: 'Nobody tells this AI how to balance. It gets 1 point for every moment the pole stays up, tries small random changes to its "brain", keeps the changes that score higher, and repeats. Press Train and watch.',
    zh: '没有人告诉这个 AI 怎么平衡。杆子每多立住一刻它就得 1 分。它对自己的"大脑"做小的随机改动，保留得分更高的改动，然后不断重复。点击训练，看看会发生什么。',
  },
  train: { en: 'Train', zh: '训练' },
  pauseTrain: { en: 'Pause training', zh: '暂停训练' },
  resetAI: { en: 'New AI', zh: '新的 AI' },
  watchAI: { en: 'AI drives', zh: 'AI 驾驶' },
  youDrive: { en: 'You drive', zh: '你来驾驶' },
  step1: { en: '1 · Train the AI', zh: '1 · 训练 AI' },
  brain: { en: 'Brain type', zh: '大脑类型' },
  linear: { en: 'Linear (5 numbers)', zh: '线性（5 个数）' },
  mlp: { en: 'Neural network (73 numbers)', zh: '神经网络（73 个数）' },
  trainCond: { en: 'Training world', zh: '训练环境' },
  noise: { en: 'Sensor noise', zh: '传感器噪声' },
  noiseHelp: { en: 'Random error added to every measurement.', zh: '每次测量都加上的随机误差。' },
  latency: { en: 'Delay', zh: '延迟' },
  latencyHelp: { en: 'The motor gets each command this many steps (10 ms each) late.', zh: '电机晚这么多步（每步 10 ms）才收到指令。' },
  randomize: { en: 'Randomize pole weight (±50%) every try', zh: '每次尝试随机改变杆子重量（±50%）' },
  speed: { en: 'Training speed', zh: '训练速度' },
  slow: { en: 'Watchable', zh: '慢速观看' },
  fast: { en: 'Fast', zh: '快速' },
  status: { en: 'Round {i} · score {s} / 1000', zh: '第 {i} 轮 · 得分 {s} / 1000' },
  notTrained: { en: 'Not trained yet: the AI does nothing.', zh: '还没训练：AI 什么也不做。' },
  step2: { en: '2 · Test it in a harder world', zh: '2 · 在更难的环境中测试' },
  testHelp: { en: 'These only change the 3D test, not training. You can also drag the cart or the pole to push it!', zh: '这些只影响 3D 测试，不影响训练。你还可以拖动小车或杆子去推它！' },
  mass: { en: 'Pole weight', zh: '杆子重量' },
  you: { en: 'Your turn', zh: '轮到你了' },
  youHelp: { en: 'Choose "You drive", then hold ← and → (keys or buttons). It is harder than it looks!', zh: '选择"你来驾驶"，然后按住 ← 和 →（键盘或按钮）。比看起来难多了！' },
  inside: { en: 'Inside the AI\'s brain', zh: 'AI 大脑里面' },
  insideLin: {
    en: 'action = tanh(w₁·position + w₂·angle + w₃·speed + w₄·spin + b). Positive weights push the cart toward the side the pole leans.',
    zh: '动作 = tanh(w₁·位置 + w₂·角度 + w₃·速度 + w₄·角速度 + b)。正的权重会把小车推向杆子倾斜的一侧。',
  },
  insideMlp: { en: 'Each square is one number. Blue = positive, red = negative. 12 hidden neurons.', zh: '每个方块是一个数。蓝色为正，红色为负。12 个隐藏神经元。' },
  wNames: { en: ['position', 'angle', 'speed', 'spin', 'bias'], zh: ['位置', '角度', '速度', '角速度', '偏置'] },
  scoreChart: { en: 'Score per training round', zh: '每轮训练得分' },
  score: { en: 'score', zh: '得分' },
  angleChart: { en: 'Pole angle in the 3D test (degrees)', zh: '3D 测试中杆子角度（度）' },
  angle: { en: 'angle', zh: '角度' },
  balanced: { en: 'balanced', zh: '已平衡' },
  best: { en: 'best', zh: '最好' },
  falls: { en: 'falls', zh: '倒下' },
};

const TASKS = [
  { en: 'Press <b>Train</b>. How many rounds until the score reaches about 1000?', zh: '点击<b>训练</b>。大约多少轮后得分能到 1000？' },
  { en: 'Press <b>You drive</b> and try to balance it yourself with ← →. Who is better?', zh: '点<b>你来驾驶</b>，用 ← → 自己试着平衡。谁更厉害？' },
  { en: 'With a trained AI, set test <b>Sensor noise</b> to 0.05 and <b>Delay</b> to 4. Does it still balance?', zh: '用训练好的 AI，把测试的<b>传感器噪声</b>设为 0.05、<b>延迟</b>设为 4。它还能平衡吗？' },
  { en: 'Click <b>New AI</b>, turn on noise, delay and random weight in the <b>Training world</b>, and train again. Is the new AI tougher in the test?', zh: '点<b>新的 AI</b>，在<b>训练环境</b>中打开噪声、延迟和随机重量，再训练一次。新的 AI 在测试中更强吗？' },
  { en: 'Train a <b>Neural network</b> brain. Is it faster or slower than Linear here?', zh: '训练一个<b>神经网络</b>大脑。在这里它比线性的快还是慢？' },
];

const LEARN = {
  en: `<p>This is <b>reinforcement learning</b> (RL): learning from rewards instead of from examples.</p>
<ul>
<li><b>Observation</b>: what the AI sees, 4 numbers: cart position, pole angle, cart speed, pole spin.</li>
<li><b>Action</b>: one number from −1 to 1, the motor force on the cart.</li>
<li><b>Reward</b>: +1 for each 10 ms step the pole is up (minus a little for drifting off-centre). An episode ends when the pole passes 34° or the cart hits the end. Max score: 1000 (10 seconds).</li>
<li><b>Policy</b>: the "brain" that maps observation → action. Here either 5 numbers (linear) or a small neural network.</li>
</ul>
<p><b>Augmented Random Search</b> (Mania et al., 2018) is one of the simplest RL methods: pick 8 random directions to change the numbers, try each direction + and −, and step toward the ones that scored best. No gradients or backpropagation needed, yet it trains MuJoCo robots well.</p>
<p><b>Sim-to-real gap</b>: a policy trained in a perfect simulator can fail on a real robot, where sensors are noisy, motors are late, and parts weigh a bit different. Training with noise, delay and random weights (<b>domain randomization</b>) is how real robot teams make policies that survive the real world.</p>
<p>Bigger RL methods (PPO, SAC) and bigger brains are used for walking robots and hands, often with MuJoCo in Python. See lesson 7.</p>`,
  zh: `<p>这就是<b>强化学习</b>（RL）：从奖励中学习，而不是从示例中学习。</p>
<ul>
<li><b>观测</b>：AI 看到的 4 个数：小车位置、杆子角度、小车速度、杆子角速度。</li>
<li><b>动作</b>：−1 到 1 之间的一个数，表示推小车的电机力。</li>
<li><b>奖励</b>：杆子每立住 10 ms 得 +1（偏离中心会扣一点）。杆子超过 34° 或小车撞到尽头，本轮结束。满分 1000（10 秒）。</li>
<li><b>策略</b>：把观测变成动作的"大脑"。这里是 5 个数（线性）或一个小神经网络。</li>
</ul>
<p><b>增强随机搜索 ARS</b>（Mania 等，2018）是最简单的 RL 方法之一：随机选 8 个改动方向，每个方向都试一下 + 和 −，然后朝得分最好的方向前进。不需要梯度和反向传播，却能很好地训练 MuJoCo 机器人。</p>
<p><b>仿真到现实的差距</b>：在完美仿真里训练的策略，放到真实机器人上可能会失败，因为传感器有噪声、电机有延迟、零件重量也略有不同。在训练中加入噪声、延迟和随机重量（<b>域随机化</b>），正是真实机器人团队让策略在现实世界中存活的方法。</p>
<p>更大的 RL 方法（PPO、SAC）和更大的"大脑"用于行走机器人和机械手，通常在 Python 中配合 MuJoCo 使用。见第 7 课。</p>`,
};

function mount(main, { mj }) {
  const s = pick(S);
  const f = lessonFrame(main, 'rl');
  f.header.append(el('p', s.intro));

  const st = {
    kind: 'linear', params: new Float64Array(POLICIES.linear.size), trained: false, training: false,
    trainCond: { noise: 0, latency: 0, randomize: false }, delay: 120,
    testCond: { noise: 0, latency: 0, mass: 1 },
    driver: 'ai', human: 0, bestSaved: -1, fallenAt: -1, best: 0, falls: 0, iter: 0, score: 0,
  };
  const r = rng((Math.random() * 1e9) | 0);
  let task;

  // ---- charts ----
  const scoreChart = new Chart({ title: s.scoreChart, window: 20, min: 0, max: 1000, series: [{ name: s.score, color: '#1fb57a', width: 2.5 }] });
  const angleChart = new Chart({ title: s.angleChart, window: 8, min: -35, max: 35, series: [{ name: s.angle, color: '#ff5a4e' }] });
  f.dock.append(scoreChart.node, angleChart.node);

  // ---- simulation (3D test) ----
  let lastLog = -1;
  const sim = new Sim(f.viewport, mj, {
    xml: CARTPOLE_XML,
    camera: { pos: [0.3, -2.5, 0.85], target: [0, 0, 0.3] },
    onLoad: (m, d) => { task = new CartPoleTask(mj, m, d); task.reset(r, st.testCond); },
    onReset: () => { task.reset(r, st.testCond); st.fallenAt = -1; },
    onControl: (m, d) => {
      if (st.fallenAt >= 0) { d.ctrl[0] = 0; return; }
      const a = st.driver === 'ai' ? act(st.kind, st.params, task.observe()) : st.human;
      task.applyAction(a);
    },
    onStep: (m, d) => {
      if (st.fallenAt < 0 && task.failed()) { st.fallenAt = d.time; st.falls++; }
      if (st.fallenAt >= 0 && d.time - st.fallenAt > 0.7) { task.reset(r, st.testCond); st.fallenAt = -1; angleChart.clear(); lastLog = -1; }
      if (st.fallenAt < 0) st.best = Math.max(st.best, d.time);
      if (d.time - lastLog >= 0.02 || d.time < lastLog) { lastLog = d.time; angleChart.push(d.time, Math.max(-35, Math.min(35, d.qpos[1] * DEG))); }
    },
    onFrame: (m, d) => {
      scoreChart.draw(); angleChart.draw();
      const up = st.fallenAt < 0 ? d.time : st.fallenAt;
      f.readout.textContent = `${s.balanced} ${up.toFixed(1)} s\n${s.best}     ${st.best.toFixed(1)} s\n${s.falls}    ${st.falls}`;
    },
  });

  // ---- training worker ----
  const worker = new Worker(new URL('../rl/worker.js', import.meta.url), { type: 'module' });
  const statusEl = el('div', { style: 'font-weight:800;margin-top:8px' }, s.notTrained);
  worker.onmessage = ({ data: msg }) => {
    if (msg.type === 'progress') {
      st.params = msg.params; st.trained = true; st.iter = msg.iter; st.score = msg.score;
      if (msg.score >= 300 && msg.score > st.bestSaved) { st.bestSaved = msg.score; savePolicy(st.kind, msg.params, msg.score); }
      scoreChart.window = Math.max(20, msg.iter);
      scoreChart.push(msg.iter, msg.score);
      statusEl.textContent = s.status.replace('{i}', msg.iter).replace('{s}', Math.round(msg.score));
      showBrain();
    } else if (msg.type === 'stopped' && msg.reason === 'max') {
      st.training = false;
      for (const b of trainButtons) b.textContent = s.train;
    }
  };
  const trainBtn = el('button.btn.primary', { onclick: () => setTraining(!st.training) }, s.train);
  function setTraining(on) {
    st.training = on;
    for (const b of trainButtons) b.textContent = on ? s.pauseTrain : s.train;
    if (on) worker.postMessage({ type: 'start', kind: st.kind, cond: { ...st.trainCond }, delay: st.delay, seed: (Math.random() * 1e6) | 0 });
    else worker.postMessage({ type: 'stop' });
  }
  function newAI() {
    if (st.training) setTraining(false);
    worker.postMessage({ type: 'reset' });
    st.params = new Float64Array(POLICIES[st.kind].size); st.trained = false; st.iter = 0; st.bestSaved = -1;
    scoreChart.clear(); scoreChart.window = 20;
    statusEl.textContent = s.notTrained;
    showBrain();
    sim.reset();
  }
  const sendCond = () => worker.postMessage({ type: 'settings', cond: { ...st.trainCond }, delay: st.delay });

  // ---- floating controls ----
  const driverBtns = {
    ai: el('button.btn', { onclick: () => setDriver('ai') }, s.watchAI),
    human: el('button.btn', { onclick: () => setDriver('human') }, s.youDrive),
  };
  function setDriver(dv) {
    st.driver = dv;
    for (const [k, b] of Object.entries(driverBtns)) b.classList.toggle('primary', k === dv);
    padRow.style.display = dv === 'human' ? 'flex' : 'none';
    sim.reset();
  }
  f.float.append(trainBtn, driverBtns.ai, driverBtns.human, el('button.btn', { onclick: () => sim.reset() }, t(UI.reset)));

  // on-screen arrow pad for "You drive"
  const hold = (v) => ({ onpointerdown: (e) => { e.preventDefault(); st.human = v; }, onpointerup: () => (st.human = 0), onpointerleave: () => (st.human = 0) });
  const padRow = el('div', { style: 'position:absolute;bottom:34px;left:50%;transform:translateX(-50%);display:none;gap:12px;z-index:3' },
    el('button.btn.primary', { style: 'font-size:26px;width:76px;height:60px;touch-action:none', ...hold(-1) }, '←'),
    el('button.btn.primary', { style: 'font-size:26px;width:76px;height:60px;touch-action:none', ...hold(1) }, '→'));
  f.viewport.append(padRow);
  const keys = new Set();
  const onKey = (e) => {
    if (st.driver !== 'human' || !['ArrowLeft', 'ArrowRight'].includes(e.key)) return;
    e.preventDefault();
    if (e.type === 'keydown') keys.add(e.key); else keys.delete(e.key);
    st.human = (keys.has('ArrowRight') ? 1 : 0) - (keys.has('ArrowLeft') ? 1 : 0);
  };
  window.addEventListener('keydown', onKey);
  window.addEventListener('keyup', onKey);

  // ---- step 1: training card ----
  const kindSel = el('select', { 'aria-label': s.brain, onchange: () => { st.kind = kindSel.value; newAI(); } },
    el('option', { value: 'linear' }, s.linear), el('option', { value: 'mlp' }, s.mlp));
  const tn = slider({ label: s.noise, min: 0, max: 0.1, step: 0.005, value: 0, digits: 3, help: s.noiseHelp, onInput: (v) => { st.trainCond.noise = v; sendCond(); } });
  const tl = slider({ label: s.latency, min: 0, max: 6, step: 1, value: 0, digits: 0, help: s.latencyHelp, onInput: (v) => { st.trainCond.latency = v; sendCond(); } });
  const trand = el('label.check', el('input', { type: 'checkbox', onchange: (e) => { st.trainCond.randomize = e.target.checked; sendCond(); } }), el('span', s.randomize));
  const speedSel = el('select', { 'aria-label': s.speed, onchange: () => { st.delay = Number(speedSel.value); sendCond(); } },
    el('option', { value: 120 }, s.slow), el('option', { value: 0 }, s.fast));
  const trainCard = el('div.card',
    el('h3', s.step1),
    el('div', { style: 'display:flex;gap:8px;align-items:center;flex-wrap:wrap' }, el('span', s.brain), kindSel),
    el('div.btns', { style: 'margin-top:10px' }, el('button.btn.primary', { onclick: () => setTraining(!st.training) }, s.train), el('button.btn', { onclick: newAI }, s.resetAI)),
    statusEl,
    el('div.kicker', { style: 'margin-top:14px' }, s.trainCond), tn.node, tl.node, trand,
    el('div', { style: 'display:flex;gap:8px;align-items:center;margin-top:8px' }, el('span', s.speed), speedSel));
  const trainButtons = [trainBtn, trainCard.querySelector('.btn.primary')];

  // ---- step 2: test card ----
  const xn = slider({ label: s.noise, min: 0, max: 0.1, step: 0.005, value: 0, digits: 3, onInput: (v) => { st.testCond.noise = v; task.cond = st.testCond; } });
  const xl = slider({ label: s.latency, min: 0, max: 6, step: 1, value: 0, digits: 0, onInput: (v) => { st.testCond.latency = v; sim.reset(); } });
  const xm = slider({ label: s.mass, min: 0.3, max: 3, step: 0.05, value: 1, digits: 2, unit: '×', onInput: (v) => { st.testCond.mass = v; task.setMass(v); } });
  const testCard = el('div.card', el('h3', s.step2), el('p', { style: 'color:var(--mut);font-size:14px' }, s.testHelp), xn.node, xl.node, xm.node,
    el('div.kicker', { style: 'margin-top:12px' }, s.you), el('p', { style: 'color:var(--mut);font-size:14px;margin:0' }, s.youHelp));

  // ---- brain view ----
  const brainBody = el('div');
  function showBrain() {
    const p = st.params;
    if (st.kind === 'linear') {
      const max = Math.max(1, ...Array.from(p, Math.abs));
      brainBody.replaceChildren(el('p', { style: 'color:var(--mut);font-size:14px' }, s.insideLin),
        ...s.wNames.map((name, i) => el('div', { style: 'display:grid;grid-template-columns:70px 1fr 48px;gap:8px;align-items:center;font-size:14px;margin:3px 0' },
          el('span', name),
          el('div', { style: 'position:relative;height:10px;background:var(--soft);border-radius:9px' },
            el('div', { style: `position:absolute;top:0;bottom:0;border-radius:9px;background:${p[i] >= 0 ? 'var(--sky)' : 'var(--coral)'};${p[i] >= 0 ? 'left:50%' : 'right:50%'};width:${(Math.abs(p[i]) / max) * 50}%` })),
          el('b', { style: 'font:12px var(--mono);text-align:right' }, p[i].toFixed(2)))));
    } else {
      const max = Math.max(0.5, ...Array.from(p, Math.abs));
      brainBody.replaceChildren(el('p', { style: 'color:var(--mut);font-size:14px' }, s.insideMlp),
        el('div', { style: 'display:grid;grid-template-columns:repeat(12,1fr);gap:2px' }, Array.from(p, (v) => el('span', {
          title: v.toFixed(2),
          style: `aspect-ratio:1;border-radius:3px;background:${v >= 0 ? '#3d8bfd' : '#ff5a4e'};opacity:${0.12 + 0.88 * Math.min(1, Math.abs(v) / max)}`,
        }))));
    }
  }
  showBrain();

  setDriver('ai');
  f.add(tryCard('rl', TASKS), trainCard, testCard, el('div.card', el('h3', s.inside), brainBody), learnCard(t(LEARN)));

  return () => {
    worker.terminate();
    window.removeEventListener('keydown', onKey);
    window.removeEventListener('keyup', onKey);
    sim.destroy();
  };
}

export default { mount, tasks: TASKS };
