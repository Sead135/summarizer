/**
 * Normalizes transcript text before hashing and LLM (see docs/ARCHITECTURE.md).
 */
export function normalize(text: string): string {
  let value = text.normalize('NFC');
  value = value.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  value = value.replace(/[ \t]+/g, ' ');
  value = value.replace(/ +$/gm, '');
  value = value.replace(/\n{3,}/g, '\n\n');
  return value.trim();
}
