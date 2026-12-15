// Lesson 5: Virtual hardware lab — a pretend microcontroller runs your little program,
// reads a knob, a button, a distance sensor and an IMU, and drives two servos and an LED
// on a simulated pan-tilt turret.
import { Sim } from '../sim.js';
import { el, slider, learnCard, tryCard, Chart } from '../ui.js';
import { t, pick, UI } from '../i18n.js';
import { lessonFrame } from '../frame.js';
import { HW_XML } from '../models/hardware.js';
import { idOf } from '../engine.js';

const DEG = 180 / Math.PI;

const SKETCHES = [
  {
    id: 'knob', name: { en: 'Knob → servo', zh: '旋钮 → 舵机' },
    code: `// Turn the knob and the turret follows.
// loop() runs again and again, like on a real Arduino.

function setup() {
  print("Hello from the virtual board!");
}

function loop() {
  const knob = analogRead(A0);                 // 0 … 1023
  const angle = map(knob, 0, 1023, 0, 180);    // 0 … 180 degrees
  servo1.write(angle);
  print(knob, Math.round(angle));
}
`,
  },
  {
    id: 'blink', name: { en: 'Blink the LED', zh: 'LED 闪烁' },
    code: `// The "hello world" of hardware: blink an LED.
// There is no delay(): use millis() to know the time.

let on = false;
let last = 0;

function loop() {
  if (millis() - last > 500) {
    on = !on;
    digitalWrite(LED, on ? HIGH : LOW);
    last = millis();
    print(on ? 1 : 0);
  }
}
`,
  },
  {
    id: 'radar', name: { en: 'Radar sweep', zh: '雷达扫描' },
    code: `// Sweep left and right and measure the distance: a radar!
// Look at the Radar card to see what it finds.

let angle = 0;
let dir = 1;

function loop() {
  angle += dir * 2;
  if (angle >= 180 || angle <= 0) dir = -dir;
  servo1.write(angle);

  const d = distanceCm();          // -1 means "nothing in range"
  digitalWrite(LED, d > 0 && d < 40 ? HIGH : LOW);
  print(angle, d);
}
`,
  },
  {
    id: 'closest', name: { en: 'Point at the closest thing', zh: '指向最近的物体' },
    code: `// Scan once, remember where the closest object was, then point at it.

let angle = 0, best = 999, bestAngle = 90, scanning = true;

function loop() {
  if (scanning) {
    angle += 1;
    servo1.write(angle);
    const d = distanceCm();
    if (d > 0 && d < best) { best = d; bestAngle = angle; }
    if (angle >= 180) {
      scanning = false;
      print("closest:", best.toFixed(1), "cm at", bestAngle, "deg");
    }
  } else {
    servo1.write(bestAngle);
    digitalWrite(LED, HIGH);
  }
}
`,
  },
  {
    id: 'imu', name: { en: 'IMU: measure the tilt', zh: 'IMU：测量倾角' },
    code: `// The knob tilts the head with servo2. The IMU measures the real tilt.
// Compare the two numbers in the plotter: they are not exactly equal!

function loop() {
  const wanted = map(analogRead(A0), 0, 1023, 30, 150);  // servo degrees
  servo2.write(wanted);
  print(wanted - 90, imu.pitch().toFixed(1));            // both in degrees from level
}
`,
  },
];

const S = {
  intro: {
    en: 'No parts to buy: this is a virtual microcontroller board. Your program reads a knob, a button, a distance sensor and a tilt sensor (IMU), and moves two servos and an LED on the 3D robot.',
    zh: '不用买零件：这是一块虚拟单片机开发板。你的程序可以读取旋钮、按钮、距离传感器和倾角传感器（IMU），并控制 3D 机器人上的两个舵机和一个 LED。',
  },
  board: { en: 'Your board', zh: '你的开发板' },
  knob: { en: 'Knob (A0)', zh: '旋钮 (A0)' },
  button: { en: 'Button (pin 2)', zh: '按钮（2 号引脚）' },
  press: { en: 'Hold to press', zh: '按住' },
  led: { en: 'LED (pin 13)', zh: 'LED（13 号引脚）' },
  program: { en: 'Program', zh: '程序' },
  example: { en: 'Example', zh: '示例' },
  upload: { en: 'Upload & run', zh: '上传并运行' },
  stop: { en: 'Stop', zh: '停止' },
  running: { en: 'Running', zh: '运行中' },
  stopped: { en: 'Stopped', zh: '已停止' },
  rate: { en: 'Loop rate', zh: '循环频率' },
  servoSpeed: { en: 'Servo speed', zh: '舵机速度' },
  servoHelp: { en: 'A cheap SG90 servo turns about 600°/s with no load.', zh: '便宜的 SG90 舵机空载时大约 600°/秒。' },
  noise: { en: 'Sensor noise', zh: '传感器噪声' },
  serial: { en: 'Serial monitor', zh: '串口监视器' },
  plotter: { en: 'Serial plotter (numbers you print)', zh: '串口绘图仪（你打印的数字）' },
  radar: { en: 'Radar view', zh: '雷达视图' },
  radarHelp: { en: 'Each dot is one distance reading, placed at the turret\'s real angle.', zh: '每个点是一次距离读数，画在转台的实际角度上。' },
  api: { en: 'What your program can use', zh: '程序可以使用的功能' },
  clear: { en: 'Clear', zh: '清空' },
};

