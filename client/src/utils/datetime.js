/**
 * Convert value from <input type="datetime-local" /> to UTC ISO string.
 * Without this, Postgres may treat "YYYY-MM-DDTHH:mm" as UTC wall time,
 * which shifts the displayed time by the user's timezone (e.g. 15:07 local → 8:40 PM).
 */
export function localDatetimeLocalToUtcIso(datetimeLocalValue) {
  if (!datetimeLocalValue || typeof datetimeLocalValue !== 'string') return '';
  const d = new Date(datetimeLocalValue);
  if (Number.isNaN(d.getTime())) return '';
  return d.toISOString();
}

/** Display a stored UTC ISO / DB timestamp in the user's local timezone. */
export function formatReminderForDisplay(isoOrDbString) {
  if (!isoOrDbString) return '—';
  const d = new Date(isoOrDbString);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
}

/** For <input type="datetime-local" /> — convert stored UTC to local YYYY-MM-DDTHH:mm */
export function utcIsoToDatetimeLocalValue(isoOrDbString) {
  if (!isoOrDbString) return '';
  const d = new Date(isoOrDbString);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
