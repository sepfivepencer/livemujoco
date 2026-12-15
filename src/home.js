import { el, lessonDone, getTasks } from './ui.js';
import { t, UI } from './i18n.js';

const S = {
  title: { en: 'Learn robots by playing with them', zh: '边玩边学机器人' },
  lede: {
    en: 'Real physics in your browser, simple controls, AI you can watch learn, and a virtual hardware lab. No install, no parts to buy.',
    zh: '浏览器里的真实物理、简单的控制、看得见的 AI 学习过程，还有虚拟硬件实验室。无需安装，无需购买零件。',
  },
  start: { en: 'Start lesson 1 →', zh: '开始第 1 课 →' },
  continue: { en: 'Continue →', zh: '继续学习 →' },
  path: { en: 'Your learning path', zh: '你的学习路线' },
  how: { en: 'How it works', zh: '它是怎么工作的' },
  flow: {
    en: ['Robot file (MJCF)', 'MuJoCo physics engine', '3D view', 'Your controller or AI', 'Virtual (or real) hardware'],
    zh: ['机器人文件（MJCF）', 'MuJoCo 物理引擎', '3D 画面', '你的控制器或 AI', '虚拟（或真实）硬件'],
  },
  engineNote: {
    en: 'Every lesson runs the official MuJoCo engine from Google DeepMind, compiled to WebAssembly, right inside this page. Your progress is saved in this browser.',
    zh: '每节课都在网页里直接运行 Google DeepMind 官方的 MuJoCo 引擎（编译为 WebAssembly）。学习进度保存在当前浏览器中。',
  },
  inProgress: { en: 'In progress', zh: '进行中' },
};

const BOT_SVG = `<svg viewBox="0 0 320 240" aria-hidden="true">
  <rect x="30" y="196" width="260" height="14" rx="7" fill="#1a1400" opacity=".15"/>
  <rect x="120" y="160" width="80" height="40" rx="12" fill="#1a1400"/>
  <rect x="150" y="80" width="20" height="90" rx="10" fill="#fff"/>
  <g class="fore"><rect x="150" y="30" width="20" height="62" rx="10" fill="#ff5a4e"/></g>
  <circle cx="160" cy="86" r="13" fill="#1a1400"/>
  <circle cx="160" cy="166" r="14" fill="#fff"/>
  <rect x="236" y="150" width="40" height="46" rx="8" fill="#3d8bfd"/><circle cx="256" cy="166" r="8" fill="#fff"/>
</svg>`;

export function renderHome(main, { lessons }) {
  const s = Object.fromEntries(Object.entries(S).map(([k, v]) => [k, t(v)]));
  const firstOpen = lessons.find((l) => l.load && !(l.mod && lessonDone(l.id, l.mod.default.tasks.length)));
  const started = lessons.some((l) => Object.keys(getTasks(l.id)).length);
  const hero = el('header.hero', el('div.in',
    el('div',
      el('h1', s.title),
      el('p', s.lede),
      el('a.btn.dark', { href: `#/${(started && firstOpen ? firstOpen : lessons[0]).id}` }, started ? s.continue : s.start)),
    el('div', { html: BOT_SVG })));

  const cards = lessons.map((l, i) => {
    const total = l.mod?.default?.tasks?.length ?? 0;
    const done = l.load && total && lessonDone(l.id, total);
    const some = l.load && Object.values(getTasks(l.id)).some(Boolean);
    return el('a', { href: `#/${l.id}`, className: l.load ? '' : 'soon' },
      el('b', `${i + 1} · ${t(l.title)}`),
      el('span', t(l.blurb)),
      !l.load ? el('em', t(UI.soon)) : done ? el('em.done', '✓ ' + t(UI.done)) : some ? el('em', s.inProgress) : null);
  });

  main.replaceChildren(hero, el('div.wrap',
    el('h2', s.path), el('div.path', cards),
    el('h2', s.how),
    el('div.flow', s.flow.flatMap((x, i) => (i ? [el('i', '→'), el('span', x)] : [el('span', x)]))),
    el('p', { style: 'color:var(--mut);margin-top:14px;max-width:70ch' }, s.engineNote)));

  // gentle arm wave
  const fore = main.querySelector('.fore');
  let raf = 0;
  if (fore && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const t0 = performance.now();
    const loop = (now) => {
      fore.setAttribute('transform', `rotate(${(40 + 25 * Math.sin((now - t0) / 700)).toFixed(1)} 160 86)`);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
  }
  return () => cancelAnimationFrame(raf);
}
