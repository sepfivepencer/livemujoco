// Lesson 1: Physics playground — what a simulator is, the MJCF file, time step, gravity, contacts.
import { Sim } from '../sim.js';
import { el, slider, learnCard, tryCard } from '../ui.js';
import { t, pick, UI } from '../i18n.js';
import { lessonFrame } from '../frame.js';
import { PRESETS } from '../models/playground.js';

const S = {
  intro: {
    en: 'A physics engine moves the world forward in tiny time steps. Each step it works out forces, contacts and joint limits, then updates every position and speed. Drag things with the mouse and watch it react.',
    zh: '物理引擎把世界按很小的时间步向前推进。每一步它都会计算力、接触和关节限制，然后更新每个位置和速度。用鼠标拖动物体，看它如何反应。',
  },
  world: { en: 'World settings', zh: '世界设置' },
  gravity: { en: 'Gravity (m/s²)', zh: '重力 (m/s²)' },
  gravityHelp: { en: 'Earth −9.81 · Moon −1.62 · Mars −3.71', zh: '地球 −9.81 · 月球 −1.62 · 火星 −3.71' },
  speed: { en: 'Playback speed', zh: '播放速度' },
  presets: { en: 'Moon', zh: '月球' },
  earth: { en: 'Earth', zh: '地球' },
  robotFile: { en: 'Robot file (MJCF)', zh: '机器人文件（MJCF）' },
  scene: { en: 'Scene', zh: '场景' },
  reload: { en: 'Reload', zh: '重新加载' },
  loaded: { en: 'Loaded ✓', zh: '已加载 ✓' },
  editHelp: {
    en: 'This XML file describes the whole world. Change a number, then press Reload.',
    zh: '这个 XML 文件描述了整个世界。改一个数字，然后点击重新加载。',
  },
  info: { en: 'Model', zh: '模型' },
  bodies: { en: 'bodies', zh: '刚体' },
  joints: { en: 'joints', zh: '关节' },
  dof: { en: 'degrees of freedom', zh: '自由度' },
  geoms: { en: 'shapes (geoms)', zh: '形状 (geom)' },
  timestep: { en: 'time step', zh: '时间步长' },
};

const TASKS = [
  { en: 'Drag a box under the swinging blue ball and let them crash.', zh: '把一个方块拖到摆动的蓝色小球下面，让它们撞在一起。' },
  { en: 'Press <b>Moon</b>. Does the pendulum swing slower or faster? Why?', zh: '点击<b>月球</b>。摆锤摆得更慢还是更快？为什么？' },
  { en: 'Open <b>Double pendulum</b>. Press Reset a few times, then drag it a tiny bit. Does it ever repeat the same path?', zh: '打开<b>双摆</b>。多按几次重置，再轻轻拖动一下。它会重复同样的轨迹吗？' },
  { en: 'In the robot file, make the pendulum rod twice as long (change <code>-0.8</code> to <code>-1.2</code> in two places) and Reload.', zh: '在机器人文件中把摆杆加长（把两处 <code>-0.8</code> 改成 <code>-1.2</code>），然后重新加载。' },
];

const LEARN = {
  en: `<p><b>MJCF</b> is MuJoCo's XML format. The main parts:</p>
<ul>
<li><code>&lt;body&gt;</code>: a rigid part with mass. Bodies nest inside each other like a tree.</li>
<li><code>&lt;joint&gt;</code>: how a body may move relative to its parent: <code>hinge</code> (rotate), <code>slide</code>, <code>ball</code>, or <code>freejoint</code> (fly freely).</li>
<li><code>&lt;geom&gt;</code>: the shape used for collisions, mass and drawing: sphere, capsule, box, cylinder, plane, mesh.</li>
<li><code>&lt;actuator&gt;</code>: motors (you will meet them in lesson 2).</li>
</ul>
<p><b>Degrees of freedom</b>: a hinge adds 1, a ball joint 3, a free joint 6. Robots are described by these numbers: the joint positions <code>qpos</code> and speeds <code>qvel</code>.</p>
<p><b>Time step</b>: smaller steps are more accurate but slower. Real robot controllers also run in steps, often 100 to 1000 times per second.</p>`,
  zh: `<p><b>MJCF</b> 是 MuJoCo 的 XML 格式。主要部分：</p>
<ul>
<li><code>&lt;body&gt;</code>：有质量的刚体。刚体可以像树一样互相嵌套。</li>
<li><code>&lt;joint&gt;</code>：刚体相对父刚体怎样运动：<code>hinge</code>（转动）、<code>slide</code>（滑动）、<code>ball</code>（球铰）或 <code>freejoint</code>（自由运动）。</li>
<li><code>&lt;geom&gt;</code>：用于碰撞、质量和绘制的形状：球、胶囊、方块、圆柱、平面、网格。</li>
<li><code>&lt;actuator&gt;</code>：电机（第 2 课会用到）。</li>
</ul>
<p><b>自由度</b>：一个 hinge 是 1，ball 是 3，freejoint 是 6。机器人的状态就是这些数字：关节位置 <code>qpos</code> 和速度 <code>qvel</code>。</p>
<p><b>时间步长</b>：步长越小越精确，但越慢。真实机器人的控制器也是一步一步运行的，通常每秒 100 到 1000 次。</p>`,
};

