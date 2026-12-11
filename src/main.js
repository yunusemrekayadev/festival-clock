import '@fontsource-variable/inter/wght.css';
import '@fontsource-variable/space-grotesk/wght.css';
import './styles.css';
import scheduleUrl from './data/harbor-sound.json?url';
import { icon } from './icons.js';
import { filterSessions, findConflicts, parseSchedule, zoneLabel } from './schedule.js';
import { readPreferences, resolveZone, serializePreferences, storageKey } from './preferences.js';
import { oppositeTheme, readTheme, resolveTheme, themeKey } from './theme.js';
import { element, emptyState, numbered, sessionList, stageDot, symbol } from './view.js';

const get = (id) => document.getElementById(id);
const ui = {
  hero: get('hero'), workspace: document.querySelector('.workspace'),
  scheduleView: get('schedule-view'), planView: get('plan-view'),
  scheduleHeading: get('schedule-title'), planHeading: get('plan-title'),
  scheduleLink: get('schedule-link'), planLink: get('plan-link'), navCount: get('nav-count'),
  days: get('day-picker'), search: get('search'), stage: get('stage'), timezone: get('timezone'),
  stageList: get('stage-list'), savedSummary: get('saved-summary'), summaryTitle: get('summary-title'),
  summaryLink: get('summary-link'), metadata: get('schedule-meta'),
  scheduleResults: get('schedule-results'), planResults: get('plan-results'),
  planNote: get('plan-note'),
  error: get('load-error'), retry: get('retry'), storage: get('storage-message'), announcement: get('announcement'),
};
for (const placeholder of document.querySelectorAll('[data-icon]')) placeholder.innerHTML = icon(placeholder.dataset.icon);

const themeToggle = get('theme-toggle');
const themeColor = document.querySelector('meta[name="theme-color"]');
const systemDark = window.matchMedia('(prefers-color-scheme: dark)');

function storedTheme() {
  try { return readTheme(localStorage.getItem(themeKey)); } catch { return null; }
}

function applyTheme(theme) {
  document.documentElement.dataset.theme = theme;
  themeColor.content = theme === 'dark' ? '#0b0c16' : '#f6f6fb';
  const label = 'Switch to ' + oppositeTheme(theme) + ' theme';
  themeToggle.setAttribute('aria-label', label);
  themeToggle.title = label;
}

applyTheme(resolveTheme(storedTheme(), systemDark.matches));
themeToggle.addEventListener('click', () => {
  const next = oppositeTheme(document.documentElement.dataset.theme);
  applyTheme(next);
  try { localStorage.setItem(themeKey, next); } catch { /* the theme still applies for this visit */ }
});
systemDark.addEventListener('change', (event) => {
  if (!storedTheme()) applyTheme(event.matches ? 'dark' : 'light');
});

let schedule;
let stages;
let validIds;
let preferences;
let day;
let view = 'schedule';

function save() {
  try {
    localStorage.setItem(storageKey, serializePreferences(preferences));
  } catch {
    ui.storage.hidden = false;
  }
}

function renderDays() {
  for (const button of ui.days.querySelectorAll('button')) {
    button.setAttribute('aria-pressed', String(button.dataset.day === day));
  }
}

function renderSummary(saved, conflicts) {
  const count = element('p', 'saved-count', numbered(saved.length, 'saved session'));
  const detail = element('p', 'saved-description', saved.length === 0 ?
    'Save a set to start building your schedule.' : 'Your schedule is saved in this browser.');
  ui.savedSummary.replaceChildren(count, detail);
  if (conflicts.size) {
    const warning = element('p', 'summary-warning');
    warning.append(symbol('warning'), element('span', '', numbered(conflicts.size, 'session') + ' with overlaps'));
    ui.savedSummary.append(warning);
  }
  ui.navCount.textContent = saved.length;
}

function renderPlan(saved, options, abbreviation) {
  ui.planNote.textContent = 'Your saved sessions, grouped by festival day. Times in ' + abbreviation + '.';
  if (!saved.length) {
    const empty = emptyState('Your plan is empty', 'Save an artist or session from the festival schedule.', 'bookmark');
    const browse = element('a', 'text-link', 'Browse schedule');
    browse.href = '#schedule';
    empty.append(browse);
    ui.planResults.replaceChildren(empty);
    return;
  }
  const groups = schedule.days.flatMap((item) => {
    const sessions = saved.filter((session) => session.day === item.id);
    if (!sessions.length) return [];
    const section = element('section', 'plan-day');
    const title = element('h2', 'plan-day-title', item.label + ', ' + item.date);
    title.id = 'plan-day-' + item.id;
    section.setAttribute('aria-labelledby', title.id);
    section.append(title, sessionList(sessions, options));
    return [section];
  });
  ui.planResults.replaceChildren(...groups);
}

