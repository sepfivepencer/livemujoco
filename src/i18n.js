// Tiny bilingual (English / 中文) helper.
// Every text lives next to the code that uses it as { en: ..., zh: ... }.

const KEY = 'livemujoco.lang';
const listeners = new Set();

function initial() {
  try {
    const saved = localStorage.getItem(KEY);
    if (saved === 'en' || saved === 'zh') return saved;
  } catch { /* storage unavailable */ }
  return (navigator.language || '').toLowerCase().startsWith('zh') ? 'zh' : 'en';
}

let lang = initial();

export const getLang = () => lang;

export function setLang(l) {
  if (l === lang) return;
  lang = l;
  try { localStorage.setItem(KEY, l); } catch { /* ignore */ }
  document.documentElement.lang = l === 'zh' ? 'zh-CN' : 'en';
  listeners.forEach((fn) => fn(l));
}

export const onLangChange = (fn) => { listeners.add(fn); return () => listeners.delete(fn); };

/** Pick the current language from a {en, zh} object (falls back to English). */
export function t(obj) {
  if (obj == null || typeof obj !== 'object' || Array.isArray(obj)) return obj;
  return obj[lang] ?? obj.en;
}

/** Turn a dictionary of {en, zh} pairs into a dictionary for the current language. */
export function pick(dict) {
  const out = {};
  for (const [k, v] of Object.entries(dict)) out[k] = t(v);
  return out;
}

export const UI = {
  home: { en: 'Home', zh: '首页' },
  loading: { en: 'Loading MuJoCo… (about 6 MB the first time)', zh: '正在加载 MuJoCo…（首次约 6 MB）' },
  loadingShort: { en: 'Loading MuJoCo…', zh: '正在加载 MuJoCo…' },
  ready: { en: 'MuJoCo ready', zh: 'MuJoCo 已就绪' },
  failed: { en: 'MuJoCo failed to load', zh: 'MuJoCo 加载失败' },
  play: { en: 'Play', zh: '播放' },
  pause: { en: 'Pause', zh: '暂停' },
  reset: { en: 'Reset', zh: '重置' },
  step: { en: 'Step', zh: '单步' },
  tryIt: { en: 'Try it', zh: '试一试' },
  learnMore: { en: 'How it works', zh: '原理讲解' },
  controls: { en: 'Controls', zh: '控制' },
  next: { en: 'Next lesson →', zh: '下一课 →' },
  prev: { en: '← Back', zh: '← 上一课' },
  dragHint: { en: 'Drag a body to push it · drag empty space to rotate · scroll to zoom', zh: '拖动物体去推它 · 拖动空白处旋转视角 · 滚轮缩放' },
  soon: { en: 'Coming soon', zh: '即将推出' },
  done: { en: 'Done', zh: '已完成' },
  lesson: { en: 'Lesson', zh: '第' },
  lessonSuffix: { en: '', zh: '课' },
};
