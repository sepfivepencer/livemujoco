// Lesson 7: Next steps — where to go after LiveMuJoCo (no simulation on this page).
import { el } from '../ui.js';
import { t, pick } from '../i18n.js';
import { LESSONS } from '../lessons.js';

const S = {
  title: { en: 'Next steps', zh: '下一步' },
  lede: {
    en: 'You have used a real physics engine, tuned a controller, solved inverse kinematics, trained an AI and run it on a (virtual) board. Here is where to go next.',
    zh: '你已经用过真正的物理引擎、调过控制器、解过逆运动学、训练过 AI，并把它跑在（虚拟）开发板上。下面是接下来可以去的地方。',
  },
  recap: { en: 'What you learned', zh: '你学到了什么' },
  sim: { en: 'Go deeper in simulation and AI', zh: '深入仿真和 AI' },
  hw: { en: 'Real hardware, when you are ready', zh: '准备好后，换成真实硬件' },
  hwLede: {
    en: 'Every virtual part in lesson 5 has a cheap real version. This starter kit costs roughly the price of a book:',
    zh: '第 5 课里的每个虚拟零件都有便宜的真实版本。这套入门零件大约一本书的价格：',
  },
  python: { en: 'The same thing in Python', zh: '用 Python 做同样的事' },
  pythonLede: {
    en: 'Most robot learning research uses MuJoCo from Python. This opens a window with the lesson 1 pendulum:',
    zh: '大多数机器人学习研究在 Python 中使用 MuJoCo。下面的代码会打开一个窗口，显示第 1 课的摆锤：',
  },
  copy: { en: 'Copy', zh: '复制' },
  copied: { en: 'Copied ✓', zh: '已复制 ✓' },
};

const LINKS = [
  { name: 'MuJoCo documentation', url: 'https://mujoco.readthedocs.io/', en: 'The official docs: MJCF reference, programming guide, and the Python bindings.', zh: '官方文档：MJCF 参考、编程指南和 Python 接口。' },
  { name: 'MuJoCo Menagerie', url: 'https://github.com/google-deepmind/mujoco_menagerie', en: 'Ready-made models of real robots: arms, quadruped dogs, humanoids, hands. Paste one into the Playground to explore.', zh: '真实机器人的现成模型：机械臂、四足机器狗、人形机器人、灵巧手。' },
  { name: 'MuJoCo Playground', url: 'https://github.com/google-deepmind/mujoco_playground', en: 'GPU-accelerated robot learning: train walking and manipulation policies in minutes.', zh: 'GPU 加速的机器人学习：几分钟内训练行走和操作策略。' },
  { name: 'Gymnasium', url: 'https://gymnasium.farama.org/', en: 'The standard RL environment interface, with MuJoCo tasks like Hopper, Ant and Humanoid.', zh: '标准的强化学习环境接口，包含 Hopper、Ant、Humanoid 等 MuJoCo 任务。' },
  { name: 'Stable-Baselines3', url: 'https://stable-baselines3.readthedocs.io/', en: 'Reliable PPO and SAC implementations. Train a Gymnasium MuJoCo task in a few lines.', zh: '可靠的 PPO 和 SAC 实现，几行代码就能训练 Gymnasium 的 MuJoCo 任务。' },
  { name: 'LeRobot', url: 'https://github.com/huggingface/lerobot', en: 'Hugging Face\'s library for real low-cost robot arms: record demos, train policies, run them on hardware.', zh: 'Hugging Face 的真实低成本机械臂库：录制示范、训练策略、在硬件上运行。' },
  { name: 'ROS 2', url: 'https://docs.ros.org/', en: 'The software framework most real robots use to connect sensors, planners and motors.', zh: '大多数真实机器人用来连接传感器、规划器和电机的软件框架。' },
  { name: 'Wokwi', url: 'https://wokwi.com/', en: 'An online Arduino and ESP32 simulator: practise real Arduino C++ with virtual parts, still with no hardware.', zh: '在线 Arduino 和 ESP32 模拟器：用虚拟零件练习真正的 Arduino C++，同样不需要硬件。' },
];

