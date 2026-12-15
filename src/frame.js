// Builds the common two-column lesson layout: 3D stage on the left, guide cards on the right.
import { el, stepper } from './ui.js';
import { t, UI } from './i18n.js';
import { LESSONS } from './lessons.js';

export function lessonFrame(main, lessonId) {
  const idx = LESSONS.findIndex((l) => l.id === lessonId);
  const lesson = LESSONS[idx];
  const viewport = el('div.viewport');
  const float = el('div.float');
  const readout = el('div.readout');
  const hint = el('div.hint', t(UI.dragHint));
  const dock = el('div.dock');
  viewport.append(float, readout, hint);
  const stage = el('section.stage', viewport, dock);

  const prev = LESSONS[idx - 1], next = LESSONS[idx + 1];
  const header = el('div.card',
    stepper(idx + 1, LESSONS.length),
    el('div.kicker', `${t(UI.lesson)} ${idx + 1} ${t(UI.lessonSuffix)}`.trim()),
    el('h3', t(lesson.long ?? lesson.title)),
  );
  const guide = el('aside.guide', header);
  const navBar = el('div.nextbar',
    prev ? el('a.btn', { href: `#/${prev.id}` }, t(UI.prev)) : el('span'),
    next ? el('a.btn.primary', { href: `#/${next.id}` }, t(UI.next)) : el('span'),
  );

  main.replaceChildren(el('div.lesson', stage, guide));
  return {
    viewport, float, readout, hint, dock, guide, header,
    /** Append cards to the guide column; the next/prev bar always stays last. */
    add(...cards) { guide.append(...cards.flat().filter(Boolean)); guide.append(navBar); },
  };
}
