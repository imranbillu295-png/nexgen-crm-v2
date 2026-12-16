export function toTitleCase(value: unknown): string {
  const str = String(value ?? '').trim();
  if (!str) return '';
  return str.toLowerCase().replace(/(^|\s)\S/g, (ch) => ch.toUpperCase());
}

export function toLowerEmail(value: unknown): string | null {
  const str = String(value ?? '').trim().toLowerCase();
  return str || null;
}