function mount(main, { mj }) {
  const s = pick(S);
  const f = lessonFrame(main, 'playground');
  f.header.append(el('p', s.intro));

  let gravity = -9.81;
  let preset = PRESETS[0];
  const sim = new Sim(f.viewport, mj, {
    xml: preset.xml,
    camera: preset.camera,
    onLoad: (m) => { m.opt.gravity[2] = gravity; },
    onFrame: (m, d) => {
      f.readout.textContent = `t   = ${d.time.toFixed(2)} s\ncontacts = ${d.ncon}`;
    },
  });

  // --- floating play controls ---
  const playBtn = el('button.btn.primary', { onclick: () => { sim.paused = !sim.paused; playBtn.textContent = t(sim.paused ? UI.play : UI.pause); } }, t(UI.pause));
  f.float.append(
    playBtn,
    el('button.btn', { onclick: () => sim.reset() }, t(UI.reset)),
    el('button.btn', { onclick: () => { sim.paused = true; playBtn.textContent = t(UI.play); sim.step(); } }, t(UI.step)),
  );

  // --- world settings ---
  const g = slider({ label: s.gravity, min: -20, max: 0, step: 0.01, value: gravity, digits: 2, help: s.gravityHelp,
    onInput: (v) => { gravity = v; if (sim.model) sim.model.opt.gravity[2] = v; } });
  const setG = (v) => { g.value = v; gravity = v; sim.model.opt.gravity[2] = v; };
  const sp = slider({ label: s.speed, min: 0.1, max: 2, step: 0.05, value: 1, digits: 2, unit: '×', onInput: (v) => (sim.speed = v) });
  const worldCard = el('div.card', el('h3', s.world), g.node,
    el('div.btns', el('button.btn', { onclick: () => setG(-9.81) }, s.earth), el('button.btn', { onclick: () => setG(-1.62) }, s.presets)),
    sp.node);

  // --- model info ---
  const info = el('div.kv');
  const showInfo = () => {
    const m = sim.model;
    info.replaceChildren(...[
      [s.bodies, m.nbody - 1], [s.joints, m.njnt], [s.dof, m.nv], [s.geoms, m.ngeom], [s.timestep, `${m.opt.timestep} s`],
    ].flatMap(([k, v]) => [el('span', k), el('span', String(v))]));
  };
  showInfo();

  // --- editor ---
  const ta = el('textarea.code', { spellcheck: false, value: preset.xml });
  const msg = el('div');
  const reload = () => {
    try {
      sim.load(ta.value);
      showInfo();
      msg.className = 'ok'; msg.textContent = s.loaded;
    } catch (e) {
      msg.className = 'error'; msg.textContent = e.message;
    }
  };
  ta.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); reload(); }
    if (e.key === 'Tab') { e.preventDefault(); ta.setRangeText('  ', ta.selectionStart, ta.selectionEnd, 'end'); }
  });
  const select = el('select', { 'aria-label': s.scene, onchange: () => {
    preset = PRESETS.find((p) => p.id === select.value);
    ta.value = preset.xml;
    reload();
    sim.setCamera(preset.camera);
  } }, PRESETS.map((p) => el('option', { value: p.id }, t(p.name))));
  const editCard = el('div.card',
    el('h3', s.robotFile),
    el('div.row', { style: 'display:flex;gap:8px;align-items:center;margin-bottom:8px' }, el('span', s.scene), select),
    el('p', { style: 'color:var(--mut);font-size:14px' }, s.editHelp),
    ta,
    el('div.btns', { style: 'margin-top:8px' }, el('button.btn.primary', { onclick: reload }, s.reload + '  (Ctrl+Enter)')),
    msg);

  f.add(tryCard('playground', TASKS), worldCard, el('div.card', el('h3', s.info), info), editCard, learnCard(t(LEARN)));
  return () => sim.destroy();
}

export default { mount, tasks: TASKS };
