const identifier = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const isoInstant = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/;
const dateKey = /^\d{4}-\d{2}-\d{2}$/;
const formatterCache = new Map();

function text(value, length = 120) {
  return typeof value === 'string' && value.trim() === value && value.length > 0 && value.length <= length;
}

function format(zone, type) {
  const key = zone + ':' + type;
  if (!formatterCache.has(key)) {
    const options = {
      time: { hour: 'numeric', minute: '2-digit' },
      day: { weekday: 'short', month: 'short', day: 'numeric' },
      key: { year: 'numeric', month: '2-digit', day: '2-digit' },
      zone: { timeZoneName: 'short' },
    };
    formatterCache.set(key, new Intl.DateTimeFormat('en-US', { timeZone: zone, ...options[type] }));
  }
  return formatterCache.get(key);
}

function localDay(milliseconds, zone) {
  const values = Object.fromEntries(format(zone, 'key').formatToParts(milliseconds).map(({ type, value }) => [type, value]));
  return values.year + '-' + values.month + '-' + values.day;
}

function instant(value) {
  if (typeof value !== 'string' || !isoInstant.test(value)) throw new Error('Invalid session timestamp');
  const milliseconds = Date.parse(value);
  if (!Number.isFinite(milliseconds) || new Date(milliseconds).toISOString() !== value.replace('Z', '.000Z')) {
    throw new Error('Invalid session timestamp');
  }
  return milliseconds;
}

function unique(items, label) {
  if (new Set(items.map(({ id }) => id)).size !== items.length) throw new Error('Duplicate ' + label + ' identifier');
}

export function parseSchedule(data) {
  if (!data || !text(data.title) || !text(data.timezone) ||
      !Array.isArray(data.days) || !data.days.length || !Array.isArray(data.stages) || !data.stages.length ||
      !Array.isArray(data.sessions) || data.sessions.length > 1000) throw new Error('Invalid schedule');
  // Validate the IANA zone even when there are no sessions.
  format(data.timezone, 'time');
  for (const day of data.days) {
    if (!day || typeof day.id !== 'string' || !dateKey.test(day.id) || !text(day.label) || !text(day.date)) {
      throw new Error('Invalid festival day');
    }
    instant(day.id + 'T00:00:00Z');
  }
  for (const stage of data.stages) {
    if (!stage || typeof stage.id !== 'string' || !identifier.test(stage.id) || !text(stage.name) || !text(stage.note)) {
      throw new Error('Invalid festival stage');
    }
  }
  unique(data.days, 'day');
  unique(data.stages, 'stage');
  const days = new Set(data.days.map(({ id }) => id));
  const stages = new Set(data.stages.map(({ id }) => id));
  const sessions = data.sessions.map((session) => {
    if (!session || typeof session.id !== 'string' || !identifier.test(session.id) ||
        !days.has(session.day) || !stages.has(session.stage) || !text(session.title) ||
        !text(session.genre) || !text(session.description, 300)) throw new Error('Invalid session');
    const startsAt = instant(session.start);
    const endsAt = instant(session.end);
    if (endsAt <= startsAt || localDay(startsAt, data.timezone) !== session.day) throw new Error('Invalid session interval');
    return { ...session, startsAt, endsAt };
  });
  unique(sessions, 'session');
  sessions.sort((a, b) => a.startsAt - b.startsAt || a.id.localeCompare(b.id, 'en'));
  return { ...data, sessions };
}

function searchable(value) {
  return value.normalize('NFKD').replace(/\p{M}/gu, '').toLocaleLowerCase('en');
}

export function filterSessions(sessions, { day, stage = 'all', query = '' }) {
  const terms = searchable(query.trim()).split(/\s+/).filter(Boolean);
  return sessions.filter((session) => {
    if (session.day !== day || (stage !== 'all' && session.stage !== stage)) return false;
    const haystack = searchable(session.title + ' ' + session.genre + ' ' + session.description);
    return terms.every((term) => haystack.includes(term));
  });
}

export function findConflicts(sessions) {
  const conflicts = new Map();
  const active = [];
  for (const session of [...sessions].sort((a, b) => a.startsAt - b.startsAt)) {
    for (let index = active.length - 1; index >= 0; index -= 1) {
      const other = active[index];
      if (other.endsAt <= session.startsAt) {
        active.splice(index, 1);
      } else {
        if (!conflicts.has(other.id)) conflicts.set(other.id, []);
        if (!conflicts.has(session.id)) conflicts.set(session.id, []);
        conflicts.get(other.id).push(session.id);
        conflicts.get(session.id).push(other.id);
      }
    }
    active.push(session);
  }
  return conflicts;
}

export function timeRange(session, zone) {
  const spansDates = localDay(session.startsAt, zone) !== localDay(session.endsAt, zone);
  const shifted = localDay(session.startsAt, zone) !== session.day;
  const time = format(zone, 'time');
  const day = format(zone, 'day');
  return {
    start: time.format(session.startsAt),
    end: time.format(session.endsAt),
    startDay: shifted || spansDates ? day.format(session.startsAt) : null,
    endDay: spansDates ? day.format(session.endsAt) : null,
  };
}

export function zoneLabel(zone, milliseconds) {
  return format(zone, 'zone').formatToParts(milliseconds).find(({ type }) => type === 'timeZoneName').value;
}