function renderContent({ restoreFocus = false } = {}) {
  if (!schedule) return;
  const focused = document.activeElement?.dataset.session;
  const zone = resolveZone(preferences.zone, schedule.timezone);
  const saved = schedule.sessions.filter(({ id }) => preferences.saved.has(id));
  const conflicts = findConflicts(saved);
  const titles = new Map(saved.map(({ id, title }) => [id, title]));
  const options = { zone, saved: preferences.saved, stages, conflicts, titles };
  const dayAnchor = schedule.sessions.find((session) => session.day === day)?.startsAt ?? Date.parse(day + 'T12:00:00Z');
  const abbreviation = zoneLabel(zone, dayAnchor);
  ui.timezone.value = preferences.zone;
  renderSummary(saved, conflicts);
  if (view === 'plan') {
    renderPlan(saved, options, abbreviation);
  } else {
    const sessions = filterSessions(schedule.sessions, { day, stage: ui.stage.value, query: ui.search.value });
    ui.metadata.replaceChildren(element('span', '', numbered(sessions.length, 'session')));
    const zoneNote = element('span', 'results-zone');
    zoneNote.append(symbol('clock'), element('span', '', 'All times ' + abbreviation));
    ui.metadata.append(zoneNote);
    if (sessions.length) {
      ui.scheduleResults.replaceChildren(sessionList(sessions, options));
    } else {
      const empty = emptyState('No sessions found', 'Try another search or stage for this day.', 'search');
      const reset = element('button', 'secondary-button', 'Clear filters');
      reset.type = 'button';
      reset.addEventListener('click', () => {
        ui.search.value = '';
        ui.stage.value = 'all';
        renderContent();
        ui.search.focus();
      });
      empty.append(reset);
      ui.scheduleResults.replaceChildren(empty);
    }
  }
  if (restoreFocus && focused) {
    const container = view === 'plan' ? ui.planResults : ui.scheduleResults;
    const target = [...container.querySelectorAll('button[data-session]')].find(({ dataset }) => dataset.session === focused);
    if (target) target.focus({ preventScroll: true });
    else (view === 'plan' ? ui.planHeading : ui.scheduleHeading).focus();
  }
}

function setView(focus = false) {
  const next = window.location.hash === '#plan' ? 'plan' : 'schedule';
  const changed = view !== next;
  view = next;
  const planning = view === 'plan';
  ui.hero.hidden = planning;
  ui.scheduleView.hidden = planning;
  ui.planView.hidden = !planning;
  ui.summaryLink.hidden = planning;
  ui.summaryTitle.textContent = planning ? 'Plan summary' : 'My plan';
  ui.scheduleLink.toggleAttribute('aria-current', !planning);
  ui.planLink.toggleAttribute('aria-current', planning);
  (planning ? ui.planLink : ui.scheduleLink).setAttribute('aria-current', 'page');
  renderContent();
  if (focus && changed) {
    window.scrollTo(0, 0);
    (planning ? ui.planHeading : ui.scheduleHeading).focus({ preventScroll: true });
  }
}

function createControls() {
  ui.days.replaceChildren(...schedule.days.map((item) => {
    const button = element('button', 'day-button');
    button.type = 'button';
    button.dataset.day = item.id;
    button.append(element('span', 'day-name', item.label), element('span', 'day-date', item.date));
    return button;
  }));
  ui.stage.replaceChildren(new Option('All stages', 'all'), ...schedule.stages.map((stage) => new Option(stage.name, stage.id)));
  ui.stageList.replaceChildren(...schedule.stages.map((stage) => {
    const row = element('li', 'stage-legend');
    const words = element('div', '');
    words.append(element('strong', '', stage.name), element('span', '', stage.note));
    row.append(stageDot(stage), words);
    return row;
  }));
  renderDays();
}

async function load() {
  ui.error.hidden = true;
  ui.workspace.hidden = false;
  ui.workspace.setAttribute('aria-busy', 'true');
  ui.metadata.textContent = 'Loading schedule…';
  try {
    const response = await fetch(scheduleUrl);
    if (!response.ok) throw new Error('Schedule request failed');
    schedule = parseSchedule(await response.json());
    validIds = new Set(schedule.sessions.map(({ id }) => id));
    stages = new Map(schedule.stages.map((stage) => [stage.id, stage]));
    day = schedule.days[0].id;
    let stored = null;
    try { stored = localStorage.getItem(storageKey); }
    catch { ui.storage.hidden = false; }
    preferences = readPreferences(stored, validIds);
    createControls();
    setView();
  } catch {
    ui.workspace.hidden = true;
    ui.error.hidden = false;
  } finally {
    ui.workspace.removeAttribute('aria-busy');
  }
}

ui.days.addEventListener('click', (event) => {
  const target = event.target.closest('button[data-day]');
  if (!target) return;
  day = target.dataset.day;
  renderDays();
  renderContent();
});
ui.search.addEventListener('input', () => renderContent());
ui.stage.addEventListener('change', () => renderContent());
ui.timezone.addEventListener('change', () => {
  if (!preferences) return;
  preferences.zone = ui.timezone.value;
  save();
  renderContent();
});
ui.workspace.addEventListener('click', (event) => {
  const button = event.target.closest('button[data-session]');
  if (!button || !validIds.has(button.dataset.session)) return;
  const id = button.dataset.session;
  const title = schedule.sessions.find((session) => session.id === id).title;
  const wasSaved = preferences.saved.delete(id);
  if (!wasSaved) preferences.saved.add(id);
  save();
  const overlap = !wasSaved && findConflicts(schedule.sessions.filter((session) => preferences.saved.has(session.id))).has(id);
  renderContent({ restoreFocus: true });
  ui.announcement.textContent = title + (wasSaved ? ' removed from your plan.' : ' saved to your plan.') +
    (overlap ? ' This session overlaps with another saved session.' : '');
});
window.addEventListener('hashchange', () => setView(true));
window.addEventListener('storage', (event) => {
  if (event.key === themeKey || event.key === null) applyTheme(resolveTheme(storedTheme(), systemDark.matches));
  if (validIds && (event.key === storageKey || event.key === null)) {
    preferences = readPreferences(event.newValue, validIds);
    renderContent();
  }
});
ui.retry.addEventListener('click', () => { void load().then(() => {
  if (schedule) (view === 'plan' ? ui.planHeading : ui.scheduleHeading).focus();
  else ui.retry.focus();
}); });

void load();