const KIT = [
  { en: 'ESP32 dev board (or Arduino Uno)', zh: 'ESP32 开发板（或 Arduino Uno）', v: { en: 'the board', zh: '开发板' } },
  { en: '2 × SG90 micro servos + a pan-tilt bracket', zh: '2 个 SG90 微型舵机 + 云台支架', v: { en: 'servo1, servo2', zh: 'servo1、servo2' } },
  { en: '10 kΩ potentiometer', zh: '10 kΩ 电位器', v: { en: 'knob A0', zh: '旋钮 A0' } },
  { en: 'Push button', zh: '按钮', v: { en: 'BUTTON', zh: 'BUTTON' } },
  { en: 'HC-SR04 ultrasonic or VL53L0X laser distance sensor', zh: 'HC-SR04 超声波或 VL53L0X 激光测距传感器', v: { en: 'distanceCm()', zh: 'distanceCm()' } },
  { en: 'MPU-6050 IMU', zh: 'MPU-6050 IMU', v: { en: 'imu.pitch()', zh: 'imu.pitch()' } },
  { en: 'LED + 220 Ω resistor, breadboard, jumper wires', zh: 'LED + 220 Ω 电阻、面包板、杜邦线', v: { en: 'LED', zh: 'LED' } },
  { en: 'Separate 5 V supply for the servos', zh: '舵机单独的 5 V 电源', v: { en: 'keeps the board from resetting', zh: '防止开发板重启' } },
];

const PY = `# pip install mujoco
import mujoco
import mujoco.viewer

XML = """
<mujoco>
  <worldbody>
    <geom type="plane" size="2 2 0.1"/>
    <body pos="0 0 1.1" euler="0 60 0">
      <joint type="hinge" axis="0 1 0"/>
      <geom type="capsule" fromto="0 0 0 0 0 -0.8" size="0.02"/>
      <geom type="sphere" pos="0 0 -0.8" size="0.1" rgba="0.24 0.55 0.99 1"/>
    </body>
  </worldbody>
</mujoco>
"""

model = mujoco.MjModel.from_xml_string(XML)
data = mujoco.MjData(model)

with mujoco.viewer.launch_passive(model, data) as viewer:
    while viewer.is_running():
        mujoco.mj_step(model, data)
        viewer.sync()
`;

function mount(main) {
  const s = pick(S);
  const copyBtn = el('button.btn', {
    onclick: async () => {
      try { await navigator.clipboard.writeText(PY); copyBtn.textContent = s.copied; } catch { /* clipboard blocked */ }
      setTimeout(() => (copyBtn.textContent = s.copy), 1500);
    },
  }, s.copy);

  main.replaceChildren(
    el('header.hero', el('div.in', el('div', el('h1', s.title), el('p', s.lede)), el('div'))),
    el('div.wrap',
      el('h2', s.recap),
      el('div.path', LESSONS.slice(0, 6).map((l, i) => el('a', { href: `#/${l.id}` }, el('b', `${i + 1} · ${t(l.title)}`), el('span', t(l.blurb))))),

      el('h2', s.sim),
      el('div.path', LINKS.map((l) => el('a', { href: l.url, target: '_blank', rel: 'noopener' }, el('b', l.name + ' ↗'), el('span', t(l))))),

      el('h2', s.hw),
      el('p', { style: 'color:var(--mut);max-width:70ch' }, s.hwLede),
      el('div', { style: 'display:grid;gap:8px;max-width:820px' }, KIT.map((k) => el('div', {
        style: 'display:grid;grid-template-columns:minmax(0,1fr) auto;gap:12px;background:var(--soft);border-radius:14px;padding:10px 14px;align-items:center',
      }, el('span', { style: 'font-weight:700' }, t(k)), el('code', t(k.v))))),

      el('h2', s.python),
      el('p', { style: 'color:var(--mut);max-width:70ch' }, s.pythonLede),
      el('div', { style: 'position:relative;max-width:820px' },
        el('pre', { style: 'background:#16181d;color:#e7e9ee;border-radius:14px;padding:14px;overflow-x:auto;font:13px/1.5 var(--mono);margin:0' }, PY),
        el('div', { style: 'position:absolute;top:10px;right:10px' }, copyBtn)),
    ),
  );
  return null;
}

export default { mount, tasks: [] };