const API_HELP = {
  en: `<ul>
<li><code>analogRead(A0)</code> → knob, 0 to 1023</li>
<li><code>digitalRead(BUTTON)</code> → <code>HIGH</code> while you hold the button</li>
<li><code>digitalWrite(LED, HIGH)</code> / <code>LOW</code></li>
<li><code>servo1.write(deg)</code> base, <code>servo2.write(deg)</code> head, 0 to 180 (90 = middle)</li>
<li><code>distanceCm()</code> → distance sensor in cm, or −1 if nothing within 2 m</li>
<li><code>imu.pitch()</code> → head tilt in degrees, <code>imu.turnRate()</code> → °/s</li>
<li><code>print(a, b, …)</code> → serial monitor; numbers also go to the plotter</li>
<li><code>millis()</code>, <code>map(x, inLo, inHi, outLo, outHi)</code>, <code>constrain(x, lo, hi)</code></li>
</ul>`,
  zh: `<ul>
<li><code>analogRead(A0)</code> → 旋钮，0 到 1023</li>
<li><code>digitalRead(BUTTON)</code> → 按住按钮时为 <code>HIGH</code></li>
<li><code>digitalWrite(LED, HIGH)</code> / <code>LOW</code></li>
<li><code>servo1.write(角度)</code> 底座，<code>servo2.write(角度)</code> 头部，0 到 180（90 = 中间）</li>
<li><code>distanceCm()</code> → 距离传感器（厘米），2 米内没有物体时为 −1</li>
<li><code>imu.pitch()</code> → 头部倾角（度），<code>imu.turnRate()</code> → 角速度（°/秒）</li>
<li><code>print(a, b, …)</code> → 串口监视器；数字也会画到绘图仪上</li>
<li><code>millis()</code>、<code>map(x, 输入低, 输入高, 输出低, 输出高)</code>、<code>constrain(x, 低, 高)</code></li>
</ul>`,
};

const TASKS = [
  { en: 'Run <b>Knob → servo</b> and turn the knob. Watch the numbers in the serial monitor.', zh: '运行<b>旋钮 → 舵机</b>，转动旋钮，看串口监视器里的数字。' },
  { en: 'Run <b>Radar sweep</b>. How many objects can you find in the Radar view?', zh: '运行<b>雷达扫描</b>。你能在雷达视图里找到几个物体？' },
  { en: 'Set <b>Servo speed</b> to 60°/s and run <b>Point at the closest thing</b>. Is the answer still right? Why not?', zh: '把<b>舵机速度</b>设为 60°/秒，运行<b>指向最近的物体</b>。结果还对吗？为什么？' },
  { en: 'Run <b>IMU: measure the tilt</b>. Why are the two lines in the plotter not exactly the same?', zh: '运行<b>IMU：测量倾角</b>。为什么绘图仪里的两条线不完全一样？' },
  { en: 'Change any program so the LED turns on while you hold the <b>button</b>. Hint: <code>digitalRead(BUTTON)</code>.', zh: '修改任意程序，让你按住<b>按钮</b>时 LED 亮起。提示：<code>digitalRead(BUTTON)</code>。' },
];

