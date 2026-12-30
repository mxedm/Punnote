/** Seconds as m:ss. */
export const clock = (seconds: number): string => {
  const whole = Math.max(0, Math.floor(seconds || 0));
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`;
};

/** A stored date, or null when it is missing or unreadable. */
export const readDate = (value: unknown): Date | null => {
  if (!value) return null;
  const date = new Date(value as string);
  return isNaN(date.getTime()) ? null : date;
};

/** The local YYYY-MM-DDTHH:mm that a date and time input needs. */
export const inputDate = (value: unknown): string => {
  const date = readDate(value);
  if (!date) return '';
  const two = (n: number) => String(n).padStart(2, '0');
  return `${String(date.getFullYear()).padStart(4, '0')}-${two(date.getMonth() + 1)}-${two(date.getDate())}T${two(date.getHours())}:${two(date.getMinutes())}`;
};

/** The local YYYY-MM-DD that saved files start with. */
export const fileDate = (date: Date): string => inputDate(date).slice(0, 10);

/** Like "May 3, 2023". */
export const shortDate = (date: Date): string => date.toLocaleDateString([], { dateStyle: 'medium' });

export const timeOfDay = (date: Date): string =>
  date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });

/** Like "May 3, 2023, 7:12 PM". */
export const dateAndTime = (date: Date): string => `${shortDate(date)}, ${timeOfDay(date)}`;

export const plural = (n: number, noun: string): string => `${n} ${noun}${n === 1 ? '' : 's'}`;

export const sum = (numbers: number[]): number => numbers.reduce((total, n) => total + n, 0);

export const titleOf = ({ title }: { title: string }): string => title || 'Untitled';
