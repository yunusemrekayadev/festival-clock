import { icon } from './icons.js';
import { timeRange } from './schedule.js';

export function element(tag, className, value) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (value !== undefined) node.textContent = value;
  return node;
}

export function symbol(name, className) {
  const node = element('span', className);
  node.innerHTML = icon(name);
  return node;
}

export function numbered(count, noun) {
  return count + ' ' + noun + (count === 1 ? '' : 's');
}

export function stageDot(stage) {
  const dot = element('span', 'stage-dot');
  dot.dataset.stage = stage.id;
  dot.setAttribute('aria-hidden', 'true');
  return dot;
}

function timeLabel(value, calendar, iso, className) {
  const time = element('time', className, value);
  time.dateTime = iso;
  if (calendar) time.append(element('small', '', calendar));
  return time;
}

export function sessionList(sessions, { zone, stages, saved, conflicts, titles }) {
  const list = element('ul', 'session-list');
  for (const session of sessions) {
    const stage = stages.get(session.stage);
    const range = timeRange(session, zone);
    const item = element('li', 'session-row');
    const times = element('div', 'session-time');
    times.append(timeLabel(range.start, range.startDay, session.start, 'start-time'),
      timeLabel(range.end, range.endDay, session.end, 'end-time'));
    const body = element('div', 'session-info');
    const metadata = element('div', 'session-stage');
    metadata.append(stageDot(stage), element('span', '', stage.name));
    body.append(metadata, element('h3', 'session-title', session.title), element('p', 'session-genre', session.genre));
    const overlap = conflicts.get(session.id);
    if (overlap?.length && saved.has(session.id)) {
      const flag = element('span', 'overlap');
      flag.append(symbol('warning'), element('span', '', 'Overlaps with ' +
        overlap.map((id) => titles.get(id)).join(', ')));
      body.append(flag);
    }
    const button = element('button', 'bookmark');
    button.type = 'button';
    button.dataset.session = session.id;
    button.setAttribute('aria-pressed', String(saved.has(session.id)));
    button.setAttribute('aria-label', 'Save ' + session.title);
    button.setAttribute('title', saved.has(session.id) ? 'Remove from my plan' : 'Save to my plan');
    button.append(symbol(saved.has(session.id) ? 'filledBookmark' : 'bookmark'));
    item.append(times, body, button);
    list.append(item);
  }
  return list;
}

export function emptyState(title, detail, iconName) {
  const panel = element('div', 'empty-state');
  panel.append(symbol(iconName, 'empty-icon'), element('h3', '', title), element('p', '', detail));
  return panel;
}
