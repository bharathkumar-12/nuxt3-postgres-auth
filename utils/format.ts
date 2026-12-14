const DAY = 86_400_000;

/** "14 Dec 2026", always in UTC so the server and the browser print the same text. */
export function formatDay(iso: string): string {
  return new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(new Date(iso));
}

export function formatDateTime(iso: string): string {
  return `${new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'UTC' }).format(new Date(iso))} UTC`;
}

/** "3 hours ago", "yesterday". `now` is passed in so the result is testable and SSR-stable. */
export function formatRelative(iso: string, now: number): string {
  const diff = now - new Date(iso).getTime();
  if (diff < 45_000) return 'just now';
  const rtf = new Intl.RelativeTimeFormat('en', { numeric: 'auto' });
  const minutes = Math.round(diff / 60_000);
  if (minutes < 60) return rtf.format(-minutes, 'minute');
  const hours = Math.round(diff / 3_600_000);
  if (hours < 24) return rtf.format(-hours, 'hour');
  const days = Math.round(diff / DAY);
  if (days < 30) return rtf.format(-days, 'day');
  const months = Math.round(days / 30.4);
  if (months < 12) return rtf.format(-months, 'month');
  return rtf.format(-Math.round(days / 365), 'year');
}

/** "maya.chen" -> "MC", "admin" -> "AD". */
export function initials(name: string): string {
  const parts = name.split(/[._\-\s]+/).filter(Boolean);
  if (parts.length >= 2) return (parts[0]![0]! + parts[1]![0]!).toUpperCase();
  return name.slice(0, 2).toUpperCase();
}

/** A stable index so the same person always gets the same avatar colour. */
export function toneIndex(name: string, tones: number): number {
  let h = 0;
  for (const ch of name.toLowerCase()) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return h % tones;
}

export function plural(n: number, one: string, many = `${one}s`): string {
  return `${n.toLocaleString('en')} ${n === 1 ? one : many}`;
}
