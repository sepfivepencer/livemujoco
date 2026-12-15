// The learning path. `load` lazily imports a lesson; lessons without it show as "coming soon".
export const LESSONS = [
  {
    id: 'playground',
    title: { en: 'Playground', zh: '物理游乐场' },
    long: { en: 'Meet the physics engine', zh: '认识物理引擎' },
    blurb: {
      en: 'Bodies, joints and the robot file (MJCF). Edit, reload, and drag things around.',
      zh: '刚体、关节和机器人文件（MJCF）。编辑、重载、拖动物体。',
    },
    load: () => import('./lessons/playground.js'),
  },
  {
    id: 'pid',
    title: { en: 'PID control', zh: 'PID 控制' },
    long: { en: 'Hold the arm still', zh: '让手臂保持不动' },
    blurb: {
      en: 'Make a motor hold a position with feedback. Turn the knobs and watch a live chart.',
      zh: '用反馈让电机保持位置。转动旋钮，看实时曲线。',
    },
    load: () => import('./lessons/pid.js'),
  },
  {
    id: 'arm',
    title: { en: 'Robot arm', zh: '机械臂' },
    long: { en: 'Reach for the ball', zh: '去够那个球' },
    load: () => import('./lessons/arm.js'),
    blurb: { en: 'Forward and inverse kinematics, with a ball the arm chases.', zh: '正运动学和逆运动学，手臂追着小球跑。' },
  },
  {
    id: 'rl',
    title: { en: 'AI balance', zh: 'AI 平衡' },
    long: { en: 'Teach the AI to balance', zh: '教 AI 学会平衡' },
    load: () => import('./lessons/rl.js'),
    blurb: { en: 'Train a cart-pole AI live in your browser, then test it with noise and delay.', zh: '在浏览器里实时训练倒立摆 AI，并用噪声和延迟测试它。' },
  },
  {
    id: 'hardware',
    title: { en: 'Hardware lab', zh: '硬件实验室' },
    long: { en: 'Wire your first robot', zh: '连接你的第一个机器人' },
    load: () => import('./lessons/hardware.js'),
    blurb: { en: 'A virtual board with servos, a knob, a distance sensor, an IMU and an LED, wired to a 3D robot.', zh: '虚拟开发板，带舵机、旋钮、距离传感器、IMU 和 LED，连接到 3D 机器人。' },
  },
  {
    id: 'ai-hardware',
    title: { en: 'AI on hardware', zh: 'AI 上硬件' },
    long: { en: 'Put the AI on the board', zh: '把 AI 放到开发板上' },
    load: () => import('./lessons/aihw.js'),
    blurb: { en: 'Run your trained AI on the virtual board with real loop rates, noise and servo lag.', zh: '让训练好的 AI 跑在虚拟开发板上：真实的循环频率、噪声和舵机延迟。' },
  },
  {
    id: 'next',
    title: { en: 'Next steps', zh: '下一步' },
    load: () => import('./lessons/next.js'),
    blurb: { en: 'Real kits, MuJoCo Menagerie robots, Python and Gymnasium, LeRobot, ROS 2.', zh: '真实套件、MuJoCo Menagerie 机器人、Python 和 Gymnasium、LeRobot、ROS 2。' },
  },
];
