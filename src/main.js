import './styles.css';
import { getMujoco } from './engine.js';
import { getLang, setLang, onLangChange, t, UI } from './i18n.js';
import { LESSONS } from './lessons.js';
import { renderHome } from './home.js';
import { el, lessonDone } from './ui.js';

const main = document.getElementById('main');
const tabs = document.getElementById('tabs');
const engineEl = document.getElementById('engine');
let cleanup = null;
let routeToken = 0;

const enginePromise = getMujoco();
function showEngineStatus(state) {
  engineEl.className = state;
  engineEl.textContent = t(state === 'ok' ? UI.ready : state === 'err' ? UI.failed : UI.loadingShort);
}
let engineState = 'loading';
showEngineStatus(engineState);
enginePromise.then(
  () => { engineState = 'ok'; showEngineStatus(engineState); },
  (e) => { engineState = 'err'; showEngineStatus(engineState); console.error(e); },
);

function currentId() {
  return location.hash.replace(/^#\/?/, '').split('?')[0] || '';
}

function renderTabs() {
  const id = currentId();
  tabs.replaceChildren(
    el('a', { href: '#/', className: id === '' ? 'active' : '' }, t(UI.home)),
    ...LESSONS.map((l, i) => el('a', {
      href: `#/${l.id}`,
      className: [id === l.id && 'active', !l.load && 'soon', l.load && l.mod?.default?.tasks && lessonDone(l.id, l.mod.default.tasks.length) && 'done'].filter(Boolean).join(' '),
      title: l.load ? '' : t(UI.soon),
    }, el('span.n', String(i + 1)), t(l.title))),
  );
  tabs.querySelector('.active')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  for (const b of document.querySelectorAll('.langs button')) b.setAttribute('aria-pressed', b.dataset.lang === getLang());
}

async function route() {
  const token = ++routeToken;
  cleanup?.();
  cleanup = null;
  renderTabs();
  const id = currentId();
  const lesson = LESSONS.find((l) => l.id === id);
  main.scrollTop = 0;
  window.scrollTo(0, 0);

  if (!lesson) {
    cleanup = renderHome(main, { lessons: LESSONS });
    document.title = 'LiveMuJoCo';
    return;
  }
  document.title = `${t(lesson.title)} · LiveMuJoCo`;
  if (!lesson.load) {
    main.replaceChildren(el('div.wrap', el('h1', { style: 'margin-top:40px' }, t(lesson.title)),
      el('p', { style: 'font-size:19px;color:var(--mut)' }, t(lesson.blurb)),
      el('p', el('span.btn', t(UI.soon))), el('a.btn.primary', { href: '#/' }, '← ' + t(UI.home))));
    return;
  }
  main.replaceChildren(el('div.loading', t(UI.loading)));
  try {
    const [mod, mj] = await Promise.all([lesson.load(), enginePromise]);
    if (token !== routeToken) return; // user navigated away meanwhile
    lesson.mod = mod;
    cleanup = mod.default.mount(main, { mj, lesson }) || null;
    renderTabs();
  } catch (e) {
    console.error(e);
    if (token !== routeToken) return;
    main.replaceChildren(el('div.wrap', el('h2', t(UI.failed)), el('pre.error', String(e?.message || e))));
  }
}

// Preload lesson modules so the tab "done" markers can be computed.
Promise.all(LESSONS.filter((l) => l.load).map(async (l) => { l.mod = await l.load(); })).then(renderTabs, () => {});

for (const b of document.querySelectorAll('.langs button')) b.addEventListener('click', () => setLang(b.dataset.lang));
onLangChange(() => { showEngineStatus(engineState); route(); });
window.addEventListener('hashchange', route);
window.addEventListener('progress', renderTabs);
document.documentElement.lang = getLang() === 'zh' ? 'zh-CN' : 'en';
route();