const LEARN = {
  en: `<p>A <b>microcontroller</b> (Arduino, ESP32, Raspberry Pi Pico) is a tiny computer that runs one program forever: read sensors → decide → drive actuators. This virtual board does the same, but its "wires" go to the 3D simulation.</p>
<ul>
<li><b>Analog input</b>: the knob is a potentiometer. A 10-bit ADC turns its voltage into 0…1023.</li>
<li><b>Servo</b>: a motor with its own small controller inside. You send an angle; it turns there as fast as it can (its speed is limited!).</li>
<li><b>Distance sensor</b>: like an ultrasonic HC-SR04 or a laser ToF sensor. Here it is a MuJoCo <code>rangefinder</code>: a ray from the sensor head.</li>
<li><b>IMU</b>: an accelerometer and gyroscope (like an MPU-6050). Tilt comes from the direction of gravity: <code>pitch = atan2(ax, az)</code>.</li>
<li><b>Loop rate</b>: how many times per second <code>loop()</code> runs. Real boards: 50–1000 Hz.</li>
</ul>
<p>Real sensors are noisy and real motors are slow and weak. Robots must be designed for that. That is the main lesson of hardware, and you will feel it again in lesson 6 when an AI runs on this board.</p>
<p>When you get a real board later, the code looks almost the same in Arduino C++: <code>analogRead</code>, <code>digitalWrite</code>, <code>Servo.write</code>, <code>Serial.print</code>.</p>`,
  zh: `<p><b>单片机</b>（Arduino、ESP32、树莓派 Pico）是一台只运行一个程序的小电脑：读取传感器 → 做决定 → 驱动执行器，永远循环。这块虚拟开发板也是一样，只是它的"导线"连到了 3D 仿真里。</p>
<ul>
<li><b>模拟输入</b>：旋钮是一个电位器。10 位 ADC 把电压变成 0…1023。</li>
<li><b>舵机</b>：内部自带小控制器的电机。你发送一个角度，它会尽快转过去（但速度有限！）。</li>
<li><b>距离传感器</b>：类似超声波 HC-SR04 或激光 ToF 传感器。这里用的是 MuJoCo 的 <code>rangefinder</code>：从传感器头发出的一条射线。</li>
<li><b>IMU</b>：加速度计和陀螺仪（类似 MPU-6050）。倾角来自重力方向：<code>pitch = atan2(ax, az)</code>。</li>
<li><b>循环频率</b>：<code>loop()</code> 每秒运行多少次。真实开发板通常是 50–1000 Hz。</li>
</ul>
<p>真实的传感器有噪声，真实的电机又慢又弱，机器人必须为此而设计。这是硬件最重要的一课，第 6 课让 AI 跑在这块板子上时你会再次体会到。</p>
<p>以后拿到真实开发板，用 Arduino C++ 写的代码几乎一样：<code>analogRead</code>、<code>digitalWrite</code>、<code>Servo.write</code>、<code>Serial.print</code>。</p>`,
};

/** The pretend microcontroller: compiles a sketch and runs loop() at a fixed rate in sim time. */
class Board {
  constructor(io) {
    this.io = io;
    this.running = false;
    this.rate = 50;
  }

  upload(code) {
    const io = this.io;
    const api = {
      A0: 'A0', LED: 13, BUTTON: 2, HIGH: 1, LOW: 0,
      analogRead: (pin) => (pin === 'A0' || pin === 0 ? io.readKnob() : 0),
      digitalRead: (pin) => (pin === 2 ? io.readButton() : 0),
      digitalWrite: (pin, v) => { if (pin === 13) io.setLed(!!v); },
      servo1: { write: (deg) => io.servoWrite(0, deg), read: () => io.servoRead(0) },
      servo2: { write: (deg) => io.servoWrite(1, deg), read: () => io.servoRead(1) },
      distanceCm: () => io.distanceCm(),
      imu: { pitch: () => io.imuPitch(), turnRate: () => io.imuTurnRate() },
      print: (...a) => io.print(a),
      println: (...a) => io.print(a),
      millis: () => Math.floor(io.time() * 1000),
      map: (x, a, b, c, d) => c + ((x - a) * (d - c)) / (b - a),
      constrain: (x, lo, hi) => Math.min(hi, Math.max(lo, x)),
      delay: () => { throw new Error('delay() is not available: loop() already runs again and again. Use millis() to wait.'); },
    };
    const names = Object.keys(api);
    // The learner's own code, run in their own browser.
    const factory = new Function(...names, `"use strict";\n${code}\n;return { setup: typeof setup === 'function' ? setup : null, loop: typeof loop === 'function' ? loop : null };`);
    const prog = factory(...names.map((n) => api[n]));
    if (!prog.loop) throw new Error('Your program needs a function called loop().');
    this.prog = prog;
    this.next = io.time();
    this.running = true;
    prog.setup?.();
  }

