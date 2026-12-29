export const readStored = <T>(key: string): T | null => JSON.parse(localStorage.getItem(key) || 'null');

export const store = (key: string, value: unknown) => localStorage.setItem(key, JSON.stringify(value));
