// log.js — the discovery log and the short-lived toast banners. The log is
// the game's memory: every survey writes one line the judge can read.
export function createLog() {
  return {
    entries: [], // { time, text, kind } newest first, capped
    toasts: [], // { text, sub, until } shown centre-top for a few seconds
  };
}

export function addLog(log, time, text, kind) {
  log.entries.unshift({ time, text, kind: kind || 'info' });
  if (log.entries.length > 8) log.entries.length = 8;
}

export function addToast(log, text, sub, seconds, now) {
  log.toasts.push({ text, sub: sub || '', until: now + (seconds || 4) });
}

export function stepLog(log, now) {
  log.toasts = log.toasts.filter((t) => t.until > now);
}

/** Clock text: 07:32 left of a 10:00 mission. */
export function clockText(secondsLeft) {
  const s = Math.max(0, Math.ceil(secondsLeft));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}