  /** Called every physics step; runs loop() when its time has come. */
  tick(time) {
    if (!this.running) return;
    let n = 0;
    while (time >= this.next && n++ < 5) {
      this.prog.loop();
      this.next += 1 / this.rate;
    }
    if (time > this.next + 1) this.next = time; // fell far behind (e.g. after a pause)
  }
}

function mount(main, { mj }) {
  const s = pick(S);
  const f = lessonFrame(main, 'hardware');
  f.header.append(el('p', s.intro));

  const st = { knob: 512, button: 0, led: false, target: [90, 90], cmd: [90, 90], speed: 600, noise: 1 };
  let ids;
  const r = () => (Math.random() + Math.random() + Math.random() - 1.5) * 1.4; // ~N(0,1)

  // ---- serial monitor + plotter ----
  const lines = [];
  const logEl = el('pre', { style: 'margin:0;padding:8px 12px;height:110px;overflow-y:auto;background:#16181d;color:#7ee0a8;font:12px/1.45 var(--mono)' });
  let logDirty = false;
  const plot = new Chart({ title: s.plotter, window: 10, series: [{ name: '1', color: '#3d8bfd' }, { name: '2', color: '#ff5a4e' }, { name: '3', color: '#1fb57a' }] });
  const io = {
    time: () => sim.data.time,
    readKnob: () => Math.max(0, Math.min(1023, Math.round(st.knob + r() * st.noise))),
    readButton: () => st.button,
    setLed: (on) => { st.led = on; },
    servoWrite: (i, deg) => { st.target[i] = Math.max(0, Math.min(180, Number(deg) || 0)); },
    servoRead: (i) => st.target[i],
    distanceCm: () => {
      const d = sim.data.sensordata[ids.dist];
      if (d < 0 || d > 2) return -1;
      return Math.round((d * 100 + r() * 0.6 * st.noise) * 10) / 10;
    },
    imuPitch: () => {
      const a = sim.data.sensordata.subarray(ids.acc, ids.acc + 3);
      return Math.atan2(a[0] + r() * 0.08 * st.noise, a[2]) * DEG;
    },
    imuTurnRate: () => sim.data.sensordata[ids.gyro + 2] * DEG + r() * 0.5 * st.noise,
    print: (args) => {
      const text = args.map((a) => (typeof a === 'number' ? String(Math.round(a * 1000) / 1000) : String(a))).join(' ');
      lines.push(text);
      if (lines.length > 200) lines.shift();
      logDirty = true;
      const nums = args.filter((a) => typeof a === 'number' || (typeof a === 'string' && a.trim() !== '' && !isNaN(a))).map(Number).slice(0, 3);
      if (nums.length && !args.some((a) => typeof a === 'string' && isNaN(a))) {
        while (nums.length < 3) nums.push(NaN);
        plot.push(sim.data.time, ...nums);
      }
    },
  };
  const board = new Board(io);

  // ---- radar ----
  const radar = el('canvas', { style: 'width:100%;height:170px;display:block' });
  const dots = [];

  // ---- simulation ----
  let ledMesh;
  const sim = new Sim(f.viewport, mj, {
    xml: HW_XML,
    camera: { pos: [-0.75, -0.55, 1.05], target: [0.15, 0.05, 0.05] },
    onLoad: (m) => {
      ids = {
        dist: m.sensor_adr[idOf(mj, m, 'sensor', 'distance')],
        acc: m.sensor_adr[idOf(mj, m, 'sensor', 'accel')],
        gyro: m.sensor_adr[idOf(mj, m, 'sensor', 'gyro')],
        led: idOf(mj, m, 'geom', 'led'),
      };
    },
    onReset: () => { st.target = [90, 90]; st.cmd = [90, 90]; board.next = 0; },
    onControl: (m, d) => {
      board.tick(d.time);
      // servo speed limit: move the internal set-point toward the target
      const maxStep = st.speed * m.opt.timestep;
      for (let i = 0; i < 2; i++) {
        const diff = st.target[i] - st.cmd[i];
        st.cmd[i] += Math.max(-maxStep, Math.min(maxStep, diff));
      }
      d.ctrl[0] = (st.cmd[0] - 90) / DEG;
      d.ctrl[1] = Math.max(-60, Math.min(60, st.cmd[1] - 90)) / DEG;
    },
    onStep: (m, d) => {
      if (Math.round(d.time / m.opt.timestep) % 10) return;
      const dist = d.sensordata[ids.dist];
      if (dist > 0 && dist < 1.2) {
        dots.push({ a: d.qpos[0], dist, tilt: d.qpos[1], t: performance.now() });
        if (dots.length > 600) dots.shift();
      }
    },
    onFrame: () => {
      if (!ledMesh) ledMesh = sim.geomMeshes[ids.led];
      if (ledMesh) {
        ledMesh.material.color.set(st.led ? 0xff3b30 : 0x5a1a1a);
        ledMesh.material.emissive.set(st.led ? 0xff2a1a : 0x000000);
        ledMesh.material.emissiveIntensity = st.led ? 2.5 : 0;
      }
      ledDot.style.background = st.led ? '#ff3b30' : '#5a1a1a';
      ledDot.style.boxShadow = st.led ? '0 0 12px 4px rgba(255,59,48,.7)' : 'none';
      if (logDirty) { logEl.textContent = lines.join('\n'); logEl.scrollTop = logEl.scrollHeight; logDirty = false; }
      plot.draw();
      drawRadar();
      const d = sim.data;
      f.readout.textContent = `servo1 ${st.target[0].toFixed(0)}° → ${(d.qpos[0] * DEG + 90).toFixed(0)}°\nservo2 ${st.target[1].toFixed(0)}° → ${(d.qpos[1] * DEG + 90).toFixed(0)}°\n${board.running ? '● ' + s.running : '○ ' + s.stopped} · ${board.rate} Hz`;
    },
  });

  function drawRadar() {
    const c = radar, dpr = Math.min(devicePixelRatio, 2), w = c.clientWidth, h = c.clientHeight;
    if (!w) return;
    if (c.width !== Math.round(w * dpr)) { c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); }
    const g = c.getContext('2d');
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, w, h);
    const cx = w / 2, cy = h - 8, R = Math.min(w / 2 - 6, h - 14);
    g.strokeStyle = getComputedStyle(document.body).getPropertyValue('--line');
    g.fillStyle = getComputedStyle(document.body).getPropertyValue('--mut');
    g.font = '10px ui-monospace, monospace';
    for (const k of [0.4, 0.8, 1.2]) {
      g.beginPath(); g.arc(cx, cy, (R * k) / 1.2, Math.PI, 0); g.stroke();
      g.fillText(`${k * 100}cm`, cx + (R * k) / 1.2 - 26, cy - 2);
    }
    // world: base angle 0 points +x (screen up); +angle turns left (+y)
    const now = performance.now();
    for (const p of dots) {
      const age = (now - p.t) / 6000;
      if (age > 1) continue;
      const rr = (R * p.dist * Math.cos(p.tilt)) / 1.2;
      g.fillStyle = `rgba(31,181,122,${1 - age})`;
      g.beginPath(); g.arc(cx - rr * Math.sin(p.a), cy - rr * Math.cos(p.a), 2.5, 0, 7); g.fill();
    }
    const a = sim.data.qpos[0];
    g.strokeStyle = '#ffb800'; g.lineWidth = 2;
    g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx - R * Math.sin(a), cy - R * Math.cos(a)); g.stroke();
    g.lineWidth = 1;
  }

  // ---- board card: knob, button, LED ----
  const dial = el('div', { style: 'width:64px;height:64px;border-radius:50%;background:var(--sun);position:relative;flex:none;box-shadow:inset 0 -4px 0 rgba(0,0,0,.15)' });
  const pointer = el('div', { style: 'position:absolute;left:30px;top:6px;width:4px;height:24px;border-radius:2px;background:#1a1400;transform-origin:2px 26px' });
  dial.append(pointer);
  const setDial = () => (pointer.style.transform = `rotate(${(st.knob / 1023) * 270 - 135}deg)`);
  setDial();
  const knobSlider = slider({ label: s.knob, min: 0, max: 1023, step: 1, value: st.knob, digits: 0, onInput: (v) => { st.knob = v; setDial(); } });
  const pressBtn = el('button.btn', {
    style: 'touch-action:none',
    onpointerdown: (e) => { e.preventDefault(); st.button = 1; pressBtn.classList.add('primary'); },
    onpointerup: () => { st.button = 0; pressBtn.classList.remove('primary'); },
    onpointerleave: () => { st.button = 0; pressBtn.classList.remove('primary'); },
  }, s.press);
  const ledDot = el('span', { style: 'display:inline-block;width:18px;height:18px;border-radius:50%;background:#5a1a1a;vertical-align:middle;transition:box-shadow .1s' });
  const boardCard = el('div.card', el('h3', s.board),
    el('div', { style: 'display:flex;gap:14px;align-items:center' }, dial, el('div', { style: 'flex:1' }, knobSlider.node)),
    el('div', { style: 'display:flex;justify-content:space-between;align-items:center;margin-top:10px;gap:10px;flex-wrap:wrap' },
      el('span', { style: 'font-weight:700' }, s.button), pressBtn),
    el('div', { style: 'display:flex;justify-content:space-between;align-items:center;margin-top:10px' },
      el('span', { style: 'font-weight:700' }, s.led), ledDot));

  // ---- program card ----
  const ta = el('textarea.code', { spellcheck: false, value: SKETCHES[0].code, style: 'min-height:300px' });
  const err = el('div');
  const sel = el('select', { 'aria-label': s.example, onchange: () => { ta.value = SKETCHES.find((x) => x.id === sel.value).code; run(); } },
    SKETCHES.map((x) => el('option', { value: x.id }, t(x.name))));
  function run() {
    err.className = ''; err.textContent = '';
    lines.length = 0; logDirty = true; plot.clear(); dots.length = 0;
    st.led = false;
    try {
      board.upload(ta.value);
    } catch (e) {
      board.running = false;
      err.className = 'error'; err.textContent = 'Error: ' + e.message;
    }
  }
  // Errors thrown inside loop() stop the board and are shown.
  const origTick = board.tick.bind(board);
  board.tick = (time) => {
    try { origTick(time); } catch (e) { board.running = false; err.className = 'error'; err.textContent = 'Error in loop(): ' + e.message; }
  };
  ta.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); run(); }
    if (e.key === 'Tab') { e.preventDefault(); ta.setRangeText('  ', ta.selectionStart, ta.selectionEnd, 'end'); }
  });
  const rateSel = el('select', { 'aria-label': s.rate, onchange: () => (board.rate = Number(rateSel.value)) },
    [10, 25, 50, 100].map((hz) => el('option', { value: hz, selected: hz === 50 }, `${hz} Hz`)));
  const progCard = el('div.card', el('h3', s.program),
    el('div', { style: 'display:flex;gap:8px;align-items:center;margin-bottom:8px;flex-wrap:wrap' }, el('span', s.example), sel),
    ta,
    el('div.btns', { style: 'margin-top:8px' },
      el('button.btn.primary', { onclick: run }, s.upload),
      el('button.btn', { onclick: () => (board.running = false) }, s.stop)),
    err,
    el('div', { style: 'display:flex;gap:8px;align-items:center;margin-top:10px' }, el('span', s.rate), rateSel),
    slider({ label: s.servoSpeed, min: 30, max: 1200, step: 10, value: st.speed, digits: 0, unit: '°/s', help: s.servoHelp, onInput: (v) => (st.speed = v) }).node,
    slider({ label: s.noise, min: 0, max: 5, step: 0.1, value: st.noise, digits: 1, unit: '×', onInput: (v) => (st.noise = v) }).node);

  // ---- dock: serial monitor + plotter ----
  f.dock.append(
    el('div', el('div', { style: 'display:flex;justify-content:space-between;align-items:center;padding:6px 12px' },
      el('span', { style: 'font-size:13px;color:var(--mut);font-weight:700' }, s.serial),
      el('button.btn', { style: 'padding:3px 10px;min-height:0;font-size:12px', onclick: () => { lines.length = 0; logDirty = true; } }, s.clear)), logEl),
    plot.node);

  const playBtn = el('button.btn', { onclick: () => { sim.paused = !sim.paused; playBtn.textContent = t(sim.paused ? UI.play : UI.pause); } }, t(UI.pause));
  f.float.append(el('button.btn.primary', { onclick: run }, s.upload), playBtn, el('button.btn', { onclick: () => sim.reset() }, t(UI.reset)));

  f.add(
    tryCard('hardware', TASKS),
    boardCard,
    progCard,
    el('div.card', el('h3', s.radar), el('p', { style: 'color:var(--mut);font-size:14px' }, s.radarHelp), radar),
    el('details.card.learn', el('summary', s.api), el('div.body', { html: t(API_HELP) })),
    learnCard(t(LEARN)),
  );
  run();
  return () => sim.destroy();
}

export default { mount, tasks: TASKS };
